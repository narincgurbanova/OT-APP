import { useState, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLocation, useRoute } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Skeleton } from "@/components/ui/skeleton";
import { 
  ExternalLink, 
  Upload, 
  Plus, 
  Radar, 
  Copy, 
  CheckCircle, 
  XCircle, 
  Clock,
  AlertTriangle,
  Shield,
  Wifi,
  Eye,
  ChevronUp,
  ChevronDown
} from "lucide-react";
import { useForm } from "react-hook-form";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface ExternalLinkData {
  id: string;
  label: string;
  category: string;
  url: string;
  ip_cidr?: string;
  notes?: string;
  site_id?: string;
  site_name?: string;
}

interface Site {
  id: string;
  name: string;
}

interface Breach {
  id: string;
  timestamp: string;
  severity: string;
  model: string;
  device: string;
  threat: string;
  score: number;
  status: string;
}

type TabType = 'sensors' | 'breaches' | 'config';
type SortField = 'label' | 'site_name' | 'ip_cidr';
type SortDirection = 'asc' | 'desc';

export default function NDRDarktracePage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [location, setLocation] = useLocation();
  
  // Parse query params
  const urlParams = new URLSearchParams(location.split('?')[1] || '');
  const initialTab = (urlParams.get('tab') as TabType) || 'sensors';
  
  const [activeTab, setActiveTab] = useState<TabType>(initialTab);
  const [selectedSite, setSelectedSite] = useState<string>("d8e3300e-86b8-4d9a-955f-24ad4eb6304e"); // Jade default
  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [sortField, setSortField] = useState<SortField>('label');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const form = useForm({
    defaultValues: {
      site_id: "",
      label: "",
      url: "",
      ip_cidr: "",
      notes: ""
    }
  });

  // Update URL when tab changes
  useEffect(() => {
    const newUrl = `/ndr/darktrace${activeTab !== 'sensors' ? `?tab=${activeTab}` : ''}`;
    setLocation(newUrl);
  }, [activeTab, setLocation]);

  // Fetch sites
  const { data: sites = [] } = useQuery<Site[]>({
    queryKey: ['/api/sites'],
  });

  // Fetch external links (sensors)
  const { data: allLinks = [], isLoading: linksLoading } = useQuery<ExternalLinkData[]>({
    queryKey: ['/api/links', selectedSite],
    queryFn: () => apiRequest(`/api/links?category=NDR${selectedSite !== 'all' ? `&site_id=${selectedSite}` : ''}`),
  });

  // Fetch breaches data
  const { data: breaches = [], isLoading: breachesLoading } = useQuery<Breach[]>({
    queryKey: ['/api/integrations/darktrace/breaches', selectedSite],
    queryFn: () => apiRequest(`/api/integrations/darktrace/breaches${selectedSite !== 'all' ? `?site_id=${selectedSite}` : ''}`),
    enabled: activeTab === 'breaches'
  });

  // Sort and paginate links
  const sortedLinks = [...allLinks].sort((a, b) => {
    const aVal = a[sortField] || '';
    const bVal = b[sortField] || '';
    const comparison = aVal.localeCompare(bVal);
    return sortDirection === 'asc' ? comparison : -comparison;
  });

  const totalPages = Math.ceil(sortedLinks.length / pageSize);
  const paginatedLinks = sortedLinks.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
    setCurrentPage(1);
  };

  const getSortIcon = (field: SortField) => {
    if (sortField !== field) return null;
    return sortDirection === 'asc' ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />;
  };

  const handleTabChange = (tab: string) => {
    setActiveTab(tab as TabType);
  };

  const handleAddLink = async (data: any) => {
    try {
      await apiRequest('/api/links', {
        method: 'POST',
        data: {
          ...data,
          category: 'NDR'
        }
      });
      
      queryClient.invalidateQueries({ queryKey: ['/api/links'] });
      setShowAddModal(false);
      form.reset();
      toast({
        title: "Success",
        description: "External link added successfully"
      });
    } catch (error) {
      toast({
        title: "Error", 
        description: "Failed to add external link",
        variant: "destructive"
      });
    }
  };

  const handleFileImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    try {
      const result = await apiRequest('/api/links/import', {
        method: 'POST',
        data: formData,
        multipart: true
      });

      queryClient.invalidateQueries({ queryKey: ['/api/links'] });
      setShowImportModal(false);
      toast({
        title: "Import Complete",
        description: `Imported ${result.inserted} new links, updated ${result.updated} existing links`
      });
    } catch (error) {
      toast({
        title: "Import Failed",
        description: "Failed to import CSV file",
        variant: "destructive"
      });
    }
  };

  const openConsole = (url: string) => {
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({
        title: "Copied",
        description: "IP/CIDR copied to clipboard"
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to copy to clipboard",
        variant: "destructive"
      });
    }
  };

  const testConnection = async () => {
    try {
      await apiRequest('/api/ndr/darktrace/test', { method: 'POST' });
      toast({
        title: "Success",
        description: "Connection test successful"
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Connection test failed",
        variant: "destructive"
      });
    }
  };

  const getSeverityColor = (severity: string) => {
    switch (severity.toLowerCase()) {
      case 'high':
      case 'critical':
        return 'destructive';
      case 'medium':
        return 'default';
      case 'low':
        return 'secondary';
      default:
        return 'outline';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status.toLowerCase()) {
      case 'active':
        return <AlertTriangle className="h-4 w-4 text-red-500" />;
      case 'acknowledged':
        return <CheckCircle className="h-4 w-4 text-yellow-500" />;
      case 'resolved':
        return <CheckCircle className="h-4 w-4 text-green-500" />;
      default:
        return <Clock className="h-4 w-4 text-gray-500" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-foreground">NDR (Darktrace)</h1>
          <p className="text-muted-foreground">Network Detection and Response – Darktrace Sensors</p>
        </div>
        <div className="flex items-center gap-4">
          {/* Site Filter */}
          <div className="flex items-center gap-2">
            <Label htmlFor="site-filter" className="text-sm font-medium">Site:</Label>
            <Select value={selectedSite} onValueChange={setSelectedSite}>
              <SelectTrigger className="w-48" data-testid="select-site-filter">
                <SelectValue placeholder="Filter by site" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Sites</SelectItem>
                {sites.map((site) => (
                  <SelectItem key={site.id} value={site.id}>
                    {site.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {/* Action Buttons */}
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setShowImportModal(true)} data-testid="button-import-csv">
              <Upload className="h-4 w-4 mr-2" />
              Import CSV
            </Button>
            <Button onClick={() => setShowAddModal(true)} data-testid="button-add-link">
              <Plus className="h-4 w-4 mr-2" />
              Add Link
            </Button>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={handleTabChange} className="space-y-4">
        <TabsList data-testid="tabs-ndr-darktrace">
          <TabsTrigger value="sensors" data-testid="tab-sensors">Sensors</TabsTrigger>
          <TabsTrigger value="breaches" data-testid="tab-breaches">Breaches</TabsTrigger>
          <TabsTrigger value="config" data-testid="tab-configuration">Configuration</TabsTrigger>
        </TabsList>

        {/* Sensors Tab */}
        <TabsContent value="sensors" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Radar className="h-5 w-5" />
                Darktrace Sensors ({sortedLinks.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {linksLoading ? (
                <div className="space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <div key={i} className="flex space-x-4">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-4 w-24" />
                      <Skeleton className="h-4 w-36" />
                      <Skeleton className="h-4 w-48" />
                      <Skeleton className="h-4 w-28" />
                    </div>
                  ))}
                </div>
              ) : sortedLinks.length === 0 ? (
                <div className="text-center py-12">
                  <Radar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Darktrace consoles found</h3>
                  <p className="text-muted-foreground mb-4">
                    Get started by importing your Darktrace console configurations
                  </p>
                  <Button onClick={() => setShowAddModal(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Link
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Table */}
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead 
                          className="cursor-pointer hover:bg-muted/50"
                          onClick={() => handleSort('label')}
                          data-testid="header-label"
                        >
                          <div className="flex items-center gap-1">
                            Label
                            {getSortIcon('label')}
                          </div>
                        </TableHead>
                        <TableHead 
                          className="cursor-pointer hover:bg-muted/50"
                          onClick={() => handleSort('site_name')}
                          data-testid="header-site"
                        >
                          <div className="flex items-center gap-1">
                            Site
                            {getSortIcon('site_name')}
                          </div>
                        </TableHead>
                        <TableHead 
                          className="cursor-pointer hover:bg-muted/50"
                          onClick={() => handleSort('ip_cidr')}
                          data-testid="header-ip"
                        >
                          <div className="flex items-center gap-1">
                            IP/CIDR
                            {getSortIcon('ip_cidr')}
                          </div>
                        </TableHead>
                        <TableHead>Notes</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginatedLinks.map((link) => (
                        <TableRow key={link.id} className="hover:bg-muted/50" data-testid={`row-sensor-${link.id}`}>
                          <TableCell className="font-medium font-mono">{link.label}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-xs">
                              {link.site_name || 'Jade'}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            {link.ip_cidr ? (
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-sm">{link.ip_cidr}</span>
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-6 w-6 p-0 opacity-0 group-hover:opacity-100 hover:opacity-100"
                                  onClick={() => copyToClipboard(link.ip_cidr!)}
                                  data-testid={`button-copy-${link.id}`}
                                >
                                  <Copy className="h-3 w-3" />
                                </Button>
                              </div>
                            ) : (
                              <span className="text-muted-foreground">N/A</span>
                            )}
                          </TableCell>
                          <TableCell>
                            <div className="max-w-xs truncate" title={link.notes || ''}>
                              {link.notes || 'N/A'}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => openConsole(link.url)}
                              data-testid={`button-open-console-${link.id}`}
                            >
                              <ExternalLink className="h-4 w-4 mr-2" />
                              Open Console
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>

                  {/* Pagination */}
                  {totalPages > 1 && (
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-muted-foreground">Rows per page:</span>
                        <Select value={pageSize.toString()} onValueChange={(v) => {
                          setPageSize(Number(v));
                          setCurrentPage(1);
                        }}>
                          <SelectTrigger className="w-20">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="10">10</SelectItem>
                            <SelectItem value="25">25</SelectItem>
                            <SelectItem value="50">50</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-muted-foreground">
                          Page {currentPage} of {totalPages}
                        </span>
                        <div className="flex gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                            disabled={currentPage === 1}
                          >
                            Previous
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                            disabled={currentPage === totalPages}
                          >
                            Next
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Breaches Tab */}
        <TabsContent value="breaches" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5" />
                Model Breaches
              </CardTitle>
            </CardHeader>
            <CardContent>
              {breachesLoading ? (
                <div className="space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="flex space-x-4">
                      <Skeleton className="h-4 w-16" />
                      <Skeleton className="h-4 w-48" />
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-4 w-24" />
                      <Skeleton className="h-4 w-28" />
                      <Skeleton className="h-4 w-20" />
                    </div>
                  ))}
                </div>
              ) : breaches.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Shield className="h-12 w-12 mx-auto mb-4 text-green-500" />
                  <h3 className="text-lg font-semibold mb-2">No active breaches</h3>
                  <p>All systems operating normally</p>
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Severity</TableHead>
                      <TableHead>Model/Rule</TableHead>
                      <TableHead>Asset</TableHead>
                      <TableHead>Site</TableHead>
                      <TableHead>First Seen</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {breaches.map((breach) => (
                      <TableRow key={breach.id} data-testid={`row-breach-${breach.id}`}>
                        <TableCell>
                          <Badge variant={getSeverityColor(breach.severity)}>
                            {breach.severity.toUpperCase()}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-medium">{breach.model}</TableCell>
                        <TableCell className="font-mono text-sm">{breach.device}</TableCell>
                        <TableCell>
                          <Badge variant="outline">Jade</Badge>
                        </TableCell>
                        <TableCell className="text-sm">
                          {new Date(breach.timestamp).toLocaleString()}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {getStatusIcon(breach.status)}
                            <span className="capitalize">{breach.status}</span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Button variant="outline" size="sm" data-testid={`button-view-breach-${breach.id}`}>
                            <Eye className="h-4 w-4 mr-2" />
                            View
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Configuration Tab */}
        <TabsContent value="config" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Wifi className="h-4 w-4" />
                  Connector Status
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2">
                  <CheckCircle className="h-5 w-5 text-green-500" />
                  <span className="text-sm font-medium">Connected</span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">Last sync: 2 minutes ago</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Webhook URL</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs font-mono bg-muted p-2 rounded">
                  https://api.gepzafiro.local/webhooks/darktrace
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Last Event</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm font-medium">Device Anomaly</p>
                <p className="text-xs text-muted-foreground">3 minutes ago</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">API Token</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-xs font-mono">••••••••••••••••</p>
                <p className="text-xs text-muted-foreground mt-1">Valid until Dec 2025</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Sites Covered</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-lg font-bold">{sites.length}</p>
                <p className="text-xs text-muted-foreground">Active installations</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">Actions</CardTitle>
              </CardHeader>
              <CardContent>
                <Button onClick={testConnection} size="sm" className="w-full" data-testid="button-test-connection">
                  Test Connection
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Add Link Modal */}
      <Dialog open={showAddModal} onOpenChange={setShowAddModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Darktrace Console</DialogTitle>
            <DialogDescription>
              Add a new Darktrace console link for quick access
            </DialogDescription>
          </DialogHeader>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleAddLink)} className="space-y-4">
              <FormField
                control={form.control}
                name="site_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Site</FormLabel>
                    <FormControl>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a site" />
                        </SelectTrigger>
                        <SelectContent>
                          {sites.map((site) => (
                            <SelectItem key={site.id} value={site.id}>
                              {site.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="label"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Label</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="e.g., dt-10944-23" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="url"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>URL</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="https://10.198.28.60" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="ip_cidr"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>IP/CIDR</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="10.198.28.60/26" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="notes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Notes</FormLabel>
                    <FormControl>
                      <Textarea {...field} placeholder="Additional notes..." />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowAddModal(false)}>
                  Cancel
                </Button>
                <Button type="submit">Add Link</Button>
              </div>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Import Modal */}
      <Dialog open={showImportModal} onOpenChange={setShowImportModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Import Darktrace Consoles</DialogTitle>
            <DialogDescription>
              Upload a CSV file with columns: site_id, label, category, url, ip_cidr, notes
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="csvFile">CSV File</Label>
              <Input
                id="csvFile"
                type="file"
                accept=".csv"
                onChange={handleFileImport}
                className="mt-1"
                data-testid="input-csv-file"
              />
            </div>
            <div className="text-sm text-muted-foreground">
              Use the provided external_links_darktrace.csv file to import all 4 Darktrace appliances.
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}