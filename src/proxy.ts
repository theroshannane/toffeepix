import { NextResponse, type NextRequest } from "next/server";
import { doorFor, OPEN_PAGES, STUDIO_PAGES } from "@/lib/open-pages";
import { env } from "@/server/env";

const RAZORPAY = "https://api.razorpay.com https://checkout.razorpay.com";
/** Where Google Analytics sends visits, for visitors who allowed it. Its script is loaded by our own code. */
const ANALYTICS = "https://*.google-analytics.com https://*.analytics.google.com https://*.googletagmanager.com";

/** Only scripts we put on the page may run. Razorpay's checkout is loaded by our own code. */
export function proxy(request: NextRequest): NextResponse {
  const path = request.nextUrl.pathname;
  // IndexNow asks for its key at /<key>.txt to prove the pings come from us.
  const indexNowKey = env.indexNowKey;
  if (indexNowKey && path === `/${indexNowKey}.txt`) return new NextResponse(indexNowKey, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
  // A visitor may look around the studios. Someone's own pages need a sign-in; the page itself checks it is a real one.
  const mayBeSignedIn = request.cookies.getAll().some((c) => c.name.endsWith("better-auth.session_token"));
  if (!mayBeSignedIn && STUDIO_PAGES.test(path) && !OPEN_PAGES.test(path)) return NextResponse.redirect(new URL(doorFor(path), request.url));
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const isDev = process.env.NODE_ENV === "development";
  const policy = [
    "default-src 'self'", `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isDev ? " 'unsafe-eval'" : ""}`, "style-src 'self' 'unsafe-inline'",
    `img-src 'self' blob: data: ${ANALYTICS}`, "media-src 'self' blob:", "font-src 'self'", `connect-src 'self' blob: https://lumberjack.razorpay.com ${ANALYTICS}`, `frame-src ${RAZORPAY}`,
    "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("x-nonce", nonce);
  headers.set("x-path", path);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = { matcher: [{ source: "/((?!api|_next/static|_next/image|icon.svg|frames/).*)", missing: [{ type: "header", key: "next-router-prefetch" }] }] };
