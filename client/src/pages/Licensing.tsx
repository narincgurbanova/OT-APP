import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Download, Upload, AlertTriangle, Clock, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface License {
  id: string;
  vendor: string;
  product: string;
  version?: string;
  license_id: string;
  seats?: number;
  assigned: number;
  expiry?: Date;
  site_id?: string;
  asset_id?: string;
}

interface LicensesResponse {
  licenses: License[];
  total: number;
}

export default function Licensing() {
  const [limit, setLimit] = useState(50);
  const [offset, setOffset] = useState(0);

  const { data: licensesData, isLoading } = useQuery<LicensesResponse>({
    queryKey: ['/api/licenses', { limit, offset }],
  });

  const getExpiryStatus = (expiry?: Date) => {
    if (!expiry) return <Badge variant="secondary">No Expiry</Badge>;
    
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

  const getUtilizationBadge = (seats?: number, assigned: number = 0) => {
    if (!seats) return null;
    
    const utilization = (assigned / seats) * 100;
    if (utilization >= 90) {
      return <Badge variant="destructive">High ({Math.round(utilization)}%)</Badge>;
    } else if (utilization >= 70) {
      return <Badge variant="outline">Medium ({Math.round(utilization)}%)</Badge>;
    } else {
      return <Badge variant="default">Low ({Math.round(utilization)}%)</Badge>;
    }
  };

  const downloadTemplate = () => {
    window.open('/api/csv-templates/licenses', '_blank');
  };

  return (
    <div className="container mx-auto py-6 space-y-6" data-testid="licensing-page">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight" data-testid="text-page-title">
            Licensing Tracker
          </h1>
          <p className="text-muted-foreground">
            Track software licenses, seat utilization, and expiry dates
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
          <Button data-testid="button-add-license">
            <Plus className="w-4 h-4 mr-2" />
            Add License
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Licenses</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{licensesData?.total || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Expiring ≤30d</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              {licensesData?.licenses.filter(l => {
                if (!l.expiry) return false;
                const days = Math.ceil((new Date(l.expiry).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
                return days <= 30 && days > 0;
              }).length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">High Utilization</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">
              {licensesData?.licenses.filter(l => {
                if (!l.seats) return false;
                return (l.assigned / l.seats) >= 0.9;
              }).length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Seats</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {licensesData?.licenses.reduce((sum, l) => sum + (l.seats || 0), 0) || 0}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Software Licenses</CardTitle>
          <CardDescription>
            Manage software licenses, seat allocation, and renewal tracking
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="text-muted-foreground">Loading licenses...</div>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vendor</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead>License ID</TableHead>
                  <TableHead>Seats/Usage</TableHead>
                  <TableHead>Utilization</TableHead>
                  <TableHead>Expiry Status</TableHead>
                  <TableHead>Expiry Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {licensesData?.licenses.map((license) => (
                  <TableRow key={license.id}>
                    <TableCell className="font-medium">{license.vendor}</TableCell>
                    <TableCell>
                      <div>
                        <div className="font-medium">{license.product}</div>
                        {license.version && (
                          <div className="text-sm text-muted-foreground">v{license.version}</div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="font-mono text-sm">{license.license_id}</span>
                    </TableCell>
                    <TableCell>
                      {license.seats ? (
                        <span className="text-sm">
                          {license.assigned} / {license.seats}
                        </span>
                      ) : (
                        <span className="text-sm text-muted-foreground">Unlimited</span>
                      )}
                    </TableCell>
                    <TableCell>{getUtilizationBadge(license.seats, license.assigned)}</TableCell>
                    <TableCell>{getExpiryStatus(license.expiry)}</TableCell>
                    <TableCell>
                      {license.expiry 
                        ? new Date(license.expiry).toLocaleDateString()
                        : 'N/A'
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