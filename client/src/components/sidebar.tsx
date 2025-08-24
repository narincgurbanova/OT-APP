import { Link, useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";
import {
  Shield,
  Gauge,
  Book,
  FileText,
  AlertTriangle,
  ClipboardList,
  Server,
  Bug,
  Network,
  Bell,
  Flame,
  Wrench,
  Handshake,
  BarChart3,
  GraduationCap,
  Settings,
  User
} from "lucide-react";

const navigation = [
  {
    name: "Overview",
    href: "/dashboard",
    icon: Gauge,
    current: false
  }
];

const sections = [
  {
    name: "Governance",
    items: [
      {
        name: "Frameworks & Controls",
        href: "/frameworks",
        icon: Book,
        current: false
      },
      {
        name: "Evidence Vault",
        href: "/evidence",
        icon: FileText,
        current: false
      },
      {
        name: "Exceptions",
        href: "/exceptions",
        icon: AlertTriangle,
        current: false
      }
    ]
  },
  {
    name: "Risk & Assets",
    items: [
      {
        name: "Risk Register",
        href: "/risks",
        icon: ClipboardList,
        current: false
      },
      {
        name: "Asset Inventory",
        href: "/assets",
        icon: Server,
        current: false
      },
      {
        name: "Vulnerabilities",
        href: "/vulnerabilities",
        icon: Bug,
        current: false
      },
      {
        name: "Network Segmentation",
        href: "/network",
        icon: Network,
        current: false
      }
    ]
  },
  {
    name: "Detection & Response",
    items: [
      {
        name: "Events & Policies",
        href: "/events",
        icon: Bell,
        current: false
      },
      {
        name: "Incidents",
        href: "/incidents",
        icon: Flame,
        current: false
      },
      {
        name: "Patch Campaigns",
        href: "/patches",
        icon: Wrench,
        current: false
      }
    ]
  },
  {
    name: "Compliance",
    items: [
      {
        name: "Suppliers",
        href: "/suppliers",
        icon: Handshake,
        current: false
      },
      {
        name: "Reports",
        href: "/reports",
        icon: BarChart3,
        current: false
      },
      {
        name: "Training",
        href: "/training",
        icon: GraduationCap,
        current: false
      }
    ]
  }
];

export default function Sidebar() {
  const [location] = useLocation();
  const { user, logout } = useAuth();

  return (
    <nav className="bg-slate-900 text-white w-64 min-h-screen flex flex-col" data-testid="sidebar-navigation">
      {/* Logo */}
      <div className="p-6 border-b border-slate-800">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-blue-500 rounded-lg flex items-center justify-center">
            <Shield className="text-white h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold">GEPZafiro OT Cybersecurity Program</h1>
            <p className="text-xs text-gray-400">Cybersecurity Program</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex-1 py-6">
        <div className="px-4 space-y-1">
          {/* Main navigation items */}
          {navigation.map((item) => {
            const Icon = item.icon;
            const isActive = location === item.href;
            return (
              <Link
                key={item.name}
                href={item.href}
                className={cn(
                  "group flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-colors",
                  isActive
                    ? "bg-slate-800 text-white"
                    : "text-gray-300 hover:bg-slate-800 hover:text-white"
                )}
                data-testid={`nav-${item.name.toLowerCase().replace(/\s+/g, '-')}`}
              >
                <Icon className="w-5 h-5 mr-3" />
                {item.name}
              </Link>
            );
          })}

          {/* Sectioned navigation */}
          {sections.map((section) => (
            <div key={section.name} className="pt-4">
              <h3 className="px-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">
                {section.name}
              </h3>
              <div className="mt-2 space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = location === item.href;
                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      className={cn(
                        "group flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-colors",
                        isActive
                          ? "bg-slate-800 text-white"
                          : "text-gray-300 hover:bg-slate-800 hover:text-white"
                      )}
                      data-testid={`nav-${item.name.toLowerCase().replace(/\s+/g, '-')}`}
                    >
                      <Icon className="w-5 h-5 mr-3" />
                      {item.name}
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
      </div>
    </nav>
  );
}
