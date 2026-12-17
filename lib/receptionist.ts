import { todayStr, type MemberPlan } from "@/lib/gym";

// Months of access each plan gives at registration (adjust to your gym's rules)
export const PLAN_MONTHS: Record<MemberPlan, number> = {
  monthly: 1,
  pack: 3,
  personal: 1,
};

// Expiry = end of day (Philippine time) after the plan's months, clamped to month end
export function calcExpiry(plan: string): Date {
  const months = PLAN_MONTHS[plan as MemberPlan] ?? 1;
  const [y, m, d] = todayStr().split("-").map(Number);
  const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, lastDay), 15, 59, 59)); // 23:59:59 +08:00
}