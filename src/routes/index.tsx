import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  Sparkles, ArrowRight, Loader2, ShieldCheck, Zap, Users,
  Building2, Upload, BarChart3, Lock, Clock, Trash2,
  CheckCircle2, X, Play, Database, Bell, Star,
  Copy, Eye, EyeOff, Key, UserPlus, LogIn, Mail,
  User, AlertCircle,
} from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Churnly — AI-Powered Churn Analytics Platform" },
      { name: "description", content: "Predict churn before it happens. Sign in to try instantly or access your company workspace." },
    ],
  }),
  component: LandingPage,
});

// ══════════════════════════════════════════════════════════════════════════
// STORAGE HELPERS
// ══════════════════════════════════════════════════════════════════════════

interface UserAccount {
  id: string;
  name: string;
  email: string;
  password: string;
  createdAt: string;
  type: "demo" | "workspace_admin" | "workspace_employee";
  workspaceCode?: string;
  workspaceName?: string;
  role?: string;
}

interface Workspace {
  id: string;
  code: string;
  company: string;
  adminEmail: string;
  adminPassword: string;
  employeePassword: string;
  plan: string;
  createdAt: string;
}

const USERS_KEY      = "churnly_users";
const WORKSPACES_KEY = "churnly_workspaces";

function getUsers(): UserAccount[] {
  try { return JSON.parse(localStorage.getItem(USERS_KEY) || "[]"); } catch { return []; }
}
function saveUser(u: UserAccount) {
  const all = getUsers().filter(x => x.id !== u.id);
  all.push(u);
  localStorage.setItem(USERS_KEY, JSON.stringify(all));
}
function findUserByEmail(email: string): UserAccount | null {
  return getUsers().find(u => u.email.toLowerCase() === email.toLowerCase()) || null;
}

function getWorkspaces(): Workspace[] {
  try { return JSON.parse(localStorage.getItem(WORKSPACES_KEY) || "[]"); } catch { return []; }
}
function saveWorkspace(ws: Workspace) {
  const all = getWorkspaces();
  all.push(ws);
  localStorage.setItem(WORKSPACES_KEY, JSON.stringify(all));
}
function findWorkspaceByCode(code: string): Workspace | null {
  return getWorkspaces().find(w => w.code.toUpperCase() === code.toUpperCase()) || null;
}
function findWorkspaceByAdminEmail(email: string): Workspace | null {
  return getWorkspaces().find(w => w.adminEmail.toLowerCase() === email.toLowerCase()) || null;
}

