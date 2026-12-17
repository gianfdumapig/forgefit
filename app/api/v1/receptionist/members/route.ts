import { connectDB } from "@/lib/connect";
import { fail, requireRole, serverError, unauthorized } from "@/lib/auth";
import { isOneOf, MEMBER_PLANS } from "@/lib/gym";
import { nextMemberId } from "@/lib/member";
import { calcExpiry } from "@/lib/receptionist";
import { serializeGateMember } from "@/lib/serialize";
import memberModel from "@/models/memberSchema";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  try {
    if (!requireRole(req, ["admin", "receptionist"])) return unauthorized();
    await connectDB();
    const members = await memberModel.find().sort({ createdAt: -1 }).lean();
    return NextResponse.json({ success: true, message: "OK", members: members.map(serializeGateMember) });
  } catch (error) {
    return serverError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!requireRole(req, ["admin", "receptionist"])) return unauthorized();
    await connectDB();

    const { name, plan } = await req.json();
    const cleanName = String(name ?? "").trim();

    if (cleanName.length < 2) return fail("Enter the member's full name");
    if (!isOneOf(MEMBER_PLANS, plan)) return fail("Choose a valid plan");

    const member = await memberModel.create({
      memberId: await nextMemberId(),
      name: cleanName,
      plan,
      expiresAt: calcExpiry(plan),
    });

    return NextResponse.json(
      { success: true, message: `${member.name} registered`, member: serializeGateMember(member) },
      { status: 201 },
    );
  } catch (error) {
    // Two receptionists registering at the same instant can pick the same ID
    if ((error as { code?: number }).code === 11000) return fail("Member ID collision, please try again", 409);
    return serverError(error);
  }
}