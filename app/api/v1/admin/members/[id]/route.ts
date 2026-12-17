import { connectDB } from "@/lib/connect";
import { fail, requireRole, serverError, unauthorized } from "@/lib/auth";
import memberModel from "@/models/memberSchema";
import { NextRequest, NextResponse } from "next/server";

// Renew: extends from the current expiry, or from today if already expired
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!requireRole(req, ["admin", "receptionist"])) return unauthorized();
    const { id } = await params;
    const months = Number((await req.json()).renewMonths);

    if (!Number.isInteger(months) || months < 1 || months > 36) return fail("Choose 1 to 36 months");

    await connectDB();
    const member = await memberModel.findOne({ memberId: decodeURIComponent(id).toUpperCase() });
    if (!member) return fail("Member not found", 404);

    const now = new Date();
    const base = member.expiresAt > now ? new Date(member.expiresAt) : now;
    base.setMonth(base.getMonth() + months);
    member.expiresAt = base;
    await member.save();

    return NextResponse.json({
      success: true,
      message: `${member.name} renewed for ${months} month${months > 1 ? "s" : ""}`,
    });
  } catch (error) {
    return serverError(error);
  }
}

// Remove: attendance and session history are kept
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    if (!requireRole(req, ["admin"])) return unauthorized();
    const { id } = await params;

    await connectDB();
    const member = await memberModel.findOneAndDelete({ memberId: decodeURIComponent(id).toUpperCase() });
    if (!member) return fail("Member not found", 404);

    return NextResponse.json({ success: true, message: `${member.name} removed` });
  } catch (error) {
    return serverError(error);
  }
}