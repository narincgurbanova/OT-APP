import { useQuery } from "@tanstack/react-query";
import { authService } from "@/lib/auth";
import KPICards from "@/components/kpi-cards";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { 
  AlertTriangle, 
  Plus, 
  FileText, 
  Upload,
  ExternalLink,
  Network,
  Cog,
  Microchip
} from "lucide-react";

export default function Dashboard() {
  // Recent Events
  const { data: events, isLoading: eventsLoading } = useQuery({
    queryKey: ["/api/events"],
    queryFn: async () => {
      const response = await authService.fetchWithAuth("/api/events?limit=10");
      if (!response.ok) throw new Error("Failed to fetch events");
      return response.json();
    },
  });

  // Frameworks for compliance
  const { data: frameworks } = useQuery({
    queryKey: ["/api/frameworks"],
    queryFn: async () => {
      const response = await authService.fetchWithAuth("/api/frameworks");
      if (!response.ok) throw new Error("Failed to fetch frameworks");
      return response.json();
    },
  });

  // Sites
  const { data: sites } = useQuery({
    queryKey: ["/api/sites"],
    queryFn: async () => {
      const response = await authService.fetchWithAuth("/api/sites");
      if (!response.ok) throw new Error("Failed to fetch sites");
      return response.json();
    },
  });

  // Zones and risks for each site
  const { data: zones } = useQuery({
    queryKey: ["/api/zones"],
    queryFn: async () => {
      const response = await authService.fetchWithAuth("/api/zones");
      if (!response.ok) throw new Error("Failed to fetch zones");
      return response.json();
    },
  });

  const { data: risks } = useQuery({
    queryKey: ["/api/risks"],
    queryFn: async () => {
      const response = await authService.fetchWithAuth("/api/risks");
      if (!response.ok) throw new Error("Failed to fetch risks");
      return response.json();
    },
  });

  const getSeverityBadge = (severity: string) => {
    const variants = {
      critical: "destructive",
      high: "destructive", 
      medium: "secondary",
      low: "outline"
    } as const;
    return variants[severity as keyof typeof variants] || "outline";
  };

  const getStatusBadge = (status: string) => {
    const variants = {
      new: "destructive",
      acknowledged: "secondary",
      investigating: "default",
      resolved: "outline"
    } as const;
    return variants[status as keyof typeof variants] || "outline";
  };

  // Calculate compliance percentages (mock calculation)
  const complianceData = frameworks?.map((fw: any) => ({
    name: fw.name,
    code: fw.code,
    percentage: Math.floor(Math.random() * 30) + 70 // 70-100% range
  })) || [];

  // Group zones by site
  const siteZones = sites?.reduce((acc: any, site: any) => {
    acc[site.id] = zones?.filter((zone: any) => zone.site_id === site.id) || [];
    return acc;
  }, {}) || {};

  // Risk distribution
  const riskDistribution = risks ? {
    high: risks.filter((r: any) => r.risk_score >= 15).length,
    medium: risks.filter((r: any) => r.risk_score >= 10 && r.risk_score < 15).length,
    low: risks.filter((r: any) => r.risk_score < 10).length
  } : { high: 0, medium: 0, low: 0 };

  return (
    <div className="p-6 space-y-8">
      {/* KPI Cards */}
      <KPICards />

      {/* Main Dashboard Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-8">
        {/* Left Column - Charts and Events */}
        <div className="xl:col-span-2 space-y-8">
          {/* Security Posture Chart Placeholder */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Security Posture Trends</CardTitle>
                <select className="text-sm border border-gray-300 rounded px-3 py-1">
                  <option>Last 30 days</option>
                  <option>Last 90 days</option>
                  <option>Last year</option>
                </select>
              </div>
            </CardHeader>
            <CardContent>
              <div className="h-80 bg-gray-50 rounded-lg flex items-center justify-center">
                <div className="text-center text-gray-500">
                  <FileText className="h-16 w-16 mx-auto mb-4 opacity-50" />
                  <p className="text-lg font-medium">Security Trends Chart</p>
                  <p className="text-sm">Trend visualization would be displayed here</p>
                </div>
              </div>
              <div className="flex items-center space-x-6 mt-4">
                <div className="flex items-center space-x-2">
                  <div className="w-3 h-3 bg-green-600 rounded-full"></div>
                  <span className="text-sm text-gray-600">Control Coverage</span>
                </div>
                <div className="flex items-center space-x-2">
                  <div className="w-3 h-3 bg-blue-600 rounded-full"></div>
                  <span className="text-sm text-gray-600">Risk Mitigation</span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Recent Events Table */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>Recent Security Events</CardTitle>
                <Link href="/events">
                  <Button variant="outline" size="sm">
                    View all events
                    <ExternalLink className="w-4 h-4 ml-2" />
                  </Button>
                </Link>
              </div>
            </CardHeader>
            <CardContent>
              {eventsLoading ? (
                <div className="space-y-4">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="flex items-center space-x-4">
                      <Skeleton className="w-10 h-10 rounded-lg" />
                      <div className="flex-1">
                        <Skeleton className="h-4 w-64 mb-2" />
                        <Skeleton className="h-3 w-32" />
                      </div>
                      <Skeleton className="w-16 h-6 rounded-full" />
                    </div>
                  ))}
                </div>
              ) : events && events.length > 0 ? (
                <div className="space-y-4">
                  {events.slice(0, 5).map((event: any) => (
                    <div key={event.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50">
                      <div className="flex items-center space-x-4">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                          event.severity === 'high' || event.severity === 'critical' 
                            ? 'bg-red-100' 
                            : event.severity === 'medium' 
                            ? 'bg-amber-100' 
                            : 'bg-blue-100'
                        }`}>
                          <AlertTriangle className={`w-5 h-5 ${
                            event.severity === 'high' || event.severity === 'critical' 
                              ? 'text-red-600' 
                              : event.severity === 'medium' 
                              ? 'text-amber-600' 
                              : 'text-blue-600'
                          }`} />
                        </div>
                        <div>
                          <p className="font-medium text-gray-900" data-testid={`event-summary-${event.id}`}>
                            {event.summary}
                          </p>
                          <p className="text-sm text-gray-500">
                            {new Date(event.occurred_at).toLocaleString()}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Badge variant={getSeverityBadge(event.severity)} data-testid={`event-severity-${event.id}`}>
                          {event.severity}
                        </Badge>
                        <Badge variant={getStatusBadge(event.status)} data-testid={`event-status-${event.id}`}>
                          {event.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <AlertTriangle className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No recent security events</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column - Summary Cards */}
        <div className="space-y-8">
          {/* Framework Compliance */}
          <Card>
            <CardHeader>
              <CardTitle>Framework Compliance</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {complianceData.map((framework: any) => (
                  <div key={framework.code}>
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-sm font-medium text-gray-700">{framework.name}</span>
                      <span className="text-sm text-gray-500">{framework.percentage}%</span>
                    </div>
                    <Progress value={framework.percentage} className="h-2" />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Site Status */}
          <Card>
            <CardHeader>
              <CardTitle>Site Status</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {sites?.map((site: any) => (
                  <div key={site.id} className="border border-gray-200 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="font-medium text-gray-900" data-testid={`site-name-${site.id}`}>
                        {site.name}
                      </h4>
                      <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
                        Operational
                      </Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-gray-500">Zones</p>
                        <p className="font-medium" data-testid={`site-zones-${site.id}`}>
                          {siteZones[site.id]?.length || 0}
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-500">SL Target</p>
                        <p className="font-medium">SL-2</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <Button 
                  variant="outline" 
                  className="w-full justify-start" 
                  asChild
                  data-testid="button-import-assets"
                >
                  <Link href="/assets">
                    <Upload className="w-4 h-4 mr-3" />
                    Import Assets CSV
                  </Link>
                </Button>
                
                <Button 
                  variant="outline" 
                  className="w-full justify-start" 
                  asChild
                  data-testid="button-create-incident"
                >
                  <Link href="/incidents">
                    <Plus className="w-4 h-4 mr-3" />
                    Create Incident
                  </Link>
                </Button>
                
                <Button 
                  variant="outline" 
                  className="w-full justify-start" 
                  asChild
                  data-testid="button-generate-report"
                >
                  <Link href="/reports">
                    <FileText className="w-4 h-4 mr-3" />
                    Generate Report
                  </Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Network Segmentation Overview */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Network Segmentation Overview</CardTitle>
            <Link href="/network">
              <Button variant="outline" size="sm">
                View network map
                <ExternalLink className="w-4 h-4 ml-2" />
              </Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {sites?.map((site: any) => (
              <div key={site.id}>
                <h4 className="font-medium text-gray-900 mb-4" data-testid={`network-site-${site.id}`}>
                  {site.name}
                </h4>
                <div className="space-y-3">
                  {siteZones[site.id]?.map((zone: any) => (
                    <div key={zone.id} className={`flex items-center justify-between p-3 rounded-lg border ${
                      zone.name.includes('DMZ') 
                        ? 'bg-blue-50 border-blue-200'
                        : zone.name.includes('L3')
                        ? 'bg-green-50 border-green-200'
                        : 'bg-red-50 border-red-200'
                    }`}>
                      <div className="flex items-center space-x-3">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                          zone.name.includes('DMZ') 
                            ? 'bg-blue-600'
                            : zone.name.includes('L3')
                            ? 'bg-green-600'
                            : 'bg-red-600'
                        }`}>
                          {zone.name.includes('DMZ') ? (
                            <Network className="text-white h-4 w-4" />
                          ) : zone.name.includes('L3') ? (
                            <Cog className="text-white h-4 w-4" />
                          ) : (
                            <Microchip className="text-white h-4 w-4" />
                          )}
                        </div>
                        <div>
                          <p className="text-sm font-medium" data-testid={`zone-name-${zone.id}`}>
                            {zone.name}
                          </p>
                          <p className="text-xs text-gray-600">{zone.description}</p>
                        </div>
                      </div>
                      <span className="text-sm font-medium" data-testid={`zone-sl-target-${zone.id}`}>
                        {zone.sl_target}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Risk Summary */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Risk Summary</CardTitle>
            <Link href="/risks">
              <Button variant="outline" size="sm">
                View risk register
                <ExternalLink className="w-4 h-4 ml-2" />
              </Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Risk Distribution */}
            <div className="text-center">
              <div className="relative w-32 h-32 mx-auto mb-4">
                <div className="w-32 h-32 rounded-full bg-gray-100 flex items-center justify-center">
                  <div className="w-20 h-20 rounded-full bg-white flex items-center justify-center">
                    <div className="text-center">
                      <p className="text-2xl font-bold text-gray-900" data-testid="total-risks">
                        {riskDistribution.high + riskDistribution.medium + riskDistribution.low}
                      </p>
                      <p className="text-xs text-gray-500">Total Risks</p>
                    </div>
                  </div>
                </div>
              </div>
              <div className="space-y-2 text-sm">
                <div className="flex items-center justify-center space-x-2">
                  <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                  <span data-testid="high-risks">{riskDistribution.high} High</span>
                </div>
                <div className="flex items-center justify-center space-x-2">
                  <div className="w-3 h-3 bg-amber-500 rounded-full"></div>
                  <span data-testid="medium-risks">{riskDistribution.medium} Medium</span>
                </div>
                <div className="flex items-center justify-center space-x-2">
                  <div className="w-3 h-3 bg-green-500 rounded-full"></div>
                  <span data-testid="low-risks">{riskDistribution.low} Low</span>
                </div>
              </div>
            </div>

            {/* Top Risks */}
            <div className="md:col-span-2">
              <h4 className="font-medium text-gray-900 mb-4">Top Risks Requiring Attention</h4>
              <div className="space-y-3">
                {risks?.filter((r: any) => r.risk_score >= 15).slice(0, 3).map((risk: any, index: number) => (
                  <div key={risk.id} className="flex items-start space-x-3 p-3 bg-red-50 rounded-lg border border-red-200">
                    <div className="w-6 h-6 bg-red-600 rounded-full flex items-center justify-center mt-0.5">
                      <span className="text-white text-xs font-bold">{index + 1}</span>
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-900" data-testid={`risk-scenario-${risk.id}`}>
                        {risk.scenario}
                      </p>
                      <p className="text-xs text-gray-600 mt-1">
                        Score: {risk.risk_score} • Next Review: {new Date(risk.next_review_at).toLocaleDateString()}
                      </p>
                    </div>
                    <Badge variant="destructive" className="text-xs">
                      High
                    </Badge>
                  </div>
                )) || (
                  <div className="text-center py-4 text-gray-500">
                    <p>No high-risk scenarios identified</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
