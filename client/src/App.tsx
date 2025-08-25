import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/use-auth";
import NotFound from "@/pages/not-found";
import Login from "@/pages/login";
import Dashboard from "@/pages/dashboard";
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
