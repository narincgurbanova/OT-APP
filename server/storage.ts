import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "@shared/schema";
import { eq, and, desc, asc, sql, gte, lte, or, like } from "drizzle-orm";
import crypto from "crypto";
import fs from "fs/promises";
import path from "path";

// Initialize PostgreSQL connection
const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL environment variable is required");
}

const client = postgres(connectionString);
export const db = drizzle(client, { schema });

export interface IStorage {
  // User management
  getUser(id: string): Promise<schema.User | undefined>;
  getUserByUsername(username: string): Promise<schema.User | undefined>;
  getUserByEmail(email: string): Promise<schema.User | undefined>;
  createUser(user: schema.InsertUser): Promise<schema.User>;
  updateUser(id: string, updates: Partial<schema.InsertUser>): Promise<schema.User>;
  listUsers(): Promise<schema.User[]>;

  // Site management
  listSites(): Promise<schema.Site[]>;
  createSite(site: schema.InsertSite): Promise<schema.Site>;
  getSite(id: string): Promise<schema.Site | undefined>;

  // Zone management
  listZones(siteId?: string): Promise<schema.Zone[]>;
  createZone(zone: schema.InsertZone): Promise<schema.Zone>;

  // Conduit management
  listConduits(siteId?: string): Promise<schema.Conduit[]>;
  createConduit(conduit: schema.InsertConduit): Promise<schema.Conduit>;

  // Asset management
  listAssets(siteId?: string): Promise<schema.Asset[]>;
  createAsset(asset: schema.InsertAsset): Promise<schema.Asset>;
  updateAsset(id: string, updates: Partial<schema.InsertAsset>): Promise<schema.Asset>;
  getAsset(id: string): Promise<schema.Asset | undefined>;

  // Framework & Control management
  listFrameworks(): Promise<schema.Framework[]>;
  createFramework(framework: schema.InsertFramework): Promise<schema.Framework>;
  listControls(frameworkId?: string): Promise<schema.Control[]>;
  createControl(control: schema.InsertControl): Promise<schema.Control>;
  updateControl(id: string, updates: Partial<schema.InsertControl>): Promise<schema.Control>;

  // Risk management
  listRisks(siteId?: string): Promise<schema.Risk[]>;
  createRisk(risk: schema.InsertRisk): Promise<schema.Risk>;
  updateRisk(id: string, updates: Partial<schema.InsertRisk>): Promise<schema.Risk>;

  // Vulnerability management
  listVulnerabilities(assetId?: string, siteId?: string): Promise<schema.Vulnerability[]>;
  createVulnerability(vuln: schema.InsertVulnerability): Promise<schema.Vulnerability>;
  updateVulnerability(id: string, updates: Partial<schema.InsertVulnerability>): Promise<schema.Vulnerability>;

  // Patch campaign management
  listPatchCampaigns(siteId?: string, status?: string): Promise<any[]>;
  createPatchCampaign(campaign: schema.InsertPatchCampaign): Promise<schema.PatchCampaign>;
  updatePatchCampaign(id: string, updates: Partial<schema.InsertPatchCampaign>): Promise<schema.PatchCampaign>;

  // Policy management  
  listPolicies(): Promise<schema.Policy[]>;
  createPolicy(policy: schema.InsertPolicy): Promise<schema.Policy>;
  updatePolicy(id: string, updates: Partial<schema.InsertPolicy>): Promise<schema.Policy>;

  // Event management
  listEvents(siteId?: string, limit?: number): Promise<schema.Event[]>;
  createEvent(event: schema.InsertEvent): Promise<schema.Event>;
  acknowledgeEvent(id: string, userId: string): Promise<schema.Event>;

  // Network flow management
  listNetworkFlows(siteId?: string, limit?: number): Promise<schema.NetworkFlow[]>;
  createNetworkFlow(flow: schema.InsertNetworkFlow): Promise<schema.NetworkFlow>;

  // Incident management
  listIncidents(siteId?: string): Promise<schema.Incident[]>;
  createIncident(incident: schema.InsertIncident): Promise<schema.Incident>;
  updateIncident(id: string, updates: Partial<schema.InsertIncident>): Promise<schema.Incident>;

  // Supplier management
  listSuppliers(): Promise<schema.Supplier[]>;
  createSupplier(supplier: schema.InsertSupplier): Promise<schema.Supplier>;
  updateSupplier(id: string, updates: Partial<schema.InsertSupplier>): Promise<schema.Supplier>;

  // KPI and dashboard
  getKpiSnapshots(siteId?: string, days?: number): Promise<schema.KpiSnapshot[]>;
  createKpiSnapshot(snapshot: schema.InsertKpiSnapshot): Promise<schema.KpiSnapshot>;

  // Audit and compliance
  listAuditLogs(days?: number): Promise<schema.AuditLog[]>;
  createAuditLog(log: schema.InsertAuditLog): Promise<schema.AuditLog>;

