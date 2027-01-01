import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Quick redirect for signed-out visitors. The backend does the real session check.
// /login is not redirected here: with an expired cookie that would loop.
export function proxy(request: NextRequest) {
  if (!request.cookies.has("kn_chip_session")) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/", "/dashboard/:path*", "/users/:path*"],
};
