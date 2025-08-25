import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Checkbox } from "@/components/ui/checkbox";
import { 
  Shield, 
  AlertTriangle, 
  ExternalLink, 
  Plus, 
  Play,
  Eye,
  Bug,
  Flame,
  FileSearch,
  Settings,
  Target,
  Clock,
  Check,
  X,
  Download,
  Upload,
  RefreshCw,
  Filter
} from "lucide-react";
import { useForm } from "react-hook-form";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface IntelFeed {
  id: string;
  name: string;
  type: string;
  method: string;
  url: string;
  enabled: boolean;
  schedule_cron: string;
  last_run_at?: string;
  created_at: string;
}

interface IntelItem {
  id: string;
  feed_id: string;
  feed_name: string;
  first_seen: string;
  title: string;
  summary?: string;
  severity: string;
  cvss?: number;
  exploited: boolean;
  cves: string[];
  vendors: string[];
  products: string[];
  ics_tags: string[];
  attack_techniques: string[];
  iocs: string[];
  source_url?: string;
  status: string;
  created_at: string;
  updated_at: string;
  matches?: any[];
  actions?: any[];
}

interface Site {
  id: string;
  name: string;
}

export default function ThreatAdvisoriesPage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [activeTab, setActiveTab] = useState<string>("inbox");
  const [selectedSite, setSelectedSite] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [severityFilter, setSeverityFilter] = useState<string>("all");
  const [kevFilter, setKevFilter] = useState<boolean>(false);
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  const [showFeedDialog, setShowFeedDialog] = useState(false);
  const [showItemDialog, setShowItemDialog] = useState(false);
  const [selectedItem, setSelectedItem] = useState<IntelItem | null>(null);

  const feedForm = useForm({
    defaultValues: {
      name: "",
      type: "rss",
      method: "GET",
      url: "",
      enabled: true,
      schedule_cron: "0 6 * * *"
    }
  });

  // Fetch sites
  const { data: sites = [] } = useQuery<Site[]>({
    queryKey: ["/api/sites"],
  });

  // Fetch intel feeds
  const { data: feeds = [], isLoading: feedsLoading } = useQuery<IntelFeed[]>({
    queryKey: ["/api/intel/feeds"],
  });

  // Fetch intel items
  const { data: itemsData, isLoading: itemsLoading } = useQuery({
    queryKey: ["/api/intel/items", statusFilter, severityFilter, kevFilter, selectedSite],
    queryFn: () => {
      const params = new URLSearchParams();
      if (statusFilter !== "all") params.append("status", statusFilter);
      if (severityFilter !== "all") params.append("sev", severityFilter);
      if (kevFilter) params.append("kev", "true");
      if (selectedSite !== "all") params.append("site_id", selectedSite);
      return apiRequest(`/api/intel/items?${params}`);
    },
  });

  const items = itemsData?.items || [];
  const pagination = itemsData?.pagination;

  const handleCreateFeed = async (data: any) => {
    try {
      await apiRequest("/api/intel/feeds", {
        method: "POST",
        data
      });
      
      queryClient.invalidateQueries({ queryKey: ["/api/intel/feeds"] });
      setShowFeedDialog(false);
      feedForm.reset();
      toast({
        title: "Success",
        description: "Threat intelligence feed created successfully"
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create feed",
        variant: "destructive"
      });
    }
  };

  const handleRunFeed = async (feedId: string) => {
    try {
      const result = await apiRequest(`/api/intel/feeds/${feedId}/run`, {
        method: "POST"
      });
      
      queryClient.invalidateQueries({ queryKey: ["/api/intel/feeds"] });
      queryClient.invalidateQueries({ queryKey: ["/api/intel/items"] });
      
      toast({
        title: "Feed Processing Complete",
        description: `Ingested ${result.items_ingested} new threat intelligence items`
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to run feed",
        variant: "destructive"
      });
    }
  };

  const handleRecomputeMatches = async () => {
    try {
      const result = await apiRequest("/api/intel/recompute-matches", {
        method: "POST"
      });
      
      queryClient.invalidateQueries({ queryKey: ["/api/intel/items"] });
      
      toast({
        title: "Matches Recomputed",
        description: `Created ${result.matches_created} new asset matches`
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to recompute matches",
        variant: "destructive"
      });
    }
  };

  const handleCreateAction = async (itemId: string, actionType: string) => {
    try {
      await apiRequest(`/api/intel/items/${itemId}/actions`, {
        method: "POST",
        data: { action_type: actionType }
      });
      
      queryClient.invalidateQueries({ queryKey: ["/api/intel/items"] });
      
      let actionName = "";
      switch (actionType) {
        case "create_vuln": actionName = "Vulnerability"; break;
        case "open_incident": actionName = "Incident"; break;
        case "open_risk": actionName = "Risk"; break;
        case "start_patch": actionName = "Patch Campaign"; break;
      }
      
      toast({
        title: "Action Created",
        description: `${actionName} created successfully from threat intelligence`
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to create action",
        variant: "destructive"
      });
    }
  };

  const handleUpdateStatus = async (itemId: string, status: string) => {
    try {
      await apiRequest(`/api/intel/items/${itemId}`, {
        method: "PATCH",
        data: { status }
      });
      
      queryClient.invalidateQueries({ queryKey: ["/api/intel/items"] });
      
      toast({
        title: "Status Updated",
        description: `Item marked as ${status}`
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to update status",
        variant: "destructive"
      });
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity.toLowerCase()) {
      case 'critical': return 'destructive';
      case 'high': return 'destructive';
      case 'medium': return 'default';
      case 'low': return 'secondary';
      default: return 'outline';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'new': return <AlertTriangle className="h-4 w-4 text-orange-500" />;
      case 'triaged': return <Clock className="h-4 w-4 text-blue-500" />;
      case 'closed': return <Check className="h-4 w-4 text-green-500" />;
      default: return <AlertTriangle className="h-4 w-4 text-gray-500" />;
    }
  };

  const handleBulkAction = async (action: string) => {
    try {
      for (const itemId of selectedItems) {
        if (action === "triage") {
          await handleUpdateStatus(itemId, "triaged");
        } else if (action === "close") {
          await handleUpdateStatus(itemId, "closed");
        }
      }
      setSelectedItems([]);
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to perform bulk action",
        variant: "destructive"
      });
    }
  };

  const kevItems = items.filter((item: IntelItem) => item.exploited);
  const matchedItems = items.filter((item: IntelItem) => item.matches && item.matches.length > 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Threat Advisories</h1>
          <p className="text-muted-foreground">OT/ICSS Threat Intelligence Management</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleRecomputeMatches} data-testid="button-recompute-matches">
            <RefreshCw className="h-4 w-4 mr-2" />
            Recompute Matches
          </Button>
          <Button onClick={() => setShowFeedDialog(true)} data-testid="button-add-feed">
            <Plus className="h-4 w-4 mr-2" />
            Add Feed
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList data-testid="tabs-threat-advisories">
          <TabsTrigger value="inbox" data-testid="tab-inbox">
            Inbox
            {items.filter((i: IntelItem) => i.status === 'new').length > 0 && (
              <Badge variant="destructive" className="ml-2 px-1.5 py-0.5 text-xs">
                {items.filter((i: IntelItem) => i.status === 'new').length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="matched" data-testid="tab-matched">
            Matched to Assets
            {matchedItems.length > 0 && (
              <Badge variant="default" className="ml-2 px-1.5 py-0.5 text-xs">
                {matchedItems.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="kev" data-testid="tab-kev">
            KEV
            {kevItems.length > 0 && (
              <Badge variant="destructive" className="ml-2 px-1.5 py-0.5 text-xs">
                {kevItems.length}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="rules" data-testid="tab-rules">Rules</TabsTrigger>
        </TabsList>

        {/* Inbox Tab */}
        <TabsContent value="inbox" className="space-y-4">
          {/* Filters */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Filter className="h-5 w-5" />
                Filters & Actions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-4 mb-4">
                <div className="flex items-center gap-2">
                  <Label>Site:</Label>
                  <Select value={selectedSite} onValueChange={setSelectedSite}>
                    <SelectTrigger className="w-40">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All Sites</SelectItem>
                      {sites.map((site) => (
                        <SelectItem key={site.id} value={site.id}>{site.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="flex items-center gap-2">
                  <Label>Status:</Label>
                  <Select value={statusFilter} onValueChange={setStatusFilter}>
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      <SelectItem value="new">New</SelectItem>
                      <SelectItem value="triaged">Triaged</SelectItem>
                      <SelectItem value="closed">Closed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center gap-2">
                  <Label>Severity:</Label>
                  <Select value={severityFilter} onValueChange={setSeverityFilter}>
                    <SelectTrigger className="w-32">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">All</SelectItem>
                      <SelectItem value="critical">Critical</SelectItem>
                      <SelectItem value="high">High</SelectItem>
                      <SelectItem value="medium">Medium</SelectItem>
                      <SelectItem value="low">Low</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex items-center gap-2">
                  <Checkbox 
                    checked={kevFilter} 
                    onCheckedChange={(checked) => setKevFilter(!!checked)}
                    id="kev-filter"
                  />
                  <Label htmlFor="kev-filter">KEV Only</Label>
                </div>
              </div>

              {selectedItems.length > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium">{selectedItems.length} selected</span>
                  <Button size="sm" variant="outline" onClick={() => handleBulkAction("triage")}>
                    Mark as Triaged
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => handleBulkAction("close")}>
                    Mark as Closed
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setSelectedItems([])}>
                    Clear Selection
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Intel Items Table */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Threat Intelligence Items
              </CardTitle>
            </CardHeader>
            <CardContent>
              {itemsLoading ? (
                <div className="space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="flex space-x-4">
                      <Skeleton className="h-4 w-4" />
                      <Skeleton className="h-4 w-64" />
                      <Skeleton className="h-4 w-20" />
                      <Skeleton className="h-4 w-16" />
                      <Skeleton className="h-4 w-24" />
                    </div>
                  ))}
                </div>
              ) : items.length === 0 ? (
                <div className="text-center py-12">
                  <Shield className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No threat intelligence items</h3>
                  <p className="text-muted-foreground mb-4">
                    Configure and run threat intelligence feeds to populate this inbox
                  </p>
                  <Button onClick={() => setShowFeedDialog(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Feed
                  </Button>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12">
                        <Checkbox 
                          checked={selectedItems.length === items.length}
                          onCheckedChange={(checked) => {
                            if (checked) {
                              setSelectedItems(items.map((item: IntelItem) => item.id));
                            } else {
                              setSelectedItems([]);
                            }
                          }}
                        />
                      </TableHead>
                      <TableHead>Title</TableHead>
                      <TableHead>Severity</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Source</TableHead>
                      <TableHead>First Seen</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((item: IntelItem) => (
                      <TableRow key={item.id} data-testid={`row-intel-item-${item.id}`}>
                        <TableCell>
                          <Checkbox 
                            checked={selectedItems.includes(item.id)}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setSelectedItems([...selectedItems, item.id]);
                              } else {
                                setSelectedItems(selectedItems.filter(id => id !== item.id));
                              }
                            }}
                          />
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            <div className="font-medium line-clamp-2">{item.title}</div>
                            {item.cves.length > 0 && (
                              <div className="flex gap-1 flex-wrap">
                                {item.cves.slice(0, 3).map((cve) => (
                                  <Badge key={cve} variant="outline" className="text-xs">
                                    {cve}
                                  </Badge>
                                ))}
                                {item.cves.length > 3 && (
                                  <span className="text-xs text-muted-foreground">
                                    +{item.cves.length - 3} more
                                  </span>
                                )}
                              </div>
                            )}
                            {item.exploited && (
                              <Badge variant="destructive" className="text-xs">
                                KEV
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={getSeverityColor(item.severity)}>
                            {item.severity.toUpperCase()}
                          </Badge>
                          {item.cvss && (
                            <div className="text-xs text-muted-foreground mt-1">
                              CVSS: {item.cvss}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {getStatusIcon(item.status)}
                            <span className="capitalize">{item.status}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="text-sm">
                            {item.feed_name}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {item.vendors.slice(0, 2).join(", ")}
                            {item.vendors.length > 2 && ` +${item.vendors.length - 2}`}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm">
                          {new Date(item.first_seen).toLocaleDateString()}
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setSelectedItem(item);
                                setShowItemDialog(true);
                              }}
                              data-testid={`button-view-${item.id}`}
                            >
                              <Eye className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleCreateAction(item.id, "create_vuln")}
                              data-testid={`button-create-vuln-${item.id}`}
                            >
                              <Bug className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleCreateAction(item.id, "open_incident")}
                              data-testid={`button-create-incident-${item.id}`}
                            >
                              <Flame className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Matched to Assets Tab */}
        <TabsContent value="matched" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Target className="h-5 w-5" />
                Assets Matched to Threat Intelligence
              </CardTitle>
            </CardHeader>
            <CardContent>
              {matchedItems.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Target className="h-12 w-12 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No matched assets</h3>
                  <p>Run threat intelligence feeds to identify affected assets</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {matchedItems.map((item: IntelItem) => (
                    <div key={item.id} className="border rounded-lg p-4">
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <h3 className="font-medium">{item.title}</h3>
                          <p className="text-sm text-muted-foreground">{item.summary}</p>
                        </div>
                        <Badge variant={getSeverityColor(item.severity)}>
                          {item.severity}
                        </Badge>
                      </div>
                      <div className="text-sm">
                        <strong>Matched Assets:</strong> {item.matches?.length || 0} assets affected
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* KEV Tab */}
        <TabsContent value="kev" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-red-500" />
                Known Exploited Vulnerabilities (KEV)
              </CardTitle>
            </CardHeader>
            <CardContent>
              {kevItems.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Shield className="h-12 w-12 mx-auto mb-4 text-green-500" />
                  <h3 className="text-lg font-semibold mb-2">No KEV items</h3>
                  <p>No known exploited vulnerabilities affecting your environment</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {kevItems.map((item: IntelItem) => (
                    <div key={item.id} className="border border-red-200 rounded-lg p-4 bg-red-50 dark:bg-red-950/20">
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <h3 className="font-medium text-red-900 dark:text-red-100">{item.title}</h3>
                          <p className="text-sm text-red-700 dark:text-red-300">{item.summary}</p>
                        </div>
                        <div className="flex gap-2">
                          <Badge variant="destructive">KEV</Badge>
                          <Badge variant={getSeverityColor(item.severity)}>
                            {item.severity}
                          </Badge>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleCreateAction(item.id, "open_incident")}
                        >
                          <Flame className="h-4 w-4 mr-2" />
                          Create Incident
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleCreateAction(item.id, "create_vuln")}
                        >
                          <Bug className="h-4 w-4 mr-2" />
                          Track Vulnerability
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Rules Tab */}
        <TabsContent value="rules" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Settings className="h-5 w-5" />
                Threat Intelligence Feeds
              </CardTitle>
            </CardHeader>
            <CardContent>
              {feedsLoading ? (
                <div className="space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <Skeleton key={i} className="h-16 w-full" />
                  ))}
                </div>
              ) : feeds.length === 0 ? (
                <div className="text-center py-12">
                  <Settings className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No threat intelligence feeds configured</h3>
                  <p className="text-muted-foreground mb-4">
                    Add feeds to start ingesting threat intelligence data
                  </p>
                  <Button onClick={() => setShowFeedDialog(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Add First Feed
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  {feeds.map((feed) => (
                    <div key={feed.id} className="border rounded-lg p-4">
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <h3 className="font-medium">{feed.name}</h3>
                          <p className="text-sm text-muted-foreground">{feed.url}</p>
                          <div className="flex gap-2 mt-2">
                            <Badge variant={feed.enabled ? "default" : "secondary"}>
                              {feed.enabled ? "Enabled" : "Disabled"}
                            </Badge>
                            <Badge variant="outline">{feed.type.toUpperCase()}</Badge>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleRunFeed(feed.id)}
                            data-testid={`button-run-feed-${feed.id}`}
                          >
                            <Play className="h-4 w-4 mr-2" />
                            Run Now
                          </Button>
                        </div>
                      </div>
                      <div className="text-sm text-muted-foreground">
                        Schedule: {feed.schedule_cron} • 
                        Last run: {feed.last_run_at ? new Date(feed.last_run_at).toLocaleString() : "Never"}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add Feed Dialog */}
      <Dialog open={showFeedDialog} onOpenChange={setShowFeedDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Threat Intelligence Feed</DialogTitle>
            <DialogDescription>
              Configure a new threat intelligence feed source
            </DialogDescription>
          </DialogHeader>
          <Form {...feedForm}>
            <form onSubmit={feedForm.handleSubmit(handleCreateFeed)} className="space-y-4">
              <FormField
                control={feedForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="CISA ICS Advisories" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={feedForm.control}
                name="type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Type</FormLabel>
                    <FormControl>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="rss">RSS Feed</SelectItem>
                          <SelectItem value="http-json">HTTP JSON</SelectItem>
                          <SelectItem value="taxii">TAXII</SelectItem>
                          <SelectItem value="email">Email</SelectItem>
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={feedForm.control}
                name="url"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>URL</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="https://www.cisa.gov/ics-advisories.xml" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={feedForm.control}
                name="schedule_cron"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Schedule (Cron)</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="0 6 * * *" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowFeedDialog(false)}>
                  Cancel
                </Button>
                <Button type="submit">Create Feed</Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Item Details Dialog */}
      <Dialog open={showItemDialog} onOpenChange={setShowItemDialog}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>{selectedItem?.title}</DialogTitle>
          </DialogHeader>
          {selectedItem && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium">Severity</Label>
                  <div className="mt-1">
                    <Badge variant={getSeverityColor(selectedItem.severity)}>
                      {selectedItem.severity.toUpperCase()}
                    </Badge>
                    {selectedItem.cvss && (
                      <span className="ml-2 text-sm">CVSS: {selectedItem.cvss}</span>
                    )}
                  </div>
                </div>
                <div>
                  <Label className="text-sm font-medium">Status</Label>
                  <div className="mt-1 flex items-center gap-2">
                    {getStatusIcon(selectedItem.status)}
                    <span className="capitalize">{selectedItem.status}</span>
                  </div>
                </div>
              </div>
              
              {selectedItem.summary && (
                <div>
                  <Label className="text-sm font-medium">Summary</Label>
                  <p className="mt-1 text-sm">{selectedItem.summary}</p>
                </div>
              )}
              
              {selectedItem.cves.length > 0 && (
                <div>
                  <Label className="text-sm font-medium">CVEs</Label>
                  <div className="mt-1 flex gap-1 flex-wrap">
                    {selectedItem.cves.map((cve) => (
                      <Badge key={cve} variant="outline">{cve}</Badge>
                    ))}
                  </div>
                </div>
              )}
              
              {selectedItem.vendors.length > 0 && (
                <div>
                  <Label className="text-sm font-medium">Affected Vendors</Label>
                  <div className="mt-1 text-sm">{selectedItem.vendors.join(", ")}</div>
                </div>
              )}
              
              {selectedItem.source_url && (
                <div>
                  <Label className="text-sm font-medium">Source</Label>
                  <div className="mt-1">
                    <Button variant="link" className="p-0 h-auto" asChild>
                      <a href={selectedItem.source_url} target="_blank" rel="noopener noreferrer">
                        <ExternalLink className="h-4 w-4 mr-1" />
                        View Original Advisory
                      </a>
                    </Button>
                  </div>
                </div>
              )}
              
              <div className="flex gap-2 pt-4 border-t">
                <Button onClick={() => handleCreateAction(selectedItem.id, "create_vuln")}>
                  <Bug className="h-4 w-4 mr-2" />
                  Create Vulnerability
                </Button>
                <Button onClick={() => handleCreateAction(selectedItem.id, "open_incident")}>
                  <Flame className="h-4 w-4 mr-2" />
                  Open Incident
                </Button>
                <Button variant="outline" onClick={() => handleUpdateStatus(selectedItem.id, "triaged")}>
                  Mark as Triaged
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}