  // Evidence vault
  listEvidenceVault(siteId?: string): Promise<schema.EvidenceVault[]>;
  createEvidenceVault(evidence: schema.InsertEvidenceVault): Promise<schema.EvidenceVault>;
  getEvidenceVault(id: string): Promise<schema.EvidenceVault | undefined>;

  // Audit Seals
  createAuditSeal(seal: schema.InsertAuditSeal): Promise<schema.AuditSeal>;
  updateAuditSeal(id: string, updates: Partial<schema.InsertAuditSeal>): Promise<schema.AuditSeal>;
  getLatestAuditSeal(): Promise<schema.AuditSeal | undefined>;
  getAuditLogsByDateRange(startDate: Date, endDate: Date): Promise<schema.AuditLog[]>;

  // Job Health
  createJobHealth(job: schema.InsertJobHealth): Promise<schema.JobHealth>;
  updateJobHealth(jobName: string, updates: Partial<schema.InsertJobHealth>): Promise<schema.JobHealth>;
  getJobHealth(jobName: string): Promise<schema.JobHealth | undefined>;
  listJobHealthByStatus(status: string): Promise<schema.JobHealth[]>;

  // Control Framework Mappings
  createControlFrameworkMap(mapping: schema.InsertControlFrameworkMap): Promise<schema.ControlFrameworkMap>;
  listControlFrameworkMaps(frameworkId?: string): Promise<schema.ControlFrameworkMap[]>;
  deleteControlFrameworkMap(controlId: string, frameworkId: string): Promise<void>;

  // Control Reviews
  createControlReview(review: schema.InsertControlReview): Promise<schema.ControlReview>;
  listControlReviews(controlId?: string): Promise<schema.ControlReview[]>;

  // Compliance Metrics
  getFrameworkSummary(frameworkId: string): Promise<{
    totalControls: number;
    implemented: number;
    planned: number;
    exceptions: number;
    notApplicable: number;
    implementedPercent: number;
    evidenceCoveragePercent: number;
    reviewsOnTimePercent: number;
  }>;

  // Reporting helpers
  getControlsForFramework(frameworkId: string): Promise<schema.Control[]>;
  getHighRisks(siteId?: string): Promise<schema.Risk[]>;
  getOpenIncidents(siteId?: string): Promise<schema.Incident[]>;
  getKpiCounts(siteId?: string): Promise<{
    totalAssets: number;
    criticalAssets: number;
    openRisks: number;
    highRisks: number;
    openIncidents: number;
    events24h: number;
  }>;
}

export class PostgreSQLStorage implements IStorage {
  // User management
  async getUser(id: string): Promise<schema.User | undefined> {
    const result = await db.select().from(schema.users).where(eq(schema.users.id, id));
    return result[0];
  }

  async getUserByUsername(username: string): Promise<schema.User | undefined> {
    const result = await db.select().from(schema.users).where(eq(schema.users.username, username));
    return result[0];
  }

  async getUserByEmail(email: string): Promise<schema.User | undefined> {
    const result = await db.select().from(schema.users).where(eq(schema.users.email, email));
    return result[0];
  }

  async createUser(user: schema.InsertUser): Promise<schema.User> {
    const result = await db.insert(schema.users).values(user).returning();
    return result[0];
  }

  async updateUser(id: string, updates: Partial<schema.InsertUser>): Promise<schema.User> {
    const result = await db.update(schema.users).set(updates).where(eq(schema.users.id, id)).returning();
    return result[0];
  }

  async listUsers(): Promise<schema.User[]> {
    return db.select().from(schema.users).orderBy(desc(schema.users.created_at));
  }

  // Site management
  async listSites(): Promise<schema.Site[]> {
    return db.select().from(schema.sites).orderBy(desc(schema.sites.created_at));
  }

  async createSite(site: schema.InsertSite): Promise<schema.Site> {
    const result = await db.insert(schema.sites).values(site).returning();
    return result[0];
  }

  async getSite(id: string): Promise<schema.Site | undefined> {
    const result = await db.select().from(schema.sites).where(eq(schema.sites.id, id));
    return result[0];
  }

  // Zone management
  async listZones(siteId?: string): Promise<schema.Zone[]> {
    if (siteId) {
      return db.select().from(schema.zones)
        .where(eq(schema.zones.site_id, siteId))
        .orderBy(desc(schema.zones.created_at));
    }
    return db.select().from(schema.zones).orderBy(desc(schema.zones.created_at));
  }

  async createZone(zone: schema.InsertZone): Promise<schema.Zone> {
    const result = await db.insert(schema.zones).values(zone).returning();
    return result[0];
  }

