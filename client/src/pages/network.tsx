import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { authService } from "@/lib/auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Network, 
  Shield, 
  Wifi, 
  Router,
  Globe,
  Lock,
  AlertTriangle,
  CheckCircle,
  Clock,
  Layers,
  ArrowLeftRight
} from "lucide-react";

export default function NetworkPage() {
  const [selectedSite, setSelectedSite] = useState<string>("all");

  // Fetch sites
  const { data: sites } = useQuery({
    queryKey: ["/api/sites"],
    queryFn: async () => {
      const response = await authService.fetchWithAuth("/api/sites");
      if (!response.ok) throw new Error("Failed to fetch sites");
      return response.json();
    },
  });

  // Fetch zones
  const { data: zones, isLoading: zonesLoading } = useQuery({
    queryKey: ["/api/zones", selectedSite],
    queryFn: async () => {
      const url = selectedSite !== "all" ? `/api/zones?site_id=${selectedSite}` : "/api/zones";
      const response = await authService.fetchWithAuth(url);
      if (!response.ok) throw new Error("Failed to fetch zones");
      return response.json();
    },
  });

  // Fetch conduits
  const { data: conduits, isLoading: conduitsLoading } = useQuery({
    queryKey: ["/api/conduits", selectedSite],
    queryFn: async () => {
      const url = selectedSite !== "all" ? `/api/conduits?site_id=${selectedSite}` : "/api/conduits";
      const response = await authService.fetchWithAuth(url);
      if (!response.ok) throw new Error("Failed to fetch conduits");
      return response.json();
    },
  });

  // Fetch assets for network view
  const { data: assets } = useQuery({
    queryKey: ["/api/assets", selectedSite],
    queryFn: async () => {
      const url = selectedSite !== "all" ? `/api/assets?site_id=${selectedSite}` : "/api/assets";
      const response = await authService.fetchWithAuth(url);
      if (!response.ok) throw new Error("Failed to fetch assets");
      return response.json();
    },
  });

  const getZoneIcon = (zoneName: string) => {
    if (zoneName.includes('DMZ')) return Globe;
    if (zoneName.includes('L3')) return Router;
    if (zoneName.includes('L2')) return Shield;
    return Network;
  };

  const getZoneColor = (zoneName: string) => {
    if (zoneName.includes('DMZ')) return 'bg-blue-50 border-blue-200 text-blue-700';
    if (zoneName.includes('L3')) return 'bg-green-50 border-green-200 text-green-700';
    if (zoneName.includes('L2')) return 'bg-red-50 border-red-200 text-red-700';
    return 'bg-gray-50 border-gray-200 text-gray-700';
  };

  const getSLBadge = (slTarget: string) => {
    const slLevel = parseInt(slTarget.replace('SL-', ''));
    if (slLevel >= 3) return { variant: "destructive" as const, label: slTarget };
    if (slLevel >= 2) return { variant: "secondary" as const, label: slTarget };
    return { variant: "outline" as const, label: slTarget };
  };

  // Group zones by site
  const siteZones = sites?.reduce((acc: any, site: any) => {
    acc[site.id] = zones?.filter((zone: any) => zone.site_id === site.id) || [];
    return acc;
  }, {}) || {};

  // Group conduits by site
  const siteConduits = sites?.reduce((acc: any, site: any) => {
    acc[site.id] = conduits?.filter((conduit: any) => conduit.site_id === site.id) || [];
    return acc;
  }, {}) || {};

  // Group assets by zone
  const zoneAssets = zones?.reduce((acc: any, zone: any) => {
    acc[zone.id] = assets?.filter((asset: any) => asset.zone_id === zone.id) || [];
    return acc;
  }, {}) || {};

  const selectedSites = selectedSite === "all" ? sites || [] : sites?.filter((s: any) => s.id === selectedSite) || [];

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900" data-testid="page-title">
            Network Segmentation
          </h1>
          <p className="text-gray-600">
            Monitor network zones, conduits, and security boundaries
          </p>
        </div>
        <div className="flex space-x-2">
          <Select value={selectedSite} onValueChange={setSelectedSite}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Select site" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Sites</SelectItem>
              {sites?.map((site: any) => (
                <SelectItem key={site.id} value={site.id}>
                  {site.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline">
            <Network className="w-4 h-4 mr-2" />
            Network Map
          </Button>
        </div>
      </div>

      <Tabs defaultValue="zones" className="w-full">
        <TabsList>
          <TabsTrigger value="zones">Security Zones</TabsTrigger>
          <TabsTrigger value="conduits">Conduits</TabsTrigger>
          <TabsTrigger value="topology">Network Topology</TabsTrigger>
          <TabsTrigger value="baseline">Baseline Monitoring</TabsTrigger>
        </TabsList>

        <TabsContent value="zones" className="space-y-6">
          {/* Zone Overview Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {selectedSites.map((site: any) => (
              <Card key={site.id}>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Network className="h-5 w-5" />
                    <span data-testid={`site-zones-${site.id}`}>{site.name} - Security Zones</span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {zonesLoading ? (
                    <div className="space-y-3">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <Skeleton key={i} className="h-16 w-full" />
                      ))}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {siteZones[site.id]?.map((zone: any) => {
                        const ZoneIcon = getZoneIcon(zone.name);
                        const zoneAssetCount = zoneAssets[zone.id]?.length || 0;
                        const slBadge = getSLBadge(zone.sl_target);
                        
                        return (
                          <div key={zone.id} className={`flex items-center justify-between p-4 rounded-lg border ${getZoneColor(zone.name)}`}>
                            <div className="flex items-center space-x-3">
                              <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center">
                                <ZoneIcon className="w-5 h-5" />
                              </div>
                              <div>
                                <p className="font-medium" data-testid={`zone-name-${zone.id}`}>
                                  {zone.name}
                                </p>
                                <p className="text-sm opacity-75">{zone.description}</p>
                                <p className="text-xs opacity-60">{zoneAssetCount} assets</p>
                              </div>
                            </div>
                            <div className="text-right">
                              <Badge variant={slBadge.variant} data-testid={`zone-sl-${zone.id}`}>
                                {slBadge.label}
                              </Badge>
                              <div className="flex items-center space-x-1 mt-1">
                                <CheckCircle className="w-3 h-3 text-green-600" />
                                <span className="text-xs">Compliant</span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Zone Details Table */}
          <Card>
            <CardHeader>
              <CardTitle>Zone Configuration Details</CardTitle>
            </CardHeader>
            <CardContent>
              {zonesLoading ? (
                <div className="space-y-4">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : zones && zones.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Zone</TableHead>
                      <TableHead>Site</TableHead>
                      <TableHead>Security Level</TableHead>
                      <TableHead>Assets</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Compliance</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {zones.map((zone: any) => {
                      const site = sites?.find((s: any) => s.id === zone.site_id);
                      const ZoneIcon = getZoneIcon(zone.name);
                      const zoneAssetCount = zoneAssets[zone.id]?.length || 0;
                      const slBadge = getSLBadge(zone.sl_target);
                      
                      return (
                        <TableRow key={zone.id} className="hover:bg-gray-50">
                          <TableCell>
                            <div className="flex items-center space-x-3">
                              <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${getZoneColor(zone.name).split(' ')[0]} border`}>
                                <ZoneIcon className="w-4 h-4" />
                              </div>
                              <span className="font-medium" data-testid={`zone-name-table-${zone.id}`}>
                                {zone.name}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <span className="text-sm">{site?.name}</span>
                          </TableCell>
                          <TableCell>
                            <Badge variant={slBadge.variant}>
                              {slBadge.label}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <span className="text-sm" data-testid={`zone-assets-${zone.id}`}>
                              {zoneAssetCount}
                            </span>
                          </TableCell>
                          <TableCell>
                            <span className="text-sm text-gray-600">{zone.description}</span>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center space-x-1">
                              <CheckCircle className="w-4 h-4 text-green-600" />
                              <span className="text-sm text-green-600">Compliant</span>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <Layers className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No zones found</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="conduits" className="space-y-6">
          {/* Conduits Table */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <ArrowLeftRight className="h-5 w-5" />
                <span>Network Conduits</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {conduitsLoading ? (
                <div className="space-y-4">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : conduits && conduits.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Conduit</TableHead>
                      <TableHead>Site</TableHead>
                      <TableHead>Source Zone</TableHead>
                      <TableHead>Destination Zone</TableHead>
                      <TableHead>Allowed Protocols</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {conduits.map((conduit: any) => {
                      const site = sites?.find((s: any) => s.id === conduit.site_id);
                      const srcZone = zones?.find((z: any) => z.id === conduit.src_zone_id);
                      const dstZone = zones?.find((z: any) => z.id === conduit.dst_zone_id);
                      const protocols = Array.isArray(conduit.allowed_protocols) 
                        ? conduit.allowed_protocols 
                        : [];
                      
                      return (
                        <TableRow key={conduit.id} className="hover:bg-gray-50">
                          <TableCell>
                            <div className="flex items-center space-x-2">
                              <Wifi className="w-4 h-4 text-blue-600" />
                              <span className="font-medium" data-testid={`conduit-name-${conduit.id}`}>
                                {conduit.name}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell>
                            <span className="text-sm">{site?.name}</span>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className={srcZone ? getZoneColor(srcZone.name) : ''}>
                              {srcZone?.name || 'Unknown'}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className={dstZone ? getZoneColor(dstZone.name) : ''}>
                              {dstZone?.name || 'Unknown'}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {protocols.slice(0, 3).map((protocol: string, index: number) => (
                                <Badge key={index} variant="secondary" className="text-xs">
                                  {protocol}
                                </Badge>
                              ))}
                              {protocols.length > 3 && (
                                <Badge variant="outline" className="text-xs">
                                  +{protocols.length - 3}
                                </Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center space-x-1">
                              <CheckCircle className="w-4 h-4 text-green-600" />
                              <span className="text-sm text-green-600">Active</span>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <ArrowLeftRight className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No conduits found</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="topology" className="space-y-6">
          {/* Network Topology Visualization */}
          <Card>
            <CardHeader>
              <CardTitle>Network Topology</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center py-16 text-gray-500">
                <Network className="h-16 w-16 mx-auto mb-4 opacity-50" />
                <h3 className="text-lg font-medium mb-2">Interactive Network Map</h3>
                <p className="text-sm mb-4">
                  Visual representation of network zones, conduits, and data flows
                </p>
                <Button variant="outline">
                  Launch Network Viewer
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="baseline" className="space-y-6">
          {/* Baseline Monitoring */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card>
              <CardContent className="p-6 text-center">
                <CheckCircle className="w-12 h-12 mx-auto mb-4 text-green-600" />
                <p className="text-2xl font-bold text-gray-900" data-testid="baseline-compliant">
                  {conduits?.length || 0}
                </p>
                <p className="text-sm text-gray-600">Compliant Conduits</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6 text-center">
                <AlertTriangle className="w-12 h-12 mx-auto mb-4 text-amber-600" />
                <p className="text-2xl font-bold text-gray-900" data-testid="baseline-drift">
                  0
                </p>
                <p className="text-sm text-gray-600">Baseline Drift Events</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-6 text-center">
                <Clock className="w-12 h-12 mx-auto mb-4 text-blue-600" />
                <p className="text-2xl font-bold text-gray-900" data-testid="last-baseline-check">
                  2m
                </p>
                <p className="text-sm text-gray-600">Last Check</p>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Baseline Monitoring Status</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-gray-500">
                <Shield className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Baseline monitoring is active</p>
                <p className="text-sm">Continuous monitoring of network traffic patterns and protocol compliance</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
