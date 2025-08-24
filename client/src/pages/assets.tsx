import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { authService } from "@/lib/auth";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Server, 
  Plus, 
  Upload, 
  Download, 
  Search, 
  MoreHorizontal, 
  AlertTriangle,
  Bug,
  Network
} from "lucide-react";
import { ASSET_CRITICALITY } from "@/lib/constants";

export default function Assets() {
  const { canWrite } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSite, setSelectedSite] = useState<string>("all");
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newAsset, setNewAsset] = useState({
    site_id: "",
    zone_id: "",
    name: "",
    ip: "",
    vendor: "",
    model: "",
    firmware: "",
    criticality: "medium"
  });

  // Fetch assets
  const { data: assets, isLoading: assetsLoading } = useQuery({
    queryKey: ["/api/assets", selectedSite],
    queryFn: async () => {
      const url = selectedSite !== "all" ? `/api/assets?site_id=${selectedSite}` : "/api/assets";
      const response = await authService.fetchWithAuth(url);
      if (!response.ok) throw new Error("Failed to fetch assets");
      return response.json();
    },
  });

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
  const { data: zones } = useQuery({
    queryKey: ["/api/zones"],
    queryFn: async () => {
      const response = await authService.fetchWithAuth("/api/zones");
      if (!response.ok) throw new Error("Failed to fetch zones");
      return response.json();
    },
  });

  // Fetch vulnerabilities for each asset
  const { data: vulnerabilities } = useQuery({
    queryKey: ["/api/vulnerabilities"],
    queryFn: async () => {
      const response = await authService.fetchWithAuth("/api/vulnerabilities");
      if (!response.ok) throw new Error("Failed to fetch vulnerabilities");
      return response.json();
    },
  });

  // Create asset mutation
  const createAssetMutation = useMutation({
    mutationFn: async (assetData: any) => {
      const response = await authService.fetchWithAuth("/api/assets", {
        method: "POST",
        body: JSON.stringify(assetData),
      });
      if (!response.ok) throw new Error("Failed to create asset");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/assets"] });
      toast({
        title: "Asset created",
        description: "New asset has been added successfully",
      });
      setShowCreateDialog(false);
      setNewAsset({
        site_id: "",
        zone_id: "",
        name: "",
        ip: "",
        vendor: "",
        model: "",
        firmware: "",
        criticality: "medium"
      });
    },
    onError: (error) => {
      toast({
        title: "Creation failed",
        description: error instanceof Error ? error.message : "Failed to create asset",
        variant: "destructive",
      });
    },
  });

  // CSV import mutation
  const importAssetsMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('csv', file);
      
      const response = await authService.fetchWithAuth("/api/import/assets", {
        method: "POST",
        body: formData,
        headers: {} // Don't set Content-Type for FormData
      });
      
      if (!response.ok) throw new Error("Failed to import assets");
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/assets"] });
      toast({
        title: "Import successful",
        description: data.message,
      });
    },
    onError: (error) => {
      toast({
        title: "Import failed",
        description: error instanceof Error ? error.message : "Failed to import assets",
        variant: "destructive",
      });
    },
  });

  const handleFileImport = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      importAssetsMutation.mutate(file);
    }
  };

  const handleCreateAsset = () => {
    createAssetMutation.mutate(newAsset);
  };

  const getCriticalityBadge = (criticality: string) => {
    const variants = {
      critical: "destructive",
      high: "destructive",
      medium: "secondary", 
      low: "outline"
    } as const;
    return variants[criticality as keyof typeof variants] || "outline";
  };

  const getRiskScoreBadge = (score: number) => {
    if (score >= 15) return { variant: "destructive" as const, label: "High Risk" };
    if (score >= 10) return { variant: "secondary" as const, label: "Medium Risk" };
    return { variant: "outline" as const, label: "Low Risk" };
  };

  // Filter assets based on search term
  const filteredAssets = assets?.filter((asset: any) =>
    asset.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    asset.ip?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    asset.vendor?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    asset.model?.toLowerCase().includes(searchTerm.toLowerCase())
  ) || [];

  // Group vulnerabilities by asset
  const assetVulnerabilities = vulnerabilities?.reduce((acc: any, vuln: any) => {
    if (!acc[vuln.asset_id]) acc[vuln.asset_id] = [];
    acc[vuln.asset_id].push(vuln);
    return acc;
  }, {}) || {};

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900" data-testid="page-title">
            Asset Inventory
          </h1>
          <p className="text-gray-600">
            Manage and monitor operational technology assets
          </p>
        </div>
        <div className="flex space-x-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            onChange={handleFileImport}
            className="hidden"
          />
          <Button 
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={!canWrite() || importAssetsMutation.isPending}
            data-testid="button-import-csv"
          >
            <Upload className="w-4 h-4 mr-2" />
            {importAssetsMutation.isPending ? "Importing..." : "Import CSV"}
          </Button>
          <Button 
            variant="outline"
            data-testid="button-export-csv"
          >
            <Download className="w-4 h-4 mr-2" />
            Export CSV
          </Button>
          {canWrite() && (
            <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
              <DialogTrigger asChild>
                <Button data-testid="button-create-asset">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Asset
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create New Asset</DialogTitle>
                </DialogHeader>
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="site">Site</Label>
                      <Select value={newAsset.site_id} onValueChange={(value) => setNewAsset(prev => ({ ...prev, site_id: value }))}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select site" />
                        </SelectTrigger>
                        <SelectContent>
                          {sites?.map((site: any) => (
                            <SelectItem key={site.id} value={site.id}>
                              {site.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="zone">Zone</Label>
                      <Select value={newAsset.zone_id} onValueChange={(value) => setNewAsset(prev => ({ ...prev, zone_id: value }))}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select zone" />
                        </SelectTrigger>
                        <SelectContent>
                          {zones?.filter((zone: any) => zone.site_id === newAsset.site_id).map((zone: any) => (
                            <SelectItem key={zone.id} value={zone.id}>
                              {zone.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="name">Name</Label>
                      <Input
                        id="name"
                        value={newAsset.name}
                        onChange={(e) => setNewAsset(prev => ({ ...prev, name: e.target.value }))}
                        placeholder="e.g., PLC-01"
                      />
                    </div>
                    <div>
                      <Label htmlFor="ip">IP Address</Label>
                      <Input
                        id="ip"
                        value={newAsset.ip}
                        onChange={(e) => setNewAsset(prev => ({ ...prev, ip: e.target.value }))}
                        placeholder="e.g., 10.1.35.10"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="vendor">Vendor</Label>
                      <Input
                        id="vendor"
                        value={newAsset.vendor}
                        onChange={(e) => setNewAsset(prev => ({ ...prev, vendor: e.target.value }))}
                        placeholder="e.g., Schneider Electric"
                      />
                    </div>
                    <div>
                      <Label htmlFor="model">Model</Label>
                      <Input
                        id="model"
                        value={newAsset.model}
                        onChange={(e) => setNewAsset(prev => ({ ...prev, model: e.target.value }))}
                        placeholder="e.g., M580"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="firmware">Firmware</Label>
                      <Input
                        id="firmware"
                        value={newAsset.firmware}
                        onChange={(e) => setNewAsset(prev => ({ ...prev, firmware: e.target.value }))}
                        placeholder="e.g., v3.20"
                      />
                    </div>
                    <div>
                      <Label htmlFor="criticality">Criticality</Label>
                      <Select value={newAsset.criticality} onValueChange={(value) => setNewAsset(prev => ({ ...prev, criticality: value }))}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={ASSET_CRITICALITY.LOW}>Low</SelectItem>
                          <SelectItem value={ASSET_CRITICALITY.MEDIUM}>Medium</SelectItem>
                          <SelectItem value={ASSET_CRITICALITY.HIGH}>High</SelectItem>
                          <SelectItem value={ASSET_CRITICALITY.CRITICAL}>Critical</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <div className="flex justify-end space-x-2">
                    <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
                      Cancel
                    </Button>
                    <Button onClick={handleCreateAsset} disabled={createAssetMutation.isPending}>
                      {createAssetMutation.isPending ? "Creating..." : "Create Asset"}
                    </Button>
                  </div>
                </div>
              </DialogContent>
            </Dialog>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center space-x-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search assets..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
                data-testid="input-search-assets"
              />
            </div>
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
          </div>
        </CardContent>
      </Card>

      {/* Assets Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Server className="h-5 w-5" />
            <span>Assets ({filteredAssets.length})</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {assetsLoading ? (
            <div className="space-y-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center space-x-4 p-4 border rounded">
                  <Skeleton className="w-8 h-8 rounded" />
                  <div className="flex-1">
                    <Skeleton className="h-4 w-32 mb-2" />
                    <Skeleton className="h-3 w-48" />
                  </div>
                  <Skeleton className="w-16 h-6 rounded-full" />
                  <Skeleton className="w-20 h-6 rounded-full" />
                </div>
              ))}
            </div>
          ) : filteredAssets.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Asset</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Details</TableHead>
                  <TableHead>Risk Score</TableHead>
                  <TableHead>Criticality</TableHead>
                  <TableHead>Vulnerabilities</TableHead>
                  <TableHead>Last Seen</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredAssets.map((asset: any) => {
                  const site = sites?.find((s: any) => s.id === asset.site_id);
                  const zone = zones?.find((z: any) => z.id === asset.zone_id);
                  const vulns = assetVulnerabilities[asset.id] || [];
                  const openVulns = vulns.filter((v: any) => v.status === 'open');
                  const riskInfo = getRiskScoreBadge(asset.risk_score);
                  
                  return (
                    <TableRow key={asset.id} className="hover:bg-gray-50">
                      <TableCell>
                        <div>
                          <p className="font-medium" data-testid={`asset-name-${asset.id}`}>
                            {asset.name}
                          </p>
                          <p className="text-sm text-gray-500">{asset.ip}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="text-sm">{site?.name}</p>
                          <p className="text-xs text-gray-500">{zone?.name}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="text-sm">{asset.vendor} {asset.model}</p>
                          <p className="text-xs text-gray-500">Firmware: {asset.firmware}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={riskInfo.variant} data-testid={`asset-risk-${asset.id}`}>
                          {asset.risk_score.toFixed(1)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={getCriticalityBadge(asset.criticality)} data-testid={`asset-criticality-${asset.id}`}>
                          {asset.criticality}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {openVulns.length > 0 ? (
                          <div className="flex items-center space-x-1 text-red-600">
                            <Bug className="h-4 w-4" />
                            <span className="text-sm" data-testid={`asset-vulns-${asset.id}`}>
                              {openVulns.length}
                            </span>
                          </div>
                        ) : (
                          <span className="text-sm text-gray-500">None</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-gray-500">
                          {asset.last_seen ? new Date(asset.last_seen).toLocaleDateString() : 'Never'}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Button variant="ghost" size="sm">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-8 text-gray-500">
              <Server className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No assets found</p>
              {searchTerm && (
                <p className="text-sm">Try adjusting your search criteria</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
