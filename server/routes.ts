import express from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { createReadStream } from 'fs';
import { createServer } from 'http';
import archiver from 'archiver';
import { parse } from 'csv-parse/sync';
import { db } from './storage.js';
import * as schema from '../shared/schema.js';
import { User } from '../shared/schema.js';
import { eq, and, or, isNull, sql, desc, asc, like, inArray, gte } from 'drizzle-orm';
import type { Request, Response, NextFunction } from 'express';
import { verifyPassword, generateToken } from './auth.js';
import { storage } from './storage.js';
// import { generateExecutivePDFReport, generateCompliancePDFReport, generateOperationsPDFReport } from './reports.js';

// Extend Request interface for authenticated requests
interface AuthenticatedRequest extends Request {
  user?: User;
}

// Development mode check
const isDev = process.env.NODE_ENV === 'development';

// Configure multer for file uploads
const upload = multer({ 
  dest: 'uploads/',
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
  }
});

// JWT middleware
export const authenticateToken = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.sendStatus(401);
  }

  const secret = process.env.JWT_SECRET || 'your-secret-key';
  jwt.verify(token, secret, (err: any, user: any) => {
    if (err) return res.sendStatus(403);
    req.user = user;
    next();
  });
};

// Role-based access control middleware
export const requireRole = (roles: string[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: "Insufficient permissions" });
    }
    next();
  };
};

// Audit logging middleware  
export const auditLog = (action: string) => {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const originalJson = res.json;
    
    res.json = function(data) {
      // Capture response for audit log
      setImmediate(async () => {
        try {
          if (req.user && res.statusCode < 400) {
            await storage.createAuditLog({
              user_id: req.user.id,
              action,
              entity_type: req.route?.path || req.path,
              entity_id: req.params?.id || null,
              details: {
                method: req.method,
                path: req.path,
                body: req.body,
                params: req.params,
                query: req.query
              }
            });
          }
        } catch (error) {
          console.error('Audit log error:', error);
        }
      });
      
      return originalJson.call(this, data);
    };
    
    next();
  };
};

