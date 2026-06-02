import { Link, useRouterState, useNavigate } from "@tanstack/react-router";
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
  LogOut,
  Building2,
  Shield,
  Eye,
  BarChart3,
  ChevronDown,
  Lock,
} from "lucide-react";
import { useState, useEffect, type ReactNode } from "react";

// ── Session helpers ────────────────────────────────────────────────────────
interface Session {
  type: "admin" | "employee" | "demo";
  workspace: string;
  code: string;
  name: string;
  role: "Admin" | "Analyst" | "Support" | "Viewer";
}

function getSession(): Session {
  try {
    const raw = sessionStorage.getItem("churnly_session");
    if (raw) return JSON.parse(raw);
  } catch {}
  // Default demo session
  return { type: "demo", workspace: "Demo Session", code: "DEMO", name: "Guest", role: "Admin" };
}

function clearSession() {
  sessionStorage.removeItem("churnly_session");
}

// ── Role-based nav access ─────────────────────────────────────────────────
// Admin    → everything
// Analyst  → dashboard, customers, monitoring, retention (no settings)
// Support  → dashboard, customers (no monitoring, retention, settings)
// Viewer   → dashboard only
const roleAccess: Record<string, string[]> = {
  Admin:   ["/dashboard", "/customers", "/monitoring", "/retention", "/settings"],
  Analyst: ["/dashboard", "/customers", "/monitoring", "/retention"],
  Support: ["/dashboard", "/customers"],
  Viewer:  ["/dashboard"],
};

const nav = [
  { to: "/dashboard",  label: "Overview",          icon: LayoutDashboard },
  { to: "/customers",  label: "Customers",          icon: Users },
  { to: "/monitoring", label: "Live Monitoring",    icon: Activity },
  { to: "/retention",  label: "Retention Playbook", icon: Workflow },
  { to: "/settings",   label: "Settings",           icon: Settings },
] as const;

// Role badge colors
const roleBadge: Record<string, { bg: string; text: string }> = {
  Admin:   { bg: "oklch(0.70 0.22 285 / 0.20)", text: "oklch(0.78 0.18 285)" },
  Analyst: { bg: "oklch(0.72 0.16 230 / 0.20)", text: "oklch(0.72 0.16 230)" },
  Support: { bg: "oklch(0.80 0.16 75 / 0.20)",  text: "oklch(0.80 0.16 75)"  },
  Viewer:  { bg: "oklch(0.60 0.02 270 / 0.20)",  text: "oklch(0.68 0.025 260)" },
};

// Role icons
const RoleIcon = ({ role }: { role: string }) => {
  if (role === "Admin")   return <Shield size={11} />;
  if (role === "Analyst") return <BarChart3 size={11} />;
  if (role === "Support") return <Users size={11} />;
  return <Eye size={11} />;
};

// Initials from name
function initials(name: string) {
  return name.split(" ").map(w => w[0]).join("").toUpperCase().slice(0, 2) || "??";
}

