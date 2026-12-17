import { connectDB } from "@/lib/connect";
import { requireRole, serverError, unauthorized } from "@/lib/auth";
import { serializeSession } from "@/lib/serialize";
import sessionModel from "@/models/sessionSchema";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  try {
    const auth = requireRole(req, ["instructor"]);
    if (!auth) return unauthorized();
    await connectDB();

    const sessions = await sessionModel.find({ instructorId: auth.user }).sort({ date: 1 }).limit(2000).lean();
    return NextResponse.json({ success: true, message: "OK", sessions: sessions.map(serializeSession) });
  } catch (error) {
    return serverError(error);
  }
}