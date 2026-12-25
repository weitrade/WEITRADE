import { NextResponse } from "next/server";

import { clerkMiddleware } from "@clerk/nextjs/server";

const clerk = clerkMiddleware();

/**
 * Clerk session middleware. Route-level access control runs in each protected
 * layout and server action through requireUser/requireRole, and Postgres RLS
 * enforces authorization on every query.
 *
 * Stripe webhooks are server-to-server requests with no Clerk session, so they
 * bypass Clerk entirely and rely on Stripe signature verification instead.
 */
export default function proxy(request: Parameters<typeof clerk>[0], event: Parameters<typeof clerk>[1]) {
  if (request.nextUrl.pathname.startsWith("/api/payments/webhook")) {
    return NextResponse.next();
  }
  return clerk(request, event);
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
