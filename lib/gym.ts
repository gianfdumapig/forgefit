export const TIMEZONE = "Asia/Manila";
export const FLOOR_CAPACITY = 120;

export const TIME_SLOTS = ["8:00 AM", "10:00 AM", "4:00 PM", "6:00 PM"] as const;
export const ACTIVITIES = ["Yoga & Mobility", "Strength Training", "Cardio HIIT", "Zumba Rhythm"] as const;
export const SESSION_STATUSES = ["Confirmed", "Pending", "Completed", "Declined"] as const;
export const INSTRUCTOR_STATUSES = ["Available", "Currently Training", "On Break", "Unavailable", "Off Duty"] as const;
export const MEMBER_PLANS = ["monthly", "pack", "personal"] as const;

export const isOneOf = <T extends readonly string[]>(list: T, value: unknown): value is T[number] =>
  typeof value === "string" && (list as readonly string[]).includes(value);

// "YYYY-MM-DD" in Philippine time
export const todayStr = () => new Date().toLocaleDateString("en-CA", { timeZone: TIMEZONE });
export const startOfToday = () => new Date(`${todayStr()}T00:00:00+08:00`);
export const formatTime = (d: Date) =>
  d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", timeZone: TIMEZONE });

export type MemberPlan = (typeof MEMBER_PLANS)[number];

export const PLAN_LABELS: Record<MemberPlan, string> = {
  monthly: "Monthly Unlimited",
  pack: "Session Pack",
  personal: "Personal Training",
};