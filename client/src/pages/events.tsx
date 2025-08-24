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
  Bell, 
  Plus, 
  Search, 
  Filter,
  AlertTriangle,
  CheckCircle,
  Clock,
  Eye,
  Settings,
  TrendingUp
} from "lucide-react";
import { EVENT_STATUSES, SEVERITY_LEVELS } from "@/lib/constants";

export default function Events() {
  const { canWrite } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSite, setSelectedSite] = useState<string>("all");
  const [selectedSeverity, setSelectedSeverity] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [showEventDialog, setShowEventDialog] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<any>(null);

  // Fetch events
  const { data: events, isLoading: eventsLoading } = useQuery({
    queryKey: ["/api/events", selectedSite],
    queryFn: async () => {
      const url = selectedSite !== "all" ? `/api/events?site_id=${selectedSite}&limit=100` : "/api/events?limit=100";
      const response = await authService.fetchWithAuth(url);
      if (!response.ok) throw new Error("Failed to fetch events");
      return response.json();
    },
    refetchInterval: 30000, // Refresh every 30 seconds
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

  // Fetch policies
  const { data: policies } = useQuery({
    queryKey: ["/api/policies"],
    queryFn: async () => {
      const response = await authService.fetchWithAuth("/api/policies");
      if (!response.ok) throw new Error("Failed to fetch policies");
      return response.json();
    },
  });

  // Update event mutation
  const updateEventMutation = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: any }) => {
      const response = await authService.fetchWithAuth(`/api/events/${id}`, {
        method: "PUT",
        body: JSON.stringify(updates),
      });
      if (!response.ok) throw new Error("Failed to update event");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/events"] });
      toast({
        title: "Event updated",
        description: "Event status has been updated successfully",
      });
      setShowEventDialog(false);
    },
    onError: (error) => {
      toast({
        title: "Update failed",
        description: error instanceof Error ? error.message : "Failed to update event",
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
      new: "destructive",
      acknowledged: "secondary",
      investigating: "default",
      resolved: "outline"
    } as const;
    return variants[status as keyof typeof variants] || "outline";
  };

  const getStatusIcon = (status: string) => {
    const icons = {
      new: AlertTriangle,
      acknowledged: Clock,
      investigating: Eye,
      resolved: CheckCircle
    };
    return icons[status as keyof typeof icons] || AlertTriangle;
  };

  const handleStatusChange = (event: any, newStatus: string) => {
    updateEventMutation.mutate({
      id: event.id,
      updates: { status: newStatus }
    });
  };

  // Filter events
  const filteredEvents = events?.filter((event: any) => {
    const matchesSearch = event.summary.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSeverity = selectedSeverity === "all" || event.severity === selectedSeverity;
    const matchesStatus = selectedStatus === "all" || event.status === selectedStatus;
    const matchesSite = selectedSite === "all" || event.site_id === selectedSite;
    
    return matchesSearch && matchesSeverity && matchesStatus && matchesSite;
  }) || [];

  // Event statistics
  const eventStats = events ? {
    total: events.length,
    new: events.filter((e: any) => e.status === 'new').length,
    investigating: events.filter((e: any) => e.status === 'investigating').length,
    resolved: events.filter((e: any) => e.status === 'resolved').length,
    critical: events.filter((e: any) => e.severity === 'critical').length,
    high: events.filter((e: any) => e.severity === 'high').length
  } : { total: 0, new: 0, investigating: 0, resolved: 0, critical: 0, high: 0 };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900" data-testid="page-title">
            Events & Policies
          </h1>
          <p className="text-gray-600">
            Monitor security events and manage detection policies
          </p>
        </div>
        <div className="flex space-x-2">
          <Button variant="outline" asChild>
            <a href="/policies" data-testid="button-manage-policies">
              <Settings className="w-4 h-4 mr-2" />
              Manage Policies
            </a>
          </Button>
        </div>
      </div>

      {/* Event Statistics */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-gray-900" data-testid="stat-total-events">
              {eventStats.total}
            </p>
            <p className="text-sm text-gray-600">Total Events</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-red-600" data-testid="stat-new-events">
              {eventStats.new}
            </p>
            <p className="text-sm text-gray-600">New</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-blue-600" data-testid="stat-investigating-events">
              {eventStats.investigating}
            </p>
            <p className="text-sm text-gray-600">Investigating</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-green-600" data-testid="stat-resolved-events">
              {eventStats.resolved}
            </p>
            <p className="text-sm text-gray-600">Resolved</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-red-500" data-testid="stat-critical-events">
              {eventStats.critical}
            </p>
            <p className="text-sm text-gray-600">Critical</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-orange-500" data-testid="stat-high-events">
              {eventStats.high}
            </p>
            <p className="text-sm text-gray-600">High</p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search events..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
                data-testid="input-search-events"
              />
            </div>
            <Select value={selectedSite} onValueChange={setSelectedSite}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="All Sites" />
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
            <Select value={selectedSeverity} onValueChange={setSelectedSeverity}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="All Severities" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Severities</SelectItem>
                <SelectItem value={SEVERITY_LEVELS.CRITICAL}>Critical</SelectItem>
                <SelectItem value={SEVERITY_LEVELS.HIGH}>High</SelectItem>
                <SelectItem value={SEVERITY_LEVELS.MEDIUM}>Medium</SelectItem>
                <SelectItem value={SEVERITY_LEVELS.LOW}>Low</SelectItem>
              </SelectContent>
            </Select>
            <Select value={selectedStatus} onValueChange={setSelectedStatus}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value={EVENT_STATUSES.NEW}>New</SelectItem>
                <SelectItem value={EVENT_STATUSES.ACKNOWLEDGED}>Acknowledged</SelectItem>
                <SelectItem value={EVENT_STATUSES.INVESTIGATING}>Investigating</SelectItem>
                <SelectItem value={EVENT_STATUSES.RESOLVED}>Resolved</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Events Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Bell className="h-5 w-5" />
            <span>Security Events ({filteredEvents.length})</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {eventsLoading ? (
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
          ) : filteredEvents.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Event</TableHead>
                  <TableHead>Site</TableHead>
                  <TableHead>Severity</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Policy</TableHead>
                  <TableHead>Occurred</TableHead>
                  <TableHead>Assignee</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEvents.map((event: any) => {
                  const site = sites?.find((s: any) => s.id === event.site_id);
                  const policy = policies?.find((p: any) => p.id === event.policy_id);
                  const StatusIcon = getStatusIcon(event.status);
                  
                  return (
                    <TableRow key={event.id} className="hover:bg-gray-50">
                      <TableCell>
                        <div className="flex items-center space-x-3">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                            event.severity === 'critical' || event.severity === 'high' 
                              ? 'bg-red-100' 
                              : event.severity === 'medium' 
                              ? 'bg-amber-100' 
                              : 'bg-blue-100'
                          }`}>
                            <StatusIcon className={`w-4 h-4 ${
                              event.severity === 'critical' || event.severity === 'high' 
                                ? 'text-red-600' 
                                : event.severity === 'medium' 
                                ? 'text-amber-600' 
                                : 'text-blue-600'
                            }`} />
                          </div>
                          <div>
                            <p className="font-medium text-gray-900" data-testid={`event-summary-${event.id}`}>
                              {event.summary}
                            </p>
                            <p className="text-sm text-gray-500">
                              ID: {event.id.substring(0, 8)}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm">{site?.name || 'Unknown'}</span>
                      </TableCell>
                      <TableCell>
                        <Badge variant={getSeverityBadge(event.severity)} data-testid={`event-severity-${event.id}`}>
                          {event.severity}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={getStatusBadge(event.status)} data-testid={`event-status-${event.id}`}>
                          {event.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-gray-600">
                          {policy?.name || 'Manual'}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-gray-500">
                          {new Date(event.occurred_at).toLocaleString()}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm">{event.assignee || 'Unassigned'}</span>
                      </TableCell>
                      <TableCell>
                        <div className="flex space-x-1">
                          <Button 
                            variant="outline" 
                            size="sm"
                            onClick={() => {
                              setSelectedEvent(event);
                              setShowEventDialog(true);
                            }}
                            data-testid={`button-view-event-${event.id}`}
                          >
                            View
                          </Button>
                          {canWrite() && event.status !== 'resolved' && (
                            <Select
                              value={event.status}
                              onValueChange={(value) => handleStatusChange(event, value)}
                            >
                              <SelectTrigger className="w-32 h-8">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value={EVENT_STATUSES.NEW}>New</SelectItem>
                                <SelectItem value={EVENT_STATUSES.ACKNOWLEDGED}>Acknowledged</SelectItem>
                                <SelectItem value={EVENT_STATUSES.INVESTIGATING}>Investigating</SelectItem>
                                <SelectItem value={EVENT_STATUSES.RESOLVED}>Resolved</SelectItem>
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
              <Bell className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No events found</p>
              {searchTerm && (
                <p className="text-sm">Try adjusting your search criteria</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Event Details Dialog */}
      <Dialog open={showEventDialog} onOpenChange={setShowEventDialog}>
        <DialogContent className="max-w-2xl" data-testid="event-details-modal">
          <DialogHeader>
            <DialogTitle>Event Details</DialogTitle>
          </DialogHeader>
          {selectedEvent && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium">Event ID</Label>
                  <p className="text-sm text-gray-600">{selectedEvent.id}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">Occurred At</Label>
                  <p className="text-sm text-gray-600">
                    {new Date(selectedEvent.occurred_at).toLocaleString()}
                  </p>
                </div>
              </div>
              
              <div>
                <Label className="text-sm font-medium">Summary</Label>
                <p className="text-sm text-gray-600 mt-1">{selectedEvent.summary}</p>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium">Severity</Label>
                  <div className="mt-1">
                    <Badge variant={getSeverityBadge(selectedEvent.severity)}>
                      {selectedEvent.severity}
                    </Badge>
                  </div>
                </div>
                <div>
                  <Label className="text-sm font-medium">Status</Label>
                  <div className="mt-1">
                    <Badge variant={getStatusBadge(selectedEvent.status)}>
                      {selectedEvent.status}
                    </Badge>
                  </div>
                </div>
              </div>
              
              {selectedEvent.details && Object.keys(selectedEvent.details).length > 0 && (
                <div>
                  <Label className="text-sm font-medium">Details</Label>
                  <div className="mt-1 p-3 bg-gray-50 rounded border">
                    <pre className="text-xs text-gray-600 whitespace-pre-wrap">
                      {JSON.stringify(selectedEvent.details, null, 2)}
                    </pre>
                  </div>
                </div>
              )}
              
              {selectedEvent.resolver_comment && (
                <div>
                  <Label className="text-sm font-medium">Resolution Comment</Label>
                  <p className="text-sm text-gray-600 mt-1">{selectedEvent.resolver_comment}</p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
