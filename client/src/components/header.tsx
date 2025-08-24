import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useQuery } from "@tanstack/react-query";
import { authService } from "@/lib/auth";
import { Archive, Bell } from "lucide-react";
import { useState } from "react";
import AuditPackModal from "./audit-pack-modal";

export default function Header() {
  const [selectedSite, setSelectedSite] = useState<string>("all");
  const [showAuditPackModal, setShowAuditPackModal] = useState(false);

  const { data: sites } = useQuery({
    queryKey: ["/api/sites"],
    queryFn: async () => {
      const response = await authService.fetchWithAuth("/api/sites");
      if (!response.ok) throw new Error("Failed to fetch sites");
      return response.json();
    },
  });

  return (
    <header className="bg-white border-b border-gray-200 px-6 py-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900" data-testid="page-title">
            Security Overview
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            {selectedSite === "all" ? "All Sites" : selectedSite} • Last updated:{" "}
            <span data-testid="last-update">2 minutes ago</span>
          </p>
        </div>
        
        <div className="flex items-center space-x-4">
          {/* Site Selector */}
          <Select value={selectedSite} onValueChange={setSelectedSite} data-testid="site-selector">
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Select site" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Sites</SelectItem>
              {sites?.map((site: any) => (
                <SelectItem key={site.id} value={site.name}>
                  {site.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Build Audit Pack Button */}
          <Button
            onClick={() => setShowAuditPackModal(true)}
            className="bg-blue-600 hover:bg-blue-700 text-white"
            data-testid="button-build-audit-pack"
          >
            <Archive className="w-4 h-4 mr-2" />
            Build Audit Pack
          </Button>

          {/* Notifications */}
          <div className="relative">
            <Button
              variant="ghost"
              size="icon"
              className="text-gray-400 hover:text-gray-600 relative"
              data-testid="button-notifications"
            >
              <Bell className="h-5 w-5" />
              <Badge
                variant="destructive"
                className="absolute -top-1 -right-1 h-4 w-4 flex items-center justify-center text-xs p-0"
              >
                3
              </Badge>
            </Button>
          </div>
        </div>
      </div>

      <AuditPackModal 
        isOpen={showAuditPackModal} 
        onClose={() => setShowAuditPackModal(false)}
        sites={sites || []}
      />
    </header>
  );
}
