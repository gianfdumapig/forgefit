import { connectDB } from "@/lib/connect";
import userModel from "@/models/userSchema";
import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";

const ROLES = ["admin", "receptionist", "instructor"] as const;
const SHIFTS = ["morning", "afternoon", "evening"] as const;

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const body = await req.json();
    const {
      firstName,
      lastName,
      email,
      password,
      phone,
      role,
      specialization,
      bio,
      shift,
      avatar,
    } = body;

    if (!firstName || !lastName || !email || !password || !phone || !role) {
      return NextResponse.json(
        { success: false, message: "All required fields must be filled" },
        { status: 400 },
      );
    }

    if (!ROLES.includes(role)) {
      return NextResponse.json(
        { success: false, message: "Invalid role" },
        { status: 400 },
      );
    }

    if (!/^\S+@\S+\.\S+$/.test(email)) {
      return NextResponse.json(
        { success: false, message: "Invalid email format" },
        { status: 400 },
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { success: false, message: "Password must be at least 8 characters" },
        { status: 400 },
      );
    }

    if (role === "instructor" && !specialization) {
      return NextResponse.json(
        {
          success: false,
          message: "Specialization is required for instructors",
        },
        { status: 400 },
      );
    }

    if (role === "receptionist") {
      if (!shift) {
        return NextResponse.json(
          { success: false, message: "Shift is required for receptionists" },
          { status: 400 },
        );
      }
      if (!SHIFTS.includes(shift)) {
        return NextResponse.json(
          { success: false, message: "Invalid shift" },
          { status: 400 },
        );
      }
    }

    const existingUser = await userModel.findOne({
      email: email.toLowerCase().trim(),
    });
    if (existingUser) {
      return NextResponse.json(
        { success: false, message: "Email is already registered" },
        { status: 409 },
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = new userModel({
      firstName,
      lastName,
      email,
      password: hashedPassword,
      phone,
      role,
      avatar,
      bio,
      ...(role === "instructor" && { specialization }),
      ...(role === "receptionist" && { shift }),
    });
    await newUser.save();
    return NextResponse.json(
      { success: true, message: "User registered successfully" },
      { status: 200 },
    );
  } catch (error) {
    const err = error instanceof Error ? error.message : "Server Unreachable";
    return NextResponse.json({ success: false, message: err }, { status: 500 });
  }
}
