import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Export auth middleware separately to avoid edge runtime issues
export default async function middleware(request: NextRequest) {
  // For now, we'll use a simple middleware without NextAuth
  // This avoids the edge runtime issue with Prisma

  const isAuthPage = request.nextUrl.pathname.startsWith("/login") ||
                     request.nextUrl.pathname.startsWith("/register");
  const isProtectedRoute = request.nextUrl.pathname.startsWith("/dashboard");

  // We'll handle auth checking on the page level for now
  // This is a temporary solution until we implement proper edge-compatible auth

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files (robots.txt, images, etc.)
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};