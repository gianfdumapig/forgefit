export const PLAN_DAYS: Record<string, number> = {
  "Monthly Unlimited": 30,
  "10 Session Pack": 60,
  "20 Session + PT": 90,
};
export const DEFAULT_PLAN_DAYS = 30;

export function calcExpiry(plan: string, from = new Date()) {
  const d = new Date(from);
  d.setDate(d.getDate() + (PLAN_DAYS[plan] ?? DEFAULT_PLAN_DAYS));
  d.setHours(23, 59, 59, 999);
  return d;
}

export const isExpired = (d: Date | string) => new Date(d).getTime() < Date.now();

export const generateMemberCode = () =>
  `FF-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;