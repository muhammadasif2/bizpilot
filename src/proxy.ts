import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

// Optimistic redirect only. Real checks happen in requireContext on the server.
export function proxy(request: NextRequest) {
  if (getSessionCookie(request)) return NextResponse.next();
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/pos/:path*",
    "/sales/:path*",
    "/customers/:path*",
    "/closing/:path*",
    "/expenses/:path*",
    "/reports/:path*",
    "/inventory/:path*",
    "/suppliers/:path*",
    "/purchases/:path*",
    "/settings/:path*",
    "/onboarding",
  ],
};
