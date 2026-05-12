import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { Panel } from "@/components/dashboard/Panel";
import { useState } from "react";
import { Copy, RefreshCw, Check } from "lucide-react";

export const Route = createFileRoute("/settings")({
  head: () => ({ meta: [{ title: "Settings · Churnly" }] }),
  component: Settings,
});

function Settings() {
  const [tab, setTab] = useState<"api" | "model" | "alerts" | "rules" | "appearance">("api");
  const [copied, setCopied] = useState(false);
  const apiKey = "sk_live_chu_••••••••••••••••••••";

  return (
    <AppShell>
      <div className="px-6 py-6 space-y-5">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Settings & administration</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Configure API keys, model thresholds, alerting and retention rules.
          </p>
        </div>

        <div className="flex items-center gap-1 border-b border-border overflow-x-auto">
          {[
            { k: "api", l: "API & Integrations" },
            { k: "model", l: "Model" },
            { k: "alerts", l: "Alerts" },
            { k: "rules", l: "Retention rules" },
            { k: "appearance", l: "Appearance" },
          ].map((t) => (
            <button
              key={t.k}
              onClick={() => setTab(t.k as any)}
              className={`relative px-3.5 py-2.5 text-sm font-medium whitespace-nowrap ${
                tab === t.k ? "text-foreground" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t.l}
              {tab === t.k && <span className="absolute bottom-0 inset-x-3 h-0.5 rounded-full gradient-brand" />}
            </button>
          ))}
        </div>

        {tab === "api" && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Panel title="API key" description="Used to authenticate prediction requests">
              <div className="flex items-center gap-2 rounded-xl bg-background/60 border border-border px-3 py-2.5 font-mono text-sm">
                <span className="flex-1 truncate">{apiKey}</span>
                <button onClick={() => { navigator.clipboard.writeText(apiKey); setCopied(true); setTimeout(() => setCopied(false), 1500); }} className="size-8 grid place-items-center rounded-md bg-secondary hover:bg-secondary/80">
                  {copied ? <Check className="size-4 text-success" /> : <Copy className="size-4" />}
                </button>
                <button className="size-8 grid place-items-center rounded-md bg-secondary hover:bg-secondary/80">
                  <RefreshCw className="size-4" />
                </button>
              </div>
              <div className="text-[11px] text-muted-foreground mt-2">Last used 2 minutes ago from <code>10.0.4.18</code></div>

              <div className="mt-5 rounded-xl bg-background/60 border border-border p-4">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground mb-2">Example request</div>
                <pre className="text-xs font-mono text-muted-foreground whitespace-pre-wrap leading-relaxed">{`POST /api/v1/predict
Host: api.churnly.io
X-API-Key: ${apiKey}

{ "customer_id": "8779-QRDMV" }`}</pre>
              </div>
            </Panel>

            <Panel title="Webhooks" description="Stream events to your stack">
              <div className="space-y-3">
                {[
                  { t: "Slack — #retention-alerts", on: true },
                  { t: "Salesforce CRM", on: true },
                  { t: "Segment", on: false },
                  { t: "PagerDuty (critical only)", on: true },
                ].map((i) => (
                  <div key={i.t} className="flex items-center justify-between rounded-xl bg-secondary/40 border border-border/40 p-3">
                    <div className="text-sm font-medium">{i.t}</div>
                    <Toggle defaultOn={i.on} />
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        )}

        {tab === "model" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Panel title="Active model" description="Production deployment">
              <div className="font-display text-3xl font-bold">XGBoost v2.4</div>
              <div className="text-xs text-muted-foreground mt-1">Trained on 5,634 customers · 58 features</div>
              <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                {[{l:"AUC",v:"0.91"},{l:"F1",v:"0.78"},{l:"Recall",v:"0.74"}].map(s => (
                  <div key={s.l} className="rounded-lg bg-secondary/40 p-2.5">
                    <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{s.l}</div>
                    <div className="font-display font-bold">{s.v}</div>
                  </div>
                ))}
              </div>
              <button className="mt-4 w-full h-10 rounded-xl gradient-brand text-primary-foreground text-sm font-medium">Retrain model</button>
            </Panel>

            <Panel title="Risk thresholds" description="Tune sensitivity">
              <Slider label="High-risk threshold" v={75} />
              <Slider label="Critical threshold" v={88} />
              <Slider label="Auto-action threshold" v={82} />
            </Panel>

            <Panel title="Feature toggles" description="Include in model">
              {["Demographics","Billing signals","Engagement","Support tickets","Streaming behavior","Geographic data"].map(f => (
                <div key={f} className="flex items-center justify-between py-2 border-b border-border/40 last:border-0">
                  <span className="text-sm">{f}</span>
                  <Toggle defaultOn />
                </div>
              ))}
            </Panel>
          </div>
        )}

        {tab === "alerts" && (
          <Panel title="Alert preferences" description="When to notify your team">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                "Critical churn risk detected",
                "Cohort churn rate spikes > 5%",
                "Payment failures > 50/hr",
                "Model AUC drops below 0.85",
                "Daily executive digest",
                "Weekly retention report",
              ].map((a) => (
                <div key={a} className="flex items-center justify-between rounded-xl bg-secondary/40 border border-border/40 p-3.5">
                  <span className="text-sm">{a}</span>
                  <Toggle defaultOn />
                </div>
              ))}
            </div>
          </Panel>
        )}

        {tab === "rules" && (
          <Panel title="Retention rules" description="Manage from the Retention Playbook page">
            <div className="text-sm text-muted-foreground">Open the Retention Playbook to edit, enable, or create new flows.</div>
          </Panel>
        )}

        {tab === "appearance" && (
          <Panel title="Appearance" description="Theme is locked to the premium dark mode for this preview">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
              {[
                { l: "Aurora (default)", c: "linear-gradient(135deg, oklch(0.70 0.22 285), oklch(0.66 0.20 250))", on: true },
                { l: "Sunset", c: "linear-gradient(135deg, oklch(0.78 0.18 30), oklch(0.62 0.22 350))" },
                { l: "Forest", c: "linear-gradient(135deg, oklch(0.74 0.18 150), oklch(0.62 0.16 200))" },
              ].map(t => (
                <div key={t.l} className="rounded-xl glass p-4">
                  <div className="h-16 rounded-lg" style={{ background: t.c }} />
                  <div className="mt-3 flex items-center justify-between text-sm">
                    <span>{t.l}</span>
                    {t.on && <Check className="size-4 text-success" />}
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        )}
      </div>
    </AppShell>
  );
}

function Toggle({ defaultOn = false }: { defaultOn?: boolean }) {
  return (
    <label className="inline-flex items-center cursor-pointer">
      <input type="checkbox" defaultChecked={defaultOn} className="sr-only peer" />
      <div className="w-9 h-5 bg-secondary rounded-full peer-checked:bg-primary/50 relative transition">
        <div className="absolute top-0.5 left-0.5 size-4 rounded-full bg-foreground transition peer-checked:translate-x-4" />
      </div>
    </label>
  );
}

function Slider({ label, v }: { label: string; v: number }) {
  return (
    <div className="mb-4 last:mb-0">
      <div className="flex items-center justify-between text-xs mb-1.5">
        <span className="font-medium">{label}</span>
        <span className="font-display font-bold">{v}</span>
      </div>
      <input type="range" defaultValue={v} className="w-full accent-[var(--color-primary)]" />
    </div>
  );
}
