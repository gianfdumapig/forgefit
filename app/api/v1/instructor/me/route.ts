import { connectDB } from "@/lib/connect";
import { fail, requireRole, serverError, unauthorized } from "@/lib/auth";
import { INSTRUCTOR_STATUSES, isOneOf } from "@/lib/gym";
import userModel from "@/models/userSchema";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  try {
    const auth = requireRole(req, ["instructor"]);
    if (!auth) return unauthorized();
    await connectDB();

    const user = await userModel.findOne({ _id: auth.user, role: "instructor" }).lean();
    // A deactivated instructor loses access here even if their token is still valid
    if (!user || user.isActive === false) return unauthorized();

    return NextResponse.json({
      success: true,
      message: "OK",
      profile: {
        id: String(user._id),
        staffId: `INS-${String(user._id).slice(-6).toUpperCase()}`,
        name: `${user.firstName} ${user.lastName}`,
        email: user.email,
        phone: user.phone,
        specialization: user.specialization ?? "",
        bio: user.bio ?? "",
        status: user.status ?? "Available",
      },
    });
  } catch (error) {
    return serverError(error);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const auth = requireRole(req, ["instructor"]);
    if (!auth) return unauthorized();

    const { status } = await req.json();
    if (!isOneOf(INSTRUCTOR_STATUSES, status)) return fail("Invalid status");

    await connectDB();
    const user = await userModel.findOneAndUpdate(
      { _id: auth.user, role: "instructor", isActive: { $ne: false } },
      { status },
    );
    if (!user) return unauthorized();

    return NextResponse.json({ success: true, message: `Status set to ${status}` });
  } catch (error) {
    return serverError(error);
  }
}