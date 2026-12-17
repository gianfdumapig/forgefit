import memberModel from "@/models/memberSchema";

export async function nextMemberId() {
  const prefix = `FF-${new Date().getFullYear()}-`;
  const last = await memberModel
    .findOne({ memberId: new RegExp(`^${prefix}`) })
    .sort({ memberId: -1 })
    .select("memberId")
    .lean();
  const next = last ? parseInt(last.memberId.slice(prefix.length), 10) + 1 : 1;
  return `${prefix}${String(next).padStart(4, "0")}`;
}