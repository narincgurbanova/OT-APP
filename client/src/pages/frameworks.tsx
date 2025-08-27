import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { authService } from "@/lib/auth";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Book, CheckCircle, Clock, XCircle, FileText, Upload, Database, Plus, Target, Shield, TrendingUp } from "lucide-react";
import { CONTROL_STATUSES } from "@/lib/constants";

export default function Frameworks() {
  const { canEngineer, canAdmin } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedFramework, setSelectedFramework] = useState<string>("");
  const [editingControl, setEditingControl] = useState<any>(null);
  const [showImportDialog, setShowImportDialog] = useState(false);
  const controlsFileRef = useRef<HTMLInputElement>(null);
  const mappingsFileRef = useRef<HTMLInputElement>(null);

  // Fetch frameworks
  const { data: frameworks, isLoading: frameworksLoading } = useQuery({
    queryKey: ["/api/frameworks"],
    queryFn: async () => {
      const response = await authService.fetchWithAuth("/api/frameworks");
      if (!response.ok) throw new Error("Failed to fetch frameworks");
      return response.json();
    },
  });

  // Fetch controls for selected framework
  const { data: controls, isLoading: controlsLoading } = useQuery({
    queryKey: ["/api/controls", selectedFramework],
    queryFn: async () => {
      const url = selectedFramework 
        ? `/api/controls?framework_id=${selectedFramework}`
        : "/api/controls";
      const response = await authService.fetchWithAuth(url);
      if (!response.ok) throw new Error("Failed to fetch controls");
      return response.json();
    },
    enabled: !!selectedFramework
  });

  // Fetch framework summary with compliance metrics
  const { data: frameworkSummary } = useQuery({
    queryKey: ["/api/frameworks", selectedFramework, "summary"],
    queryFn: async () => {
      const response = await authService.fetchWithAuth(`/api/frameworks/${selectedFramework}/summary`);
      if (!response.ok) throw new Error("Failed to fetch framework summary");
      return response.json();
    },
    enabled: !!selectedFramework
  });

  // Seed frameworks mutation
  const seedFrameworksMutation = useMutation({
    mutationFn: async () => {
      const response = await authService.fetchWithAuth("/api/frameworks/seed", {
        method: "POST",
      });
      if (!response.ok) throw new Error("Failed to seed frameworks");
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/frameworks"] });
      toast({
        title: "Frameworks seeded",
        description: `${data.frameworks?.length || 0} frameworks created successfully`,
      });
    },
    onError: (error) => {
      toast({
        title: "Seed failed",
        description: error instanceof Error ? error.message : "Failed to seed frameworks",
        variant: "destructive",
      });
    },
  });

  // Update control mutation
  const updateControlMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: any }) => {
      const response = await authService.fetchWithAuth(`/api/controls/${id}`, {
        method: "PUT",
        body: JSON.stringify(updates),
      });
      if (!response.ok) throw new Error("Failed to update control");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/controls"] });
      queryClient.invalidateQueries({ queryKey: ["/api/frameworks", selectedFramework, "summary"] });
      toast({
        title: "Control updated",
        description: "Control status has been updated successfully",
      });
      setEditingControl(null);
    },
    onError: (error) => {
      toast({
        title: "Update failed",
        description: error instanceof Error ? error.message : "Failed to update control",
        variant: "destructive",
      });
    },
  });

  // Import controls mutation
  const importControlsMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      const response = await authService.fetchWithAuth("/api/controls/import", {
        method: "POST",
        body: formData,
      });
      if (!response.ok) throw new Error("Failed to import controls");
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/frameworks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/controls"] });
      toast({
        title: "Controls imported",
        description: `${data.inserted} inserted, ${data.updated} updated, ${data.skipped} skipped`,
      });
      setShowImportDialog(false);
    },
    onError: (error) => {
      toast({
        title: "Import failed",
        description: error instanceof Error ? error.message : "Failed to import controls",
        variant: "destructive",
      });
    },
  });

  // Import mappings mutation
  const importMappingsMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      const response = await authService.fetchWithAuth("/api/control-mappings/import", {
        method: "POST",
        body: formData,
      });
      if (!response.ok) throw new Error("Failed to import mappings");
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/frameworks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/control-mappings"] });
      toast({
        title: "Mappings imported",
        description: `${data.inserted} inserted, ${data.updated} updated, ${data.skipped} skipped`,
      });
    },
    onError: (error) => {
      toast({
        title: "Import failed",
        description: error instanceof Error ? error.message : "Failed to import mappings",
        variant: "destructive",
      });
    },
  });

  // Seed demo controls mutation
  const seedControlsMutation = useMutation({
    mutationFn: async () => {
      const response = await authService.fetchWithAuth("/api/frameworks/demo-controls", {
        method: "POST",
      });
      if (!response.ok) throw new Error("Failed to seed demo controls");
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/frameworks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/controls"] });
      toast({
        title: "Demo controls seeded",
        description: `${data.inserted} inserted, ${data.updated} updated across all frameworks`,
      });
      setShowImportDialog(false);
    },
    onError: (error) => {
      toast({
        title: "Seed failed",
        description: error instanceof Error ? error.message : "Failed to seed demo controls",
        variant: "destructive",
      });
    },
  });

  // Framework sync mutation
  const syncFrameworksMutation = useMutation({
    mutationFn: async () => {
      const response = await authService.fetchWithAuth("/api/frameworks/sync", {
        method: "POST",
      });
      if (!response.ok) throw new Error("Failed to sync frameworks");
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/frameworks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/controls"] });
      toast({
        title: "Frameworks synced",
        description: data.message || "Successfully synchronized framework data from sources",
      });
    },
    onError: (error) => {
      toast({
        title: "Sync failed",
        description: error instanceof Error ? error.message : "Failed to sync frameworks from sources",
        variant: "destructive",
      });
    },
  });

  const getStatusBadge = (status: string) => {
    const variants = {
      implemented: { variant: "default" as const, label: "Implemented", icon: CheckCircle },
      partially_implemented: { variant: "secondary" as const, label: "Partial", icon: Clock },
      not_implemented: { variant: "destructive" as const, label: "Not Implemented", icon: XCircle }
    };
    return variants[status as keyof typeof variants] || variants.not_implemented;
  };

  const calculateCompliance = (frameworkControls: any[]) => {
    if (!frameworkControls || frameworkControls.length === 0) return 0;
    const implemented = frameworkControls.filter(c => c.status === 'implemented').length;
    return Math.round((implemented / frameworkControls.length) * 100);
  };

  const handleUpdateControl = (control: any, newStatus: string) => {
    updateControlMutation.mutate({
      id: control.id,
      updates: { status: newStatus }
    });
  };

  if (frameworksLoading) {
    return (
      <div className="p-6">
        <div className="mb-6">
          <Skeleton className="h-8 w-64 mb-2" />
          <Skeleton className="h-4 w-96" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-6">
                <Skeleton className="h-6 w-32 mb-4" />
                <Skeleton className="h-2 w-full mb-2" />
                <Skeleton className="h-4 w-16" />
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900" data-testid="page-title">
            Frameworks & Controls
          </h1>
          <p className="text-gray-600">
            Manage compliance frameworks and security controls
          </p>
        </div>
        {canAdmin() && (
          <div className="flex space-x-2">
            <Button
              onClick={() => seedFrameworksMutation.mutate()}
              disabled={seedFrameworksMutation.isPending}
              variant="outline"
              data-testid="button-seed-frameworks"
            >
              <Database className="w-4 h-4 mr-2" />
              {seedFrameworksMutation.isPending ? "Seeding..." : "Seed Frameworks"}
            </Button>
            <Button
              onClick={() => seedControlsMutation.mutate()}
              disabled={seedControlsMutation.isPending}
              variant="outline"
              data-testid="button-seed-controls"
            >
              <Plus className="w-4 h-4 mr-2" />
              {seedControlsMutation.isPending ? "Loading..." : "Load Demo Controls"}
            </Button>
            <Button
              onClick={() => syncFrameworksMutation.mutate()}
              disabled={syncFrameworksMutation.isPending}
              variant="outline"
              data-testid="button-sync-frameworks"
            >
              <TrendingUp className="w-4 h-4 mr-2" />
              {syncFrameworksMutation.isPending ? "Syncing..." : "Sync from Sources"}
            </Button>
            <Button
              onClick={() => setShowImportDialog(true)}
              variant="outline"
              data-testid="button-import-controls"
            >
              <Upload className="w-4 h-4 mr-2" />
              Import Controls
            </Button>
          </div>
        )}
      </div>

      {/* Framework Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4 max-h-[70vh] overflow-y-auto">
        {frameworks?.map((framework: any) => {
          // Use backend summary if available, fallback to client calculation
          const summary = selectedFramework === framework.id ? frameworkSummary : null;
          const frameworkControls = controls?.filter((c: any) => c.framework_id === framework.id) || [];
          const compliance = summary?.implementedPercent || calculateCompliance(frameworkControls);
          const totalControls = summary?.totalControls || frameworkControls.length;
          const implemented = summary?.implemented || frameworkControls.filter((c: any) => c.status === 'implemented').length;
          const isMitreAttck = framework.type === 'techniques';
          
          return (
            <Card 
              key={framework.id} 
              className={`cursor-pointer transition-all ${selectedFramework === framework.id ? 'ring-2 ring-blue-500' : 'hover:shadow-md'}`}
              onClick={() => setSelectedFramework(framework.id)}
              data-testid={`framework-card-${framework.code}`}
            >
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  {isMitreAttck ? (
                    <Target className="h-8 w-8 text-red-600" />
                  ) : (
                    <Book className="h-8 w-8 text-blue-600" />
                  )}
                  {isMitreAttck ? (
                    <Badge variant="outline" className="text-xs">
                      Mapping only
                    </Badge>
                  ) : (
                    <Badge variant={compliance >= 80 ? "default" : compliance >= 60 ? "secondary" : "destructive"}>
                      {Math.round(compliance)}%
                    </Badge>
                  )}
                </div>
                <h3 className="font-semibold text-gray-900 mb-2" data-testid={`framework-name-${framework.code}`}>
                  {framework.name}
                </h3>
                <p className="text-sm text-gray-600 mb-4">{framework.description}</p>
                
                {/* Detailed metrics when selected */}
                {selectedFramework === framework.id && summary && !isMitreAttck ? (
                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-xs text-gray-600 mb-1">
                        <span>Implementation</span>
                        <span>{Math.round(summary.implementedPercent)}%</span>
                      </div>
                      <Progress value={summary.implementedPercent} className="h-2" />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs text-gray-600 mb-1">
                        <span>Evidence Coverage</span>
                        <span>{Math.round(summary.evidenceCoveragePercent)}%</span>
                      </div>
                      <Progress value={summary.evidenceCoveragePercent} className="h-2 bg-gray-100" />
                    </div>
                    <div>
                      <div className="flex justify-between text-xs text-gray-600 mb-1">
                        <span>Reviews On Time</span>
                        <span>{Math.round(summary.reviewsOnTimePercent)}%</span>
                      </div>
                      <Progress value={summary.reviewsOnTimePercent} className="h-2 bg-gray-100" />
                    </div>
                    <div className="grid grid-cols-4 gap-1 pt-2 text-xs">
                      <div className="text-center">
                        <div className="font-medium text-green-600">{summary.implemented}</div>
                        <div className="text-gray-500">Impl.</div>
                      </div>
                      <div className="text-center">
                        <div className="font-medium text-yellow-600">{summary.planned}</div>
                        <div className="text-gray-500">Plan.</div>
                      </div>
                      <div className="text-center">
                        <div className="font-medium text-orange-600">{summary.exceptions}</div>
                        <div className="text-gray-500">Exc.</div>
                      </div>
                      <div className="text-center">
                        <div className="font-medium text-gray-600">{summary.notApplicable}</div>
                        <div className="text-gray-500">N/A</div>
                      </div>
                    </div>
                  </div>
                ) : isMitreAttck ? (
                  <div>
                    <p className="text-xs text-gray-500 mt-2">
                      {totalControls} techniques for reference mapping
                    </p>
                  </div>
                ) : (
                  <div>
                    <Progress value={compliance} className="h-2" />
                    <p className="text-xs text-gray-500 mt-2">
                      {implemented} of {totalControls} controls
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Controls Management */}
      {selectedFramework && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>
                {frameworks?.find((f: any) => f.id === selectedFramework)?.name} Controls
              </CardTitle>
              <div className="flex space-x-2">
                <Button variant="outline" size="sm">
                  <Upload className="w-4 h-4 mr-2" />
                  Import Evidence
                </Button>
                <Button variant="outline" size="sm">
                  <FileText className="w-4 h-4 mr-2" />
                  Export Report
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {controlsLoading ? (
              <div className="space-y-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="border rounded-lg p-4">
                    <Skeleton className="h-5 w-48 mb-2" />
                    <Skeleton className="h-4 w-full mb-2" />
                    <Skeleton className="h-6 w-24" />
                  </div>
                ))}
              </div>
            ) : controls && controls.length > 0 ? (
              <div className="space-y-4">
                {controls.map((control: any) => {
                  const statusInfo = getStatusBadge(control.status);
                  const StatusIcon = statusInfo.icon;
                  
                  return (
                    <div key={control.id} className="border rounded-lg p-4 hover:bg-gray-50">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center space-x-3 mb-2">
                            <code className="text-sm font-mono bg-gray-100 px-2 py-1 rounded" data-testid={`control-code-${control.id}`}>
                              {control.code}
                            </code>
                            <Badge variant={statusInfo.variant} className="flex items-center space-x-1">
                              <StatusIcon className="w-3 h-3" />
                              <span>{statusInfo.label}</span>
                            </Badge>
                          </div>
                          <h4 className="font-medium text-gray-900 mb-1" data-testid={`control-title-${control.id}`}>
                            {control.title}
                          </h4>
                          <p className="text-sm text-gray-600 mb-2">{control.description}</p>
                          <div className="flex items-center space-x-4 text-xs text-gray-500">
                            <span>Owner: {control.owner || 'Unassigned'}</span>
                            <span>Review: Every {control.review_cadence_days} days</span>
                            {control.next_review_at && (
                              <span>Next: {new Date(control.next_review_at).toLocaleDateString()}</span>
                            )}
                          </div>
                        </div>
                        {canEngineer() && (
                          <div className="flex space-x-2">
                            <Dialog>
                              <DialogTrigger asChild>
                                <Button 
                                  variant="outline" 
                                  size="sm"
                                  onClick={() => setEditingControl(control)}
                                  data-testid={`button-edit-control-${control.id}`}
                                >
                                  Edit
                                </Button>
                              </DialogTrigger>
                              <DialogContent>
                                <DialogHeader>
                                  <DialogTitle>Update Control Status</DialogTitle>
                                </DialogHeader>
                                <div className="space-y-4">
                                  <div>
                                    <Label>Control: {control.code}</Label>
                                    <p className="text-sm text-gray-600">{control.title}</p>
                                  </div>
                                  <div>
                                    <Label htmlFor="status">Implementation Status</Label>
                                    <Select 
                                      value={control.status} 
                                      onValueChange={(value) => handleUpdateControl(control, value)}
                                    >
                                      <SelectTrigger>
                                        <SelectValue />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value={CONTROL_STATUSES.NOT_IMPLEMENTED}>
                                          Not Implemented
                                        </SelectItem>
                                        <SelectItem value={CONTROL_STATUSES.PARTIALLY_IMPLEMENTED}>
                                          Partially Implemented
                                        </SelectItem>
                                        <SelectItem value={CONTROL_STATUSES.IMPLEMENTED}>
                                          Implemented
                                        </SelectItem>
                                      </SelectContent>
                                    </Select>
                                  </div>
                                </div>
                              </DialogContent>
                            </Dialog>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-8 text-gray-500">
                <Book className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>No controls found for this framework</p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {!selectedFramework && (
        <Card>
          <CardContent className="p-8 text-center">
            <Book className="h-16 w-16 mx-auto mb-4 text-gray-400" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">Select a Framework</h3>
            <p className="text-gray-600">
              Choose a compliance framework above to view and manage its controls
            </p>
          </CardContent>
        </Card>
      )}

      {/* Import Dialog */}
      <Dialog open={showImportDialog} onOpenChange={setShowImportDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Import Controls & Mappings</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="text-sm text-gray-600">
              Import audit-ready OT controls and framework mappings using CSV files. Files must match the expected schema format.
            </div>
            
            <div className="space-y-3">
              <div>
                <Label htmlFor="controls-file">Controls CSV</Label>
                <Input
                  id="controls-file"
                  type="file"
                  accept=".csv"
                  ref={controlsFileRef}
                  className="mt-1"
                />
                <p className="text-xs text-gray-500 mt-1">
                  framework_slug,control_code,title,description,domain,requirement,review_frequency_days,evidence_tags
                </p>
              </div>
              
              <div>
                <Label htmlFor="mappings-file">Control Mappings CSV</Label>
                <Input
                  id="mappings-file"
                  type="file"
                  accept=".csv"
                  ref={mappingsFileRef}
                  className="mt-1"
                />
                <p className="text-xs text-gray-500 mt-1">
                  framework_slug,control_code,maps_to_framework_slug,maps_to_control_code,relationship
                </p>
              </div>
            </div>

            <div className="bg-blue-50 p-3 rounded-lg text-sm">
              <div className="font-medium text-blue-900 mb-1">Supported Frameworks:</div>
              <div className="text-blue-700 space-y-1 text-xs">
                <div>• iec-62443: IEC 62443 Industrial Security</div>
                <div>• nist-csf-2.0: NIST Cybersecurity Framework</div>
                <div>• iso-27019: ISO/IEC 27019 Energy Sector</div>
                <div>• imo-ism-cyber: IMO/ISM Cyber Risk Management</div>
              </div>
            </div>
            
            <div className="flex space-x-2">
              <Button 
                className="flex-1"
                disabled={importControlsMutation.isPending || importMappingsMutation.isPending}
                onClick={async () => {
                  try {
                    // Import controls first
                    if (controlsFileRef.current?.files?.[0]) {
                      await importControlsMutation.mutateAsync(controlsFileRef.current.files[0]);
                    }
                    
                    // Then import mappings
                    if (mappingsFileRef.current?.files?.[0]) {
                      await importMappingsMutation.mutateAsync(mappingsFileRef.current.files[0]);
                    }
                    
                    if (!controlsFileRef.current?.files?.[0] && !mappingsFileRef.current?.files?.[0]) {
                      toast({
                        title: "No files selected",
                        description: "Please select at least one CSV file to import",
                        variant: "destructive",
                      });
                    }
                  } catch (error) {
                    // Error handled by mutation onError
                  }
                }}
              >
                {importControlsMutation.isPending || importMappingsMutation.isPending ? "Importing..." : "Import Files"}
              </Button>
              <Button variant="outline" onClick={() => setShowImportDialog(false)}>
                Cancel
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
