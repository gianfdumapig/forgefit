import { NextRequest, NextResponse } from "next/server";
import memberModel from "@/models/memberSchema";
import attendanceModel from "@/models/attendanceSchema";
import { serializeGateAttendance } from "@/lib/serialize";
import { connectDB } from "@/lib/connect";
import { isExpired } from "@/lib/receptionist";

const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

export async function GET() {
  await connectDB();
  const docs = await attendanceModel.find().sort({ checkIn: -1 }).limit(200).lean();
  return NextResponse.json({ success: true, message: "Attendance loaded", attendance: docs.map(serializeGateAttendance) });
}


export async function POST(req: NextRequest) {
  await connectDB();
  const { memberId } = await req.json();
  const member: any = await memberModel.findOne({ memberId: String(memberId ?? "").trim().toUpperCase() }).lean();
  if (!member) return NextResponse.json({ success: false, message: "Member not found" }, { status: 404 });

  const denied = isExpired(member.expiresAt);

  if (!denied) {
    const open = await attendanceModel.findOne({
      memberId: member.memberId,
      result: "Approved",
      checkOut: null,
      checkIn: { $gte: startOfToday() },
    });
    if (open) return NextResponse.json({ success: false, message: `${member.name} is already checked in` }, { status: 409 });
  }

  const doc = await attendanceModel.create({
    memberId: member.memberId,
    memberName: member.name,
    result: denied ? "Denied" : "Approved",
  });

  return NextResponse.json(
    {
      success: true,
      message: denied ? "Access denied: membership expired" : "Check-in recorded",
      approved: !denied,
      record: serializeGateAttendance(doc),
    },
    { status: 201 },
  );
}

export async function PATCH(req: NextRequest) {
  await connectDB();
  const { memberId } = await req.json();
  const doc = await attendanceModel.findOneAndUpdate(
    { memberId: String(memberId ?? "").trim().toUpperCase(), result: "Approved", checkOut: null },
    { checkOut: new Date() },
    { sort: { checkIn: -1 }, new: true },
  );
  if (!doc) return NextResponse.json({ success: false, message: "No open check-in for this member" }, { status: 404 });
  return NextResponse.json({ success: true, message: "Check-out recorded", record: serializeGateAttendance(doc) });
}