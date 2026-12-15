import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE_NAME, decodeSessionToken } from "@/lib/session";

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const session = await decodeSessionToken(request.cookies.get(SESSION_COOKIE_NAME)?.value);
  const homeDestination = session?.role === "ADMIN" ? "/dashboard/admin" : "/dashboard/empleado";

  if (pathname.startsWith("/dashboard")) {
    if (!session) {
      const target = new URL("/login", request.url);
      target.searchParams.set("redirect", pathname + search);
      const response = NextResponse.redirect(target);
      response.headers.set("Cache-Control", "no-store, must-revalidate");
      return response;
    }

    if (pathname.startsWith("/dashboard/admin") && session.role !== "ADMIN") {
      return NextResponse.redirect(new URL("/dashboard/empleado?error=access-denied", request.url));
    }

    const response = NextResponse.next();
    response.headers.set("Cache-Control", "no-store, must-revalidate");
    return response;
  }

  if (pathname === "/") {
    return NextResponse.redirect(new URL(session ? homeDestination : "/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/dashboard", "/dashboard/:path*"],
};
