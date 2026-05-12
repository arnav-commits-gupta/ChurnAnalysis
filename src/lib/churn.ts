import data from "@/data/churn.json";

export type Customer = (typeof data.customers)[number];
export const churn = data;

export const fmt = {
  num: (n: number) => new Intl.NumberFormat("en-US").format(Math.round(n)),
  money: (n: number, max = 0) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: max }).format(n),
  moneyShort: (n: number) => {
    if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(2)}M`;
    if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}K`;
    return `$${n.toFixed(0)}`;
  },
  pct: (n: number, d = 1) => `${(n * 100).toFixed(d)}%`,
};

export function riskLevel(score: number): {
  label: string;
  tone: "critical" | "high" | "medium" | "low";
} {
  if (score >= 80) return { label: "Critical", tone: "critical" };
  if (score >= 65) return { label: "High", tone: "high" };
  if (score >= 45) return { label: "Medium", tone: "medium" };
  return { label: "Low", tone: "low" };
}

export const recommendAction = (c: Customer): string => {
  if (c.churnScore >= 80 && c.contract === "Month-to-Month")
    return "Offer 2-year contract + 20% discount";
  if (c.satisfaction <= 2) return "Assign senior CS rep within 24h";
  if (c.inactivityScore >= 30) return "Send re-engagement campaign";
  if (c.internet === "Fiber Optic" && c.churnScore >= 70)
    return "Offer Premium Tech Support free trial";
  if (c.supportRisk >= 40) return "Proactive support outreach";
  if (c.tenure < 6) return "Onboarding success call";
  return "Loyalty offer + survey";
};
