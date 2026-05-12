import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { Panel } from "@/components/dashboard/Panel";
import { fmt } from "@/lib/churn";
import { Workflow, Zap, Mail, Gift, Phone, ShieldCheck, AlertTriangle, ArrowRight, Bot } from "lucide-react";

export const Route = createFileRoute("/retention")({
  head: () => ({ meta: [{ title: "Retention Playbook · Churnly" }] }),
  component: Retention,
});

const playbooks = [
  {
    name: "Inactive Premium customer",
    color: "from-destructive/20 to-destructive/0",
    accent: "text-destructive",
    impact: { saved: 184_000, customers: 312, lift: "+38%" },
    if: ["Inactivity > 7 days", "CLTV > $4,000", "Contract = Month-to-Month"],
    then: [
      { icon: Mail, label: "Send personalized re-engagement email" },
      { icon: Gift, label: "Offer 25% discount for 3 months" },
      { icon: Phone, label: "Assign senior CS rep within 24h" },
    ],
  },
  {
    name: "Payment failure recovery",
    color: "from-warning/20 to-warning/0",
    accent: "text-warning",
    impact: { saved: 92_400, customers: 740, lift: "+22%" },
    if: ["Payment retry failed 2×", "Active subscription"],
    then: [
      { icon: Mail, label: "SMS + in-app dunning sequence" },
      { icon: ShieldCheck, label: "Switch to backup payment method" },
      { icon: Bot, label: "Auto-pause + grace period (5 days)" },
    ],
  },
  {
    name: "Fiber Optic dissatisfaction",
    color: "from-info/20 to-info/0",
    accent: "text-info",
    impact: { saved: 211_500, customers: 528, lift: "+31%" },
    if: ["Internet = Fiber Optic", "Satisfaction ≤ 2", "Tenure < 24 mo"],
    then: [
      { icon: ShieldCheck, label: "Free Premium Tech Support trial" },
      { icon: Gift, label: "Loyalty credit ($25)" },
      { icon: Phone, label: "Schedule technician health-check" },
    ],
  },
  {
    name: "Competitor offer triggered",
    color: "from-primary/20 to-primary/0",
    accent: "text-primary",
    impact: { saved: 305_900, customers: 421, lift: "+44%" },
    if: ["Visited cancel page", "Reason ∈ Competitor", "CLTV > $3,500"],
    then: [
      { icon: Gift, label: "Match competitor offer for 6 months" },
      { icon: Mail, label: "Personalized win-back email" },
      { icon: Phone, label: "Retention specialist callback" },
    ],
  },
];

function Retention() {
  return (
    <AppShell>
      <div className="px-6 py-6 space-y-5">
        <div className="flex items-end justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Retention playbook</h1>
            <p className="text-sm text-muted-foreground mt-1">
              Automated workflows that turn churn signals into action.
            </p>
          </div>
          <button className="h-10 px-4 rounded-xl gradient-brand text-primary-foreground text-sm font-medium inline-flex items-center gap-2 elevate">
            <Workflow className="size-4" /> New playbook
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { l: "Active playbooks", v: "12", s: "+3 this month", tone: "primary" },
            { l: "Customers reached", v: fmt.num(2_001), s: "Last 30 days", tone: "info" },
            { l: "Revenue protected", v: fmt.moneyShort(793_800), s: "+18% vs target", tone: "success" },
          ].map((s) => (
            <div key={s.l} className="rounded-2xl glass elevate p-5">
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{s.l}</div>
              <div className="font-display text-3xl font-bold mt-2">{s.v}</div>
              <div className="text-xs text-muted-foreground mt-1">{s.s}</div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {playbooks.map((p) => (
            <article key={p.name} className="relative overflow-hidden rounded-2xl glass elevate p-5 group hover:ring-1 hover:ring-primary/40 transition">
              <div className={`absolute -top-12 -right-12 size-44 rounded-full bg-gradient-to-br ${p.color} blur-2xl opacity-80`} />
              <div className="relative flex items-start justify-between gap-3">
                <div>
                  <div className={`inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider ${p.accent}`}>
                    <Zap className="size-3" /> Auto-trigger
                  </div>
                  <h3 className="font-display text-lg font-bold tracking-tight mt-1">{p.name}</h3>
                </div>
                <label className="inline-flex items-center cursor-pointer">
                  <input type="checkbox" defaultChecked className="sr-only peer" />
                  <div className="w-9 h-5 bg-secondary rounded-full peer-checked:bg-primary/50 relative transition">
                    <div className="absolute top-0.5 left-0.5 size-4 rounded-full bg-foreground transition peer-checked:translate-x-4" />
                  </div>
                </label>
              </div>

              <div className="relative mt-4 grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-secondary/40 border border-border/40 p-3">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <AlertTriangle className="size-3" /> WHEN
                  </div>
                  <ul className="mt-2 space-y-1.5 text-xs">
                    {p.if.map((i) => (
                      <li key={i} className="flex items-center gap-2">
                        <span className="size-1 rounded-full bg-warning" /> {i}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-xl bg-secondary/40 border border-border/40 p-3">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <Zap className="size-3" /> THEN
                  </div>
                  <ul className="mt-2 space-y-1.5 text-xs">
                    {p.then.map((t, i) => (
                      <li key={i} className="flex items-center gap-2">
                        <t.icon className="size-3 text-primary" /> {t.label}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="relative mt-4 flex items-center justify-between text-xs">
                <div className="flex items-center gap-4">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Saved</div>
                    <div className="font-display font-bold text-success">{fmt.moneyShort(p.impact.saved)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Customers</div>
                    <div className="font-display font-bold">{fmt.num(p.impact.customers)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Lift</div>
                    <div className="font-display font-bold text-primary">{p.impact.lift}</div>
                  </div>
                </div>
                <button className="text-xs text-primary hover:underline inline-flex items-center gap-1">
                  Edit flow <ArrowRight className="size-3" />
                </button>
              </div>
            </article>
          ))}
        </div>

        <Panel title="Visual workflow — Inactive Premium customer" description="Drag-and-drop automation editor">
          <div className="overflow-x-auto">
            <div className="min-w-[720px] flex items-stretch gap-3">
              {[
                { t: "Trigger", l: "Inactivity > 7d", c: "warning" },
                { t: "Filter", l: "CLTV > $4K", c: "info" },
                { t: "Action", l: "Send email", c: "primary" },
                { t: "Wait", l: "48 hours", c: "muted" },
                { t: "Decision", l: "Opened?", c: "warning" },
                { t: "Action", l: "Offer discount", c: "success" },
                { t: "Action", l: "Assign CS rep", c: "primary" },
              ].map((n, i, arr) => (
                <div key={i} className="flex items-center gap-3">
                  <div className={`min-w-[140px] rounded-xl glass p-3 border ${
                    n.c === "warning" ? "border-warning/30" :
                    n.c === "info" ? "border-info/30" :
                    n.c === "primary" ? "border-primary/30" :
                    n.c === "success" ? "border-success/30" : "border-border"
                  }`}>
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{n.t}</div>
                    <div className="text-sm font-medium mt-0.5">{n.l}</div>
                  </div>
                  {i < arr.length - 1 && <ArrowRight className="size-4 text-muted-foreground shrink-0" />}
                </div>
              ))}
            </div>
          </div>
        </Panel>
      </div>
    </AppShell>
  );
}