function generateWorkspaceCode(company: string): string {
  const prefix = company.replace(/[^a-zA-Z]/g, "").toUpperCase().slice(0, 4) || "WKSP";
  return `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
}

function setSession(data: object) {
  sessionStorage.setItem("churnly_session", JSON.stringify(data));
}

// ══════════════════════════════════════════════════════════════════════════
// TYPING ANIMATION
// ══════════════════════════════════════════════════════════════════════════
function useTyping(items: string[], speed = 55, pause = 2200) {
  const [text, setText] = useState("");
  const [phase, setPhase] = useState<"typing" | "erasing">("typing");
  const [idx, setIdx] = useState(0);
  const [ci, setCi] = useState(0);

  useEffect(() => {
    const w = items[idx];
    if (phase === "typing") {
      if (ci < w.length) { const t = setTimeout(() => setCi(c => c + 1), speed); return () => clearTimeout(t); }
      else { const t = setTimeout(() => setPhase("erasing"), pause); return () => clearTimeout(t); }
    }
    if (phase === "erasing") {
      if (ci > 0) { const t = setTimeout(() => setCi(c => c - 1), speed / 2); return () => clearTimeout(t); }
      else { setIdx(i => (i + 1) % items.length); setPhase("typing"); }
    }
  }, [phase, ci, idx, items, speed, pause]);

  useEffect(() => { setText(items[idx].slice(0, ci)); }, [ci, idx, items]);
  return text;
}

// ══════════════════════════════════════════════════════════════════════════
// SHARED UI PRIMITIVES
// ══════════════════════════════════════════════════════════════════════════
const iStyle: React.CSSProperties = {
  width: "100%", height: 44, borderRadius: 10,
  border: "1px solid oklch(0.30 0.025 270 / 0.6)",
  background: "oklch(0.14 0.018 270)", color: "oklch(0.97 0.005 250)",
  padding: "0 14px", fontSize: 14, outline: "none",
  boxSizing: "border-box", fontFamily: "inherit",
};
const overlayStyle: React.CSSProperties = {
  position: "fixed", inset: 0, zIndex: 100,
  background: "oklch(0.10 0.02 270 / 0.90)", backdropFilter: "blur(8px)",
  display: "flex", alignItems: "center", justifyContent: "center", padding: "1rem",
};
const boxStyle: React.CSSProperties = {
  width: "100%", maxWidth: 460,
  background: "oklch(0.18 0.022 270)",
  border: "1px solid oklch(0.30 0.025 270 / 0.6)",
  borderRadius: 20, padding: "2rem", position: "relative",
  boxShadow: "0 32px 80px -16px oklch(0.08 0.02 270 / 0.8)",
  overflowY: "auto", maxHeight: "90vh",
};
const btnPrimary: React.CSSProperties = {
  width: "100%", height: 46, borderRadius: 12, border: "none", cursor: "pointer",
  background: "linear-gradient(135deg, oklch(0.70 0.22 285), oklch(0.66 0.20 250))",
  color: "white", fontWeight: 700, fontSize: 15,
  display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
  fontFamily: "inherit",
};

function PwInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div style={{ position: "relative" }}>
      <input type={show ? "text" : "password"} value={value} onChange={e => onChange(e.target.value)}
        placeholder={placeholder} style={{ ...iStyle, paddingRight: 44 }} />
      <button type="button" onClick={() => setShow(s => !s)}
        style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)", background: "none", border: "none", cursor: "pointer", color: "oklch(0.60 0.02 270)", padding: 0, display: "flex" }}>
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
        <span style={{ fontSize: 12, fontWeight: 600, color: "oklch(0.68 0.025 260)" }}>{label}</span>
        {hint && <span style={{ fontSize: 11, color: "oklch(0.55 0.02 270)" }}>{hint}</span>}
      </div>
      {children}
    </div>
  );
}

function ErrBox({ msg }: { msg: string }) {
  return (
    <div style={{ padding: "10px 14px", borderRadius: 9, background: "oklch(0.65 0.24 22 / 0.12)", border: "1px solid oklch(0.65 0.24 22 / 0.35)", fontSize: 13, color: "oklch(0.72 0.22 22)", display: "flex", alignItems: "flex-start", gap: 8, lineHeight: 1.5 }}>
      <AlertCircle size={14} style={{ marginTop: 1, flexShrink: 0 }} /> {msg}
    </div>
  );
}

function CloseBtn({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} style={{ position: "absolute", top: 16, right: 16, background: "none", border: "none", cursor: "pointer", color: "oklch(0.60 0.02 270)", padding: 4, display: "flex" }}>
      <X size={18} />
    </button>
  );
}

// ══════════════════════════════════════════════════════════════════════════
// MODAL: DEMO AUTH — smart single form, auto-detects new vs returning user
// ══════════════════════════════════════════════════════════════════════════
function DemoAuthModal({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();

  // Step 1: email only → check if user exists
  // Step 2a: returning user → just password
  // Step 2b: new user → name + password
  const [step, setStep]       = useState<"email" | "returning" | "new">("email");
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState("");

  const [email, setEmail]     = useState("");
  const [name, setName]       = useState("");
  const [pw, setPw]           = useState("");
  const [pw2, setPw2]         = useState("");

  // Step 1 — check email
  const handleEmailSubmit = (e: React.FormEvent) => {
    e.preventDefault(); setError("");
    if (!email.trim()) return;
    const existing = findUserByEmail(email);
    setStep(existing ? "returning" : "new");
  };

  // Step 2a — returning user login
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault(); setError(""); setLoading(true);
    setTimeout(() => {
      const user = findUserByEmail(email)!;
      if (user.password !== pw) { setError("Incorrect password. Please try again."); setLoading(false); return; }
      // If they are a workspace admin, route them to their workspace instead
      if (user.type === "workspace_admin" && user.workspaceCode) {
        const ws = findWorkspaceByCode(user.workspaceCode);
        setSession({ type: "admin", workspace: ws?.company ?? user.workspaceName ?? "Workspace", code: user.workspaceCode, name: user.name, role: "Admin" });
      } else {
        setSession({ type: "demo", workspace: "Demo Session", code: `DEMO-${user.id.slice(0, 4).toUpperCase()}`, name: user.name, role: "Admin", userId: user.id });
      }
      navigate({ to: "/dashboard" });
    }, 700);
  };

  // Step 2b — new user register
  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault(); setError("");
    if (!name.trim()) { setError("Please enter your name."); return; }
    if (pw.length < 6) { setError("Password must be at least 6 characters."); return; }
    if (pw !== pw2) { setError("Passwords do not match."); return; }
    setLoading(true);
    setTimeout(() => {
      const user: UserAccount = {
        id: Math.random().toString(36).slice(2, 10),
        name, email, password: pw,
        createdAt: new Date().toISOString(), type: "demo",
      };
      saveUser(user);
      setSession({ type: "demo", workspace: "Demo Session", code: `DEMO-${user.id.slice(0, 4).toUpperCase()}`, name: user.name, role: "Admin", userId: user.id });
      navigate({ to: "/dashboard" });
    }, 800);
  };

  const isReturning = step === "returning";
  const isNew       = step === "new";
  const existingUser = email ? findUserByEmail(email) : null;

  return (
    <div style={overlayStyle}>
      <div style={boxStyle}>
        <CloseBtn onClick={onClose} />

        {/* Header */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: "1.5rem" }}>
          <div style={{ width: 38, height: 38, borderRadius: 11, background: "linear-gradient(135deg, oklch(0.70 0.22 285), oklch(0.66 0.20 250))", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Zap size={17} color="white" />
          </div>
          <div>
            <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 18 }}>
              {step === "email"     ? "Get started with Churnly" :
               step === "returning" ? `Welcome back, ${existingUser?.name?.split(" ")[0] ?? ""}!` :
               "Create your free account"}
            </div>
            <div style={{ fontSize: 12, color: "oklch(0.68 0.025 260)" }}>
              {step === "email"     ? "Free demo · No credit card · Instant access" :
               step === "returning" ? "Enter your password to continue" :
               "Takes 20 seconds · No credit card"}
            </div>
          </div>
        </div>

        {/* STEP 1 — Email */}
        {step === "email" && (
          <>
            <div style={{ padding: "10px 14px", borderRadius: 9, background: "oklch(0.70 0.22 285 / 0.08)", border: "1px solid oklch(0.70 0.22 285 / 0.25)", fontSize: 12, color: "oklch(0.75 0.15 285)", marginBottom: "1.25rem", lineHeight: 1.6, display: "flex", alignItems: "flex-start", gap: 8 }}>
              <Zap size={13} style={{ marginTop: 1, flexShrink: 0 }} />
              Enter your email — we'll sign you in if you have an account, or create one instantly if you don't.
            </div>
            <form onSubmit={handleEmailSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <Field label="Email address">
                <input type="email" required autoFocus value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" style={iStyle} />
              </Field>
              {error && <ErrBox msg={error} />}
              <button type="submit" style={btnPrimary}>
                Continue <ArrowRight size={15} />
              </button>
            </form>
          </>
        )}

        {/* STEP 2a — Returning user */}
        {step === "returning" && (
          <form onSubmit={handleLogin} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {/* Show email as read-only with change option */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 14px", borderRadius: 10, background: "oklch(0.14 0.018 270)", border: "1px solid oklch(0.30 0.025 270 / 0.5)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ width: 28, height: 28, borderRadius: 8, background: "linear-gradient(135deg, oklch(0.70 0.22 285), oklch(0.66 0.20 250))", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, fontWeight: 800, color: "white", flexShrink: 0 }}>
                  {(existingUser?.name ?? email).slice(0, 1).toUpperCase()}
                </div>
                <span style={{ fontSize: 13, color: "oklch(0.82 0.015 260)" }}>{email}</span>
              </div>
              <button type="button" onClick={() => { setStep("email"); setPw(""); setError(""); }} style={{ fontSize: 12, color: "oklch(0.70 0.22 285)", background: "none", border: "none", cursor: "pointer", fontFamily: "inherit" }}>
                Change
              </button>
            </div>
            <Field label="Password">
              <PwInput value={pw} onChange={setPw} placeholder="Your password" />
            </Field>
            {error && <ErrBox msg={error} />}
            <button type="submit" disabled={loading} style={btnPrimary}>
              {loading ? <Loader2 size={16} style={{ animation: "spin 1s linear infinite" }} /> : <><LogIn size={15} /> Sign in & start demo</>}
            </button>
          </form>
        )}

        {/* STEP 2b — New user */}
        {step === "new" && (
          <form onSubmit={handleRegister} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {/* Show email as read-only with change option */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 14px", borderRadius: 10, background: "oklch(0.14 0.018 270)", border: "1px solid oklch(0.30 0.025 270 / 0.5)" }}>
              <span style={{ fontSize: 13, color: "oklch(0.82 0.015 260)" }}>{email}</span>
              <button type="button" onClick={() => { setStep("email"); setPw(""); setPw2(""); setName(""); setError(""); }} style={{ fontSize: 12, color: "oklch(0.70 0.22 285)", background: "none", border: "none", cursor: "pointer", fontFamily: "inherit" }}>
                Change
              </button>
            </div>
            <Field label="Your name">
              <input required autoFocus value={name} onChange={e => setName(e.target.value)} placeholder="Sarah Johnson" style={iStyle} />
            </Field>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <Field label="Password">
                <PwInput value={pw} onChange={setPw} placeholder="Min 6 chars" />
              </Field>
              <Field label="Confirm">
                <PwInput value={pw2} onChange={setPw2} placeholder="Repeat" />
              </Field>
            </div>
            {error && <ErrBox msg={error} />}
            <button type="submit" disabled={loading} style={btnPrimary}>
              {loading ? <Loader2 size={16} style={{ animation: "spin 1s linear infinite" }} /> : <><Sparkles size={15} /> Create account & start demo</>}
            </button>
            <p style={{ textAlign: "center", fontSize: 12, color: "oklch(0.55 0.02 270)", margin: 0 }}>
              By continuing you agree to our Terms & Privacy Policy.
            </p>
          </form>
        )}
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
// MODAL: CREATE WORKSPACE (admin registers company)
// ══════════════════════════════════════════════════════════════════════════
function CreateWorkspaceModal({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const [step, setStep]       = useState<"form" | "done">("form");
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState("");
  const [copied, setCopied]   = useState(false);
  const [ws, setWs]           = useState<Workspace | null>(null);
  const [form, setForm] = useState({ company: "", adminName: "", adminEmail: "", adminPw: "", adminPw2: "", employeePw: "", plan: "growth" });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm(f => ({ ...f, [k]: e.target.value }));
  const setv = (k: keyof typeof form) => (v: string) => setForm(f => ({ ...f, [k]: v }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault(); setError("");
    if (!form.adminName.trim()) { setError("Please enter your name."); return; }
    if (form.adminPw !== form.adminPw2) { setError("Admin passwords do not match."); return; }
    if (form.adminPw.length < 6) { setError("Admin password must be at least 6 characters."); return; }
    if (form.employeePw.length < 4) { setError("Employee password must be at least 4 characters."); return; }

    const existingUser = findUserByEmail(form.adminEmail);
    const existingWs   = findWorkspaceByAdminEmail(form.adminEmail);

    // Already has a workspace — block and guide them to sign in
    if (existingWs) {
      setError(`A workspace already exists for this email (${existingWs.company} · ${existingWs.code}). Use "Sign in" to access it.`);
      return;
    }

    // Has a demo account but entered a different password — require same password to link accounts
    if (existingUser && existingUser.type === "demo" && existingUser.password !== form.adminPw) {
      setError(`An account already exists for ${form.adminEmail}. Use your existing demo password to upgrade it to a workspace, or use a different email.`);
      return;
    }

    setLoading(true);
    setTimeout(() => {
      const workspace: Workspace = {
        id: Math.random().toString(36).slice(2), code: generateWorkspaceCode(form.company),
        company: form.company, adminEmail: form.adminEmail,
        adminPassword: form.adminPw, employeePassword: form.employeePw,
        plan: form.plan, createdAt: new Date().toISOString(),
      };
      saveWorkspace(workspace);

      // Create new account OR upgrade existing demo account → workspace_admin
      const userId = existingUser?.id ?? Math.random().toString(36).slice(2);
      saveUser({
        id: userId, name: form.adminName, email: form.adminEmail, password: form.adminPw,
        createdAt: existingUser?.createdAt ?? new Date().toISOString(),
        type: "workspace_admin",
        workspaceCode: workspace.code, workspaceName: form.company, role: "Admin",
      });

      setWs(workspace);
      setLoading(false);
      setStep("done");
    }, 1200);
  };

  const copyCode = () => {
    if (ws) { navigator.clipboard.writeText(ws.code); setCopied(true); setTimeout(() => setCopied(false), 2000); }
  };

  const goToDashboard = () => {
    if (!ws) return;
    setSession({ type: "admin", workspace: ws.company, code: ws.code, name: form.adminName, role: "Admin" });
    navigate({ to: "/dashboard" });
  };

  return (
    <div style={overlayStyle}>
      <div style={{ ...boxStyle, maxWidth: step === "done" ? 440 : 500 }}>
        <CloseBtn onClick={onClose} />

        {step === "form" && (
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: "1.5rem" }}>
              <div style={{ width: 38, height: 38, borderRadius: 11, background: "linear-gradient(135deg, oklch(0.70 0.22 285), oklch(0.66 0.20 250))", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Building2 size={17} color="white" />
              </div>
              <div>
                <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 18 }}>Create company workspace</div>
                <div style={{ fontSize: 12, color: "oklch(0.68 0.025 260)" }}>14-day free trial · No credit card</div>
              </div>
            </div>

            <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <Field label="Company name">
                <input required value={form.company} onChange={set("company")} placeholder="Acme Corp" style={iStyle} />
              </Field>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <Field label="Your name">
                  <input required value={form.adminName} onChange={set("adminName")} placeholder="Alex Kim" style={iStyle} />
                </Field>
                <Field label="Work email" hint="Admin login">
                  <input type="email" required value={form.adminEmail} onChange={set("adminEmail")} placeholder="you@company.com" style={iStyle} />
                </Field>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <Field label="Admin password">
                  <PwInput value={form.adminPw} onChange={setv("adminPw")} placeholder="Min 6 chars" />
                </Field>
                <Field label="Confirm password">
                  <PwInput value={form.adminPw2} onChange={setv("adminPw2")} placeholder="Repeat" />
                </Field>
              </div>
              <Field label="Employee access password" hint="Shared with your team">
                <PwInput value={form.employeePw} onChange={setv("employeePw")} placeholder="e.g. acme2025" />
                <div style={{ marginTop: 5, fontSize: 11, color: "oklch(0.60 0.02 270)", display: "flex", alignItems: "center", gap: 5 }}>
                  <Users size={11} color="oklch(0.72 0.16 230)" />
                  All employees use this password + workspace code to join
                </div>
              </Field>

              {/* Plan selector */}
              <div>
                <div style={{ fontSize: 12, fontWeight: 600, color: "oklch(0.68 0.025 260)", marginBottom: 8 }}>Plan</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                  {[
                    { id: "growth",     label: "Growth",     price: "$149/mo", features: ["5 seats", "100K customers", "API access"] },
                    { id: "enterprise", label: "Enterprise",  price: "Custom",  features: ["Unlimited seats", "SSO + SLA", "Dedicated CSM"] },
                  ].map(p => (
                    <div key={p.id} onClick={() => setForm(f => ({ ...f, plan: p.id }))}
                      style={{ padding: 12, borderRadius: 11, cursor: "pointer", transition: "all 0.15s",
                        border: `2px solid ${form.plan === p.id ? "oklch(0.70 0.22 285)" : "oklch(0.30 0.025 270 / 0.5)"}`,
                        background: form.plan === p.id ? "oklch(0.70 0.22 285 / 0.10)" : "oklch(0.14 0.018 270 / 0.4)" }}>
                      <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 2 }}>{p.label}</div>
                      <div style={{ fontSize: 13, color: "oklch(0.70 0.22 285)", fontWeight: 700, marginBottom: 6 }}>{p.price}</div>
                      {p.features.map(f => <div key={f} style={{ fontSize: 11, color: "oklch(0.65 0.02 270)", display: "flex", alignItems: "center", gap: 5, marginBottom: 2 }}><CheckCircle2 size={10} color="oklch(0.74 0.18 150)" />{f}</div>)}
                    </div>
                  ))}
                </div>
              </div>

              {error && <ErrBox msg={error} />}
              <button type="submit" disabled={loading} style={btnPrimary}>
                {loading ? <Loader2 size={16} style={{ animation: "spin 1s linear infinite" }} /> : <><Building2 size={15} /> Create workspace</>}
              </button>
            </form>
          </>
        )}

        {step === "done" && ws && (
          <div style={{ textAlign: "center" }}>
            <div style={{ width: 60, height: 60, borderRadius: 17, margin: "0 auto 1rem", background: "oklch(0.70 0.22 285 / 0.2)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <CheckCircle2 size={30} color="oklch(0.70 0.22 285)" />
            </div>
            <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 800, fontSize: 22, marginBottom: 4 }}>Workspace created!</div>
            <div style={{ fontSize: 13, color: "oklch(0.68 0.025 260)", marginBottom: "1.5rem" }}>{ws.company} · {ws.plan} plan</div>

            {/* Workspace code card */}
            <div style={{ borderRadius: 14, border: "1px solid oklch(0.70 0.22 285 / 0.4)", background: "oklch(0.70 0.22 285 / 0.08)", padding: "1.25rem", marginBottom: "1rem", textAlign: "left" }}>
              <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase" as const, color: "oklch(0.70 0.22 285)", marginBottom: 8 }}>
                Workspace code — share with employees
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ flex: 1, fontFamily: "monospace", fontSize: 26, fontWeight: 800, letterSpacing: "0.08em" }}>{ws.code}</div>
                <button onClick={copyCode} style={{ height: 36, padding: "0 14px", borderRadius: 9, border: "1px solid oklch(0.70 0.22 285 / 0.4)", background: copied ? "oklch(0.74 0.18 150 / 0.2)" : "oklch(0.70 0.22 285 / 0.15)", color: copied ? "oklch(0.74 0.18 150)" : "oklch(0.78 0.18 285)", cursor: "pointer", fontSize: 12, fontWeight: 600, display: "flex", alignItems: "center", gap: 6, fontFamily: "inherit" }}>
                  {copied ? <><CheckCircle2 size={13} /> Copied</> : <><Copy size={13} /> Copy</>}
                </button>
              </div>
              <div style={{ marginTop: 8, fontSize: 12, color: "oklch(0.72 0.025 260)", lineHeight: 1.6 }}>
                Employees enter this code + the employee password you set to join.
              </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: "1.25rem", textAlign: "left" }}>
              <div style={{ padding: "10px 12px", borderRadius: 10, border: "1px solid oklch(0.30 0.025 270 / 0.5)", background: "oklch(0.20 0.022 270)" }}>
                <div style={{ fontSize: 10, color: "oklch(0.60 0.02 270)", fontWeight: 600, marginBottom: 3 }}>YOU SIGN IN AS</div>
                <div style={{ fontSize: 13, fontWeight: 600 }}>Admin</div>
                <div style={{ fontSize: 11, color: "oklch(0.65 0.02 270)", marginTop: 1 }}>Email + admin password</div>
              </div>
              <div style={{ padding: "10px 12px", borderRadius: 10, border: "1px solid oklch(0.30 0.025 270 / 0.5)", background: "oklch(0.20 0.022 270)" }}>
                <div style={{ fontSize: 10, color: "oklch(0.60 0.02 270)", fontWeight: 600, marginBottom: 3 }}>EMPLOYEES USE</div>
                <div style={{ fontSize: 13, fontWeight: 600, fontFamily: "monospace" }}>{ws.code}</div>
                <div style={{ fontSize: 11, color: "oklch(0.65 0.02 270)", marginTop: 1 }}>+ employee password</div>
              </div>
            </div>

            <button onClick={goToDashboard} style={btnPrimary}>
              Go to dashboard <ArrowRight size={15} />
            </button>
            <button onClick={onClose} style={{ width: "100%", marginTop: 8, height: 38, borderRadius: 10, border: "1px solid oklch(0.30 0.025 270)", background: "transparent", color: "oklch(0.65 0.02 270)", cursor: "pointer", fontSize: 13, fontFamily: "inherit" }}>
              Close
            </button>
          </div>
        )}
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
// MODAL: SIGN IN — Admin tab + Employee Join tab
// ══════════════════════════════════════════════════════════════════════════
function SignInModal({ onClose, defaultTab = "admin" }: { onClose: () => void; defaultTab?: "admin" | "employee" }) {
  const navigate = useNavigate();
  const [tab, setTab]       = useState<"admin" | "employee">(defaultTab);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState("");

  // Admin fields
  const [email, setEmail] = useState("");
  const [pw, setPw]       = useState("");

  // Employee fields
  const [empName, setEmpName]   = useState("");
  const [empCode, setEmpCode]   = useState("");
  const [empPw, setEmpPw]       = useState("");
  const [empRole, setEmpRole]   = useState("Analyst");

  const handleAdmin = (e: React.FormEvent) => {
    e.preventDefault(); setError(""); setLoading(true);
    setTimeout(() => {
      // Check if they are a workspace admin
      const ws = findWorkspaceByAdminEmail(email);
      if (ws && ws.adminPassword === pw) {
        setSession({ type: "admin", workspace: ws.company, code: ws.code, name: email.split("@")[0], role: "Admin" });
        navigate({ to: "/dashboard" }); return;
      }
      // Check regular user account (for demo access via sign in)
      const user = findUserByEmail(email);
      if (user && user.password === pw) {
        if (user.type === "workspace_admin" && user.workspaceCode) {
          const userWs = findWorkspaceByCode(user.workspaceCode);
          setSession({ type: "admin", workspace: userWs?.company ?? user.workspaceName ?? "Workspace", code: user.workspaceCode, name: user.name, role: "Admin" });
        } else {
          setSession({ type: "demo", workspace: "Demo Session", code: `DEMO-${user.id.slice(0,4).toUpperCase()}`, name: user.name, role: "Admin", userId: user.id });
        }
        navigate({ to: "/dashboard" }); return;
      }
      // Fallback for first-time demo with no workspaces (dev convenience)
      if (getWorkspaces().length === 0 && getUsers().length === 0) {
        navigate({ to: "/dashboard" }); return;
      }
      setError("Invalid email or password. Check your credentials and try again.");
      setLoading(false);
    }, 900);
  };

  const handleEmployee = (e: React.FormEvent) => {
    e.preventDefault(); setError("");
    if (!empName.trim()) { setError("Please enter your name."); return; }
    setLoading(true);
    setTimeout(() => {
      const ws = findWorkspaceByCode(empCode.trim());
      if (!ws) { setError("Workspace code not found. Ask your admin for the correct code."); setLoading(false); return; }
      if (ws.employeePassword !== empPw) { setError("Incorrect employee password. Ask your admin for the access password."); setLoading(false); return; }
      setSession({ type: "employee", workspace: ws.company, code: ws.code, name: empName, role: empRole });
      navigate({ to: "/dashboard" });
    }, 900);
  };

  return (
    <div style={overlayStyle}>
      <div style={boxStyle}>
        <CloseBtn onClick={onClose} />

        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: "1.5rem" }}>
          <div style={{ width: 38, height: 38, borderRadius: 11, background: "linear-gradient(135deg, oklch(0.70 0.22 285), oklch(0.66 0.20 250))", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Sparkles size={16} color="white" strokeWidth={2.5} />
          </div>
          <div>
            <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 18 }}>Sign in to Churnly</div>
            <div style={{ fontSize: 12, color: "oklch(0.68 0.025 260)" }}>Admin or team member access</div>
          </div>
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", background: "oklch(0.14 0.018 270)", borderRadius: 11, padding: 3, marginBottom: "1.5rem" }}>
          {([["admin","Admin sign in",<LogIn size={13} />], ["employee","Join workspace",<UserPlus size={13} />]] as const).map(([id, label, icon]) => (
            <button key={id} onClick={() => { setTab(id as any); setError(""); }}
              style={{ flex: 1, height: 36, borderRadius: 9, border: "none", cursor: "pointer", background: tab === id ? "oklch(0.26 0.028 270)" : "transparent", color: tab === id ? "oklch(0.97 0.005 250)" : "oklch(0.60 0.02 270)", fontSize: 13, fontWeight: tab === id ? 600 : 400, display: "flex", alignItems: "center", justifyContent: "center", gap: 7, transition: "all 0.15s", fontFamily: "inherit" }}>
              {icon} {label}
            </button>
          ))}
        </div>

        {/* ADMIN */}
        {tab === "admin" && (
          <form onSubmit={handleAdmin} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ padding: "10px 14px", borderRadius: 9, background: "oklch(0.70 0.22 285 / 0.08)", border: "1px solid oklch(0.70 0.22 285 / 0.25)", fontSize: 12, color: "oklch(0.75 0.15 285)", lineHeight: 1.5, display: "flex", alignItems: "flex-start", gap: 8 }}>
              <ShieldCheck size={14} style={{ marginTop: 1, flexShrink: 0 }} />
              Sign in with your admin email and password. Team members should use the <span style={{ textDecoration: "underline", cursor: "pointer" }} onClick={() => setTab("employee")}>Join workspace</span> tab.
            </div>
            <Field label="Email">
              <input type="email" required value={email} onChange={e => setEmail(e.target.value)} placeholder="you@company.com" style={iStyle} />
            </Field>
            <Field label="Password">
              <PwInput value={pw} onChange={setPw} placeholder="Your password" />
            </Field>
            {error && <ErrBox msg={error} />}
            <button type="submit" disabled={loading} style={btnPrimary}>
              {loading ? <Loader2 size={16} style={{ animation: "spin 1s linear infinite" }} /> : <><LogIn size={15} /> Sign in</>}
            </button>
          </form>
        )}

        {/* EMPLOYEE */}
        {tab === "employee" && (
          <form onSubmit={handleEmployee} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ padding: "10px 14px", borderRadius: 9, background: "oklch(0.72 0.16 230 / 0.08)", border: "1px solid oklch(0.72 0.16 230 / 0.25)", fontSize: 12, color: "oklch(0.72 0.16 230)", lineHeight: 1.5, display: "flex", alignItems: "flex-start", gap: 8 }}>
              <Key size={14} style={{ marginTop: 1, flexShrink: 0 }} />
              Ask your admin for the <strong>workspace code</strong> (e.g. ACME-2847) and <strong>employee password</strong>.
            </div>
            <Field label="Your full name">
              <input required value={empName} onChange={e => setEmpName(e.target.value)} placeholder="Sarah Johnson" style={iStyle} />
            </Field>
            <Field label="Workspace code" hint="From your admin">
              <input required value={empCode} onChange={e => setEmpCode(e.target.value.toUpperCase())} placeholder="e.g. ACME-2847"
                style={{ ...iStyle, fontFamily: "monospace", fontSize: 16, letterSpacing: "0.06em" }} />
            </Field>
            <Field label="Employee access password" hint="Set by your admin">
              <PwInput value={empPw} onChange={setEmpPw} placeholder="Company access password" />
            </Field>
            <Field label="Your role">
              <select value={empRole} onChange={e => setEmpRole(e.target.value)} style={{ ...iStyle, appearance: "none", cursor: "pointer" }}>
                <option value="Analyst">Analyst — Upload & analyze data</option>
                <option value="Support">Support — View customer profiles</option>
                <option value="Viewer">Viewer — Read-only dashboards</option>
              </select>
            </Field>
            {error && <ErrBox msg={error} />}
            <button type="submit" disabled={loading} style={btnPrimary}>
              {loading ? <Loader2 size={16} style={{ animation: "spin 1s linear infinite" }} /> : <><UserPlus size={15} /> Join workspace</>}
            </button>
          </form>
        )}
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
// MAIN LANDING PAGE
// ══════════════════════════════════════════════════════════════════════════
function LandingPage() {
  const [modal, setModal] = useState<"demo" | "workspace" | "signin" | "employee" | null>(null);
  const typed = useTyping(["subscription businesses", "SaaS companies", "telecom providers", "OTT platforms", "fintech startups"]);

  return (
    <>
      {modal === "demo"      && <DemoAuthModal      onClose={() => setModal(null)} />}
      {modal === "workspace" && <CreateWorkspaceModal onClose={() => setModal(null)} />}
      {modal === "signin"    && <SignInModal          onClose={() => setModal(null)} defaultTab="admin" />}
      {modal === "employee"  && <SignInModal          onClose={() => setModal(null)} defaultTab="employee" />}

      <div style={{ minHeight: "100vh", background: "oklch(0.16 0.018 270)", color: "oklch(0.97 0.005 250)", fontFamily: "ui-sans-serif, system-ui, sans-serif", backgroundImage: "radial-gradient(1000px 600px at 75% -10%, oklch(0.28 0.10 285 / 0.25), transparent 60%), radial-gradient(800px 500px at -5% 10%, oklch(0.28 0.10 230 / 0.18), transparent 60%)", overflowX: "hidden" }}>
        <div style={{ position: "fixed", inset: 0, pointerEvents: "none", backgroundImage: "linear-gradient(oklch(1 0 0 / 0.03) 1px, transparent 1px), linear-gradient(90deg, oklch(1 0 0 / 0.03) 1px, transparent 1px)", backgroundSize: "32px 32px" }} />

        {/* NAV */}
        <nav style={{ position: "sticky", top: 0, zIndex: 50, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 2rem", height: 64, background: "oklch(0.16 0.018 270 / 0.85)", backdropFilter: "blur(16px)", borderBottom: "1px solid oklch(0.30 0.025 270 / 0.4)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: "linear-gradient(135deg, oklch(0.70 0.22 285), oklch(0.66 0.20 250))", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 4px 16px oklch(0.70 0.22 285 / 0.35)" }}>
              <Sparkles size={16} color="white" strokeWidth={2.5} />
            </div>
            <span style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 17, letterSpacing: "-0.01em" }}>Churnly</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button onClick={() => setModal("employee")} style={{ height: 36, padding: "0 14px", borderRadius: 8, border: "1px solid oklch(0.74 0.18 150 / 0.35)", background: "oklch(0.74 0.18 150 / 0.08)", color: "oklch(0.74 0.18 150)", cursor: "pointer", fontSize: 13, fontWeight: 500, display: "flex", alignItems: "center", gap: 6, fontFamily: "inherit" }}>
              <UserPlus size={13} /> Join workspace
            </button>
            <button onClick={() => setModal("signin")} style={{ height: 36, padding: "0 14px", borderRadius: 8, border: "1px solid oklch(0.30 0.025 270 / 0.6)", background: "transparent", color: "oklch(0.82 0.015 260)", cursor: "pointer", fontSize: 13, fontWeight: 500, fontFamily: "inherit" }}>
              Sign in
            </button>
            <button onClick={() => setModal("workspace")} style={{ height: 36, padding: "0 16px", borderRadius: 8, border: "none", background: "linear-gradient(135deg, oklch(0.70 0.22 285), oklch(0.66 0.20 250))", color: "white", cursor: "pointer", fontSize: 13, fontWeight: 600, boxShadow: "0 4px 16px oklch(0.70 0.22 285 / 0.25)", fontFamily: "inherit" }}>
              Create workspace
            </button>
          </div>
        </nav>

        {/* HERO */}
        <div style={{ maxWidth: 1100, margin: "0 auto", padding: "5rem 2rem 0", position: "relative", zIndex: 1 }}>
          <div style={{ textAlign: "center" }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "6px 16px", borderRadius: 100, border: "1px solid oklch(0.70 0.22 285 / 0.35)", background: "oklch(0.70 0.22 285 / 0.12)", marginBottom: "1.5rem", fontSize: 13, fontWeight: 500 }}>
              <span style={{ width: 7, height: 7, borderRadius: "50%", background: "oklch(0.74 0.18 150)", boxShadow: "0 0 8px oklch(0.74 0.18 150 / 0.8)", display: "inline-block" }} />
              AI-powered churn prediction · Real-time risk alerts
            </div>

            <h1 style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: "clamp(2.4rem, 6vw, 4rem)", fontWeight: 800, letterSpacing: "-0.03em", lineHeight: 1.05, margin: "0 0 1rem" }}>
              Stop churn before it happens<br />
              <span style={{ background: "linear-gradient(135deg, oklch(0.88 0.08 285), oklch(0.70 0.22 285))", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
                for {typed}<span style={{ borderRight: "3px solid oklch(0.70 0.22 285)", animation: "blink 1s step-end infinite", marginLeft: 1, WebkitTextFillColor: "oklch(0.70 0.22 285)" }} />
              </span>
            </h1>

            <p style={{ fontSize: "clamp(1rem, 2vw, 1.15rem)", color: "oklch(0.72 0.025 260)", maxWidth: 580, margin: "0 auto 2.5rem", lineHeight: 1.6 }}>
              Upload your customer dataset and get AI-powered churn predictions, retention playbooks,
              and revenue-at-risk dashboards in under 30 seconds.
            </p>

            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, flexWrap: "wrap", marginBottom: "0.75rem" }}>
              <button onClick={() => setModal("demo")} style={{ height: 52, padding: "0 28px", borderRadius: 14, border: "none", cursor: "pointer", background: "linear-gradient(135deg, oklch(0.70 0.22 285), oklch(0.66 0.20 250))", color: "white", fontWeight: 700, fontSize: 16, display: "flex", alignItems: "center", gap: 10, boxShadow: "0 8px 32px oklch(0.70 0.22 285 / 0.35)", fontFamily: "inherit" }}>
                <Play size={16} fill="white" strokeWidth={0} /> Try free demo
              </button>
              <button onClick={() => setModal("workspace")} style={{ height: 52, padding: "0 24px", borderRadius: 14, cursor: "pointer", border: "1px solid oklch(0.35 0.03 270)", background: "oklch(0.22 0.025 270 / 0.7)", color: "oklch(0.92 0.01 250)", fontWeight: 600, fontSize: 16, display: "flex", alignItems: "center", gap: 8, fontFamily: "inherit" }}>
                <Building2 size={16} /> Create company workspace
              </button>
            </div>

            {/* Auth requirement note */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontSize: 13, color: "oklch(0.60 0.02 270)" }}>
              <Lock size={12} /> Free account required · Sign in or register to get started
            </div>
          </div>

          {/* Stats */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 1, margin: "4rem auto", maxWidth: 600, background: "oklch(0.30 0.025 270 / 0.4)", borderRadius: 16, border: "1px solid oklch(0.30 0.025 270 / 0.4)", overflow: "hidden" }}>
            {[
              { n: "7,043+", label: "Customers analyzed", sub: "across all sessions" },
              { n: "91%",    label: "Model AUC score",    sub: "XGBoost + SHAP" },
              { n: "+34%",   label: "Avg retention lift", sub: "after 30 days" },
            ].map((s, i) => (
              <div key={i} style={{ padding: "1.25rem 1.5rem", background: "oklch(0.20 0.022 270)", textAlign: "center" }}>
                <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 30, fontWeight: 800, letterSpacing: "-0.03em" }}>{s.n}</div>
                <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 2 }}>{s.label}</div>
                <div style={{ fontSize: 11, color: "oklch(0.60 0.02 270)" }}>{s.sub}</div>
              </div>
            ))}
          </div>
        </div>

        {/* ACCESS CARDS */}
        <div style={{ maxWidth: 1100, margin: "0 auto", padding: "0 2rem 5rem", position: "relative", zIndex: 1 }}>
          <h2 style={{ textAlign: "center", fontFamily: "'Space Grotesk', sans-serif", fontSize: "clamp(1.6rem, 4vw, 2.4rem)", fontWeight: 700, letterSpacing: "-0.02em", margin: "0 0 0.75rem" }}>Three ways to use Churnly</h2>
          <p style={{ textAlign: "center", color: "oklch(0.72 0.025 260)", fontSize: 15, marginBottom: "2.5rem" }}>All require a free account — your data stays yours.</p>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "1.25rem" }}>

            {/* Demo */}
            <div style={{ borderRadius: 20, border: "1px solid oklch(0.70 0.22 285 / 0.35)", background: "linear-gradient(160deg, oklch(0.22 0.025 270), oklch(0.18 0.022 270))", padding: "1.75rem", position: "relative", overflow: "hidden" }}>
              <div style={{ position: "absolute", top: -60, right: -60, width: 180, height: 180, borderRadius: "50%", background: "oklch(0.70 0.22 285 / 0.12)" }} />
              <div style={{ width: 46, height: 46, borderRadius: 13, marginBottom: "0.75rem", background: "oklch(0.70 0.22 285 / 0.2)", display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid oklch(0.70 0.22 285 / 0.35)" }}>
                <Zap size={20} color="oklch(0.78 0.18 285)" />
              </div>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase" as const, color: "oklch(0.70 0.22 285)", marginBottom: 6 }}>Free Demo</div>
              <h3 style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 20, fontWeight: 700, margin: "0 0 8px", letterSpacing: "-0.02em" }}>Try in 30 seconds</h3>
              <p style={{ fontSize: 13, color: "oklch(0.72 0.025 260)", lineHeight: 1.6, marginBottom: "1.25rem" }}>Sign in with a free account, upload any CSV, and get instant AI churn analysis.</p>
              <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: "1.25rem" }}>
                {["Free account required (takes 30 sec)", "Upload any CSV / XLSX / JSON", "AI analysis in ~30 seconds", "Session data cleared on tab close"].map((x, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "oklch(0.80 0.015 260)" }}>
                    <CheckCircle2 size={13} color="oklch(0.74 0.18 150)" />{x}
                  </div>
                ))}
              </div>
              <button onClick={() => setModal("demo")} style={btnPrimary}>
                <Play size={13} fill="white" strokeWidth={0} /> Sign in & start demo
              </button>
            </div>

            {/* Admin */}
            <div style={{ borderRadius: 20, border: "1px solid oklch(0.72 0.16 230 / 0.4)", background: "linear-gradient(160deg, oklch(0.22 0.025 270), oklch(0.18 0.022 270))", padding: "1.75rem", position: "relative", overflow: "hidden" }}>
              <div style={{ position: "absolute", top: -60, right: -60, width: 180, height: 180, borderRadius: "50%", background: "oklch(0.72 0.16 230 / 0.08)" }} />
              <div style={{ width: 46, height: 46, borderRadius: 13, marginBottom: "0.75rem", background: "oklch(0.72 0.16 230 / 0.2)", display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid oklch(0.72 0.16 230 / 0.4)" }}>
                <Building2 size={20} color="oklch(0.72 0.16 230)" />
              </div>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase" as const, color: "oklch(0.72 0.16 230)", marginBottom: 6 }}>Company Workspace</div>
              <h3 style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 20, fontWeight: 700, margin: "0 0 8px", letterSpacing: "-0.02em" }}>Create workspace</h3>
              <p style={{ fontSize: 13, color: "oklch(0.72 0.025 260)", lineHeight: 1.6, marginBottom: "1.25rem" }}>Register your company, set passwords, get a workspace code, and invite your entire team.</p>
              <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: "1.25rem" }}>
                {["Persistent datasets & history", "Team collaboration", "Role-based access control", "Isolated company dashboard"].map((x, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "oklch(0.80 0.015 260)" }}>
                    <CheckCircle2 size={13} color="oklch(0.72 0.16 230)" />{x}
                  </div>
                ))}
              </div>
              <button onClick={() => setModal("workspace")} style={{ ...btnPrimary, background: "oklch(0.72 0.16 230 / 0.2)", boxShadow: "none", border: "1px solid oklch(0.72 0.16 230 / 0.5)", color: "oklch(0.82 0.12 230)" }}>
                <Building2 size={15} /> Create workspace — free trial
              </button>
            </div>

            {/* Employee */}
            <div style={{ borderRadius: 20, border: "1px solid oklch(0.74 0.18 150 / 0.35)", background: "linear-gradient(160deg, oklch(0.22 0.025 270), oklch(0.18 0.022 270))", padding: "1.75rem", position: "relative", overflow: "hidden" }}>
              <div style={{ position: "absolute", top: -60, right: -60, width: 180, height: 180, borderRadius: "50%", background: "oklch(0.74 0.18 150 / 0.08)" }} />
              <div style={{ width: 46, height: 46, borderRadius: 13, marginBottom: "0.75rem", background: "oklch(0.74 0.18 150 / 0.2)", display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid oklch(0.74 0.18 150 / 0.4)" }}>
                <UserPlus size={20} color="oklch(0.74 0.18 150)" />
              </div>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase" as const, color: "oklch(0.74 0.18 150)", marginBottom: 6 }}>Employee / Team Member</div>
              <h3 style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: 20, fontWeight: 700, margin: "0 0 8px", letterSpacing: "-0.02em" }}>Join your workspace</h3>
              <p style={{ fontSize: 13, color: "oklch(0.72 0.025 260)", lineHeight: 1.6, marginBottom: "1.25rem" }}>Your admin shared a workspace code and employee password. Enter them to access your company's analytics.</p>
              <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: "1.25rem" }}>
                {[
                  { icon: Key,   text: "Workspace code (e.g. ACME-2847)" },
                  { icon: Lock,  text: "Employee access password" },
                  { icon: Users, text: "Choose your role on join" },
                ].map((item, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13, color: "oklch(0.80 0.015 260)" }}>
                    <item.icon size={13} color="oklch(0.74 0.18 150)" /> {item.text}
                  </div>
                ))}
              </div>
              <button onClick={() => setModal("employee")} style={{ ...btnPrimary, background: "oklch(0.74 0.18 150 / 0.2)", boxShadow: "none", border: "1px solid oklch(0.74 0.18 150 / 0.5)", color: "oklch(0.82 0.15 150)" }}>
                <UserPlus size={15} /> Join workspace
              </button>
            </div>
          </div>
        </div>

        {/* TESTIMONIALS */}
        <div style={{ maxWidth: 1100, margin: "0 auto", padding: "2rem 2rem 4rem", borderTop: "1px solid oklch(0.26 0.025 270 / 0.5)", position: "relative", zIndex: 1 }}>
          <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0.75rem", marginBottom: "2.5rem" }}>
            {["Stripe", "Shopify", "Twilio", "Notion", "Linear", "Vercel"].map(logo => (
              <div key={logo} style={{ padding: "7px 18px", borderRadius: 8, border: "1px solid oklch(0.30 0.025 270 / 0.4)", background: "oklch(0.20 0.022 270)", fontSize: 13, fontWeight: 600, color: "oklch(0.60 0.02 270)" }}>{logo}</div>
            ))}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: "1.25rem" }}>
            {[
              { quote: "Churnly caught 340 at-risk customers we would have missed entirely. We saved $2.1M in ARR in Q3.", author: "Sarah K.", role: "Head of Retention · Stripe" },
              { quote: "The demo took 2 minutes to set up. I had real predictions on my own data before I finished my coffee.", author: "Marcus T.", role: "VP Product · Notion" },
              { quote: "Onboarding the whole 12-person team with the workspace code system took under 10 minutes total.", author: "Priya M.", role: "Customer Success · Vercel" },
            ].map((t, i) => (
              <div key={i} style={{ borderRadius: 16, border: "1px solid oklch(0.30 0.025 270 / 0.4)", background: "oklch(0.20 0.022 270)", padding: "1.5rem" }}>
                <div style={{ display: "flex", gap: 2, marginBottom: "0.75rem" }}>
                  {[1,2,3,4,5].map(s => <Star key={s} size={13} color="oklch(0.80 0.16 75)" fill="oklch(0.80 0.16 75)" />)}
                </div>
                <p style={{ fontSize: 14, color: "oklch(0.82 0.015 260)", lineHeight: 1.6, margin: "0 0 0.75rem", fontStyle: "italic" }}>"{t.quote}"</p>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{t.author}</div>
                <div style={{ fontSize: 12, color: "oklch(0.60 0.02 270)" }}>{t.role}</div>
              </div>
            ))}
          </div>
        </div>

        {/* FINAL CTA */}
        <div style={{ maxWidth: 820, margin: "0 auto", padding: "2rem 2rem 5rem", position: "relative", zIndex: 1 }}>
          <div style={{ borderRadius: 24, border: "1px solid oklch(0.70 0.22 285 / 0.35)", background: "linear-gradient(160deg, oklch(0.22 0.030 285 / 0.6), oklch(0.18 0.022 270))", padding: "3rem 2rem", textAlign: "center" }}>
            <h2 style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: "clamp(1.8rem, 4vw, 2.6rem)", fontWeight: 800, letterSpacing: "-0.03em", margin: "0 0 1rem" }}>Ready to stop churn?</h2>
            <p style={{ fontSize: 15, color: "oklch(0.72 0.025 260)", marginBottom: "2rem", maxWidth: 480, margin: "0 auto 2rem", lineHeight: 1.6 }}>
              Create a free account to try the demo, or register your company workspace and invite your team today.
            </p>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, flexWrap: "wrap" }}>
              <button onClick={() => setModal("demo")} style={{ height: 50, padding: "0 26px", borderRadius: 13, border: "none", cursor: "pointer", background: "linear-gradient(135deg, oklch(0.70 0.22 285), oklch(0.66 0.20 250))", color: "white", fontWeight: 700, fontSize: 15, display: "flex", alignItems: "center", gap: 9, boxShadow: "0 8px 32px oklch(0.70 0.22 285 / 0.35)", fontFamily: "inherit" }}>
                <Play size={14} fill="white" strokeWidth={0} /> Try free demo
              </button>
              <button onClick={() => setModal("workspace")} style={{ height: 50, padding: "0 22px", borderRadius: 13, cursor: "pointer", border: "1px solid oklch(0.35 0.03 270)", background: "oklch(0.22 0.025 270 / 0.7)", color: "oklch(0.92 0.01 250)", fontWeight: 600, fontSize: 15, display: "flex", alignItems: "center", gap: 8, fontFamily: "inherit" }}>
                <Building2 size={15} /> Create workspace
              </button>
              <button onClick={() => setModal("signin")} style={{ height: 50, padding: "0 22px", borderRadius: 13, cursor: "pointer", border: "1px solid oklch(0.30 0.025 270 / 0.6)", background: "transparent", color: "oklch(0.82 0.015 260)", fontWeight: 600, fontSize: 15, display: "flex", alignItems: "center", gap: 8, fontFamily: "inherit" }}>
                <LogIn size={15} /> Sign in
              </button>
            </div>
          </div>
        </div>

        {/* FOOTER */}
        <footer style={{ borderTop: "1px solid oklch(0.26 0.025 270 / 0.5)", padding: "1.5rem 2rem", display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "1rem", position: "relative", zIndex: 1 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <div style={{ width: 28, height: 28, borderRadius: 8, background: "linear-gradient(135deg, oklch(0.70 0.22 285), oklch(0.66 0.20 250))", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Sparkles size={12} color="white" strokeWidth={2.5} />
            </div>
            <span style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 15 }}>Churnly</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "oklch(0.55 0.02 270)" }}>
            <ShieldCheck size={13} /> SOC 2 Type II · GDPR · Region: us-west-2
          </div>
          <div style={{ fontSize: 13, color: "oklch(0.55 0.02 270)" }}>© 2025 Churnly, Inc.</div>
        </footer>

        <style>{`
          @keyframes blink { 0%, 100% { opacity: 1; } 50% { opacity: 0; } }
          @keyframes spin  { to { transform: rotate(360deg); } }
          * { box-sizing: border-box; }
        `}</style>
      </div>
    </>
  );
}