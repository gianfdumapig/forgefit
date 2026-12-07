import jwt from "jsonwebtoken";
import { NextRequest, NextResponse } from "next/server";

type TokenPayload = { user: string; role: string };

export function getAuth(req: NextRequest): TokenPayload | null {
  const token = req.cookies.get("tkn")?.value;
  if (!token) return null;
  try {
    return jwt.verify(token, process.env.SECRET_KEY as string) as TokenPayload;
  } catch {
    return null;
  }
}

export function requireRole(req: NextRequest, roles: string[]) {
  const auth = getAuth(req);
  return auth && roles.includes(auth.role) ? auth : null;
}

export const unauthorized = () =>
  NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });

export const fail = (message: string, status = 400) =>
  NextResponse.json({ success: false, message }, { status });

export const serverError = (error: unknown) =>
  NextResponse.json(
    { success: false, message: error instanceof Error ? error.message : "Server Unreachable" },
    { status: 500 },
  );