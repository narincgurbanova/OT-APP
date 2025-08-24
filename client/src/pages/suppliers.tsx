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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Handshake, 
  Plus, 
  Search,
  Shield,
  Clock,
  CheckCircle,
  AlertTriangle,
  Building,
  Users,
  Calendar,
  FileText
} from "lucide-react";

export default function Suppliers() {
  const { canWrite } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchTerm, setSearchTerm] = useState("");
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState<any>(null);
  const [newSupplier, setNewSupplier] = useState({
    name: "",
    scope: "",
    contact: "",
    profile_62443_2_4: "{}",
    status: "active"
  });

  // Fetch suppliers
  const { data: suppliers, isLoading: suppliersLoading } = useQuery({
    queryKey: ["/api/suppliers"],
    queryFn: async () => {
      const response = await authService.fetchWithAuth("/api/suppliers");
      if (!response.ok) throw new Error("Failed to fetch suppliers");
      return response.json();
    },
  });

  // Create supplier mutation
  const createSupplierMutation = useMutation({
    mutationFn: async (supplierData: any) => {
      const response = await authService.fetchWithAuth("/api/suppliers", {
        method: "POST",
        body: JSON.stringify({
          ...supplierData,
          profile_62443_2_4: JSON.parse(supplierData.profile_62443_2_4 || "{}")
        }),
      });
      if (!response.ok) throw new Error("Failed to create supplier");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/suppliers"] });
      toast({
        title: "Supplier created",
        description: "New supplier has been added successfully",
      });
      setShowCreateDialog(false);
      setNewSupplier({
        name: "",
        scope: "",
        contact: "",
        profile_62443_2_4: "{}",
        status: "active"
      });
    },
    onError: (error) => {
      toast({
        title: "Creation failed",
        description: error instanceof Error ? error.message : "Failed to create supplier",
        variant: "destructive",
      });
    },
  });

  const getStatusBadge = (status: string) => {
    const variants = {
      active: "default",
      inactive: "secondary",
      suspended: "destructive"
    } as const;
    return variants[status as keyof typeof variants] || "outline";
  };

  const getAttestationStatus = (lastAttestation: string | null) => {
    if (!lastAttestation) return { variant: "destructive" as const, label: "Overdue", icon: AlertTriangle };
    
    const lastDate = new Date(lastAttestation);
    const daysSince = Math.floor((Date.now() - lastDate.getTime()) / (1000 * 60 * 60 * 24));
    
    if (daysSince > 365) return { variant: "destructive" as const, label: "Overdue", icon: AlertTriangle };
    if (daysSince > 300) return { variant: "secondary" as const, label: "Due Soon", icon: Clock };
    return { variant: "default" as const, label: "Current", icon: CheckCircle };
  };

  const handleCreateSupplier = () => {
    createSupplierMutation.mutate(newSupplier);
  };

  // Filter suppliers
  const filteredSuppliers = suppliers?.filter((supplier: any) =>
    supplier.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    supplier.scope.toLowerCase().includes(searchTerm.toLowerCase())
  ) || [];

  // Supplier statistics
  const supplierStats = suppliers ? {
    total: suppliers.length,
    active: suppliers.filter((s: any) => s.status === 'active').length,
    inactive: suppliers.filter((s: any) => s.status === 'inactive').length,
    overdue: suppliers.filter((s: any) => {
      if (!s.last_attestation_at) return true;
      const daysSince = Math.floor((Date.now() - new Date(s.last_attestation_at).getTime()) / (1000 * 60 * 60 * 24));
      return daysSince > 365;
    }).length
  } : { total: 0, active: 0, inactive: 0, overdue: 0 };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900" data-testid="page-title">
            Supplier Management
          </h1>
          <p className="text-gray-600">
            Manage third-party suppliers and IEC 62443-2-4 compliance
          </p>
        </div>
        {canWrite() && (
          <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
            <DialogTrigger asChild>
              <Button data-testid="button-create-supplier">
                <Plus className="w-4 h-4 mr-2" />
                Add Supplier
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>Create New Supplier</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="name">Supplier Name</Label>
                    <Input
                      id="name"
                      value={newSupplier.name}
                      onChange={(e) => setNewSupplier(prev => ({ ...prev, name: e.target.value }))}
                      placeholder="e.g., Acme Industrial Services"
                    />
                  </div>
                  <div>
                    <Label htmlFor="contact">Contact</Label>
                    <Input
                      id="contact"
                      value={newSupplier.contact}
                      onChange={(e) => setNewSupplier(prev => ({ ...prev, contact: e.target.value }))}
                      placeholder="email@supplier.com"
                    />
                  </div>
                </div>
                
                <div>
                  <Label htmlFor="scope">Scope of Services</Label>
                  <Textarea
                    id="scope"
                    value={newSupplier.scope}
                    onChange={(e) => setNewSupplier(prev => ({ ...prev, scope: e.target.value }))}
                    placeholder="Describe the services provided by this supplier..."
                    rows={3}
                  />
                </div>

                <div>
                  <Label htmlFor="profile">IEC 62443-2-4 Profile (JSON)</Label>
                  <Textarea
                    id="profile"
                    value={newSupplier.profile_62443_2_4}
                    onChange={(e) => setNewSupplier(prev => ({ ...prev, profile_62443_2_4: e.target.value }))}
                    placeholder='{"security_level": "SL-2", "certifications": [], "last_audit": ""}'
                    rows={3}
                  />
                </div>

                <div>
                  <Label htmlFor="status">Status</Label>
                  <Select value={newSupplier.status} onValueChange={(value) => setNewSupplier(prev => ({ ...prev, status: value }))}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                      <SelectItem value="suspended">Suspended</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="flex justify-end space-x-2">
                  <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleCreateSupplier} disabled={createSupplierMutation.isPending}>
                    {createSupplierMutation.isPending ? "Creating..." : "Create Supplier"}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        )}
      </div>

      {/* Supplier Statistics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-gray-900" data-testid="stat-total-suppliers">
              {supplierStats.total}
            </p>
            <p className="text-sm text-gray-600">Total Suppliers</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-green-600" data-testid="stat-active-suppliers">
              {supplierStats.active}
            </p>
            <p className="text-sm text-gray-600">Active</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-gray-600" data-testid="stat-inactive-suppliers">
              {supplierStats.inactive}
            </p>
            <p className="text-sm text-gray-600">Inactive</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 text-center">
            <p className="text-2xl font-bold text-red-600" data-testid="stat-overdue-suppliers">
              {supplierStats.overdue}
            </p>
            <p className="text-sm text-gray-600">Overdue</p>
          </CardContent>
        </Card>
      </div>

      {/* Search */}
      <Card>
        <CardContent className="p-4">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
            <Input
              placeholder="Search suppliers..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10"
              data-testid="input-search-suppliers"
            />
          </div>
        </CardContent>
      </Card>

      <Tabs defaultValue="suppliers" className="w-full">
        <TabsList>
          <TabsTrigger value="suppliers">Suppliers</TabsTrigger>
          <TabsTrigger value="access">Access Logs</TabsTrigger>
          <TabsTrigger value="attestations">Attestations</TabsTrigger>
        </TabsList>

        <TabsContent value="suppliers" className="space-y-6">
          {/* Suppliers Table */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Handshake className="h-5 w-5" />
                <span>Suppliers ({filteredSuppliers.length})</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {suppliersLoading ? (
                <div className="space-y-4">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <div key={i} className="flex items-center space-x-4 p-4 border rounded">
                      <Skeleton className="w-10 h-10 rounded" />
                      <div className="flex-1">
                        <Skeleton className="h-4 w-48 mb-2" />
                        <Skeleton className="h-3 w-64" />
                      </div>
                      <Skeleton className="w-16 h-6 rounded-full" />
                    </div>
                  ))}
                </div>
              ) : filteredSuppliers.length > 0 ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Supplier</TableHead>
                      <TableHead>Scope</TableHead>
                      <TableHead>Contact</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>62443-2-4 Profile</TableHead>
                      <TableHead>Last Attestation</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredSuppliers.map((supplier: any) => {
                      const attestationStatus = getAttestationStatus(supplier.last_attestation_at);
                      const StatusIcon = attestationStatus.icon;
                      const profile = supplier.profile_62443_2_4 || {};
                      
                      return (
                        <TableRow key={supplier.id} className="hover:bg-gray-50">
                          <TableCell>
                            <div className="flex items-center space-x-3">
                              <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                                <Building className="w-4 h-4 text-blue-600" />
                              </div>
                              <div>
                                <p className="font-medium text-gray-900" data-testid={`supplier-name-${supplier.id}`}>
                                  {supplier.name}
                                </p>
                                <p className="text-sm text-gray-500">
                                  ID: {supplier.id.substring(0, 8)}
                                </p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <p className="text-sm text-gray-600 max-w-xs truncate">
                              {supplier.scope}
                            </p>
                          </TableCell>
                          <TableCell>
                            <span className="text-sm">{supplier.contact || 'Not provided'}</span>
                          </TableCell>
                          <TableCell>
                            <Badge variant={getStatusBadge(supplier.status)} data-testid={`supplier-status-${supplier.id}`}>
                              {supplier.status}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <div className="text-sm">
                              {profile.security_level && (
                                <Badge variant="outline" className="mb-1">
                                  {profile.security_level}
                                </Badge>
                              )}
                              {profile.certifications && profile.certifications.length > 0 && (
                                <p className="text-xs text-gray-500">
                                  {profile.certifications.join(', ')}
                                </p>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>
                            <div className="flex items-center space-x-2">
                              <StatusIcon className={`w-4 h-4 ${
                                attestationStatus.variant === 'destructive' ? 'text-red-600' :
                                attestationStatus.variant === 'secondary' ? 'text-amber-600' :
                                'text-green-600'
                              }`} />
                              <div>
                                <Badge variant={attestationStatus.variant} className="text-xs">
                                  {attestationStatus.label}
                                </Badge>
                                {supplier.last_attestation_at && (
                                  <p className="text-xs text-gray-500 mt-1">
                                    {new Date(supplier.last_attestation_at).toLocaleDateString()}
                                  </p>
                                )}
                              </div>
                            </div>
                          </TableCell>
                          <TableCell>
                            <Button 
                              variant="outline" 
                              size="sm"
                              onClick={() => setSelectedSupplier(supplier)}
                              data-testid={`button-view-supplier-${supplier.id}`}
                            >
                              View
                            </Button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <Handshake className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>No suppliers found</p>
                  {searchTerm && (
                    <p className="text-sm">Try adjusting your search criteria</p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="access" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Users className="h-5 w-5" />
                <span>Supplier Access Logs</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-gray-500">
                <Users className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Access logging functionality will be implemented</p>
                <p className="text-sm">Track supplier remote access sessions and activities</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="attestations" className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <FileText className="h-5 w-5" />
                <span>Security Attestations</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-gray-500">
                <FileText className="h-12 w-12 mx-auto mb-4 opacity-50" />
                <p>Attestation management will be implemented</p>
                <p className="text-sm">Manage IEC 62443-2-4 compliance attestations and audits</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Supplier Details Dialog */}
      <Dialog open={!!selectedSupplier} onOpenChange={() => setSelectedSupplier(null)}>
        <DialogContent className="max-w-2xl" data-testid="supplier-details-modal">
          <DialogHeader>
            <DialogTitle>Supplier Details</DialogTitle>
          </DialogHeader>
          {selectedSupplier && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-sm font-medium">Supplier Name</Label>
                  <p className="text-sm text-gray-600">{selectedSupplier.name}</p>
                </div>
                <div>
                  <Label className="text-sm font-medium">Status</Label>
                  <div className="mt-1">
                    <Badge variant={getStatusBadge(selectedSupplier.status)}>
                      {selectedSupplier.status}
                    </Badge>
                  </div>
                </div>
              </div>
              
              <div>
                <Label className="text-sm font-medium">Scope of Services</Label>
                <p className="text-sm text-gray-600 mt-1">{selectedSupplier.scope}</p>
              </div>
              
              <div>
                <Label className="text-sm font-medium">Contact Information</Label>
                <p className="text-sm text-gray-600 mt-1">{selectedSupplier.contact || 'Not provided'}</p>
              </div>
              
              <div>
                <Label className="text-sm font-medium">IEC 62443-2-4 Profile</Label>
                <div className="mt-1 p-3 bg-gray-50 rounded border">
                  <pre className="text-xs text-gray-600 whitespace-pre-wrap">
                    {JSON.stringify(selectedSupplier.profile_62443_2_4 || {}, null, 2)}
                  </pre>
                </div>
              </div>
              
              {selectedSupplier.last_attestation_at && (
                <div>
                  <Label className="text-sm font-medium">Last Attestation</Label>
                  <p className="text-sm text-gray-600 mt-1">
                    {new Date(selectedSupplier.last_attestation_at).toLocaleDateString()}
                  </p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
