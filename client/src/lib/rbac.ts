export type Role = "Viewer" | "Analyst" | "Engineer" | "Admin";

export function canView(path: string, role: Role): boolean {
  const adminOnly = [
    "/integrations", 
    "/integrations/darktrace", 
    "/reports/schedules", 
    "/admin/users", 
    "/admin/settings"
  ];
  
  const engineerOnly = [
    "/backups",
    "/integrity",
    "/certificates",
    "/remote-sessions",
    "/patches",
    "/pms",
    "/audit/seals"
  ];

  if (role === "Admin") return true;
  
  if (role === "Engineer") return !adminOnly.includes(path);
  
  if (role === "Analyst") return !adminOnly.includes(path) && !engineerOnly.includes(path);
  
  // Viewer
  const viewerAllowed = [
    "/dashboard",
    "/frameworks",
    "/evidence",
    "/exceptions",
    "/risks",
    "/assets",
    "/vulnerabilities",
    "/network",
    "/events",
    "/incidents",
    "/suppliers",
    "/reports",
    "/training",
    "/scorecard",
    "/health",
    "/drift",
    "/topology",
    "/ndr/darktrace",
    "/access-review",
    "/advisories",
    "/lifecycle",
    "/safety",
    "/dataflows"
  ];
  
  return viewerAllowed.includes(path);
}