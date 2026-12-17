import { connectDB } from "@/lib/connect";
import { fail, requireRole, serverError, unauthorized } from "@/lib/auth";
import { startOfToday } from "@/lib/gym";
import { serializeGateAttendance } from "@/lib/serialize";
import attendanceModel from "@/models/attendanceSchema";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    if (!requireRole(req, ["admin", "receptionist"])) return unauthorized();
    await connectDB();

    const { memberId } = await req.json();
    const open = await attendanceModel
      .findOne({
        memberId: String(memberId ?? "").trim().toUpperCase(),
        result: "Approved",
        checkOut: null,
        checkIn: { $gte: startOfToday() },
      })
      .sort({ checkIn: -1 });

    if (!open) return fail("This member isn't checked in", 404);

    open.checkOut = new Date();
    await open.save();

    return NextResponse.json({
      success: true,
      message: `Check-out recorded for ${open.memberName}`,
      record: serializeGateAttendance(open),
    });
  } catch (error) {
    return serverError(error);
  }
}