export function registerRoutes(app: express.Application) {

  // Health check
  app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // CSP violation reporting endpoint
  app.post('/api/csp-report', (req, res) => {
    console.log('CSP Violation:', JSON.stringify(req.body, null, 2));
    res.status(204).end();
  });

  // Auth routes
  app.post('/api/auth/login', async (req, res) => {
    try {
      const { login, password } = req.body; // Can be username or email
      
      // Try to find user by username or email
      let user = await storage.getUserByUsername(login);
      if (!user) {
        user = await storage.getUserByEmail(login);
      }
      
      if (!user || !user.active) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      
      // Verify password
      const isValidPassword = await verifyPassword(password, user.password_hash);
      if (!isValidPassword) {
        return res.status(401).json({ error: 'Invalid credentials' });
      }
      
      // Generate JWT token
      const token = generateToken(user);
      
      // Return user data without password hash
      const { password_hash, ...userData } = user;
      res.json({ token, user: userData });
    } catch (error) {
      console.error('Login error:', error);
      res.status(401).json({ error: 'Invalid credentials' });
    }
  });

  app.post('/api/auth/verify', authenticateToken, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.user });
  });

  app.post('/api/auth/logout', authenticateToken, (req: AuthenticatedRequest, res) => {
    // In a real app, you'd invalidate the token here
    res.json({ message: 'Logged out successfully' });
  });

  // Sites management
  app.get("/api/sites", isDev ? [] : authenticateToken, async (req: AuthenticatedRequest, res) => {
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

  app.put("/api/sites/:id", authenticateToken, requireRole(['admin', 'engineer']), auditLog('update'), async (req: AuthenticatedRequest, res) => {
    try {
      const site = await storage.updateSite(req.params.id, req.body);
      res.json(site);
    } catch (error) {
      res.status(500).json({ error: "Failed to update site" });
    }
  });

  app.delete("/api/sites/:id", authenticateToken, requireRole(['admin']), auditLog('delete'), async (req: AuthenticatedRequest, res) => {
    try {
      await storage.deleteSite(req.params.id);
      res.json({ message: "Site deleted successfully" });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete site" });
    }
  });

  // Zones management
  app.get("/api/zones", isDev ? [] : authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const siteId = req.query.site_id as string;
      const zones = await storage.listZones(siteId);
      res.json(zones);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch zones" });
    }
  });

  app.post("/api/zones", authenticateToken, requireRole(['admin', 'engineer']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      const zone = await storage.createZone(req.body);
      res.json(zone);
    } catch (error) {
      res.status(500).json({ error: "Failed to create zone" });
    }
  });

  app.put("/api/zones/:id", authenticateToken, requireRole(['admin', 'engineer']), auditLog('update'), async (req: AuthenticatedRequest, res) => {
    try {
      const zone = await storage.updateZone(req.params.id, req.body);
      res.json(zone);
    } catch (error) {
      res.status(500).json({ error: "Failed to update zone" });
    }
  });

  app.delete("/api/zones/:id", authenticateToken, requireRole(['admin']), auditLog('delete'), async (req: AuthenticatedRequest, res) => {
    try {
      await storage.deleteZone(req.params.id);
      res.json({ message: "Zone deleted successfully" });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete zone" });
    }
  });

  // Conduits management
  app.get("/api/conduits", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const siteId = req.query.site_id as string;
      const conduits = await storage.listConduits(siteId);
      res.json(conduits);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch conduits" });
    }
  });

  app.post("/api/conduits", authenticateToken, requireRole(['admin', 'engineer']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      const conduit = await storage.createConduit(req.body);
      res.json(conduit);
    } catch (error) {
      res.status(500).json({ error: "Failed to create conduit" });
    }
  });

  app.put("/api/conduits/:id", authenticateToken, requireRole(['admin', 'engineer']), auditLog('update'), async (req: AuthenticatedRequest, res) => {
    try {
      const conduit = await storage.updateConduit(req.params.id, req.body);
      res.json(conduit);
    } catch (error) {
      res.status(500).json({ error: "Failed to update conduit" });
    }
  });

  app.delete("/api/conduits/:id", authenticateToken, requireRole(['admin']), auditLog('delete'), async (req: AuthenticatedRequest, res) => {
    try {
      await storage.deleteConduit(req.params.id);
      res.json({ message: "Conduit deleted successfully" });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete conduit" });
    }
  });

  // Assets management
  app.get("/api/assets", isDev ? [] : authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const siteId = req.query.site_id as string;
      const assets = await storage.listAssets(siteId);
      res.json(assets);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch assets" });
    }
  });

  app.post("/api/assets", authenticateToken, requireRole(['admin', 'engineer']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      const asset = await storage.createAsset(req.body);
      res.json(asset);
    } catch (error) {
      res.status(500).json({ error: "Failed to create asset" });
    }
  });

  app.put("/api/assets/:id", authenticateToken, requireRole(['admin', 'engineer']), auditLog('update'), async (req: AuthenticatedRequest, res) => {
    try {
      const asset = await storage.updateAsset(req.params.id, req.body);
      res.json(asset);
    } catch (error) {
      res.status(500).json({ error: "Failed to update asset" });
    }
  });

  app.delete("/api/assets/:id", authenticateToken, requireRole(['admin']), auditLog('delete'), async (req: AuthenticatedRequest, res) => {
    try {
      await storage.deleteAsset(req.params.id);
      res.json({ message: "Asset deleted successfully" });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete asset" });
    }
  });

  // Risks management
  app.get("/api/risks", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const siteId = req.query.site_id as string;
      const risks = await storage.listRisks(siteId);
      res.json(risks);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch risks" });
    }
  });

  app.post("/api/risks", authenticateToken, requireRole(['admin', 'engineer']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      const risk = await storage.createRisk(req.body);
      res.json(risk);
    } catch (error) {
      res.status(500).json({ error: "Failed to create risk" });
    }
  });

  app.put("/api/risks/:id", authenticateToken, requireRole(['admin', 'engineer']), auditLog('update'), async (req: AuthenticatedRequest, res) => {
    try {
      const risk = await storage.updateRisk(req.params.id, req.body);
      res.json(risk);
    } catch (error) {
      res.status(500).json({ error: "Failed to update risk" });
    }
  });

  app.delete("/api/risks/:id", authenticateToken, requireRole(['admin']), auditLog('delete'), async (req: AuthenticatedRequest, res) => {
    try {
      await storage.deleteRisk(req.params.id);
      res.json({ message: "Risk deleted successfully" });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete risk" });
    }
  });

  // Events management
  app.get("/api/events", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const siteId = req.query.site_id as string;
      const limit = parseInt(req.query.limit as string) || 100;
      const events = await storage.listEvents(siteId, limit);
      res.json(events);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch events" });
    }
  });

  app.post("/api/events", authenticateToken, requireRole(['admin', 'engineer']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      const event = await storage.createEvent(req.body);
      res.json(event);
    } catch (error) {
      res.status(500).json({ error: "Failed to create event" });
    }
  });

  app.put("/api/events/:id", authenticateToken, requireRole(['admin', 'engineer']), auditLog('update'), async (req: AuthenticatedRequest, res) => {
    try {
      const event = await storage.updateEvent(req.params.id, req.body);
      res.json(event);
    } catch (error) {
      res.status(500).json({ error: "Failed to update event" });
    }
  });

  // Incidents management
  app.get("/api/incidents", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const siteId = req.query.site_id as string;
      const incidents = await storage.listIncidents(siteId);
      res.json(incidents);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch incidents" });
    }
  });

  app.post("/api/incidents", authenticateToken, requireRole(['admin', 'engineer']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      const incident = await storage.createIncident(req.body);
      res.json(incident);
    } catch (error) {
      res.status(500).json({ error: "Failed to create incident" });
    }
  });

  app.put("/api/incidents/:id", authenticateToken, requireRole(['admin', 'engineer']), auditLog('update'), async (req: AuthenticatedRequest, res) => {
    try {
      const incident = await storage.updateIncident(req.params.id, req.body);
      res.json(incident);
    } catch (error) {
      res.status(500).json({ error: "Failed to update incident" });
    }
  });

  // Policies management
  app.get("/api/policies", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const policies = await storage.listPolicies();
      res.json(policies);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch policies" });
    }
  });

  app.post("/api/policies", authenticateToken, requireRole(['admin', 'engineer']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      const policy = await storage.createPolicy(req.body);
      res.json(policy);
    } catch (error) {
      res.status(500).json({ error: "Failed to create policy" });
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

  app.delete("/api/policies/:id", authenticateToken, requireRole(['admin']), auditLog('delete'), async (req: AuthenticatedRequest, res) => {
    try {
      await storage.deletePolicy(req.params.id);
      res.json({ message: "Policy deleted successfully" });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete policy" });
    }
  });

  // Users management  
  app.get("/api/users", authenticateToken, requireRole(['admin']), async (req: AuthenticatedRequest, res) => {
    try {
      const users = await storage.listUsers();
      res.json(users);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch users" });
    }
  });

  app.post("/api/users", authenticateToken, requireRole(['admin']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      const user = await storage.createUser(req.body);
      res.json(user);
    } catch (error) {
      res.status(500).json({ error: "Failed to create user" });
    }
  });

  app.put("/api/users/:id", authenticateToken, requireRole(['admin']), auditLog('update'), async (req: AuthenticatedRequest, res) => {
    try {
      const user = await storage.updateUser(req.params.id, req.body);
      res.json(user);
    } catch (error) {
      res.status(500).json({ error: "Failed to update user" });
    }
  });

  app.delete("/api/users/:id", authenticateToken, requireRole(['admin']), auditLog('delete'), async (req: AuthenticatedRequest, res) => {
    try {
      await storage.deleteUser(req.params.id);
      res.json({ message: "User deleted successfully" });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete user" });
    }
  });

  // Suppliers management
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

  app.put("/api/suppliers/:id", authenticateToken, requireRole(['admin', 'engineer']), auditLog('update'), async (req: AuthenticatedRequest, res) => {
    try {
      const supplier = await storage.updateSupplier(req.params.id, req.body);
      res.json(supplier);
    } catch (error) {
      res.status(500).json({ error: "Failed to update supplier" });
    }
  });

  app.delete("/api/suppliers/:id", authenticateToken, requireRole(['admin']), auditLog('delete'), async (req: AuthenticatedRequest, res) => {
    try {
      await storage.deleteSupplier(req.params.id);
      res.json({ message: "Supplier deleted successfully" });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete supplier" });
    }
  });

  // Vulnerabilities management
  app.get("/api/vulnerabilities", isDev ? [] : authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const siteId = req.query.site_id as string;
      const vulnerabilities = await storage.listVulnerabilities(siteId);
      res.json(vulnerabilities);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch vulnerabilities" });
    }
  });

  app.post("/api/vulnerabilities", authenticateToken, requireRole(['admin', 'engineer']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      const vulnerability = await storage.createVulnerability(req.body);
      res.json(vulnerability);
    } catch (error) {
      res.status(500).json({ error: "Failed to create vulnerability" });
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

  app.delete("/api/vulnerabilities/:id", authenticateToken, requireRole(['admin']), auditLog('delete'), async (req: AuthenticatedRequest, res) => {
    try {
      await storage.deleteVulnerability(req.params.id);
      res.json({ message: "Vulnerability deleted successfully" });
    } catch (error) {
      res.status(500).json({ error: "Failed to delete vulnerability" });
    }
  });

  // Navigation badges endpoint
  app.get("/api/nav/badges", isDev ? [] : authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      // Count backup issues
      const backupIssues = await db.select({ count: sql`count(*)` })
        .from(schema.jobs)
        .where(and(
          like(schema.jobs.id, '%backup%'),
          eq(schema.jobs.status, 'failed')
        ));

      const backupStatus = backupIssues[0]?.count > 0 ? "error" : "ok";

      // Count certificate expiry issues (within 30 days)
      const now = new Date();
      const thirtyDaysFromNow = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      
      const certIssues = await db.select({ count: sql`count(*)` })
        .from(schema.certificates)
        .where(
          and(
            gte(schema.certificates.expires_at, now.toISOString()),
            sql`${schema.certificates.expires_at} <= ${thirtyDaysFromNow.toISOString()}`
          )
        );

      const certStatus = certIssues[0]?.count > 0 ? "warning" : "ok";

      // Count patch campaigns that are overdue
      const patchIssues = await db.select({ count: sql`count(*)` })
        .from(schema.patch_campaigns)
        .where(
          and(
            sql`${schema.patch_campaigns.deadline} < ${now.toISOString()}`,
            sql`${schema.patch_campaigns.status} != 'completed'`
          )
        );

      const patchStatus = patchIssues[0]?.count > 0 ? "error" : "ok";

      // Count open vulnerabilities (critical/high)
      const vulnIssues = await db.select({ count: sql`count(*)` })
        .from(schema.vulnerabilities)
        .where(
          and(
            inArray(schema.vulnerabilities.severity, ['critical', 'high']),
            eq(schema.vulnerabilities.status, 'open')
          )
        );

      const vulnStatus = vulnIssues[0]?.count > 0 ? "error" : "ok";

      const badges = [
        { path: "/backups", status: backupStatus },
        { path: "/certificates", status: certStatus },
        { path: "/patches", status: patchStatus },
        { path: "/vulnerabilities", status: vulnStatus }
      ];

      res.json(badges);
    } catch (error) {
      console.error('Failed to fetch navigation badges:', error);
      res.status(500).json({ error: "Failed to fetch navigation badges" });
    }
  });

  // Evidence vault management
  app.get("/api/evidence", isDev ? [] : authenticateToken, async (req: AuthenticatedRequest, res) => {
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

      const evidence = await storage.createEvidenceVault({
        site_id: req.body.site_id,
        filename: req.file.filename,
        original_filename: req.file.originalname,
        file_path: req.file.path,
        sha256,
        file_size: req.file.size,
        mime_type: req.file.mimetype,
        uploaded_by: req.user!.id,
        tags: req.body.tags ? req.body.tags.split(',').map((t: string) => t.trim()) : [],
        notes: req.body.notes || ''
      });

      res.json(evidence);
    } catch (error) {
      res.status(500).json({ error: "Failed to upload evidence" });
    }
  });

  // Overview dashboard data endpoint
  app.get("/api/overview", isDev ? [] : authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const siteId = req.query.site_id as string;
      const overview = await storage.getDashboardStats(siteId);
      res.json(overview);
    } catch (error) {
      console.error('Failed to fetch overview data:', error);
      res.status(500).json({ error: "Failed to fetch overview data" });
    }
  });

  // Frameworks & Controls (no auth in dev mode)
  app.get("/api/frameworks", isDev ? [] : [authenticateToken], async (req: AuthenticatedRequest, res) => {
    try {
      const frameworks = await db.select().from(schema.frameworks).orderBy(schema.frameworks.created_at);
      res.json(frameworks);
    } catch (error) {
      console.error('Failed to fetch frameworks:', error);
      res.status(500).json({ error: "Failed to fetch frameworks" });
    }
  });

  app.get("/api/controls", isDev ? [] : authenticateToken, async (req: AuthenticatedRequest, res) => {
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

  // Framework seed endpoint with UPSERT by slug (no auth in dev mode)
  app.post("/api/frameworks/seed", isDev ? [] : [authenticateToken, requireRole(['admin']), auditLog('create')], async (req: AuthenticatedRequest, res) => {
    try {
      // First clean up duplicates and add slugs
      // Delete existing frameworks to clean up duplicates
      await db.delete(schema.frameworks);
      
      const frameworks = [
        // Original 10 frameworks
        { code: "IEC62443", slug: "iec-62443", name: "IEC 62443", description: "IEC 62443 industrial automation and control systems security standard (all parts family)", version: "2018", type: "controls" },
        { code: "NIST_CSF", slug: "nist-csf-2.0", name: "NIST Cybersecurity Framework", description: "NIST Cybersecurity Framework 2.0 for improving critical infrastructure cybersecurity", version: "2.0", type: "controls" },
        { code: "NIST80082", slug: "nist-800-82", name: "NIST SP 800-82", description: "NIST SP 800-82 Guide to Industrial Control Systems (ICS/OT) Security", version: "Rev 3", type: "controls" },
        { code: "ISO27001", slug: "iso-27001-2022", name: "ISO/IEC 27001:2022", description: "ISO/IEC 27001:2022 Information Security Management System standard", version: "2022", type: "controls" },
        { code: "ISO27019", slug: "iso-27019", name: "ISO/IEC 27019", description: "ISO/IEC 27019 Information security controls for the energy utility industry (energy/OT)", version: "2017", type: "controls" },
        { code: "NERC_CIP", slug: "nerc-cip", name: "NERC CIP", description: "NERC CIP Critical Infrastructure Protection standards (CIP-002 through CIP-013)", version: "v7", type: "controls" },
        { code: "CIS_CONTROLS", slug: "cis-controls-v8", name: "CIS Controls v8", description: "CIS Controls v8 cybersecurity best practices (mapped to OT where applicable)", version: "8.1", type: "controls" },
        { code: "MITRE_ATTCK_ICS", slug: "mitre-attck-ics", name: "MITRE ATT&CK for ICS", description: "MITRE ATT&CK for Industrial Control Systems tactics and techniques library", version: "15", type: "techniques" },
        { code: "UAE_NESA_IAS", slug: "uae-nesa-ias", name: "UAE NESA IA Standard", description: "UAE National Electronic Security Authority Information Assurance Standard controls", version: "2.0", type: "controls" },
        { code: "DUBAI_ISR", slug: "dubai-isr-v2", name: "Dubai ISR v2", description: "Dubai Information Security Requirements (ISR) baseline controls version 2", version: "2.0", type: "controls" },
        
        // Additional 30 OT/ICS frameworks (11-40)
        { code: "ISO15408", slug: "iso-iec-15408", name: "ISO/IEC 15408 (Common Criteria for OT devices)", description: "Common Criteria for Information Technology Security Evaluation adapted for OT devices", version: "3.1", type: "controls" },
        { code: "ISA95", slug: "isa-95", name: "ISA 95 (Enterprise–Control Integration)", description: "ISA-95 Enterprise-Control System Integration standard for manufacturing operations", version: "2018", type: "controls" },
        { code: "ISA84", slug: "isa-iec-tr-84", name: "ISA/IEC TR 84.00.09 (Cybersecurity for SIS)", description: "Technical Report on cybersecurity for Safety Instrumented Systems", version: "2021", type: "controls" },
        { code: "IIC_SEC", slug: "iic-security", name: "Industrial Internet Consortium (IIC) Security Framework", description: "IIC Security Working Group framework for Industrial IoT systems", version: "1.0", type: "controls" },
        { code: "OGP_CYBER", slug: "ogp-iogp-cyber", name: "OGP / IOGP Cybersecurity Guidelines", description: "International Association of Oil & Gas Producers cybersecurity guidelines", version: "2022", type: "controls" },
        { code: "API1164", slug: "api-1164", name: "API 1164 (Pipeline SCADA Security)", description: "API Recommended Practice for Pipeline SCADA Security", version: "2021", type: "controls" },
        { code: "AWWA_CYBER", slug: "awwa-cyber", name: "AWWA Cybersecurity Guidance (Water Sector)", description: "American Water Works Association cybersecurity guidance for water utilities", version: "2023", type: "controls" },
        { code: "NIST80053", slug: "nist-800-53", name: "NIST SP 800-53 (OT-relevant controls)", description: "NIST SP 800-53 Security Controls for Federal Information Systems (OT-mapped)", version: "Rev 5", type: "controls" },
        { code: "NIST800171", slug: "nist-800-171", name: "NIST SP 800-171 (Supply Chain for ICS vendors)", description: "NIST SP 800-171 Protecting Controlled Unclassified Information in ICS supply chain", version: "Rev 2", type: "controls" },
        { code: "NIST1800", slug: "nist-1800-series", name: "NIST SP 1800 Series (ICS practice guides)", description: "NIST Special Publication 1800 series cybersecurity practice guides for ICS", version: "2024", type: "controls" },
        { code: "API780", slug: "api-780", name: "API 780 (Cybersecurity Risk Assessment for Petrochemicals)", description: "API Standard for Security Risk Assessment Methodology for the Petrochemical Industry", version: "2023", type: "controls" },
        { code: "DOE_C2M2", slug: "doe-c2m2", name: "DOE C2M2 (Energy Sector Maturity Model)", description: "Department of Energy Cybersecurity Capability Maturity Model for the energy sector", version: "2.1", type: "controls" },
        { code: "DHS_CISA_ICS", slug: "dhs-cisa-ics", name: "DHS CISA ICS Advisories (ICS-CERT baseline)", description: "DHS CISA Industrial Control Systems Cyber Emergency Response Team advisories baseline", version: "2024", type: "controls" },
        { code: "ANSI_ISA99", slug: "ansi-isa-99", name: "ANSI/ISA 99 (legacy OT framework)", description: "ANSI/ISA-99 Industrial Automation and Control Systems Security (legacy/superseded by IEC 62443)", version: "2013", type: "controls" },
        { code: "NISTIR8219", slug: "nistir-8219", name: "NISTIR 8219 (ICS Testbeds)", description: "NIST Internal Report 8219 Cybersecurity Framework Manufacturing Profile Testbed", version: "2018", type: "controls" },
        { code: "FERC_REL", slug: "ferc-reliability", name: "FERC Reliability Standards (OT focus)", description: "Federal Energy Regulatory Commission Reliability Standards for bulk electric system cybersecurity", version: "2024", type: "controls" },
        { code: "NATF_SEC", slug: "natf-security", name: "North American Transmission Forum (NATF) Security Practices", description: "NATF Operating Committee cyber and physical security practices for transmission", version: "2023", type: "controls" },
        { code: "ENISA_ICS", slug: "enisa-ics-scada", name: "ENISA Good Practices for ICS/SCADA", description: "European Union Agency for Cybersecurity good practices for industrial control systems", version: "2022", type: "controls" },
        { code: "EU_NIS2", slug: "eu-nis2", name: "EU NIS2 Directive (Critical Infrastructure OT)", description: "European Union Network and Information Security Directive 2 for critical infrastructure OT", version: "2023", type: "controls" },
        { code: "CEN_CENELEC", slug: "cen-cenelec-jtc13", name: "CEN-CENELEC JTC 13 Standards (Industrial IoT Security)", description: "CEN-CENELEC Joint Technical Committee 13 standards for Industrial IoT cybersecurity", version: "2024", type: "controls" },
        { code: "UK_NCSC_CAF", slug: "uk-ncsc-caf", name: "UK NCSC Cyber Assessment Framework (CAF)", description: "UK National Cyber Security Centre Cyber Assessment Framework for critical infrastructure", version: "3.0", type: "controls" },
        { code: "OG86", slug: "og86", name: "OG86 (Oil & Gas Cybersecurity Standard)", description: "Oil & Gas UK Guidelines on cyber security in offshore operations", version: "2016", type: "controls" },
        { code: "BSI_ICS", slug: "bsi-ics-security", name: "BSI ICS Security Compendium", description: "German Federal Office for Information Security (BSI) Industrial Control Systems Security Compendium", version: "2023", type: "controls" },
        { code: "ANSSI_ICS", slug: "anssi-ics", name: "ANSSI ICS Cybersecurity Guidelines", description: "French National Cybersecurity Agency (ANSSI) Industrial Control Systems cybersecurity guidelines", version: "2022", type: "controls" },
        { code: "DIN27072", slug: "din-spec-27072", name: "DIN SPEC 27072 (Industrial Control Security)", description: "German DIN SPEC 27072 Requirements for information security in industrial automation", version: "2020", type: "controls" },
        { code: "IEC62351", slug: "iec-62351", name: "IEC 62351 (Power & SCADA Communications Security)", description: "IEC 62351 Power systems management and associated information exchange security", version: "2020", type: "controls" },
        { code: "QATAR_QCERT", slug: "qatar-qcert-ics", name: "Qatar Q-CERT ICS Security Guidelines", description: "Qatar Computer Emergency Response Team Industrial Control Systems security guidelines", version: "2023", type: "controls" },
        { code: "SA_NCA_ESC", slug: "saudi-nca-esc", name: "Saudi Arabia NCA Essential Cybersecurity Controls (with OT annex)", description: "Saudi National Cybersecurity Authority Essential Cybersecurity Controls with OT/ICS annex", version: "2.0", type: "controls" },
        { code: "OMAN_NCF", slug: "oman-ncf-ot", name: "Oman National Cybersecurity Framework (with OT focus)", description: "Sultanate of Oman National Cybersecurity Framework adapted for operational technology", version: "2021", type: "controls" },
        { code: "AU_MALABO", slug: "african-union-malabo", name: "African Union Malabo Convention", description: "African Union Convention on Cyber Security and Personal Data Protection", version: "2014", type: "controls" },
        { code: "SA_NCPF", slug: "south-africa-ncpf", name: "South Africa NCPF (OT/CNI policy framework)", description: "South Africa National Cybersecurity Policy Framework for critical national infrastructure", version: "2024", type: "controls" },
        { code: "NG_NCSP", slug: "nigeria-ncsp-ics", name: "Nigeria National Cybersecurity Policy (ICS/SCADA)", description: "Nigeria National Cybersecurity Policy and Strategy with ICS/SCADA provisions", version: "2021", type: "controls" },
        { code: "ASD_E8_OT", slug: "asd-essential-eight-ot", name: "ASD Essential Eight (adapted for OT)", description: "Australian Signals Directorate Essential Eight cybersecurity controls adapted for operational technology", version: "2023", type: "controls" },
        { code: "AESCSF", slug: "aescsf", name: "AESCSF (Energy Sector Cybersecurity Framework)", description: "Australasian Energy Sector Cybersecurity Framework for energy utilities and infrastructure", version: "2.1", type: "controls" }
      ];

      const created = [];
      for (const framework of frameworks) {
        try {
          // UPSERT by slug - UPDATE existing or INSERT new
          const existing = await db.select().from(schema.frameworks).where(eq(schema.frameworks.slug, framework.slug));
          if (existing.length > 0) {
            // Update existing framework
            await db.update(schema.frameworks)
              .set({
                name: framework.name,
                code: framework.code,
                description: framework.description,
                version: framework.version,
                type: framework.type
              })
              .where(eq(schema.frameworks.slug, framework.slug));
            created.push(existing[0]);
          } else {
            // Insert new framework
            const result = await storage.createFramework(framework);
            created.push(result);
          }
        } catch (e) {
          console.warn(`Framework ${framework.slug} update/insert failed:`, e);
        }
      }

      res.json({ message: `Seeded ${created.length} frameworks`, frameworks: created });
    } catch (error) {
      console.error('Seed error:', error);
      res.status(500).json({ error: "Failed to seed frameworks" });
    }
  });

  // Framework summary with compliance metrics (by slug) (no auth in dev mode)
  app.get("/api/frameworks/:slug/summary", isDev ? [] : [authenticateToken], async (req: AuthenticatedRequest, res) => {
    try {
      const summary = await storage.getFrameworkSummary(req.params.slug);
      res.json(summary);
    } catch (error) {
      res.status(500).json({ error: "Failed to get framework summary" });
    }
  });

  // Framework demo controls endpoint (alias to /api/controls/seed) (no auth in dev mode)
  app.post("/api/frameworks/demo-controls", isDev ? [] : [authenticateToken, requireRole(['admin']), auditLog('create')], async (req: AuthenticatedRequest, res) => {
    try {
      // Get all frameworks
      const frameworks = await db.select().from(schema.frameworks);
      const frameworkMap = new Map(frameworks.map(f => [f.slug, f.id]));
      
      const demoControls = [
        // IEC 62443 Controls (4 controls)
        { framework_slug: 'iec-62443', code: 'SR-1.1', title: 'Human User Identification and Authentication', description: 'The control system shall provide the capability to identify and authenticate all human users', owner: 'Security Team', review_cadence_days: 90, status: 'planned' },
        { framework_slug: 'iec-62443', code: 'SR-1.2', title: 'Software Process and Device Identification and Authentication', description: 'The control system shall provide the capability to identify and authenticate all software processes and devices', owner: 'Engineering Team', review_cadence_days: 90, status: 'planned' },
        { framework_slug: 'iec-62443', code: 'SR-2.1', title: 'Authorization Enforcement', description: 'The control system shall enforce approved authorizations for logical access', owner: 'Security Team', review_cadence_days: 90, status: 'planned' },
        { framework_slug: 'iec-62443', code: 'SR-3.3', title: 'Segmentation', description: 'The control system shall provide the capability to logically segment control system networks', owner: 'Network Team', review_cadence_days: 90, status: 'planned' },
        
        // NIST CSF 2.0 Controls (5 controls)
        { framework_slug: 'nist-csf-2.0', code: 'ID.AM-01', title: 'Physical devices and systems are inventoried', description: 'Maintain an accurate, detailed, and up-to-date inventory of all technology assets', owner: 'Asset Management', review_cadence_days: 180, status: 'planned' },
        { framework_slug: 'nist-csf-2.0', code: 'ID.AM-02', title: 'Software platforms and applications are inventoried', description: 'Maintain an accurate inventory of software platforms and applications', owner: 'Asset Management', review_cadence_days: 180, status: 'planned' },
        { framework_slug: 'nist-csf-2.0', code: 'PR.AC-01', title: 'Identities and credentials are issued, managed, verified, revoked', description: 'Manage user identities and credentials for the enterprise', owner: 'Identity Team', review_cadence_days: 90, status: 'planned' },
        { framework_slug: 'nist-csf-2.0', code: 'DE.CM-01', title: 'Networks and network services are monitored', description: 'Monitor network traffic to detect potential cybersecurity events', owner: 'SOC Team', review_cadence_days: 90, status: 'planned' },
        { framework_slug: 'nist-csf-2.0', code: 'RS.RP-01', title: 'Response plan is executed', description: 'Execute response processes and procedures', owner: 'Incident Response', review_cadence_days: 180, status: 'planned' },
        
        // NIST SP 800-82 Controls (4 controls)
        { framework_slug: 'nist-800-82', code: '3.2.1', title: 'Account Management', description: 'Manage information system accounts, group memberships, privileges, workflow, notifications, deactivations, and authorizations', owner: 'Identity Team', review_cadence_days: 90, status: 'planned' },
        { framework_slug: 'nist-800-82', code: '3.7.2', title: 'System and Information Integrity Policy and Procedures', description: 'Develop, document, and disseminate system and information integrity policy and procedures', owner: 'IT Operations', review_cadence_days: 180, status: 'planned' },
        { framework_slug: 'nist-800-82', code: '5.2.3', title: 'Network Segmentation', description: 'Implement network segmentation for ICS networks based on the criticality and trust levels', owner: 'Network Team', review_cadence_days: 90, status: 'planned' },
        { framework_slug: 'nist-800-82', code: '6.1.1', title: 'Security Awareness and Training Policy', description: 'Develop and maintain security awareness and training policies for ICS personnel', owner: 'Training Team', review_cadence_days: 365, status: 'planned' },
        
        // ISO/IEC 27001:2022 Controls (4 controls)
        { framework_slug: 'iso-27001-2022', code: 'A.5.1', title: 'Information security policies', description: 'Information security policy and topic-specific policies shall be defined', owner: 'Policy Team', review_cadence_days: 365, status: 'planned' },
        { framework_slug: 'iso-27001-2022', code: 'A.8.1', title: 'Inventory of assets', description: 'Assets associated with information and information processing facilities shall be identified', owner: 'Asset Management', review_cadence_days: 180, status: 'planned' },
        { framework_slug: 'iso-27001-2022', code: 'A.9.1', title: 'Business requirements of access control', description: 'Access control policy shall be established, documented and reviewed', owner: 'Access Control', review_cadence_days: 180, status: 'planned' },
        { framework_slug: 'iso-27001-2022', code: 'A.12.6', title: 'Management of technical vulnerabilities', description: 'Information about technical vulnerabilities shall be obtained in a timely fashion', owner: 'Vulnerability Management', review_cadence_days: 90, status: 'planned' },
        
        // ISO/IEC 27019 Controls (3 controls)
        { framework_slug: 'iso-27019', code: 'A.5.1.1', title: 'Information security policies', description: 'A set of policies for information security shall be defined', owner: 'Policy Team', review_cadence_days: 365, status: 'planned' },
        { framework_slug: 'iso-27019', code: 'A.8.1.1', title: 'Inventory of assets', description: 'Assets associated with information and information processing facilities shall be identified', owner: 'Asset Management', review_cadence_days: 180, status: 'planned' },
        { framework_slug: 'iso-27019', code: 'A.9.1.1', title: 'Access control policy', description: 'An access control policy shall be established and reviewed', owner: 'Access Control', review_cadence_days: 180, status: 'planned' },
        
        // NERC CIP Controls (5 controls)
        { framework_slug: 'nerc-cip', code: 'CIP-002-7', title: 'Cyber Security – BES Cyber System Categorization', description: 'Categorize BES Cyber Systems and their associated BES Cyber Assets', owner: 'Compliance Team', review_cadence_days: 365, status: 'planned' },
        { framework_slug: 'nerc-cip', code: 'CIP-003-8', title: 'Cyber Security – Security Management Controls', description: 'Specify consistent and sustainable security management controls', owner: 'Security Team', review_cadence_days: 365, status: 'planned' },
        { framework_slug: 'nerc-cip', code: 'CIP-005-7', title: 'Cyber Security – Electronic Security Perimeter(s)', description: 'Manage Electronic Security Perimeters to control Electronic Access', owner: 'Network Team', review_cadence_days: 180, status: 'planned' },
        { framework_slug: 'nerc-cip', code: 'CIP-007-7', title: 'Cyber Security – Systems Security Management', description: 'Manage system security by specifying select technical, operational and procedural requirements', owner: 'IT Operations', review_cadence_days: 180, status: 'planned' },
        { framework_slug: 'nerc-cip', code: 'CIP-011-3', title: 'Cyber Security – Information Protection', description: 'Prevent unauthorized access to BES Cyber System Information', owner: 'Data Protection', review_cadence_days: 180, status: 'planned' },
        
        // CIS Controls v8 (4 controls - mapped to OT)
        { framework_slug: 'cis-controls-v8', code: 'CIS-1', title: 'Inventory and Control of Enterprise Assets', description: 'Actively manage (inventory, track, and correct) all enterprise assets on the network', owner: 'Asset Management', review_cadence_days: 90, status: 'planned' },
        { framework_slug: 'cis-controls-v8', code: 'CIS-2', title: 'Inventory and Control of Software Assets', description: 'Actively manage (inventory, track, and correct) all software on the network', owner: 'Asset Management', review_cadence_days: 90, status: 'planned' },
        { framework_slug: 'cis-controls-v8', code: 'CIS-12', title: 'Network Infrastructure Management', description: 'Establish, implement, and actively manage (track, report, correct) network devices', owner: 'Network Team', review_cadence_days: 180, status: 'planned' },
        { framework_slug: 'cis-controls-v8', code: 'CIS-4', title: 'Secure Configuration of Enterprise Assets and Software', description: 'Establish and maintain secure configurations for all authorized software and systems', owner: 'IT Operations', review_cadence_days: 180, status: 'planned' },
        
        // MITRE ATT&CK for ICS Techniques (8 techniques)
        { framework_slug: 'mitre-attck-ics', code: 'T0817', title: 'Drive-by Compromise', description: 'Adversaries may gain access to a system through a user visiting a website over the normal course of browsing', owner: 'SOC Team', review_cadence_days: 90, status: 'reference' },
        { framework_slug: 'mitre-attck-ics', code: 'T0866', title: 'Exploitation of Remote Services', description: 'Adversaries may leverage vulnerabilities in remote services to gain unauthorized access to internal systems', owner: 'Vulnerability Management', review_cadence_days: 90, status: 'reference' },
        { framework_slug: 'mitre-attck-ics', code: 'T0883', title: 'Internet Accessible Device', description: 'Adversaries may gain access to industrial devices through direct connections to the internet', owner: 'Network Team', review_cadence_days: 90, status: 'reference' },
        { framework_slug: 'mitre-attck-ics', code: 'T0886', title: 'Remote System Discovery', description: 'Adversaries may attempt to get a listing of other systems by IP address, hostname, or other logical identifier', owner: 'SOC Team', review_cadence_days: 90, status: 'reference' },
        { framework_slug: 'mitre-attck-ics', code: 'T0840', title: 'Network Connection Enumeration', description: 'Adversaries may perform network connection enumeration to discover how industrial control devices communicate', owner: 'SOC Team', review_cadence_days: 90, status: 'reference' },
        { framework_slug: 'mitre-attck-ics', code: 'T0856', title: 'Spoof Reporting Message', description: 'Adversaries may spoof reporting messages in control systems environments for evasion and to impair process control', owner: 'OT Security', review_cadence_days: 90, status: 'reference' },
        { framework_slug: 'mitre-attck-ics', code: 'T0835', title: 'Manipulate I/O Image', description: 'Adversaries may manipulate the I/O image of PLCs through various means to prevent them from functioning as expected', owner: 'OT Security', review_cadence_days: 90, status: 'reference' },
        { framework_slug: 'mitre-attck-ics', code: 'T0809', title: 'Data Destruction', description: 'Adversaries may perform data destruction over the course of an operation', owner: 'Incident Response', review_cadence_days: 90, status: 'reference' },
        
        // UAE NESA IA Standard Controls (4 controls)
        { framework_slug: 'uae-nesa-ias', code: 'NESA-1.1', title: 'Information Security Governance', description: 'Establish governance framework for information security management', owner: 'Governance Team', review_cadence_days: 365, status: 'planned' },
        { framework_slug: 'uae-nesa-ias', code: 'NESA-2.1', title: 'Risk Management', description: 'Implement comprehensive risk management processes for information assets', owner: 'Risk Management', review_cadence_days: 180, status: 'planned' },
        { framework_slug: 'uae-nesa-ias', code: 'NESA-3.1', title: 'Asset Management', description: 'Maintain inventory and classification of all information assets', owner: 'Asset Management', review_cadence_days: 180, status: 'planned' },
        { framework_slug: 'uae-nesa-ias', code: 'NESA-4.1', title: 'Access Control', description: 'Implement access control measures to protect information assets', owner: 'Access Control', review_cadence_days: 90, status: 'planned' },
        
        // Dubai ISR v2 Controls (3 controls)
        { framework_slug: 'dubai-isr-v2', code: 'ISR-1.1', title: 'Security Policy Framework', description: 'Establish comprehensive information security policy framework', owner: 'Policy Team', review_cadence_days: 365, status: 'planned' },
        { framework_slug: 'dubai-isr-v2', code: 'ISR-2.1', title: 'Incident Response', description: 'Implement incident response procedures for security events', owner: 'Incident Response', review_cadence_days: 180, status: 'planned' },
        { framework_slug: 'dubai-isr-v2', code: 'ISR-3.1', title: 'Vulnerability Management', description: 'Conduct regular vulnerability assessments and remediation', owner: 'Vulnerability Management', review_cadence_days: 90, status: 'planned' }
      ];

      let inserted = 0, updated = 0, skipped = 0;
      const errors: string[] = [];

      for (const controlData of demoControls) {
        try {
          const frameworkId = frameworkMap.get(controlData.framework_slug);
          if (!frameworkId) {
            errors.push(`Framework '${controlData.framework_slug}' not found`);
            skipped++;
            continue;
          }

          // Check if control exists
          const existingControls = await db.select().from(schema.controls)
            .where(and(
              eq(schema.controls.framework_id, frameworkId),
              eq(schema.controls.code, controlData.code)
            ));

          const control = {
            framework_id: frameworkId,
            code: controlData.code,
            title: controlData.title,
            description: controlData.description,
            owner: controlData.owner,
            review_cadence_days: controlData.review_cadence_days,
            status: controlData.status
          };

          if (existingControls.length > 0) {
            // Update existing control
            await db.update(schema.controls)
              .set(control)
              .where(eq(schema.controls.id, existingControls[0].id));
            updated++;
          } else {
            // Insert new control
            await db.insert(schema.controls).values(control);
            inserted++;
          }
        } catch (e) {
          errors.push(`Control ${controlData.code}: ${e instanceof Error ? e.message : 'Unknown error'}`);
          skipped++;
        }
      }

      res.json({ 
        message: `Seeded demo controls: ${inserted} inserted, ${updated} updated, ${skipped} skipped`,
        inserted, 
        updated, 
        skipped, 
        errors 
      });
    } catch (error) {
      console.error('Demo seed error:', error);
      res.status(500).json({ error: "Failed to seed demo controls" });
    }
  });

  // Framework summary aggregated endpoint (no auth in dev mode)
  app.get("/api/frameworks/summary", isDev ? [] : [authenticateToken], async (req: AuthenticatedRequest, res) => {
    try {
      const frameworks = await db.select().from(schema.frameworks).orderBy(schema.frameworks.created_at);
      const summary = {
        total_frameworks: frameworks.length,
        frameworks: frameworks.map(f => ({
          slug: f.slug,
          name: f.name,
          code: f.code,
          description: f.description,
          version: f.version
        }))
      };
      res.json(summary);
    } catch (error) {
      console.error('Failed to get frameworks summary:', error);
      res.status(500).json({ error: "Failed to get frameworks summary" });
    }
  });

  // Controls and mappings import endpoints
  app.post("/api/controls/import", isDev ? [] : [authenticateToken, requireRole(['admin'])], upload.single('file'), async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const csvContent = await fs.readFile(req.file.path, 'utf-8');
      const lines = csvContent.trim().split('\n');
      const headers = lines[0].split(',');
      
      let inserted = 0, updated = 0, skipped = 0;
      const errors: string[] = [];
      
      for (let i = 1; i < lines.length; i++) {
        try {
          const values = lines[i].split(',').map(v => v.trim());
          if (values.length < 6) {
            errors.push(`Row ${i + 1}: Insufficient columns`);
            skipped++;
            continue;
          }
          
          const [framework_slug, control_code, title, description, domain, requirement, review_frequency_days, evidence_tags] = values;
          
          // Get framework by slug
          const frameworks = await db.select().from(schema.frameworks).where(eq(schema.frameworks.slug, framework_slug));
          if (frameworks.length === 0) {
            errors.push(`Row ${i + 1}: Framework '${framework_slug}' not found`);
            skipped++;
            continue;
          }
          
          // Check if control exists (UPSERT logic)
          const existingControls = await db.select().from(schema.controls)
            .where(and(
              eq(schema.controls.framework_id, frameworks[0].id),
              eq(schema.controls.code, control_code)
            ));
          
          const controlData = {
            framework_id: frameworks[0].id,
            code: control_code,
            title: title || '',
            description: description || '',
            owner: domain || '',
            applicability: 'applicable',
            review_cadence_days: parseInt(review_frequency_days) || 90,
            status: 'planned'
          };
          
          if (existingControls.length > 0) {
            // Update existing control
            await db.update(schema.controls)
              .set(controlData)
              .where(eq(schema.controls.id, existingControls[0].id));
            updated++;
          } else {
            // Insert new control
            await db.insert(schema.controls).values(controlData);
            inserted++;
          }
        } catch (e) {
          errors.push(`Row ${i + 1}: ${e instanceof Error ? e.message : 'Unknown error'}`);
          skipped++;
        }
      }

      // Clean up uploaded file
      await fs.unlink(req.file.path).catch(() => {});

      res.json({ inserted, updated, skipped, errors });
    } catch (error) {
      console.error('Import error:', error);
      res.status(500).json({ error: "Failed to import controls" });
    }
  });

  // Control mappings import endpoint
  app.post("/api/control-mappings/import", authenticateToken, requireRole(['admin']), upload.single('file'), async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const csvContent = await fs.readFile(req.file.path, 'utf-8');
      const lines = csvContent.trim().split('\n');
      const headers = lines[0].split(',');
      
      let inserted = 0, updated = 0, skipped = 0;
      const errors: string[] = [];
      
      for (let i = 1; i < lines.length; i++) {
        try {
          const values = lines[i].split(',').map(v => v.trim());
          if (values.length < 4) {
            errors.push(`Row ${i + 1}: Insufficient columns`);
            skipped++;
            continue;
          }
          
          const [source_framework, source_control, target_framework, target_control] = values;
          
          // Get frameworks
          const sourceFrameworks = await db.select().from(schema.frameworks).where(eq(schema.frameworks.slug, source_framework));
          const targetFrameworks = await db.select().from(schema.frameworks).where(eq(schema.frameworks.slug, target_framework));
          
          if (sourceFrameworks.length === 0 || targetFrameworks.length === 0) {
            errors.push(`Row ${i + 1}: Framework not found`);
            skipped++;
            continue;
          }
          
          // Get controls
          const sourceControls = await db.select().from(schema.controls)
            .where(and(
              eq(schema.controls.framework_id, sourceFrameworks[0].id),
              eq(schema.controls.code, source_control)
            ));
          const targetControls = await db.select().from(schema.controls)
            .where(and(
              eq(schema.controls.framework_id, targetFrameworks[0].id),
              eq(schema.controls.code, target_control)
            ));
          
          if (sourceControls.length === 0 || targetControls.length === 0) {
            errors.push(`Row ${i + 1}: Control not found`);
            skipped++;
            continue;
          }
          
          // Check if mapping exists (UPSERT logic)
          const existingMappings = await db.select().from(schema.control_framework_map)
            .where(and(
              eq(schema.control_framework_map.source_control_id, sourceControls[0].id),
              eq(schema.control_framework_map.target_control_id, targetControls[0].id)
            ));
          
          const mappingData = {
            source_control_id: sourceControls[0].id,
            target_control_id: targetControls[0].id,
            mapping_type: 'equivalent'
          };
          
          if (existingMappings.length > 0) {
            // Update existing mapping
            await db.update(schema.control_framework_map)
              .set(mappingData)
              .where(eq(schema.control_framework_map.id, existingMappings[0].id));
            updated++;
          } else {
            // Insert new mapping
            await db.insert(schema.control_framework_map).values(mappingData);
            inserted++;
          }
        } catch (e) {
          errors.push(`Row ${i + 1}: ${e instanceof Error ? e.message : 'Unknown error'}`);
          skipped++;
        }
      }

      // Clean up uploaded file
      await fs.unlink(req.file.path).catch(() => {});

      res.json({ inserted, updated, skipped, errors });
    } catch (error) {
      console.error('Import error:', error);
      res.status(500).json({ error: "Failed to import control mappings" });
    }
  });

  // Framework sync endpoint for manual synchronization (no auth in dev mode)
  app.post("/api/frameworks/sync", isDev ? [] : [authenticateToken, requireRole(['admin']), auditLog('create')], async (req: AuthenticatedRequest, res) => {
    try {
      const { manualFrameworkSync } = await import("./automations/framework-sync");
      await manualFrameworkSync();
      res.json({ message: "Framework synchronization completed successfully" });
    } catch (error) {
      console.error('Manual sync error:', error);
      res.status(500).json({ error: "Failed to sync frameworks" });
    }
  });

  // Demo controls seed endpoint
  app.post("/api/controls/seed", authenticateToken, requireRole(['admin']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      // Get all frameworks
      const frameworks = await db.select().from(schema.frameworks);
      const frameworkMap = new Map(frameworks.map(f => [f.slug, f.id]));
      
      const demoControls = [
        // IEC 62443 Controls
        { framework_slug: 'iec-62443', code: 'SR-1.1', title: 'Human User Identification and Authentication', description: 'The control system shall provide the capability to identify and authenticate all human users', owner: 'Security Team', review_cadence_days: 90, status: 'planned' },
        { framework_slug: 'iec-62443', code: 'SR-1.2', title: 'Software Process and Device Identification and Authentication', description: 'The control system shall provide the capability to identify and authenticate all software processes and devices', owner: 'Engineering Team', review_cadence_days: 90, status: 'planned' },
        { framework_slug: 'iec-62443', code: 'SR-2.1', title: 'Authorization Enforcement', description: 'The control system shall enforce approved authorizations for logical access', owner: 'Security Team', review_cadence_days: 90, status: 'planned' },
        { framework_slug: 'iec-62443', code: 'SR-3.1', title: 'Communication Integrity', description: 'The control system shall protect the integrity of transmitted information', owner: 'Network Team', review_cadence_days: 90, status: 'planned' },
        { framework_slug: 'iec-62443', code: 'SR-3.3', title: 'Segmentation', description: 'The control system shall provide the capability to logically segment control system networks', owner: 'Network Team', review_cadence_days: 90, status: 'planned' },
        { framework_slug: 'iec-62443', code: 'SR-7.1', title: 'Denial of Service Protection', description: 'The control system shall provide the capability to limit the effects of DoS events', owner: 'Network Team', review_cadence_days: 90, status: 'planned' },
        
        // NIST CSF 2.0 Controls
        { framework_slug: 'nist-csf-2.0', code: 'ID.AM-01', title: 'Physical devices and systems are inventoried', description: 'Maintain an accurate, detailed, and up-to-date inventory of all technology assets', owner: 'Asset Management', review_cadence_days: 180, status: 'planned' },
        { framework_slug: 'nist-csf-2.0', code: 'ID.AM-02', title: 'Software platforms and applications are inventoried', description: 'Maintain an accurate inventory of software platforms and applications', owner: 'Asset Management', review_cadence_days: 180, status: 'planned' },
        { framework_slug: 'nist-csf-2.0', code: 'PR.AC-01', title: 'Identities and credentials are issued, managed, verified, revoked', description: 'Manage user identities and credentials for the enterprise', owner: 'Identity Team', review_cadence_days: 90, status: 'planned' },
        { framework_slug: 'nist-csf-2.0', code: 'PR.DS-01', title: 'Data-at-rest is protected', description: 'Protect data at rest using appropriate mechanisms', owner: 'Data Protection', review_cadence_days: 90, status: 'planned' },
        { framework_slug: 'nist-csf-2.0', code: 'DE.CM-01', title: 'Networks and network services are monitored', description: 'Monitor network traffic to detect potential cybersecurity events', owner: 'SOC Team', review_cadence_days: 90, status: 'planned' },
        { framework_slug: 'nist-csf-2.0', code: 'RS.RP-01', title: 'Response plan is executed', description: 'Execute response processes and procedures', owner: 'Incident Response', review_cadence_days: 180, status: 'planned' },
        
        // ISO 27019 Controls  
        { framework_slug: 'iso-27019', code: 'A.5.1.1', title: 'Information security policies', description: 'A set of policies for information security shall be defined', owner: 'Policy Team', review_cadence_days: 365, status: 'planned' },
        { framework_slug: 'iso-27019', code: 'A.8.1.1', title: 'Inventory of assets', description: 'Assets associated with information and information processing facilities shall be identified', owner: 'Asset Management', review_cadence_days: 180, status: 'planned' },
        { framework_slug: 'iso-27019', code: 'A.9.1.1', title: 'Access control policy', description: 'An access control policy shall be established and reviewed', owner: 'Access Control', review_cadence_days: 180, status: 'planned' },
        { framework_slug: 'iso-27019', code: 'A.12.6.1', title: 'Management of technical vulnerabilities', description: 'Information about technical vulnerabilities shall be obtained in a timely fashion', owner: 'Vulnerability Management', review_cadence_days: 90, status: 'planned' },
        
        // IMO/ISM Cyber Controls
        { framework_slug: 'imo-ism-cyber', code: 'CRM-1', title: 'Cyber Risk Management Policy', description: 'Integrate cyber risk management into existing ISM processes', owner: 'Marine Operations', review_cadence_days: 365, status: 'planned' },
        { framework_slug: 'imo-ism-cyber', code: 'CRM-2', title: 'Crew Training and Awareness', description: 'Provide cyber security awareness training to all crew members', owner: 'Training Department', review_cadence_days: 180, status: 'planned' },
        { framework_slug: 'imo-ism-cyber', code: 'CRM-3', title: 'Cyber Security Drills', description: 'Conduct regular cyber security drills and exercises', owner: 'Emergency Response', review_cadence_days: 90, status: 'planned' },
        { framework_slug: 'imo-ism-cyber', code: 'CRM-4', title: 'Vendor and Remote Access', description: 'Establish procedures for secure vendor access and remote maintenance', owner: 'IT Operations', review_cadence_days: 90, status: 'planned' },
        { framework_slug: 'imo-ism-cyber', code: 'CRM-5', title: 'Backup and Recovery', description: 'Implement backup and recovery procedures for critical systems', owner: 'IT Operations', review_cadence_days: 90, status: 'planned' },
        { framework_slug: 'imo-ism-cyber', code: 'CRM-6', title: 'Change Management', description: 'Establish management of change procedures for onboard systems', owner: 'Engineering Team', review_cadence_days: 180, status: 'planned' },
        { framework_slug: 'imo-ism-cyber', code: 'CRM-7', title: 'Network Segregation', description: 'Maintain separation between OT and IT systems and removable media controls', owner: 'Network Team', review_cadence_days: 90, status: 'planned' },
        { framework_slug: 'imo-ism-cyber', code: 'CRM-8', title: 'Incident Response', description: 'Establish cyber incident response and lessons learned procedures', owner: 'Incident Response', review_cadence_days: 180, status: 'planned' },
        
        // ISO/IEC 27001 Controls
        { framework_slug: 'iso-27001', code: 'A.5', title: 'Information security policies', description: 'Management direction for information security', owner: 'Information Security Team', review_cadence_days: 365, status: 'planned' },
        { framework_slug: 'iso-27001', code: 'A.8', title: 'Asset management', description: 'To achieve and maintain appropriate protection of organizational assets', owner: 'Asset Management', review_cadence_days: 180, status: 'planned' },
        { framework_slug: 'iso-27001', code: 'A.9', title: 'Access control', description: 'To limit access to information and information processing facilities', owner: 'Access Control Team', review_cadence_days: 90, status: 'planned' },
        
        // NIST SP 800-82 Controls
        { framework_slug: 'nist-800-82', code: '3.2.1', title: 'Boundary Protection', description: 'Monitor, control, and protect communications at the external boundaries and key internal boundaries of the system', owner: 'Network Security', review_cadence_days: 90, status: 'planned' },
        { framework_slug: 'nist-800-82', code: '3.7.2', title: 'Least Functionality', description: 'Configure the system to provide only essential capabilities', owner: 'System Administration', review_cadence_days: 180, status: 'planned' },
        { framework_slug: 'nist-800-82', code: '5.2.3', title: 'Security Monitoring', description: 'Monitor system events and anomalies in accordance with organizational monitoring policy', owner: 'SOC Team', review_cadence_days: 90, status: 'planned' }
      ];
      
      let inserted = 0, updated = 0, skipped = 0;
      const errors: string[] = [];
      
      for (const controlData of demoControls) {
        try {
          const framework_id = frameworkMap.get(controlData.framework_slug);
          if (!framework_id) {
            errors.push(`Framework '${controlData.framework_slug}' not found`);
            skipped++;
            continue;
          }
          
          // Check if control exists (UPSERT logic)
          const existingControls = await db.select().from(schema.controls)
            .where(and(
              eq(schema.controls.framework_id, framework_id),
              eq(schema.controls.code, controlData.code)
            ));
          
          const control = {
            framework_id,
            code: controlData.code,
            title: controlData.title,
            description: controlData.description,
            owner: controlData.owner,
            applicability: 'applicable',
            review_cadence_days: controlData.review_cadence_days,
            status: controlData.status
          };
          
          if (existingControls.length > 0) {
            // Update existing control
            await db.update(schema.controls)
              .set(control)
              .where(eq(schema.controls.id, existingControls[0].id));
            updated++;
          } else {
            // Insert new control
            await db.insert(schema.controls).values(control);
            inserted++;
          }
        } catch (e) {
          errors.push(`Control ${controlData.code}: ${e instanceof Error ? e.message : 'Unknown error'}`);
          skipped++;
        }
      }
      
      res.json({ 
        message: `Seeded demo controls: ${inserted} inserted, ${updated} updated, ${skipped} skipped`,
        inserted, 
        updated, 
        skipped, 
        errors 
      });
    } catch (error) {
      console.error('Demo seed error:', error);
      res.status(500).json({ error: "Failed to seed demo controls" });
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
        evidence 
      });
    } catch (error) {
      console.error('Evidence upload error:', error);
      res.status(500).json({ error: "Failed to attach evidence" });
    }
  });

  // Contacts management
  app.get("/api/contacts", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const siteId = req.query.site_id as string;
      const orgType = req.query.org_type as string;
      const position = req.query.position as string;
      const search = req.query.search as string;

      let whereConditions = [];
      
      if (siteId && siteId !== 'all') {
        whereConditions.push(eq(schema.contact_assignments.site_id, siteId));
      }
      
      if (orgType && orgType !== 'all') {
        whereConditions.push(eq(schema.organizations.org_type, orgType));
      }
      
      if (position && position !== 'all') {
        whereConditions.push(eq(schema.contact_assignments.position, position));
      }
      
      if (search) {
        whereConditions.push(
          or(
            like(schema.contacts.first_name, `%${search}%`),
            like(schema.contacts.last_name, `%${search}%`),
            like(schema.contacts.email, `%${search}%`)
          )
        );
      }

      const whereClause = whereConditions.length > 0 ? and(...whereConditions) : undefined;

      const contacts = await db
        .select({
          id: schema.contacts.id,
          first_name: schema.contacts.first_name,
          last_name: schema.contacts.last_name,
          email: schema.contacts.email,
          phone: schema.contacts.phone,
          title: schema.contacts.title,
          role_tag: schema.contacts.role_tag,
          org_id: schema.contacts.org_id,
          org_name: schema.organizations.org_name,
          org_type: schema.organizations.org_type,
          position: schema.contact_assignments.position,
          site_name: schema.sites.name,
          is_primary: schema.contact_assignments.is_primary,
          on_call: schema.contact_assignments.on_call
        })
        .from(schema.contacts)
        .leftJoin(schema.organizations, eq(schema.contacts.org_id, schema.organizations.id))
        .leftJoin(schema.contact_assignments, eq(schema.contacts.id, schema.contact_assignments.contact_id))
        .leftJoin(schema.sites, eq(schema.contact_assignments.site_id, schema.sites.id))
        .where(whereClause)
        .orderBy(schema.contacts.last_name, schema.contacts.first_name);

      // Group contacts by id and aggregate assignments
      const contactsMap = new Map();
      
      for (const row of contacts) {
        if (!contactsMap.has(row.id)) {
          contactsMap.set(row.id, {
            id: row.id,
            first_name: row.first_name,
            last_name: row.last_name,
            email: row.email,
            phone: row.phone,
            title: row.title,
            role_tag: row.role_tag,
            org_id: row.org_id,
            organization: row.org_name ? {
              org_name: row.org_name,
              org_type: row.org_type
            } : null,
            assignments: []
          });
        }
        
        if (row.position) {
          contactsMap.get(row.id).assignments.push({
            site_name: row.site_name,
            position: row.position,
            is_primary: row.is_primary,
            on_call: row.on_call
          });
        }
      }

      const result = Array.from(contactsMap.values());
      res.json({ contacts: result, total: result.length });
    } catch (error) {
      console.error('Failed to fetch contacts:', error);
      res.status(500).json({ error: "Failed to fetch contacts" });
    }
  });

  app.post("/api/contacts", authenticateToken, requireRole(['admin', 'engineer']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      const contact = await storage.createContact(req.body);
      res.json(contact);
    } catch (error) {
      res.status(500).json({ error: "Failed to create contact" });
    }
  });

  // Organizations endpoint 
  app.get("/api/organizations", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const organizations = await db.select().from(schema.organizations).orderBy(schema.organizations.org_name);
      res.json(organizations);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch organizations" });
    }
  });

  app.post("/api/organizations", authenticateToken, requireRole(['admin', 'engineer']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      const organization = await storage.createOrganization(req.body);
      res.json(organization);
    } catch (error) {
      res.status(500).json({ error: "Failed to create organization" });
    }
  });

  // Contact positions endpoint
  app.get("/api/contact-positions", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const positions = await db
        .select({ position: schema.contact_assignments.position })
        .from(schema.contact_assignments)
        .groupBy(schema.contact_assignments.position)
        .orderBy(schema.contact_assignments.position);
      
      res.json(positions.map(p => p.position));
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch contact positions" });
    }
  });

  // Import endpoints for contacts
  app.post("/api/organizations/import", authenticateToken, requireRole(['admin']), upload.single('file'), async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const csvContent = await fs.readFile(req.file.path, 'utf-8');
      const records = parse(csvContent, {
        columns: true,
        skip_empty_lines: true,
        trim: true
      });

      let inserted = 0, updated = 0, skipped = 0;
      const errors: string[] = [];

      for (const [index, record] of records.entries()) {
        try {
          const { org_name, org_type, website, notes } = record;
          
          if (!org_name) {
            errors.push(`Row ${index + 2}: Organization name is required`);
            skipped++;
            continue;
          }

          // Check if organization exists
          const existing = await db.select()
            .from(schema.organizations)
            .where(eq(schema.organizations.org_name, org_name));

          const orgData = {
            org_name,
            org_type: org_type || 'vendor',
            website: website || null,
            notes: notes || null
          };

          if (existing.length > 0) {
            await db.update(schema.organizations)
              .set(orgData)
              .where(eq(schema.organizations.id, existing[0].id));
            updated++;
          } else {
            await db.insert(schema.organizations).values(orgData);
            inserted++;
          }
        } catch (e) {
          errors.push(`Row ${index + 2}: ${e instanceof Error ? e.message : 'Unknown error'}`);
          skipped++;
        }
      }

      await fs.unlink(req.file.path).catch(() => {});
      res.json({ inserted, updated, skipped, errors });
    } catch (error) {
      console.error('Import error:', error);
      res.status(500).json({ error: "Failed to import organizations" });
    }
  });

  app.post("/api/contacts/import", authenticateToken, requireRole(['admin']), upload.single('file'), async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const csvContent = await fs.readFile(req.file.path, 'utf-8');
      const records = parse(csvContent, {
        columns: true,
        skip_empty_lines: true,
        trim: true
      });

      let inserted = 0, updated = 0, skipped = 0;
      const errors: string[] = [];

      for (const [index, record] of records.entries()) {
        try {
          const { first_name, last_name, email, phone, title, role_tag, org_name } = record;
          
          if (!first_name || !last_name || !email) {
            errors.push(`Row ${index + 2}: First name, last name, and email are required`);
            skipped++;
            continue;
          }

          // Get organization if specified
          let org_id = null;
          if (org_name) {
            const org = await db.select()
              .from(schema.organizations)
              .where(eq(schema.organizations.org_name, org_name));
            
            if (org.length > 0) {
              org_id = org[0].id;
            }
          }

          // Check if contact exists
          const existing = await db.select()
            .from(schema.contacts)
            .where(eq(schema.contacts.email, email));

          const contactData = {
            first_name,
            last_name,
            email,
            phone: phone || null,
            title: title || null,
            role_tag: role_tag || null,
            org_id
          };

          if (existing.length > 0) {
            await db.update(schema.contacts)
              .set(contactData)
              .where(eq(schema.contacts.id, existing[0].id));
            updated++;
          } else {
            await db.insert(schema.contacts).values(contactData);
            inserted++;
          }
        } catch (e) {
          errors.push(`Row ${index + 2}: ${e instanceof Error ? e.message : 'Unknown error'}`);
          skipped++;
        }
      }

      await fs.unlink(req.file.path).catch(() => {});
      res.json({ inserted, updated, skipped, errors });
    } catch (error) {
      console.error('Import error:', error);
      res.status(500).json({ error: "Failed to import contacts" });
    }
  });

  app.post("/api/contact-assignments/import", authenticateToken, requireRole(['admin']), upload.single('file'), async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const csvContent = await fs.readFile(req.file.path, 'utf-8');
      const records = parse(csvContent, {
        columns: true,
        skip_empty_lines: true,
        trim: true
      });

      let inserted = 0, updated = 0, skipped = 0;
      const errors: string[] = [];

      for (const [index, record] of records.entries()) {
        try {
          const { email, site_name, position, is_primary, on_call } = record;
          
          if (!email || !site_name || !position) {
            errors.push(`Row ${index + 2}: Email, site name, and position are required`);
            skipped++;
            continue;
          }

          // Get contact by email
          const contact = await db.select()
            .from(schema.contacts)
            .where(eq(schema.contacts.email, email));
          
          if (contact.length === 0) {
            errors.push(`Row ${index + 2}: Contact with email '${email}' not found`);
            skipped++;
            continue;
          }

          // Get site by name
          const site = await db.select()
            .from(schema.sites)
            .where(eq(schema.sites.name, site_name));
          
          if (site.length === 0) {
            errors.push(`Row ${index + 2}: Site '${site_name}' not found`);
            skipped++;
            continue;
          }

          // Check if assignment exists
          const existing = await db.select()
            .from(schema.contact_assignments)
            .where(and(
              eq(schema.contact_assignments.contact_id, contact[0].id),
              eq(schema.contact_assignments.site_id, site[0].id),
              eq(schema.contact_assignments.position, position)
            ));

          const assignmentData = {
            contact_id: contact[0].id,
            site_id: site[0].id,
            position,
            is_primary: is_primary === 'true' || is_primary === '1',
            on_call: on_call || 'none'
          };

          if (existing.length > 0) {
            await db.update(schema.contact_assignments)
              .set(assignmentData)
              .where(eq(schema.contact_assignments.id, existing[0].id));
            updated++;
          } else {
            await db.insert(schema.contact_assignments).values(assignmentData);
            inserted++;
          }
        } catch (e) {
          errors.push(`Row ${index + 2}: ${e instanceof Error ? e.message : 'Unknown error'}`);
          skipped++;
        }
      }

      await fs.unlink(req.file.path).catch(() => {});
      res.json({ inserted, updated, skipped, errors });
    } catch (error) {
      console.error('Import error:', error);
      res.status(500).json({ error: "Failed to import contact assignments" });
    }
  });

  // Seed vendor contacts
  app.post("/api/contacts/seed-vendors", authenticateToken, requireRole(['admin']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      // Create vendor organizations
      const vendorOrgs = [
        { org_name: "Rockwell Automation", org_type: "vendor", website: "https://rockwellautomation.com" },
        { org_name: "Schneider Electric", org_type: "vendor", website: "https://schneider-electric.com" },
        { org_name: "Siemens", org_type: "vendor", website: "https://siemens.com" },
        { org_name: "ABB", org_type: "vendor", website: "https://abb.com" },
        { org_name: "Honeywell", org_type: "vendor", website: "https://honeywell.com" },
        { org_name: "Emerson", org_type: "vendor", website: "https://emerson.com" }
      ];

      let orgsCreated = 0;
      for (const orgData of vendorOrgs) {
        const existing = await db.select()
          .from(schema.organizations)
          .where(eq(schema.organizations.org_name, orgData.org_name));
        
        if (existing.length === 0) {
          await db.insert(schema.organizations).values(orgData);
          orgsCreated++;
        }
      }

      // Get the organizations for contact creation
      const orgs = await db.select().from(schema.organizations);
      const orgMap = new Map(orgs.map(o => [o.org_name, o.id]));

      // Create vendor contacts
      const vendorContacts = [
        { first_name: "John", last_name: "Smith", email: "john.smith@rockwellautomation.com", phone: "+1-414-555-0101", title: "Field Service Engineer", role_tag: "Technical Support", org_name: "Rockwell Automation" },
        { first_name: "Sarah", last_name: "Johnson", email: "sarah.johnson@schneider-electric.com", phone: "+1-617-555-0102", title: "Cybersecurity Specialist", role_tag: "Security", org_name: "Schneider Electric" },
        { first_name: "Michael", last_name: "Chen", email: "michael.chen@siemens.com", phone: "+1-847-555-0103", title: "Process Control Engineer", role_tag: "Engineering", org_name: "Siemens" },
        { first_name: "Lisa", last_name: "Rodriguez", email: "lisa.rodriguez@abb.com", phone: "+1-203-555-0104", title: "Account Manager", role_tag: "Sales", org_name: "ABB" },
        { first_name: "David", last_name: "Wilson", email: "david.wilson@honeywell.com", phone: "+1-973-555-0105", title: "Safety Systems Engineer", role_tag: "Safety", org_name: "Honeywell" },
        { first_name: "Emily", last_name: "Brown", email: "emily.brown@emerson.com", phone: "+1-314-555-0106", title: "Remote Support Specialist", role_tag: "Remote Access", org_name: "Emerson" }
      ];

      let contactsCreated = 0;
      for (const contactData of vendorContacts) {
        const existing = await db.select()
          .from(schema.contacts)
          .where(eq(schema.contacts.email, contactData.email));
        
        if (existing.length === 0) {
          const { org_name, ...contact } = contactData;
          const org_id = orgMap.get(org_name);
          
          await db.insert(schema.contacts).values({
            ...contact,
            org_id
          });
          contactsCreated++;
        }
      }

      res.json({ 
        message: `Seeded ${orgsCreated} organizations and ${contactsCreated} vendor contacts`,
        organizations: orgsCreated,
        contacts: contactsCreated
      });
    } catch (error) {
      console.error('Seed vendor contacts error:', error);
      res.status(500).json({ error: "Failed to seed vendor contacts" });
    }
  });

  // External links management (for NDR, etc.)
  app.get("/api/links", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const category = req.query.category as string;
      const siteId = req.query.site_id as string;
      
      let whereConditions = [];
      
      if (category) {
        whereConditions.push(eq(schema.external_links.category, category));
      }
      
      if (siteId && siteId !== 'all') {
        whereConditions.push(eq(schema.external_links.site_id, siteId));
      }

      const whereClause = whereConditions.length > 0 ? and(...whereConditions) : undefined;

      const links = await db
        .select({
          id: schema.external_links.id,
          label: schema.external_links.label,
          category: schema.external_links.category,
          url: schema.external_links.url,
          ip_cidr: schema.external_links.ip_cidr,
          notes: schema.external_links.notes,
          site_id: schema.external_links.site_id,
          site_name: schema.sites.name
        })
        .from(schema.external_links)
        .leftJoin(schema.sites, eq(schema.external_links.site_id, schema.sites.id))
        .where(whereClause)
        .orderBy(schema.external_links.label);

      res.json(links);
    } catch (error) {
      console.error('Failed to fetch external links:', error);
      res.status(500).json({ error: "Failed to fetch external links" });
    }
  });

  app.post("/api/links", authenticateToken, requireRole(['admin', 'engineer']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      const link = await storage.createExternalLink(req.body);
      res.json(link);
    } catch (error) {
      res.status(500).json({ error: "Failed to create external link" });
    }
  });

  app.post("/api/links/import", authenticateToken, requireRole(['admin']), upload.single('file'), async (req: AuthenticatedRequest, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No file uploaded" });
      }

      const csvContent = await fs.readFile(req.file.path, 'utf-8');
      const records = parse(csvContent, {
        columns: true,
        skip_empty_lines: true,
        trim: true
      });

      let inserted = 0, updated = 0, skipped = 0;
      const errors: string[] = [];

      for (const [index, record] of records.entries()) {
        try {
          const { label, site, category, url, ip_cidr, notes } = record;
          
          if (!label || !category || !url) {
            errors.push(`Row ${index + 2}: Label, category, and URL are required`);
            skipped++;
            continue;
          }

          // Get site if specified
          let site_id = null;
          if (site) {
            const siteRecord = await db.select()
              .from(schema.sites)
              .where(eq(schema.sites.name, site));
            
            if (siteRecord.length > 0) {
              site_id = siteRecord[0].id;
            }
          }

          // Check if link exists (by label and category)
          const existing = await db.select()
            .from(schema.external_links)
            .where(and(
              eq(schema.external_links.label, label),
              eq(schema.external_links.category, category)
            ));

          const linkData = {
            label,
            category,
            url,
            ip_cidr: ip_cidr || null,
            notes: notes || null,
            site_id
          };

          if (existing.length > 0) {
            await db.update(schema.external_links)
              .set(linkData)
              .where(eq(schema.external_links.id, existing[0].id));
            updated++;
          } else {
            await db.insert(schema.external_links).values(linkData);
            inserted++;
          }
        } catch (e) {
          errors.push(`Row ${index + 2}: ${e instanceof Error ? e.message : 'Unknown error'}`);
          skipped++;
        }
      }

      await fs.unlink(req.file.path).catch(() => {});
      res.json({ inserted, updated, skipped, errors });
    } catch (error) {
      console.error('Import error:', error);
      res.status(500).json({ error: "Failed to import external links" });
    }
  });

  // Threat intelligence endpoints
  app.get("/api/threat-intel", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const items = await storage.listThreatIntelItems();
      res.json(items);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch threat intelligence" });
    }
  });

  app.post("/api/threat-intel", authenticateToken, requireRole(['admin', 'analyst']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      const item = await storage.createThreatIntelItem(req.body);
      res.json(item);
    } catch (error) {
      res.status(500).json({ error: "Failed to create threat intelligence item" });
    }
  });

  app.put("/api/threat-intel/:id", authenticateToken, requireRole(['admin', 'analyst']), auditLog('update'), async (req: AuthenticatedRequest, res) => {
    try {
      const item = await storage.updateThreatIntelItem(req.params.id, req.body);
      res.json(item);
    } catch (error) {
      res.status(500).json({ error: "Failed to update threat intelligence item" });
    }
  });

  // Threat intel feeds
  app.get("/api/threat-intel/feeds", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const feeds = await storage.listThreatIntelFeeds();
      res.json(feeds);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch threat intelligence feeds" });
    }
  });

  app.post("/api/threat-intel/feeds", authenticateToken, requireRole(['admin']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      const feed = await storage.createThreatIntelFeed(req.body);
      res.json(feed);
    } catch (error) {
      res.status(500).json({ error: "Failed to create threat intelligence feed" });
    }
  });

  // Recompute matches for threat intel
  app.post("/api/threat-intel/recompute-matches", authenticateToken, requireRole(['admin', 'analyst']), auditLog('update'), async (req: AuthenticatedRequest, res) => {
    try {
      const result = await storage.recomputeThreatIntelMatches();
      res.json(result);
    } catch (error) {
      res.status(500).json({ error: "Failed to recompute threat intelligence matches" });
    }
  });

  // Integrations - Darktrace
  app.get("/api/integrations/darktrace/breaches", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      // Mock data for Darktrace breaches
      const breaches = [
        {
          id: "dt-breach-001",
          timestamp: "2025-08-26T10:30:00Z",
          severity: "critical",
          model: "Anomalous Connection / New or Uncommon Service Control",
          device: "10.22.2.10 (PLC-1)",
          threat: "Unusual protocol activity",
          score: 0.98,
          status: "active"
        },
        {
          id: "dt-breach-002", 
          timestamp: "2025-08-26T09:15:00Z",
          severity: "high",
          model: "Compromise / Suspicious File",
          device: "10.22.2.20 (HMI-1)",
          threat: "Malicious file detected",
          score: 0.85,
          status: "acknowledged"
        }
      ];
      
      res.json(breaches);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch Darktrace breaches" });
    }
  });

  // NDR Darktrace test connection endpoint
  app.post("/api/ndr/darktrace/test", authenticateToken, requireRole(['admin', 'engineer']), async (req: AuthenticatedRequest, res) => {
    try {
      // Mock connection test - in real implementation this would test actual Darktrace API
      const testResult = {
        status: "success",
        message: "Connection to Darktrace API successful",
        timestamp: new Date().toISOString(),
        latency: Math.floor(Math.random() * 100) + 50 // Random latency 50-150ms
      };
      
      res.json(testResult);
    } catch (error) {
      res.status(500).json({ error: "Failed to test Darktrace connection" });
    }
  });

  // Exception handling endpoints
  app.get("/api/exceptions", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const siteId = req.query.site_id as string;
      const exceptions = await storage.listExceptions(siteId);
      res.json(exceptions);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch exceptions" });
    }
  });

  app.post("/api/exceptions", authenticateToken, requireRole(['admin', 'engineer']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      const exception = await storage.createException(req.body);
      res.json(exception);
    } catch (error) {
      res.status(500).json({ error: "Failed to create exception" });
    }
  });

  app.put("/api/exceptions/:id", authenticateToken, requireRole(['admin', 'engineer']), auditLog('update'), async (req: AuthenticatedRequest, res) => {
    try {
      const exception = await storage.updateException(req.params.id, req.body);
      res.json(exception);
    } catch (error) {
      res.status(500).json({ error: "Failed to update exception" });
    }
  });

  // External connections endpoints
  app.get("/api/external-connections", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const siteId = req.query.site_id as string;
      const connections = await storage.listExternalConnections(siteId);
      res.json(connections);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch external connections" });
    }
  });

  app.post("/api/external-connections", authenticateToken, requireRole(['admin', 'engineer']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      const connection = await storage.createExternalConnection(req.body);
      res.json(connection);
    } catch (error) {
      res.status(500).json({ error: "Failed to create external connection" });
    }
  });

  app.put("/api/external-connections/:id", authenticateToken, requireRole(['admin', 'engineer']), auditLog('update'), async (req: AuthenticatedRequest, res) => {
    try {
      const connection = await storage.updateExternalConnection(req.params.id, req.body);
      res.json(connection);
    } catch (error) {
      res.status(500).json({ error: "Failed to update external connection" });
    }
  });

  // License management endpoints
  app.get("/api/licenses", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const siteId = req.query.site_id as string;
      const licenses = await storage.listLicenses(siteId);
      res.json(licenses);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch licenses" });
    }
  });

  app.post("/api/licenses", authenticateToken, requireRole(['admin', 'engineer']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      const license = await storage.createLicense(req.body);
      res.json(license);
    } catch (error) {
      res.status(500).json({ error: "Failed to create license" });
    }
  });

  app.put("/api/licenses/:id", authenticateToken, requireRole(['admin', 'engineer']), auditLog('update'), async (req: AuthenticatedRequest, res) => {
    try {
      const license = await storage.updateLicense(req.params.id, req.body);
      res.json(license);
    } catch (error) {
      res.status(500).json({ error: "Failed to update license" });
    }
  });

  // Spare parts endpoints  
  app.get("/api/spares", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const siteId = req.query.site_id as string;
      const spares = await storage.listSpares(siteId);
      res.json(spares);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch spare parts" });
    }
  });

  app.post("/api/spares", authenticateToken, requireRole(['admin', 'engineer']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      const spare = await storage.createSpare(req.body);
      res.json(spare);
    } catch (error) {
      res.status(500).json({ error: "Failed to create spare part" });
    }
  });

  app.put("/api/spares/:id", authenticateToken, requireRole(['admin', 'engineer']), auditLog('update'), async (req: AuthenticatedRequest, res) => {
    try {
      const spare = await storage.updateSpare(req.params.id, req.body);
      res.json(spare);
    } catch (error) {
      res.status(500).json({ error: "Failed to update spare part" });
    }
  });

  // Certificates endpoints
  app.get("/api/certificates", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const siteId = req.query.site_id as string;
      const certificates = await storage.listCertificates(siteId);
      res.json(certificates);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch certificates" });
    }
  });

  app.post("/api/certificates", authenticateToken, requireRole(['admin', 'engineer']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      const certificate = await storage.createCertificate(req.body);
      res.json(certificate);
    } catch (error) {
      res.status(500).json({ error: "Failed to create certificate" });
    }
  });

  app.put("/api/certificates/:id", authenticateToken, requireRole(['admin', 'engineer']), auditLog('update'), async (req: AuthenticatedRequest, res) => {
    try {
      const certificate = await storage.updateCertificate(req.params.id, req.body);
      res.json(certificate);
    } catch (error) {
      res.status(500).json({ error: "Failed to update certificate" });
    }
  });

  // Patch campaigns endpoints
  app.get("/api/patches", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const siteId = req.query.site_id as string;
      const patches = await storage.listPatchCampaigns(siteId);
      res.json(patches);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch patch campaigns" });
    }
  });

  app.post("/api/patches", authenticateToken, requireRole(['admin', 'engineer']), auditLog('create'), async (req: AuthenticatedRequest, res) => {
    try {
      const patch = await storage.createPatchCampaign(req.body);
      res.json(patch);
    } catch (error) {
      res.status(500).json({ error: "Failed to create patch campaign" });
    }
  });

  app.put("/api/patches/:id", authenticateToken, requireRole(['admin', 'engineer']), auditLog('update'), async (req: AuthenticatedRequest, res) => {
    try {
      const patch = await storage.updatePatchCampaign(req.params.id, req.body);
      res.json(patch);
    } catch (error) {
      res.status(500).json({ error: "Failed to update patch campaign" });
    }
  });

  // Health monitoring endpoints
  app.get("/api/health/sensors", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const siteId = req.query.site_id as string;
      const sensors = await storage.getHealthSensors(siteId);
      res.json(sensors);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch health sensors" });
    }
  });

  app.get("/api/health/jobs", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const jobs = await storage.getHealthJobs();
      res.json(jobs);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch health jobs" });
    }
  });

  // Report generation endpoints (temporarily disabled - reports module needs fixing)  
  /*
  app.post("/api/reports/executive", authenticateToken, requireRole(['admin', 'analyst']), async (req: AuthenticatedRequest, res) => {
    try {
      const { siteId, format = 'pdf' } = req.body;
      res.status(503).json({ error: "Report generation temporarily unavailable" });
    } catch (error) {
      console.error('Report generation error:', error);
      res.status(500).json({ error: "Failed to generate executive report" });
    }
  });
  */

  // File serving for evidence vault
  app.get("/api/evidence/:id/download", authenticateToken, async (req: AuthenticatedRequest, res) => {
    try {
      const evidenceId = req.params.id;
      const evidence = await db.select().from(schema.evidence_vault).where(eq(schema.evidence_vault.id, evidenceId));
      
      if (evidence.length === 0) {
        return res.status(404).json({ error: "Evidence not found" });
      }
      
      const file = evidence[0];
      
      // Verify file exists
      try {
        await fs.access(file.file_path);
      } catch (e) {
        return res.status(404).json({ error: "File not found on disk" });
      }
      
      // Stream file to client
      res.setHeader('Content-Type', file.mime_type || 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename="${file.original_filename}"`);
      
      const fileStream = createReadStream(file.file_path);
      fileStream.pipe(res);
      
    } catch (error) {
      console.error('File download error:', error);
      res.status(500).json({ error: "Failed to download file" });
    }
  });

  return createServer(app);
}