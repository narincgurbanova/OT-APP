export const NAV = [
  { label: "Overview", path: "/dashboard", icon: "LayoutDashboard" },

  { heading: "Governance" },
  { label: "Frameworks & Controls", path: "/frameworks", icon: "LibraryBig" },
  { label: "Evidence Vault", path: "/evidence", icon: "FileText" },
  { label: "Exceptions (MoC)", path: "/exceptions", icon: "AlertTriangle" },

  { heading: "Risk & Assets" },
  { label: "Risk Register", path: "/risks", icon: "Shield" },
  { label: "Asset Inventory", path: "/assets", icon: "Server" },
  { label: "Vulnerabilities", path: "/vulnerabilities", icon: "Bug" },
  { label: "Network Segmentation", path: "/network", icon: "GitBranch" },

  { heading: "Detection & Response" },
  { label: "Events & Policies", path: "/events", icon: "Bell" },
  { label: "NDR (Darktrace)", path: "/ndr/darktrace", icon: "Radar" },
  { label: "Incidents", path: "/incidents", icon: "Flame" },
  { label: "Patch Campaigns", path: "/patches", icon: "Wrench" },

  { heading: "Operations" },
  { label: "Site & Sensor Health", path: "/health", icon: "Activity" },
  { label: "Jobs & Backups", path: "/backups", icon: "Database" },
  { label: "Report Scheduler", path: "/reports/schedules", icon: "CalendarClock" },
  { label: "PMS (Maintenance)", path: "/pms", icon: "ClipboardCheck" },
  { label: "Critical Spares", path: "/spares", icon: "Package" },

  { heading: "Assurance" },
  { label: "Config & Firmware Integrity", path: "/integrity", icon: "FileDiff" },
  { label: "Certificates & Keys", path: "/certificates", icon: "KeyRound" },
  { label: "Audit Seals", path: "/audit/seals", icon: "Fingerprint" },

  { heading: "Access" },
  { label: "Remote Access Sessions", path: "/remote-sessions", icon: "LogIn" },
  { label: "Access Review", path: "/access-review", icon: "UserCog" },

  { heading: "Visibility" },
  { label: "Baseline & Drift", path: "/drift", icon: "Rss" },
  { label: "Topology Map", path: "/topology", icon: "Network" },
  { label: "External Connections", path: "/external-connections", icon: "Cable" },

  { heading: "Compliance" },
  { label: "Suppliers", path: "/suppliers", icon: "Factory" },
  { label: "Contacts", path: "/contacts", icon: "Users" },
  { label: "Reports", path: "/reports", icon: "BarChart3" },
  { label: "Training", path: "/training", icon: "GraduationCap" },
  { label: "Licensing", path: "/licensing", icon: "FileKey" },

  { heading: "Admin" },
  { label: "Integrations", path: "/integrations", icon: "PlugZap" },
  { label: "Darktrace Connector", path: "/integrations/darktrace", icon: "Radar" },
  { label: "Users & Roles", path: "/admin/users", icon: "Users" },
  { label: "Settings", path: "/admin/settings", icon: "Settings" },

  // Optional add-ons (enable now with stubs)
  { heading: "Add-ons" },
  { label: "Threat Advisories", path: "/threat-advisories", icon: "Shield" },
  { label: "EOL / Lifecycle", path: "/lifecycle", icon: "TimerReset" },
  { label: "Safety & SMS", path: "/safety", icon: "LifeBuoy" },
  { label: "OT Scorecard", path: "/scorecard", icon: "Trophy" },
  { label: "Data Flow Approvals", path: "/dataflows", icon: "Route" },
];