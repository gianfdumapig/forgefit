import { connectDB } from "@/lib/connect";
import { fail, requireRole, serverError, unauthorized } from "@/lib/auth";
import { isOneOf, SESSION_STATUSES } from "@/lib/gym";
import sessionModel from "@/models/sessionSchema";
import { isValidObjectId } from "mongoose";
import { NextRequest, NextResponse } from "next/server";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!requireRole(req, ["admin", "receptionist"])) return unauthorized();
    const { id } = await params;
    const { status } = await req.json();

    if (!isValidObjectId(id)) return fail("Invalid session");
    if (!isOneOf(SESSION_STATUSES, status)) return fail("Invalid status");

    await connectDB();
    const updated = await sessionModel.findByIdAndUpdate(id, { status });
    if (!updated) return fail("Session not found", 404);

    return NextResponse.json({ success: true, message: `Session ${status.toLowerCase()}` });
  } catch (error) {
    return serverError(error);
  }
}