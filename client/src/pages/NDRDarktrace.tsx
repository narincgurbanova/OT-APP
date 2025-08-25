import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ExternalLink, Upload, Plus, Radar } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useForm } from "react-hook-form";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface ExternalLinkData {
  id: string;
  label: string;
  category: string;
  url: string;
  ip_cidr?: string;
  notes?: string;
  site_name?: string;
}

interface Site {
  id: string;
  name: string;
}

export default function NDRDarktracePage() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedSite, setSelectedSite] = useState<string>("all");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);

  const form = useForm({
    defaultValues: {
      site: "",
      label: "",
      url: "",
      ip_cidr: "",
      notes: ""
    }
  });

  // Fetch sites
  const { data: sites = [] } = useQuery<Site[]>({
    queryKey: ['/api/sites'],
  });

  // Fetch external links
  const { data: links = [], isLoading } = useQuery<ExternalLinkData[]>({
    queryKey: ['/api/links', selectedSite],
    queryFn: () => apiRequest(`/api/links?category=NDR${selectedSite !== 'all' ? `&site_id=${selectedSite}` : ''}`),
  });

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

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-foreground">NDR (Darktrace)</h1>
          <p className="text-muted-foreground">Network Detection and Response - Darktrace Sensors</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowImportModal(true)}>
            <Upload className="h-4 w-4 mr-2" />
            Import CSV
          </Button>
          <Button onClick={() => setShowAddModal(true)}>
            <Plus className="h-4 w-4 mr-2" />
            Add Link
          </Button>
        </div>
      </div>

      <Tabs defaultValue="sensors" className="space-y-4">
        <TabsList>
          <TabsTrigger value="sensors">Sensors</TabsTrigger>
          <TabsTrigger value="breaches">Breaches</TabsTrigger>
          <TabsTrigger value="config">Configuration</TabsTrigger>
        </TabsList>

        <TabsContent value="sensors" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-center">
                <CardTitle className="flex items-center gap-2">
                  <Radar className="h-5 w-5" />
                  Darktrace Consoles
                </CardTitle>
                <Select value={selectedSite} onValueChange={setSelectedSite}>
                  <SelectTrigger className="w-48">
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
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="text-center py-8">Loading...</div>
              ) : links.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No Darktrace consoles found. Import CSV or add manually.
                </div>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Label</TableHead>
                      <TableHead>Site</TableHead>
                      <TableHead>IP/CIDR</TableHead>
                      <TableHead>Notes</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {links.map((link) => (
                      <TableRow key={link.id}>
                        <TableCell className="font-medium">{link.label}</TableCell>
                        <TableCell>
                          {link.site_name ? (
                            <Badge variant="outline">{link.site_name}</Badge>
                          ) : (
                            <span className="text-muted-foreground">All Sites</span>
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-sm">{link.ip_cidr || 'N/A'}</TableCell>
                        <TableCell className="max-w-xs truncate">{link.notes || 'N/A'}</TableCell>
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
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="breaches">
          <Card>
            <CardHeader>
              <CardTitle>Model Breaches</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">Darktrace model breaches will be displayed here.</p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="config">
          <Card>
            <CardHeader>
              <CardTitle>Configuration</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-muted-foreground">Darktrace configuration settings will be displayed here.</p>
            </CardContent>
          </Card>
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
                name="site"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Site</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="Enter site name" />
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
              Upload a CSV file with columns: label, site, category, url, ip_cidr, notes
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