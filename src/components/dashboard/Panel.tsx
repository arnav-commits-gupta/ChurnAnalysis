import { type ReactNode } from "react";

export function Panel({
  title,
  description,
  action,
  children,
  className = "",
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`rounded-2xl glass elevate p-5 ${className}`}>
      <header className="flex items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="font-display text-base font-semibold tracking-tight">{title}</h3>
          {description && (
            <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
          )}
        </div>
        {action}
      </header>
      {children}
    </section>
  );
}

export function RiskBadge({ tone, children }: { tone: "critical" | "high" | "medium" | "low"; children: ReactNode }) {
  const map = {
    critical: "bg-destructive/15 text-destructive ring-1 ring-destructive/30",
    high: "bg-warning/15 text-warning ring-1 ring-warning/30",
    medium: "bg-info/15 text-info ring-1 ring-info/30",
    low: "bg-success/15 text-success ring-1 ring-success/30",
  } as const;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold ${map[tone]}`}>
      <span className={`size-1.5 rounded-full ${
        tone === "critical" ? "bg-destructive" :
        tone === "high" ? "bg-warning" :
        tone === "medium" ? "bg-info" : "bg-success"
      }`} />
      {children}
    </span>
  );
}
