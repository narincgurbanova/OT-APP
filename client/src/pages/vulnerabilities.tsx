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
  Bug, 
  Search,
  Filter,
  Upload,
  Download,
  MoreHorizontal,
  AlertTriangle,
  CheckCircle,
  Clock,
  XCircle
} from "lucide-react";

type Vulnerability = {
  id: string;
  asset_id: string;
  cve_id?: string;
  title: string;
  description: string;
  severity: "Critical" | "High" | "Medium" | "Low" | "Info";
  cvss_score?: number;
  discovered_at: string;
  status: "Open" | "In Progress" | "Deferred" | "Resolved";
  source?: string;
  asset?: {
    id: string;
    name: string;
    site_id: string;
    site?: {
      name: string;
    };
  };
};

export default function VulnerabilitiesPage() {
  const { canWrite } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSite, setSelectedSite] = useState<string>("all");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [selectedSeverity, setSelectedSeverity] = useState<string>("all");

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

  // Fetch vulnerabilities
  const { data: vulnerabilities, isLoading } = useQuery<Vulnerability[]>({
    queryKey: ["/api/vulnerabilities", selectedSite],
    queryFn: async () => {
      const url = selectedSite !== "all" ? `/api/vulnerabilities?site_id=${selectedSite}` : "/api/vulnerabilities";
      const response = await fetch(url, {
        credentials: "include",
        headers: { "Content-Type": "application/json" }
      });
      if (!response.ok) throw new Error("Failed to fetch vulnerabilities");
      return response.json();
    },
  });

  // Update vulnerability status mutation
  const updateStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      return apiRequest(`/api/vulnerabilities/${id}`, "PUT", { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/vulnerabilities"] });
      toast({
        title: "Status updated",
        description: "Vulnerability status has been updated successfully",
      });
    },
    onError: (error) => {
      toast({
        title: "Update failed",
        description: error instanceof Error ? error.message : "Failed to update vulnerability status",
        variant: "destructive",
      });
    },
  });

  const getSeverityBadge = (severity: string) => {
    const variants = {
      Critical: "destructive",
      High: "destructive", 
      Medium: "secondary",
      Low: "outline",
      Info: "outline"
    } as const;
    return variants[severity as keyof typeof variants] || "outline";
  };

  const getStatusBadge = (status: string) => {
    const config = {
      "Open": { variant: "destructive" as const, icon: AlertTriangle },
      "In Progress": { variant: "secondary" as const, icon: Clock },
      "Deferred": { variant: "outline" as const, icon: XCircle },
      "Resolved": { variant: "default" as const, icon: CheckCircle }
    };
    return config[status as keyof typeof config] || { variant: "outline" as const, icon: AlertTriangle };
  };

  const handleStatusUpdate = (id: string, status: string) => {
    updateStatusMutation.mutate({ id, status });
  };

  // Filter vulnerabilities
  const filteredVulnerabilities = vulnerabilities?.filter((vuln) => {
    const matchesSearch = 
      vuln.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      vuln.cve_id?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      vuln.asset?.name?.toLowerCase().includes(searchTerm.toLowerCase());
    
    const matchesStatus = selectedStatus === "all" || vuln.status === selectedStatus;
    const matchesSeverity = selectedSeverity === "all" || vuln.severity === selectedSeverity;
    const matchesSite = selectedSite === "all" || vuln.asset?.site_id === selectedSite;
    
    return matchesSearch && matchesStatus && matchesSeverity && matchesSite;
  }) || [];

  return (
    <div className="p-6 space-y-6" data-testid="vulnerabilities-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <Bug className="h-8 w-8 text-red-600" />
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Vulnerabilities</h1>
            <p className="text-gray-600">Manage and track security vulnerabilities across OT assets</p>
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
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <Label htmlFor="search">Search</Label>
              <div className="relative">
                <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                <Input
                  id="search"
                  placeholder="Search vulnerabilities..."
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
                  <SelectItem value="Open">Open</SelectItem>
                  <SelectItem value="In Progress">In Progress</SelectItem>
                  <SelectItem value="Deferred">Deferred</SelectItem>
                  <SelectItem value="Resolved">Resolved</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="severity-filter">Severity</Label>
              <Select value={selectedSeverity} onValueChange={setSelectedSeverity}>
                <SelectTrigger id="severity-filter" data-testid="select-severity-filter">
                  <SelectValue placeholder="All severities" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All severities</SelectItem>
                  <SelectItem value="Critical">Critical</SelectItem>
                  <SelectItem value="High">High</SelectItem>
                  <SelectItem value="Medium">Medium</SelectItem>
                  <SelectItem value="Low">Low</SelectItem>
                  <SelectItem value="Info">Info</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Vulnerabilities Table */}
      <Card>
        <CardHeader>
          <CardTitle>
            Vulnerabilities ({filteredVulnerabilities.length} total)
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
                    <TableHead>Asset</TableHead>
                    <TableHead>CVE/Title</TableHead>
                    <TableHead>Severity</TableHead>
                    <TableHead>CVSS Score</TableHead>
                    <TableHead>Discovered</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredVulnerabilities.map((vuln) => {
                    const statusConfig = getStatusBadge(vuln.status);
                    const StatusIcon = statusConfig.icon;
                    
                    return (
                      <TableRow key={vuln.id} data-testid={`vulnerability-row-${vuln.id}`}>
                        <TableCell>
                          <div>
                            <div className="font-medium">{vuln.asset?.name || 'Unknown Asset'}</div>
                            <div className="text-sm text-gray-500">
                              {vuln.asset?.site?.name || 'Unknown Site'}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div>
                            {vuln.cve_id && (
                              <div className="font-mono text-sm font-medium">{vuln.cve_id}</div>
                            )}
                            <div className="text-sm">{vuln.title}</div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={getSeverityBadge(vuln.severity)}>
                            {vuln.severity}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {vuln.cvss_score ? vuln.cvss_score.toFixed(1) : "N/A"}
                        </TableCell>
                        <TableCell>
                          {new Date(vuln.discovered_at).toLocaleDateString()}
                        </TableCell>
                        <TableCell>
                          <Badge variant={statusConfig.variant} className="flex items-center space-x-1 w-fit">
                            <StatusIcon className="h-3 w-3" />
                            <span>{vuln.status}</span>
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {canWrite() && (
                            <div className="flex space-x-1">
                              {vuln.status === "Open" && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleStatusUpdate(vuln.id, "In Progress")}
                                  disabled={updateStatusMutation.isPending}
                                  data-testid={`button-start-${vuln.id}`}
                                >
                                  Start
                                </Button>
                              )}
                              {(vuln.status === "Open" || vuln.status === "In Progress") && (
                                <>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleStatusUpdate(vuln.id, "Resolved")}
                                    disabled={updateStatusMutation.isPending}
                                    data-testid={`button-resolve-${vuln.id}`}
                                  >
                                    Resolve
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => handleStatusUpdate(vuln.id, "Deferred")}
                                    disabled={updateStatusMutation.isPending}
                                    data-testid={`button-defer-${vuln.id}`}
                                  >
                                    Defer
                                  </Button>
                                </>
                              )}
                              {vuln.status === "Resolved" && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleStatusUpdate(vuln.id, "Open")}
                                  disabled={updateStatusMutation.isPending}
                                  data-testid={`button-reopen-${vuln.id}`}
                                >
                                  Reopen
                                </Button>
                              )}
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {filteredVulnerabilities.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={7} className="text-center py-8 text-gray-500">
                        No vulnerabilities found matching your criteria.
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