  // Conduit management
  async listConduits(siteId?: string): Promise<schema.Conduit[]> {
    if (siteId) {
      return db.select().from(schema.conduits)
        .where(eq(schema.conduits.site_id, siteId))
        .orderBy(desc(schema.conduits.created_at));
    }
    return db.select().from(schema.conduits).orderBy(desc(schema.conduits.created_at));
  }

  async createConduit(conduit: schema.InsertConduit): Promise<schema.Conduit> {
    const result = await db.insert(schema.conduits).values(conduit).returning();
    return result[0];
  }

  // Asset management
  async listAssets(siteId?: string): Promise<schema.Asset[]> {
    if (siteId) {
      return db.select().from(schema.assets)
        .where(eq(schema.assets.site_id, siteId))
        .orderBy(desc(schema.assets.last_seen));
    }
    return db.select().from(schema.assets).orderBy(desc(schema.assets.last_seen));
  }

  async createAsset(asset: schema.InsertAsset): Promise<schema.Asset> {
    const result = await db.insert(schema.assets).values(asset).returning();
    return result[0];
  }

  async updateAsset(id: string, updates: Partial<schema.InsertAsset>): Promise<schema.Asset> {
    const result = await db.update(schema.assets).set(updates).where(eq(schema.assets.id, id)).returning();
    return result[0];
  }

  async getAsset(id: string): Promise<schema.Asset | undefined> {
    const result = await db.select().from(schema.assets).where(eq(schema.assets.id, id));
    return result[0];
  }

  // Framework & Control management
  async listFrameworks(): Promise<schema.Framework[]> {
    return db.select().from(schema.frameworks).orderBy(desc(schema.frameworks.created_at));
  }

  async createFramework(framework: schema.InsertFramework): Promise<schema.Framework> {
    const result = await db.insert(schema.frameworks).values(framework).returning();
    return result[0];
  }

  async listControls(frameworkId?: string): Promise<schema.Control[]> {
    if (frameworkId) {
      // Get controls directly assigned to this framework
      const directControls = await db.select().from(schema.controls)
        .where(eq(schema.controls.framework_id, frameworkId))
        .orderBy(asc(schema.controls.code));
      
      // Get controls mapped to this framework via control_framework_map
      const mappings = await db.select({
        controlId: schema.control_framework_map.control_id
      })
      .from(schema.control_framework_map)
      .where(eq(schema.control_framework_map.framework_id, frameworkId));
      
      if (mappings.length > 0) {
        const controlIds = mappings.map(m => m.controlId);
        const mappedControls = await db.select().from(schema.controls)
          .where(sql`${schema.controls.id} = ANY(${controlIds})`)
          .orderBy(asc(schema.controls.code));
        
        // Combine and deduplicate controls (direct + mapped)
        const allControls = [...directControls];
        const directControlIds = new Set(directControls.map(c => c.id));
        
        for (const mappedControl of mappedControls) {
          if (!directControlIds.has(mappedControl.id)) {
            allControls.push(mappedControl);
          }
        }
        
        return allControls.sort((a, b) => a.code.localeCompare(b.code));
      }
      
      return directControls;
    }
    return db.select().from(schema.controls).orderBy(asc(schema.controls.code));
  }

  async createControl(control: schema.InsertControl): Promise<schema.Control> {
    const result = await db.insert(schema.controls).values(control).returning();
    return result[0];
  }

  async updateControl(id: string, updates: Partial<schema.InsertControl>): Promise<schema.Control> {
    const result = await db.update(schema.controls).set(updates).where(eq(schema.controls.id, id)).returning();
    return result[0];
  }

  // Risk management
  async listRisks(siteId?: string): Promise<schema.Risk[]> {
    if (siteId) {
      return db.select().from(schema.risks)
        .where(eq(schema.risks.site_id, siteId))
        .orderBy(desc(schema.risks.created_at));
    }
    return db.select().from(schema.risks).orderBy(desc(schema.risks.created_at));
  }

  async createRisk(risk: schema.InsertRisk): Promise<schema.Risk> {
    const result = await db.insert(schema.risks).values(risk).returning();
    return result[0];
  }

  async updateRisk(id: string, updates: Partial<schema.InsertRisk>): Promise<schema.Risk> {
    const result = await db.update(schema.risks).set(updates).where(eq(schema.risks.id, id)).returning();
    return result[0];
  }

  // Vulnerability management
  async listVulnerabilities(assetId?: string, siteId?: string): Promise<any[]> {
    if (assetId) {
      return db.select().from(schema.vulnerabilities)
        .where(eq(schema.vulnerabilities.asset_id, assetId))
        .orderBy(desc(schema.vulnerabilities.detected_at));
    }
    
    if (siteId) {
      // First get assets for the site, then get vulnerabilities
      const assets = await db.select().from(schema.assets)
        .where(eq(schema.assets.site_id, siteId));
      
      if (assets.length === 0) return [];
      
      const assetIds = assets.map(a => a.id);
      return db.select().from(schema.vulnerabilities)
        .where(sql`${schema.vulnerabilities.asset_id} = ANY(${assetIds})`)
        .orderBy(desc(schema.vulnerabilities.detected_at));
    }
    
    return db.select().from(schema.vulnerabilities)
      .orderBy(desc(schema.vulnerabilities.detected_at));
  }

