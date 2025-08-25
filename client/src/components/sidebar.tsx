import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import { canView } from "@/lib/rbac";
import { NAV } from "@/config/sidebar";
import { Badge } from "@/components/ui/badge";
import {
  Shield,
  User,
  LayoutDashboard,
  LibraryBig,
  FileText,
  AlertTriangle,
  ClipboardList,
  Server,
  Bug,
  GitBranch,
  Bell,
  Radar,
  Flame,
  Wrench,
  Activity,
  Database,
  CalendarClock,
  ClipboardCheck,
  FileDiff,
  KeyRound,
  Fingerprint,
  LogIn,
  UserCog,
  Rss,
  Network,
  Factory,
  BarChart3,
  GraduationCap,
  PlugZap,
  Users,
  Settings,
  Newspaper,
  TimerReset,
  LifeBuoy,
  Trophy,
  Route,
  Cable,
  Package,
  FileKey
} from "lucide-react";

// Icon mapping for dynamic icon rendering
const iconMap: Record<string, any> = {
  LayoutDashboard,
  LibraryBig,
  FileText,
  AlertTriangle,
  Shield,
  Server,
  Bug,
  GitBranch,
  Bell,
  Radar,
  Flame,
  Wrench,
  Activity,
  Database,
  CalendarClock,
  ClipboardCheck,
  FileDiff,
  KeyRound,
  Fingerprint,
  LogIn,
  UserCog,
  Rss,
  Network,
  Factory,
  BarChart3,
  GraduationCap,
  PlugZap,
  Users,
  Settings,
  Newspaper,
  TimerReset,
  LifeBuoy,
  Trophy,
  Route,
  Cable,
  Package,
  FileKey
};

interface NavBadge {
  path: string;
  count?: number;
  status?: 'ok' | 'warn' | 'fail';
}

export default function Sidebar() {
  const [location] = useLocation();
  const { user, logout } = useAuth();

  // Fetch navigation badges
  const { data: badges = [] } = useQuery<NavBadge[]>({
    queryKey: ['/api/nav/badges'],
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  const getBadge = (path: string) => {
    return badges.find(b => b.path === path);
  };

  const renderBadge = (badge: NavBadge | undefined) => {
    if (!badge) return null;

    if (badge.count !== undefined && badge.count > 0) {
      return (
        <Badge variant="secondary" className="ml-auto text-xs">
          {badge.count}
        </Badge>
      );
    }

    if (badge.status) {
      const statusColors = {
        ok: "bg-green-500",
        warn: "bg-yellow-500", 
        fail: "bg-red-500"
      };
      return (
        <div className={cn("w-2 h-2 rounded-full ml-auto", statusColors[badge.status])} />
      );
    }

    return null;
  };

  // Group navigation items by sections and filter by permissions
  const groupedNav = NAV.reduce((acc, item) => {
    if ('heading' in item) {
      acc.push({ heading: item.heading || '', items: [] });
    } else if (acc.length > 0) {
      acc[acc.length - 1].items.push(item);
    } else {
      // Items before any heading go to a default section
      if (!acc.some(section => section.heading === '')) {
        acc.unshift({ heading: '', items: [] });
      }
      acc[0].items.push(item);
    }
    return acc;
  }, [] as Array<{ heading: string; items: Array<{ label: string; path: string; icon: string }> }>)
  .map(section => ({
    ...section,
    items: section.items.filter(item => !user?.role || canView(item.path, user.role))
  }))
  .filter(section => section.items.length > 0); // Only show sections with visible items

  return (
    <nav className="bg-slate-900 text-white w-64 min-h-screen flex flex-col" data-testid="sidebar-navigation">
      {/* Logo */}
      <div className="p-6 border-b border-slate-800">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center">
            <Shield className="text-white h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold">GEPZAFIRO OT</h1>
            <p className="text-xs text-gray-400">Cybersecurity Program</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex-1 py-6 overflow-y-auto">
        <div className="px-4 space-y-1">
          {groupedNav.map((section, sectionIdx) => (
            <div key={section.heading || 'main'}>
              {section.heading && (
                <h3 className="px-3 text-xs font-semibold text-gray-400 uppercase tracking-wider mt-4 first:mt-0">
                  {section.heading}
                </h3>
              )}
              <div className={cn("space-y-1", section.heading && "mt-2")}>
                {section.items.map((item) => {
                  const Icon = iconMap[item.icon] || Shield;
                  const isActive = location === item.path;
                  const badge = getBadge(item.path);
                  
                  return (
                    <Link
                      key={item.path}
                      href={item.path}
                      className={cn(
                        "group flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-colors",
                        isActive
                          ? "bg-slate-800 text-white"
                          : "text-gray-300 hover:bg-slate-800 hover:text-white"
                      )}
                      data-testid={`nav-${item.label.toLowerCase().replace(/\s+/g, '-').replace(/[()]/g, '')}`}
                    >
                      <Icon className="w-5 h-5 mr-3 flex-shrink-0" />
                      <span className="flex-1">{item.label}</span>
                      {renderBadge(badge)}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* User Profile */}
      <div className="p-4 border-t border-slate-800">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-blue-500 rounded-full flex items-center justify-center">
            <User className="text-white h-4 w-4" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium" data-testid="user-name">
              {user?.name || 'Unknown User'}
            </p>
            <p className="text-xs text-gray-400 capitalize" data-testid="user-role">
              {user?.role || 'No Role'}
            </p>
          </div>
          <button
            onClick={logout}
            className="text-gray-400 hover:text-white cursor-pointer"
            data-testid="button-logout"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
        
        {/* Role probe for debugging */}
        <div className="px-3 py-2 text-xs text-gray-500 mt-2 bg-slate-800 rounded">
          Signed in as: {user?.email} • Role: {user?.role}
        </div>
      </div>
    </nav>
  );
}
