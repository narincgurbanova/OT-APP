import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Link } from "wouter";
import { 
  AlertTriangle, 
  RefreshCw,
  Clock,
  Database,
  Shield,
  Activity,
  Radar
} from "lucide-react";

interface OverviewData {
  totalAssets: string;
  criticalAssets: string;
  openRisks: string;
  highRisks: string;
  openIncidents: string;
  events24h: string;
  totalZones?: string;
  totalVulnerabilities?: string;
  totalFrameworks?: string;
  totalControls?: string;
  totalEvidenceFiles?: string;
  totalSuppliers?: string;
}

export default function Dashboard() {
  const [selectedSite, setSelectedSite] = useState<string>("d8e3300e-86b8-4d9a-955f-24ad4eb6304e");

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
      
      const response = await fetch(`/api/overview?${params}`);
      if (!response.ok) throw new Error("Failed to fetch overview");
      return response.json();
    },
  });

  const formatLastUpdated = (dateString: string) => {
    const date = new Date(dateString);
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
          Last updated: {formatLastUpdated(new Date().toISOString())}
        </div>
      )}

      {/* Main KPI Grid */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Asset Management */}
          <Link href="/assets">
            <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center text-sm font-medium">
                  <Database className="w-4 h-4 mr-2" />
                  Total Assets
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-blue-600">
                  {overview.totalAssets}
                </div>
                <div className="text-sm text-muted-foreground">
                  Managed assets
                </div>
              </CardContent>
            </Card>
          </Link>

          <Link href="/assets">
            <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center text-sm font-medium">
                  <Shield className="w-4 h-4 mr-2" />
                  Critical Assets
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-red-600">
                  {overview.criticalAssets}
                </div>
                <div className="text-sm text-muted-foreground">
                  High-value assets
                </div>
              </CardContent>
            </Card>
          </Link>

          {/* Risk Management */}
          <Link href="/risks">
            <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center text-sm font-medium">
                  <AlertTriangle className="w-4 h-4 mr-2" />
                  Open Risks
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-yellow-600">
                  {overview.openRisks}
                </div>
                <div className="text-sm text-muted-foreground">
                  Active risk items
                </div>
              </CardContent>
            </Card>
          </Link>

          {/* High Priority Risks */}
          <Link href="/risks">
            <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center text-sm font-medium">
                  <AlertTriangle className="w-4 h-4 mr-2 text-red-500" />
                  High Risks
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-red-600">
                  {overview.highRisks}
                </div>
                <div className="text-sm text-muted-foreground">
                  Critical priority
                </div>
              </CardContent>
            </Card>
          </Link>

          {/* Incident Response */}
          <Link href="/incidents">
            <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center text-sm font-medium">
                  <Radar className="w-4 h-4 mr-2" />
                  Open Incidents
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">
                  {overview.openIncidents}
                </div>
                <div className="text-sm text-muted-foreground">
                  Active incidents
                </div>
              </CardContent>
            </Card>
          </Link>

          {/* Events */}
          <Link href="/events">
            <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center text-sm font-medium">
                  <Activity className="w-4 h-4 mr-2" />
                  Events (24h)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-blue-600">
                  {overview.events24h}
                </div>
                <div className="text-sm text-muted-foreground">
                  Recent activity
                </div>
              </CardContent>
            </Card>
          </Link>

          {/* Network Zones */}
          <Link href="/zones">
            <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center text-sm font-medium">
                  <Shield className="w-4 h-4 mr-2" />
                  Network Zones
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-purple-600">
                  {overview.totalZones || "0"}
                </div>
                <div className="text-sm text-muted-foreground">
                  Segmented zones
                </div>
              </CardContent>
            </Card>
          </Link>

          {/* Vulnerabilities */}
          <Link href="/vulnerabilities">
            <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center text-sm font-medium">
                  <AlertTriangle className="w-4 h-4 mr-2 text-orange-500" />
                  Vulnerabilities
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-orange-600">
                  {overview.totalVulnerabilities || "0"}
                </div>
                <div className="text-sm text-muted-foreground">
                  Security issues
                </div>
              </CardContent>
            </Card>
          </Link>

          {/* Compliance Frameworks */}
          <Link href="/frameworks">
            <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center text-sm font-medium">
                  <Database className="w-4 h-4 mr-2" />
                  Frameworks
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-indigo-600">
                  {overview.totalFrameworks || "0"}
                </div>
                <div className="text-sm text-muted-foreground">
                  Compliance standards
                </div>
              </CardContent>
            </Card>
          </Link>

          {/* Security Controls */}
          <Link href="/controls">
            <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center text-sm font-medium">
                  <Shield className="w-4 h-4 mr-2" />
                  Security Controls
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-600">
                  {overview.totalControls || "0"}
                </div>
                <div className="text-sm text-muted-foreground">
                  Active controls
                </div>
              </CardContent>
            </Card>
          </Link>

          {/* Evidence Files */}
          <Link href="/evidence">
            <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center text-sm font-medium">
                  <Database className="w-4 h-4 mr-2" />
                  Evidence Files
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-cyan-600">
                  {overview.totalEvidenceFiles || "0"}
                </div>
                <div className="text-sm text-muted-foreground">
                  Audit evidence
                </div>
              </CardContent>
            </Card>
          </Link>

          {/* Suppliers */}
          <Link href="/suppliers">
            <Card className="cursor-pointer hover:bg-muted/50 transition-colors">
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center text-sm font-medium">
                  <Database className="w-4 h-4 mr-2" />
                  Suppliers
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-teal-600">
                  {overview.totalSuppliers || "0"}
                </div>
                <div className="text-sm text-muted-foreground">
                  Vendor partners
                </div>
              </CardContent>
            </Card>
          </Link>
        </div>
      ) : (
        <div className="text-center py-12">
          <h3 className="text-lg font-medium text-muted-foreground">Failed to load overview data</h3>
          <Button 
            variant="outline" 
            onClick={() => refetch()} 
            className="mt-4"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Try Again
          </Button>
        </div>
      )}
    </div>
  );
}