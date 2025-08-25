import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  Wrench, 
  Search,
  Filter,
  Plus,
  Upload,
  Download,
  Calendar,
  Server,
  PlayCircle,
  CheckCircle,
  XCircle,
  Clock
} from "lucide-react";

type PatchCampaign = {
  id: string;
  site_id: string;
  site_name?: string;
  name: string;
  description?: string;
  window_start?: string;
  window_end?: string;
  status: "Planned" | "In Progress" | "Completed" | "Deferred";
  assets_count: number;
  created_by: string;
  created_at: string;
};

export default function PatchCampaignsPage() {
  const { canWrite } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSite, setSelectedSite] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newCampaign, setNewCampaign] = useState({
    site_id: "",
    name: "",
    description: "",
    window_start: "",
    window_end: ""
  });

  // Fetch sites for filtering
  const { data: sites } = useQuery({
    queryKey: ["/api/sites"],
    queryFn: async () => {
      const response = await fetch("/api/sites", {
        credentials: "include",
        headers: { "Content-Type": "application/json" }
      });
      if (!response.ok) throw new Error("Failed to fetch sites");
      return response.json();
    },
  });

  // Fetch patch campaigns
  const { data: campaigns, isLoading } = useQuery<PatchCampaign[]>({
    queryKey: ["/api/patches", selectedSite, selectedStatus],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (selectedSite !== "all") params.append("site_id", selectedSite);
      if (selectedStatus !== "all") params.append("status", selectedStatus);
      
      const url = `/api/patches${params.toString() ? `?${params.toString()}` : ""}`;
      const response = await fetch(url, {
        credentials: "include",
        headers: { "Content-Type": "application/json" }
      });
      if (!response.ok) throw new Error("Failed to fetch patch campaigns");
      return response.json();
    },
  });

  // Create campaign mutation
  const createCampaignMutation = useMutation({
    mutationFn: async (campaignData: any) => {
      return apiRequest("/api/patches", "POST", campaignData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patches"] });
      setShowCreateForm(false);
      setNewCampaign({
        site_id: "",
        name: "",
        description: "",
        window_start: "",
        window_end: ""
      });
      toast({
        title: "Campaign created",
        description: "New patch campaign has been created successfully",
      });
    },
    onError: (error) => {
      toast({
        title: "Creation failed",
        description: error instanceof Error ? error.message : "Failed to create patch campaign",
        variant: "destructive",
      });
    },
  });

  // Update campaign status mutation
  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      return apiRequest(`/api/patches/${id}`, "PUT", { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/patches"] });
      toast({
        title: "Status updated",
        description: "Campaign status has been updated successfully",
      });
    },
    onError: (error) => {
      toast({
        title: "Update failed",
        description: error instanceof Error ? error.message : "Failed to update campaign status",
        variant: "destructive",
      });
    },
  });

  const getStatusBadge = (status: string) => {
    const config = {
      "Planned": { variant: "outline" as const, icon: Calendar },
      "In Progress": { variant: "secondary" as const, icon: PlayCircle },
      "Completed": { variant: "default" as const, icon: CheckCircle },
      "Deferred": { variant: "destructive" as const, icon: XCircle }
    };
    return config[status as keyof typeof config] || { variant: "outline" as const, icon: Clock };
  };

  const handleCreateCampaign = () => {
    if (!newCampaign.name || !newCampaign.site_id) {
      toast({
        title: "Validation error",
        description: "Please fill in campaign name and select a site",
        variant: "destructive",
      });
      return;
    }
    createCampaignMutation.mutate(newCampaign);
  };

  const handleStatusUpdate = (id: string, status: string) => {
    updateStatusMutation.mutate({ id, status });
  };

  // Filter campaigns
  const filteredCampaigns = campaigns?.filter((campaign) => {
    const matchesSearch = 
      campaign.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      campaign.description?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = selectedStatus === "all" || campaign.status === selectedStatus;
    const matchesSite = selectedSite === "all" || campaign.site_id === selectedSite;
    
    return matchesSearch && matchesStatus && matchesSite;
  }) || [];

  return (
    <div className="p-6 space-y-6" data-testid="patch-campaigns-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <Wrench className="h-8 w-8 text-blue-600" />
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Patch Campaigns</h1>
            <p className="text-gray-600">Manage coordinated patching activities across OT assets</p>
          </div>
        </div>
        <div className="flex space-x-2">
          <Button 
            variant="outline"
            data-testid="button-import-csv"
          >
            <Upload className="w-4 h-4 mr-2" />
            Import CSV
          </Button>
          <Button 
            variant="outline"
            data-testid="button-export-csv"
          >
            <Download className="w-4 h-4 mr-2" />
            Export CSV
          </Button>
          {canWrite() && (
            <Button 
              onClick={() => setShowCreateForm(!showCreateForm)}
              data-testid="button-new-campaign"
            >
              <Plus className="w-4 h-4 mr-2" />
              New Campaign
            </Button>
          )}
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Filter className="h-5 w-5" />
            <span>Filters</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="search">Search</Label>
              <div className="relative">
                <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                  id="search"
                  placeholder="Search campaigns..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-8"
                  data-testid="input-search"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="site-filter">Site</Label>
              <Select value={selectedSite} onValueChange={setSelectedSite}>
                <SelectTrigger id="site-filter" data-testid="select-site-filter">
                  <SelectValue placeholder="All sites" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All sites</SelectItem>
                  {sites?.map((site: any) => (
                    <SelectItem key={site.id} value={site.id}>
                      {site.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="status-filter">Status</Label>
              <Select value={selectedStatus} onValueChange={setSelectedStatus}>
                <SelectTrigger id="status-filter" data-testid="select-status-filter">
                  <SelectValue placeholder="All statuses" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="Planned">Planned</SelectItem>
                  <SelectItem value="In Progress">In Progress</SelectItem>
                  <SelectItem value="Completed">Completed</SelectItem>
                  <SelectItem value="Deferred">Deferred</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Create Form */}
      {showCreateForm && canWrite() && (
        <Card>
          <CardHeader>
            <CardTitle>Create New Patch Campaign</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="campaign-site">Site *</Label>
                <Select value={newCampaign.site_id} onValueChange={(value) => setNewCampaign(prev => ({ ...prev, site_id: value }))}>
                  <SelectTrigger id="campaign-site" data-testid="select-campaign-site">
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
              <div className="space-y-2">
                <Label htmlFor="campaign-name">Campaign Name *</Label>
                <Input
                  id="campaign-name"
                  placeholder="e.g., Q1 2025 Security Updates"
                  value={newCampaign.name}
                  onChange={(e) => setNewCampaign(prev => ({ ...prev, name: e.target.value }))}
                  data-testid="input-campaign-name"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="campaign-description">Description</Label>
              <Input
                id="campaign-description"
                placeholder="Optional description of the patch campaign"
                value={newCampaign.description}
                onChange={(e) => setNewCampaign(prev => ({ ...prev, description: e.target.value }))}
                data-testid="input-campaign-description"
              />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="window-start">Maintenance Window Start</Label>
                <Input
                  id="window-start"
                  type="datetime-local"
                  value={newCampaign.window_start}
                  onChange={(e) => setNewCampaign(prev => ({ ...prev, window_start: e.target.value }))}
                  data-testid="input-window-start"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="window-end">Maintenance Window End</Label>
                <Input
                  id="window-end"
                  type="datetime-local"
                  value={newCampaign.window_end}
                  onChange={(e) => setNewCampaign(prev => ({ ...prev, window_end: e.target.value }))}
                  data-testid="input-window-end"
                />
              </div>
            </div>
            <div className="flex space-x-2">
              <Button 
                onClick={handleCreateCampaign}
                disabled={createCampaignMutation.isPending}
                data-testid="button-create-campaign"
              >
                {createCampaignMutation.isPending ? "Creating..." : "Create Campaign"}
              </Button>
              <Button 
                variant="outline"
                onClick={() => setShowCreateForm(false)}
                data-testid="button-cancel-create"
              >
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Campaigns Table */}
      <Card>
        <CardHeader>
          <CardTitle>
            Patch Campaigns ({filteredCampaigns.length} total)
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              {[...Array(5)].map((_, i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : (
            <div className="rounded-md border overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Campaign Name</TableHead>
                    <TableHead>Site</TableHead>
                    <TableHead>Maintenance Window</TableHead>
                    <TableHead>Assets</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Created</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCampaigns.map((campaign) => {
                    const statusConfig = getStatusBadge(campaign.status);
                    const StatusIcon = statusConfig.icon;
                    
                    return (
                      <TableRow key={campaign.id} data-testid={`campaign-row-${campaign.id}`}>
                        <TableCell>
                          <div>
                            <div className="font-medium">{campaign.name}</div>
                            {campaign.description && (
                              <div className="text-sm text-gray-500">{campaign.description}</div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          {campaign.site_name || 'Unknown Site'}
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">
                            {campaign.window_start ? (
                              <>
                                <div>Start: {new Date(campaign.window_start).toLocaleString()}</div>
                                {campaign.window_end && (
                                  <div>End: {new Date(campaign.window_end).toLocaleString()}</div>
                                )}
                              </>
                            ) : (
                              "Not scheduled"
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          <div className="flex items-center justify-center space-x-1">
                            <Server className="h-4 w-4 text-gray-400" />
                            <span>{campaign.assets_count}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={statusConfig.variant} className="flex items-center space-x-1 w-fit">
                            <StatusIcon className="h-3 w-3" />
                            <span>{campaign.status}</span>
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {new Date(campaign.created_at).toLocaleDateString()}
                        </TableCell>
                        <TableCell>
                          {canWrite() && (
                            <div className="flex space-x-1">
                              {campaign.status === "Planned" && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleStatusUpdate(campaign.id, "In Progress")}
                                  disabled={updateStatusMutation.isPending}
                                  data-testid={`button-start-${campaign.id}`}
                                >
                                  Start
                                </Button>
                              )}
                              {campaign.status === "In Progress" && (
                                <>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleStatusUpdate(campaign.id, "Completed")}
                                    disabled={updateStatusMutation.isPending}
                                    data-testid={`button-complete-${campaign.id}`}
                                  >
                                    Complete
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleStatusUpdate(campaign.id, "Deferred")}
                                    disabled={updateStatusMutation.isPending}
                                    data-testid={`button-defer-${campaign.id}`}
                                  >
                                    Defer
                                  </Button>
                                </>
                              )}
                              {(campaign.status === "Completed" || campaign.status === "Deferred") && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleStatusUpdate(campaign.id, "Planned")}
                                  disabled={updateStatusMutation.isPending}
                                  data-testid={`button-replan-${campaign.id}`}
                                >
                                  Replan
                                </Button>
                              )}
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {filteredCampaigns.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                        No patch campaigns found matching your criteria.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}