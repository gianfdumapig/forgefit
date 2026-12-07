import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/connect";
import memberModel from "@/models/memberSchema";
import { MEMBER_PLANS } from "@/lib/gym";
import { serializeGateMember } from "@/lib/serialize";
import { calcExpiry, generateMemberCode } from "@/lib/receptionist";


export async function GET() {
  await connectDB();
  const docs = await memberModel.find().sort({ createdAt: -1 }).lean();
  return NextResponse.json({ success: true, message: "Members loaded", members: docs.map(serializeGateMember) });
}

export async function POST(req: NextRequest) {
  await connectDB();
  const { name, plan } = await req.json();

  if (!name?.trim() || !(MEMBER_PLANS as readonly string[]).includes(plan)) {
    return NextResponse.json({ success: false, message: "A valid name and plan are required" }, { status: 400 });
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const doc = await memberModel.create({
        memberId: generateMemberCode(),
        name: name.trim(),
        plan,
        expiresAt: calcExpiry(plan),
      });
      return NextResponse.json(
        { success: true, message: `${doc.name} registered`, member: serializeGateMember(doc) },
        { status: 201 },
      );
    } catch (err: any) {
      if (err?.code !== 11000) {
        return NextResponse.json({ success: false, message: err?.message ?? "Could not register member" }, { status: 500 });
      }
    }
  }
  return NextResponse.json({ success: false, message: "Could not generate a unique member ID" }, { status: 500 });
}