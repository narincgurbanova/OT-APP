export type Role = "Viewer" | "Analyst" | "Engineer" | "Admin";

function normalizeRole(role?: string): Role {
  const r = (role || "Viewer").toLowerCase();
  if (r === "admin") return "Admin";
  if (r === "engineer") return "Engineer";
  if (r === "analyst") return "Analyst";
  return "Viewer";
}

export function canView(path: string, rawRole?: string): boolean {
  const role = normalizeRole(rawRole);
  
  // Admin sees everything
  if (role === "Admin") return true;

  // Use prefix checks, not exact string equality
  const adminOnlyPrefixes = ["/integrations", "/reports/schedules", "/admin"];
  const engineerOnlyPrefixes = ["/backups", "/integrity", "/certificates", "/remote-sessions", "/patches"];

  const startsWithAny = (p: string, arr: string[]) => arr.some(a => p.startsWith(a));

  if (role === "Engineer") {
    return !startsWithAny(path, adminOnlyPrefixes);
  }
  if (role === "Analyst") {
    return !startsWithAny(path, adminOnlyPrefixes) && !startsWithAny(path, engineerOnlyPrefixes);
  }

  // Viewer allowlist (prefixes)
  const viewerPrefixes = [
    "/", "/frameworks", "/evidence", "/exceptions",
    "/risks", "/assets", "/vulnerabilities", "/segmentation",
    "/events", "/incidents", "/suppliers", "/reports", "/training", "/scorecard",
    "/external-connections", "/licensing", "/spares", "/topology", "/ndr", 
    "/access-review", "/advisories", "/lifecycle", "/safety", "/dataflows"
  ];
  return startsWithAny(path, viewerPrefixes);
}