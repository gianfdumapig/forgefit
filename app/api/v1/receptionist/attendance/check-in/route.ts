import { connectDB } from "@/lib/connect";
import { fail, requireRole, serverError, unauthorized } from "@/lib/auth";
import { startOfToday } from "@/lib/gym";
import { serializeGateAttendance } from "@/lib/serialize";
import attendanceModel from "@/models/attendanceSchema";
import memberModel from "@/models/memberSchema";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    if (!requireRole(req, ["admin", "receptionist"])) return unauthorized();
    await connectDB();

    const { memberId } = await req.json();
    const member = await memberModel.findOne({ memberId: String(memberId ?? "").trim().toUpperCase() });
    if (!member) return fail("Member not found", 404);

    // Expired: log a denied scan, still a successful request
    if (member.expiresAt < new Date()) {
      const denied = await attendanceModel.create({
        memberId: member.memberId,
        memberName: member.name,
        result: "Denied",
      });
      return NextResponse.json({
        success: true,
        approved: false,
        message: `${member.name} has an expired membership — access denied`,
        record: serializeGateAttendance(denied),
      });
    }

    const alreadyIn = await attendanceModel.exists({
      memberId: member.memberId,
      result: "Approved",
      checkOut: null,
      checkIn: { $gte: startOfToday() },
    });
    if (alreadyIn) return fail(`${member.name} is already checked in`, 409);

    const record = await attendanceModel.create({
      memberId: member.memberId,
      memberName: member.name,
      result: "Approved",
    });

    return NextResponse.json({
      success: true,
      approved: true,
      message: `Check-in recorded for ${member.name}`,
      record: serializeGateAttendance(record),
    });
  } catch (error) {
    return serverError(error);
  }
}