import { redirect } from "next/navigation";

import { getHomePathForRoles } from "@/lib/auth/roles";
import { getAuthContext } from "@/lib/auth/session";
import { safeNextPath } from "@/lib/utils";

interface PostAuthPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** Landing point after Clerk sign-in/sign-up: sends users to their role home. */
export default async function PostAuthPage({ searchParams }: PostAuthPageProps) {
  const params = await searchParams;
  const next = safeNextPath(typeof params.next === "string" ? params.next : "", "");

  const auth = await getAuthContext();
  if (!auth) {
    redirect("/sign-in");
  }

  redirect(next || getHomePathForRoles(auth.roles));
}
