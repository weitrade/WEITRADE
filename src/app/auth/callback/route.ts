import { redirect } from "next/navigation";

/**
 * Legacy Supabase Auth callback URL. Clerk verifies its own links, so old
 * bookmarked callbacks simply land on the Clerk sign-in page.
 */
export function GET() {
  redirect("/sign-in");
}
