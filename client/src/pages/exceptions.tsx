import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { AlertTriangle, Plus, Clock, CheckCircle, XCircle, FileText } from "lucide-react";

type PolicyException = {
  id: string;
  site_id: string;
  control_id?: string;
  policy_name: string;
  exception_type: 'temporary' | 'permanent' | 'risk_accepted';
  justification: string;
  approved_by?: string;
  expiry_date?: string;
  status: 'pending' | 'approved' | 'rejected' | 'expired';
  created_at: string;
  updated_at: string;
  risk_level: 'low' | 'medium' | 'high' | 'critical';
};

type Site = {
  id: string;
  name: string;
};

type Control = {
  id: string;
  name: string;
  description: string;
};

export default function ExceptionsPage() {
  const [showForm, setShowForm] = useState(false);
  const [selectedSiteId, setSelectedSiteId] = useState<string>("all");
  const [formData, setFormData] = useState({
    policy_name: "",
    exception_type: "temporary" as const,
    justification: "",
    expiry_date: "",
    risk_level: "medium" as const,
  });
  
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Fetch sites for dropdown
  const { data: sites = [] } = useQuery<Site[]>({
    queryKey: ["/api/sites"],
  });

  // Fetch exceptions - for now, we'll use a placeholder as the API doesn't exist yet
  const { data: exceptions = [], isLoading } = useQuery<PolicyException[]>({
    queryKey: ["/api/exceptions", selectedSiteId],
    queryFn: () => {
      // Placeholder - would be real API call
      return Promise.resolve([]);
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      // Placeholder - would be real API call
      return Promise.resolve({ id: Date.now().toString(), ...data });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/exceptions"] });
      setShowForm(false);
      setFormData({
        policy_name: "",
        exception_type: "temporary",
        justification: "",
        expiry_date: "",
        risk_level: "medium",
      });
      toast({
        title: "Success",
        description: "Policy exception created successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to create policy exception",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = () => {
    if (!formData.policy_name || !formData.justification || !selectedSiteId || selectedSiteId === "all") {
      toast({
        title: "Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    createMutation.mutate({
      ...formData,
      site_id: selectedSiteId,
    });
  };

  const getStatusBadge = (status: string) => {
    const variants = {
      pending: { variant: "secondary" as const, label: "Pending", icon: Clock },
      approved: { variant: "default" as const, label: "Approved", icon: CheckCircle },
      rejected: { variant: "destructive" as const, label: "Rejected", icon: XCircle },
      expired: { variant: "outline" as const, label: "Expired", icon: XCircle }
    };
    return variants[status as keyof typeof variants] || variants.pending;
  };

  const getRiskBadge = (risk: string) => {
    const variants = {
      low: { variant: "outline" as const, className: "border-green-500 text-green-700" },
      medium: { variant: "outline" as const, className: "border-yellow-500 text-yellow-700" },
      high: { variant: "outline" as const, className: "border-orange-500 text-orange-700" },
      critical: { variant: "destructive" as const, className: "" }
    };
    return variants[risk as keyof typeof variants] || variants.medium;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  return (
    <div className="p-6 space-y-6" data-testid="exceptions-page">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <AlertTriangle className="h-8 w-8 text-orange-600" />
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Policy Exceptions</h1>
            <p className="text-gray-600">Manage temporary and permanent policy exceptions</p>
          </div>
        </div>
        <Button 
          onClick={() => setShowForm(!showForm)}
          data-testid="button-new-exception"
        >
          <Plus className="h-4 w-4 mr-2" />
          New Exception
        </Button>
      </div>

      {/* Site Filter */}
      <Card>
        <CardContent className="pt-6">
          <div className="w-64">
            <Label htmlFor="site-filter">Filter by Site</Label>
            <Select value={selectedSiteId} onValueChange={setSelectedSiteId}>
              <SelectTrigger id="site-filter" data-testid="select-site-filter">
                <SelectValue placeholder="All sites" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All sites</SelectItem>
                {sites.map((site) => (
                  <SelectItem key={site.id} value={site.id}>
                    {site.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Create Form */}
      {showForm && (
        <Card>
          <CardHeader>
            <CardTitle>Create Policy Exception</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="site-select">Site *</Label>
                <Select value={selectedSiteId} onValueChange={setSelectedSiteId}>
                  <SelectTrigger id="site-select" data-testid="select-exception-site">
                    <SelectValue placeholder="Select site" />
                  </SelectTrigger>
                  <SelectContent>
                    {sites.map((site) => (
                      <SelectItem key={site.id} value={site.id}>
                        {site.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="policy-name">Policy/Control Name *</Label>
                <Input
                  id="policy-name"
                  value={formData.policy_name}
                  onChange={(e) => setFormData(prev => ({ ...prev, policy_name: e.target.value }))}
                  placeholder="e.g., Multi-Factor Authentication"
                  data-testid="input-policy-name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="exception-type">Exception Type</Label>
                <Select value={formData.exception_type} onValueChange={(value: any) => setFormData(prev => ({ ...prev, exception_type: value }))}>
                  <SelectTrigger id="exception-type" data-testid="select-exception-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="temporary">Temporary</SelectItem>
                    <SelectItem value="permanent">Permanent</SelectItem>
                    <SelectItem value="risk_accepted">Risk Accepted</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="risk-level">Risk Level</Label>
                <Select value={formData.risk_level} onValueChange={(value: any) => setFormData(prev => ({ ...prev, risk_level: value }))}>
                  <SelectTrigger id="risk-level" data-testid="select-risk-level">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="critical">Critical</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              {formData.exception_type === 'temporary' && (
                <div className="space-y-2">
                  <Label htmlFor="expiry-date">Expiry Date</Label>
                  <Input
                    id="expiry-date"
                    type="date"
                    value={formData.expiry_date}
                    onChange={(e) => setFormData(prev => ({ ...prev, expiry_date: e.target.value }))}
                    data-testid="input-expiry-date"
                  />
                </div>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="justification">Business Justification *</Label>
              <Textarea
                id="justification"
                value={formData.justification}
                onChange={(e) => setFormData(prev => ({ ...prev, justification: e.target.value }))}
                placeholder="Provide detailed justification for this exception..."
                rows={4}
                data-testid="textarea-justification"
              />
            </div>
            <div className="flex space-x-2">
              <Button
                onClick={handleSubmit}
                disabled={createMutation.isPending}
                data-testid="button-submit-exception"
              >
                {createMutation.isPending ? "Creating..." : "Create Exception"}
              </Button>
              <Button
                variant="outline"
                onClick={() => setShowForm(false)}
                data-testid="button-cancel-exception"
              >
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Exceptions List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <FileText className="h-5 w-5" />
            <span>Policy Exceptions</span>
            {exceptions.length > 0 && (
              <Badge variant="secondary" className="ml-2">
                {exceptions.length} exception{exceptions.length !== 1 ? 's' : ''}
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-gray-500">Loading exceptions...</div>
          ) : exceptions.length === 0 ? (
            <div className="text-center py-8 text-gray-500" data-testid="no-exceptions">
              No policy exceptions found.
              {!showForm && (
                <div className="mt-2">
                  <Button 
                    variant="outline" 
                    onClick={() => setShowForm(true)}
                    data-testid="button-create-first-exception"
                  >
                    Create your first exception
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Policy/Control</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Risk Level</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Expiry</TableHead>
                    <TableHead>Justification</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {exceptions.map((exception) => {
                    const status = getStatusBadge(exception.status);
                    const risk = getRiskBadge(exception.risk_level);
                    const StatusIcon = status.icon;
                    
                    return (
                      <TableRow key={exception.id} data-testid={`exception-row-${exception.id}`}>
                        <TableCell className="font-medium">
                          {exception.policy_name}
                        </TableCell>
                        <TableCell>
                          <span className="capitalize">{exception.exception_type.replace('_', ' ')}</span>
                        </TableCell>
                        <TableCell>
                          <Badge {...risk} className={risk.className}>
                            {exception.risk_level.toUpperCase()}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center space-x-1">
                            <StatusIcon className="h-4 w-4" />
                            <Badge {...status}>
                              {status.label}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell>
                          {exception.expiry_date ? formatDate(exception.expiry_date) : 'N/A'}
                        </TableCell>
                        <TableCell className="max-w-xs">
                          <div className="truncate" title={exception.justification}>
                            {exception.justification}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="outline"
                            size="sm"
                            data-testid={`button-view-${exception.id}`}
                          >
                            View
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}