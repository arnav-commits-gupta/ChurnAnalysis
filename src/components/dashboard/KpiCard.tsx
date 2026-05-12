import { type ReactNode } from "react";
import { type LucideIcon, ArrowDownRight, ArrowUpRight } from "lucide-react";
import { Area, AreaChart, ResponsiveContainer } from "recharts";

interface KpiCardProps {
  label: string;
  value: ReactNode;
  delta?: number;
  deltaInverse?: boolean; // when true, negative delta is good (e.g. churn rate)
  icon: LucideIcon;
  accent?: "primary" | "success" | "warning" | "danger" | "info";
  spark?: number[];
  hint?: string;
}

const accentMap = {
  primary: { from: "from-primary/30", to: "to-primary/0", text: "text-primary", stroke: "var(--color-primary)" },
  success: { from: "from-success/30", to: "to-success/0", text: "text-success", stroke: "var(--color-success)" },
  warning: { from: "from-warning/30", to: "to-warning/0", text: "text-warning", stroke: "var(--color-warning)" },
  danger:  { from: "from-destructive/30", to: "to-destructive/0", text: "text-destructive", stroke: "var(--color-destructive)" },
  info:    { from: "from-info/30", to: "to-info/0", text: "text-info", stroke: "var(--color-info)" },
};

export function KpiCard({
  label,
  value,
  delta,
  deltaInverse,
  icon: Icon,
  accent = "primary",
  spark,
  hint,
}: KpiCardProps) {
  const a = accentMap[accent];
  const deltaPositive = (delta ?? 0) >= 0;
  const isGood = deltaInverse ? !deltaPositive : deltaPositive;
  const sparkData = (spark ?? []).map((v, i) => ({ i, v }));

  return (
    <div className="group relative overflow-hidden rounded-2xl glass elevate p-5 transition-all hover:-translate-y-0.5 hover:ring-1 hover:ring-primary/40">
      <div className={`absolute -top-12 -right-12 size-40 rounded-full bg-gradient-to-br ${a.from} ${a.to} blur-2xl opacity-70 group-hover:opacity-100 transition`} />
      <div className="relative flex items-start justify-between">
        <div>
          <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground font-medium">
            {label}
          </div>
          <div className="mt-2 font-display text-3xl font-bold tracking-tight">{value}</div>
          {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
        </div>
        <div className={`size-10 rounded-xl bg-secondary/70 grid place-items-center ${a.text}`}>
          <Icon className="size-5" />
        </div>
      </div>

      <div className="relative mt-3 flex items-end justify-between">
        {delta !== undefined && (
          <div
            className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-md ${
              isGood ? "text-success bg-success/10" : "text-destructive bg-destructive/10"
            }`}
          >
            {deltaPositive ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
            {Math.abs(delta).toFixed(1)}%
          </div>
        )}
        {sparkData.length > 0 && (
          <div className="h-10 w-24">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={sparkData}>
                <defs>
                  <linearGradient id={`sg-${accent}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={a.stroke} stopOpacity={0.5} />
                    <stop offset="100%" stopColor={a.stroke} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="v"
                  stroke={a.stroke}
                  strokeWidth={1.75}
                  fill={`url(#sg-${accent})`}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
