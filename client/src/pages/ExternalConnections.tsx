import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Download, Upload, AlertTriangle, Clock, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface ExternalConnection {
  id: string;
  site_id: string;
  name: string;
  owner: string;
  purpose: string;
  conduit_id?: string;
  controls_ref?: string;
  cert_doc_id?: string;
  cert_expiry?: Date;
  last_review_at?: Date;
  status: 'active' | 'suspended' | 'expired';
}

interface ConnectionsResponse {
  connections: ExternalConnection[];
  total: number;
}

export default function ExternalConnections() {
  const [limit, setLimit] = useState(50);
  const [offset, setOffset] = useState(0);

  const { data: connectionsData, isLoading } = useQuery<ConnectionsResponse>({
    queryKey: ['/api/external-connections', { limit, offset }],
  });

  const getStatusBadge = (status: string) => {
    const variants = {
      active: "default",
      suspended: "secondary", 
      expired: "destructive"
    } as const;
    return <Badge variant={variants[status as keyof typeof variants] || "default"}>{status}</Badge>;
  };

  const getExpiryStatus = (expiry?: Date) => {
    if (!expiry) return null;
    
    const now = new Date();
    const expiryDate = new Date(expiry);
    const daysUntilExpiry = Math.ceil((expiryDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    
    if (daysUntilExpiry < 0) {
      return <Badge variant="destructive" className="gap-1"><AlertTriangle className="w-3 h-3" />Expired</Badge>;
    } else if (daysUntilExpiry <= 30) {
      return <Badge variant="destructive" className="gap-1"><Clock className="w-3 h-3" />{daysUntilExpiry}d left</Badge>;
    } else if (daysUntilExpiry <= 90) {
      return <Badge variant="outline" className="gap-1"><Clock className="w-3 h-3" />{daysUntilExpiry}d left</Badge>;
    } else {
      return <Badge variant="default" className="gap-1"><CheckCircle className="w-3 h-3" />Valid</Badge>;
    }
  };

  const downloadTemplate = () => {
    window.open('/api/csv-templates/external_connections', '_blank');
  };

  return (
    <div className="container mx-auto py-6 space-y-6" data-testid="external-connections-page">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight" data-testid="text-page-title">
            External Connections Register
          </h1>
          <p className="text-muted-foreground">
            Manage cross-zone and third-party network connections with certification tracking
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={downloadTemplate} data-testid="button-download-template">
            <Download className="w-4 h-4 mr-2" />
            CSV Template
          </Button>
          <Button variant="outline" data-testid="button-import-csv">
            <Upload className="w-4 h-4 mr-2" />
            Import CSV
          </Button>
          <Button data-testid="button-add-connection">
            <Plus className="w-4 h-4 mr-2" />
            Add Connection
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Connections</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{connectionsData?.total || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">
              {connectionsData?.connections.filter(c => c.status === 'active').length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Expiring Soon</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">
              {connectionsData?.connections.filter(c => {
                if (!c.cert_expiry) return false;
                const days = Math.ceil((new Date(c.cert_expiry).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                return days <= 90 && days > 0;
              }).length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Expired</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              {connectionsData?.connections.filter(c => {
                if (!c.cert_expiry) return false;
                return new Date(c.cert_expiry) < new Date();
              }).length || 0}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>External Connections</CardTitle>
          <CardDescription>
            Network connections requiring certification and regular review
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="text-muted-foreground">Loading connections...</div>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Connection Name</TableHead>
                  <TableHead>Owner</TableHead>
                  <TableHead>Purpose</TableHead>
                  <TableHead>Controls</TableHead>
                  <TableHead>Certificate Status</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Last Review</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {connectionsData?.connections.map((connection) => (
                  <TableRow key={connection.id}>
                    <TableCell className="font-medium">{connection.name}</TableCell>
                    <TableCell>{connection.owner}</TableCell>
                    <TableCell>{connection.purpose}</TableCell>
                    <TableCell>
                      <span className="text-sm text-muted-foreground">
                        {connection.controls_ref || 'N/A'}
                      </span>
                    </TableCell>
                    <TableCell>{getExpiryStatus(connection.cert_expiry)}</TableCell>
                    <TableCell>{getStatusBadge(connection.status)}</TableCell>
                    <TableCell>
                      {connection.last_review_at 
                        ? new Date(connection.last_review_at).toLocaleDateString()
                        : 'Never'
                      }
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}