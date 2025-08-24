import { useState } from "react";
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
import { Book, CheckCircle, Clock, XCircle, FileText, Upload } from "lucide-react";
import { CONTROL_STATUSES } from "@/lib/constants";

export default function Frameworks() {
  const { canEngineer } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [selectedFramework, setSelectedFramework] = useState<string>("");
  const [editingControl, setEditingControl] = useState<any>(null);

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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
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
      <div>
        <h1 className="text-2xl font-bold text-gray-900" data-testid="page-title">
          Frameworks & Controls
        </h1>
        <p className="text-gray-600">
          Manage compliance frameworks and security controls
        </p>
      </div>

      {/* Framework Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {frameworks?.map((framework: any) => {
          const frameworkControls = controls?.filter((c: any) => c.framework_id === framework.id) || [];
          const compliance = calculateCompliance(frameworkControls);
          
          return (
            <Card 
              key={framework.id} 
              className={`cursor-pointer transition-all ${selectedFramework === framework.id ? 'ring-2 ring-blue-500' : 'hover:shadow-md'}`}
              onClick={() => setSelectedFramework(framework.id)}
              data-testid={`framework-card-${framework.code}`}
            >
              <CardContent className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <Book className="h-8 w-8 text-blue-600" />
                  <Badge variant={compliance >= 80 ? "default" : compliance >= 60 ? "secondary" : "destructive"}>
                    {compliance}%
                  </Badge>
                </div>
                <h3 className="font-semibold text-gray-900 mb-2" data-testid={`framework-name-${framework.code}`}>
                  {framework.name}
                </h3>
                <p className="text-sm text-gray-600 mb-4">{framework.description}</p>
                <Progress value={compliance} className="h-2" />
                <p className="text-xs text-gray-500 mt-2">
                  {frameworkControls.filter((c: any) => c.status === 'implemented').length} of {frameworkControls.length} controls
                </p>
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
    </div>
  );
}
