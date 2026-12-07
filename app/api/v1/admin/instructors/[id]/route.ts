import { connectDB } from "@/lib/connect";
import { fail, requireRole, serverError, unauthorized } from "@/lib/auth";
import { INSTRUCTOR_STATUSES, isOneOf } from "@/lib/gym";
import userModel from "@/models/userSchema";
import { isValidObjectId } from "mongoose";
import { NextRequest, NextResponse } from "next/server";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!requireRole(req, ["admin"])) return unauthorized();
    const { id } = await params;
    const { status } = await req.json();

    if (!isValidObjectId(id)) return fail("Invalid instructor");
    if (!isOneOf(INSTRUCTOR_STATUSES, status)) return fail("Invalid status");

    await connectDB();
    const updated = await userModel.findOneAndUpdate({ _id: id, role: "instructor" }, { status });
    if (!updated) return fail("Instructor not found", 404);

    return NextResponse.json({ success: true, message: "Instructor status updated" });
  } catch (error) {
    return serverError(error);
  }
}