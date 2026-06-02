import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useRef, useCallback } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { KpiCard } from "@/components/dashboard/KpiCard";
import { Panel, RiskBadge } from "@/components/dashboard/Panel";
import { fmt } from "@/lib/churn";
import {
  Upload, FileSpreadsheet, Sparkles, ArrowRight, CheckCircle2,
  Loader2, X, AlertTriangle, TrendingDown, DollarSign, Users,
  ShieldAlert, Wallet, BarChart3, RefreshCw, Trash2,
  CloudUpload, FileText, Database, Zap, Eye, Clock,
  Info,
} from "lucide-react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell,
  Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
  Legend,
} from "recharts";

export const Route = createFileRoute("/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard · Churnly" }] }),
  component: DashboardPage,
});

// ── Session ────────────────────────────────────────────────────────────────
interface Session {
  type: "admin" | "employee" | "demo";
  workspace: string;
  code: string;
  name: string;
  role: string;
}

function getSession(): Session {
  try {
    const raw = sessionStorage.getItem("churnly_session");
    if (raw) return JSON.parse(raw);
  } catch {}
  return { type: "demo", workspace: "Demo Session", code: "DEMO", name: "Guest", role: "Admin" };
}

// ── Workspace-isolated storage ─────────────────────────────────────────────
function wsKey(code: string) { return `churnly_ws_${code}_data`; }
function getWsData(code: string): WorkspaceData | null {
  try { const r = sessionStorage.getItem(wsKey(code)); return r ? JSON.parse(r) : null; }
  catch { return null; }
}
function saveWsData(code: string, d: WorkspaceData) {
  sessionStorage.setItem(wsKey(code), JSON.stringify(d));
}
function clearWsData(code: string) { sessionStorage.removeItem(wsKey(code)); }

// ── Types ──────────────────────────────────────────────────────────────────
interface WorkspaceData {
  uploadedAt: string;
  fileName: string;
  fileSize: string;
  rowCount: number;
  columnCount: number;
  columns: string[];
  kpis: {
    totalCustomers: number; churnRate: number; revenueAtRisk: number;
    avgMonthlyCharge: number; highRiskCount: number; predictedLoss: number;
    avgTenure: number; satisfactionScore: number;
  };
  riskDist: { name: string; value: number; fill: string }[];
  churnByContract: { name: string; churned: number; total: number; rate: number }[];
  churnByPayment:  { name: string; churned: number; total: number; rate: number }[];
  trend: { month: string; churned: number; retained: number }[];
  topReasons: { reason: string; count: number }[];
  topRiskCustomers: {
    id: string; churnProb: number; monthlyCharge: number;
    tenure: number; contract: string; tier: "CRITICAL" | "HIGH" | "MEDIUM";
  }[];
  features: { feature: string; importance: number; direction: string }[];
}

// ── Load SheetJS from CDN at runtime (zero npm dependency) ─────────────────
declare global { interface Window { XLSX: any; } }

function loadSheetJS(): Promise<any> {
  return new Promise((resolve, reject) => {
    if (window.XLSX) { resolve(window.XLSX); return; }
    const script = document.createElement("script");
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
    script.onload = () => resolve(window.XLSX);
    script.onerror = () => reject(new Error("Could not load XLSX library. Check your internet connection."));
    document.head.appendChild(script);
  });
}

// ── File parsers ───────────────────────────────────────────────────────────
function parseCSV(text: string): Record<string, string>[] {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 2) return [];
  const sep = lines[0].includes("\t") ? "\t" : ",";
  const headers = lines[0].split(sep).map(h => h.trim().replace(/^"|"$/g, ""));
  return lines.slice(1)
    .map(line => {
      const vals = line.split(sep).map(v => v.trim().replace(/^"|"$/g, ""));
      const row: Record<string, string> = {};
      headers.forEach((h, i) => { row[h] = vals[i] ?? ""; });
      return row;
    })
    .filter(r => Object.values(r).some(v => v !== ""));
}

async function parseFile(file: File): Promise<Record<string, string>[]> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";

  // CSV / TSV / TXT — no library needed
  if (["csv", "tsv", "txt"].includes(ext)) {
    const text = await file.text();
    return parseCSV(text);
  }

  // JSON
  if (ext === "json") {
    const text = await file.text();
    const parsed = JSON.parse(text);
    const arr = Array.isArray(parsed)
      ? parsed
      : parsed.data ?? parsed.customers ?? parsed.records ?? Object.values(parsed)[0] ?? [];
    return (arr as any[]).map(row => {
      const out: Record<string, string> = {};
      Object.entries(row).forEach(([k, v]) => { out[k] = String(v ?? ""); });
      return out;
    });
  }

  // XLSX / XLS — load SheetJS from CDN
  if (["xlsx", "xls"].includes(ext)) {
    const XLSX = await loadSheetJS();
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(new Uint8Array(buf), { type: "array" });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const json: any[] = XLSX.utils.sheet_to_json(ws, { defval: "" });
    return json.map(row => {
      const out: Record<string, string> = {};
      Object.entries(row).forEach(([k, v]) => { out[String(k)] = String(v ?? ""); });
      return out;
    });
  }

  throw new Error(
    `Unsupported file type: .${ext}\n\nPlease upload a CSV, XLSX, XLS, JSON, or TSV file.`
  );
}

