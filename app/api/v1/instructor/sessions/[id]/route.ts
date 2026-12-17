import { connectDB } from "@/lib/connect";
import { fail, requireRole, serverError, unauthorized } from "@/lib/auth";
import { isOneOf, SESSION_STATUSES, todayStr } from "@/lib/gym";
import sessionModel from "@/models/sessionSchema";
import { isValidObjectId } from "mongoose";
import { NextRequest, NextResponse } from "next/server";

// What an instructor is allowed to do with their own sessions
const TRANSITIONS: Record<string, string[]> = {
  Pending: ["Confirmed", "Declined"],
  Confirmed: ["Completed"],
};

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = requireRole(req, ["instructor"]);
    if (!auth) return unauthorized();

    const { id } = await params;
    const { status } = await req.json();

    if (!isValidObjectId(id)) return fail("Invalid session");
    if (!isOneOf(SESSION_STATUSES, status)) return fail("Invalid status");

    await connectDB();
    const session = await sessionModel.findOne({ _id: id, instructorId: auth.user });
    if (!session) return fail("Session not found", 404);

    if (!TRANSITIONS[session.status]?.includes(status)) {
      return fail(`A ${String(session.status).toLowerCase()} session can't be marked ${status.toLowerCase()}`);
    }
    if (status === "Completed" && session.date > todayStr()) {
      return fail("This session hasn't happened yet");
    }

    session.status = status;
    await session.save();

    const message =
      status === "Confirmed"
        ? `Accepted ${session.memberName}'s booking`
        : status === "Declined"
          ? "Booking declined"
          : "Session completed";

    return NextResponse.json({ success: true, message });
  } catch (error) {
    return serverError(error);
  }
}