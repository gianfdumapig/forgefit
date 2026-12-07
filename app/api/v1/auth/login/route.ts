import { connectDB } from "@/lib/connect";
import userModel from "@/models/userSchema";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const { email, password } = await req.json();

  try {
    if (!email || !password)
      return NextResponse.json(
        { success: false, message: "Invalid Parameters" },
        { status: 400 },
      );
    await connectDB();
    const user = await userModel.findOne({ email: email });
    if (!user)
      return NextResponse.json(
        { success: false, message: "User doesn't exist" },
        { status: 400 },
      );
    const checkPassword = await bcrypt.compare(password, user.password);
    if (!checkPassword)
      return NextResponse.json(
        { success: false, message: "Invalid Password" },
        { status: 400 },
      );
    const response = NextResponse.json(
      { success: true, message: `Welcome ${user.firstName}` },
      { status: 200 },
    );
    const token = jwt.sign(
      { user: user._id, role: user.role },
      process.env.SECRET_KEY as string,
      { expiresIn: "1d" },
    );
    response.cookies.set({
      name: "tkn",
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
    return response;
  } catch (error) {
    const err = error instanceof Error ? error.message : "Server Unreachable";
    return NextResponse.json({ success: false, message: err }, { status: 500 });
  }
}
