import { useState, useEffect } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { authService } from "@/lib/auth";
import { Plus, Download, Upload, Search, Filter, User, Users, Phone, Mail, X, Database } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import CSVImportDialog from "@/components/CSVImportDialog";
import AddContactModal from "@/components/AddContactModal";

interface Contact {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  title?: string;
  role_tag?: string;
  org_id?: string;
  organization?: {
    org_name: string;
    org_type: string;
  };
  assignments?: Array<{
    site_name: string;
    position: string;
    is_primary: boolean;
    on_call: string;
  }>;
}

interface ContactsResponse {
  contacts: Contact[];
  total: number;
}

export default function Contacts() {
  // Initialize filters from localStorage with proper defaults
  const [searchTerm, setSearchTerm] = useState(() => 
    localStorage.getItem('contacts-search') || ""
  );
  const [selectedSite, setSelectedSite] = useState(() => 
    localStorage.getItem('contacts-site') || "all"
  );
  const [selectedOrgType, setSelectedOrgType] = useState(() => 
    localStorage.getItem('contacts-org-type') || "all"
  );
  const [selectedPosition, setSelectedPosition] = useState(() => 
    localStorage.getItem('contacts-position') || "all"
  );
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importType, setImportType] = useState<'organizations' | 'contacts' | 'contact-assignments'>('contacts');
  const [addContactModalOpen, setAddContactModalOpen] = useState(false);
  const [viewContactModalOpen, setViewContactModalOpen] = useState(false);
  const [selectedContact, setSelectedContact] = useState<Contact | null>(null);

  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Seed vendor contacts mutation
  const seedVendorsMutation = useMutation({
    mutationFn: async () => {
      const response = await authService.fetchWithAuth("/api/contacts/seed-vendors", {
        method: "POST",
      });
      if (!response.ok) throw new Error("Failed to seed vendor contacts");
      return response.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/contacts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/contacts/summary"] });
      toast({
        title: "Vendor contacts loaded",
        description: `${data.inserted} inserted, ${data.updated} updated from your vendor contact list`,
      });
    },
    onError: (error) => {
      toast({
        title: "Load failed",
        description: error instanceof Error ? error.message : "Failed to load vendor contacts",
        variant: "destructive",
      });
    },
  });

  // Persist filter changes to localStorage
  useEffect(() => {
    localStorage.setItem('contacts-search', searchTerm);
  }, [searchTerm]);
  
  useEffect(() => {
    localStorage.setItem('contacts-site', selectedSite);
  }, [selectedSite]);
  
  useEffect(() => {
    localStorage.setItem('contacts-org-type', selectedOrgType);
  }, [selectedOrgType]);
  
  useEffect(() => {
    localStorage.setItem('contacts-position', selectedPosition);
  }, [selectedPosition]);

  // Fetch sites for filtering
  const { data: sites } = useQuery({
    queryKey: ["/api/sites"],
  });

  // Fetch contacts with filters
  const buildQueryString = () => {
    const params = new URLSearchParams();
    if (selectedSite !== "all") params.append("site_id", selectedSite);
    if (selectedOrgType !== "all") params.append("org_type", selectedOrgType);
    if (selectedPosition !== "all") params.append("position", selectedPosition);
    if (searchTerm) params.append("search", searchTerm);
    return params.toString();
  };

  const queryString = buildQueryString();
  const contactsUrl = queryString ? `/api/contacts?${queryString}` : "/api/contacts";

  const { data: contactsData, isLoading } = useQuery<ContactsResponse>({
    queryKey: ["contacts", selectedSite, selectedOrgType, selectedPosition, searchTerm],
    queryFn: () => apiRequest(contactsUrl),
  });

  // Fetch contacts summary with same filters
  const { data: contactsSummary } = useQuery({
    queryKey: ["contactsSummary", selectedSite, selectedOrgType, selectedPosition, searchTerm],
    queryFn: () => {
      const params = new URLSearchParams();
      if (selectedSite !== "all") params.append("site_id", selectedSite);
      if (selectedOrgType !== "all") params.append("org_type", selectedOrgType);
      if (selectedPosition !== "all") params.append("position", selectedPosition);
      if (searchTerm) params.append("search", searchTerm);
      
      const queryString = params.toString();
      const url = queryString ? `/api/contacts/summary?${queryString}` : "/api/contacts/summary";
      return apiRequest(url);
    }
  });

  const clearFilters = () => {
    setSearchTerm("");
    setSelectedSite("all");
    setSelectedOrgType("all");
    setSelectedPosition("all");
    localStorage.removeItem('contacts-search');
    localStorage.removeItem('contacts-site');
    localStorage.removeItem('contacts-org-type');
    localStorage.removeItem('contacts-position');
  };

  const getRoleTagBadge = (roleTag?: string) => {
    const variants = {
      vendor: "destructive",
      operations: "default",
      maintenance: "secondary",
      scada: "outline",
      engineering: "default",
      production: "default"
    } as const;
    
    if (!roleTag) return null;
    return (
      <Badge variant={variants[roleTag as keyof typeof variants] || "outline"}>
        {roleTag}
      </Badge>
    );
  };

  const getOnCallBadge = (onCall?: string) => {
    if (!onCall) return null;
    
    const variants = {
      rotation: "default",
      "as-needed": "secondary",
      no: "outline"
    } as const;
    
    return (
      <Badge variant={variants[onCall as keyof typeof variants] || "outline"}>
        {onCall}
      </Badge>
    );
  };

  return (
    <div className="container mx-auto py-6 space-y-6" data-testid="contacts-page">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight" data-testid="text-page-title">
            Contacts
          </h1>
          <p className="text-muted-foreground">
            Manage vendor and operational contacts with site assignments
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={() => seedVendorsMutation.mutate()}
            disabled={seedVendorsMutation.isPending}
            variant="outline"
            data-testid="button-seed-vendors"
          >
            <Database className="w-4 h-4 mr-2" />
            {seedVendorsMutation.isPending ? "Loading..." : "Load Vendor Contacts"}
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" data-testid="button-import-csv">
                <Upload className="w-4 h-4 mr-2" />
                Import CSV
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem 
                onClick={() => {
                  setImportType('organizations');
                  setImportDialogOpen(true);
                }}
              >
                Import Organizations
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={() => {
                  setImportType('contacts');
                  setImportDialogOpen(true);
                }}
              >
                Import Contacts
              </DropdownMenuItem>
              <DropdownMenuItem 
                onClick={() => {
                  setImportType('contact-assignments');
                  setImportDialogOpen(true);
                }}
              >
                Import Assignments
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button variant="outline" data-testid="button-export-vcard">
            <Download className="w-4 h-4 mr-2" />
            Export vCard
          </Button>
          <Button 
            onClick={() => setAddContactModalOpen(true)}
            data-testid="button-add-contact"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Contact
          </Button>
        </div>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader>
          <CardTitle>Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Search</label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search contacts..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9"
                  data-testid="input-search-contacts"
                />
              </div>
            </div>
            
            <div className="space-y-2">
              <label className="text-sm font-medium">Site</label>
              <Select value={selectedSite} onValueChange={setSelectedSite}>
                <SelectTrigger data-testid="select-site-filter">
                  <SelectValue placeholder="All Sites" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Sites</SelectItem>
                  {(sites as any[])?.map((site: any) => (
                    <SelectItem key={site.id} value={site.id}>
                      {site.name === "Jade offshore facility" ? "Jade Offshore Facility" : site.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <label className="text-sm font-medium">Organization Type</label>
              <Select value={selectedOrgType} onValueChange={setSelectedOrgType}>
                <SelectTrigger data-testid="select-org-type-filter">
                  <SelectValue placeholder="All Types" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="vendor">Vendor</SelectItem>
                  <SelectItem value="client">Client</SelectItem>
                  <SelectItem value="site">Site</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <label className="text-sm font-medium">Position</label>
              <Select value={selectedPosition} onValueChange={setSelectedPosition}>
                <SelectTrigger data-testid="select-position-filter">
                  <SelectValue placeholder="All Positions" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Positions</SelectItem>
                  <SelectItem value="operations">Operations</SelectItem>
                  <SelectItem value="maintenance">Maintenance</SelectItem>
                  <SelectItem value="scada">SCADA</SelectItem>
                  <SelectItem value="vendor">Vendor Support</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex justify-end mt-4">
            <Button variant="outline" onClick={clearFilters} data-testid="button-clear-filters">
              <X className="w-4 h-4 mr-2" />
              Clear Filters
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Contacts</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="kpi-total-contacts">
              {contactsSummary?.totalContacts || 0}
            </div>
            <p className="text-xs text-muted-foreground">All registered contacts</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Vendor Contacts</CardTitle>
            <User className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-blue-600" data-testid="kpi-vendor-contacts">
              {contactsSummary?.vendorContacts || 0}
            </div>
            <p className="text-xs text-muted-foreground">External service providers</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">On-Call Coverage</CardTitle>
            <Phone className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600" data-testid="kpi-oncall-coverage">
              {contactsSummary?.onCallCoverage || 0}%
            </div>
            <p className="text-xs text-muted-foreground">Critical positions covered</p>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Coverage Gaps</CardTitle>
            <Users className="h-4 w-4 text-yellow-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-yellow-600" data-testid="kpi-coverage-gaps">
              {contactsSummary?.coverageGaps || 0}
            </div>
            <p className="text-xs text-muted-foreground">Positions need primary</p>
          </CardContent>
        </Card>
      </div>

      {/* Contacts Table */}
      <Card>
        <CardHeader>
          <CardTitle>Contact Directory</CardTitle>
          <CardDescription>
            Vendor and operational contacts with site assignments and roles
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="text-muted-foreground">Loading contacts...</div>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Organization</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Contact Info</TableHead>
                  <TableHead>Site Assignments</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {contactsData?.contacts.map((contact) => (
                  <TableRow key={contact.id}>
                    <TableCell>
                      <div className="font-medium">
                        {contact.first_name} {contact.last_name}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div>
                        <div className="font-medium">{contact.organization?.org_name || 'N/A'}</div>
                        <Badge variant="outline" className="text-xs">
                          {contact.organization?.org_type || 'unknown'}
                        </Badge>
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-sm">{contact.title || 'N/A'}</span>
                    </TableCell>
                    <TableCell>
                      {getRoleTagBadge(contact.role_tag)}
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <div className="flex items-center gap-1 text-sm">
                          <Mail className="w-3 h-3" />
                          <a href={`mailto:${contact.email}`} className="text-blue-600 hover:underline">
                            {contact.email}
                          </a>
                        </div>
                        {contact.phone && (
                          <div className="flex items-center gap-1 text-sm text-muted-foreground">
                            <Phone className="w-3 h-3" />
                            {contact.phone}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        {contact.assignments?.map((assignment, idx) => (
                          <div key={idx} className="text-xs">
                            <div className="font-medium">{assignment.position}</div>
                            <div className="text-muted-foreground">
                              {assignment.site_name}
                              {assignment.is_primary && (
                                <Badge variant="default" className="ml-1 text-xs">Primary</Badge>
                              )}
                              {assignment.on_call && getOnCallBadge(assignment.on_call)}
                            </div>
                          </div>
                        )) || <span className="text-muted-foreground text-sm">No assignments</span>}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-2">
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => {
                            setSelectedContact(contact);
                            setViewContactModalOpen(true);
                          }}
                          data-testid={`button-view-contact-${contact.id}`}
                        >
                          View
                        </Button>
                        <Button variant="outline" size="sm">Assign</Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <CSVImportDialog
        isOpen={importDialogOpen}
        onClose={() => setImportDialogOpen(false)}
        importType={importType}
        title={`Import ${importType.replace('-', ' ').replace(/\b\w/g, l => l.toUpperCase())}`}
        description={`Upload a CSV file to import ${importType.replace('-', ' ')}`}
      />

      <AddContactModal
        isOpen={addContactModalOpen}
        onClose={() => setAddContactModalOpen(false)}
      />

      {/* Contact Details Modal */}
      <Dialog open={viewContactModalOpen} onOpenChange={setViewContactModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Contact Details</DialogTitle>
            <DialogDescription>
              View detailed information for {selectedContact?.first_name} {selectedContact?.last_name}
            </DialogDescription>
          </DialogHeader>
          
          {selectedContact && (
            <div className="space-y-6">
              {/* Basic Information */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Name</label>
                  <p className="text-lg font-semibold">
                    {selectedContact.first_name} {selectedContact.last_name}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Title</label>
                  <p>{selectedContact.title || 'N/A'}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Email</label>
                  <p>
                    <a href={`mailto:${selectedContact.email}`} className="text-blue-600 hover:underline">
                      {selectedContact.email}
                    </a>
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Phone</label>
                  <p>{selectedContact.phone || 'N/A'}</p>
                </div>
              </div>

              {/* Organization */}
              {selectedContact.organization && (
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Organization</label>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="font-medium">{selectedContact.organization.org_name}</span>
                    <Badge variant="outline">{selectedContact.organization.org_type}</Badge>
                  </div>
                </div>
              )}

              {/* Role */}
              {selectedContact.role_tag && (
                <div>
                  <label className="text-sm font-medium text-muted-foreground">Role</label>
                  <div className="mt-1">
                    {getRoleTagBadge(selectedContact.role_tag)}
                  </div>
                </div>
              )}

              {/* Site Assignments */}
              <div>
                <label className="text-sm font-medium text-muted-foreground">Site Assignments</label>
                {selectedContact.assignments && selectedContact.assignments.length > 0 ? (
                  <div className="space-y-3 mt-2">
                    {selectedContact.assignments.map((assignment, idx) => (
                      <div key={idx} className="border rounded-lg p-3 bg-muted/50">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-medium">{assignment.position}</p>
                            <p className="text-sm text-muted-foreground">{assignment.site_name}</p>
                          </div>
                          <div className="flex gap-2">
                            {assignment.is_primary && (
                              <Badge variant="default">Primary</Badge>
                            )}
                            {assignment.on_call && getOnCallBadge(assignment.on_call)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground mt-1">No site assignments</p>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}