  async createVulnerability(vuln: schema.InsertVulnerability): Promise<schema.Vulnerability> {
    const result = await db.insert(schema.vulnerabilities).values(vuln).returning();
    return result[0];
  }

  async updateVulnerability(id: string, updates: Partial<schema.InsertVulnerability>): Promise<schema.Vulnerability> {
    const result = await db.update(schema.vulnerabilities)
      .set(updates)
      .where(eq(schema.vulnerabilities.id, id))
      .returning();
    return result[0];
  }

  // Patch campaign management
  async listPatchCampaigns(siteId?: string, status?: string): Promise<any[]> {
    let baseQuery = db.select({
      id: schema.patch_campaigns.id,
      site_id: schema.patch_campaigns.site_id,
      site_name: schema.sites.name,
      name: schema.patch_campaigns.name,
      description: schema.patch_campaigns.description,
      window_start: schema.patch_campaigns.window_start,
      window_end: schema.patch_campaigns.window_end,
      status: schema.patch_campaigns.status,
      created_by: schema.patch_campaigns.created_by,
      created_at: schema.patch_campaigns.created_at,
      assets_count: sql<number>`0`
    })
    .from(schema.patch_campaigns)
    .leftJoin(schema.sites, eq(schema.patch_campaigns.site_id, schema.sites.id));

    if (siteId && status) {
      baseQuery = baseQuery.where(and(
        eq(schema.patch_campaigns.site_id, siteId),
        eq(schema.patch_campaigns.status, status)
      ));
    } else if (siteId) {
      baseQuery = baseQuery.where(eq(schema.patch_campaigns.site_id, siteId));
    } else if (status) {
      baseQuery = baseQuery.where(eq(schema.patch_campaigns.status, status));
    }

    return baseQuery.orderBy(desc(schema.patch_campaigns.created_at));
  }

  async createPatchCampaign(campaign: schema.InsertPatchCampaign): Promise<schema.PatchCampaign> {
    const result = await db.insert(schema.patch_campaigns).values(campaign).returning();
    return result[0];
  }

  async updatePatchCampaign(id: string, updates: Partial<schema.InsertPatchCampaign>): Promise<schema.PatchCampaign> {
    const result = await db.update(schema.patch_campaigns)
      .set(updates)
      .where(eq(schema.patch_campaigns.id, id))
      .returning();
    return result[0];
  }

  // Policy management
  async listPolicies(): Promise<schema.Policy[]> {
    return db.select().from(schema.policies).orderBy(desc(schema.policies.created_at));
  }

  async createPolicy(policy: schema.InsertPolicy): Promise<schema.Policy> {
    const result = await db.insert(schema.policies).values(policy).returning();
    return result[0];
  }

  async updatePolicy(id: string, updates: Partial<schema.InsertPolicy>): Promise<schema.Policy> {
    const result = await db.update(schema.policies).set(updates).where(eq(schema.policies.id, id)).returning();
    return result[0];
  }

  // Event management
  async listEvents(siteId?: string, limit: number = 100): Promise<schema.Event[]> {
    if (siteId) {
      return db.select().from(schema.events)
        .where(eq(schema.events.site_id, siteId))
        .orderBy(desc(schema.events.created_at))
        .limit(limit);
    }
    return db.select().from(schema.events)
      .orderBy(desc(schema.events.created_at))
      .limit(limit);
  }

  async createEvent(event: schema.InsertEvent): Promise<schema.Event> {
    const result = await db.insert(schema.events).values(event).returning();
    return result[0];
  }

  async acknowledgeEvent(id: string, userId: string): Promise<schema.Event> {
    const result = await db.update(schema.events)
      .set({ 
        acknowledged: true, 
        acknowledged_by: userId, 
        acknowledged_at: new Date() 
      })
      .where(eq(schema.events.id, id))
      .returning();
    return result[0];
  }

  // Network flow management
  async listNetworkFlows(siteId?: string, limit: number = 100): Promise<schema.NetworkFlow[]> {
    if (siteId) {
      return db.select().from(schema.network_flows)
        .where(eq(schema.network_flows.site_id, siteId))
        .orderBy(desc(schema.network_flows.last_seen))
        .limit(limit);
    }
    return db.select().from(schema.network_flows)
      .orderBy(desc(schema.network_flows.last_seen))
      .limit(limit);
  }

  async createNetworkFlow(flow: schema.InsertNetworkFlow): Promise<schema.NetworkFlow> {
    const result = await db.insert(schema.network_flows).values(flow).returning();
    return result[0];
  }

