import { useState } from "react";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface AddContactModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ContactForm {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  title: string;
  role_tag: string;
  org_name: string;
  org_type: string;
}

export default function AddContactModal({ isOpen, onClose }: AddContactModalProps) {
  const [form, setForm] = useState<ContactForm>({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    title: "",
    role_tag: "",
    org_name: "",
    org_type: "vendor"
  });
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch organizations for the dropdown
  const { data: organizations = [] } = useQuery<any[]>({
    queryKey: ["/api/organizations"],
    enabled: isOpen
  });

  const createContactMutation = useMutation({
    mutationFn: async (contactData: ContactForm) => {
      return apiRequest("/api/contacts", {
        method: "POST",
        data: contactData
      });
    },
    onSuccess: (newContact) => {
      toast({
        title: "Contact created",
        description: `${newContact.first_name} ${newContact.last_name} has been added successfully.`,
      });
      
      // Refresh contacts data and KPIs
      queryClient.invalidateQueries({ queryKey: ["/api/contacts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/contacts/summary"] });
      queryClient.invalidateQueries({ queryKey: ["/api/organizations"] });
      
      // Reset form and close modal
      setForm({
        first_name: "",
        last_name: "",
        email: "",
        phone: "",
        title: "",
        role_tag: "",
        org_name: "",
        org_type: "vendor"
      });
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: "Failed to create contact",
        description: error?.message || "An error occurred while creating the contact.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!form.first_name.trim() || !form.last_name.trim() || !form.email.trim()) {
      toast({
        title: "Missing required fields",
        description: "First name, last name, and email are required.",
        variant: "destructive",
      });
      return;
    }
    
    createContactMutation.mutate(form);
  };

  const handleClose = () => {
    if (!createContactMutation.isPending) {
      setForm({
        first_name: "",
        last_name: "",
        email: "",
        phone: "",
        title: "",
        role_tag: "",
        org_name: "",
        org_type: "vendor"
      });
      onClose();
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Add New Contact</DialogTitle>
          <DialogDescription>
            Create a new contact entry. You can assign them to sites later.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="first_name">First Name *</Label>
              <Input
                id="first_name"
                value={form.first_name}
                onChange={(e) => setForm({ ...form, first_name: e.target.value })}
                placeholder="John"
                required
                data-testid="input-first-name"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="last_name">Last Name *</Label>
              <Input
                id="last_name"
                value={form.last_name}
                onChange={(e) => setForm({ ...form, last_name: e.target.value })}
                placeholder="Doe"
                required
                data-testid="input-last-name"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email *</Label>
            <Input
              id="email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="john.doe@company.com"
              required
              data-testid="input-email"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone">Phone</Label>
            <Input
              id="phone"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="+1-555-0123"
              data-testid="input-phone"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="Engineer"
              data-testid="input-title"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="role_tag">Role Tag</Label>
            <Select value={form.role_tag} onValueChange={(value) => setForm({ ...form, role_tag: value })}>
              <SelectTrigger data-testid="select-role-tag">
                <SelectValue placeholder="Select role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="vendor">Vendor</SelectItem>
                <SelectItem value="client">Client</SelectItem>
                <SelectItem value="operations">Operations</SelectItem>
                <SelectItem value="maintenance">Maintenance</SelectItem>
                <SelectItem value="contractor">Contractor</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="organization">Organization</Label>
            <div className="space-y-2">
              <Input
                id="organization"
                value={form.org_name}
                onChange={(e) => setForm({ ...form, org_name: e.target.value })}
                placeholder="Type organization name or select existing"
                data-testid="input-org-name"
              />
              
              {organizations && organizations.length > 0 && (
                <Select 
                  value="" 
                  onValueChange={(value) => {
                    const selectedOrg = organizations.find((org: any) => org.id === value);
                    if (selectedOrg) {
                      setForm({ 
                        ...form, 
                        org_name: selectedOrg.org_name, 
                        org_type: selectedOrg.org_type 
                      });
                    }
                  }}
                >
                  <SelectTrigger data-testid="select-existing-org">
                    <SelectValue placeholder="Or select existing organization" />
                  </SelectTrigger>
                  <SelectContent>
                    {organizations.map((org: any) => (
                      <SelectItem key={org.id} value={org.id}>
                        {org.org_name} ({org.org_type})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="org_type">Organization Type</Label>
            <Select value={form.org_type} onValueChange={(value) => setForm({ ...form, org_type: value })}>
              <SelectTrigger data-testid="select-org-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="vendor">Vendor</SelectItem>
                <SelectItem value="client">Client</SelectItem>
                <SelectItem value="site">Site</SelectItem>
                <SelectItem value="other">Other</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex justify-end space-x-2 pt-4">
            <Button 
              type="button" 
              variant="outline" 
              onClick={handleClose}
              disabled={createContactMutation.isPending}
            >
              Cancel
            </Button>
            <Button 
              type="submit" 
              disabled={createContactMutation.isPending}
              data-testid="button-save-contact"
            >
              {createContactMutation.isPending ? "Creating..." : "Create Contact"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}