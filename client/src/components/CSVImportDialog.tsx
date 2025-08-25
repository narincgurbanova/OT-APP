import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Upload, AlertCircle, CheckCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface ImportResult {
  inserted: number;
  updated: number;
  skipped: number;
  errors: Array<{
    row: number;
    reason: string;
  }>;
}

interface CSVImportDialogProps {
  isOpen: boolean;
  onClose: () => void;
  importType: 'organizations' | 'contacts' | 'contact-assignments';
  title: string;
  description: string;
}

export default function CSVImportDialog({ 
  isOpen, 
  onClose, 
  importType, 
  title, 
  description 
}: CSVImportDialogProps) {
  const [file, setFile] = useState<File | null>(null);
  const [importResult, setImportResult] = useState<ImportResult | null>(null);
  const [showResults, setShowResults] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const importMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      return apiRequest(`/api/${importType}/import`, {
        method: 'POST',
        data: formData,
        multipart: true
      });
    },
    onSuccess: (result: ImportResult) => {
      setImportResult(result);
      setShowResults(true);
      
      // Invalidate queries to refresh data and KPIs
      queryClient.invalidateQueries({ queryKey: ["/api/contacts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/contacts/summary"] });
      queryClient.invalidateQueries({ queryKey: ["/api/organizations"] });
      
      if (result.errors.length === 0) {
        toast({
          title: "Import successful",
          description: `${result.inserted} inserted, ${result.updated} updated`,
        });
      } else {
        toast({
          title: "Import completed with errors",
          description: `${result.errors.length} rows had issues`,
          variant: "destructive",
        });
      }
    },
    onError: (error: any) => {
      toast({
        title: "Import failed",
        description: error?.message || "Failed to import CSV",
        variant: "destructive",
      });
    },
  });

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (selectedFile && selectedFile.type === 'text/csv') {
      setFile(selectedFile);
    } else {
      toast({
        title: "Invalid file",
        description: "Please select a CSV file",
        variant: "destructive",
      });
    }
  };

  const handleImport = () => {
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);
    
    importMutation.mutate(formData);
  };

  const handleClose = () => {
    setFile(null);
    setImportResult(null);
    setShowResults(false);
    onClose();
  };

  const getTemplateUrl = () => {
    const templates = {
      organizations: "org_name,org_type,notes\n\"ABC Corp\",vendor,\"Primary vendor\"",
      contacts: "first_name,last_name,email,phone,title,role_tag,org_name\n\"John\",\"Doe\",\"john.doe@abc.com\",\"+1-555-0123\",\"Engineer\",\"vendor\",\"ABC Corp\"",
      'contact-assignments': "contact_email,site,position,is_primary,on_call,start_date,notes\n\"john.doe@abc.com\",\"Jade Offshore Facility\",\"Vendor - SCADA\",yes,rotation,2024-01-01,\"Primary contact\""
    };
    
    const content = templates[importType];
    const blob = new Blob([content], { type: 'text/csv' });
    return URL.createObjectURL(blob);
  };

  const downloadTemplate = () => {
    const url = getTemplateUrl();
    const a = document.createElement('a');
    a.href = url;
    a.download = `${importType}-template.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        {!showResults ? (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <Button variant="outline" onClick={downloadTemplate}>
                <Upload className="w-4 h-4 mr-2" />
                Download Template
              </Button>
            </div>

            <div className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-8 text-center">
              <Upload className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <div className="space-y-2">
                <p className="text-sm font-medium">Upload CSV File</p>
                <p className="text-xs text-muted-foreground">
                  Select a CSV file to import {importType.replace('-', ' ')}
                </p>
              </div>
              <input
                type="file"
                accept=".csv"
                onChange={handleFileChange}
                className="mt-4"
                data-testid="input-csv-file"
              />
            </div>

            {file && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Selected File</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">{file.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {(file.size / 1024).toFixed(1)} KB
                      </p>
                    </div>
                    <Button
                      onClick={handleImport}
                      disabled={importMutation.isPending}
                      data-testid="button-start-import"
                    >
                      {importMutation.isPending ? "Importing..." : "Import"}
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-green-600">Inserted</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{importResult?.inserted || 0}</div>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-blue-600">Updated</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{importResult?.updated || 0}</div>
                </CardContent>
              </Card>
              
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-yellow-600">Errors</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{importResult?.errors.length || 0}</div>
                </CardContent>
              </Card>
            </div>

            {importResult?.errors.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-destructive" />
                    Import Errors
                  </CardTitle>
                  <CardDescription>
                    The following rows had issues and were not imported
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Row</TableHead>
                        <TableHead>Reason</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {importResult.errors.map((error, idx) => (
                        <TableRow key={idx}>
                          <TableCell>{error.row}</TableCell>
                          <TableCell className="text-destructive">
                            {error.reason}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>
            )}

            <div className="flex justify-end">
              <Button onClick={handleClose}>Close</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}