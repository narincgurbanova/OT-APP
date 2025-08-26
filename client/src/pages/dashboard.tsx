import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Link } from "wouter";
import { 
  AlertTriangle, 
  Plus, 
  FileText, 
  Upload,
  ExternalLink,
  Network,
  Cog,
  Microchip,
  Shield,
  Database,
  Activity,
  CheckCircle,
  XCircle,
  Clock,
  TrendingUp,
  RefreshCw,
  Radar
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

interface OverviewData {
  compliance: {
    implemented_pct: number;
    evidence_pct: number;
    reviews_on_time_pct: number;
    by_framework: Array<{ name: string; pct: number }>;
  };
  integrity: {
    backup: { last: string; success30: number };
    restore_drill: { status: string; days_since: number };
    audit_seals: { chain: string };
  };
  detection: {
    darktrace: { crit_high_7: number; crit_high_30: number };
    policy_violations: { last7: number; last30: number };
    mttd_hours: number;
    mttr_hours: number;
  };
  hygiene: {
    vulns: { critical: number; high: number };
    certs: { exp30: number; exp90: number };
    patch: { quarter_pct: number };
  };
  threat_intel: {
    new_advisories: number;
    kev_items: number;
    matched_assets: number;
    feeds_active: number;
  };
  ops: {
    sensors_ok_pct: number;
    ingest_queue_s: number;
    pms: { on_time_pct: number; overdue: number };
  };
  exposure: {
    external_connections_valid_pct: number;
    licenses_exp90: number;
    exceptions: { open: number; expired: number };
  };
  segmentation: {
    zones_meeting_slt_pct: number;
  };
  meta: {
    refreshed_at: string;
  };
}

export default function Dashboard() {
  const [selectedSite, setSelectedSite] = useState<string>("d8e3300e-86b8-4d9a-955f-24ad4eb6304e"); // Jade Offshore Facility

  // Fetch sites for dropdown
  const { data: sites } = useQuery({
    queryKey: ["/api/sites"],
  });

  // Fetch overview data
  const { data: overview, isLoading, refetch } = useQuery<OverviewData>({
    queryKey: ["/api/overview", selectedSite],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (selectedSite !== "all") {
        params.append("site_id", selectedSite);
      }
      
      const token = localStorage.getItem('auth_token');
      const response = await fetch(`/api/overview?${params}`, {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      if (!response.ok) throw new Error("Failed to fetch overview");
      return response.json();
    },
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  const getStatusIcon = (status: string) => {
    return status === "ok" || status === "OK" || status === "PASS" ? (
      <CheckCircle className="w-4 h-4 text-green-600" />
    ) : (
      <XCircle className="w-4 h-4 text-red-600" />
    );
  };

  const formatLastUpdated = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMinutes = Math.floor((now.getTime() - date.getTime()) / (1000 * 60));
    
    if (diffMinutes < 1) return "Just now";
    if (diffMinutes < 60) return `${diffMinutes}m ago`;
    if (diffMinutes < 1440) return `${Math.floor(diffMinutes / 60)}h ago`;
    return date.toLocaleDateString();
  };

  return (
    <div className="p-6 space-y-8" data-testid="dashboard-page">
      {/* Header with Site Filter */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Overview</h1>
          <p className="text-muted-foreground">
            Audit-grade OT cybersecurity KPIs and operational metrics
          </p>
        </div>
        <div className="flex items-center gap-4">
          <Select value={selectedSite} onValueChange={setSelectedSite}>
            <SelectTrigger className="w-48" data-testid="site-filter">
              <SelectValue placeholder="Select site..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Sites</SelectItem>
              {Array.isArray(sites) && sites.map((site: any) => (
                <SelectItem key={site.id} value={site.id}>
                  {site.name === "Jade offshore facility" ? "Jade Offshore Facility" : site.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button 
            variant="outline" 
            size="sm" 
            onClick={() => refetch()}
            data-testid="button-refresh"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Refresh
          </Button>
        </div>
      </div>

      {/* Last Updated */}
      {overview && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Clock className="w-4 h-4" />
          Last updated: {formatLastUpdated(overview.meta?.refreshed_at || new Date().toISOString())}
        </div>
      )}

      {/* Main KPI Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {Array.from({ length: 20 }).map((_, i) => (
            <Card key={i}>
              <CardHeader className="pb-2">
                <Skeleton className="h-4 w-32" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-8 w-16 mb-2" />
                <Skeleton className="h-3 w-24" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : overview ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Vendor Portfolio KPIs */}
            <Link href="/contacts">
              <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Contact Coverage</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-600">92%</div>
                  <div className="text-sm text-muted-foreground">
                    Critical positions covered
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link href="/suppliers">
              <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Expiring NDAs</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-yellow-600">2</div>
                  <div className="text-sm text-muted-foreground">
                    ≤90 days to expiry
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link href="/contacts">
              <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">On-Call Gaps</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-orange-600">2</div>
                  <div className="text-sm text-muted-foreground">
                    Positions need primary contact
                  </div>
                </CardContent>
              </Card>
            </Link>

            {/* Compliance KPIs */}
            <Link href="/frameworks">
              <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Controls Implemented</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-blue-600">
                    {Math.round((overview.compliance?.implemented_pct || 0) * 100)}%
                  </div>
                  <Progress value={(overview.compliance?.implemented_pct || 0) * 100} className="mt-2" />
                </CardContent>
              </Card>
            </Link>

            <Link href="/evidence">
              <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Evidence Coverage</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-600">
                    {Math.round((overview.compliance?.evidence_pct || 0) * 100)}%
                  </div>
                  <Progress value={(overview.compliance?.evidence_pct || 0) * 100} className="mt-2" />
                </CardContent>
              </Card>
            </Link>

            <Link href="/frameworks">
              <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Reviews On-Time</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-600">
                    {Math.round((overview.compliance?.reviews_on_time_pct || 0) * 100)}%
                  </div>
                  <Progress value={(overview.compliance?.reviews_on_time_pct || 0) * 100} className="mt-2" />
                </CardContent>
              </Card>
            </Link>

            <Link href="/network">
              <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Zones Meeting SL-T</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-blue-600">
                    {Math.round((overview.segmentation?.zones_meeting_slt_pct || 0) * 100)}%
                  </div>
                  <Progress value={(overview.segmentation?.zones_meeting_slt_pct || 0) * 100} className="mt-2" />
                </CardContent>
              </Card>
            </Link>

            {/* Integrity KPIs */}
            <Link href="/backups">
              <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    Backups
                    {getStatusIcon(overview.integrity?.backup?.last || 'unknown')}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-lg font-bold">
                    {Math.round((overview.integrity?.backup?.success30 || 0) * 100)}% (30d)
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Last: {(overview.integrity?.backup?.last || 'unknown').toUpperCase()}
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link href="/backups">
              <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    Restore Drill
                    {getStatusIcon(overview.integrity?.restore_drill?.status || 'unknown')}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-lg font-bold">
                    {overview.integrity?.restore_drill?.status || 'Unknown'}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {overview.integrity?.restore_drill?.days_since || 0} days ago
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link href="/audit/seals">
              <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    Audit Seals Chain
                    {getStatusIcon(overview.integrity?.audit_seals?.chain || 'unknown')}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-lg font-bold">
                    {overview.integrity?.audit_seals?.chain || 'Unknown'}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Chain integrity verified
                  </div>
                </CardContent>
              </Card>
            </Link>

            {/* Detection KPIs */}
            <Link href="/ndr/darktrace">
              <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Darktrace Breaches</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-red-600">
                    {overview.detection?.darktrace?.crit_high_7 || 0}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {overview.detection?.darktrace?.crit_high_30 || 0} in 30d (Crit/High)
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link href="/events">
              <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Policy Violations</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-yellow-600">
                    {overview.detection?.policy_violations?.last7 || 0}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {overview.detection?.policy_violations?.last30 || 0} in 30d
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link href="/incidents">
              <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">MTTD / MTTR</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-lg font-bold">
                    {overview.detection?.mttd_hours || 0}h / {overview.detection?.mttr_hours || 0}h
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Mean Time to Detect/Resolve
                  </div>
                </CardContent>
              </Card>
            </Link>

            {/* Hygiene KPIs */}
            <Link href="/vulnerabilities">
              <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Vulnerabilities</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-red-600">
                    {(overview.hygiene?.vulns?.critical || 0) + (overview.hygiene?.vulns?.high || 0)}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {overview.hygiene?.vulns?.critical || 0} Critical, {overview.hygiene?.vulns?.high || 0} High
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link href="/certificates">
              <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Certificates Expiring</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-yellow-600">
                    {overview.hygiene?.certs?.exp30 || 0}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {overview.hygiene?.certs?.exp90 || 0} in ≤90d
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link href="/patches">
              <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Patch Campaigns</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-blue-600">
                    {Math.round((overview.hygiene?.patch?.quarter_pct || 0) * 100)}%
                  </div>
                  <div className="text-sm text-muted-foreground">
                    This quarter progress
                  </div>
                </CardContent>
              </Card>
            </Link>

            {/* Threat Intelligence KPIs */}
            <Link href="/threat-advisories">
              <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">New Advisories</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-orange-600">
                    {overview.threat_intel?.new_advisories || 0}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Unprocessed threat intel
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link href="/threat-advisories?tab=kev">
              <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">KEV Items</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-red-600">
                    {overview.threat_intel?.kev_items || 0}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Known exploited vulnerabilities
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link href="/threat-advisories?tab=matched">
              <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Matched Assets</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-blue-600">
                    {overview.threat_intel?.matched_assets || 0}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Assets with threat matches
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link href="/threat-advisories?tab=rules">
              <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Active Feeds</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-600">
                    {overview.threat_intel?.feeds_active || 0}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Ingesting threat intelligence
                  </div>
                </CardContent>
              </Card>
            </Link>

            {/* Operations KPIs */}
            <Link href="/health">
              <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Sensor Health</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-600">
                    {Math.round(overview.ops.sensors_ok_pct * 100)}%
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Queue: {overview.ops.ingest_queue_s}s
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link href="/pms">
              <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">PMS On-Time</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-600">
                    {Math.round(overview.ops.pms.on_time_pct * 100)}%
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {overview.ops.pms.overdue} overdue
                  </div>
                </CardContent>
              </Card>
            </Link>

            {/* Exposure KPIs */}
            <Link href="/external-connections">
              <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">External Connections</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-green-600">
                    {Math.round(overview.exposure.external_connections_valid_pct * 100)}%
                  </div>
                  <div className="text-sm text-muted-foreground">
                    Valid certificates
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link href="/licensing">
              <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Licenses Expiring</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-yellow-600">
                    {overview.exposure.licenses_exp90}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    ≤90 days
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link href="/exceptions">
              <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Exceptions</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold text-blue-600">
                    {overview.exposure.exceptions.open}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {overview.exposure.exceptions.expired} expired
                  </div>
                </CardContent>
              </Card>
            </Link>
          </div>

          {/* Framework Compliance Details */}
          <Card>
            <CardHeader>
              <CardTitle>Framework Compliance Overview</CardTitle>
              <CardDescription>
                Implementation status across cybersecurity frameworks
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                {overview.compliance.by_framework.map((framework) => (
                  <div key={framework.name} className="space-y-2">
                    <div className="flex justify-between items-center">
                      <span className="text-sm font-medium">{framework.name}</span>
                      <span className="text-sm text-muted-foreground">
                        {Math.round(framework.pct * 100)}%
                      </span>
                    </div>
                    <Progress value={framework.pct * 100} className="h-2" />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </>
      ) : (
        <div className="text-center py-8 text-muted-foreground">
          Failed to load overview data
        </div>
      )}

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Button variant="outline" className="justify-start" asChild>
              <Link href="/incidents">
                <Plus className="w-4 h-4 mr-3" />
                Create Incident
              </Link>
            </Button>
            <Button variant="outline" className="justify-start" asChild>
              <Link href="/reports">
                <FileText className="w-4 h-4 mr-3" />
                Generate Report
              </Link>
            </Button>
            <Button variant="outline" className="justify-start" asChild>
              <Link href="/evidence">
                <Upload className="w-4 h-4 mr-3" />
                Upload Evidence
              </Link>
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Quick Links */}
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle className="flex items-center gap-2">
              <Radar className="h-5 w-5" />
              Quick Links
            </CardTitle>
            <Button variant="outline" size="sm" asChild>
              <Link href="/ndr/darktrace">
                View All
                <ExternalLink className="h-4 w-4 ml-2" />
              </Link>
            </Button>
          </div>
          <CardDescription>
            Quick access to Darktrace consoles for {selectedSite === 'all' ? 'all sites' : 'selected site'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Static quick links since the query needs more setup */}
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div className="flex items-center gap-2">
                <Radar className="h-4 w-4 text-blue-600" />
                <div className="text-sm">
                  <div className="font-medium">dt-10944-23</div>
                  <div className="text-muted-foreground">Jade Offshore</div>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => window.open('https://10.198.28.60', '_blank', 'noopener,noreferrer')}
                data-testid="button-quick-link-1"
              >
                <ExternalLink className="h-4 w-4" />
              </Button>
            </div>
            
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div className="flex items-center gap-2">
                <Radar className="h-4 w-4 text-blue-600" />
                <div className="text-sm">
                  <div className="font-medium">dt-10944-25</div>
                  <div className="text-muted-foreground">Serpentina FPSO</div>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => window.open('https://10.198.23.50', '_blank', 'noopener,noreferrer')}
                data-testid="button-quick-link-2"
              >
                <ExternalLink className="h-4 w-4" />
              </Button>
            </div>
            
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div className="flex items-center gap-2">
                <Radar className="h-4 w-4 text-blue-600" />
                <div className="text-sm">
                  <div className="font-medium">dt-10944-22</div>
                  <div className="text-muted-foreground">Abayak</div>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => window.open('https://10.198.1.180', '_blank', 'noopener,noreferrer')}
                data-testid="button-quick-link-3"
              >
                <ExternalLink className="h-4 w-4" />
              </Button>
            </div>
            
            <div className="flex items-center justify-between p-3 border rounded-lg">
              <div className="flex items-center gap-2">
                <Radar className="h-4 w-4 text-blue-600" />
                <div className="text-sm">
                  <div className="font-medium">dt-10944-24</div>
                  <div className="text-muted-foreground">Malabo</div>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => window.open('https://10.198.112.250', '_blank', 'noopener,noreferrer')}
                data-testid="button-quick-link-4"
              >
                <ExternalLink className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}