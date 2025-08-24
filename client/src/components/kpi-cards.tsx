import { Card, CardContent } from "@/components/ui/card";
import { useQuery } from "@tanstack/react-query";
import { authService } from "@/lib/auth";
import { Shield, Flame, Server, Bug, TrendingUp, TrendingDown } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface DashboardStats {
  totalAssets: number | string;
  criticalAssets: number | string;
  openRisks: number | string;
  highRisks: number | string;
  openIncidents: number | string;
  events24h: number | string;
}

export default function KPICards() {
  const { data: stats, isLoading, error } = useQuery<DashboardStats>({
    queryKey: ["/api/dashboard/stats"],
    queryFn: async () => {
      const response = await authService.fetchWithAuth("/api/dashboard/stats");
      if (!response.ok) throw new Error("Failed to fetch dashboard stats");
      return response.json();
    },
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <Card key={i}>
            <CardContent className="p-6">
              <Skeleton className="h-4 w-24 mb-2" />
              <Skeleton className="h-8 w-16 mb-2" />
              <Skeleton className="h-4 w-20" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (error || !stats) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardContent className="p-6">
            <p className="text-sm text-red-600" data-testid="error-kpi-stats">
              Failed to load statistics
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      {/* Security Level */}
      <Card data-testid="card-security-level">
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">High Risk Items</p>
              <p className="text-3xl font-bold text-gray-900 mt-2" data-testid="value-high-risks">
                {Number(stats.highRisks) || 0}
              </p>
              <p className="text-sm text-green-600 mt-1 flex items-center">
                <TrendingUp className="w-3 h-3 mr-1" />
                SL-2 Target
              </p>
            </div>
            <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
              <Shield className="text-green-600 h-6 w-6" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Active Incidents */}
      <Card data-testid="card-active-incidents">
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Open Incidents</p>
              <p className="text-3xl font-bold text-gray-900 mt-2" data-testid="value-open-incidents">
                {Number(stats.openIncidents) || 0}
              </p>
              <p className="text-sm text-amber-600 mt-1 flex items-center">
                <TrendingUp className="w-3 h-3 mr-1" />
                {Number(stats.criticalAssets) || 0} critical assets
              </p>
            </div>
            <div className="w-12 h-12 bg-amber-100 rounded-lg flex items-center justify-center">
              <Flame className="text-amber-600 h-6 w-6" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Assets Monitored */}
      <Card data-testid="card-assets-monitored">
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Assets Monitored</p>
              <p className="text-3xl font-bold text-gray-900 mt-2" data-testid="value-assets-monitored">
                {Number(stats.totalAssets || 0).toLocaleString()}
              </p>
              <p className="text-sm text-blue-600 mt-1 flex items-center">
                <TrendingUp className="w-3 h-3 mr-1" />
                {Number(stats.events24h) || 0} events today
              </p>
            </div>
            <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
              <Server className="text-blue-600 h-6 w-6" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Open Vulnerabilities */}
      <Card data-testid="card-open-vulnerabilities">
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-gray-600">Open Risks</p>
              <p className="text-3xl font-bold text-gray-900 mt-2" data-testid="value-open-risks">
                {Number(stats.openRisks) || 0}
              </p>
              <p className="text-sm text-red-600 mt-1 flex items-center">
                <TrendingDown className="w-3 h-3 mr-1" />
                {Number(stats.highRisks) || 0} high severity
              </p>
            </div>
            <div className="w-12 h-12 bg-red-100 rounded-lg flex items-center justify-center">
              <Bug className="text-red-600 h-6 w-6" />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
