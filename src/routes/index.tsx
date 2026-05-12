import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Sparkles, ArrowRight, Loader2, ShieldCheck } from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Churnly — Real-Time Churn Prediction & Retention Analytics" },
      {
        name: "description",
        content:
          "Predict churn before it happens. Churnly is the retention intelligence platform for subscription, telecom, and OTT teams.",
      },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("alex@churnly.io");
  const [password, setPassword] = useState("••••••••••");

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setTimeout(() => navigate({ to: "/dashboard" }), 900);
  };

  return (
    <div className="min-h-screen w-full grid lg:grid-cols-2 relative overflow-hidden">
      {/* ambient glow */}
      <div className="absolute inset-0 -z-10 grid-bg opacity-40" />
      <div className="absolute -top-40 -left-40 size-[520px] rounded-full bg-primary/30 blur-[140px] -z-10" />
      <div className="absolute -bottom-40 -right-40 size-[520px] rounded-full bg-info/20 blur-[140px] -z-10" />

      {/* Left brand panel */}
      <div className="hidden lg:flex flex-col justify-between p-12 relative">
        <div className="flex items-center gap-3">
          <div className="size-10 rounded-xl gradient-brand grid place-items-center elevate">
            <Sparkles className="size-5 text-primary-foreground" strokeWidth={2.5} />
          </div>
          <div className="font-display font-bold text-lg tracking-tight">Churnly</div>
        </div>

        <div className="space-y-8 max-w-md">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full glass text-xs font-medium mb-5">
              <span className="size-1.5 rounded-full bg-success glow-dot" />
              Live · 7,043 customers monitored
            </div>
            <h1 className="font-display text-5xl font-bold tracking-tight leading-[1.05] text-balance">
              Stop churn <span className="gradient-text">before it happens.</span>
            </h1>
            <p className="mt-4 text-muted-foreground text-balance">
              Real-time predictions, root-cause analytics, and automated retention
              playbooks for modern subscription businesses.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[
              { k: "AUC", v: "0.91" },
              { k: "Avg. lift", v: "+34%" },
              { k: "Latency", v: "82ms" },
            ].map((s) => (
              <div key={s.k} className="rounded-xl glass p-3">
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  {s.k}
                </div>
                <div className="font-display text-xl font-bold mt-1">{s.v}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="text-xs text-muted-foreground flex items-center gap-2">
          <ShieldCheck className="size-3.5" />
          SOC 2 Type II · GDPR · Region: us-west-2
        </div>
      </div>

      {/* Right form */}
      <div className="flex items-center justify-center p-6 sm:p-12">
        <form
          onSubmit={submit}
          className="w-full max-w-md rounded-2xl glass-strong elevate p-8"
        >
          <div className="lg:hidden flex items-center gap-3 mb-6">
            <div className="size-10 rounded-xl gradient-brand grid place-items-center">
              <Sparkles className="size-5 text-primary-foreground" />
            </div>
            <div className="font-display font-bold text-lg">Churnly</div>
          </div>
          <h2 className="font-display text-2xl font-bold tracking-tight">Welcome back</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Sign in to your retention workspace.
          </p>

          <div className="mt-6 space-y-4">
            <label className="block">
              <span className="text-xs font-medium text-muted-foreground">Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full h-11 px-3.5 rounded-xl bg-background/60 border border-border focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
            </label>
            <label className="block">
              <span className="text-xs font-medium text-muted-foreground">Password</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 w-full h-11 px-3.5 rounded-xl bg-background/60 border border-border focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
            </label>
            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 text-muted-foreground">
                <input type="checkbox" defaultChecked className="accent-[var(--color-primary)]" />
                Remember me
              </label>
              <a className="text-primary hover:underline cursor-pointer">Forgot password?</a>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-6 w-full h-11 rounded-xl gradient-brand text-primary-foreground font-medium inline-flex items-center justify-center gap-2 elevate hover:opacity-95 disabled:opacity-70 transition"
          >
            {loading ? <Loader2 className="size-4 animate-spin" /> : <>Sign in <ArrowRight className="size-4" /></>}
          </button>

          <div className="mt-5 flex items-center gap-3 text-[11px] text-muted-foreground">
            <div className="h-px flex-1 bg-border" />
            OR CONTINUE WITH
            <div className="h-px flex-1 bg-border" />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            {["Google", "Okta SSO"].map((p) => (
              <button
                key={p}
                type="button"
                className="h-10 rounded-xl bg-secondary/60 border border-border hover:bg-secondary transition text-sm font-medium"
              >
                {p}
              </button>
            ))}
          </div>

          <p className="mt-6 text-xs text-center text-muted-foreground">
            Demo mode — any credentials log you in.{" "}
            <Link to="/dashboard" className="text-primary hover:underline">
              Skip →
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
