import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Users,
  Activity,
  Workflow,
  Settings,
  Bell,
  Search,
  Sparkles,
  ChevronsLeft,
} from "lucide-react";
import { useState, type ReactNode } from "react";

const nav = [
  { to: "/dashboard", label: "Overview", icon: LayoutDashboard },
  { to: "/customers", label: "Customers", icon: Users },
  { to: "/monitoring", label: "Live Monitoring", icon: Activity },
  { to: "/retention", label: "Retention Playbook", icon: Workflow },
  { to: "/settings", label: "Settings", icon: Settings },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="flex min-h-screen w-full">
      {/* Sidebar */}
      <aside
        className={`${
          collapsed ? "w-[76px]" : "w-[244px]"
        } shrink-0 border-r border-sidebar-border bg-sidebar/80 backdrop-blur-xl transition-all duration-300 hidden md:flex flex-col sticky top-0 h-screen`}
      >
        <div className="flex items-center gap-2.5 px-5 h-16 border-b border-sidebar-border">
          <div className="relative">
            <div className="size-9 rounded-xl gradient-brand grid place-items-center elevate">
              <Sparkles className="size-4.5 text-primary-foreground" strokeWidth={2.5} />
            </div>
            <div className="absolute -inset-1 rounded-2xl bg-primary/30 blur-xl -z-10" />
          </div>
          {!collapsed && (
            <div className="leading-tight">
              <div className="font-display font-bold text-[15px] tracking-tight">Churnly</div>
              <div className="text-[10.5px] uppercase tracking-[0.14em] text-muted-foreground">
                Retention Intelligence
              </div>
            </div>
          )}
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {nav.map((item) => {
            const active =
              pathname === item.to || (item.to !== "/dashboard" && pathname.startsWith(item.to));
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                  active
                    ? "bg-primary/15 text-foreground"
                    : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                }`}
              >
                {active && (
                  <span className="absolute left-0 top-1/2 -translate-y-1/2 h-6 w-[3px] rounded-r-full gradient-brand" />
                )}
                <Icon className={`size-4.5 ${active ? "text-primary" : ""}`} />
                {!collapsed && <span>{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-sidebar-border">
          {!collapsed && (
            <div className="rounded-xl glass p-3 mb-3">
              <div className="flex items-center gap-2 text-xs font-medium">
                <span className="size-2 rounded-full bg-success glow-dot" />
                Models healthy
              </div>
              <div className="text-[11px] text-muted-foreground mt-1">
                XGBoost · AUC 0.91 · v2.4
              </div>
            </div>
          )}
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="w-full flex items-center justify-center gap-2 rounded-lg p-2 text-xs text-muted-foreground hover:bg-secondary/60 hover:text-foreground transition"
          >
            <ChevronsLeft className={`size-4 transition-transform ${collapsed ? "rotate-180" : ""}`} />
            {!collapsed && "Collapse"}
          </button>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 border-b border-border/60 bg-background/70 backdrop-blur-xl">
          <div className="h-full flex items-center justify-between gap-4 px-6">
            <div className="flex items-center gap-3 flex-1 max-w-md">
              <div className="relative w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                <input
                  placeholder="Search customers, segments, alerts…"
                  className="w-full h-9 pl-9 pr-3 rounded-lg bg-secondary/60 border border-border/50 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
                <kbd className="hidden sm:inline-flex absolute right-2 top-1/2 -translate-y-1/2 items-center gap-1 rounded border border-border/60 bg-background/60 px-1.5 py-0.5 text-[10px] text-muted-foreground">
                  ⌘K
                </kbd>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button className="relative size-9 grid place-items-center rounded-lg bg-secondary/60 border border-border/50 hover:bg-secondary transition">
                <Bell className="size-4" />
                <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-destructive glow-dot-danger" />
              </button>
              <div className="flex items-center gap-2.5 pl-3 border-l border-border/60">
                <div className="size-8 rounded-full gradient-brand grid place-items-center text-xs font-bold text-primary-foreground">
                  AK
                </div>
                <div className="hidden sm:block text-xs leading-tight">
                  <div className="font-medium">Alex Kim</div>
                  <div className="text-muted-foreground">Retention Lead</div>
                </div>
              </div>
            </div>
          </div>
        </header>
        <main className="flex-1 min-w-0">{children}</main>
      </div>
    </div>
  );
}
