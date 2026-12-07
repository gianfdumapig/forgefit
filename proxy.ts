import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

type Role = "admin" | "receptionist" | "instructor" | "member";

const ROLE_HOME: Record<Role, string> = {
    admin: "/admin",
    receptionist: "/receptionist",
    instructor: "/instructor",
    member: "/member",
};

const secret = new TextEncoder().encode(process.env.SECRET_KEY);

async function getRole(token?: string): Promise<Role | null> {
    if (!token) return null;
    try {
        const { payload } = await jwtVerify(token, secret);
        const role = payload.role as string;
        return role in ROLE_HOME ? (role as Role) : null;
    } catch {
        return null;
    }
}

export async function proxy(req: NextRequest) {
    const { pathname } = req.nextUrl;
    const token = req.cookies.get("tkn")?.value;
    const role = await getRole(token);

    if (pathname === "/") {
        if (role) return NextResponse.redirect(new URL(ROLE_HOME[role], req.url));
        return NextResponse.next();
    }

    if (!role) {
        const res = NextResponse.redirect(new URL("/", req.url));
        if (token) res.cookies.delete("tkn");
        return res;
    }

    const home = ROLE_HOME[role];
    if (!pathname.startsWith(home)) {
        return NextResponse.redirect(new URL(home, req.url));
    }

    return NextResponse.next();
}

export const config = {
    matcher: [
        "/",
        "/admin/:path*",
        "/receptionist/:path*",
        "/instructor/:path*",
        "/member/:path*",
    ],
}; 