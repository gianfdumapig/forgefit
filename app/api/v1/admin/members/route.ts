import { connectDB } from "@/lib/connect";
import { fail, requireRole, serverError, unauthorized } from "@/lib/auth";
import { isOneOf, MEMBER_PLANS } from "@/lib/gym";
import { serializeMember } from "@/lib/serialize";
import memberModel from "@/models/memberSchema";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  try {
    if (!requireRole(req, ["admin", "receptionist"])) return unauthorized();
    await connectDB();
    const members = await memberModel.find().sort({ name: 1 }).lean();
    return NextResponse.json({ success: true, message: "OK", members: members.map(serializeMember) });
  } catch (error) {
    return serverError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!requireRole(req, ["admin", "receptionist"])) return unauthorized();
    await connectDB();

    const { name, plan, expiresAt, memberId } = await req.json();
    if (!name?.trim() || !isOneOf(MEMBER_PLANS, plan) || !expiresAt) {
      return fail("Name, plan and expiry date are required");
    }
    const expiry = new Date(`${expiresAt}T23:59:59+08:00`);
    if (Number.isNaN(expiry.getTime())) return fail("Invalid expiry date");

    const id =
      memberId?.trim().toUpperCase() ||
      `FF-${new Date().getFullYear()}-${String((await memberModel.countDocuments()) + 1).padStart(4, "0")}`;
    if (await memberModel.exists({ memberId: id })) return fail("Member ID already exists", 409);

    const member = await memberModel.create({ memberId: id, name: name.trim(), plan, expiresAt: expiry });
    return NextResponse.json(
      { success: true, message: `${member.name} registered (${member.memberId})`, member: serializeMember(member) },
      { status: 201 },
    );
  } catch (error) {
    return serverError(error);
  }
}