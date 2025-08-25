import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Plus, Download, Upload, AlertTriangle, Clock, CheckCircle, Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface Spare {
  id: string;
  asset_id: string;
  part_no: string;
  description: string;
  qty_on_hand: number;
  min_qty: number;
  lead_time_days?: number;
  location?: string;
  supplier_id?: string;
}

interface SparesResponse {
  spares: Spare[];
  total: number;
}

export default function Spares() {
  const [limit, setLimit] = useState(50);
  const [offset, setOffset] = useState(0);

  const { data: sparesData, isLoading } = useQuery<SparesResponse>({
    queryKey: ['/api/spares', { limit, offset }],
  });

  const getStockStatus = (spare: Spare) => {
    const { qty_on_hand, min_qty } = spare;
    
    if (qty_on_hand === 0) {
      return <Badge variant="destructive" className="gap-1"><AlertTriangle className="w-3 h-3" />Out of Stock</Badge>;
    } else if (qty_on_hand < min_qty) {
      return <Badge variant="destructive" className="gap-1"><Clock className="w-3 h-3" />Below Min</Badge>;
    } else if (qty_on_hand === min_qty) {
      return <Badge variant="outline" className="gap-1"><Clock className="w-3 h-3" />At Minimum</Badge>;
    } else {
      return <Badge variant="default" className="gap-1"><CheckCircle className="w-3 h-3" />In Stock</Badge>;
    }
  };

  const getLeadTimeBadge = (leadTimeDays?: number) => {
    if (!leadTimeDays) return null;
    
    if (leadTimeDays <= 7) {
      return <Badge variant="default">Fast ({leadTimeDays}d)</Badge>;
    } else if (leadTimeDays <= 30) {
      return <Badge variant="outline">Normal ({leadTimeDays}d)</Badge>;
    } else {
      return <Badge variant="destructive">Long ({leadTimeDays}d)</Badge>;
    }
  };

  const downloadTemplate = () => {
    window.open('/api/csv-templates/spares', '_blank');
  };

  return (
    <div className="container mx-auto py-6 space-y-6" data-testid="spares-page">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight" data-testid="text-page-title">
            Critical Spares
          </h1>
          <p className="text-muted-foreground">
            Track spare parts inventory, minimum stock levels, and lead times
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
          <Button data-testid="button-add-spare">
            <Plus className="w-4 h-4 mr-2" />
            Add Spare
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Parts</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{sparesData?.total || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Below Minimum</CardTitle>
            <AlertTriangle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              {sparesData?.spares.filter(s => s.qty_on_hand < s.min_qty).length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Out of Stock</CardTitle>
            <AlertTriangle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">
              {sparesData?.spares.filter(s => s.qty_on_hand === 0).length || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Long Lead Time</CardTitle>
            <Clock className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600">
              {sparesData?.spares.filter(s => s.lead_time_days && s.lead_time_days > 60).length || 0}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Spare Parts Inventory</CardTitle>
          <CardDescription>
            Critical spare parts tracking with minimum stock levels and procurement lead times
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="text-muted-foreground">Loading spare parts...</div>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Part Number</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Stock Status</TableHead>
                  <TableHead>Quantity</TableHead>
                  <TableHead>Lead Time</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Asset</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {sparesData?.spares.map((spare) => (
                  <TableRow key={spare.id}>
                    <TableCell>
                      <span className="font-mono text-sm font-medium">{spare.part_no}</span>
                    </TableCell>
                    <TableCell>
                      <div className="font-medium">{spare.description}</div>
                    </TableCell>
                    <TableCell>{getStockStatus(spare)}</TableCell>
                    <TableCell>
                      <div className="text-sm">
                        <div className="font-medium">
                          {spare.qty_on_hand} on hand
                        </div>
                        <div className="text-muted-foreground">
                          Min: {spare.min_qty}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{getLeadTimeBadge(spare.lead_time_days)}</TableCell>
                    <TableCell>
                      <span className="text-sm text-muted-foreground">
                        {spare.location || 'Not specified'}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="font-mono text-xs text-muted-foreground">
                        {spare.asset_id.substring(0, 8)}...
                      </span>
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