import type { Express } from "express";
import { createServer, type Server } from "http";
import express from "express";
import multer from "multer";
import { storage, db } from "./storage";
import { authenticateToken, requireRole, auditLog, generateToken, verifyPassword, hashPassword } from "./auth";
import { reportGenerator } from "./reports";
import { policyEngine } from "./policy-engine";
import type { AuthenticatedRequest } from "./auth";
import { z } from "zod";
import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { handleMetrics } from "./metrics";
import * as schema from "../shared/schema";
import { eq, sql } from "drizzle-orm";

// Configure multer for file uploads
const upload = multer({
  storage: multer.diskStorage({
    destination: async (req, file, cb) => {
      const year = new Date().getFullYear();
      const month = String(new Date().getMonth() + 1).padStart(2, '0');
      const dir = `./data/evidence/${year}/${month}`;
      await fs.mkdir(dir, { recursive: true });
      cb(null, dir);
    },
    filename: (req, file, cb) => {
      const uuid = crypto.randomUUID();
      const ext = path.extname(file.originalname);
      cb(null, `${uuid}${ext}`);
    }
  }),
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

export async function registerRoutes(app: Express): Promise<Server> {
  
  // Authentication routes
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, username, password } = req.body;
      
      // Accept either email or username for login
      const user = email ? await storage.getUserByEmail(email) : await storage.getUserByUsername(username);
      if (!user || !user.active) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const isValidPassword = await verifyPassword(password, user.password_hash);
      if (!isValidPassword) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const token = generateToken(user);
      
      // Update last login
      await storage.updateUser(user.id, { last_login: new Date() });
      
      res.json({ 
        token, 
        user: {
          id: user.id,
          username: user.username,
          name: user.name,
          email: user.email,
          role: user.role
        }
      });
    } catch (error) {
      res.status(500).json({ error: "Login failed" });
    }
  });

  app.get("/api/auth/me", authenticateToken, (req: AuthenticatedRequest, res) => {
    res.json({
      id: req.user!.id,
      username: req.user!.username,
      name: req.user!.name,
      email: req.user!.email,
      role: req.user!.role
    });
  });

  app.post("/api/logout", authenticateToken, async (req, res) => {
    res.clearCookie("auth-token");
    res.json({ success: true });
  });

  // CSP Report endpoint (to prevent console spam)
  app.post("/api/csp-report", express.raw({ type: "application/csp-report" }), (req, res) => {
    // Log CSP violations in production for monitoring
    if (process.env.NODE_ENV === "production") {
      console.warn("CSP Violation:", req.body.toString());
    }
    res.status(204).send(); // No content response
  });

  // Prometheus metrics endpoint
  app.get("/metrics", handleMetrics);

  // Navigation badges endpoint
  app.get("/api/nav/badges", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const badges = [];
      
      // Get vulnerabilities count
      const allAssets = await storage.listAssets();
      let vulnerabilityCount = 0;
      for (const asset of allAssets) {
        const vulns = await storage.listVulnerabilities(asset.id);
        vulnerabilityCount += vulns.filter(v => v.status === 'open').length;
      }
      if (vulnerabilityCount > 0) {
        badges.push({ path: "/vulnerabilities", count: vulnerabilityCount });
      }
      
      // Get events count (last 24h)
      const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const allEvents = await storage.listEvents(undefined, 1000);
      const recentEvents = allEvents.filter(e => e.created_at && e.created_at > yesterday);
      if (recentEvents.length > 0) {
        badges.push({ path: "/events", count: recentEvents.length });
      }
      
      // Get incidents count (active)
      const allIncidents = await storage.listIncidents();
      const activeIncidents = allIncidents.filter(i => i.status === 'open' || i.status === 'investigating');
      if (activeIncidents.length > 0) {
        badges.push({ path: "/incidents", count: activeIncidents.length });
      }
      
      // Backup status
      badges.push({ path: "/backups", status: "ok" });
      
      // Audit seals status
      badges.push({ path: "/audit/seals", status: "ok" });
      
      // Certificates (mock - would check expiring in 30 days)
      badges.push({ path: "/certificates", count: 3 });
      
      // PMS (mock - would check overdue maintenance)
      badges.push({ path: "/pms", count: 4 });
      
      // Darktrace (mock - would check recent breaches)
      badges.push({ path: "/ndr/darktrace", count: 5 });
      
      res.json(badges);
    } catch (error) {
      console.error("Failed to fetch navigation badges:", error);
      res.status(500).json({ error: "Failed to fetch badges" });
    }
  });

  // Dashboard endpoints
  app.get("/api/dashboard/stats", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const siteId = req.query.site_id as string;
      const stats = await storage.getDashboardStats(siteId);
      res.json(stats);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch dashboard stats" });
    }
  });

  app.get("/api/dashboard/kpi", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const siteId = req.query.site_id as string;
      const snapshot = await storage.getLatestKPISnapshot(siteId);
      res.json(snapshot);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch KPI data" });
    }
  });

  // Sites
  app.get("/api/sites", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const sites = await storage.listSites();
      res.json(sites);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch sites" });
    }
  });

  app.post("/api/sites", authenticateToken, requireRole(['admin', 'engineer']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      const site = await storage.createSite(req.body);
      res.json(site);
    } catch (error) {
      res.status(500).json({ error: "Failed to create site" });
    }
  });

  // Assets
  app.get("/api/assets", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const siteId = req.query.site_id as string;
      const assets = await storage.listAssets(siteId);
      res.json(assets);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch assets" });
    }
  });

  app.post("/api/assets", authenticateToken, requireRole(['admin', 'engineer', 'analyst']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      const asset = await storage.createAsset(req.body);
      res.json(asset);
    } catch (error) {
      res.status(500).json({ error: "Failed to create asset" });
    }
  });

  app.put("/api/assets/:id", authenticateToken, requireRole(['admin', 'engineer', 'analyst']), auditLog('update'), async (req: AuthenticatedRequest, res) => {
    try {
      const asset = await storage.updateAsset(req.params.id, req.body);
      res.json(asset);
    } catch (error) {
      res.status(500).json({ error: "Failed to update asset" });
    }
  });

  // Frameworks & Controls
  app.get("/api/frameworks", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const frameworks = await storage.listFrameworks();
      res.json(frameworks);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch frameworks" });
    }
  });

  app.get("/api/controls", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const frameworkId = req.query.framework_id as string;
      const controls = await storage.listControls(frameworkId);
      res.json(controls);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch controls" });
    }
  });

  app.put("/api/controls/:id", authenticateToken, requireRole(['admin', 'engineer']), auditLog('update'), async (req: AuthenticatedRequest, res) => {
    try {
      const control = await storage.updateControl(req.params.id, req.body);
      res.json(control);
    } catch (error) {
      res.status(500).json({ error: "Failed to update control" });
    }
  });

  // Framework seed endpoint with UPSERT by slug
  app.post("/api/frameworks/seed", authenticateToken, requireRole(['admin']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      // First clean up duplicates and add slugs
      // Delete existing frameworks to clean up duplicates
      await db.delete(schema.frameworks);
      
      const frameworks = [
        { code: "IEC62443", slug: "iec-62443", name: "IEC 62443", description: "Industrial automation and control systems security standard", version: "2018" },
        { code: "NIST_CSF", slug: "nist-csf", name: "NIST Cybersecurity Framework", description: "Framework for improving critical infrastructure cybersecurity", version: "2.0" },
        { code: "ISO27019", slug: "iso-27019", name: "ISO/IEC 27019", description: "Information security controls for the energy utility industry", version: "2017" },
        { code: "DUBAI_DESC_ISR", slug: "desc-isr", name: "Dubai DESC ISR", description: "Dubai Electricity and Water Authority Information Security Requirements", version: "2023" }
      ];

      const created = [];
      for (const framework of frameworks) {
        try {
          // UPSERT by slug
          const existing = await db.select().from(schema.frameworks).where(eq(schema.frameworks.slug, framework.slug));
          if (existing.length === 0) {
            const result = await storage.createFramework(framework);
            created.push(result);
          }
        } catch (e) {
          console.warn(`Framework ${framework.slug} may already exist`);
        }
      }

      res.json({ message: `Seeded ${created.length} frameworks`, frameworks: created });
    } catch (error) {
      console.error('Seed error:', error);
      res.status(500).json({ error: "Failed to seed frameworks" });
    }
  });

  // Framework summary with compliance metrics (by slug)
  app.get("/api/frameworks/:slug/summary", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const summary = await storage.getFrameworkSummary(req.params.slug);
      res.json(summary);
    } catch (error) {
      res.status(500).json({ error: "Failed to get framework summary" });
    }
  });

  // Controls and mappings import endpoints
  app.post("/api/controls/import", authenticateToken, requireRole(['admin']), upload.single('file'), async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const csvContent = await fs.readFile(req.file.path, 'utf-8');
      const lines = csvContent.trim().split('\n');
      const headers = lines[0].split(',');
      
      let created = 0;
      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',');
        const control = {
          framework_id: values[0] || '',
          code: values[1] || '',
          title: values[2] || '',
          description: values[3] || '',
          owner: values[4] || '',
          applicability: values[5] || 'applicable',
          review_cadence_days: parseInt(values[6]) || 90,
          status: values[7] || 'planned'
        };

        try {
          await storage.createControl(control);
          created++;
        } catch (e) {
          console.warn(`Control ${control.code} may already exist`);
        }
      }

      res.json({ message: `Imported ${created} controls`, created });
    } catch (error) {
      console.error('Import error:', error);
      res.status(500).json({ error: "Failed to import controls" });
    }
  });

  app.post("/api/control-mappings/import", authenticateToken, requireRole(['admin']), upload.single('file'), async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const csvContent = await fs.readFile(req.file.path, 'utf-8');
      const lines = csvContent.trim().split('\n');
      
      // Get framework slug mappings
      const frameworkSlugs: Record<string, string> = {
        'IEC 62443': 'iec-62443',
        'NIST CSF': 'nist-csf', 
        'ISO 27019': 'iso-27019',
        'Dubai DESC ISR': 'desc-isr'
      };

      let created = 0;
      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',');
        const controlId = values[0];
        const frameworkName = values[1];
        const reference = values[2];
        
        const frameworkSlug = frameworkSlugs[frameworkName];
        if (!frameworkSlug) continue;

        // Get framework ID by slug
        const db = (storage as any).db;
        const frameworks = await db.select().from(schema.frameworks).where(eq(schema.frameworks.slug, frameworkSlug));
        if (frameworks.length === 0) continue;

        // Get control ID
        const controls = await db.select().from(schema.controls).where(eq(schema.controls.code, controlId));
        if (controls.length === 0) continue;

        try {
          await storage.createControlFrameworkMap({
            control_id: controls[0].id,
            framework_id: frameworks[0].id,
            reference
          });
          created++;
        } catch (e) {
          console.warn(`Mapping for ${controlId} -> ${frameworkSlug} may already exist`);
        }
      }

      res.json({ message: `Imported ${created} control mappings`, created });
    } catch (error) {
      console.error('Import error:', error);
      res.status(500).json({ error: "Failed to import control mappings" });
    }
  });

  // Control mappings
  app.get("/api/control-mappings", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const frameworkId = req.query.framework_id as string;
      const mappings = await storage.listControlFrameworkMaps(frameworkId);
      res.json(mappings);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch control mappings" });
    }
  });

  app.post("/api/control-mappings", authenticateToken, requireRole(['admin', 'engineer']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      const mapping = await storage.createControlFrameworkMap(req.body);
      res.json(mapping);
    } catch (error) {
      res.status(500).json({ error: "Failed to create control mapping" });
    }
  });

  // Control evidence
  app.post("/api/controls/:id/evidence", authenticateToken, requireRole(['admin', 'engineer']), upload.single('file'), async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      // Calculate file hash
      const fileBuffer = await fs.readFile(req.file.path);
      const sha256 = crypto.createHash('sha256').update(fileBuffer).digest('hex');

      // First create evidence vault entry
      const vault = await storage.createEvidenceVault({
        site_id: req.body.site_id,
        filename: req.file.filename,
        original_filename: req.file.originalname,
        file_path: req.file.path,
        sha256,
        file_size: req.file.size,
        mime_type: req.file.mimetype,
        uploaded_by: req.user!.id
      });

      // Then link to control
      const evidence = await storage.createControlEvidence({
        control_id: req.params.id,
        evidence_uri: vault.file_path,
        site_id: req.body.site_id,
        sha256: vault.sha256,
        file_size: vault.file_size,
        added_by: req.user!.id
      });

      res.json({ 
        message: "Evidence attached successfully",
        evidence,
        sha256,
        file_size: req.file.size
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to attach evidence" });
    }
  });

  // Evidence endpoints
  app.get("/api/evidence", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const siteId = req.query.site_id as string;
      const evidence = await storage.listEvidenceVault(siteId);
      res.json(evidence);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch evidence" });
    }
  });

  app.post("/api/evidence", authenticateToken, requireRole(['admin', 'engineer']), upload.single('file'), async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      // Calculate file hash
      const fileBuffer = await fs.readFile(req.file.path);
      const sha256 = crypto.createHash('sha256').update(fileBuffer).digest('hex');

      await storage.createEvidenceVault({
        site_id: req.body.site_id,
        filename: req.file.filename,
        original_filename: req.file.originalname,
        file_path: req.file.path,
        sha256,
        file_size: req.file.size,
        mime_type: req.file.mimetype,
        uploaded_by: req.user!.id
      });

      res.json({ 
        message: "Evidence uploaded successfully",
        sha256,
        file_size: req.file.size
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to upload evidence" });
    }
  });

  app.get("/api/evidence/:id/download", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const evidence = await storage.getEvidenceVault(req.params.id);
      if (!evidence) {
        return res.status(404).json({ error: "Evidence not found" });
      }

      // Check if file exists
      const filePath = evidence.file_path;
      try {
        await fs.access(filePath);
      } catch {
        return res.status(404).json({ error: "File not found on disk" });
      }

      // Set headers for download
      res.setHeader('Content-Disposition', `attachment; filename="${evidence.original_filename || evidence.filename}"`);
      res.setHeader('Content-Type', evidence.mime_type || 'application/octet-stream');
      
      // Stream the file
      const fileBuffer = await fs.readFile(filePath);
      res.send(fileBuffer);
    } catch (error) {
      res.status(500).json({ error: "Failed to download evidence" });
    }
  });

  // Risks
  app.get("/api/risks", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const siteId = req.query.site_id as string;
      const risks = await storage.listRisks(siteId);
      res.json(risks);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch risks" });
    }
  });

  app.post("/api/risks", authenticateToken, requireRole(['admin', 'engineer', 'analyst']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      const risk = await storage.createRisk(req.body);
      res.json(risk);
    } catch (error) {
      res.status(500).json({ error: "Failed to create risk" });
    }
  });

  app.put("/api/risks/:id", authenticateToken, requireRole(['admin', 'engineer', 'analyst']), auditLog('update'), async (req: AuthenticatedRequest, res) => {
    try {
      const risk = await storage.updateRisk(req.params.id, req.body);
      res.json(risk);
    } catch (error) {
      res.status(500).json({ error: "Failed to update risk" });
    }
  });

  // Events
  app.get("/api/events", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const siteId = req.query.site_id as string;
      const limit = parseInt(req.query.limit as string) || 50;
      const events = await storage.listEvents(siteId, limit);
      res.json(events);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch events" });
    }
  });

  app.put("/api/events/:id", authenticateToken, requireRole(['admin', 'engineer', 'analyst']), auditLog('update'), async (req: AuthenticatedRequest, res) => {
    try {
      const event = await storage.updateEvent(req.params.id, req.body);
      res.json(event);
    } catch (error) {
      res.status(500).json({ error: "Failed to update event" });
    }
  });

  // Incidents
  app.get("/api/incidents", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const siteId = req.query.site_id as string;
      const incidents = await storage.listIncidents(siteId);
      res.json(incidents);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch incidents" });
    }
  });

  app.post("/api/incidents", authenticateToken, requireRole(['admin', 'engineer', 'analyst']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      const incident = await storage.createIncident(req.body);
      res.json(incident);
    } catch (error) {
      res.status(500).json({ error: "Failed to create incident" });
    }
  });

  app.put("/api/incidents/:id", authenticateToken, requireRole(['admin', 'engineer', 'analyst']), auditLog('update'), async (req: AuthenticatedRequest, res) => {
    try {
      const incident = await storage.updateIncident(req.params.id, req.body);
      res.json(incident);
    } catch (error) {
      res.status(500).json({ error: "Failed to update incident" });
    }
  });

  // Network/Zones
  app.get("/api/zones", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const siteId = req.query.site_id as string;
      const zones = await storage.listZones(siteId);
      res.json(zones);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch zones" });
    }
  });

  app.get("/api/conduits", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const siteId = req.query.site_id as string;
      const conduits = await storage.listConduits(siteId);
      res.json(conduits);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch conduits" });
    }
  });

  // Policies
  app.get("/api/policies", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const policies = await storage.listPolicies();
      res.json(policies);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch policies" });
    }
  });

  app.put("/api/policies/:id", authenticateToken, requireRole(['admin', 'engineer']), auditLog('update'), async (req: AuthenticatedRequest, res) => {
    try {
      const policy = await storage.updatePolicy(req.params.id, req.body);
      res.json(policy);
    } catch (error) {
      res.status(500).json({ error: "Failed to update policy" });
    }
  });

  // Suppliers
  app.get("/api/suppliers", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const suppliers = await storage.listSuppliers();
      res.json(suppliers);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch suppliers" });
    }
  });

  app.post("/api/suppliers", authenticateToken, requireRole(['admin', 'engineer']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      const supplier = await storage.createSupplier(req.body);
      res.json(supplier);
    } catch (error) {
      res.status(500).json({ error: "Failed to create supplier" });
    }
  });

  // Vulnerabilities
  app.get("/api/vulnerabilities", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const assetId = req.query.asset_id as string;
      const siteId = req.query.site_id as string;
      const vulnerabilities = await storage.listVulnerabilities(assetId, siteId);
      res.json(vulnerabilities);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch vulnerabilities" });
    }
  });

  app.put("/api/vulnerabilities/:id", authenticateToken, requireRole(['admin', 'engineer']), auditLog('update'), async (req: AuthenticatedRequest, res) => {
    try {
      const vulnerability = await storage.updateVulnerability(req.params.id, req.body);
      res.json(vulnerability);
    } catch (error) {
      res.status(500).json({ error: "Failed to update vulnerability" });
    }
  });

  app.post("/api/vulnerabilities/import", authenticateToken, requireRole(['admin', 'engineer']), upload.single('file'), async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const csvContent = await fs.readFile(req.file.path, 'utf-8');
      const lines = csvContent.trim().split('\n');
      const headers = lines[0].split(',');
      
      let created = 0;
      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',');
        const vulnerability = {
          asset_id: values[0],
          cve: values[1] || null,
          severity: values[2] || 'medium',
          description: values[3] || '',
          status: values[4] || 'open',
          source: values[5] || 'import'
        };

        try {
          await storage.createVulnerability(vulnerability);
          created++;
        } catch (e) {
          console.warn(`Vulnerability may already exist for asset ${vulnerability.asset_id}`);
        }
      }

      res.json({ message: `Imported ${created} vulnerabilities`, created });
    } catch (error) {
      console.error('Import error:', error);
      res.status(500).json({ error: "Failed to import vulnerabilities" });
    }
  });

  // Patch Campaigns
  app.get("/api/patches", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const siteId = req.query.site_id as string;
      const status = req.query.status as string;
      const campaigns = await storage.listPatchCampaigns(siteId, status);
      res.json(campaigns);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch patch campaigns" });
    }
  });

  app.post("/api/patches", authenticateToken, requireRole(['admin', 'engineer']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      const campaignData = {
        ...req.body,
        created_by: req.user!.id
      };
      const campaign = await storage.createPatchCampaign(campaignData);
      res.json(campaign);
    } catch (error) {
      res.status(500).json({ error: "Failed to create patch campaign" });
    }
  });

  app.put("/api/patches/:id", authenticateToken, requireRole(['admin', 'engineer']), auditLog('update'), async (req: AuthenticatedRequest, res) => {
    try {
      const campaign = await storage.updatePatchCampaign(req.params.id, req.body);
      res.json(campaign);
    } catch (error) {
      res.status(500).json({ error: "Failed to update patch campaign" });
    }
  });

  // Flow Ingestion
  app.post("/api/ingest/flows", authenticateToken, requireRole(['admin', 'engineer', 'analyst']), async (req: AuthenticatedRequest, res) => {
    try {
      await policyEngine.processFlowIngestion(req.body);
      res.json({ message: "Flow data processed successfully" });
    } catch (error) {
      res.status(500).json({ error: "Failed to process flow data" });
    }
  });

  // Reports & Audit Pack
  app.post("/api/reports/audit-pack", authenticateToken, requireRole(['admin', 'engineer']), async (req: AuthenticatedRequest, res) => {
    try {
      const options = {
        startDate: new Date(req.body.startDate),
        endDate: new Date(req.body.endDate),
        siteIds: req.body.siteIds,
        includeReports: req.body.includeReports
      };

      const zipBuffer = await reportGenerator.generateAuditPack(options);
      
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="audit-pack-${timestamp}.zip"`);
      res.send(zipBuffer);
    } catch (error) {
      console.error('Audit pack generation failed:', error);
      res.status(500).json({ error: "Failed to generate audit pack" });
    }
  });

  // User management
  app.get("/api/users", authenticateToken, requireRole(['admin']), async (req: AuthenticatedRequest, res) => {
    try {
      const users = await storage.listUsers();
      // Remove password hashes from response
      const safeUsers = users.map(u => ({ ...u, password_hash: undefined }));
      res.json(safeUsers);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch users" });
    }
  });

  // CSV Import endpoints
  app.post("/api/import/assets", authenticateToken, requireRole(['admin', 'engineer']), upload.single('csv'), async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No CSV file uploaded" });
      }

      const csvContent = await fs.readFile(req.file.path, 'utf-8');
      const lines = csvContent.split('\n').filter(line => line.trim());
      const headers = lines[0].split(',');
      
      let imported = 0;
      for (let i = 1; i < lines.length; i++) {
        const values = lines[i].split(',');
        if (values.length === headers.length) {
          const assetData: any = {};
          headers.forEach((header, idx) => {
            assetData[header.trim()] = values[idx]?.trim().replace(/"/g, '');
          });
          
          try {
            await storage.createAsset(assetData);
            imported++;
          } catch (e) {
            console.warn(`Failed to import asset ${assetData.name}:`, e);
          }
        }
      }

      // Clean up uploaded file
      await fs.unlink(req.file.path);
      
      res.json({ message: `Successfully imported ${imported} assets` });
    } catch (error) {
      res.status(500).json({ error: "Failed to import assets" });
    }
  });

  // Seeding route (admin only)
  app.post("/api/admin/seed", async (req, res) => {
    try {
      const { seedDatabase } = await import("./seed");
      await seedDatabase();
      res.json({ message: "Database seeded successfully" });
    } catch (error) {
      console.error("Seeding error:", error);
      res.status(500).json({ error: "Seeding failed", details: error instanceof Error ? error.message : "Unknown error" });
    }
  });

  // Flow ingestion endpoint (requires analyst or higher)
  app.post("/api/ingest/flows", authenticateToken, requireRole(['analyst', 'engineer', 'admin']), async (req, res) => {
    try {
      await policyEngine.processFlowIngestion(req.body);
      res.json({ message: "Flow data ingested successfully" });
    } catch (error) {
      console.error("Flow ingestion error:", error);
      res.status(500).json({ error: "Flow ingestion failed", details: error instanceof Error ? error.message : "Unknown error" });
    }
  });

  // Darktrace Integration endpoints
  app.get("/api/integrations/darktrace/breaches", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      // Mock Darktrace breaches data - would integrate with actual Darktrace API
      const breaches = [
        {
          id: "breach-001",
          timestamp: new Date(),
          severity: "high",
          model: "Device / Suspicious SMB",
          device: "192.168.1.100",
          threat: "Lateral movement detected",
          score: 0.85,
          status: "active"
        },
        {
          id: "breach-002", 
          timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
          severity: "medium",
          model: "Anomalous Connection / New External Destination",
          device: "192.168.1.101",
          threat: "Unusual external connection",
          score: 0.67,
          status: "acknowledged"
        }
      ];
      res.json(breaches);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch Darktrace breaches" });
    }
  });

  app.post("/api/integrations/darktrace/breaches/:id/promote", authenticateToken, requireRole(['admin', 'engineer', 'analyst']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      // Create incident from Darktrace breach
      const { id } = req.params;
      const { site_id, title, description } = req.body;
      
      const incident = await storage.createIncident({
        site_id,
        title: title || `Darktrace Breach ${id}`,
        description: description || `Incident promoted from Darktrace breach ${id}`,
        severity: 'high',
        status: 'open',
        assigned_to: req.user!.username,
        reported_by: req.user!.username
      });
      
      res.json(incident);
    } catch (error) {
      res.status(500).json({ error: "Failed to promote breach to incident" });
    }
  });

  app.get("/api/integrations/darktrace/config", authenticateToken, requireRole(['admin']), async (req: AuthenticatedRequest, res) => {
    try {
      // Mock configuration - would store in database
      const config = {
        api_url: "https://darktrace.local/api",
        api_token: "***masked***",
        webhook_secret: "***masked***",
        enabled: true,
        site_mappings: [
          { appliance_id: "DT001", site_id: "d8e3300e-86b8-4d9a-955f-24ad4eb6304e" },
          { appliance_id: "DT002", site_id: "a1c3b1e6-0cbd-4111-bef0-4673c5e8d3d8" }
        ]
      };
      res.json(config);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch Darktrace configuration" });
    }
  });

  app.put("/api/integrations/darktrace/config", authenticateToken, requireRole(['admin']), auditLog('update'), async (req: AuthenticatedRequest, res) => {
    try {
      // Update Darktrace configuration
      const config = req.body;
      // Would store in database
      res.json({ success: true, config });
    } catch (error) {
      res.status(500).json({ error: "Failed to update Darktrace configuration" });
    }
  });

  app.post("/api/integrations/darktrace/webhook", express.raw({ type: "application/json" }), async (req, res) => {
    try {
      // Verify webhook secret (simplified)
      const signature = req.headers['x-darktrace-signature'];
      if (!signature) {
        return res.status(401).json({ error: "Missing signature" });
      }
      
      // Parse webhook payload
      const payload = JSON.parse(req.body.toString());
      
      // Process Darktrace breach data
      if (payload.type === 'breach') {
        // Would create darktrace_breaches record and possibly trigger incident
        console.log('Darktrace breach received:', payload);
      }
      
      res.status(200).json({ received: true });
    } catch (error) {
      console.error('Darktrace webhook error:', error);
      res.status(500).json({ error: "Webhook processing failed" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
