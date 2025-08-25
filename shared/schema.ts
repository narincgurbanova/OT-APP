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
  serial,
  index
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
  slug: text("slug").notNull().unique(),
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
}, (table) => ({
  siteZoneIdx: index("assets_site_zone_idx").on(table.site_id, table.zone_id),
}));

// Frameworks
export const frameworks = pgTable("frameworks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  code: text("code").notNull().unique(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  version: text("version"),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Controls
export const controls = pgTable("controls", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  framework_id: varchar("framework_id").notNull(),
  code: text("code").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull(),
  owner: text("owner"),
  applicability: text("applicability").notNull(),
  review_cadence_days: integer("review_cadence_days").notNull(),
  last_review_at: timestamp("last_review_at"),
  next_review_at: timestamp("next_review_at"),
  status: text("status").notNull(),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Control Framework Map (many-to-many mapping)
export const control_framework_map = pgTable("control_framework_map", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  control_id: varchar("control_id").notNull().references(() => controls.id, { onDelete: "cascade" }),
  framework_id: varchar("framework_id").notNull().references(() => frameworks.id, { onDelete: "cascade" }),
  reference: text("reference"), // e.g., "2-1 CSMS governance" for IEC 62443
  created_at: timestamp("created_at").notNull().default(sql`now()`)
}, (table) => ({
  uniqueMapping: index("control_framework_unique_idx").on(table.control_id, table.framework_id),
}));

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

// Control Reviews (periodic assessments)
export const control_reviews = pgTable("control_reviews", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  control_id: varchar("control_id").notNull().references(() => controls.id, { onDelete: "cascade" }),
  site_id: varchar("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  reviewed_by: varchar("reviewed_by").notNull().references(() => users.id),
  review_date: timestamp("review_date").notNull().default(sql`now()`),
  findings: text("findings"),
  recommendations: text("recommendations"),
  next_review_date: timestamp("next_review_date"),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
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
}, (table) => ({
  assetSeverityIdx: index("vulnerabilities_asset_severity_idx").on(table.asset_id, table.severity.desc()),
}));

export const patch_campaigns = pgTable("patch_campaigns", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  site_id: varchar("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  window_start: timestamp("window_start"),
  window_end: timestamp("window_end"),
  status: text("status").notNull().default("Planned"), // Planned, In Progress, Completed, Deferred
  created_by: varchar("created_by").notNull().references(() => users.id),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
}, (table) => ({
  siteStatusIdx: index("patch_campaigns_site_status_idx").on(table.site_id, table.status),
}));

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
}, (table) => ({
  siteTimeIdx: index("events_site_time_idx").on(table.site_id, table.created_at.desc()),
  policyTimeIdx: index("events_policy_time_idx").on(table.policy_id, table.created_at.desc()),
}));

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