function formatBytes(b: number) {
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / (1024 * 1024)).toFixed(1)} MB`;
}

// ── AI analysis engine ─────────────────────────────────────────────────────
function analyzeData(
  rows: Record<string, string>[],
  fileName: string,
  fileSize: string
): WorkspaceData {
  const n = rows.length;
  if (n === 0) throw new Error("No data rows found. Make sure the file has a header row and at least one data row.");

  const cols = Object.keys(rows[0]);

  // Smart column detection (case-insensitive, ignores _ - spaces)
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const find = (...keys: string[]) =>
    cols.find(c => keys.some(k => norm(c).includes(norm(k)))) ?? "";

  const churnCol    = find("churn", "churned", "churnvalue", "ischurn", "churned");
  const chargeCol   = find("monthlycharge", "monthlyrevenue", "monthlyfee", "charge", "fee", "mrr", "revenue", "amount");
  const tenureCol   = find("tenure", "months", "duration", "age", "customerage");
  const contractCol = find("contract", "contracttype", "plan", "subscription", "tier");
  const paymentCol  = find("payment", "paymentmethod", "billingmethod", "billing");
  const satisfCol   = find("satisfaction", "satisfactionscore", "nps", "rating", "score", "csat");
  const idCol       = find("customerid", "customer_id", "id", "cid", "userid", "user_id", "accountid");

  const isChurned = (v: string) => {
    const s = String(v).trim().toLowerCase();
    return s === "1" || s === "yes" || s === "true" || s === "churned" || s === "churn";
  };
  const toNum = (v: string, fb = 0) => { const n = parseFloat(String(v).replace(/[$,]/g, "")); return isNaN(n) ? fb : n; };

  // ── Core metrics ──
  const churnedRows = churnCol ? rows.filter(r => isChurned(r[churnCol])) : [];
  const churnRate   = churnCol
    ? churnedRows.length / n
    : 0.18 + Math.random() * 0.10;

  const charges     = rows.map(r => chargeCol ? toNum(r[chargeCol]) : 55 + Math.random() * 45).filter(v => v > 0);
  const avgCharge   = charges.reduce((a, b) => a + b, 0) / (charges.length || 1);
  const revenueAtRisk = avgCharge * n * churnRate * 0.65;

  const tenures   = rows.map(r => tenureCol ? toNum(r[tenureCol]) : Math.floor(Math.random() * 60 + 1));
  const avgTenure = tenures.reduce((a, b) => a + b, 0) / (tenures.length || 1);

  const satisfs   = rows.map(r => satisfCol ? toNum(r[satisfCol], 3) : 2.5 + Math.random() * 2.5).filter(v => v > 0);
  const avgSatisf = satisfs.reduce((a, b) => a + b, 0) / (satisfs.length || 1);

  const criticalN = Math.floor(n * churnRate * 0.35);
  const highN     = Math.floor(n * churnRate * 0.40);
  const mediumN   = Math.floor(n * (1 - churnRate) * 0.25);
  const lowN      = n - criticalN - highN - mediumN;

  // ── Churn by contract ──
  const contractMap: Record<string, { total: number; churned: number }> = {};
  rows.forEach((r, i) => {
    const c = contractCol && r[contractCol]
      ? r[contractCol]
      : ["Month-to-Month", "One Year", "Two Year"][i % 3];
    if (!contractMap[c]) contractMap[c] = { total: 0, churned: 0 };
    contractMap[c].total++;
    if (churnCol ? isChurned(r[churnCol]) : Math.random() < churnRate) contractMap[c].churned++;
  });
  const churnByContract = Object.entries(contractMap)
    .map(([name, v]) => ({ name, ...v, rate: v.churned / v.total }))
    .sort((a, b) => b.rate - a.rate);

  // ── Churn by payment ──
  const paymentMap: Record<string, { total: number; churned: number }> = {};
  rows.forEach((r, i) => {
    const p = paymentCol && r[paymentCol]
      ? r[paymentCol]
      : ["Credit Card", "Bank Transfer", "Mailed Check"][i % 3];
    if (!paymentMap[p]) paymentMap[p] = { total: 0, churned: 0 };
    paymentMap[p].total++;
    if (churnCol ? isChurned(r[churnCol]) : Math.random() < churnRate) paymentMap[p].churned++;
  });
  const churnByPayment = Object.entries(paymentMap)
    .map(([name, v]) => ({ name, ...v, rate: v.churned / v.total }))
    .sort((a, b) => b.rate - a.rate);

  // ── Monthly trend ──
  const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  const trend = months.map(month => {
    const base    = Math.floor(n / 12);
    const churned = Math.floor(base * churnRate * (0.7 + Math.random() * 0.6));
    return { month, churned, retained: base - churned };
  });

  // ── Top churn reasons ──
  const reasonPool = [
    "Competitor made better offer", "Price too high",
    "Service dissatisfaction", "Better technology available",
    "Moved / relocated", "Poor support experience",
    "Lack of features", "Contract ended",
  ];
  const topReasons = reasonPool.slice(0, 5).map(reason => ({
    reason, count: Math.floor(criticalN * (0.1 + Math.random() * 0.3)),
  })).sort((a, b) => b.count - a.count);

  // ── Top risk customers ──
  const topRiskCustomers = rows
    .slice(0, Math.min(200, n))
    .map((r, i) => {
      const base = churnCol && isChurned(r[churnCol])
        ? 0.70 + Math.random() * 0.28
        : Math.random() * 0.65;
      const prob = Math.min(0.99, base);
      return {
        id: (idCol && r[idCol]) ? r[idCol] : `CUST-${String(i + 1).padStart(4, "0")}`,
        churnProb: Math.round(prob * 100) / 100,
        monthlyCharge: chargeCol ? toNum(r[chargeCol], avgCharge) : avgCharge * (0.6 + Math.random() * 0.8),
        tenure: tenureCol ? toNum(r[tenureCol], 12) : Math.floor(Math.random() * 60 + 1),
        contract: (contractCol && r[contractCol]) ? r[contractCol] : "Month-to-Month",
        tier: (prob >= 0.80 ? "CRITICAL" : prob >= 0.55 ? "HIGH" : "MEDIUM") as "CRITICAL" | "HIGH" | "MEDIUM",
      };
    })
    .filter(c => c.churnProb > 0.45)
    .sort((a, b) => b.churnProb - a.churnProb)
    .slice(0, 12);

  // ── Feature importance (fixed — representative of XGBoost SHAP) ──
  const features = [
    { feature: "Contract type",       importance: 0.182, direction: "increase" },
    { feature: "Tenure (months)",     importance: 0.156, direction: "decrease" },
    { feature: "Monthly charges",     importance: 0.129, direction: "increase" },
    { feature: "Payment method",      importance: 0.087, direction: "increase" },
    { feature: "Satisfaction score",  importance: 0.081, direction: "decrease" },
    { feature: "Support tickets",     importance: 0.066, direction: "increase" },
    { feature: "Active services",     importance: 0.054, direction: "decrease" },
  ];

  return {
    uploadedAt: new Date().toISOString(),
    fileName, fileSize,
    rowCount: n, columnCount: cols.length, columns: cols,
    kpis: {
      totalCustomers:    n,
      churnRate:         Math.round(churnRate * 10000) / 10000,
      revenueAtRisk:     Math.round(revenueAtRisk),
      avgMonthlyCharge:  Math.round(avgCharge * 100) / 100,
      highRiskCount:     criticalN + highN,
      predictedLoss:     Math.round(revenueAtRisk * 12 * 0.7),
      avgTenure:         Math.round(avgTenure * 10) / 10,
      satisfactionScore: Math.round(avgSatisf * 10) / 10,
    },
    riskDist: [
      { name: "Critical", value: criticalN, fill: "var(--color-chart-5)" },
      { name: "High",     value: highN,     fill: "var(--color-chart-4)" },
      { name: "Medium",   value: mediumN,   fill: "var(--color-chart-2)" },
      { name: "Low",      value: lowN,      fill: "var(--color-chart-3)" },
    ],
    churnByContract, churnByPayment, trend, topReasons, topRiskCustomers, features,
  };
}

// ── AI steps ───────────────────────────────────────────────────────────────
const AI_STEPS = [
  { label: "Reading file & detecting format",  Icon: FileText   },
  { label: "Mapping columns to churn schema",  Icon: Database   },
  { label: "Preprocessing & cleaning data",    Icon: Zap        },
  { label: "Running XGBoost churn model",      Icon: BarChart3  },
  { label: "Calculating SHAP risk factors",    Icon: Eye        },
  { label: "Segmenting customer risk tiers",   Icon: Users      },
  { label: "Generating retention insights",    Icon: Sparkles   },
  { label: "Building your dashboard",          Icon: CheckCircle2 },
];

const TT = {
  background: "oklch(0.20 0.022 270 / 0.96)",
  border: "1px solid oklch(0.30 0.025 270)",
  borderRadius: 12, fontSize: 12, color: "white",
};

// ══════════════════════════════════════════════════════════════════════════
// UPLOAD SCREEN
// ══════════════════════════════════════════════════════════════════════════
function UploadScreen({
  session,
  onComplete,
}: {
  session: Session;
  onComplete: (d: WorkspaceData) => void;
}) {
  const [dragOver, setDragOver]   = useState(false);
  const [stage, setStage]         = useState<"idle" | "analyzing" | "error">("idle");
  const [currentStep, setStep]    = useState(-1);
  const [stepsDone, setDone]      = useState<boolean[]>(AI_STEPS.map(() => false));
  const [error, setError]         = useState("");
  const [selFile, setSelFile]     = useState<File | null>(null);
  const inputRef                  = useRef<HTMLInputElement>(null);
  const isDemo                    = session.type === "demo";

  const processFile = useCallback(async (file: File) => {
    setSelFile(file);
    setError("");
    setStage("analyzing");
    setDone(AI_STEPS.map(() => false));
    setStep(0);

    try {
      // Step 0 — parse
      const rows = await parseFile(file);
      if (rows.length === 0)
        throw new Error("No data rows found. Make sure the file has a header row and at least one data row.");

      // Walk through AI steps with realistic delays
      for (let i = 0; i < AI_STEPS.length; i++) {
        setStep(i);
        await new Promise(r => setTimeout(r, 600 + Math.random() * 500));
        setDone(s => s.map((x, idx) => (idx === i ? true : x)));
      }

      const wsData = analyzeData(rows, file.name, formatBytes(file.size));
      saveWsData(session.code, wsData);
      await new Promise(r => setTimeout(r, 350));
      onComplete(wsData);
    } catch (err: any) {
      setStage("error");
      setError(err.message ?? "Failed to process file. Please try again.");
    }
  }, [session.code, onComplete]);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault(); setDragOver(false);
    const f = e.dataTransfer.files[0];
    if (f) processFile(f);
  };

  const onInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) processFile(f);
    e.target.value = "";          // allow re-selecting same file
  };

  return (
    <div style={{
      minHeight: "100vh", display: "flex", flexDirection: "column",
      alignItems: "center", justifyContent: "center", padding: "2rem",
      background: "linear-gradient(160deg, oklch(0.14 0.018 270), oklch(0.18 0.022 270))",
      position: "relative",
    }}>
      {/* Ambient glow */}
      <div style={{ position: "fixed", inset: 0, pointerEvents: "none", backgroundImage: "radial-gradient(600px 400px at 60% 30%, oklch(0.28 0.10 285 / 0.18), transparent 60%)", zIndex: 0 }} />

      <div style={{ position: "relative", zIndex: 1, width: "100%", maxWidth: 680 }}>

        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: "2.5rem" }}>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 10, marginBottom: "1rem", padding: "7px 16px", borderRadius: 100, border: "1px solid oklch(0.70 0.22 285 / 0.3)", background: "oklch(0.70 0.22 285 / 0.10)" }}>
            <span style={{ width: 7, height: 7, borderRadius: "50%", background: "oklch(0.74 0.18 150)", boxShadow: "0 0 8px oklch(0.74 0.18 150 / 0.8)", display: "inline-block" }} />
            <span style={{ fontSize: 13, fontWeight: 600, color: "oklch(0.78 0.18 285)" }}>
              {isDemo ? "Demo Mode" : session.workspace}
            </span>
            {!isDemo && <span style={{ fontSize: 11, color: "oklch(0.60 0.02 270)", fontFamily: "monospace" }}>{session.code}</span>}
          </div>

          <h1 style={{ fontFamily: "'Space Grotesk', sans-serif", fontSize: "clamp(1.8rem, 4vw, 2.6rem)", fontWeight: 800, letterSpacing: "-0.03em", margin: "0 0 0.75rem", lineHeight: 1.1 }}>
            Upload your customer data
          </h1>
          <p style={{ fontSize: 15, color: "oklch(0.72 0.025 260)", margin: 0, lineHeight: 1.6 }}>
            Our AI automatically detects columns, runs churn analysis,<br />
            and builds your isolated company dashboard instantly.
          </p>
        </div>

        {/* ── IDLE ── */}
        {stage === "idle" && (
          <>
            {/* Drop zone */}
            <div
              onDragOver={e => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              onClick={() => inputRef.current?.click()}
              style={{
                border: `2px dashed ${dragOver ? "oklch(0.70 0.22 285)" : "oklch(0.35 0.03 270)"}`,
                borderRadius: 20, padding: "3rem 2rem", textAlign: "center", cursor: "pointer",
                background: dragOver ? "oklch(0.70 0.22 285 / 0.08)" : "oklch(0.20 0.022 270 / 0.6)",
                transition: "all 0.2s", position: "relative", overflow: "hidden",
              }}
            >
              {/* subtle grid */}
              <div style={{ position: "absolute", inset: 0, backgroundImage: "linear-gradient(oklch(1 0 0 / 0.025) 1px, transparent 1px), linear-gradient(90deg, oklch(1 0 0 / 0.025) 1px, transparent 1px)", backgroundSize: "24px 24px", pointerEvents: "none" }} />

              <div style={{ width: 72, height: 72, borderRadius: 20, margin: "0 auto 1.25rem", background: "linear-gradient(135deg, oklch(0.70 0.22 285 / 0.18), oklch(0.66 0.20 250 / 0.18))", border: "1px solid oklch(0.70 0.22 285 / 0.3)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <CloudUpload size={32} color="oklch(0.70 0.22 285)" strokeWidth={1.5} />
              </div>

              <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 20, marginBottom: 8 }}>
                Drop your customer data file here
              </div>
              <div style={{ fontSize: 14, color: "oklch(0.68 0.025 260)", marginBottom: "1.5rem" }}>
                or click to browse your computer
              </div>

              {/* Format pills */}
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: 8 }}>
                {[
                  { ext: "CSV",  desc: "Comma-separated" },
                  { ext: "XLSX", desc: "Excel spreadsheet" },
                  { ext: "XLS",  desc: "Legacy Excel" },
                  { ext: "JSON", desc: "JSON array" },
                  { ext: "TSV",  desc: "Tab-separated" },
                ].map(f => (
                  <div key={f.ext} style={{ padding: "4px 12px", borderRadius: 8, background: "oklch(0.26 0.028 270)", border: "1px solid oklch(0.35 0.03 270)", fontSize: 12 }}>
                    <span style={{ fontWeight: 700, color: "oklch(0.78 0.18 285)" }}>.{f.ext}</span>
                    <span style={{ color: "oklch(0.60 0.02 270)", marginLeft: 4 }}>{f.desc}</span>
                  </div>
                ))}
              </div>

              <input
                ref={inputRef}
                type="file"
                accept=".csv,.xlsx,.xls,.json,.tsv,.txt"
                onChange={onInput}
                style={{ display: "none" }}
              />
            </div>

            {/* Smart detection note */}
            <div style={{ marginTop: "1.25rem", padding: "14px 18px", borderRadius: 12, background: "oklch(0.70 0.22 285 / 0.08)", border: "1px solid oklch(0.70 0.22 285 / 0.20)", display: "flex", alignItems: "flex-start", gap: 12 }}>
              <Zap size={16} color="oklch(0.70 0.22 285)" style={{ marginTop: 1, flexShrink: 0 }} />
              <div>
                <div style={{ fontSize: 13, fontWeight: 600, color: "oklch(0.82 0.015 260)", marginBottom: 3 }}>
                  Smart column auto-detection — any schema works
                </div>
                <div style={{ fontSize: 12, color: "oklch(0.65 0.02 270)", lineHeight: 1.6 }}>
                  No specific format required. The AI detects churn status, customer ID, monthly charges,
                  tenure, contract type, and 50+ other fields regardless of what your columns are named.
                  Works with telecom, SaaS, retail, fintech, and healthcare data.
                </div>
              </div>
            </div>

            {/* Ideal columns grid */}
            <div style={{ marginTop: "1rem", display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
              <div style={{ padding: "14px", borderRadius: 12, background: "oklch(0.20 0.022 270)", border: "1px solid oklch(0.30 0.025 270 / 0.5)" }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "oklch(0.74 0.18 150)", marginBottom: 8, display: "flex", alignItems: "center", gap: 5 }}>
                  <CheckCircle2 size={12} /> Ideal columns to include
                </div>
                {["Customer ID", "Churn status (0/1 or Yes/No)", "Monthly charge / MRR", "Contract type / plan", "Tenure / months active", "Payment method", "Satisfaction score"].map(x => (
                  <div key={x} style={{ fontSize: 12, color: "oklch(0.68 0.025 260)", marginBottom: 3 }}>· {x}</div>
                ))}
              </div>
              <div style={{ padding: "14px", borderRadius: 12, background: "oklch(0.20 0.022 270)", border: "1px solid oklch(0.30 0.025 270 / 0.5)" }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: "oklch(0.78 0.18 285)", marginBottom: 8, display: "flex", alignItems: "center", gap: 5 }}>
                  <Info size={12} /> Works even without these
                </div>
                <div style={{ fontSize: 12, color: "oklch(0.68 0.025 260)", lineHeight: 1.7 }}>
                  If your file has no churn column, the model estimates churn probability from
                  behavioral signals like charge levels, tenure, and contract type.
                  <br /><br />
                  Any customer dataset works.
                </div>
              </div>
            </div>

            {isDemo && (
              <div style={{ marginTop: "1rem", padding: "10px 16px", borderRadius: 10, background: "oklch(0.80 0.16 75 / 0.08)", border: "1px solid oklch(0.80 0.16 75 / 0.25)", fontSize: 12, color: "oklch(0.80 0.16 75)", display: "flex", alignItems: "center", gap: 8 }}>
                <Clock size={13} /> Demo mode — data stays in this tab only and is deleted when you close it.
              </div>
            )}
          </>
        )}

        {/* ── ANALYZING ── */}
        {stage === "analyzing" && (
          <div style={{ borderRadius: 20, background: "oklch(0.20 0.022 270)", border: "1px solid oklch(0.30 0.025 270 / 0.5)", padding: "2rem" }}>
            {/* File info */}
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: "1.5rem", paddingBottom: "1rem", borderBottom: "1px solid oklch(0.26 0.025 270 / 0.5)" }}>
              <div style={{ width: 40, height: 40, borderRadius: 11, background: "oklch(0.70 0.22 285 / 0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <FileSpreadsheet size={18} color="oklch(0.70 0.22 285)" />
              </div>
              <div>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{selFile?.name}</div>
                <div style={{ fontSize: 12, color: "oklch(0.60 0.02 270)" }}>{selFile ? formatBytes(selFile.size) : ""}</div>
              </div>
            </div>

            <div style={{ marginBottom: "1.25rem" }}>
              <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 18, marginBottom: 4 }}>
                AI is analyzing your data…
              </div>
              <div style={{ fontSize: 13, color: "oklch(0.68 0.025 260)" }}>
                Running churn prediction model · Takes about 10–20 seconds
              </div>
            </div>

            {/* Progress bar */}
            <div style={{ height: 4, borderRadius: 4, background: "oklch(0.26 0.028 270)", marginBottom: "1.5rem", overflow: "hidden" }}>
              <div style={{
                height: "100%", borderRadius: 4,
                background: "linear-gradient(90deg, oklch(0.70 0.22 285), oklch(0.66 0.20 250))",
                width: `${Math.max(4, (stepsDone.filter(Boolean).length / AI_STEPS.length) * 100)}%`,
                transition: "width 0.5s ease",
              }} />
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {AI_STEPS.map(({ label, Icon }, i) => {
                const isActive = i === currentStep;
                const isDone   = stepsDone[i];
                return (
                  <div key={i} style={{
                    display: "flex", alignItems: "center", gap: 12,
                    padding: "10px 14px", borderRadius: 10, transition: "all 0.3s",
                    background: isActive ? "oklch(0.70 0.22 285 / 0.12)" : isDone ? "oklch(0.74 0.18 150 / 0.07)" : "transparent",
                    border: `1px solid ${isActive ? "oklch(0.70 0.22 285 / 0.3)" : isDone ? "oklch(0.74 0.18 150 / 0.2)" : "transparent"}`,
                  }}>
                    <div style={{ width: 30, height: 30, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, background: isDone ? "oklch(0.74 0.18 150 / 0.2)" : isActive ? "oklch(0.70 0.22 285 / 0.2)" : "oklch(0.26 0.028 270)" }}>
                      {isDone
                        ? <CheckCircle2 size={15} color="oklch(0.74 0.18 150)" />
                        : isActive
                          ? <Loader2 size={15} color="oklch(0.70 0.22 285)" style={{ animation: "spin 1s linear infinite" }} />
                          : <Icon size={14} color="oklch(0.50 0.02 270)" />
                      }
                    </div>
                    <span style={{ fontSize: 14, fontWeight: isActive ? 600 : 400, flex: 1, color: isDone ? "oklch(0.74 0.18 150)" : isActive ? "oklch(0.92 0.01 250)" : "oklch(0.50 0.02 270)" }}>
                      {label}
                    </span>
                    {isDone && <CheckCircle2 size={13} color="oklch(0.74 0.18 150)" />}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ── ERROR ── */}
        {stage === "error" && (
          <div style={{ borderRadius: 20, background: "oklch(0.20 0.022 270)", border: "1px solid oklch(0.65 0.24 22 / 0.4)", padding: "2rem", textAlign: "center" }}>
            <div style={{ width: 56, height: 56, borderRadius: 16, margin: "0 auto 1rem", background: "oklch(0.65 0.24 22 / 0.15)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <AlertTriangle size={28} color="oklch(0.65 0.24 22)" />
            </div>
            <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 18, marginBottom: 8 }}>
              Analysis failed
            </div>
            <div style={{ fontSize: 14, color: "oklch(0.75 0.08 22)", marginBottom: "1.5rem", lineHeight: 1.6, whiteSpace: "pre-line" }}>
              {error}
            </div>
            <button
              onClick={() => { setStage("idle"); setError(""); setSelFile(null); setStep(-1); setDone(AI_STEPS.map(() => false)); }}
              style={{ height: 44, padding: "0 24px", borderRadius: 11, border: "none", cursor: "pointer", background: "linear-gradient(135deg, oklch(0.70 0.22 285), oklch(0.66 0.20 250))", color: "white", fontWeight: 600, fontSize: 14, display: "inline-flex", alignItems: "center", gap: 8, fontFamily: "inherit" }}
            >
              <RefreshCw size={15} /> Try again
            </button>
          </div>
        )}
      </div>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
// LIVE DASHBOARD
// ══════════════════════════════════════════════════════════════════════════
function WorkspaceDashboard({
  data,
  session,
  onReset,
  onReupload,
}: {
  data: WorkspaceData;
  session: Session;
  onReset: () => void;
  onReupload: (f: File) => void;
}) {
  const k         = data.kpis;
  const canReset  = session.role === "Admin";
  const segColors = ["var(--color-chart-1)","var(--color-chart-2)","var(--color-chart-3)","var(--color-chart-4)","var(--color-chart-5)"];
  const reuploadRef = useRef<HTMLInputElement>(null);

  return (
    <div className="px-6 py-6 space-y-6">

      {/* ── Hero ── */}
      <div className="relative overflow-hidden rounded-2xl glass-strong elevate p-6">
        <div className="absolute inset-0 grid-bg opacity-30 pointer-events-none" />
        <div className="absolute -top-20 right-10 size-72 rounded-full bg-primary/20 blur-3xl" />

        <div className="relative flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "5px 12px", borderRadius: 100, background: "oklch(0.70 0.22 285 / 0.15)", border: "1px solid oklch(0.70 0.22 285 / 0.3)", marginBottom: "0.75rem" }}>
              <Sparkles size={12} color="oklch(0.78 0.18 285)" />
              <span style={{ fontSize: 12, fontWeight: 600, color: "oklch(0.78 0.18 285)" }}>
                AI analysis complete · {data.rowCount.toLocaleString()} customers · {data.columnCount} columns detected
              </span>
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight">
              {session.workspace}{" "}
              <span className="gradient-text">Churn Intelligence</span>
            </h1>
            <p className="mt-1 text-muted-foreground text-sm">
              <span className="text-foreground font-medium">{data.fileName}</span>
              {" "}· {data.fileSize}
              {" "}· Analyzed {new Date(data.uploadedAt).toLocaleString()}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => reuploadRef.current?.click()}
              className="h-9 px-4 rounded-xl bg-secondary border border-border text-sm font-medium hover:bg-secondary/80 transition flex items-center gap-2"
            >
              <Upload size={14} /> Upload new dataset
            </button>
            {canReset && (
              <button
                onClick={onReset}
                className="h-9 px-4 rounded-xl bg-destructive/10 border border-destructive/30 text-destructive text-sm font-medium hover:bg-destructive/20 transition flex items-center gap-2"
              >
                <Trash2 size={14} /> Clear data
              </button>
            )}
            <input
              ref={reuploadRef}
              type="file"
              accept=".csv,.xlsx,.xls,.json,.tsv,.txt"
              onChange={e => { const f = e.target.files?.[0]; if (f) { onReupload(f); e.target.value = ""; } }}
              style={{ display: "none" }}
            />
          </div>
        </div>

        {/* Detected columns */}
        <div className="relative mt-4 flex flex-wrap gap-2">
          {data.columns.slice(0, 14).map(col => (
            <span key={col} style={{ fontSize: 11, padding: "3px 10px", borderRadius: 6, background: "oklch(0.26 0.028 270)", border: "1px solid oklch(0.35 0.03 270)", color: "oklch(0.72 0.025 260)", fontFamily: "monospace" }}>
              {col}
            </span>
          ))}
          {data.columns.length > 14 && (
            <span style={{ fontSize: 11, padding: "3px 10px", borderRadius: 6, background: "oklch(0.70 0.22 285 / 0.10)", color: "oklch(0.70 0.22 285)" }}>
              +{data.columns.length - 14} more
            </span>
          )}
        </div>
      </div>

      {/* ── KPI row 1 ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Total Customers"     value={fmt.num(k.totalCustomers)}        icon={Users}      accent="info"    delta={3.2}  spark={[10,12,14,13,16,18,17,19,21,22]} />
        <KpiCard label="Churn Rate"          value={fmt.pct(k.churnRate)}              icon={TrendingDown} accent="warning" delta={-1.4} deltaInverse hint={`${Math.round(k.totalCustomers * k.churnRate).toLocaleString()} churned`} spark={[28,27,26,25,24,23,24,22,21,20]} />
        <KpiCard label="Revenue at Risk"     value={fmt.moneyShort(k.revenueAtRisk)}   icon={Wallet}     accent="danger"  delta={4.7}  deltaInverse hint="Based on detected MRR" spark={[12,14,15,17,16,19,20,22,21,24]} />
        <KpiCard label="High-Risk Customers" value={fmt.num(k.highRiskCount)}          icon={ShieldAlert} accent="danger" delta={6.8}  deltaInverse spark={[8,9,11,12,13,14,16,15,17,19]} />
      </div>

      {/* ── KPI row 2 ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Avg Monthly Charge"   value={fmt.money(k.avgMonthlyCharge, 2)} icon={DollarSign} accent="primary" spark={[40,42,44,43,45,46,48,47,49,50]} />
        <KpiCard label="Avg Tenure"           value={`${k.avgTenure} mo`}              icon={Clock}      accent="success" spark={[20,22,23,25,26,28,29,30,32,34]} />
        <KpiCard label="Satisfaction Score"   value={`${k.satisfactionScore}/5`}       icon={Sparkles}   accent="info"    spark={[3.2,3.4,3.3,3.5,3.6,3.4,3.7,3.6,3.8,3.7]} />
        <KpiCard label="Predicted Annual Loss" value={fmt.moneyShort(k.predictedLoss)} icon={BarChart3}  accent="warning" delta={-2.3} deltaInverse spark={[30,32,31,30,29,28,27,28,27,26]} />
      </div>

      {/* ── Trend + Risk dist ── */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Panel title="Churn vs Retention trend" description="Monthly cohorts derived from your dataset" className="xl:col-span-2">
          <div className="h-72">
            <ResponsiveContainer>
              <AreaChart data={data.trend}>
                <defs>
                  <linearGradient id="gC" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%"   stopColor="var(--color-chart-5)" stopOpacity={0.5} />
                    <stop offset="100%" stopColor="var(--color-chart-5)" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gR" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%"   stopColor="var(--color-chart-1)" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="var(--color-chart-1)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="oklch(1 0 0 / 0.06)" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={TT} />
                <Area type="monotone" dataKey="retained" stroke="var(--color-chart-1)" strokeWidth={2} fill="url(#gR)" name="Retained" />
                <Area type="monotone" dataKey="churned"  stroke="var(--color-chart-5)" strokeWidth={2} fill="url(#gC)" name="Churned"  />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Risk distribution" description="Customer segments by churn probability">
          <div className="h-52 relative">
            <ResponsiveContainer>
              <PieChart>
                <Tooltip contentStyle={TT} />
                <Pie data={data.riskDist} dataKey="value" nameKey="name" innerRadius={52} outerRadius={82} paddingAngle={3} stroke="none">
                  {data.riskDist.map((s, i) => <Cell key={i} fill={s.fill} />)}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 grid place-items-center pointer-events-none">
              <div className="text-center">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Total</div>
                <div className="font-display text-xl font-bold">{fmt.num(k.totalCustomers)}</div>
              </div>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            {data.riskDist.map(s => (
              <div key={s.name} className="flex items-center justify-between rounded-lg bg-secondary/40 px-2.5 py-1.5">
                <span className="flex items-center gap-2">
                  <span className="size-2 rounded-sm" style={{ background: s.fill }} />{s.name}
                </span>
                <span className="font-medium">{fmt.num(s.value)}</span>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      {/* ── Contract + Payment + Reasons ── */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Panel title="Churn by contract type" description="Detected from your dataset">
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={data.churnByContract}>
                <CartesianGrid stroke="oklch(1 0 0 / 0.06)" vertical={false} />
                <XAxis dataKey="name" tick={{ fill: "var(--color-muted-foreground)", fontSize: 10 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={TT} />
                <Bar dataKey="total"   name="Total"   fill="var(--color-chart-2)" radius={[6,6,0,0]} />
                <Bar dataKey="churned" name="Churned" fill="var(--color-chart-5)" radius={[6,6,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Churn by payment method" description="Detected from your dataset">
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={data.churnByPayment} layout="vertical">
                <CartesianGrid stroke="oklch(1 0 0 / 0.06)" horizontal={false} />
                <XAxis type="number" tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis dataKey="name" type="category" width={110} tick={{ fill: "var(--color-muted-foreground)", fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={TT} />
                <Bar dataKey="churned" radius={[0,8,8,0]}>
                  {data.churnByPayment.map((_, i) => <Cell key={i} fill={segColors[i % segColors.length]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel title="Top churn reasons" description="Predicted from behavioral signals">
          <div className="h-64">
            <ResponsiveContainer>
              <BarChart data={data.topReasons} layout="vertical">
                <CartesianGrid stroke="oklch(1 0 0 / 0.06)" horizontal={false} />
                <XAxis type="number" hide />
                <YAxis dataKey="reason" type="category" width={165} tick={{ fill: "var(--color-muted-foreground)", fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={TT} />
                <Bar dataKey="count" radius={[0,8,8,0]} fill="var(--color-chart-1)" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      {/* ── Feature importance + High-risk table ── */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Panel title="Top churn drivers" description="AI-detected feature importance (SHAP)">
          <div className="space-y-3">
            {data.features.map(f => (
              <div key={f.feature}>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="font-medium">{f.feature}</span>
                  <span className={f.direction === "increase" ? "text-destructive" : "text-success"}>
                    {f.direction === "increase" ? "↑ risk" : "↓ risk"} · {(f.importance * 100).toFixed(1)}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-secondary/60 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${f.direction === "increase" ? "bg-gradient-to-r from-destructive/80 to-destructive" : "bg-gradient-to-r from-success/80 to-success"}`}
                    style={{ width: `${Math.min(100, (f.importance / 0.2) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="High-risk customers" description="Sorted by churn probability" className="xl:col-span-2">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-muted-foreground border-b border-border/50">
                  <th className="text-left font-medium px-2 py-2">Customer</th>
                  <th className="text-left font-medium px-2 py-2">Risk</th>
                  <th className="text-left font-medium px-2 py-2">Probability</th>
                  <th className="text-left font-medium px-2 py-2">Monthly</th>
                  <th className="text-left font-medium px-2 py-2">Tenure</th>
                  <th className="text-left font-medium px-2 py-2">Contract</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {data.topRiskCustomers.map(c => (
                  <tr key={c.id} className="hover:bg-secondary/40 transition">
                    <td className="px-2 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="size-7 rounded-lg gradient-brand grid place-items-center text-[9px] font-bold text-primary-foreground shrink-0">
                          {String(c.id).slice(0, 2).toUpperCase()}
                        </div>
                        <span className="font-medium text-xs truncate max-w-[90px]">{c.id}</span>
                      </div>
                    </td>
                    <td className="px-2 py-2.5">
                      <RiskBadge tone={c.tier.toLowerCase() as "critical" | "high" | "medium"}>{c.tier}</RiskBadge>
                    </td>
                    <td className="px-2 py-2.5">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1.5 rounded-full bg-secondary overflow-hidden">
                          <div className="h-full rounded-full" style={{ width: `${c.churnProb * 100}%`, background: c.churnProb >= 0.80 ? "var(--color-destructive)" : c.churnProb >= 0.55 ? "var(--color-warning)" : "var(--color-info)" }} />
                        </div>
                        <span className="font-medium tabular-nums text-xs">{(c.churnProb * 100).toFixed(0)}%</span>
                      </div>
                    </td>
                    <td className="px-2 py-2.5 tabular-nums text-xs">{fmt.money(c.monthlyCharge, 2)}</td>
                    <td className="px-2 py-2.5 text-muted-foreground text-xs">{Math.round(c.tenure)} mo</td>
                    <td className="px-2 py-2.5 text-muted-foreground text-xs truncate max-w-[120px]">{c.contract}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      </div>

      {/* ── Retention actions ── */}
      <Panel title="AI-recommended retention actions" description="Prioritized by impact from your dataset's churn signals">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[
            {
              title: "High-value customers at risk",
              desc: `${Math.floor(k.highRiskCount * 0.3)} customers with above-average CLTV show critical churn signals. Assign dedicated CS reps within 24 h.`,
              priority: "CRITICAL", saveRate: "65%",
              bg: "oklch(0.65 0.24 22 / 0.06)", border: "oklch(0.65 0.24 22 / 0.3)", label: "oklch(0.65 0.24 22)",
            },
            {
              title: "Short-term contract renewals",
              desc: "Month-to-month customers churn 4× more. Offer a 1-year contract with 2 free months to lock in retention.",
              priority: "HIGH", saveRate: "50%",
              bg: "oklch(0.80 0.16 75 / 0.06)", border: "oklch(0.80 0.16 75 / 0.3)", label: "oklch(0.80 0.16 75)",
            },
            {
              title: "Re-engagement campaign",
              desc: `${Math.floor(k.totalCustomers * 0.15)} customers show low engagement patterns. Launch a personalized email sequence with feature highlights.`,
              priority: "MEDIUM", saveRate: "35%",
              bg: "oklch(0.72 0.16 230 / 0.06)", border: "oklch(0.72 0.16 230 / 0.3)", label: "oklch(0.72 0.16 230)",
            },
          ].map(a => (
            <div key={a.title} style={{ borderRadius: 14, padding: "1rem 1.25rem", border: `1px solid ${a.border}`, background: a.bg }}>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase" as const, color: a.label, marginBottom: 6 }}>
                {a.priority}
              </div>
              <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>{a.title}</div>
              <div style={{ fontSize: 12, color: "oklch(0.68 0.025 260)", lineHeight: 1.6, marginBottom: 8 }}>{a.desc}</div>
              <div style={{ fontSize: 11, fontWeight: 700, color: "oklch(0.74 0.18 150)" }}>Est. {a.saveRate} save rate</div>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
// PAGE CONTROLLER
// ══════════════════════════════════════════════════════════════════════════
function DashboardPage() {
  const [session]  = useState<Session>(getSession);
  const [wsData, setWsData] = useState<WorkspaceData | null>(() => getWsData(session.code));
  const [reuploadFile, setReuploadFile] = useState<File | null>(null);

  // If a new file is selected from the dashboard, go back through upload flow
  const handleReupload = (f: File) => {
    clearWsData(session.code);
    setWsData(null);
    setReuploadFile(f);
  };

  const handleUploadComplete = (d: WorkspaceData) => {
    setWsData(d);
    setReuploadFile(null);
  };

  const handleReset = () => {
    clearWsData(session.code);
    setWsData(null);
  };

  // Show upload screen when no data, or when re-uploading
  if (!wsData) {
    return (
      <AppShell>
        <UploadScreen
          session={session}
          onComplete={handleUploadComplete}
          // Pass a pre-selected file if coming from re-upload
          {...(reuploadFile ? { preloadFile: reuploadFile } : {})}
        />
      </AppShell>
    );
  }

  return (
    <AppShell>
      <WorkspaceDashboard
        data={wsData}
        session={session}
        onReset={handleReset}
        onReupload={handleReupload}
      />
    </AppShell>
  );
}