  // Incident management
  async listIncidents(siteId?: string): Promise<schema.Incident[]> {
    if (siteId) {
      return db.select().from(schema.incidents)
        .where(eq(schema.incidents.site_id, siteId))
        .orderBy(desc(schema.incidents.created_at));
    }
    return db.select().from(schema.incidents).orderBy(desc(schema.incidents.created_at));
  }

  async createIncident(incident: schema.InsertIncident): Promise<schema.Incident> {
    const result = await db.insert(schema.incidents).values(incident).returning();
    return result[0];
  }

  async updateIncident(id: string, updates: Partial<schema.InsertIncident>): Promise<schema.Incident> {
    const result = await db.update(schema.incidents).set(updates).where(eq(schema.incidents.id, id)).returning();
    return result[0];
  }

  // Supplier management
  async listSuppliers(): Promise<schema.Supplier[]> {
    return db.select().from(schema.suppliers).orderBy(desc(schema.suppliers.created_at));
  }

  async createSupplier(supplier: schema.InsertSupplier): Promise<schema.Supplier> {
    const result = await db.insert(schema.suppliers).values(supplier).returning();
    return result[0];
  }

  async updateSupplier(id: string, updates: Partial<schema.InsertSupplier>): Promise<schema.Supplier> {
    const result = await db.update(schema.suppliers).set(updates).where(eq(schema.suppliers.id, id)).returning();
    return result[0];
  }

