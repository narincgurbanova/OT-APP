import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/use-auth";
import NotFound from "@/pages/not-found";
import Login from "@/pages/login";
import Dashboard from "@/pages/dashboard-simple";
import Frameworks from "@/pages/frameworks";
import Assets from "@/pages/assets";
import Risks from "@/pages/risks";
import Events from "@/pages/events";
import Incidents from "@/pages/incidents";
import Network from "@/pages/network";
import Suppliers from "@/pages/suppliers";
import Reports from "@/pages/reports";
import Evidence from "@/pages/evidence";
import Exceptions from "@/pages/exceptions";
import Vulnerabilities from "@/pages/vulnerabilities";
import PatchCampaigns from "@/pages/patch-campaigns";
import Stub from "@/pages/Stub";
import ExternalConnections from "@/pages/ExternalConnections";
import Licensing from "@/pages/Licensing";
import Spares from "@/pages/Spares";
import Contacts from "@/pages/Contacts";
import NDRDarktrace from "@/pages/NDRDarktrace";
import Health from "@/pages/Health";
import ThreatAdvisories from "@/pages/ThreatAdvisories";
import Sidebar from "@/components/sidebar";
import Header from "@/components/header";

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuth();
  
  if (!isAuthenticated) {
    return <Redirect to="/login" />;
  }

  return (
    <div className="min-h-screen flex bg-gray-50">
      <Sidebar />
      <main className="flex-1 flex flex-col">
        <Header />
        <div className="flex-1 overflow-y-auto">
          {children}
        </div>
      </main>
    </div>
  );
}

function Router() {
  const { isAuthenticated } = useAuth();

  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/">
        {isAuthenticated ? <Redirect to="/dashboard" /> : <Redirect to="/login" />}
      </Route>
      <Route path="/dashboard">
        <ProtectedRoute>
          <Dashboard />
        </ProtectedRoute>
      </Route>
      <Route path="/frameworks">
        <ProtectedRoute>
          <Frameworks />
        </ProtectedRoute>
      </Route>
      <Route path="/assets">
        <ProtectedRoute>
          <Assets />
        </ProtectedRoute>
      </Route>
      <Route path="/risks">
        <ProtectedRoute>
          <Risks />
        </ProtectedRoute>
      </Route>
      <Route path="/events">
        <ProtectedRoute>
          <Events />
        </ProtectedRoute>
      </Route>
      <Route path="/incidents">
        <ProtectedRoute>
          <Incidents />
        </ProtectedRoute>
      </Route>
      <Route path="/network">
        <ProtectedRoute>
          <Network />
        </ProtectedRoute>
      </Route>
      <Route path="/suppliers">
        <ProtectedRoute>
          <Suppliers />
        </ProtectedRoute>
      </Route>
      <Route path="/reports">
        <ProtectedRoute>
          <Reports />
        </ProtectedRoute>
      </Route>
      <Route path="/evidence">
        <ProtectedRoute>
          <Evidence />
        </ProtectedRoute>
      </Route>
      <Route path="/evidence-vault">
        <ProtectedRoute>
          <Evidence />
        </ProtectedRoute>
      </Route>
      <Route path="/exceptions">
        <ProtectedRoute>
          <Exceptions />
        </ProtectedRoute>
      </Route>
      <Route path="/vulnerabilities">
        <ProtectedRoute>
          <Vulnerabilities />
        </ProtectedRoute>
      </Route>
      <Route path="/patches">
        <ProtectedRoute>
          <PatchCampaigns />
        </ProtectedRoute>
      </Route>
      <Route path="/patch-campaigns">
        <ProtectedRoute>
          <PatchCampaigns />
        </ProtectedRoute>
      </Route>
      {/* Operations */}
      <Route path="/health">
        <ProtectedRoute>
          <Health />
        </ProtectedRoute>
      </Route>
      <Route path="/backups">
        <ProtectedRoute>
          <Stub title="Jobs & Backups" />
        </ProtectedRoute>
      </Route>
      <Route path="/reports/schedules">
        <ProtectedRoute>
          <Stub title="Report Scheduler" />
        </ProtectedRoute>
      </Route>
      <Route path="/pms">
        <ProtectedRoute>
          <Stub title="PMS (Maintenance)" />
        </ProtectedRoute>
      </Route>
      {/* Assurance */}
      <Route path="/integrity">
        <ProtectedRoute>
          <Stub title="Config & Firmware Integrity" />
        </ProtectedRoute>
      </Route>
      <Route path="/certificates">
        <ProtectedRoute>
          <Stub title="Certificates & Keys" />
        </ProtectedRoute>
      </Route>
      <Route path="/audit/seals">
        <ProtectedRoute>
          <Stub title="Audit Seals" />
        </ProtectedRoute>
      </Route>
      {/* Access */}
      <Route path="/remote-sessions">
        <ProtectedRoute>
          <Stub title="Remote Access Sessions" />
        </ProtectedRoute>
      </Route>
      <Route path="/access-review">
        <ProtectedRoute>
          <Stub title="Access Review" />
        </ProtectedRoute>
      </Route>
      {/* Visibility */}
      <Route path="/drift">
        <ProtectedRoute>
          <Stub title="Baseline & Drift" />
        </ProtectedRoute>
      </Route>
      <Route path="/topology">
        <ProtectedRoute>
          <Stub title="Topology Map" />
        </ProtectedRoute>
      </Route>
      {/* Detection & Response */}
      <Route path="/ndr/darktrace">
        <ProtectedRoute>
          <NDRDarktrace />
        </ProtectedRoute>
      </Route>
      {/* Compliance */}
      <Route path="/training">
        <ProtectedRoute>
          <Stub title="Training" />
        </ProtectedRoute>
      </Route>
      {/* Admin */}
      <Route path="/integrations">
        <ProtectedRoute>
          <Stub title="Integrations" />
        </ProtectedRoute>
      </Route>
      <Route path="/integrations/darktrace">
        <ProtectedRoute>
          <Stub title="Darktrace Connector" />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/users">
        <ProtectedRoute>
          <Stub title="Users & Roles" />
        </ProtectedRoute>
      </Route>
      <Route path="/admin/settings">
        <ProtectedRoute>
          <Stub title="Settings" />
        </ProtectedRoute>
      </Route>
      {/* Add-ons */}
      <Route path="/threat-advisories">
        <ProtectedRoute>
          <ThreatAdvisories />
        </ProtectedRoute>
      </Route>
      <Route path="/lifecycle">
        <ProtectedRoute>
          <Stub title="EOL / Lifecycle" />
        </ProtectedRoute>
      </Route>
      <Route path="/safety">
        <ProtectedRoute>
          <Stub title="Safety & SMS" />
        </ProtectedRoute>
      </Route>
      <Route path="/scorecard">
        <ProtectedRoute>
          <Stub title="OT Scorecard" />
        </ProtectedRoute>
      </Route>
      <Route path="/dataflows">
        <ProtectedRoute>
          <Stub title="Data Flow Approvals" />
        </ProtectedRoute>
      </Route>
      
      {/* New lightweight modules */}
      <Route path="/external-connections">
        <ProtectedRoute>
          <ExternalConnections />
        </ProtectedRoute>
      </Route>
      <Route path="/licensing">
        <ProtectedRoute>
          <Licensing />
        </ProtectedRoute>
      </Route>
      <Route path="/spares">
        <ProtectedRoute>
          <Spares />
        </ProtectedRoute>
      </Route>
      <Route path="/contacts">
        <ProtectedRoute>
          <Contacts />
        </ProtectedRoute>
      </Route>
      
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
