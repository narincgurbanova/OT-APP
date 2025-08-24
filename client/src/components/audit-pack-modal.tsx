import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { authService } from "@/lib/auth";
import { Download, Info } from "lucide-react";

interface AuditPackModalProps {
  isOpen: boolean;
  onClose: () => void;
  sites: Array<{ id: string; name: string }>;
}

export default function AuditPackModal({ isOpen, onClose, sites }: AuditPackModalProps) {
  const { canEngineer } = useAuth();
  const { toast } = useToast();
  const [isGenerating, setIsGenerating] = useState(false);
  const [formData, setFormData] = useState({
    startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
    siteIds: sites.map(s => s.id),
    includeReports: {
      executive: true,
      compliance: true,
      operations: true,
      csvExports: true,
      evidenceManifest: true,
    },
  });

  const handleSiteToggle = (siteId: string, checked: boolean) => {
    setFormData(prev => ({
      ...prev,
      siteIds: checked 
        ? [...prev.siteIds, siteId]
        : prev.siteIds.filter(id => id !== siteId)
    }));
  };

  const handleReportToggle = (report: string, checked: boolean) => {
    setFormData(prev => ({
      ...prev,
      includeReports: {
        ...prev.includeReports,
        [report]: checked
      }
    }));
  };

  const handleGenerate = async () => {
    if (!canEngineer()) {
      toast({
        title: "Access denied",
        description: "You need Engineer or Admin role to generate audit packs",
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);
    try {
      const response = await authService.fetchWithAuth("/api/reports/audit-pack", {
        method: "POST",
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        throw new Error("Failed to generate audit pack");
      }

      // Handle file download
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `audit-pack-${new Date().toISOString().split('T')[0]}.zip`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      toast({
        title: "Audit pack generated",
        description: "The audit pack has been downloaded successfully",
      });

      onClose();
    } catch (error) {
      toast({
        title: "Generation failed",
        description: error instanceof Error ? error.message : "Failed to generate audit pack",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  if (!canEngineer()) {
    return (
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Access Denied</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-600">
            You need Engineer or Admin role to generate audit packs.
          </p>
          <Button onClick={onClose} className="w-full">
            Close
          </Button>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl" data-testid="audit-pack-modal">
        <DialogHeader>
          <DialogTitle>Build Audit Pack</DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Report Period */}
          <div>
            <Label className="text-sm font-medium text-gray-700 mb-2 block">
              Report Period
            </Label>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="startDate" className="text-xs text-gray-500">Start Date</Label>
                <Input
                  id="startDate"
                  type="date"
                  value={formData.startDate}
                  onChange={(e) => setFormData(prev => ({ ...prev, startDate: e.target.value }))}
                  data-testid="input-start-date"
                />
              </div>
              <div>
                <Label htmlFor="endDate" className="text-xs text-gray-500">End Date</Label>
                <Input
                  id="endDate"
                  type="date"
                  value={formData.endDate}
                  onChange={(e) => setFormData(prev => ({ ...prev, endDate: e.target.value }))}
                  data-testid="input-end-date"
                />
              </div>
            </div>
          </div>

          {/* Sites */}
          <div>
            <Label className="text-sm font-medium text-gray-700 mb-2 block">Sites</Label>
            <div className="space-y-2">
              {sites.map((site) => (
                <div key={site.id} className="flex items-center space-x-2">
                  <Checkbox
                    id={`site-${site.id}`}
                    checked={formData.siteIds.includes(site.id)}
                    onCheckedChange={(checked) => handleSiteToggle(site.id, checked as boolean)}
                    data-testid={`checkbox-site-${site.name.toLowerCase().replace(/\s+/g, '-')}`}
                  />
                  <Label htmlFor={`site-${site.id}`} className="text-sm text-gray-700">
                    {site.name}
                  </Label>
                </div>
              ))}
            </div>
          </div>

          {/* Include Reports */}
          <div>
            <Label className="text-sm font-medium text-gray-700 mb-2 block">Include Reports</Label>
            <div className="space-y-2">
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="executive"
                  checked={formData.includeReports.executive}
                  onCheckedChange={(checked) => handleReportToggle('executive', checked as boolean)}
                  data-testid="checkbox-executive-pdf"
                />
                <Label htmlFor="executive" className="text-sm text-gray-700">
                  Executive Summary PDF
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="compliance"
                  checked={formData.includeReports.compliance}
                  onCheckedChange={(checked) => handleReportToggle('compliance', checked as boolean)}
                  data-testid="checkbox-compliance-pdf"
                />
                <Label htmlFor="compliance" className="text-sm text-gray-700">
                  Compliance Report PDF
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="operations"
                  checked={formData.includeReports.operations}
                  onCheckedChange={(checked) => handleReportToggle('operations', checked as boolean)}
                  data-testid="checkbox-operations-pdf"
                />
                <Label htmlFor="operations" className="text-sm text-gray-700">
                  Operations Report PDF
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="csvExports"
                  checked={formData.includeReports.csvExports}
                  onCheckedChange={(checked) => handleReportToggle('csvExports', checked as boolean)}
                  data-testid="checkbox-csv-exports"
                />
                <Label htmlFor="csvExports" className="text-sm text-gray-700">
                  CSV/JSON Data Exports
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <Checkbox
                  id="evidenceManifest"
                  checked={formData.includeReports.evidenceManifest}
                  onCheckedChange={(checked) => handleReportToggle('evidenceManifest', checked as boolean)}
                  data-testid="checkbox-evidence-manifest"
                />
                <Label htmlFor="evidenceManifest" className="text-sm text-gray-700">
                  Evidence Hash Manifest
                </Label>
              </div>
            </div>
          </div>

          {/* Info Alert */}
          <Alert className="bg-blue-50 border-blue-200">
            <Info className="h-4 w-4 text-blue-600" />
            <AlertDescription className="text-blue-800">
              <p className="font-medium">Audit Pack Contents</p>
              <p className="mt-1">
                The generated pack will include timestamped PDFs, complete data exports, and a 
                cryptographically signed manifest for audit trail verification.
              </p>
            </AlertDescription>
          </Alert>
        </div>

        {/* Actions */}
        <div className="flex justify-end space-x-3 pt-4 border-t">
          <Button 
            variant="outline" 
            onClick={onClose}
            disabled={isGenerating}
            data-testid="button-cancel-audit-pack"
          >
            Cancel
          </Button>
          <Button 
            onClick={handleGenerate}
            disabled={isGenerating || formData.siteIds.length === 0}
            data-testid="button-generate-audit-pack"
          >
            {isGenerating ? (
              "Generating..."
            ) : (
              <>
                <Download className="w-4 h-4 mr-2" />
                Generate Audit Pack
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
