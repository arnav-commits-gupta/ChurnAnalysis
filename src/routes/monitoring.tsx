import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Panel, RiskBadge } from "@/components/dashboard/Panel";
import { churn, fmt, riskLevel } from "@/lib/churn";
import { Activity, AlertCircle, CreditCard, LogIn, PlayCircle, Wifi, MessageSquare, X } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis, CartesianGrid } from "recharts";

export const Route = createFileRoute("/monitoring")({
  head: () => ({ meta: [{ title: "Live monitoring · Churnly" }] }),
  component: Monitoring,
});

const eventTypes = [
  { k: "login", icon: LogIn, label: "Login", tone: "info" },
  { k: "stream", icon: PlayCircle, label: "Stream session", tone: "info" },
  { k: "payment", icon: CreditCard, label: "Payment retry", tone: "warning" },
  { k: "support", icon: MessageSquare, label: "Support ticket opened", tone: "warning" },
  { k: "cancel", icon: AlertCircle, label: "Visited cancel page", tone: "danger" },
  { k: "outage", icon: Wifi, label: "Connectivity issue", tone: "warning" },
] as const;

type Ev = { id: string; ts: number; type: typeof eventTypes[number]; customer: typeof churn.customers[number] };

const tooltipStyle = {
  background: "oklch(0.20 0.022 270 / 0.95)",
  border: "1px solid oklch(0.30 0.025 270)",
  borderRadius: 12,
  fontSize: 12,
  color: "white",
};

function Monitoring() {
  const [events, setEvents] = useState<Ev[]>(() => seed(8));
  const [series, setSeries] = useState(() =>
    Array.from({ length: 30 }, (_, i) => ({ t: i, eps: 30 + Math.round(Math.sin(i / 3) * 12 + Math.random() * 8) }))
  );
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const a = setInterval(() => {
      setEvents((prev) => [makeEvent(), ...prev].slice(0, 30));
      setTick((t) => t + 1);
    }, 1800);
    const b = setInterval(() => {
      setSeries((prev) => [...prev.slice(1), { t: prev[prev.length - 1].t + 1, eps: 30 + Math.round(Math.sin(prev.length / 3) * 12 + Math.random() * 14) }]);
    }, 1500);
    return () => { clearInterval(a); clearInterval(b); };
  }, []);

  const eps = series[series.length - 1].eps;
  const activeAlerts = events.filter((e) => e.type.tone !== "info").slice(0, 6);

  return (
    <AppShell>
      <div className="px-6 py-6 space-y-5">
        <div className="flex items-end justify-between">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-success/15 text-success text-[11px] font-medium mb-2">
              <span className="size-1.5 rounded-full bg-success glow-dot animate-pulse-soft" /> Streaming live · {tick} new events
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Real-time operations</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Watch incoming customer signals and react to risk in real time.
            </p>
          </div>
          <div className="hidden md:flex items-center gap-2 text-xs text-muted-foreground">
            <kbd className="px-1.5 py-0.5 rounded border border-border bg-secondary/60">Region</kbd> us-west-2
            <kbd className="px-1.5 py-0.5 rounded border border-border bg-secondary/60">Pipeline</kbd> kafka-prod
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <LiveStat label="Events / sec" value={String(eps)} tone="primary" />
          <LiveStat label="Open alerts" value={String(activeAlerts.length)} tone="danger" />
          <LiveStat label="Predictions / min" value={fmt.num(820 + tick * 4)} tone="info" />
          <LiveStat label="Pipeline latency" value="82 ms" tone="success" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Panel title="Live event throughput" description="Events ingested per second" className="lg:col-span-2">
            <div className="h-72">
              <ResponsiveContainer>
                <AreaChart data={series}>
                  <defs>
                    <linearGradient id="gE" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--color-chart-1)" stopOpacity={0.55} />
                      <stop offset="100%" stopColor="var(--color-chart-1)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="oklch(1 0 0 / 0.06)" vertical={false} />
                  <XAxis dataKey="t" tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area type="monotone" dataKey="eps" stroke="var(--color-chart-1)" strokeWidth={2.5} fill="url(#gE)" isAnimationActive={false} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel title="Active alerts" description="Critical signals needing attention">
            <div className="space-y-2.5">
              {activeAlerts.length === 0 && (
                <div className="text-xs text-muted-foreground">All clear — nothing on fire 🎉</div>
              )}
              {activeAlerts.map((e) => {
                const Icon = e.type.icon;
                const r = riskLevel(e.customer.churnScore);
                return (
                  <div key={e.id} className="flex items-start gap-3 p-3 rounded-xl bg-secondary/40 border border-border/40">
                    <div className={`size-9 rounded-lg grid place-items-center ${
                      e.type.tone === "danger" ? "bg-destructive/15 text-destructive" : "bg-warning/15 text-warning"
                    }`}>
                      <Icon className="size-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{e.type.label}</div>
                      <div className="text-[11px] text-muted-foreground truncate">{e.customer.id} · {e.customer.city}</div>
                    </div>
                    <RiskBadge tone={r.tone}>{e.customer.churnScore}</RiskBadge>
                  </div>
                );
              })}
            </div>
          </Panel>
        </div>

        <Panel title="Live event stream" description="Most recent customer signals">
          <div className="space-y-1.5 max-h-[480px] overflow-y-auto pr-1">
            {events.map((e) => {
              const Icon = e.type.icon;
              const r = riskLevel(e.customer.churnScore);
              const tone = {
                info: "text-info bg-info/10",
                warning: "text-warning bg-warning/10",
                danger: "text-destructive bg-destructive/10",
              }[e.type.tone];
              return (
                <div key={e.id} className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-secondary/40 transition group">
                  <span className="text-[10px] tabular-nums text-muted-foreground w-16">{new Date(e.ts).toLocaleTimeString()}</span>
                  <span className={`size-7 rounded-md grid place-items-center ${tone}`}>
                    <Icon className="size-3.5" />
                  </span>
                  <span className="text-sm font-medium flex-1 truncate">{e.type.label}</span>
                  <span className="text-xs text-muted-foreground hidden md:inline">{e.customer.id}</span>
                  <RiskBadge tone={r.tone}>{r.label}</RiskBadge>
                  <button className="opacity-0 group-hover:opacity-100 size-6 grid place-items-center rounded text-muted-foreground hover:bg-secondary">
                    <X className="size-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>
    </AppShell>
  );
}

function LiveStat({ label, value, tone }: { label: string; value: string; tone: "primary" | "danger" | "info" | "success" }) {
  const map = {
    primary: "text-primary",
    danger: "text-destructive",
    info: "text-info",
    success: "text-success",
  };
  return (
    <div className="rounded-2xl glass elevate p-4">
      <div className="flex items-center gap-2">
        <Activity className={`size-3.5 ${map[tone]}`} />
        <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</span>
      </div>
      <div className="font-display text-2xl font-bold mt-1.5 tabular-nums">{value}</div>
    </div>
  );
}

function makeEvent(): Ev {
  const c = churn.customers[Math.floor(Math.random() * churn.customers.length)];
  const t = eventTypes[Math.floor(Math.random() * eventTypes.length)];
  return { id: Math.random().toString(36).slice(2), ts: Date.now(), type: t, customer: c };
}
function seed(n: number): Ev[] {
  return Array.from({ length: n }, () => ({ ...makeEvent(), ts: Date.now() - Math.floor(Math.random() * 60000) }));
}
