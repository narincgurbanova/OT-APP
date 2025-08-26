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
  index,
  unique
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
  mfa_enabled: boolean("mfa_enabled").notNull().default(false),
  active: boolean("active").notNull().default(true),
  microsoft_id: text("microsoft_id").unique(),
  created_at: timestamp("created_at").notNull().default(sql`now()`),
  updated_at: timestamp("updated_at").notNull().default(sql`now()`),
  last_login: timestamp("last_login")
});

// Roles for RBAC
export const roles = pgTable("roles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull().unique(),
  description: text("description"),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Users to Roles mapping
export const users_roles = pgTable("users_roles", {
  user_id: varchar("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  role_id: varchar("role_id").notNull().references(() => roles.id, { onDelete: "cascade" }),
  assigned_at: timestamp("assigned_at").notNull().default(sql`now()`)
}, (table) => ({
  pk: unique().on(table.user_id, table.role_id)
}));

// Suppliers for supply chain security
export const suppliers = pgTable("suppliers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  contact_email: text("contact_email"),
  contact_phone: text("contact_phone"),
  assessment_status: text("assessment_status").notNull().default("pending"), // pending, approved, rejected, expired
  sla_score: real("sla_score"),
  last_assessment: timestamp("last_assessment"),
  next_assessment: timestamp("next_assessment"),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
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
  status: text("status").notNull().default("active"), // active, inactive, maintenance, decommissioned
  tags: json("tags").notNull().default("[]"),
  first_seen: timestamp("first_seen").notNull().default(sql`now()`),
  last_seen: timestamp("last_seen").notNull().default(sql`now()`),
  risk_score: real("risk_score").notNull().default(0)
}, (table) => ({
  siteZoneIdx: index("assets_site_zone_idx").on(table.site_id, table.zone_id),
}));

// Evidence (WORM storage with hash chain)
export const evidence = pgTable("evidence", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  kind: text("kind").notNull(), // file, pcap, screenshot, config, report, log
  path: text("path").notNull(), // filesystem path
  sha256: text("sha256").notNull(),
  size_bytes: integer("size_bytes").notNull(),
  source: text("source").notNull(), // system that produced it
  collected_at: timestamp("collected_at").notNull().default(sql`now()`),
  meta: json("meta").notNull().default("{}"),
  sealed: boolean("sealed").notNull().default(false)
});

