import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Panel, RiskBadge } from "@/components/dashboard/Panel";
import { churn, fmt, riskLevel, recommendAction } from "@/lib/churn";
import { Search, Filter, Download, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react";

export const Route = createFileRoute("/customers")({
  head: () => ({
    meta: [
      { title: "Customers · Churnly" },
      { name: "description", content: "Search, filter, and act on at-risk customers." },
    ],
  }),
  component: CustomersPage,
});

const PAGE = 12;

function CustomersPage() {
  const [q, setQ] = useState("");
  const [risk, setRisk] = useState<"all" | "critical" | "high" | "medium" | "low">("all");
  const [contract, setContract] = useState<string>("all");
  const [sort, setSort] = useState<{ key: keyof typeof churn.customers[number]; dir: "asc" | "desc" }>({ key: "churnScore", dir: "desc" });
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => {
    let d = churn.customers.filter((c) => {
      if (q && !`${c.id} ${c.city}`.toLowerCase().includes(q.toLowerCase())) return false;
      if (contract !== "all" && c.contract !== contract) return false;
      if (risk !== "all" && riskLevel(c.churnScore).tone !== risk) return false;
      return true;
    });
    d = [...d].sort((a, b) => {
      const av = a[sort.key] as number;
      const bv = b[sort.key] as number;
      return sort.dir === "asc" ? (av > bv ? 1 : -1) : av < bv ? 1 : -1;
    });
    return d;
  }, [q, risk, contract, sort]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE));
  const slice = filtered.slice(page * PAGE, page * PAGE + PAGE);

  return (
    <AppShell>
      <div className="px-6 py-6 space-y-5">
        <div className="flex items-end justify-between">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight">Customer intelligence</h1>
            <p className="text-sm text-muted-foreground mt-1">
              {fmt.num(filtered.length)} customers match your filters
            </p>
          </div>
          <button className="h-9 px-3 rounded-lg bg-secondary border border-border text-xs font-medium inline-flex items-center gap-2 hover:bg-secondary/80">
            <Download className="size-3.5" /> Export CSV
          </button>
        </div>

        <Panel title="Filters" description="Drill into the customers that matter">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <input
                value={q}
                onChange={(e) => { setQ(e.target.value); setPage(0); }}
                placeholder="Search by ID or city…"
                className="w-full h-10 pl-9 pr-3 rounded-lg bg-background/60 border border-border focus:outline-none focus:ring-2 focus:ring-primary/40 text-sm"
              />
            </div>
            <Select value={risk} onChange={(v) => { setRisk(v as any); setPage(0); }} options={[
              { v: "all", l: "All risk levels" },
              { v: "critical", l: "Critical" },
              { v: "high", l: "High" },
              { v: "medium", l: "Medium" },
              { v: "low", l: "Low" },
            ]} />
            <Select value={contract} onChange={(v) => { setContract(v); setPage(0); }} options={[
              { v: "all", l: "All contracts" },
              { v: "Month-to-Month", l: "Month-to-Month" },
              { v: "One Year", l: "One Year" },
              { v: "Two Year", l: "Two Year" },
            ]} />
            <button className="h-10 px-3 rounded-lg bg-secondary border border-border text-xs font-medium inline-flex items-center gap-2">
              <Filter className="size-3.5" /> More filters
            </button>
          </div>
        </Panel>

        <div className="rounded-2xl glass elevate overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-secondary/40 border-b border-border">
                <tr className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  <Th label="Customer" />
                  <Th label="Risk" />
                  <Th label="Probability" sortable onClick={() => toggle("churnScore")} />
                  <Th label="CLTV" sortable onClick={() => toggle("cltv")} />
                  <Th label="Tenure" sortable onClick={() => toggle("tenure")} />
                  <Th label="Monthly" sortable onClick={() => toggle("monthlyCharge")} />
                  <Th label="Contract" />
                  <Th label="Top reason" />
                  <Th label="Action" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border/50">
                {slice.map((c) => {
                  const r = riskLevel(c.churnScore);
                  return (
                    <tr key={c.id} className="hover:bg-secondary/40 transition">
                      <td className="px-3 py-3">
                        <Link to="/customers/$id" params={{ id: c.id }} className="flex items-center gap-2.5">
                          <div className="size-8 rounded-lg gradient-brand grid place-items-center text-[10px] font-bold text-primary-foreground">
                            {c.id.slice(0, 2)}
                          </div>
                          <div className="leading-tight">
                            <div className="font-medium">{c.id}</div>
                            <div className="text-[11px] text-muted-foreground">{c.city}, CA · Age {c.age}</div>
                          </div>
                        </Link>
                      </td>
                      <td className="px-3 py-3"><RiskBadge tone={r.tone}>{r.label}</RiskBadge></td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <div className="w-20 h-1.5 rounded-full bg-secondary overflow-hidden">
                            <div className="h-full rounded-full" style={{
                              width: `${c.churnScore}%`,
                              background: c.churnScore >= 80 ? "var(--color-destructive)" : c.churnScore >= 65 ? "var(--color-warning)" : "var(--color-info)",
                            }} />
                          </div>
                          <span className="font-medium tabular-nums">{c.churnScore}%</span>
                        </div>
                      </td>
                      <td className="px-3 py-3 tabular-nums">{fmt.money(c.cltv)}</td>
                      <td className="px-3 py-3 text-muted-foreground tabular-nums">{c.tenure} mo</td>
                      <td className="px-3 py-3 tabular-nums">{fmt.money(c.monthlyCharge, 2)}</td>
                      <td className="px-3 py-3 text-muted-foreground">{c.contract}</td>
                      <td className="px-3 py-3 text-muted-foreground max-w-[220px] truncate">{c.reason}</td>
                      <td className="px-3 py-3">
                        <button className="text-xs px-2.5 py-1 rounded-md bg-primary/15 text-primary font-medium hover:bg-primary/25 transition whitespace-nowrap">
                          {recommendAction(c).split(" ").slice(0, 3).join(" ")}…
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between px-4 py-3 border-t border-border bg-secondary/30 text-xs">
            <div className="text-muted-foreground">
              Showing <span className="text-foreground font-medium">{page * PAGE + 1}</span>–
              <span className="text-foreground font-medium">{Math.min((page + 1) * PAGE, filtered.length)}</span> of{" "}
              <span className="text-foreground font-medium">{fmt.num(filtered.length)}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} className="size-8 grid place-items-center rounded-md bg-secondary/60 border border-border disabled:opacity-40 hover:bg-secondary">
                <ChevronLeft className="size-4" />
              </button>
              <span className="px-2 text-muted-foreground">Page {page + 1} / {pages}</span>
              <button onClick={() => setPage((p) => Math.min(pages - 1, p + 1))} disabled={page >= pages - 1} className="size-8 grid place-items-center rounded-md bg-secondary/60 border border-border disabled:opacity-40 hover:bg-secondary">
                <ChevronRight className="size-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );

  function toggle(k: keyof typeof churn.customers[number]) {
    setSort((s) => ({ key: k, dir: s.key === k && s.dir === "desc" ? "asc" : "desc" }));
    setPage(0);
  }
}

function Th({ label, sortable, onClick }: { label: string; sortable?: boolean; onClick?: () => void }) {
  return (
    <th className="text-left font-medium px-3 py-3">
      <button onClick={onClick} disabled={!sortable} className={`inline-flex items-center gap-1 ${sortable ? "hover:text-foreground" : ""}`}>
        {label}
        {sortable && <ArrowUpDown className="size-3 opacity-60" />}
      </button>
    </th>
  );
}

function Select({ value, onChange, options }: { value: string; onChange: (v: string) => void; options: { v: string; l: string }[] }) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-10 px-3 pr-8 rounded-lg bg-background/60 border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
    >
      {options.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
    </select>
  );
}