  // KPI and dashboard
  async getKpiSnapshots(siteId?: string, days: number = 30): Promise<schema.KpiSnapshot[]> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);
    
    if (siteId) {
      return db.select().from(schema.kpi_snapshots)
        .where(and(
          eq(schema.kpi_snapshots.site_id, siteId),
          gte(schema.kpi_snapshots.snapshot_date, cutoffDate)
        ))
        .orderBy(desc(schema.kpi_snapshots.snapshot_date));
    }
    
    return db.select().from(schema.kpi_snapshots)
      .where(gte(schema.kpi_snapshots.snapshot_date, cutoffDate))
      .orderBy(desc(schema.kpi_snapshots.snapshot_date));
  }

  async createKpiSnapshot(snapshot: schema.InsertKpiSnapshot): Promise<schema.KpiSnapshot> {
    const result = await db.insert(schema.kpi_snapshots).values(snapshot).returning();
    return result[0];
  }

  // Audit and compliance
  async listAuditLogs(days: number = 30): Promise<schema.AuditLog[]> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - days);
    
    return db.select().from(schema.audit_logs)
      .where(gte(schema.audit_logs.timestamp, cutoffDate))
      .orderBy(desc(schema.audit_logs.timestamp))
      .limit(1000);
  }

  async createAuditLog(log: schema.InsertAuditLog): Promise<schema.AuditLog> {
    const result = await db.insert(schema.audit_logs).values(log).returning();
    return result[0];
  }

  // Evidence vault
  async listEvidenceVault(siteId?: string): Promise<schema.EvidenceVault[]> {
    if (siteId) {
      return db.select().from(schema.evidence_vault)
        .where(eq(schema.evidence_vault.site_id, siteId))
        .orderBy(desc(schema.evidence_vault.uploaded_at));
    }
    return db.select().from(schema.evidence_vault).orderBy(desc(schema.evidence_vault.uploaded_at));
  }

  async createEvidenceVault(evidence: schema.InsertEvidenceVault): Promise<schema.EvidenceVault> {
    const result = await db.insert(schema.evidence_vault).values(evidence).returning();
    return result[0];
  }

  async getEvidenceVault(id: string): Promise<schema.EvidenceVault | undefined> {
    const result = await db.select().from(schema.evidence_vault).where(eq(schema.evidence_vault.id, id));
    return result[0];
  }

  // Reporting helpers
  async getControlsForFramework(frameworkId: string): Promise<schema.Control[]> {
    // Get controls mapped to this framework
    const mappings = await db.select({
      controlId: schema.control_framework_map.control_id
    })
    .from(schema.control_framework_map)
    .where(eq(schema.control_framework_map.framework_id, frameworkId));
    
    const controlIds = mappings.map(m => m.controlId);
    if (controlIds.length === 0) return [];
    
    return db.select().from(schema.controls)
      .where(sql`${schema.controls.id} = ANY(${controlIds})`)
      .orderBy(asc(schema.controls.code));
  }

  async getHighRisks(siteId?: string): Promise<schema.Risk[]> {
    if (siteId) {
      return db.select().from(schema.risks)
        .where(and(
          eq(schema.risks.site_id, siteId),
          gte(schema.risks.risk_score, 15)
        ))
        .orderBy(desc(schema.risks.risk_score));
    }
    
    return db.select().from(schema.risks)
      .where(gte(schema.risks.risk_score, 15))
      .orderBy(desc(schema.risks.risk_score));
  }

  async getOpenIncidents(siteId?: string): Promise<schema.Incident[]> {
    if (siteId) {
      return db.select().from(schema.incidents)
        .where(and(
          eq(schema.incidents.site_id, siteId),
          or(
            eq(schema.incidents.status, "open"),
            eq(schema.incidents.status, "investigating"),
            eq(schema.incidents.status, "contained")
          )
        ))
        .orderBy(desc(schema.incidents.created_at));
    }
    
    return db.select().from(schema.incidents)
      .where(or(
        eq(schema.incidents.status, "open"),
        eq(schema.incidents.status, "investigating"),
        eq(schema.incidents.status, "contained")
      ))
      .orderBy(desc(schema.incidents.created_at));
  }

  async getKpiCounts(siteId?: string): Promise<{
    totalAssets: number;
    criticalAssets: number;
    openRisks: number;
    highRisks: number;
    openIncidents: number;
    events24h: number;
  }> {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);

    // Execute all queries based on whether siteId is provided
    if (siteId) {
      const [
        totalAssetsResult,
        criticalAssetsResult,
        openRisksResult,
        highRisksResult,
        openIncidentsResult,
        events24hResult
      ] = await Promise.all([
        db.select({ count: sql<number>`count(*)` }).from(schema.assets)
          .where(eq(schema.assets.site_id, siteId)),
        db.select({ count: sql<number>`count(*)` }).from(schema.assets)
          .where(and(
            eq(schema.assets.site_id, siteId),
            eq(schema.assets.criticality, "critical")
          )),
        db.select({ count: sql<number>`count(*)` }).from(schema.risks)
          .where(and(
            eq(schema.risks.site_id, siteId),
            eq(schema.risks.status, "active")
          )),
        db.select({ count: sql<number>`count(*)` }).from(schema.risks)
          .where(and(
            eq(schema.risks.site_id, siteId),
            eq(schema.risks.status, "active"),
            gte(schema.risks.risk_score, 15)
          )),
        db.select({ count: sql<number>`count(*)` }).from(schema.incidents)
          .where(and(
            eq(schema.incidents.site_id, siteId),
            or(
              eq(schema.incidents.status, "open"),
              eq(schema.incidents.status, "investigating"),
              eq(schema.incidents.status, "contained")
            )
          )),
        db.select({ count: sql<number>`count(*)` }).from(schema.events)
          .where(and(
            eq(schema.events.site_id, siteId),
            gte(schema.events.created_at, yesterday)
          ))
      ]);

      return {
        totalAssets: totalAssetsResult[0]?.count || 0,
        criticalAssets: criticalAssetsResult[0]?.count || 0,
        openRisks: openRisksResult[0]?.count || 0,
        highRisks: highRisksResult[0]?.count || 0,
        openIncidents: openIncidentsResult[0]?.count || 0,
        events24h: events24hResult[0]?.count || 0
      };
    } else {
      const [
        totalAssetsResult,
        criticalAssetsResult,
        openRisksResult,
        highRisksResult,
        openIncidentsResult,
        events24hResult
      ] = await Promise.all([
        db.select({ count: sql<number>`count(*)` }).from(schema.assets),
        db.select({ count: sql<number>`count(*)` }).from(schema.assets)
          .where(eq(schema.assets.criticality, "critical")),
        db.select({ count: sql<number>`count(*)` }).from(schema.risks)
          .where(eq(schema.risks.status, "active")),
        db.select({ count: sql<number>`count(*)` }).from(schema.risks)
          .where(and(eq(schema.risks.status, "active"), gte(schema.risks.risk_score, 15))),
        db.select({ count: sql<number>`count(*)` }).from(schema.incidents)
          .where(or(
            eq(schema.incidents.status, "open"),
            eq(schema.incidents.status, "investigating"),
            eq(schema.incidents.status, "contained")
          )),
        db.select({ count: sql<number>`count(*)` }).from(schema.events)
          .where(gte(schema.events.created_at, yesterday))
      ]);

      return {
        totalAssets: totalAssetsResult[0]?.count || 0,
        criticalAssets: criticalAssetsResult[0]?.count || 0,
        openRisks: openRisksResult[0]?.count || 0,
        highRisks: highRisksResult[0]?.count || 0,
        openIncidents: openIncidentsResult[0]?.count || 0,
        events24h: events24hResult[0]?.count || 0
      };
    }
  }

  // Additional methods needed by routes
  async getDashboardStats(siteId?: string): Promise<any> {
    const baseStats = await this.getKpiCounts(siteId);
    
    // Get additional comprehensive metrics
    const [
      zonesResult,
      vulnsResult,
      frameworksResult,
      controlsResult,
      evidenceResult,
      suppliersResult
    ] = await Promise.all([
      siteId ? 
        db.select({ count: sql<number>`count(*)` }).from(schema.zones).where(eq(schema.zones.site_id, siteId)) :
        db.select({ count: sql<number>`count(*)` }).from(schema.zones),
      siteId ?
        db.select({ count: sql<number>`count(*)` }).from(schema.vulnerabilities).where(eq(schema.vulnerabilities.asset_id, siteId)) :
        db.select({ count: sql<number>`count(*)` }).from(schema.vulnerabilities),
      db.select({ count: sql<number>`count(*)` }).from(schema.frameworks),
      db.select({ count: sql<number>`count(*)` }).from(schema.controls),
      siteId ?
        db.select({ count: sql<number>`count(*)` }).from(schema.evidence_vault).where(eq(schema.evidence_vault.site_id, siteId)) :
        db.select({ count: sql<number>`count(*)` }).from(schema.evidence_vault),
      db.select({ count: sql<number>`count(*)` }).from(schema.suppliers)
    ]);

    return {
      ...baseStats,
      totalZones: zonesResult[0]?.count || 0,
      totalVulnerabilities: vulnsResult[0]?.count || 0,
      totalFrameworks: frameworksResult[0]?.count || 0,
      totalControls: controlsResult[0]?.count || 0,
      totalEvidenceFiles: evidenceResult[0]?.count || 0,
      totalSuppliers: suppliersResult[0]?.count || 0
    };
  }

  async getLatestKPISnapshot(siteId?: string): Promise<schema.KpiSnapshot | undefined> {
    if (siteId) {
      const result = await db.select().from(schema.kpi_snapshots)
        .where(eq(schema.kpi_snapshots.site_id, siteId))
        .orderBy(desc(schema.kpi_snapshots.snapshot_date))
        .limit(1);
      return result[0];
    }
    
    const result = await db.select().from(schema.kpi_snapshots)
      .orderBy(desc(schema.kpi_snapshots.snapshot_date))
      .limit(1);
    return result[0];
  }

  async saveEvidence(evidence: schema.InsertEvidenceVault): Promise<schema.EvidenceVault> {
    return this.createEvidenceVault(evidence);
  }

  async updateEvent(id: string, updates: Partial<schema.InsertEvent>): Promise<schema.Event> {
    const result = await db.update(schema.events).set(updates).where(eq(schema.events.id, id)).returning();
    return result[0];
  }

  // Audit Seals implementation
  async createAuditSeal(seal: schema.InsertAuditSeal): Promise<schema.AuditSeal> {
    const result = await db.insert(schema.audit_seals).values(seal).returning();
    return result[0];
  }

  async updateAuditSeal(id: string, updates: Partial<schema.InsertAuditSeal>): Promise<schema.AuditSeal> {
    const result = await db.update(schema.audit_seals).set(updates).where(eq(schema.audit_seals.id, id)).returning();
    return result[0];
  }

  async getLatestAuditSeal(): Promise<schema.AuditSeal | undefined> {
    const result = await db.select().from(schema.audit_seals)
      .orderBy(desc(schema.audit_seals.seal_date))
      .limit(1);
    return result[0];
  }

  async getAuditLogsByDateRange(startDate: Date, endDate: Date): Promise<schema.AuditLog[]> {
    return db.select().from(schema.audit_logs)
      .where(and(
        gte(schema.audit_logs.timestamp, startDate),
        lte(schema.audit_logs.timestamp, endDate)
      ))
      .orderBy(schema.audit_logs.timestamp);
  }

  // Job Health implementation
  async createJobHealth(job: schema.InsertJobHealth): Promise<schema.JobHealth> {
    const result = await db.insert(schema.job_health).values(job).returning();
    return result[0];
  }

  async updateJobHealth(jobName: string, updates: Partial<schema.InsertJobHealth>): Promise<schema.JobHealth> {
    const result = await db.update(schema.job_health).set(updates)
      .where(eq(schema.job_health.job_name, jobName)).returning();
    return result[0];
  }

  async getJobHealth(jobName: string): Promise<schema.JobHealth | undefined> {
    const result = await db.select().from(schema.job_health)
      .where(eq(schema.job_health.job_name, jobName));
    return result[0];
  }

  async listJobHealthByStatus(status: string): Promise<schema.JobHealth[]> {
    return db.select().from(schema.job_health)
      .where(eq(schema.job_health.status, status));
  }

  // Control Framework Mappings implementation
  async createControlFrameworkMap(mapping: schema.InsertControlFrameworkMap): Promise<schema.ControlFrameworkMap> {
    const result = await db.insert(schema.control_framework_map).values(mapping).returning();
    return result[0];
  }

  async createControlEvidence(evidence: schema.InsertControlEvidence): Promise<schema.ControlEvidence> {
    const result = await db.insert(schema.control_evidence).values(evidence).returning();
    return result[0];
  }

  async listControlFrameworkMaps(frameworkId?: string): Promise<schema.ControlFrameworkMap[]> {
    if (frameworkId) {
      return db.select().from(schema.control_framework_map)
        .where(eq(schema.control_framework_map.framework_id, frameworkId));
    }
    return db.select().from(schema.control_framework_map);
  }

  async deleteControlFrameworkMap(controlId: string, frameworkId: string): Promise<void> {
    await db.delete(schema.control_framework_map)
      .where(and(
        eq(schema.control_framework_map.control_id, controlId),
        eq(schema.control_framework_map.framework_id, frameworkId)
      ));
  }

  // Control Reviews implementation
  async createControlReview(review: schema.InsertControlReview): Promise<schema.ControlReview> {
    const result = await db.insert(schema.control_reviews).values(review).returning();
    return result[0];
  }

  async listControlReviews(controlId?: string): Promise<schema.ControlReview[]> {
    if (controlId) {
      return db.select().from(schema.control_reviews)
        .where(eq(schema.control_reviews.control_id, controlId))
        .orderBy(desc(schema.control_reviews.review_date));
    }
    return db.select().from(schema.control_reviews)
      .orderBy(desc(schema.control_reviews.review_date));
  }

  // Compliance Metrics implementation
  async getFrameworkSummary(frameworkSlug: string): Promise<{
    totalControls: number;
    implemented: number;
    planned: number;
    exceptions: number;
    notApplicable: number;
    implementedPercent: number;
    evidenceCoveragePercent: number;
    reviewsOnTimePercent: number;
  }> {
    // Get framework by slug first
    const framework = await db.select().from(schema.frameworks)
      .where(eq(schema.frameworks.slug, frameworkSlug))
      .limit(1);
    
    if (framework.length === 0) {
      return {
        totalControls: 0,
        implemented: 0,
        planned: 0,
        exceptions: 0,
        notApplicable: 0,
        implementedPercent: 0,
        evidenceCoveragePercent: 0,
        reviewsOnTimePercent: 0
      };
    }

    // Get all controls mapped to this framework
    const mappedControls = await db.select({
      controlId: schema.control_framework_map.control_id
    })
    .from(schema.control_framework_map)
    .where(eq(schema.control_framework_map.framework_id, framework[0].id));

    const controlIds = mappedControls.map(m => m.controlId);
    
    if (controlIds.length === 0) {
      return {
        totalControls: 0,
        implemented: 0,
        planned: 0,
        exceptions: 0,
        notApplicable: 0,
        implementedPercent: 0,
        evidenceCoveragePercent: 0,
        reviewsOnTimePercent: 0
      };
    }

    // Get control status counts
    const controls = await db.select({
      status: schema.controls.status,
      nextReviewAt: schema.controls.next_review_at
    })
    .from(schema.controls)
    .where(sql`${schema.controls.id} = ANY(${controlIds})`);

    const totalControls = controls.length;
    const implemented = controls.filter(c => c.status === 'implemented').length;
    const planned = controls.filter(c => c.status === 'planned').length;
    const exceptions = controls.filter(c => c.status === 'exception').length;
    const notApplicable = controls.filter(c => c.status === 'not_applicable').length;

    // Calculate implementation percentage (excluding non-applicable)
    const applicableControls = totalControls - notApplicable;
    const implementedPercent = applicableControls > 0 ? (implemented / applicableControls) * 100 : 0;

    // Get evidence coverage
    const controlsWithEvidence = await db.select({
      controlId: schema.control_evidence.control_id
    })
    .from(schema.control_evidence)
    .where(sql`${schema.control_evidence.control_id} = ANY(${controlIds})`)
    .groupBy(schema.control_evidence.control_id);

    const evidenceCoveragePercent = totalControls > 0 ? (controlsWithEvidence.length / totalControls) * 100 : 0;

    // Calculate review on-time percentage
    const now = new Date();
    const controlsWithReviews = controls.filter(c => c.nextReviewAt);
    const reviewsOnTime = controlsWithReviews.filter(c => c.nextReviewAt && c.nextReviewAt > now).length;
    const reviewsOnTimePercent = controlsWithReviews.length > 0 ? (reviewsOnTime / controlsWithReviews.length) * 100 : 0;

    return {
      totalControls,
      implemented,
      planned,
      exceptions,
      notApplicable,
      implementedPercent: Math.round(implementedPercent * 100) / 100,
      evidenceCoveragePercent: Math.round(evidenceCoveragePercent * 100) / 100,
      reviewsOnTimePercent: Math.round(reviewsOnTimePercent * 100) / 100
    };
  }
}

export const storage = new PostgreSQLStorage();

// Ensure data directory exists
fs.mkdir("./data", { recursive: true }).catch(() => {});
fs.mkdir("./data/evidence", { recursive: true }).catch(() => {});