// Inventory Snapshots
export const inventory_snapshots = pgTable("inventory_snapshots", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  site_id: varchar("site_id").references(() => sites.id),
  upload_id: varchar("upload_id"),
  snapshot_type: text("snapshot_type").notNull(), // import, reset, manual
  inserted: integer("inserted").notNull().default(0),
  updated: integer("updated").notNull().default(0),
  retired: integer("retired").notNull().default(0),
  errors: integer("errors").notNull().default(0),
  hash: text("hash").notNull(),
  evidence_file_id: varchar("evidence_file_id"),
  created_by: varchar("created_by").notNull().references(() => users.id),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Evidence Files
export const evidence_files = pgTable("evidence_files", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  filename: text("filename").notNull(),
  original_name: text("original_name").notNull(),
  mime_type: text("mime_type").notNull(),
  file_size: integer("file_size").notNull(),
  sha256: text("sha256").notNull(),
  tags: json("tags").notNull().default("[]"),
  uploaded_by: varchar("uploaded_by").notNull().references(() => users.id),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Frameworks
export const frameworks = pgTable("frameworks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  code: text("code").notNull().unique(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  version: text("version"),
  type: text("type").notNull().default("controls"), // controls, techniques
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

// Patches (requested in requirements)
export const patches = pgTable("patches", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  asset_id: varchar("asset_id").notNull().references(() => assets.id, { onDelete: "cascade" }),
  vendor: text("vendor"),
  product: text("product"),
  advisory_id: text("advisory_id"),
  version_from: text("version_from"),
  version_to: text("version_to"),
  planned_window: timestamp("planned_window"),
  status: text("status").notNull().default("planned"), // planned, testing, deployed, failed
  notes: text("notes"),
  created_at: timestamp("created_at").notNull().default(sql`now()`),
  updated_at: timestamp("updated_at").notNull().default(sql`now()`)
});

// Device Configs (for configuration drift detection)
export const device_configs = pgTable("device_configs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  asset_id: varchar("asset_id").notNull().references(() => assets.id, { onDelete: "cascade" }),
  config_text: text("config_text").notNull(),
  sha256: text("sha256").notNull(),
  collected_at: timestamp("collected_at").notNull().default(sql`now()`),
  source: text("source").notNull().default("manual"), // manual, automated, backup
  notes: text("notes")
});

// Certificates (for certificate expiry monitoring)
export const certificates = pgTable("certificates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  cn: text("cn").notNull(), // Common Name
  location: text("location"), // asset, server, or location description
  asset_id: varchar("asset_id").references(() => assets.id),
  issuer: text("issuer"),
  serial_number: text("serial_number"),
  expires_at: timestamp("expires_at").notNull(),
  status: text("status").notNull().default("valid"), // valid, expired, revoked, expiring
  certificate_type: text("certificate_type").notNull().default("ssl"), // ssl, code_signing, email, etc.
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Jobs (for scheduled automation)
export const jobs = pgTable("jobs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  type: text("type").notNull(), // health-check, backup-verify, access-review, etc.
  name: text("name").notNull(),
  payload: json("payload").notNull().default("{}"),
  status: text("status").notNull().default("idle"), // idle, running, success, failed
  last_run: timestamp("last_run"),
  next_run: timestamp("next_run"),
  run_count: integer("run_count").notNull().default(0),
  error_message: text("error_message"),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Reports (for automated reporting)
export const reports = pgTable("reports", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  type: text("type").notNull(), // executive, compliance, operational, audit
  schedule: text("schedule"), // cron string for automation
  last_generated: timestamp("last_generated"),
  file_path: text("file_path"),
  url: text("url"),
  parameters: json("parameters").notNull().default("{}"),
  created_by: varchar("created_by").notNull().references(() => users.id),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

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
  event_type: text("event_type").notNull().default("policy_violation"), // policy_violation, anomaly, alert, incident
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
// Organizations (vendors, clients, sites)
export const organizations = pgTable("organizations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  org_name: text("org_name").notNull(),
  org_type: text("org_type").notNull(), // vendor, client, site
  notes: text("notes"),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Contacts
export const contacts = pgTable("contacts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  first_name: text("first_name").notNull(),
  last_name: text("last_name").notNull(),
  email: text("email").notNull().unique(),
  phone: text("phone"),
  title: text("title"),
  role_tag: text("role_tag"), // operations, maintenance, scada, vendor, etc.
  org_id: varchar("org_id").references(() => organizations.id),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Contact site assignments
export const contact_assignments = pgTable("contact_assignments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  contact_id: varchar("contact_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
  site_id: varchar("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  position: text("position").notNull(),
  is_primary: boolean("is_primary").notNull().default(false),
  on_call: text("on_call"), // rotation, as-needed, no
  start_date: timestamp("start_date"),
  end_date: timestamp("end_date"),
  notes: text("notes"),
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

// Report Runs (execution tracking)
export const report_runs = pgTable("report_runs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  schedule_id: varchar("schedule_id").references(() => report_schedules.id, { onDelete: "cascade" }),
  report_type: text("report_type").notNull(),
  status: text("status").notNull().default("running"), // running, completed, failed
  file_path: text("file_path"),
  error_message: text("error_message"),
  started_at: timestamp("started_at").notNull().default(sql`now()`),
  finished_at: timestamp("finished_at")
});

// Darktrace Integration
export const darktrace_breaches = pgTable("darktrace_breaches", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  site_id: varchar("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  breach_id: text("breach_id").notNull(),
  appliance_id: text("appliance_id"),
  model_name: text("model_name").notNull(),
  severity: text("severity").notNull(), // low, medium, high, critical
  score: real("score").notNull(),
  device_ip: text("device_ip"),
  threat_description: text("threat_description"),
  status: text("status").notNull().default("open"), // open, acknowledged, resolved
  acknowledged_by: text("acknowledged_by"),
  acknowledged_at: timestamp("acknowledged_at"),
  incident_id: varchar("incident_id").references(() => incidents.id),
  raw_data: json("raw_data"),
  occurred_at: timestamp("occurred_at").notNull().default(sql`now()`),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

export const darktrace_config = pgTable("integration_darktrace_config", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  api_url: text("api_url").notNull(),
  api_token: text("api_token").notNull(),
  webhook_secret: text("webhook_secret").notNull(),
  enabled: boolean("enabled").notNull().default(true),
  site_mappings: json("site_mappings").notNull().default("[]"), // Array of {appliance_id, site_id}
  created_at: timestamp("created_at").notNull().default(sql`now()`),
  updated_at: timestamp("updated_at").notNull().default(sql`now()`)
});

// Sensors and Health Monitoring
export const sensors = pgTable("sensors", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  site_id: varchar("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  ip: text("ip").notNull(),
  sensor_type: text("sensor_type").notNull(), // network, asset, protocol
  status: text("status").notNull().default("active"), // active, inactive, maintenance
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

export const sensor_status = pgTable("sensor_status", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sensor_id: varchar("sensor_id").notNull().references(() => sensors.id, { onDelete: "cascade" }),
  last_heartbeat: timestamp("last_heartbeat").notNull(),
  queue_age_seconds: integer("queue_age_seconds").notNull().default(0),
  disk_free_gb: real("disk_free_gb").notNull().default(0),
  cpu_usage: real("cpu_usage").notNull().default(0),
  memory_usage: real("memory_usage").notNull().default(0),
  updated_at: timestamp("updated_at").notNull().default(sql`now()`)
});

// Backups
export const backups = pgTable("backups", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  started_at: timestamp("started_at").notNull().default(sql`now()`),
  finished_at: timestamp("finished_at"),
  status: text("status").notNull().default("running"), // running, completed, failed
  artifact_path: text("artifact_path"),
  size_bytes: integer("size_bytes"),
  backup_type: text("backup_type").notNull().default("manual"), // manual, scheduled
  initiated_by: text("initiated_by").notNull(),
  error_message: text("error_message"),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// PMS (Preventive Maintenance System)
export const pms_tasks = pgTable("pms_tasks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  site_id: varchar("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  asset_id: varchar("asset_id").references(() => assets.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  description: text("description"),
  procedure: text("procedure"),
  frequency_days: integer("frequency_days").notNull(),
  last_completed: timestamp("last_completed"),
  next_due: timestamp("next_due").notNull(),
  priority: text("priority").notNull().default("medium"), // low, medium, high, critical
  status: text("status").notNull().default("scheduled"), // scheduled, in_progress, completed, overdue
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

export const pms_runs = pgTable("pms_runs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  task_id: varchar("task_id").notNull().references(() => pms_tasks.id, { onDelete: "cascade" }),
  technician: text("technician").notNull(),
  started_at: timestamp("started_at").notNull().default(sql`now()`),
  completed_at: timestamp("completed_at"),
  result: text("result"), // pass, fail, partial
  notes: text("notes"),
  evidence_files: json("evidence_files").notNull().default("[]"), // Array of file paths
  next_due_calculated: timestamp("next_due_calculated"),
  hash_chain: text("hash_chain") // For audit integrity
});

export const firmware_hashes = pgTable("firmware_hashes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  asset_id: varchar("asset_id").notNull().references(() => assets.id, { onDelete: "cascade" }),
  version: text("version").notNull(),
  sha256: text("sha256").notNull(),
  verified_at: timestamp("verified_at").notNull().default(sql`now()`),
  verification_method: text("verification_method").notNull(), // manual, automated, vendor
  is_official: boolean("is_official").notNull().default(false) // Vendor-verified hash
});

// Remote Access Sessions
export const remote_sessions = pgTable("remote_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  site_id: varchar("site_id").notNull().references(() => sites.id, { onDelete: "cascade" }),
  user_name: text("user_name").notNull(),
  vendor_company: text("vendor_company"),
  source_ip: text("source_ip"),
  target_ip: text("target_ip"),
  target_asset: text("target_asset"),
  started_at: timestamp("started_at").notNull(),
  ended_at: timestamp("ended_at"),
  session_duration: integer("session_duration"), // Duration in seconds
  after_hours: boolean("after_hours").notNull().default(false),
  business_justification: text("business_justification"),
  evidence_id: varchar("evidence_id").references(() => control_evidence.id),
  imported_from: text("imported_from"), // bastion, smx, manual
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Remote Session Contacts (link contacts to sessions)
export const remote_session_contacts = pgTable("remote_session_contacts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  session_id: varchar("session_id").notNull().references(() => remote_sessions.id, { onDelete: "cascade" }),
  contact_id: varchar("contact_id").notNull().references(() => contacts.id, { onDelete: "cascade" }),
  role: text("role"), // technician, supervisor, approver
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Access Review Cycles
export const access_review_cycles = pgTable("access_review_cycles", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  site_id: varchar("site_id").references(() => sites.id, { onDelete: "cascade" }),
  started_by: text("started_by").notNull(),
  started_at: timestamp("started_at").notNull().default(sql`now()`),
  due_date: timestamp("due_date").notNull(),
  status: text("status").notNull().default("open"), // open, in_progress, completed
  completed_at: timestamp("completed_at")
});

export const access_review_items = pgTable("access_review_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  cycle_id: varchar("cycle_id").notNull().references(() => access_review_cycles.id, { onDelete: "cascade" }),
  user_id: varchar("user_id").notNull().references(() => users.id),
  current_role: text("current_role").notNull(),
  proposed_role: text("proposed_role"),
  decision: text("decision"), // approve, modify, revoke, no_change
  reason: text("reason"),
  reviewer: text("reviewer"),
  reviewed_at: timestamp("reviewed_at"),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// SSO Configuration
export const sso_providers = pgTable("sso_providers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  provider_type: text("provider_type").notNull(), // oidc, saml
  enabled: boolean("enabled").notNull().default(false),
  client_id: text("client_id"),
  client_secret: text("client_secret"),
  discovery_url: text("discovery_url"), // For OIDC
  metadata_url: text("metadata_url"), // For SAML
  role_mapping: json("role_mapping").notNull().default("{}"), // Map SSO groups to roles
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Alert Rules
export const alert_rules = pgTable("alert_rules", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  badge_path: text("badge_path").notNull(), // /backups, /certificates, etc.
  rule_type: text("rule_type").notNull(), // threshold, status, age
  threshold_value: integer("threshold_value"),
  threshold_operator: text("threshold_operator"), // gt, lt, eq
  status_values: json("status_values").notNull().default("[]"), // For status-based rules
  age_hours: integer("age_hours"), // For age-based rules
  severity: text("severity").notNull().default("medium"), // low, medium, high, critical
  notification_channels: json("notification_channels").notNull().default("[]"), // email, webhook, syslog
  enabled: boolean("enabled").notNull().default(true),
  last_triggered: timestamp("last_triggered"),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Metrics and Job Health
export const metric_samples = pgTable("metric_samples", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  metric_name: text("metric_name").notNull(),
  metric_type: text("metric_type").notNull(), // gauge, counter, histogram
  labels: json("labels").notNull().default("{}"),
  value: real("value").notNull(),
  timestamp: timestamp("timestamp").notNull().default(sql`now()`)
});

// Restore Drill Automation
export const restore_drills = pgTable("restore_drills", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  backup_id: varchar("backup_id").notNull().references(() => backups.id),
  drill_type: text("drill_type").notNull().default("automated"), // automated, manual
  started_at: timestamp("started_at").notNull().default(sql`now()`),
  completed_at: timestamp("completed_at"),
  status: text("status").notNull().default("running"), // running, passed, failed
  test_results: json("test_results").notNull().default("{}"),
  evidence_files: json("evidence_files").notNull().default("[]"),
  pms_task_id: varchar("pms_task_id").references(() => pms_tasks.id),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// External Connections Register
export const external_connections = pgTable("external_connections", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  site_id: varchar("site_id").notNull().references(() => sites.id),
  name: text("name").notNull(),
  owner: text("owner").notNull(),
  purpose: text("purpose").notNull(),
  conduit_id: varchar("conduit_id").references(() => conduits.id),
  controls_ref: text("controls_ref"),
  cert_doc_id: varchar("cert_doc_id"),
  cert_expiry: timestamp("cert_expiry"),
  last_review_at: timestamp("last_review_at"),
  status: text("status").notNull().default("active"), // active, suspended, expired
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Licensing Tracker
export const licenses = pgTable("licenses", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  vendor: text("vendor").notNull(),
  product: text("product").notNull(),
  version: text("version"),
  license_id: text("license_id").notNull(),
  seats: integer("seats"),
  assigned: integer("assigned").default(0),
  expiry: timestamp("expiry"),
  site_id: varchar("site_id").references(() => sites.id),
  asset_id: varchar("asset_id").references(() => assets.id),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// Critical Spares
export const spares = pgTable("spares", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  asset_id: varchar("asset_id").notNull().references(() => assets.id),
  part_no: text("part_no").notNull(),
  description: text("description").notNull(),
  qty_on_hand: integer("qty_on_hand").notNull().default(0),
  min_qty: integer("min_qty").notNull().default(1),
  lead_time_days: integer("lead_time_days"),
  location: text("location"),
  supplier_id: varchar("supplier_id").references(() => suppliers.id),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

// External Links (Darktrace consoles, etc.)
export const external_links = pgTable("external_links", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  site_id: varchar("site_id").references(() => sites.id, { onDelete: "set null" }),
  label: text("label").notNull(),
  category: text("category").notNull(),
  url: text("url").notNull(),
  ip_cidr: text("ip_cidr"),
  notes: text("notes"),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
}, (table) => ({
  site_idx: index("ix_external_links_site").on(table.site_id),
}));

// Threat Intelligence System
export const intel_feeds = pgTable("intel_feeds", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  type: text("type").notNull(), // rss, http-json, taxii, email
  method: text("method").notNull(), // GET, POST
  url: text("url").notNull(),
  auth_json: json("auth_json"), // authentication config
  enabled: boolean("enabled").notNull().default(true),
  schedule_cron: text("schedule_cron").notNull().default("0 6 * * *"), // daily at 6am UTC
  last_run_at: timestamp("last_run_at"),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
});

export const intel_items = pgTable("intel_items", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  feed_id: varchar("feed_id").notNull().references(() => intel_feeds.id, { onDelete: "cascade" }),
  first_seen: timestamp("first_seen").notNull().default(sql`now()`),
  title: text("title").notNull(),
  summary: text("summary"),
  severity: text("severity").notNull().default("medium"), // low, medium, high, critical
  cvss: real("cvss"),
  exploited: boolean("exploited").notNull().default(false),
  cves: json("cves").notNull().default("[]"), // array of CVE IDs
  vendors: json("vendors").notNull().default("[]"), // array of vendor names
  products: json("products").notNull().default("[]"), // array of product names
  ics_tags: json("ics_tags").notNull().default("[]"), // ICS/OT specific tags
  attack_techniques: json("attack_techniques").notNull().default("[]"), // MITRE ATT&CK techniques
  iocs: json("iocs").notNull().default("[]"), // indicators of compromise
  source_url: text("source_url"),
  raw: json("raw"), // original source data
  status: text("status").notNull().default("new"), // new, triaged, closed
  created_at: timestamp("created_at").notNull().default(sql`now()`),
  updated_at: timestamp("updated_at").notNull().default(sql`now()`)
}, (table) => ({
  idx_cves: index("idx_intel_items_cves").on(table.cves),
  idx_vendors: index("idx_intel_items_vendors").on(table.vendors),
  idx_status: index("idx_intel_items_status").on(table.status),
  idx_first_seen: index("idx_intel_items_first_seen").on(table.first_seen),
  idx_severity: index("idx_intel_items_severity").on(table.severity)
}));

export const intel_asset_matches = pgTable("intel_asset_matches", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  item_id: varchar("item_id").notNull().references(() => intel_items.id, { onDelete: "cascade" }),
  asset_id: varchar("asset_id").notNull().references(() => assets.id, { onDelete: "cascade" }),
  fields: json("fields").notNull().default("{}"), // matched fields (vendor, model, cve, etc)
  matched_at: timestamp("matched_at").notNull().default(sql`now()`)
}, (table) => ({
  idx_item: index("idx_intel_matches_item").on(table.item_id),
  idx_asset: index("idx_intel_matches_asset").on(table.asset_id),
  unique_match: unique("unique_intel_asset_match").on(table.item_id, table.asset_id)
}));

export const intel_actions = pgTable("intel_actions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  item_id: varchar("item_id").notNull().references(() => intel_items.id, { onDelete: "cascade" }),
  action_type: text("action_type").notNull(), // create_vuln, open_incident, open_risk, start_patch
  ref_id: varchar("ref_id"), // UUID reference to created vulnerability/incident/risk/patch campaign
  status: text("status").notNull().default("queued"), // queued, done, error
  notes: text("notes"),
  created_at: timestamp("created_at").notNull().default(sql`now()`)
}, (table) => ({
  idx_item: index("idx_intel_actions_item").on(table.item_id),
  idx_status: index("idx_intel_actions_status").on(table.status),
  idx_type: index("idx_intel_actions_type").on(table.action_type)
}));

// Note: Add drawing_id column to existing zones and conduits tables via migration
// This will be handled in the database schema update

// Database indexes for performance (will be added manually if needed)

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

// New table types
export type ReportRun = typeof report_runs.$inferSelect;
export type InsertReportRun = typeof report_runs.$inferInsert;
export type DarktraceBreach = typeof darktrace_breaches.$inferSelect;
export type InsertDarktraceBreach = typeof darktrace_breaches.$inferInsert;
export type DarktraceConfig = typeof darktrace_config.$inferSelect;
export type InsertDarktraceConfig = typeof darktrace_config.$inferInsert;
export type Sensor = typeof sensors.$inferSelect;
export type InsertSensor = typeof sensors.$inferInsert;
export type SensorStatus = typeof sensor_status.$inferSelect;
export type InsertSensorStatus = typeof sensor_status.$inferInsert;
export type Backup = typeof backups.$inferSelect;
export type InsertBackup = typeof backups.$inferInsert;
export type PMSTask = typeof pms_tasks.$inferSelect;
export type InsertPMSTask = typeof pms_tasks.$inferInsert;
export type PMSRun = typeof pms_runs.$inferSelect;
export type InsertPMSRun = typeof pms_runs.$inferInsert;
export type DeviceConfig = typeof device_configs.$inferSelect;
export type InsertDeviceConfig = typeof device_configs.$inferInsert;
export type FirmwareHash = typeof firmware_hashes.$inferSelect;
export type InsertFirmwareHash = typeof firmware_hashes.$inferInsert;
export type Certificate = typeof certificates.$inferSelect;
export type InsertCertificate = typeof certificates.$inferInsert;
export type RemoteSession = typeof remote_sessions.$inferSelect;
export type InsertRemoteSession = typeof remote_sessions.$inferInsert;
export type AccessReviewCycle = typeof access_review_cycles.$inferSelect;
export type InsertAccessReviewCycle = typeof access_review_cycles.$inferInsert;
export type AccessReviewItem = typeof access_review_items.$inferSelect;
export type InsertAccessReviewItem = typeof access_review_items.$inferInsert;
export type SSOProvider = typeof sso_providers.$inferSelect;
export type InsertSSOProvider = typeof sso_providers.$inferInsert;
export type AlertRule = typeof alert_rules.$inferSelect;
export type InsertAlertRule = typeof alert_rules.$inferInsert;
export type MetricSample = typeof metric_samples.$inferSelect;
export type InsertMetricSample = typeof metric_samples.$inferInsert;
export type RestoreDrill = typeof restore_drills.$inferSelect;
export type InsertRestoreDrill = typeof restore_drills.$inferInsert;
export type ExternalConnection = typeof external_connections.$inferSelect;
export type InsertExternalConnection = typeof external_connections.$inferInsert;
export type License = typeof licenses.$inferSelect;
export type InsertLicense = typeof licenses.$inferInsert;
export type Spare = typeof spares.$inferSelect;
export type InsertSpare = typeof spares.$inferInsert;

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

// New table insert schemas
export const insertReportRunSchema = createInsertSchema(report_runs).omit({ 
  id: true, 
  started_at: true 
});
export const insertDarktraceBreachSchema = createInsertSchema(darktrace_breaches).omit({ 
  id: true, 
  created_at: true,
  occurred_at: true 
});
export const insertDarktraceConfigSchema = createInsertSchema(darktrace_config).omit({ 
  id: true, 
  created_at: true,
  updated_at: true 
});
export const insertSensorSchema = createInsertSchema(sensors).omit({ 
  id: true, 
  created_at: true 
});
export const insertSensorStatusSchema = createInsertSchema(sensor_status).omit({ 
  id: true, 
  updated_at: true 
});
export const insertBackupSchema = createInsertSchema(backups).omit({ 
  id: true, 
  started_at: true,
  created_at: true 
});
export const insertPMSTaskSchema = createInsertSchema(pms_tasks).omit({ 
  id: true, 
  created_at: true 
});
export const insertPMSRunSchema = createInsertSchema(pms_runs).omit({ 
  id: true, 
  started_at: true 
});
export const insertDeviceConfigSchema = createInsertSchema(device_configs).omit({ 
  id: true, 
  collected_at: true 
});
export const insertFirmwareHashSchema = createInsertSchema(firmware_hashes).omit({ 
  id: true, 
  verified_at: true 
});
export const insertCertificateSchema = createInsertSchema(certificates).omit({ 
  id: true, 
  created_at: true 
});
export const insertRemoteSessionSchema = createInsertSchema(remote_sessions).omit({ 
  id: true, 
  created_at: true 
});
export const insertAccessReviewCycleSchema = createInsertSchema(access_review_cycles).omit({ 
  id: true, 
  started_at: true 
});
export const insertAccessReviewItemSchema = createInsertSchema(access_review_items).omit({ 
  id: true, 
  created_at: true 
});
export const insertSSOProviderSchema = createInsertSchema(sso_providers).omit({ 
  id: true, 
  created_at: true 
});
export const insertAlertRuleSchema = createInsertSchema(alert_rules).omit({ 
  id: true, 
  created_at: true 
});
export const insertMetricSampleSchema = createInsertSchema(metric_samples).omit({ 
  id: true, 
  timestamp: true 
});
export const insertRestoreDrillSchema = createInsertSchema(restore_drills).omit({ 
  id: true, 
  created_at: true,
  started_at: true 
});
export const insertExternalConnectionSchema = createInsertSchema(external_connections).omit({ 
  id: true, 
  created_at: true 
});
export const insertLicenseSchema = createInsertSchema(licenses).omit({ 
  id: true, 
  created_at: true 
});
export const insertSpareSchema = createInsertSchema(spares).omit({ 
  id: true, 
  created_at: true 
});

// New schemas for vendor portfolio
export const insertOrganizationSchema = createInsertSchema(organizations).omit({ 
  id: true, 
  created_at: true 
});
export const insertContactSchema = createInsertSchema(contacts).omit({ 
  id: true, 
  created_at: true 
});
export const insertContactAssignmentSchema = createInsertSchema(contact_assignments).omit({ 
  id: true, 
  created_at: true 
});
export const insertRemoteSessionContactSchema = createInsertSchema(remote_session_contacts).omit({ 
  id: true, 
  created_at: true 
});

// Intel insert schemas
export const insertIntelFeedSchema = createInsertSchema(intel_feeds).omit({ 
  id: true, 
  created_at: true 
});
export const insertIntelItemSchema = createInsertSchema(intel_items).omit({ 
  id: true, 
  first_seen: true,
  created_at: true,
  updated_at: true 
});
export const insertIntelAssetMatchSchema = createInsertSchema(intel_asset_matches).omit({ 
  id: true, 
  matched_at: true 
});
export const insertIntelActionSchema = createInsertSchema(intel_actions).omit({ 
  id: true, 
  created_at: true 
});

// Types for vendor portfolio
export type Organization = typeof organizations.$inferSelect;
export type InsertOrganization = z.infer<typeof insertOrganizationSchema>;
export type Contact = typeof contacts.$inferSelect;
export type InsertContact = z.infer<typeof insertContactSchema>;
export type ContactAssignment = typeof contact_assignments.$inferSelect;
export type InsertContactAssignment = z.infer<typeof insertContactAssignmentSchema>;
export type ExternalLink = typeof external_links.$inferSelect;
export type InsertExternalLink = typeof external_links.$inferInsert;
export type RemoteSessionContact = typeof remote_session_contacts.$inferSelect;
export type InsertRemoteSessionContact = z.infer<typeof insertRemoteSessionContactSchema>;

// Intel types
export type IntelFeed = typeof intel_feeds.$inferSelect;
export type InsertIntelFeed = typeof intel_feeds.$inferInsert;
export type IntelItem = typeof intel_items.$inferSelect;
export type InsertIntelItem = typeof intel_items.$inferInsert;
export type IntelAssetMatch = typeof intel_asset_matches.$inferSelect;
export type InsertIntelAssetMatch = typeof intel_asset_matches.$inferInsert;
export type IntelAction = typeof intel_actions.$inferSelect;
export type InsertIntelAction = typeof intel_actions.$inferInsert;