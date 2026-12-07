import { connectDB } from "@/lib/connect";
import { fail, requireRole, serverError, unauthorized } from "@/lib/auth";
import { startOfToday } from "@/lib/gym";
import { serializeAttendance } from "@/lib/serialize";
import attendanceModel from "@/models/attendanceSchema";
import memberModel from "@/models/memberSchema";
import { NextRequest, NextResponse } from "next/server";

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export async function GET(req: NextRequest) {
  try {
    if (!requireRole(req, ["admin", "receptionist"])) return unauthorized();
    await connectDB();
    const rows = await attendanceModel.find().sort({ checkIn: -1 }).limit(200).lean();
    return NextResponse.json({ success: true, message: "OK", attendance: rows.map(serializeAttendance) });
  } catch (error) {
    return serverError(error);
  }
}

// Scan: check-in, or check-out if the member is already on the floor today
export async function POST(req: NextRequest) {
  try {
    if (!requireRole(req, ["admin", "receptionist"])) return unauthorized();
    await connectDB();

    const { identifier } = await req.json();
    const needle = String(identifier ?? "").trim();
    if (!needle) return fail("Enter a member ID or name");

    const member = await memberModel.findOne({
      $or: [{ memberId: needle.toUpperCase() }, { name: new RegExp(`^${escapeRegex(needle)}$`, "i") }],
    });

    if (!member) {
      await attendanceModel.create({ memberId: needle.toUpperCase(), memberName: "Unknown member", result: "Denied" });
      return NextResponse.json({ success: true, approved: false, message: "Member not found — scan denied" });
    }

    if (member.expiresAt < new Date()) {
      await attendanceModel.create({ memberId: member.memberId, memberName: member.name, result: "Denied" });
      return NextResponse.json({ success: true, approved: false, message: "Membership expired — scan denied" });
    }

    const open = await attendanceModel
      .findOne({ memberId: member.memberId, result: "Approved", checkOut: null, checkIn: { $gte: startOfToday() } })
      .sort({ checkIn: -1 });

    if (open) {
      open.checkOut = new Date();
      await open.save();
      return NextResponse.json({ success: true, approved: true, message: `Check-out recorded for ${member.name}` });
    }

    await attendanceModel.create({ memberId: member.memberId, memberName: member.name, result: "Approved" });
    return NextResponse.json({ success: true, approved: true, message: `Check-in recorded for ${member.name}` });
  } catch (error) {
    return serverError(error);
  }
}