import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { Panel, RiskBadge } from "@/components/dashboard/Panel";
import { churn, fmt, riskLevel, recommendAction } from "@/lib/churn";
import { ArrowLeft, Phone, Mail, MessageSquare, Gift, ShieldCheck, Activity, AlertTriangle, CheckCircle2, Zap } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, RadarChart, PolarGrid, PolarAngleAxis, Radar, PolarRadiusAxis } from "recharts";

export const Route = createFileRoute("/customers/$id")({
  head: ({ params }) => ({
    meta: [{ title: `Customer ${params.id} · Churnly` }],
  }),
  component: CustomerDetail,
  notFoundComponent: () => (
    <AppShell>
      <div className="p-12 text-center">
        <h1 className="font-display text-2xl">Customer not found</h1>
        <Link to="/customers" className="text-primary text-sm">Back to customers</Link>
      </div>
    </AppShell>
  ),
});

const tooltipStyle = {
  background: "oklch(0.20 0.022 270 / 0.95)",
  border: "1px solid oklch(0.30 0.025 270)",
  borderRadius: 12,
  fontSize: 12,
  color: "white",
};

function CustomerDetail() {
  const { id } = Route.useParams();
  const c = churn.customers.find((x) => x.id === id);
  if (!c) throw notFound();
  const r = riskLevel(c.churnScore);

  const activity = Array.from({ length: 30 }, (_, i) => ({
    day: i + 1,
    sessions: Math.max(0, Math.round(8 - i * 0.15 + Math.sin(i / 3) * 3 + Math.random() * 2)),
    minutes: Math.max(0, Math.round(40 - i * 0.5 + Math.sin(i / 4) * 12)),
  }));

  const radar = [
    { axis: "Engagement", value: c.engagementScore },
    { axis: "Loyalty", value: c.loyaltyScore },
    { axis: "Satisfaction", value: c.satisfaction * 20 },
    { axis: "Support Risk", value: 100 - c.supportRisk },
    { axis: "Activity", value: 100 - c.inactivityScore * 2 },
    { axis: "Tenure", value: Math.min(100, c.tenure * 1.4) },
  ];

  const timeline = [
    { t: "2 hours ago", title: "Logged in from new device", tone: "info" as const, icon: Activity },
    { t: "Yesterday", title: "Streamed 3 movies (-58% vs avg)", tone: "warning" as const, icon: AlertTriangle },
    { t: "3 days ago", title: "Opened support ticket #4129", tone: "warning" as const, icon: MessageSquare },
    { t: "5 days ago", title: "Failed payment retry succeeded", tone: "success" as const, icon: CheckCircle2 },
    { t: "12 days ago", title: "Visited cancellation page", tone: "danger" as const, icon: AlertTriangle },
    { t: `${c.tenure} mo ago`, title: "Joined Churnly platform", tone: "info" as const, icon: Zap },
  ];

  return (
    <AppShell>
      <div className="px-6 py-6 space-y-5">
        <Link to="/customers" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-3.5" /> Back to customers
        </Link>

        {/* Hero */}
        <div className="relative overflow-hidden rounded-2xl glass-strong elevate p-6">
          <div className="absolute -top-20 -right-10 size-72 rounded-full bg-primary/20 blur-3xl" />
          <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <div className="size-16 rounded-2xl gradient-brand grid place-items-center text-lg font-bold text-primary-foreground elevate">
                {c.id.slice(0, 2)}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="font-display text-2xl font-bold tracking-tight">{c.id}</h1>
                  <RiskBadge tone={r.tone}>{r.label} risk</RiskBadge>
                </div>
                <div className="text-sm text-muted-foreground mt-1">
                  {c.gender} · {c.age}y · {c.city}, CA · Customer for {c.tenure} months
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <ActionBtn icon={Mail} label="Email" />
              <ActionBtn icon={Phone} label="Call" />
              <ActionBtn icon={Gift} label="Send offer" primary />
            </div>
          </div>

          <div className="relative mt-6 grid grid-cols-2 md:grid-cols-4 gap-3">
            <Stat label="Churn probability" value={`${c.churnScore}%`} tone={r.tone === "critical" || r.tone === "high" ? "danger" : "default"} />
            <Stat label="Lifetime value" value={fmt.money(c.cltv)} />
            <Stat label="Monthly revenue" value={fmt.money(c.monthlyCharge, 2)} />
            <Stat label="Satisfaction" value={`${c.satisfaction}/5`} />
          </div>
        </div>

        {/* AI insight */}
        <div className="rounded-2xl p-5 glass border border-primary/30 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-primary/10 to-transparent pointer-events-none" />
          <div className="relative flex items-start gap-3">
            <div className="size-9 rounded-xl bg-primary/20 grid place-items-center text-primary">
              <Zap className="size-4.5" />
            </div>
            <div className="flex-1">
              <div className="text-[11px] uppercase tracking-wider text-primary font-semibold">AI recommendation</div>
              <div className="font-medium mt-0.5">{recommendAction(c)}</div>
              <div className="text-xs text-muted-foreground mt-1">
                Modeled to reduce churn probability by ≈ <span className="text-success font-semibold">{Math.min(38, Math.max(8, Math.round(c.churnScore / 2.4)))}%</span> and protect{" "}
                <span className="text-foreground font-semibold">{fmt.money(c.cltv)}</span> in CLTV.
              </div>
            </div>
            <button className="h-9 px-4 rounded-lg gradient-brand text-primary-foreground text-xs font-medium">
              Apply playbook
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Panel title="Engagement (30 days)" description="Sessions and minutes per day" className="lg:col-span-2">
            <div className="h-72">
              <ResponsiveContainer>
                <AreaChart data={activity}>
                  <defs>
                    <linearGradient id="gA" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--color-chart-1)" stopOpacity={0.5} />
                      <stop offset="100%" stopColor="var(--color-chart-1)" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gB" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--color-chart-2)" stopOpacity={0.4} />
                      <stop offset="100%" stopColor="var(--color-chart-2)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="oklch(1 0 0 / 0.06)" vertical={false} />
                  <XAxis dataKey="day" tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area type="monotone" dataKey="minutes" stroke="var(--color-chart-2)" strokeWidth={2} fill="url(#gB)" />
                  <Area type="monotone" dataKey="sessions" stroke="var(--color-chart-1)" strokeWidth={2} fill="url(#gA)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel title="Behavior radar" description="Multi-signal customer profile">
            <div className="h-72">
              <ResponsiveContainer>
                <RadarChart data={radar}>
                  <PolarGrid stroke="oklch(1 0 0 / 0.1)" />
                  <PolarAngleAxis dataKey="axis" tick={{ fill: "var(--color-muted-foreground)", fontSize: 10 }} />
                  <PolarRadiusAxis tick={false} axisLine={false} domain={[0, 100]} />
                  <Radar dataKey="value" stroke="var(--color-chart-1)" fill="var(--color-chart-1)" fillOpacity={0.35} strokeWidth={2} />
                  <Tooltip contentStyle={tooltipStyle} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </Panel>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <Panel title="Activity timeline" description="Most recent events" className="lg:col-span-2">
            <ol className="relative border-l border-border/60 ml-2 space-y-4">
              {timeline.map((e, i) => {
                const Icon = e.icon;
                const tone = {
                  info: "bg-info/15 text-info",
                  warning: "bg-warning/15 text-warning",
                  success: "bg-success/15 text-success",
                  danger: "bg-destructive/15 text-destructive",
                }[e.tone];
                return (
                  <li key={i} className="ml-4">
                    <span className={`absolute -left-[13px] size-6 rounded-full grid place-items-center ring-4 ring-background ${tone}`}>
                      <Icon className="size-3" />
                    </span>
                    <div className="text-sm font-medium">{e.title}</div>
                    <div className="text-[11px] text-muted-foreground">{e.t}</div>
                  </li>
                );
              })}
            </ol>
          </Panel>

          <Panel title="Account & billing" description="Subscription details">
            <dl className="space-y-2.5 text-sm">
              <Row k="Contract" v={c.contract} />
              <Row k="Internet" v={c.internet} />
              <Row k="Payment" v={c.paymentMethod} />
              <Row k="Paperless" v={c.paperless ? "Yes" : "No"} />
              <Row k="Active services" v={`${c.serviceCount} services`} />
              <Row k="Phone service" v={c.phoneService ? "Yes" : "No"} />
              <Row k="Streaming TV" v={c.streamingTV ? "Yes" : "No"} />
              <Row k="Online Security" v={c.onlineSecurity ? "Yes" : "—"} />
              <Row k="Premium support" v={c.techSupport ? "Yes" : "—"} />
              <Row k="Referrals made" v={String(c.referrals)} />
              <Row k="Total revenue" v={fmt.money(c.totalRevenue, 2)} />
            </dl>
          </Panel>
        </div>

        <Panel title="Why this customer might churn" description="Top contributing signals">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[
              { k: "Contract", v: c.contract === "Month-to-Month" ? "Month-to-month plans churn 4× more" : "Long contract reduces risk", tone: c.contract === "Month-to-Month" ? "danger" : "success" as const },
              { k: "Internet", v: c.internet === "Fiber Optic" ? "Fiber Optic users have 42% churn rate" : "Stable connection type", tone: c.internet === "Fiber Optic" ? "warning" : "success" as const },
              { k: "Satisfaction", v: c.satisfaction <= 2 ? "Low satisfaction — escalate" : c.satisfaction <= 3 ? "Neutral — monitor" : "Healthy sentiment", tone: c.satisfaction <= 2 ? "danger" : c.satisfaction <= 3 ? "warning" : "success" as const },
              { k: "Support tickets", v: c.supportRisk >= 40 ? "Above-average support load" : "Normal support usage", tone: c.supportRisk >= 40 ? "warning" : "success" as const },
              { k: "Tenure", v: c.tenure < 12 ? "Newer customers churn faster" : "Long tenure — sticky", tone: c.tenure < 12 ? "warning" : "success" as const },
              { k: "Payment", v: c.paymentMethod === "Mailed Check" ? "Mailed check is highest-risk method" : "Stable payment method", tone: c.paymentMethod === "Mailed Check" ? "danger" : "success" as const },
            ].map((d) => {
              const map = {
                danger: "border-destructive/30 bg-destructive/5",
                warning: "border-warning/30 bg-warning/5",
                success: "border-success/30 bg-success/5",
              } as const;
              return (
                <div key={d.k} className={`rounded-xl border ${map[d.tone as keyof typeof map]} p-4`}>
                  <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{d.k}</div>
                  <div className="text-sm font-medium mt-1">{d.v}</div>
                </div>
              );
            })}
          </div>
        </Panel>
      </div>
    </AppShell>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "danger" | "default" }) {
  return (
    <div className="rounded-xl bg-background/40 border border-border/60 p-3.5">
      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={`font-display text-xl font-bold mt-1 ${tone === "danger" ? "text-destructive" : ""}`}>{value}</div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-center justify-between border-b border-border/40 pb-2 last:border-0">
      <dt className="text-muted-foreground text-xs">{k}</dt>
      <dd className="font-medium">{v}</dd>
    </div>
  );
}

function ActionBtn({ icon: Icon, label, primary }: { icon: any; label: string; primary?: boolean }) {
  return (
    <button className={`h-9 px-3.5 rounded-lg text-sm font-medium inline-flex items-center gap-2 transition ${
      primary
        ? "gradient-brand text-primary-foreground elevate"
        : "bg-secondary border border-border hover:bg-secondary/80"
    }`}>
      <Icon className="size-4" /> {label}
    </button>
  );
}
