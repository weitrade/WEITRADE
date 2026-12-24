import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getHomePathForRoles } from "@/lib/auth/roles";
import { isAuthEntryPath, isProtectedPath } from "@/lib/auth/routes";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import type { AppRole } from "@/types/domain";
import { safeNextPath } from "@/lib/utils";

function redirectWithCookies(url: URL, response: NextResponse) {
  const redirectResponse = NextResponse.redirect(url);
  response.cookies.getAll().forEach((cookie) => redirectResponse.cookies.set(cookie));
  return redirectResponse;
}

/**
 * Refreshes the Supabase session cookies and performs coarse route protection.
 * Fine-grained role checks still run in every protected layout via
 * requireUser/requireRole, and the database enforces RLS on every query.
 */
export async function updateSession(request: NextRequest) {
  const config = getPublicSupabaseConfig();

  if (!config) {
    return NextResponse.next({ request });
  }

  let response = NextResponse.next({ request });

  try {
    const supabase = createServerClient(config.url, config.key, {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    });

    // Always use getUser() (not getSession()) so the token is verified.
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const { pathname, search } = request.nextUrl;

    if (!user && isProtectedPath(pathname)) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.search = "";
      loginUrl.searchParams.set("next", `${pathname}${search}`);
      return redirectWithCookies(loginUrl, response);
    }

    if (user && isAuthEntryPath(pathname)) {
      const nextParam = request.nextUrl.searchParams.get("next");

      // Resolve the user's own roles under RLS. The self-read policy on
      // user_roles allows a signed-in user to see only their own roles.
      const { data: roleRows, error: roleError } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .returns<{ role: AppRole }[]>();

      const roles = roleError ? [] : ((roleRows ?? []).map((row) => row.role) as AppRole[]);
      const roleHome = getHomePathForRoles(roles);
      const destination = safeNextPath(nextParam, roleHome);
      const targetUrl = request.nextUrl.clone();
      const [targetPathname, targetSearch = ""] = destination.split("?");

      // If the role lookup failed, keep the safe fallback rather than guessing.
      targetUrl.pathname = targetPathname;
      targetUrl.search = targetSearch ? `?${targetSearch}` : "";
      return redirectWithCookies(targetUrl, response);
    }
  } catch {
    // If Supabase is unreachable, keep the app running. Protected layouts will
    // still reject unauthenticated access when they cannot resolve a session.
    return response;
  }

  return response;
}
