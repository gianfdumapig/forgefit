import { connectDB } from "@/lib/connect";
import { fail, requireRole, serverError, unauthorized } from "@/lib/auth";
import { isOneOf, TIME_SLOTS, todayStr } from "@/lib/gym";
import { serializeReceptionist } from "@/lib/serialize";
import userModel from "@/models/userSchema";
import sessionModel from "@/models/sessionSchema";
import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";

const SHIFTS = ["morning", "afternoon", "evening"] as const;
const ROLES = ["receptionist", "instructor"] as const;

export async function GET(req: NextRequest) {
  try {
    if (!requireRole(req, ["admin"])) return unauthorized();
    await connectDB();

    const [receptionists, instructors, todaySessions, assigned] = await Promise.all([
      userModel.find({ role: "receptionist" }).sort({ createdAt: -1 }).lean(),
      userModel.find({ role: "instructor" }).sort({ firstName: 1 }).lean(),
      sessionModel.find({ date: todayStr(), status: { $ne: "Declined" } }).select("instructorId time").lean(),
      sessionModel.aggregate([
        { $match: { status: { $ne: "Declined" } } },
        { $group: { _id: { i: "$instructorId", m: "$memberId" } } },
        { $group: { _id: "$_id.i", count: { $sum: 1 } } },
      ]),
    ]);

    return NextResponse.json({
      success: true,
      message: "OK",
      receptionists: receptionists.map(serializeReceptionist),
      instructors: instructors.map((u) => {
        const id = String(u._id);
        const booked = new Set(todaySessions.filter((s) => String(s.instructorId) === id).map((s) => s.time));
        return {
          id,
          name: `${u.firstName} ${u.lastName}`,
          specialties: u.specialization ?? "",
          status: u.status ?? "Available",
          isActive: u.isActive !== false,
          assignedMembersCount: assigned.find((a: { _id: unknown }) => String(a._id) === id)?.count ?? 0,
          openSlots: TIME_SLOTS.filter((t) => !booked.has(t)),
        };
      }),
    });
  } catch (error) {
    return serverError(error);
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!requireRole(req, ["admin"])) return unauthorized();
    await connectDB();

    const { name, email, phone, password, role, shift, specialization } = await req.json();
    const parts = String(name ?? "").trim().split(/\s+/).filter(Boolean);
    const shiftValue = String(shift ?? "").toLowerCase();

    if (!isOneOf(ROLES, role)) return fail("Invalid role");
    if (parts.length < 2) return fail("Enter the first and last name");
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) return fail("Enter a valid email");
    if (!phone) return fail("Phone number is required");
    if (!password || password.length < 8) return fail("Password must be at least 8 characters");
    if (role === "receptionist" && !isOneOf(SHIFTS, shiftValue)) return fail("Invalid shift");
    if (role === "instructor" && !String(specialization ?? "").trim()) {
      return fail("Specialization is required for instructors");
    }

    const exists = await userModel.exists({ email: email.toLowerCase().trim() });
    if (exists) return fail("Email is already registered", 409);

    await userModel.create({
      firstName: parts[0],
      lastName: parts.slice(1).join(" "),
      email,
      phone,
      password: await bcrypt.hash(password, 10),
      role,
      ...(role === "receptionist" && { shift: shiftValue }),
      ...(role === "instructor" && { specialization: String(specialization).trim() }),
    });

    return NextResponse.json({ success: true, message: `${parts[0]} added as ${role}` }, { status: 201 });
  } catch (error) {
    return serverError(error);
  }
}