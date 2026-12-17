import { connectDB } from "@/lib/connect";
import { fail, requireRole, serverError, unauthorized } from "@/lib/auth";
import { ACTIVITIES, isOneOf, TIME_SLOTS } from "@/lib/gym";
import { serializeSession } from "@/lib/serialize";
import memberModel from "@/models/memberSchema";
import sessionModel from "@/models/sessionSchema";
import userModel from "@/models/userSchema";
import { isValidObjectId } from "mongoose";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  try {
    if (!requireRole(req, ["admin", "receptionist"])) return unauthorized();
    await connectDB();
    const sessions = await sessionModel
      .find()
      .sort({ date: -1, createdAt: -1 })
      .limit(500)
      .lean();
    return NextResponse.json({
      success: true,
      message: "OK",
      sessions: sessions.map(serializeSession),
    });
  } catch (error) {
    return serverError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!requireRole(req, ["admin", "receptionist"])) return unauthorized();
    await connectDB();

    const {
      memberId,
      activity,
      date,
      time,
      instructorId,
      status = "Confirmed",
    } = await req.json();

    if (!memberId || !activity || !date || !time || !instructorId)
      return fail("All fields are required");
    if (status !== "Confirmed" && status !== "Pending")
      return fail("Invalid status");
    if (!isOneOf(ACTIVITIES, activity) || !isOneOf(TIME_SLOTS, time))
      return fail("Invalid activity or time slot");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail("Invalid date");
    if (!isValidObjectId(instructorId)) return fail("Invalid instructor");

    const [member, instructor] = await Promise.all([
      memberModel.findOne({ memberId }),
      userModel.findOne({
        _id: instructorId,
        role: "instructor",
        isActive: true,
      }),
    ]);

    if (!member) return fail("Member not found", 404);
    if (member.expiresAt < new Date())
      return fail("This member's membership has expired");
    if (!instructor) return fail("Instructor not found", 404);
    if (
      instructor.status === "Unavailable" ||
      instructor.status === "Off Duty"
    ) {
      return fail("Instructor is not available");
    }

    const clash = await sessionModel.exists({
      instructorId,
      date,
      time,
      status: { $ne: "Declined" },
    });
    if (clash) return fail("Instructor is already booked in this slot", 409);

    await sessionModel.create({
      activity,
      memberId: member.memberId,
      memberName: member.name,
      instructorId: instructor._id,
      instructorName: `${instructor.firstName} ${instructor.lastName}`,
      date,
      time,
      status: "Confirmed",
    });

    return NextResponse.json(
      {
        success: true,
        message:
          status === "Pending"
            ? "Session held as pending"
            : "Instructor assigned and session confirmed",
      },
      { status: 201 },
    );
  } catch (error) {
    return serverError(error);
  }
}
