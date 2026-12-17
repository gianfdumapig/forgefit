import { connectDB } from "@/lib/connect";
import { requireRole, serverError, unauthorized } from "@/lib/auth";
import { serializeGateAttendance } from "@/lib/serialize";
import attendanceModel from "@/models/attendanceSchema";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  try {
    if (!requireRole(req, ["admin", "receptionist"])) return unauthorized();
    await connectDB();
    const rows = await attendanceModel.find().sort({ checkIn: -1 }).limit(200).lean();
    return NextResponse.json({ success: true, message: "OK", attendance: rows.map(serializeGateAttendance) });
  } catch (error) {
    return serverError(error);
  }
}