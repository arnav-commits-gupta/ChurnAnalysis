import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { KpiCard } from "@/components/dashboard/KpiCard";
import { Panel, RiskBadge } from "@/components/dashboard/Panel";
import { churn, fmt, riskLevel, recommendAction } from "@/lib/churn";
import {
  Users, TrendingDown, DollarSign, ShieldAlert, Wallet,
  ArrowRight, Sparkles,
} from "lucide-react";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart,
  Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, RadialBar, RadialBarChart,
} from "recharts";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Overview · Churnly" },
      { name: "description", content: "Real-time churn KPIs, drivers, and revenue at risk." },
    ],
  }),
  component: DashboardPage,
});

const tooltipStyle = {
  background: "oklch(0.20 0.022 270 / 0.95)",
  border: "1px solid oklch(0.30 0.025 270)",
  borderRadius: 12,
  fontSize: 12,
  color: "white",
  boxShadow: "0 10px 40px -10px rgba(0,0,0,0.6)",
};

function DashboardPage() {
  const k = churn.kpis;
  const trend = churn.trend;
  const segColors = ["var(--color-chart-1)", "var(--color-chart-2)", "var(--color-chart-3)", "var(--color-chart-4)", "var(--color-chart-5)"];

  const segments = [
    { name: "VIP", value: 612, fill: "var(--color-chart-1)" },
    { name: "Loyal", value: 2104, fill: "var(--color-chart-3)" },
    { name: "Steady", value: 2298, fill: "var(--color-chart-2)" },
    { name: "At Risk", value: 1160, fill: "var(--color-chart-4)" },
    { name: "Critical", value: 869, fill: "var(--color-chart-5)" },
  ];

  const topCustomers = churn.customers
    .filter((c) => c.isChurned === 0)
    .slice(0, 6);

  return (
    <AppShell>
      <div className="px-6 py-6 space-y-6">
        {/* Hero header */}
        <div className="relative overflow-hidden rounded-2xl glass-strong elevate p-6">
          <div className="absolute inset-0 grid-bg opacity-30 pointer-events-none" />
          <div className="absolute -top-20 right-10 size-72 rounded-full bg-primary/20 blur-3xl" />
          <div className="relative flex flex-col md:flex-row md:items-end md:justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-primary/15 text-primary text-[11px] font-medium mb-3">
                <Sparkles className="size-3" /> AI insights updated 2 min ago
              </div>
              <h1 className="font-display text-3xl md:text-4xl font-bold tracking-tight">
                Good morning, <span className="gradient-text">Alex</span>
              </h1>
              <p className="mt-1 text-muted-foreground text-sm max-w-xl">
                {fmt.num(k.highRiskCount)} customers are at high risk this week.
                Acting now could protect{" "}
                <span className="text-foreground font-semibold">{fmt.moneyShort(k.revenueAtRisk)}</span> in MRR.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button className="h-10 px-4 rounded-xl bg-secondary border border-border text-sm font-medium hover:bg-secondary/80 transition">
                Export report
              </button>
              <Link
                to="/customers"
                className="h-10 px-4 rounded-xl gradient-brand text-primary-foreground text-sm font-medium inline-flex items-center gap-2 elevate"
              >
                View at-risk list <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>
        </div>

        {/* KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          <KpiCard label="Total Customers" value={fmt.num(k.totalCustomers)} delta={3.2} icon={Users} accent="info" spark={[10,12,14,13,16,18,17,19,21,22]} />
          <KpiCard label="Churn Rate" value={fmt.pct(k.churnRate)} delta={-1.4} deltaInverse icon={TrendingDown} accent="success" spark={[28,27,27,26,26,25,26,25,24,24]} />
          <KpiCard label="Revenue at Risk" value={fmt.moneyShort(k.revenueAtRisk)} delta={4.7} deltaInverse icon={Wallet} accent="warning" spark={[12,14,15,17,16,19,20,22,21,24]} />
          <KpiCard label="Active Users" value={fmt.num(k.activeCustomers)} delta={2.1} icon={Sparkles} accent="primary" spark={[40,42,43,45,46,47,49,50,52,54]} />
          <KpiCard label="High-Risk" value={fmt.num(k.highRiskCount)} delta={6.8} deltaInverse icon={ShieldAlert} accent="danger" spark={[8,9,11,12,13,14,16,15,17,19]} />
          <KpiCard label="Predicted Loss" value={fmt.moneyShort(k.predictedLoss)} delta={-2.3} deltaInverse icon={DollarSign} accent="danger" spark={[30,32,31,30,29,28,27,28,27,26]} />
        </div>

        {/* Trend + Segments */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <Panel
            title="Churn vs Retention trend"
            description="Last 12 months · monthly cohorts"
            className="xl:col-span-2"
            action={
              <div className="flex items-center gap-2 text-xs">
                <Legend />
                <button className="px-2 py-1 rounded-md bg-secondary border border-border">12M</button>
              </div>
            }
          >
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gChurn" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--color-chart-5)" stopOpacity={0.5} />
                      <stop offset="100%" stopColor="var(--color-chart-5)" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="gRetain" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--color-chart-1)" stopOpacity={0.4} />
                      <stop offset="100%" stopColor="var(--color-chart-1)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="oklch(1 0 0 / 0.06)" vertical={false} />
                  <XAxis dataKey="month" tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area type="monotone" dataKey="retained" stroke="var(--color-chart-1)" strokeWidth={2} fill="url(#gRetain)" name="Retained" />
                  <Area type="monotone" dataKey="churned" stroke="var(--color-chart-5)" strokeWidth={2} fill="url(#gChurn)" name="Churned" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel title="Customer Segments" description="Behavioral clusters">
            <div className="h-72 relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Tooltip contentStyle={tooltipStyle} />
                  <Pie
                    data={segments}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={70}
                    outerRadius={100}
                    paddingAngle={2}
                    stroke="none"
                  >
                    {segments.map((s, i) => <Cell key={i} fill={s.fill} />)}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 grid place-items-center pointer-events-none">
                <div className="text-center">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Total</div>
                  <div className="font-display text-2xl font-bold">{fmt.num(k.totalCustomers)}</div>
                </div>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              {segments.map((s) => (
                <div key={s.name} className="flex items-center justify-between rounded-lg bg-secondary/40 px-2.5 py-1.5">
                  <span className="flex items-center gap-2"><span className="size-2 rounded-sm" style={{ background: s.fill }} />{s.name}</span>
                  <span className="font-medium">{fmt.num(s.value)}</span>
                </div>
              ))}
            </div>
          </Panel>
        </div>

        {/* Drivers + Reasons + Tenure */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <Panel title="Top churn drivers" description="SHAP feature importance" className="xl:col-span-1">
            <div className="space-y-2.5">
              {churn.features.map((f) => (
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
                      style={{ width: `${(f.importance / 0.2) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel title="Top churn reasons" description="From exit interviews + signals">
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={churn.reasons} layout="vertical" margin={{ left: 10, right: 16 }}>
                  <CartesianGrid stroke="oklch(1 0 0 / 0.06)" horizontal={false} />
                  <XAxis type="number" tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis dataKey="reason" type="category" width={140} tick={{ fill: "var(--color-muted-foreground)", fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" radius={[0, 8, 8, 0]}>
                    {churn.reasons.map((_, i) => (
                      <Cell key={i} fill={segColors[i % segColors.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel title="Churn rate by tenure" description="Earliest months are highest risk">
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={churn.byTenure}>
                  <CartesianGrid stroke="oklch(1 0 0 / 0.06)" vertical={false} />
                  <XAxis dataKey="bucket" tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tickFormatter={(v) => `${(v * 100).toFixed(0)}%`} tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    formatter={(v: number) => `${(v * 100).toFixed(1)}%`}
                  />
                  <Bar dataKey="rate" radius={[8, 8, 0, 0]}>
                    {churn.byTenure.map((b, i) => (
                      <Cell key={i} fill={`oklch(${0.7 - i * 0.05} 0.2 ${20 + i * 40})`} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>
        </div>

        {/* Contract + Internet + Geography */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
          <Panel title="By contract" description="Month-to-month is the biggest risk pool">
            <div className="h-64">
              <ResponsiveContainer>
                <BarChart data={churn.byContract}>
                  <CartesianGrid stroke="oklch(1 0 0 / 0.06)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="total" name="Customers" fill="var(--color-chart-2)" radius={[6,6,0,0]} />
                  <Bar dataKey="churned" name="Churned" fill="var(--color-chart-5)" radius={[6,6,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel title="By internet type" description="Fiber Optic users churn 2.5× more">
            <div className="h-64">
              <ResponsiveContainer>
                <RadialBarChart innerRadius="30%" outerRadius="100%" data={churn.byInternet.map((d, i) => ({...d, fill: segColors[i] }))} startAngle={90} endAngle={-270}>
                  <RadialBar dataKey="rate" background={{ fill: "oklch(1 0 0 / 0.04)" }} cornerRadius={8} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => `${(v * 100).toFixed(1)}%`} />
                  <Legend iconSize={8} layout="vertical" verticalAlign="middle" align="right" wrapperStyle={{ fontSize: 11 }} />
                </RadialBarChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel title="Top cities — churned customers" description="California operating region">
            <div className="h-64">
              <ResponsiveContainer>
                <BarChart data={churn.cities} layout="vertical">
                  <CartesianGrid stroke="oklch(1 0 0 / 0.06)" horizontal={false} />
                  <XAxis type="number" hide />
                  <YAxis dataKey="city" type="category" width={100} tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="churned" radius={[0, 8, 8, 0]} fill="var(--color-chart-1)" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Panel>
        </div>

        {/* Top at-risk preview */}
        <Panel
          title="High-risk customers needing action"
          description="Sorted by churn probability — click to investigate"
          action={
            <Link to="/customers" className="text-xs text-primary hover:underline inline-flex items-center gap-1">
              View all <ArrowRight className="size-3" />
            </Link>
          }
        >
          <div className="overflow-x-auto -mx-2">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="text-left font-medium px-2 py-2">Customer</th>
                  <th className="text-left font-medium px-2 py-2">Risk</th>
                  <th className="text-left font-medium px-2 py-2">Probability</th>
                  <th className="text-left font-medium px-2 py-2">CLTV</th>
                  <th className="text-left font-medium px-2 py-2">Tenure</th>
                  <th className="text-left font-medium px-2 py-2">Recommended action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {topCustomers.map((c) => {
                  const r = riskLevel(c.churnScore);
                  return (
                    <tr key={c.id} className="hover:bg-secondary/40 transition">
                      <td className="px-2 py-3">
                        <Link to="/customers/$id" params={{ id: c.id }} className="flex items-center gap-2.5">
                          <div className="size-8 rounded-lg gradient-brand grid place-items-center text-[10px] font-bold text-primary-foreground">
                            {c.id.slice(0, 2)}
                          </div>
                          <div className="leading-tight">
                            <div className="font-medium">{c.id}</div>
                            <div className="text-[11px] text-muted-foreground">{c.city}, CA</div>
                          </div>
                        </Link>
                      </td>
                      <td className="px-2 py-3"><RiskBadge tone={r.tone}>{r.label}</RiskBadge></td>
                      <td className="px-2 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-24 h-1.5 rounded-full bg-secondary overflow-hidden">
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${c.churnScore}%`,
                                background: c.churnScore >= 80 ? "var(--color-destructive)" : c.churnScore >= 65 ? "var(--color-warning)" : "var(--color-info)",
                              }}
                            />
                          </div>
                          <span className="font-medium tabular-nums">{c.churnScore}%</span>
                        </div>
                      </td>
                      <td className="px-2 py-3 tabular-nums">{fmt.money(c.cltv)}</td>
                      <td className="px-2 py-3 text-muted-foreground">{c.tenure} mo</td>
                      <td className="px-2 py-3 text-muted-foreground">{recommendAction(c)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Panel>

        <RevenueImpactSection />
      </div>
    </AppShell>
  );
}

function RevenueImpactSection() {
  const data = churn.trend.map((t, i) => ({
    month: t.month,
    revenue: Math.round(t.revenue / 1000),
    forecast: Math.round((t.revenue * (1 - 0.05 + i * 0.005)) / 1000),
    saved: Math.round((t.revenue * 0.08) / 1000),
  }));
  return (
    <Panel title="Revenue impact & retention forecast" description="Projected vs realized — values in $K">
      <div className="h-72">
        <ResponsiveContainer>
          <LineChart data={data}>
            <CartesianGrid stroke="oklch(1 0 0 / 0.06)" vertical={false} />
            <XAxis dataKey="month" tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "var(--color-muted-foreground)", fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={tooltipStyle} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Line type="monotone" dataKey="revenue" stroke="var(--color-chart-1)" strokeWidth={2.5} dot={false} name="Realized" />
            <Line type="monotone" dataKey="forecast" stroke="var(--color-chart-2)" strokeWidth={2} strokeDasharray="5 5" dot={false} name="Forecast" />
            <Line type="monotone" dataKey="saved" stroke="var(--color-chart-3)" strokeWidth={2} dot={false} name="Saved by retention" />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}


