import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { FileText, Upload, Download, Shield } from "lucide-react";

type Evidence = {
  id: string;
  site_id?: string;
  filename: string;
  original_filename: string;
  file_size: number;
  mime_type?: string;
  sha256: string;
  uploaded_at: string;
  uploaded_by?: string;
  tags?: string[];
  notes?: string;
};

type Site = {
  id: string;
  name: string;
};

export default function EvidencePage() {
  const [file, setFile] = useState<File | null>(null);
  const [selectedSiteId, setSelectedSiteId] = useState<string>("");
  const [notes, setNotes] = useState("");
  const [tags, setTags] = useState("");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Fetch sites for dropdown
  const { data: sites = [] } = useQuery<Site[]>({
    queryKey: ["/api/sites"],
  });

  // Fetch evidence list
  const { data: evidence = [], isLoading } = useQuery<Evidence[]>({
    queryKey: ["/api/evidence", selectedSiteId],
    queryFn: () => {
      const url = selectedSiteId 
        ? `/api/evidence?site_id=${encodeURIComponent(selectedSiteId)}`
        : "/api/evidence";
      return apiRequest(url);
    },
  });

  // Upload mutation
  const uploadMutation = useMutation({
    mutationFn: async (formData: FormData) => {
      const response = await fetch("/api/evidence", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      if (!response.ok) {
        throw new Error("Upload failed");
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/evidence"] });
      setFile(null);
      setNotes("");
      setTags("");
      toast({
        title: "Success",
        description: "Evidence uploaded successfully",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to upload evidence",
        variant: "destructive",
      });
    },
  });

  const handleUpload = () => {
    if (!file || !selectedSiteId) {
      toast({
        title: "Error", 
        description: "Please select a file and site",
        variant: "destructive",
      });
      return;
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("site_id", selectedSiteId);
    if (notes) formData.append("notes", notes);
    if (tags) formData.append("tags", tags);

    uploadMutation.mutate(formData);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleString();
  };

  const downloadEvidence = (evidenceId: string, filename: string) => {
    const link = document.createElement("a");
    link.href = `/api/evidence/${evidenceId}/download`;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Set default site on load
  useEffect(() => {
    if (sites.length > 0 && !selectedSiteId) {
      setSelectedSiteId(sites[0].id);
    }
  }, [sites, selectedSiteId]);

  return (
    <div className="p-6 space-y-6" data-testid="evidence-page">
      <div className="flex items-center space-x-3">
        <Shield className="h-8 w-8 text-blue-600" />
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Evidence Vault</h1>
          <p className="text-gray-600">Secure document storage and integrity verification</p>
        </div>
      </div>

      {/* Upload Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <Upload className="h-5 w-5" />
            <span>Upload Evidence</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="site-select">Site</Label>
              <Select value={selectedSiteId} onValueChange={setSelectedSiteId}>
                <SelectTrigger id="site-select" data-testid="select-site">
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
              <Label htmlFor="file-input">File</Label>
              <Input
                id="file-input"
                type="file"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                data-testid="input-file"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="tags-input">Tags (comma-separated)</Label>
              <Input
                id="tags-input"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="control-evidence, compliance, audit"
                data-testid="input-tags"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="notes-input">Notes</Label>
              <Input
                id="notes-input"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Description or comments"
                data-testid="input-notes"
              />
            </div>
          </div>
          <Button
            onClick={handleUpload}
            disabled={!file || !selectedSiteId || uploadMutation.isPending}
            className="w-full md:w-auto"
            data-testid="button-upload"
          >
            {uploadMutation.isPending ? "Uploading..." : "Upload Evidence"}
          </Button>
        </CardContent>
      </Card>

      {/* Evidence List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center space-x-2">
            <FileText className="h-5 w-5" />
            <span>Evidence Files</span>
            {evidence.length > 0 && (
              <Badge variant="secondary" className="ml-2">
                {evidence.length} file{evidence.length !== 1 ? 's' : ''}
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-8 text-gray-500">Loading evidence...</div>
          ) : evidence.length === 0 ? (
            <div className="text-center py-8 text-gray-500" data-testid="no-evidence">
              No evidence files found.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>File</TableHead>
                    <TableHead>SHA-256 Hash</TableHead>
                    <TableHead>Size</TableHead>
                    <TableHead>Uploaded</TableHead>
                    <TableHead>Tags</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {evidence.map((item) => (
                    <TableRow key={item.id} data-testid={`evidence-row-${item.id}`}>
                      <TableCell>
                        <div>
                          <div className="font-medium text-gray-900">{item.original_filename || item.filename}</div>
                          {item.notes && (
                            <div className="text-sm text-gray-500">{item.notes}</div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <code className="text-xs bg-gray-100 px-2 py-1 rounded font-mono">
                          {item.sha256.substring(0, 16)}...
                        </code>
                      </TableCell>
                      <TableCell>{formatFileSize(item.file_size)}</TableCell>
                      <TableCell>{formatDate(item.uploaded_at)}</TableCell>
                      <TableCell>
                        {item.tags && item.tags.length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {item.tags.slice(0, 2).map((tag, index) => (
                              <Badge key={index} variant="outline" className="text-xs">
                                {tag}
                              </Badge>
                            ))}
                            {item.tags.length > 2 && (
                              <Badge variant="outline" className="text-xs">
                                +{item.tags.length - 2}
                              </Badge>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => downloadEvidence(item.id, item.original_filename || item.filename)}
                          data-testid={`button-download-${item.id}`}
                        >
                          <Download className="h-4 w-4 mr-1" />
                          Download
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}