// ── AppShell ───────────────────────────────────────────────────────────────
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [session, setSession] = useState<Session>(getSession);
  const [showUserMenu, setShowUserMenu] = useState(false);

  // Refresh session if it changes (e.g. after login)
  useEffect(() => {
    setSession(getSession());
  }, [pathname]);

  const allowedRoutes = roleAccess[session.role] ?? ["/dashboard"];

  const handleLogout = () => {
    clearSession();
    navigate({ to: "/" });
  };

  const badge = roleBadge[session.role] ?? roleBadge.Viewer;
  const isDemo = session.type === "demo";

  return (
    <div className="flex min-h-screen w-full">
      {/* ── Sidebar ─────────────────────────────────────────────────────── */}
      <aside
        className={`${collapsed ? "w-[76px]" : "w-[244px]"} shrink-0 border-r border-sidebar-border bg-sidebar/80 backdrop-blur-xl transition-all duration-300 hidden md:flex flex-col sticky top-0 h-screen`}
      >
        {/* Logo */}
        <div className="flex items-center gap-2.5 px-4 h-16 border-b border-sidebar-border">
          <div className="relative shrink-0">
            <div className="size-9 rounded-xl gradient-brand grid place-items-center elevate">
              <Sparkles className="size-4.5 text-primary-foreground" strokeWidth={2.5} />
            </div>
            <div className="absolute -inset-1 rounded-2xl bg-primary/30 blur-xl -z-10" />
          </div>
          {!collapsed && (
            <div className="leading-tight min-w-0">
              <div className="font-display font-bold text-[15px] tracking-tight truncate">Churnly</div>
              <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground truncate">
                Retention Intelligence
              </div>
            </div>
          )}
        </div>

        {/* Workspace pill */}
        {!collapsed && (
          <div style={{
            margin: "10px 10px 0",
            padding: "8px 10px",
            borderRadius: 10,
            background: isDemo ? "oklch(0.80 0.16 75 / 0.10)" : "oklch(0.70 0.22 285 / 0.10)",
            border: `1px solid ${isDemo ? "oklch(0.80 0.16 75 / 0.25)" : "oklch(0.70 0.22 285 / 0.25)"}`,
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              {isDemo
                ? <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", color: "oklch(0.80 0.16 75)", textTransform: "uppercase" }}>Demo session</span>
                : <><Building2 size={11} color="oklch(0.70 0.22 285)" /><span style={{ fontSize: 11, fontWeight: 700, color: "oklch(0.78 0.18 285)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{session.workspace}</span></>
              }
            </div>
            {!isDemo && (
              <div style={{ fontSize: 10, color: "oklch(0.60 0.02 270)", marginTop: 2, fontFamily: "monospace", letterSpacing: "0.06em" }}>{session.code}</div>
            )}
            {isDemo && (
              <div style={{ fontSize: 10, color: "oklch(0.72 0.16 75)", marginTop: 1 }}>Data auto-deleted on exit</div>
            )}
          </div>
        )}

        {/* Nav */}
        <nav className="flex-1 p-3 space-y-1 mt-2">
          {nav.map((item) => {
            const allowed = allowedRoutes.includes(item.to);
            const active = pathname === item.to || (item.to !== "/dashboard" && pathname.startsWith(item.to));
            const Icon = item.icon;

            if (!allowed) {
              // Show locked item for unauthorized routes
              return (
                <div
                  key={item.to}
                  title={`Requires ${item.to === "/settings" ? "Admin" : item.to === "/monitoring" || item.to === "/retention" ? "Analyst" : "Support"} role`}
                  style={{
                    display: "flex", alignItems: "center", gap: 12,
                    padding: "10px 12px", borderRadius: 12, opacity: 0.35,
                    cursor: "not-allowed", position: "relative",
                  }}
                >
                  <Icon size={18} />
                  {!collapsed && (
                    <>
                      <span style={{ fontSize: 14, fontWeight: 500, flex: 1 }}>{item.label}</span>
                      <Lock size={11} />
                    </>
                  )}
                </div>
              );
            }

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

        {/* Bottom section */}
        <div className="p-3 border-t border-sidebar-border space-y-2">
          {/* Model status */}
          {!collapsed && (
            <div className="rounded-xl glass p-3">
              <div className="flex items-center gap-2 text-xs font-medium">
                <span className="size-2 rounded-full bg-success glow-dot" />
                Models healthy
              </div>
              <div className="text-[11px] text-muted-foreground mt-1">
                XGBoost · AUC 0.91 · v2.4
              </div>
            </div>
          )}

          {/* User card */}
          <div style={{ position: "relative" }}>
            <button
              onClick={() => setShowUserMenu(s => !s)}
              style={{
                width: "100%", display: "flex", alignItems: "center", gap: 8,
                padding: collapsed ? "6px" : "8px 10px", borderRadius: 10,
                border: "1px solid oklch(0.30 0.025 270 / 0.5)",
                background: showUserMenu ? "oklch(0.26 0.028 270)" : "transparent",
                cursor: "pointer", transition: "background 0.15s", textAlign: "left",
              }}
            >
              {/* Avatar */}
              <div style={{
                width: 30, height: 30, borderRadius: 8, flexShrink: 0,
                background: "linear-gradient(135deg, oklch(0.70 0.22 285), oklch(0.66 0.20 250))",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 11, fontWeight: 800, color: "white",
              }}>
                {initials(session.name)}
              </div>

              {!collapsed && (
                <>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: "oklch(0.92 0.01 250)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {session.name}
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 4, marginTop: 1 }}>
                      <span style={{ fontSize: 10, fontWeight: 700, padding: "1px 6px", borderRadius: 5, background: badge.bg, color: badge.text, display: "flex", alignItems: "center", gap: 3 }}>
                        <RoleIcon role={session.role} />
                        {session.role}
                      </span>
                    </div>
                  </div>
                  <ChevronDown size={13} color="oklch(0.60 0.02 270)" style={{ transform: showUserMenu ? "rotate(180deg)" : "none", transition: "transform 0.2s", flexShrink: 0 }} />
                </>
              )}
            </button>

            {/* Dropdown */}
            {showUserMenu && (
              <div style={{
                position: "absolute", bottom: "calc(100% + 6px)", left: 0, right: 0,
                background: "oklch(0.20 0.022 270)", border: "1px solid oklch(0.30 0.025 270 / 0.6)",
                borderRadius: 12, padding: "6px",
                boxShadow: "0 -8px 32px oklch(0.08 0.02 270 / 0.6)",
                zIndex: 99,
              }}>
                {/* Session info */}
                <div style={{ padding: "8px 10px", marginBottom: 4, borderRadius: 8, background: "oklch(0.14 0.018 270 / 0.6)" }}>
                  <div style={{ fontSize: 11, color: "oklch(0.60 0.02 270)", fontWeight: 600, marginBottom: 3 }}>SIGNED IN AS</div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: "oklch(0.92 0.01 250)" }}>{session.name}</div>
                  <div style={{ fontSize: 11, color: "oklch(0.65 0.02 270)" }}>
                    {isDemo ? "Demo session" : `${session.workspace} · ${session.role}`}
                  </div>
                </div>

                {/* Role permissions summary */}
                {!isDemo && (
                  <div style={{ padding: "6px 10px", marginBottom: 4, fontSize: 11, color: "oklch(0.60 0.02 270)" }}>
                    <span style={{ fontWeight: 600, color: "oklch(0.68 0.025 260)" }}>Access: </span>
                    {allowedRoutes.join(", ").replace(/\/dashboard/g, "Dashboard").replace(/\/customers/g, "Customers").replace(/\/monitoring/g, "Monitoring").replace(/\/retention/g, "Retention").replace(/\/settings/g, "Settings")}
                  </div>
                )}

                <button
                  onClick={handleLogout}
                  style={{
                    width: "100%", display: "flex", alignItems: "center", gap: 8,
                    padding: "8px 10px", borderRadius: 8, border: "none",
                    background: "transparent", cursor: "pointer", fontSize: 13, fontWeight: 500,
                    color: "oklch(0.65 0.22 22)", transition: "background 0.15s",
                  }}
                  onMouseEnter={e => (e.currentTarget.style.background = "oklch(0.65 0.22 22 / 0.10)")}
                  onMouseLeave={e => (e.currentTarget.style.background = "transparent")}
                >
                  <LogOut size={14} /> {isDemo ? "Exit demo" : "Sign out"}
                </button>
              </div>
            )}
          </div>

          {/* Collapse toggle */}
          <button
            onClick={() => setCollapsed(c => !c)}
            className="w-full flex items-center justify-center gap-2 rounded-lg p-2 text-xs text-muted-foreground hover:bg-secondary/60 hover:text-foreground transition"
          >
            <ChevronsLeft className={`size-4 transition-transform ${collapsed ? "rotate-180" : ""}`} />
            {!collapsed && "Collapse"}
          </button>
        </div>
      </aside>

      {/* ── Main area ────────────────────────────────────────────────────── */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Header */}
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
              {/* Demo banner */}
              {isDemo && (
                <div style={{ display: "flex", alignItems: "center", gap: 6, padding: "4px 12px", borderRadius: 8, background: "oklch(0.80 0.16 75 / 0.12)", border: "1px solid oklch(0.80 0.16 75 / 0.3)", fontSize: 12, fontWeight: 600, color: "oklch(0.80 0.16 75)" }}>
                  <span style={{ width: 6, height: 6, borderRadius: "50%", background: "oklch(0.80 0.16 75)", display: "inline-block" }} />
                  Demo mode
                </div>
              )}

              <button className="relative size-9 grid place-items-center rounded-lg bg-secondary/60 border border-border/50 hover:bg-secondary transition">
                <Bell className="size-4" />
                <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-destructive glow-dot-danger" />
              </button>

              {/* User pill in header */}
              <div style={{ display: "flex", alignItems: "center", gap: 8, paddingLeft: 12, borderLeft: "1px solid oklch(0.30 0.025 270 / 0.5)" }}>
                <div style={{ width: 32, height: 32, borderRadius: 9, background: "linear-gradient(135deg, oklch(0.70 0.22 285), oklch(0.66 0.20 250))", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 800, color: "white" }}>
                  {initials(session.name)}
                </div>
                <div className="hidden sm:block text-xs leading-tight">
                  <div className="font-medium">{session.name}</div>
                  <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                    <span style={{ fontSize: 10, fontWeight: 700, padding: "1px 5px", borderRadius: 4, background: badge.bg, color: badge.text, display: "inline-flex", alignItems: "center", gap: 3 }}>
                      <RoleIcon role={session.role} />
                      {session.role}
                    </span>
                    {!isDemo && <span className="text-muted-foreground">{session.workspace}</span>}
                  </div>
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