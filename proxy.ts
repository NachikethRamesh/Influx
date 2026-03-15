/**
 * Proxy that applies baseline security headers.
 */

import { NextResponse } from "next/server";

// Apply minimal safe defaults for response headers.
export function proxy() {
  const response = NextResponse.next();

  // Set strict content type sniffing policy.
  response.headers.set("X-Content-Type-Options", "nosniff");

  // Prevent broad referrer leakage.
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");

  // Prevent app from being embedded in unknown parent frames.
  response.headers.set("X-Frame-Options", "DENY");

  // Define conservative CSP for script and frame behavior.
  response.headers.set(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "font-src 'self' https://fonts.gstatic.com",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  );

  return response;
}

// Apply proxy to all app and API routes.
export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
