import { NextRequest, NextResponse } from "next/server";

function parseSession(value: string | undefined) {
  if (!value) return null;

  try {
    return JSON.parse(value) as { role?: string };
  } catch {
    return null;
  }
}

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const session = parseSession(request.cookies.get("session")?.value);

  const homeDestination = session?.role === "ADMIN" ? "/dashboard/admin" : "/dashboard/empleado";

  if ((pathname === "/login" || pathname === "/") && session) {
    return NextResponse.redirect(new URL(homeDestination, request.url));
  }

  if (pathname.startsWith("/dashboard")) {
    if (!session) {
      const target = new URL("/login", request.url);
      target.searchParams.set("redirect", pathname + search);
      return NextResponse.redirect(target);
    }

    if (pathname.startsWith("/dashboard/admin") && session.role !== "ADMIN") {
      return NextResponse.redirect(new URL("/dashboard/empleado?error=access-denied", request.url));
    }
  }

  if (pathname === "/" && !session) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/login", "/dashboard/:path*"],
};
