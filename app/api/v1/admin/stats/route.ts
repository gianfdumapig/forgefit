import { connectDB } from "@/lib/connect";
import { requireRole, unauthorized, serverError } from "@/lib/auth";
import { FLOOR_CAPACITY, startOfToday, todayStr, TIMEZONE } from "@/lib/gym";
import userModel from "@/models/userSchema";
import memberModel from "@/models/memberSchema";
import sessionModel from "@/models/sessionSchema";
import attendanceModel from "@/models/attendanceSchema";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  try {
    const auth = requireRole(req, ["admin"]);
    if (!auth) return unauthorized();
    await connectDB();

    const now = new Date();
    const since = startOfToday();
    const today = todayStr();

    const [totalMembers, activeMembers, onFloor, checkInsToday, deniedScans, instructorsCount, sessionsToday, planCounts, admin] =
      await Promise.all([
        memberModel.countDocuments(),
        memberModel.countDocuments({ expiresAt: { $gte: now } }),
        attendanceModel.countDocuments({ result: "Approved", checkIn: { $gte: since }, checkOut: null }),
        attendanceModel.countDocuments({ result: "Approved", checkIn: { $gte: since } }),
        attendanceModel.countDocuments({ result: "Denied", checkIn: { $gte: since } }),
        userModel.countDocuments({ role: "instructor", isActive: true }),
        sessionModel.countDocuments({ date: today }),
        memberModel.aggregate([
          { $match: { expiresAt: { $gte: now } } },
          { $group: { _id: "$plan", count: { $sum: 1 } } },
        ]),
        userModel.findById(auth.user).select("firstName lastName").lean(),
      ]);

    const expiredMembers = totalMembers - activeMembers;
    const countOf = (plan: string) => planCounts.find((p: { _id: string }) => p._id === plan)?.count ?? 0;
    const pct = (n: number) => (totalMembers ? Math.round((n / totalMembers) * 100) : 0);

    return NextResponse.json({
      success: true,
      message: "OK",
      stats: {
        adminName: admin ? `${admin.firstName} ${admin.lastName}` : "Admin",
        today,
        todayLabel: now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: TIMEZONE }),
        totalMembers,
        activeMembers,
        expiredMembers,
        onFloor,
        checkInsToday,
        deniedScans,
        instructorsCount,
        sessionsToday,
        capacity: FLOOR_CAPACITY,
        distribution: [
          { label: "Monthly Unlimited", percent: pct(countOf("monthly")) },
          { label: "10 and 20 Session Packs", percent: pct(countOf("pack")) },
          { label: "Personal Training", percent: pct(countOf("personal")) },
          { label: "Expired / Renewal Due", percent: pct(expiredMembers) },
        ],
      },
    });
  } catch (error) {
    return serverError(error);
  }
}