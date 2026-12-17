import { connectDB } from "@/lib/connect";
import { requireRole, serverError, unauthorized } from "@/lib/auth";
import { TIME_SLOTS, todayStr } from "@/lib/gym";
import { serializeGateMember } from "@/lib/serialize";
import memberModel from "@/models/memberSchema";
import sessionModel from "@/models/sessionSchema";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  try {
    const auth = requireRole(req, ["instructor"]);
    if (!auth) return unauthorized();
    await connectDB();

    const sessions = await sessionModel
      .find({ instructorId: auth.user, status: { $ne: "Declined" } })
      .lean();

    const ids = [...new Set(sessions.map((s) => s.memberId))];
    const members = await memberModel.find({ memberId: { $in: ids } }).lean();

    const today = todayStr();
    const slot = (t: string) => (TIME_SLOTS as readonly string[]).indexOf(t);

    const result = members
      .map((m) => {
        const mine = sessions.filter((s) => s.memberId === m.memberId);
        const next = mine
          .filter((s) => s.date >= today && s.status !== "Completed")
          .sort((a, b) => (a.date === b.date ? slot(a.time) - slot(b.time) : a.date < b.date ? -1 : 1))[0];

        return {
          ...serializeGateMember(m),
          sessionsTotal: mine.length,
          sessionsCompleted: mine.filter((s) => s.status === "Completed").length,
          nextSession: next ? { date: next.date, time: next.time } : null,
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name));

    return NextResponse.json({ success: true, message: "OK", members: result });
  } catch (error) {
    return serverError(error);
  }
}