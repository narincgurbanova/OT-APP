import { sql } from "drizzle-orm";
import { 
  pgTable, 
  text, 
  integer, 
  real,
  boolean,
  timestamp,
  json,
  varchar,
  serial
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Users and Authentication
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  password_hash: text("password_hash").notNull(),
  role: text("role").notNull().default("viewer"), // viewer, analyst, engineer, admin
  active: boolean("active").notNull().default(true),
  created_at: timestamp("created_at").notNull().default(sql`now()`),
  last_login: timestamp("last_login")
});

// Sites
export const sites = pgTable("sites", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  location: text("location"),
  timezone: text("timezone").notNull().default("UTC"),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Zones
export const zones = pgTable("zones", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  site_id: varchar("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  sl_target: text("sl_target").notNull().default("SL-2"), // SL-1, SL-2, SL-3, SL-4
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Conduits (network pathways between zones)
export const conduits = pgTable("conduits", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  site_id: varchar("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  src_zone_id: varchar("src_zone_id").notNull().references(() => zones.id),
  dst_zone_id: varchar("dst_zone_id").notNull().references(() => zones.id),
  allowed_protocols: json("allowed_protocols").notNull().default("[]"), // JSON array of allowed protocols
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Assets
export const assets = pgTable("assets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  site_id: varchar("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  zone_id: varchar("zone_id").references(() => zones.id),
  name: text("name").notNull(),
  ip: text("ip"),
  vendor: text("vendor"),
  model: text("model"),
  firmware: text("firmware"),
  criticality: text("criticality").notNull().default("medium"), // low, medium, high, critical
  tags: json("tags").notNull().default("[]"),
  first_seen: timestamp("first_seen").notNull().default(sql`now()`),
  last_seen: timestamp("last_seen").notNull().default(sql`now()`),
  risk_score: real("risk_score").notNull().default(0)
});

// Frameworks
export const frameworks = pgTable("frameworks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  code: text("code").notNull().unique(),
  description: text("description"),
  version: text("version"),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Controls
export const controls = pgTable("controls", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  framework_id: varchar("framework_id").notNull().references(() => frameworks.id, { onDelete: "cascade" }),
  code: text("code").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  owner: text("owner"),
  applicability: text("applicability").notNull().default("applicable"),
  review_cadence_days: integer("review_cadence_days").notNull().default(90),
  last_review_at: timestamp("last_review_at"),
  next_review_at: timestamp("next_review_at"),
  status: text("status").notNull().default("not_implemented"), // not_implemented, partially_implemented, implemented
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Control Evidence
export const control_evidence = pgTable("control_evidence", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  control_id: varchar("control_id").notNull().references(() => controls.id, { onDelete: "cascade" }),
  site_id: varchar("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  evidence_uri: text("evidence_uri").notNull(),
  sha256: text("sha256").notNull(),
  file_size: integer("file_size").notNull(),
  mime_type: text("mime_type"),
  added_by: varchar("added_by").notNull().references(() => users.id),
  added_at: timestamp("added_at").notNull().default(sql`now()`)
});

// Risks
export const risks = pgTable("risks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  site_id: varchar("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  zone_id: varchar("zone_id").references(() => zones.id),
  conduit_id: varchar("conduit_id").references(() => conduits.id),
  scenario: text("scenario").notNull(),
  likelihood: integer("likelihood").notNull(), // 1-5
  impact: integer("impact").notNull(), // 1-5
  risk_score: real("risk_score").notNull(),
  sl_target: text("sl_target").notNull().default("SL-2"),
  treatment: text("treatment").notNull().default("accept"), // accept, mitigate, transfer, avoid
  residual_score: real("residual_score"),
  owner: varchar("owner").notNull().references(() => users.id),
  next_review_at: timestamp("next_review_at").notNull(),
  status: text("status").notNull().default("active"), // active, closed, transferred
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Vulnerabilities
export const vulnerabilities = pgTable("vulnerabilities", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  asset_id: varchar("asset_id").notNull().references(() => assets.id, { onDelete: "cascade" }),
  cve: text("cve"),
  severity: text("severity").notNull(), // low, medium, high, critical
  description: text("description").notNull(),
  detected_at: timestamp("detected_at").notNull().default(sql`now()`),
  status: text("status").notNull().default("open"), // open, patched, mitigated, false_positive
  source: text("source").notNull().default("manual") // manual, scanner, vendor
});

// Policies
export const policies = pgTable("policies", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  enabled: boolean("enabled").notNull().default(true),
  policy_type: text("policy_type").notNull(), // flow, behavior, asset
  rule_config: json("rule_config").notNull(), // JSON configuration for the rule
  action_config: json("action_config").notNull(), // JSON configuration for actions
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Events (security events detected by policies)
export const events = pgTable("events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  site_id: varchar("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  policy_id: varchar("policy_id").notNull().references(() => policies.id),
  asset_id: varchar("asset_id").references(() => assets.id),
  severity: text("severity").notNull(), // low, medium, high, critical
  title: text("title").notNull(),
  description: text("description").notNull(),
  metadata: json("metadata"), // Additional event data
  acknowledged: boolean("acknowledged").notNull().default(false),
  acknowledged_by: varchar("acknowledged_by").references(() => users.id),
  acknowledged_at: timestamp("acknowledged_at"),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Network flows (for policy evaluation)
export const network_flows = pgTable("network_flows", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  site_id: varchar("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  src_ip: text("src_ip").notNull(),
  dst_ip: text("dst_ip").notNull(),
  src_port: integer("src_port"),
  dst_port: integer("dst_port"),
  protocol: text("protocol").notNull(),
  bytes_sent: integer("bytes_sent").notNull().default(0),
  packets_sent: integer("packets_sent").notNull().default(0),
  first_seen: timestamp("first_seen").notNull().default(sql`now()`),
  last_seen: timestamp("last_seen").notNull().default(sql`now()`)
});

// Incidents
export const incidents = pgTable("incidents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  site_id: varchar("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description").notNull(),
  severity: text("severity").notNull(), // low, medium, high, critical
  status: text("status").notNull().default("open"), // open, investigating, contained, resolved, closed
  assigned_to: varchar("assigned_to").references(() => users.id),
  reported_by: varchar("reported_by").notNull().references(() => users.id),
  impact_assessment: text("impact_assessment"),
  containment_actions: text("containment_actions"),
  root_cause: text("root_cause"),
  lessons_learned: text("lessons_learned"),
  created_at: timestamp("created_at").notNull().default(sql`now()`),
  resolved_at: timestamp("resolved_at")
});

// Incident Events (linkage between incidents and events)
export const incident_events = pgTable("incident_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  incident_id: varchar("incident_id").notNull().references(() => incidents.id, { onDelete: "cascade" }),
  event_id: varchar("event_id").notNull().references(() => events.id, { onDelete: "cascade" }),
  added_at: timestamp("added_at").notNull().default(sql`now()`)
});

// Suppliers
export const suppliers = pgTable("suppliers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  contact_person: text("contact_person"),
  email: text("email"),
  phone: text("phone"),
  sl_capability: text("sl_capability").notNull().default("SL-1"), // SL-1, SL-2, SL-3, SL-4
  certification_62443: boolean("certification_62443").notNull().default(false),
  risk_tier: text("risk_tier").notNull().default("tier_3"), // tier_1, tier_2, tier_3
  contract_start: timestamp("contract_start"),
  contract_end: timestamp("contract_end"),
  assessment_date: timestamp("assessment_date"),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// KPI Snapshots (for historical tracking)
export const kpi_snapshots = pgTable("kpi_snapshots", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  site_id: varchar("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  total_assets: integer("total_assets").notNull(),
  critical_assets: integer("critical_assets").notNull(),
  open_risks: integer("open_risks").notNull(),
  high_risks: integer("high_risks").notNull(),
  open_incidents: integer("open_incidents").notNull(),
  avg_risk_score: real("avg_risk_score").notNull(),
  events_24h: integer("events_24h").notNull(),
  snapshot_date: timestamp("snapshot_date").notNull().default(sql`now()`)
});

// Audit Logs
export const audit_logs = pgTable("audit_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  user_id: varchar("user_id").references(() => users.id),
  action: text("action").notNull(), // create, update, delete, login, logout
  table_name: text("table_name").notNull(),
  record_id: text("record_id"),
  before_data: json("before_data"),
  after_data: json("after_data"),
  ip_address: text("ip_address"),
  user_agent: text("user_agent"),
  timestamp: timestamp("timestamp").notNull().default(sql`now()`)
});

// Evidence Vault
export const evidence_vault = pgTable("evidence_vault", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  site_id: varchar("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  filename: text("filename").notNull(),
  original_filename: text("original_filename").notNull(),
  file_path: text("file_path").notNull(),
  mime_type: text("mime_type"),
  file_size: integer("file_size").notNull(),
  sha256: text("sha256").notNull().unique(),
  uploaded_by: varchar("uploaded_by").notNull().references(() => users.id),
  uploaded_at: timestamp("uploaded_at").notNull().default(sql`now()`),
  tags: json("tags").notNull().default("[]"),
  notes: text("notes")
});

// Evidence Manifest (for integrity checking)
export const evidence_manifest = pgTable("evidence_manifest", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  audit_pack_id: text("audit_pack_id").notNull(),
  evidence_count: integer("evidence_count").notNull(),
  total_size: integer("total_size").notNull(),
  manifest_hash: text("manifest_hash").notNull(),
  created_by: varchar("created_by").notNull().references(() => users.id),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Type exports
export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type Site = typeof sites.$inferSelect;
export type InsertSite = typeof sites.$inferInsert;
export type Zone = typeof zones.$inferSelect;
export type InsertZone = typeof zones.$inferInsert;
export type Conduit = typeof conduits.$inferSelect;
export type InsertConduit = typeof conduits.$inferInsert;
export type Asset = typeof assets.$inferSelect;
export type InsertAsset = typeof assets.$inferInsert;
export type Framework = typeof frameworks.$inferSelect;
export type InsertFramework = typeof frameworks.$inferInsert;
export type Control = typeof controls.$inferSelect;
export type InsertControl = typeof controls.$inferInsert;
export type ControlEvidence = typeof control_evidence.$inferSelect;
export type InsertControlEvidence = typeof control_evidence.$inferInsert;
export type Risk = typeof risks.$inferSelect;
export type InsertRisk = typeof risks.$inferInsert;
export type Vulnerability = typeof vulnerabilities.$inferSelect;
export type InsertVulnerability = typeof vulnerabilities.$inferInsert;
export type Policy = typeof policies.$inferSelect;
export type InsertPolicy = typeof policies.$inferInsert;
export type Event = typeof events.$inferSelect;
export type InsertEvent = typeof events.$inferInsert;
export type NetworkFlow = typeof network_flows.$inferSelect;
export type InsertNetworkFlow = typeof network_flows.$inferInsert;
export type Incident = typeof incidents.$inferSelect;
export type InsertIncident = typeof incidents.$inferInsert;
export type IncidentEvent = typeof incident_events.$inferSelect;
export type InsertIncidentEvent = typeof incident_events.$inferInsert;
export type Supplier = typeof suppliers.$inferSelect;
export type InsertSupplier = typeof suppliers.$inferInsert;
export type KpiSnapshot = typeof kpi_snapshots.$inferSelect;
export type InsertKpiSnapshot = typeof kpi_snapshots.$inferInsert;
export type AuditLog = typeof audit_logs.$inferSelect;
export type InsertAuditLog = typeof audit_logs.$inferInsert;
export type EvidenceVault = typeof evidence_vault.$inferSelect;
export type InsertEvidenceVault = typeof evidence_vault.$inferInsert;
export type EvidenceManifest = typeof evidence_manifest.$inferSelect;
export type InsertEvidenceManifest = typeof evidence_manifest.$inferInsert;

// Zod schemas for validation
export const insertUserSchema = createInsertSchema(users).omit({ id: true, created_at: true });
export const insertSiteSchema = createInsertSchema(sites).omit({ id: true, created_at: true });
export const insertZoneSchema = createInsertSchema(zones).omit({ id: true, created_at: true });
export const insertConduitSchema = createInsertSchema(conduits).omit({ id: true, created_at: true });
export const insertAssetSchema = createInsertSchema(assets).omit({ 
  id: true, 
  first_seen: true, 
  last_seen: true,
  risk_score: true 
});
export const insertFrameworkSchema = createInsertSchema(frameworks).omit({ id: true, created_at: true });
export const insertControlSchema = createInsertSchema(controls).omit({ 
  id: true, 
  created_at: true,
  last_review_at: true,
  next_review_at: true 
});
export const insertControlEvidenceSchema = createInsertSchema(control_evidence).omit({ 
  id: true, 
  added_at: true 
});
export const insertRiskSchema = createInsertSchema(risks).omit({ id: true, created_at: true });
export const insertVulnerabilitySchema = createInsertSchema(vulnerabilities).omit({ 
  id: true, 
  detected_at: true 
});
export const insertPolicySchema = createInsertSchema(policies).omit({ id: true, created_at: true });
export const insertEventSchema = createInsertSchema(events).omit({ 
  id: true, 
  created_at: true,
  acknowledged_at: true 
});
export const insertNetworkFlowSchema = createInsertSchema(network_flows).omit({ 
  id: true, 
  first_seen: true,
  last_seen: true 
});
export const insertIncidentSchema = createInsertSchema(incidents).omit({ 
  id: true, 
  created_at: true,
  resolved_at: true 
});
export const insertIncidentEventSchema = createInsertSchema(incident_events).omit({ 
  id: true, 
  added_at: true 
});
export const insertSupplierSchema = createInsertSchema(suppliers).omit({ id: true, created_at: true });
export const insertKpiSnapshotSchema = createInsertSchema(kpi_snapshots).omit({ 
  id: true, 
  snapshot_date: true 
});
export const insertAuditLogSchema = createInsertSchema(audit_logs).omit({ 
  id: true, 
  timestamp: true 
});
export const insertEvidenceVaultSchema = createInsertSchema(evidence_vault).omit({ 
  id: true, 
  uploaded_at: true 
});
export const insertEvidenceManifestSchema = createInsertSchema(evidence_manifest).omit({ 
  id: true, 
  created_at: true 
});