// Audit Seals (daily audit log integrity seals)
export const audit_seals = pgTable("audit_seals", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  seal_date: timestamp("seal_date").notNull(),
  audit_hash: text("audit_hash").notNull(), // SHA-256 of that day's audit logs
  log_count: integer("log_count").notNull(),
  previous_hash: text("previous_hash"), // Hash chain for tamper detection
  email_sent: boolean("email_sent").notNull().default(false),
  email_recipients: json("email_recipients").notNull().default("[]"),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Job Health (job state tracking and alerting)
export const job_health = pgTable("job_health", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  job_name: text("job_name").notNull().unique(),
  last_run: timestamp("last_run"),
  last_success: timestamp("last_success"),
  last_failure: timestamp("last_failure"),
  run_count: integer("run_count").notNull().default(0),
  failure_count: integer("failure_count").notNull().default(0),
  consecutive_failures: integer("consecutive_failures").notNull().default(0),
  average_duration_ms: integer("average_duration_ms").notNull().default(0),
  max_duration_threshold_ms: integer("max_duration_threshold_ms").notNull().default(600000), // 10 minutes
  status: text("status").notNull().default("unknown"), // unknown, running, success, failed, stalled
  alert_sent: boolean("alert_sent").notNull().default(false),
  last_alert: timestamp("last_alert"),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// SSO/OIDC Configuration
export const sso_config = pgTable("sso_config", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  provider: text("provider").notNull(), // azure-ad, google, okta, etc.
  client_id: text("client_id").notNull(),
  tenant_id: text("tenant_id"), // For Azure AD
  discovery_url: text("discovery_url"),
  role_mapping: json("role_mapping").notNull().default("{}"), // Map SSO roles to app roles
  enabled: boolean("enabled").notNull().default(false),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Service Integrations (ServiceNow, Jira, etc.)
export const service_integrations = pgTable("service_integrations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  service_type: text("service_type").notNull(), // servicenow, jira, webhook
  service_name: text("service_name").notNull(),
  base_url: text("base_url").notNull(),
  auth_config: json("auth_config").notNull(), // Encrypted auth credentials
  webhook_config: json("webhook_config").notNull().default("{}"),
  enabled: boolean("enabled").notNull().default(false),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Incident Tickets (links to external ticketing systems)
export const incident_tickets = pgTable("incident_tickets", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  incident_id: varchar("incident_id").notNull().references(() => incidents.id, { onDelete: "cascade" }),
  integration_id: varchar("integration_id").notNull().references(() => service_integrations.id),
  external_ticket_id: text("external_ticket_id").notNull(),
  external_ticket_url: text("external_ticket_url"),
  ticket_status: text("ticket_status").notNull().default("open"),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Sensor Certificates (for mTLS authentication)
export const sensor_certificates = pgTable("sensor_certificates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sensor_name: text("sensor_name").notNull().unique(),
  certificate_pem: text("certificate_pem").notNull(),
  private_key_pem: text("private_key_pem"), // Only if generated by system
  fingerprint: text("fingerprint").notNull(),
  serial_number: text("serial_number").notNull(),
  valid_from: timestamp("valid_from").notNull(),
  valid_to: timestamp("valid_to").notNull(),
  revoked: boolean("revoked").notNull().default(false),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Policy Exceptions (for guardrails)
export const policy_exceptions = pgTable("policy_exceptions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  policy_id: varchar("policy_id").notNull().references(() => policies.id),
  site_id: varchar("site_id").notNull().references(() => sites.id),
  asset_id: varchar("asset_id").references(() => assets.id),
  justification: text("justification").notNull(),
  mitigation_plan: text("mitigation_plan").notNull(),
  expiry_date: timestamp("expiry_date").notNull(),
  approved_by: varchar("approved_by").notNull().references(() => users.id),
  created_by: varchar("created_by").notNull().references(() => users.id),
  status: text("status").notNull().default("active"), // active, expired, revoked
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Report Schedule (automated report generation)
export const report_schedules = pgTable("report_schedules", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schedule_name: text("schedule_name").notNull(),
  report_type: text("report_type").notNull(), // executive, compliance, operations
  frequency: text("frequency").notNull(), // monthly, quarterly, yearly
  site_ids: json("site_ids").notNull().default("[]"),
  report_config: json("report_config").notNull().default("{}"),
  email_recipients: json("email_recipients").notNull().default("[]"),
  enabled: boolean("enabled").notNull().default(true),
  last_run: timestamp("last_run"),
  next_run: timestamp("next_run").notNull(),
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
export type ControlFrameworkMap = typeof control_framework_map.$inferSelect;
export type InsertControlFrameworkMap = typeof control_framework_map.$inferInsert;
export type ControlReview = typeof control_reviews.$inferSelect;
export type InsertControlReview = typeof control_reviews.$inferInsert;
export type Risk = typeof risks.$inferSelect;
export type InsertRisk = typeof risks.$inferInsert;
export type Vulnerability = typeof vulnerabilities.$inferSelect;
export type InsertVulnerability = typeof vulnerabilities.$inferInsert;

export type PatchCampaign = typeof patch_campaigns.$inferSelect;
export type InsertPatchCampaign = typeof patch_campaigns.$inferInsert;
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
export type AuditSeal = typeof audit_seals.$inferSelect;
export type InsertAuditSeal = typeof audit_seals.$inferInsert;
export type JobHealth = typeof job_health.$inferSelect;
export type InsertJobHealth = typeof job_health.$inferInsert;
export type SsoConfig = typeof sso_config.$inferSelect;
export type InsertSsoConfig = typeof sso_config.$inferInsert;
export type ServiceIntegration = typeof service_integrations.$inferSelect;
export type InsertServiceIntegration = typeof service_integrations.$inferInsert;
export type IncidentTicket = typeof incident_tickets.$inferSelect;
export type InsertIncidentTicket = typeof incident_tickets.$inferInsert;
export type SensorCertificate = typeof sensor_certificates.$inferSelect;
export type InsertSensorCertificate = typeof sensor_certificates.$inferInsert;
export type PolicyException = typeof policy_exceptions.$inferSelect;
export type InsertPolicyException = typeof policy_exceptions.$inferInsert;
export type ReportSchedule = typeof report_schedules.$inferSelect;
export type InsertReportSchedule = typeof report_schedules.$inferInsert;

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
export const insertControlFrameworkMapSchema = createInsertSchema(control_framework_map).omit({ 
  id: true, 
  created_at: true 
});
export const insertControlReviewSchema = createInsertSchema(control_reviews).omit({ 
  id: true, 
  created_at: true 
});
export const insertRiskSchema = createInsertSchema(risks).omit({ id: true, created_at: true });
export const insertVulnerabilitySchema = createInsertSchema(vulnerabilities).omit({ 
  id: true, 
  detected_at: true 
});

export const insertPatchCampaignSchema = createInsertSchema(patch_campaigns).omit({ 
  id: true, 
  created_at: true 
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

// New enterprise table schemas
export const insertAuditSealSchema = createInsertSchema(audit_seals).omit({ 
  id: true, 
  created_at: true 
});
export const insertJobHealthSchema = createInsertSchema(job_health).omit({ 
  id: true, 
  created_at: true 
});
export const insertSsoConfigSchema = createInsertSchema(sso_config).omit({ 
  id: true, 
  created_at: true 
});
export const insertServiceIntegrationSchema = createInsertSchema(service_integrations).omit({ 
  id: true, 
  created_at: true 
});
export const insertIncidentTicketSchema = createInsertSchema(incident_tickets).omit({ 
  id: true, 
  created_at: true 
});
export const insertSensorCertificateSchema = createInsertSchema(sensor_certificates).omit({ 
  id: true, 
  created_at: true 
});
export const insertPolicyExceptionSchema = createInsertSchema(policy_exceptions).omit({ 
  id: true, 
  created_at: true 
});
export const insertReportScheduleSchema = createInsertSchema(report_schedules).omit({ 
  id: true, 
  created_at: true 
});