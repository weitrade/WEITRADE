"use server";

import { auth, clerkClient } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

/**
 * Sign the current Clerk user out by revoking the active session on the
 * server, then return to the homepage. Clerk's own components handle sign-in,
 * sign-up, password reset, email verification and MFA.
 */
export async function signOutAction(): Promise<void> {
  try {
    const { userId, sessionId } = await auth();
    if (userId && sessionId) {
      const client = await clerkClient();
      await client.sessions.revokeSession(sessionId);
    }
  } catch {
    // Send the visitor back to the homepage even if sign-out fails remotely.
  }

  redirect("/");
}
