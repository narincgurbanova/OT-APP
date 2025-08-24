import { useState } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Flame, 
  Plus, 
  Search, 
  Clock,
  Shield,
  Target,
  Zap,
  RefreshCw,
  BookOpen,
  FileText,
  Link
} from "lucide-react";
import { INCIDENT_PHASES, SEVERITY_LEVELS } from "@/lib/constants";

export default function Incidents() {
  const { canWrite } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSite, setSelectedSite] = useState<string>("all");
  const [selectedPhase, setSelectedPhase] = useState<string>("all");
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [selectedIncident, setSelectedIncident] = useState<any>(null);
  const [newIncident, setNewIncident] = useState({
    title: "",
    site_id: "",
    severity: "medium",
    phase: "detect",
    timeline: "[]",
    linked_event_ids: "[]",
    artifacts: "[]",
    assignee: ""
  });

  // Fetch incidents
  const { data: incidents, isLoading: incidentsLoading } = useQuery({
    queryKey: ["/api/incidents", selectedSite],
    queryFn: async () => {
      const url = selectedSite !== "all" ? `/api/incidents?site_id=${selectedSite}` : "/api/incidents";
      const response = await authService.fetchWithAuth(url);
      if (!response.ok) throw new Error("Failed to fetch incidents");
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

  // Fetch events for linking
  const { data: events } = useQuery({
    queryKey: ["/api/events"],
    queryFn: async () => {
      const response = await authService.fetchWithAuth("/api/events?limit=100");
      if (!response.ok) throw new Error("Failed to fetch events");
      return response.json();
    },
  });

  // Create incident mutation
  const createIncidentMutation = useMutation({
    mutationFn: async (incidentData: any) => {
      const response = await authService.fetchWithAuth("/api/incidents", {
        method: "POST",
        body: JSON.stringify(incidentData),
      });
      if (!response.ok) throw new Error("Failed to create incident");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/incidents"] });
      toast({
        title: "Incident created",
        description: "New incident has been created successfully",
      });
      setShowCreateDialog(false);
      setNewIncident({
        title: "",
        site_id: "",
        severity: "medium",
        phase: "detect",
        timeline: "[]",
        linked_event_ids: "[]",
        artifacts: "[]",
        assignee: ""
      });
    },
    onError: (error) => {
      toast({
        title: "Creation failed",
        description: error instanceof Error ? error.message : "Failed to create incident",
        variant: "destructive",
      });
    },
  });

  // Update incident mutation
  const updateIncidentMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: any }) => {
      const response = await authService.fetchWithAuth(`/api/incidents/${id}`, {
        method: "PUT",
        body: JSON.stringify(updates),
      });
      if (!response.ok) throw new Error("Failed to update incident");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/incidents"] });
      toast({
        title: "Incident updated",
        description: "Incident has been updated successfully",
      });
    },
    onError: (error) => {
      toast({
        title: "Update failed",
        description: error instanceof Error ? error.message : "Failed to update incident",
        variant: "destructive",
      });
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
      open: "destructive",
      investigating: "default",
      contained: "secondary",
      resolved: "outline"
    } as const;
    return variants[status as keyof typeof variants] || "outline";
  };

  const getPhaseBadge = (phase: string) => {
    const variants = {
      detect: "destructive",
      triage: "secondary",
      contain: "default",
      eradicate: "default",
      recover: "default",
      lessons: "outline"
    } as const;
    return variants[phase as keyof typeof variants] || "outline";
  };

  const getPhaseIcon = (phase: string) => {
    const icons = {
      detect: Target,
      triage: Search,
      contain: Shield,
      eradicate: Zap,
      recover: RefreshCw,
      lessons: BookOpen
    };
    return icons[phase as keyof typeof icons] || Target;
  };

  const handleCreateIncident = () => {
    createIncidentMutation.mutate(newIncident);
  };

  const handlePhaseChange = (incident: any, newPhase: string) => {
    updateIncidentMutation.mutate({
      id: incident.id,
      updates: { phase: newPhase }
    });
  };

  // Filter incidents
  const filteredIncidents = incidents?.filter((incident: any) => {
    const matchesSearch = incident.title.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSite = selectedSite === "all" || incident.site_id === selectedSite;
    const matchesPhase = selectedPhase === "all" || incident.phase === selectedPhase;
    
    return matchesSearch && matchesSite && matchesPhase;
  }) || [];

  // Incident statistics
  const incidentStats = incidents ? {
    total: incidents.length,
    open: incidents.filter((i: any) => i.status === 'open').length,
    investigating: incidents.filter((i: any) => i.status === 'investigating').length,
    contained: incidents.filter((i: any) => i.status === 'contained').length,
    resolved: incidents.filter((i: any) => i.status === 'resolved').length,
    critical: incidents.filter((i: any) => i.severity === 'critical').length
  } : { total: 0, open: 0, investigating: 0, contained: 0, resolved: 0, critical: 0 };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900" data-testid="page-title">
            Incident Management
          </h1>
          <p className="text-gray-600">
            Manage security incidents through the complete response lifecycle
          </p>
        </div>
        {canWrite() && (
          <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
            <DialogTrigger asChild>
              <Button data-testid="button-create-incident">
                <Plus className="w-4 h-4 mr-2" />
                Create Incident
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Create New Incident</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label htmlFor="title">Incident Title</Label>
                  <Input
                    id="title"
                    value={newIncident.title}
                    onChange={(e) => setNewIncident(prev => ({ ...prev, title: e.target.value }))}
                    placeholder="Brief description of the incident"
                  />
                </div>
                
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="site">Site</Label>
                    <Select value={newIncident.site_id} onValueChange={(value) => setNewIncident(prev => ({ ...prev, site_id: value }))}>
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
                    <Label htmlFor="severity">Severity</Label>
                    <Select value={newIncident.severity} onValueChange={(value) => setNewIncident(prev => ({ ...prev, severity: value }))}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={SEVERITY_LEVELS.LOW}>Low</SelectItem>
                        <SelectItem value={SEVERITY_LEVELS.MEDIUM}>Medium</SelectItem>
                        <SelectItem value={SEVERITY_LEVELS.HIGH}>High</SelectItem>
                        <SelectItem value={SEVERITY_LEVELS.CRITICAL}>Critical</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div>
                  <Label htmlFor="assignee">Assignee</Label>
                  <Input
                    id="assignee"
                    value={newIncident.assignee}
                    onChange={(e) => setNewIncident(prev => ({ ...prev, assignee: e.target.value }))}
                    placeholder="Incident response lead"
                  />
                </div>

                <div className="flex justify-end space-x-2">
                  <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleCreateIncident} disabled={createIncidentMutation.isPending}>
                    {createIncidentMutation.isPending ? "Creating..." : "Create Incident"}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Incident Statistics */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-gray-900" data-testid="stat-total-incidents">
              {incidentStats.total}
            </p>
            <p className="text-sm text-gray-600">Total</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-red-600" data-testid="stat-open-incidents">
              {incidentStats.open}
            </p>
            <p className="text-sm text-gray-600">Open</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-blue-600" data-testid="stat-investigating-incidents">
              {incidentStats.investigating}
            </p>
            <p className="text-sm text-gray-600">Investigating</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-amber-600" data-testid="stat-contained-incidents">
              {incidentStats.contained}
            </p>
            <p className="text-sm text-gray-600">Contained</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-green-600" data-testid="stat-resolved-incidents">
              {incidentStats.resolved}
            </p>
            <p className="text-sm text-gray-600">Resolved</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-red-500" data-testid="stat-critical-incidents">
              {incidentStats.critical}
            </p>
            <p className="text-sm text-gray-600">Critical</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex items-center space-x-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search incidents..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
                data-testid="input-search-incidents"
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
            <Select value={selectedPhase} onValueChange={setSelectedPhase}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Select phase" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Phases</SelectItem>
                <SelectItem value={INCIDENT_PHASES.DETECT}>Detect</SelectItem>
                <SelectItem value={INCIDENT_PHASES.TRIAGE}>Triage</SelectItem>
                <SelectItem value={INCIDENT_PHASES.CONTAIN}>Contain</SelectItem>
                <SelectItem value={INCIDENT_PHASES.ERADICATE}>Eradicate</SelectItem>
                <SelectItem value={INCIDENT_PHASES.RECOVER}>Recover</SelectItem>
                <SelectItem value={INCIDENT_PHASES.LESSONS}>Lessons</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Incidents Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Flame className="h-5 w-5" />
            <span>Active Incidents ({filteredIncidents.length})</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {incidentsLoading ? (
            <div className="space-y-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center space-x-4 p-4 border rounded">
                  <Skeleton className="w-10 h-10 rounded" />
                  <div className="flex-1">
                    <Skeleton className="h-4 w-64 mb-2" />
                    <Skeleton className="h-3 w-48" />
                  </div>
                  <Skeleton className="w-16 h-6 rounded-full" />
                  <Skeleton className="w-20 h-6 rounded-full" />
                </div>
              ))}
            </div>
          ) : filteredIncidents.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Incident</TableHead>
                  <TableHead>Site</TableHead>
                  <TableHead>Severity</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Phase</TableHead>
                  <TableHead>Assignee</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredIncidents.map((incident: any) => {
                  const site = sites?.find((s: any) => s.id === incident.site_id);
                  const PhaseIcon = getPhaseIcon(incident.phase);
                  
                  return (
                    <TableRow key={incident.id} className="hover:bg-gray-50">
                      <TableCell>
                        <div className="flex items-center space-x-3">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                            incident.severity === 'critical' 
                              ? 'bg-red-100' 
                              : incident.severity === 'high'
                              ? 'bg-orange-100'
                              : incident.severity === 'medium'
                              ? 'bg-amber-100'
                              : 'bg-blue-100'
                          }`}>
                            <Flame className={`w-4 h-4 ${
                              incident.severity === 'critical' 
                                ? 'text-red-600' 
                                : incident.severity === 'high'
                                ? 'text-orange-600'
                                : incident.severity === 'medium'
                                ? 'text-amber-600'
                                : 'text-blue-600'
                            }`} />
                          </div>
                          <div>
                            <p className="font-medium text-gray-900" data-testid={`incident-title-${incident.id}`}>
                              {incident.title}
                            </p>
                            <p className="text-sm text-gray-500">
                              #{incident.id.substring(0, 8)}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm">{site?.name || 'Unknown'}</span>
                      </TableCell>
                      <TableCell>
                        <Badge variant={getSeverityBadge(incident.severity)} data-testid={`incident-severity-${incident.id}`}>
                          {incident.severity}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={getStatusBadge(incident.status)} data-testid={`incident-status-${incident.id}`}>
                          {incident.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center space-x-2">
                          <PhaseIcon className="w-4 h-4 text-gray-600" />
                          <Badge variant={getPhaseBadge(incident.phase)} data-testid={`incident-phase-${incident.id}`}>
                            {incident.phase}
                          </Badge>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm">{incident.assignee || 'Unassigned'}</span>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-gray-500">
                          {new Date(incident.created_at).toLocaleDateString()}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex space-x-1">
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => setSelectedIncident(incident)}
                            data-testid={`button-view-incident-${incident.id}`}
                          >
                            View
                          </Button>
                          {canWrite() && incident.status !== 'resolved' && (
                            <Select
                              value={incident.phase}
                              onValueChange={(value) => handlePhaseChange(incident, value)}
                            >
                              <SelectTrigger className="w-28 h-8">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value={INCIDENT_PHASES.DETECT}>Detect</SelectItem>
                                <SelectItem value={INCIDENT_PHASES.TRIAGE}>Triage</SelectItem>
                                <SelectItem value={INCIDENT_PHASES.CONTAIN}>Contain</SelectItem>
                                <SelectItem value={INCIDENT_PHASES.ERADICATE}>Eradicate</SelectItem>
                                <SelectItem value={INCIDENT_PHASES.RECOVER}>Recover</SelectItem>
                                <SelectItem value={INCIDENT_PHASES.LESSONS}>Lessons</SelectItem>
                              </SelectContent>
                            </Select>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-8 text-gray-500">
              <Flame className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No incidents found</p>
              {searchTerm && (
                <p className="text-sm">Try adjusting your search criteria</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Incident Response Lifecycle Board */}
      <Card>
        <CardHeader>
          <CardTitle>Incident Response Lifecycle</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-6 gap-4">
            {Object.values(INCIDENT_PHASES).map((phase) => {
              const phaseIncidents = filteredIncidents.filter((i: any) => i.phase === phase);
              const PhaseIcon = getPhaseIcon(phase);
              
              return (
                <div key={phase} className="space-y-2">
                  <div className="flex items-center space-x-2 p-3 bg-gray-50 rounded-lg">
                    <PhaseIcon className="w-4 h-4 text-gray-600" />
                    <span className="text-sm font-medium capitalize">{phase}</span>
                    <Badge variant="outline" className="ml-auto">
                      {phaseIncidents.length}
                    </Badge>
                  </div>
                  <div className="space-y-2">
                    {phaseIncidents.slice(0, 3).map((incident: any) => (
                      <div 
                        key={incident.id} 
                        className="p-2 border rounded text-xs bg-white hover:bg-gray-50 cursor-pointer"
                        onClick={() => setSelectedIncident(incident)}
                      >
                        <p className="font-medium truncate">{incident.title}</p>
                        <div className="flex items-center justify-between mt-1">
                          <Badge variant={getSeverityBadge(incident.severity)} className="text-xs">
                            {incident.severity}
                          </Badge>
                          <span className="text-gray-500">
                            {incident.id.substring(0, 6)}
                          </span>
                        </div>
                      </div>
                    ))}
                    {phaseIncidents.length > 3 && (
                      <p className="text-xs text-gray-500 text-center">
                        +{phaseIncidents.length - 3} more
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Incident Details Dialog */}
      <Dialog open={!!selectedIncident} onOpenChange={() => setSelectedIncident(null)}>
        <DialogContent className="max-w-4xl" data-testid="incident-details-modal">
          <DialogHeader>
            <DialogTitle>Incident Details</DialogTitle>
          </DialogHeader>
          {selectedIncident && (
            <Tabs defaultValue="overview" className="w-full">
              <TabsList>
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="timeline">Timeline</TabsTrigger>
                <TabsTrigger value="artifacts">Artifacts</TabsTrigger>
                <TabsTrigger value="events">Linked Events</TabsTrigger>
              </TabsList>
              
              <TabsContent value="overview" className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-sm font-medium">Incident ID</Label>
                    <p className="text-sm text-gray-600">{selectedIncident.id}</p>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Created</Label>
                    <p className="text-sm text-gray-600">
                      {new Date(selectedIncident.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
                
                <div>
                  <Label className="text-sm font-medium">Title</Label>
                  <p className="text-sm text-gray-600 mt-1">{selectedIncident.title}</p>
                </div>
                
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label className="text-sm font-medium">Severity</Label>
                    <div className="mt-1">
                      <Badge variant={getSeverityBadge(selectedIncident.severity)}>
                        {selectedIncident.severity}
                      </Badge>
                    </div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Status</Label>
                    <div className="mt-1">
                      <Badge variant={getStatusBadge(selectedIncident.status)}>
                        {selectedIncident.status}
                      </Badge>
                    </div>
                  </div>
                  <div>
                    <Label className="text-sm font-medium">Phase</Label>
                    <div className="mt-1">
                      <Badge variant={getPhaseBadge(selectedIncident.phase)}>
                        {selectedIncident.phase}
                      </Badge>
                    </div>
                  </div>
                </div>
                
                <div>
                  <Label className="text-sm font-medium">Assignee</Label>
                  <p className="text-sm text-gray-600 mt-1">{selectedIncident.assignee || 'Unassigned'}</p>
                </div>
              </TabsContent>
              
              <TabsContent value="timeline" className="space-y-4">
                <div className="text-center py-8 text-gray-500">
                  <Clock className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Timeline functionality will be implemented</p>
                  <p className="text-sm">Track incident response activities and milestones</p>
                </div>
              </TabsContent>
              
              <TabsContent value="artifacts" className="space-y-4">
                <div className="text-center py-8 text-gray-500">
                  <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Artifact management will be implemented</p>
                  <p className="text-sm">Attach evidence, screenshots, and documentation</p>
                </div>
              </TabsContent>
              
              <TabsContent value="events" className="space-y-4">
                <div className="text-center py-8 text-gray-500">
                  <Link className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Event linking will be implemented</p>
                  <p className="text-sm">Connect related security events to this incident</p>
                </div>
              </TabsContent>
            </Tabs>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
