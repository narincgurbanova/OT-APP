import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { authService } from "@/lib/auth";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { 
  BarChart3, 
  FileText, 
  Download,
  Calendar,
  Building,
  Shield,
  TrendingUp,
  Users,
  Clock,
  Archive,
  Eye,
  Printer
} from "lucide-react";
import AuditPackModal from "@/components/audit-pack-modal";

export default function Reports() {
  const { canEngineer } = useAuth();
  const { toast } = useToast();
  const [selectedPeriod, setSelectedPeriod] = useState("last-30-days");
  const [selectedSites, setSelectedSites] = useState<string[]>([]);
  const [showAuditPackModal, setShowAuditPackModal] = useState(false);

  // Fetch sites
  const { data: sites } = useQuery({
    queryKey: ["/api/sites"],
    queryFn: async () => {
      const response = await authService.fetchWithAuth("/api/sites");
      if (!response.ok) throw new Error("Failed to fetch sites");
      return response.json();
    },
  });

  // Fetch KPI data for report preview
  const { data: kpiData } = useQuery({
    queryKey: ["/api/dashboard/kpi"],
    queryFn: async () => {
      const response = await authService.fetchWithAuth("/api/dashboard/kpi");
      if (!response.ok) return null;
      return response.json();
    },
  });

  const handleSiteToggle = (siteId: string, checked: boolean) => {
    setSelectedSites(prev => 
      checked 
        ? [...prev, siteId]
        : prev.filter(id => id !== siteId)
    );
  };

  const generateSampleReport = async (reportType: string) => {
    toast({
      title: "Report generation",
      description: `Generating ${reportType} report...`,
    });
    
    // Simulate report generation
    setTimeout(() => {
      toast({
        title: "Report ready",
        description: `${reportType} report has been generated successfully`,
      });
    }, 2000);
  };

  const reportTypes = [
    {
      id: "executive",
      title: "Executive Summary",
      description: "High-level overview of security posture and key metrics",
      icon: TrendingUp,
      color: "bg-blue-50 border-blue-200 text-blue-700",
      frequency: "Monthly",
      audience: "Executive Leadership"
    },
    {
      id: "compliance",
      title: "Compliance Report",
      description: "Framework compliance status and control coverage",
      icon: Shield,
      color: "bg-green-50 border-green-200 text-green-700",
      frequency: "Quarterly",
      audience: "Compliance Team"
    },
    {
      id: "operations",
      title: "Operations Report",
      description: "Operational metrics, incidents, and baseline monitoring",
      icon: BarChart3,
      color: "bg-amber-50 border-amber-200 text-amber-700",
      frequency: "Weekly",
      audience: "Security Operations"
    }
  ];

  const recentReports = [
    {
      id: "1",
      type: "Executive Summary",
      period: "November 2024",
      generated: "2024-12-01T10:30:00Z",
      size: "2.4 MB",
      status: "completed"
    },
    {
      id: "2", 
      type: "Compliance Report",
      period: "Q4 2024",
      generated: "2024-11-30T15:45:00Z",
      size: "4.1 MB",
      status: "completed"
    },
    {
      id: "3",
      type: "Operations Report", 
      period: "Week 48 2024",
      generated: "2024-11-29T09:15:00Z",
      size: "1.8 MB",
      status: "completed"
    }
  ];

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900" data-testid="page-title">
            Reports & Analytics
          </h1>
          <p className="text-gray-600">
            Generate compliance and operational security reports
          </p>
        </div>
        <div className="flex space-x-2">
          <Button 
            onClick={() => setShowAuditPackModal(true)}
            className="bg-blue-600 hover:bg-blue-700"
            data-testid="button-build-audit-pack"
          >
            <Archive className="w-4 h-4 mr-2" />
            Build Audit Pack
          </Button>
        </div>
      </div>

      <Tabs defaultValue="generate" className="w-full">
        <TabsList>
          <TabsTrigger value="generate">Generate Reports</TabsTrigger>
          <TabsTrigger value="history">Report History</TabsTrigger>
          <TabsTrigger value="templates">Templates</TabsTrigger>
          <TabsTrigger value="analytics">Analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="generate" className="space-y-6">
          {/* Report Configuration */}
          <Card>
            <CardHeader>
              <CardTitle>Report Configuration</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="period">Reporting Period</Label>
                  <Select value={selectedPeriod} onValueChange={setSelectedPeriod}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="last-7-days">Last 7 days</SelectItem>
                      <SelectItem value="last-30-days">Last 30 days</SelectItem>
                      <SelectItem value="last-90-days">Last 90 days</SelectItem>
                      <SelectItem value="last-year">Last year</SelectItem>
                      <SelectItem value="custom">Custom range</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Date Range</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <Input type="date" defaultValue="2024-11-01" />
                    <Input type="date" defaultValue="2024-12-01" />
                  </div>
                </div>
              </div>

              <div>
                <Label className="text-sm font-medium mb-2 block">Include Sites</Label>
                <div className="grid grid-cols-2 gap-2">
                  {sites?.map((site: any) => (
                    <div key={site.id} className="flex items-center space-x-2">
                      <Checkbox
                        id={`site-${site.id}`}
                        checked={selectedSites.includes(site.id)}
                        onCheckedChange={(checked) => handleSiteToggle(site.id, checked as boolean)}
                        data-testid={`checkbox-site-${site.name.toLowerCase().replace(/\s+/g, '-')}`}
                      />
                      <Label htmlFor={`site-${site.id}`} className="text-sm">
                        {site.name}
                      </Label>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Report Types */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {reportTypes.map((report) => {
              const Icon = report.icon;
              return (
                <Card key={report.id} className="hover:shadow-md transition-shadow">
                  <CardContent className="p-6">
                    <div className={`w-12 h-12 rounded-lg flex items-center justify-center mb-4 ${report.color}`}>
                      <Icon className="w-6 h-6" />
                    </div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-2" data-testid={`report-title-${report.id}`}>
                      {report.title}
                    </h3>
                    <p className="text-sm text-gray-600 mb-4">
                      {report.description}
                    </p>
                    <div className="space-y-2 mb-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-gray-500">Frequency:</span>
                        <Badge variant="outline">{report.frequency}</Badge>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-gray-500">Audience:</span>
                        <span className="text-gray-700">{report.audience}</span>
                      </div>
                    </div>
                    <div className="flex space-x-2">
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="flex-1"
                        onClick={() => generateSampleReport(report.title)}
                        data-testid={`button-preview-${report.id}`}
                      >
                        <Eye className="w-4 h-4 mr-2" />
                        Preview
                      </Button>
                      <Button 
                        size="sm" 
                        className="flex-1"
                        onClick={() => generateSampleReport(report.title)}
                        disabled={!canEngineer()}
                        data-testid={`button-generate-${report.id}`}
                      >
                        <Download className="w-4 h-4 mr-2" />
                        Generate
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Report Preview */}
          {kpiData && (
            <Card>
              <CardHeader>
                <CardTitle>Report Preview - Key Metrics</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div className="text-center p-4 border rounded-lg">
                    <Shield className="w-8 h-8 mx-auto mb-2 text-blue-600" />
                    <p className="text-2xl font-bold text-gray-900">SL-2</p>
                    <p className="text-sm text-gray-600">Security Level</p>
                  </div>
                  <div className="text-center p-4 border rounded-lg">
                    <TrendingUp className="w-8 h-8 mx-auto mb-2 text-green-600" />
                    <p className="text-2xl font-bold text-gray-900">87%</p>
                    <p className="text-sm text-gray-600">Compliance Score</p>
                  </div>
                  <div className="text-center p-4 border rounded-lg">
                    <BarChart3 className="w-8 h-8 mx-auto mb-2 text-amber-600" />
                    <p className="text-2xl font-bold text-gray-900">1,247</p>
                    <p className="text-sm text-gray-600">Assets Monitored</p>
                  </div>
                  <div className="text-center p-4 border rounded-lg">
                    <Users className="w-8 h-8 mx-auto mb-2 text-purple-600" />
                    <p className="text-2xl font-bold text-gray-900">42</p>
                    <p className="text-sm text-gray-600">Active Risks</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="history" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Clock className="h-5 w-5" />
                <span>Recent Reports</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {recentReports.map((report) => (
                  <div key={report.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50">
                    <div className="flex items-center space-x-4">
                      <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                        <FileText className="w-5 h-5 text-blue-600" />
                      </div>
                      <div>
                        <p className="font-medium text-gray-900" data-testid={`report-name-${report.id}`}>
                          {report.type}
                        </p>
                        <p className="text-sm text-gray-500">{report.period}</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-4">
                      <div className="text-right">
                        <p className="text-sm text-gray-600">
                          Generated: {new Date(report.generated).toLocaleDateString()}
                        </p>
                        <p className="text-xs text-gray-500">Size: {report.size}</p>
                      </div>
                      <Badge variant="outline" className="bg-green-50 text-green-700">
                        {report.status}
                      </Badge>
                      <div className="flex space-x-1">
                        <Button size="sm" variant="outline" data-testid={`button-view-report-${report.id}`}>
                          <Eye className="w-4 h-4" />
                        </Button>
                        <Button size="sm" variant="outline" data-testid={`button-download-report-${report.id}`}>
                          <Download className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="templates" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Report Templates</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-gray-500">
                <Printer className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Template management will be implemented</p>
                <p className="text-sm">Customize report layouts and branding</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Security Analytics Dashboard</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-gray-500">
                <BarChart3 className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Advanced analytics dashboard will be implemented</p>
                <p className="text-sm">Interactive charts and trend analysis</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <AuditPackModal 
        isOpen={showAuditPackModal} 
        onClose={() => setShowAuditPackModal(false)}
        sites={sites || []}
      />
    </div>
  );
}
