import { connectDB } from "@/lib/connect";
import { fail, requireRole, serverError, unauthorized } from "@/lib/auth";
import userModel from "@/models/userSchema";
import { isValidObjectId } from "mongoose";
import { NextRequest, NextResponse } from "next/server";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!requireRole(req, ["admin"])) return unauthorized();
    const { id } = await params;
    const { isActive } = await req.json();

    if (!isValidObjectId(id)) return fail("Invalid staff member");
    if (typeof isActive !== "boolean") return fail("isActive must be true or false");

    await connectDB();
    const user = await userModel.findOneAndUpdate(
      { _id: id, role: { $in: ["receptionist", "instructor"] } },
      { isActive },
    );
    if (!user) return fail("Staff member not found", 404);

    return NextResponse.json({
      success: true,
      message: `${user.firstName} ${isActive ? "activated" : "deactivated"}`,
    });
  } catch (error) {
    return serverError(error);
  }
}