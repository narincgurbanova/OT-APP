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
import { 
  AlertTriangle, 
  Plus, 
  TrendingUp, 
  TrendingDown, 
  Minus,
  Search,
  MoreHorizontal,
  Calendar
} from "lucide-react";
import { RISK_TREATMENTS, SECURITY_LEVELS } from "@/lib/constants";

export default function Risks() {
  const { canWrite } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedSite, setSelectedSite] = useState<string>("all");
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newRisk, setNewRisk] = useState({
    site_id: "",
    zone_id: "none",
    conduit_id: "",
    scenario: "",
    likelihood: 3,
    impact: 3,
    sl_target: "SL-2",
    treatment: "mitigate",
    owner: "",
    next_review_at: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  });

  // Fetch risks
  const { data: risks, isLoading: risksLoading } = useQuery({
    queryKey: ["/api/risks", selectedSite],
    queryFn: async () => {
      const url = selectedSite !== "all" ? `/api/risks?site_id=${selectedSite}` : "/api/risks";
      const response = await authService.fetchWithAuth(url);
      if (!response.ok) throw new Error("Failed to fetch risks");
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

  // Fetch zones
  const { data: zones } = useQuery({
    queryKey: ["/api/zones"],
    queryFn: async () => {
      const response = await authService.fetchWithAuth("/api/zones");
      if (!response.ok) throw new Error("Failed to fetch zones");
      return response.json();
    },
  });

  // Fetch conduits
  const { data: conduits } = useQuery({
    queryKey: ["/api/conduits"],
    queryFn: async () => {
      const response = await authService.fetchWithAuth("/api/conduits");
      if (!response.ok) throw new Error("Failed to fetch conduits");
      return response.json();
    },
  });

  // Fetch users for owner assignment
  const { data: users } = useQuery({
    queryKey: ["/api/users"],
    queryFn: async () => {
      const response = await authService.fetchWithAuth("/api/users");
      if (!response.ok) return []; // Non-admin users can't fetch users
      return response.json();
    },
  });

  // Create risk mutation
  const createRiskMutation = useMutation({
    mutationFn: async (riskData: any) => {
      // Calculate risk score
      const risk_score = riskData.likelihood * riskData.impact;
      const response = await authService.fetchWithAuth("/api/risks", {
        method: "POST",
        body: JSON.stringify({ ...riskData, risk_score }),
      });
      if (!response.ok) throw new Error("Failed to create risk");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/risks"] });
      toast({
        title: "Risk created",
        description: "New risk has been added to the register",
      });
      setShowCreateDialog(false);
      setNewRisk({
        site_id: "",
        zone_id: "none",
        conduit_id: "",
        scenario: "",
        likelihood: 3,
        impact: 3,
        sl_target: "SL-2",
        treatment: "mitigate",
        owner: "",
        next_review_at: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      });
    },
    onError: (error) => {
      toast({
        title: "Creation failed",
        description: error instanceof Error ? error.message : "Failed to create risk",
        variant: "destructive",
      });
    },
  });

  const handleCreateRisk = () => {
    createRiskMutation.mutate(newRisk);
  };

  const getRiskScoreBadge = (score: number) => {
    if (score >= 20) return { variant: "destructive" as const, label: "Critical", icon: TrendingUp };
    if (score >= 15) return { variant: "destructive" as const, label: "High", icon: TrendingUp };
    if (score >= 10) return { variant: "secondary" as const, label: "Medium", icon: Minus };
    return { variant: "outline" as const, label: "Low", icon: TrendingDown };
  };

  const getTreatmentBadge = (treatment: string) => {
    const variants = {
      accept: "outline",
      mitigate: "default",
      transfer: "secondary", 
      avoid: "destructive"
    } as const;
    return variants[treatment as keyof typeof variants] || "outline";
  };

  // Filter risks based on search term
  const filteredRisks = risks?.filter((risk: any) =>
    risk.scenario.toLowerCase().includes(searchTerm.toLowerCase()) ||
    risk.owner?.toLowerCase().includes(searchTerm.toLowerCase())
  ) || [];

  // Risk statistics
  const riskStats = risks ? {
    total: risks.length,
    critical: risks.filter((r: any) => r.risk_score >= 20).length,
    high: risks.filter((r: any) => r.risk_score >= 15 && r.risk_score < 20).length,
    medium: risks.filter((r: any) => r.risk_score >= 10 && r.risk_score < 15).length,
    low: risks.filter((r: any) => r.risk_score < 10).length,
    overdue: risks.filter((r: any) => new Date(r.next_review_at) < new Date()).length
  } : { total: 0, critical: 0, high: 0, medium: 0, low: 0, overdue: 0 };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900" data-testid="page-title">
            Risk Register
          </h1>
          <p className="text-gray-600">
            Manage operational technology risks and security scenarios
          </p>
        </div>
        {canWrite() && (
          <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
            <DialogTrigger asChild>
              <Button data-testid="button-create-risk">
                <Plus className="w-4 h-4 mr-2" />
                Add Risk
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Create New Risk</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="site">Site</Label>
                    <Select value={newRisk.site_id} onValueChange={(value) => setNewRisk(prev => ({ ...prev, site_id: value }))}>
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
                    <Label htmlFor="zone">Zone (Optional)</Label>
                    <Select value={newRisk.zone_id} onValueChange={(value) => setNewRisk(prev => ({ ...prev, zone_id: value }))}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select zone" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">No specific zone</SelectItem>
                        {zones?.filter((zone: any) => zone.site_id === newRisk.site_id).map((zone: any) => (
                          <SelectItem key={zone.id} value={zone.id}>
                            {zone.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                
                <div>
                  <Label htmlFor="scenario">Risk Scenario</Label>
                  <Textarea
                    id="scenario"
                    value={newRisk.scenario}
                    onChange={(e) => setNewRisk(prev => ({ ...prev, scenario: e.target.value }))}
                    placeholder="Describe the risk scenario in detail..."
                    rows={3}
                  />
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor="likelihood">Likelihood (1-5)</Label>
                    <Select value={newRisk.likelihood.toString()} onValueChange={(value) => setNewRisk(prev => ({ ...prev, likelihood: parseInt(value) }))}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">1 - Very Low</SelectItem>
                        <SelectItem value="2">2 - Low</SelectItem>
                        <SelectItem value="3">3 - Medium</SelectItem>
                        <SelectItem value="4">4 - High</SelectItem>
                        <SelectItem value="5">5 - Very High</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="impact">Impact (1-5)</Label>
                    <Select value={newRisk.impact.toString()} onValueChange={(value) => setNewRisk(prev => ({ ...prev, impact: parseInt(value) }))}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">1 - Negligible</SelectItem>
                        <SelectItem value="2">2 - Minor</SelectItem>
                        <SelectItem value="3">3 - Moderate</SelectItem>
                        <SelectItem value="4">4 - Major</SelectItem>
                        <SelectItem value="5">5 - Catastrophic</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Risk Score</Label>
                    <div className="h-10 flex items-center">
                      <Badge variant={getRiskScoreBadge(newRisk.likelihood * newRisk.impact).variant}>
                        {newRisk.likelihood * newRisk.impact}
                      </Badge>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="treatment">Treatment</Label>
                    <Select value={newRisk.treatment} onValueChange={(value) => setNewRisk(prev => ({ ...prev, treatment: value }))}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={RISK_TREATMENTS.ACCEPT}>Accept</SelectItem>
                        <SelectItem value={RISK_TREATMENTS.MITIGATE}>Mitigate</SelectItem>
                        <SelectItem value={RISK_TREATMENTS.TRANSFER}>Transfer</SelectItem>
                        <SelectItem value={RISK_TREATMENTS.AVOID}>Avoid</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="sl_target">Security Level Target</Label>
                    <Select value={newRisk.sl_target} onValueChange={(value) => setNewRisk(prev => ({ ...prev, sl_target: value }))}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={SECURITY_LEVELS['SL-1']}>SL-1</SelectItem>
                        <SelectItem value={SECURITY_LEVELS['SL-2']}>SL-2</SelectItem>
                        <SelectItem value={SECURITY_LEVELS['SL-3']}>SL-3</SelectItem>
                        <SelectItem value={SECURITY_LEVELS['SL-4']}>SL-4</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="owner">Risk Owner</Label>
                    <Input
                      id="owner"
                      value={newRisk.owner}
                      onChange={(e) => setNewRisk(prev => ({ ...prev, owner: e.target.value }))}
                      placeholder="Enter owner name or email"
                    />
                  </div>
                  <div>
                    <Label htmlFor="next_review">Next Review Date</Label>
                    <Input
                      id="next_review"
                      type="date"
                      value={newRisk.next_review_at}
                      onChange={(e) => setNewRisk(prev => ({ ...prev, next_review_at: e.target.value }))}
                    />
                  </div>
                </div>

                <div className="flex justify-end space-x-2">
                  <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleCreateRisk} disabled={createRiskMutation.isPending}>
                    {createRiskMutation.isPending ? "Creating..." : "Create Risk"}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Risk Statistics */}
      <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-gray-900" data-testid="stat-total-risks">
              {riskStats.total}
            </p>
            <p className="text-sm text-gray-600">Total Risks</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-red-600" data-testid="stat-critical-risks">
              {riskStats.critical}
            </p>
            <p className="text-sm text-gray-600">Critical</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-red-500" data-testid="stat-high-risks">
              {riskStats.high}
            </p>
            <p className="text-sm text-gray-600">High</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-amber-500" data-testid="stat-medium-risks">
              {riskStats.medium}
            </p>
            <p className="text-sm text-gray-600">Medium</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-green-500" data-testid="stat-low-risks">
              {riskStats.low}
            </p>
            <p className="text-sm text-gray-600">Low</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-orange-500" data-testid="stat-overdue-risks">
              {riskStats.overdue}
            </p>
            <p className="text-sm text-gray-600">Overdue</p>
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
                placeholder="Search risks..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
                data-testid="input-search-risks"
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
          </div>
        </CardContent>
      </Card>

      {/* Risks Table */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <AlertTriangle className="h-5 w-5" />
            <span>Risk Register ({filteredRisks.length} risks)</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {risksLoading ? (
            <div className="space-y-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center space-x-4 p-4 border rounded">
                  <Skeleton className="w-8 h-8 rounded" />
                  <div className="flex-1">
                    <Skeleton className="h-4 w-64 mb-2" />
                    <Skeleton className="h-3 w-48" />
                  </div>
                  <Skeleton className="w-16 h-6 rounded-full" />
                  <Skeleton className="w-20 h-6 rounded-full" />
                </div>
              ))}
            </div>
          ) : filteredRisks.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Risk Scenario</TableHead>
                  <TableHead>Site/Zone</TableHead>
                  <TableHead>L</TableHead>
                  <TableHead>I</TableHead>
                  <TableHead>Risk Score</TableHead>
                  <TableHead>Treatment</TableHead>
                  <TableHead>Owner</TableHead>
                  <TableHead>Next Review</TableHead>
                  <TableHead className="w-[50px]"></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredRisks.map((risk: any) => {
                  const site = sites?.find((s: any) => s.id === risk.site_id);
                  const zone = zones?.find((z: any) => z.id === risk.zone_id);
                  const riskInfo = getRiskScoreBadge(risk.risk_score);
                  const isOverdue = new Date(risk.next_review_at) < new Date();
                  
                  return (
                    <TableRow key={risk.id} className="hover:bg-gray-50">
                      <TableCell>
                        <div className="max-w-md">
                          <p className="font-medium text-gray-900" data-testid={`risk-scenario-${risk.id}`}>
                            {risk.scenario}
                          </p>
                          <p className="text-xs text-gray-500 mt-1">SL Target: {risk.sl_target}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="text-sm">{site?.name}</p>
                          {zone && <p className="text-xs text-gray-500">{zone.name}</p>}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="w-8 justify-center">
                          {risk.likelihood}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="w-8 justify-center">
                          {risk.impact}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={riskInfo.variant} data-testid={`risk-score-${risk.id}`}>
                          {risk.risk_score}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge variant={getTreatmentBadge(risk.treatment)} className="capitalize">
                          {risk.treatment}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm">{risk.owner || 'Unassigned'}</span>
                      </TableCell>
                      <TableCell>
                        <div className={`flex items-center space-x-1 ${isOverdue ? 'text-red-600' : 'text-gray-600'}`}>
                          <Calendar className="h-3 w-3" />
                          <span className="text-sm">
                            {new Date(risk.next_review_at).toLocaleDateString()}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Button variant="ghost" size="sm">
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-8 text-gray-500">
              <AlertTriangle className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No risks found</p>
              {searchTerm && (
                <p className="text-sm">Try adjusting your search criteria</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
