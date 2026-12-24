import "server-only";

import { unstable_rethrow } from "next/navigation";

import { auth, currentUser } from "@clerk/nextjs/server";

import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { AppRole, Profile, ProfileRow, WorkspaceUser } from "@/types/domain";
import { getInitials } from "@/lib/utils";

export interface AuthIdentity {
  id: string;
  provider: string;
  created_at?: string;
}

export interface AuthUser {
  id: string;
  email: string | null;
  created_at: string;
  email_confirmed_at: string | null;
  user_metadata: { full_name?: string };
  identities: AuthIdentity[];
}

export interface AuthContext {
  user: AuthUser;
  profile: Profile | null;
  roles: AppRole[];
  isAdmin: boolean;
  isSeller: boolean;
  /** Highest workspace role: admin > seller > customer. */
  primaryRole: AppRole;
}

function mapProfile(row: ProfileRow): Profile {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    phone: row.phone,
    avatarUrl: row.avatar_url,
    bio: row.bio,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function fetchProfileAndRoles(supabase: Awaited<ReturnType<typeof createClient>>, userId: string) {
  const [profileResult, rolesResult] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, email, full_name, phone, avatar_url, bio, created_at, updated_at")
      .eq("id", userId)
      .limit(1)
      .returns<ProfileRow[]>(),
    supabase.from("user_roles").select("role").eq("user_id", userId).returns<{ role: AppRole }[]>(),
  ]);

  return {
    profileRow: profileResult.data?.[0] ?? null,
    roles: Array.from(new Set((rolesResult.data ?? []).map((row) => row.role))),
  };
}

/**
 * Resolve the signed-in Clerk user, profile and roles through the user's own
 * Supabase session token (never a privileged key). Returns null when Supabase
 * is not configured or no valid Clerk session exists.
 *
 * The first request after Clerk sign-up creates the profile row and default
 * customer role through the ensure_current_user_profile RPC.
 */
export async function getAuthContext(): Promise<AuthContext | null> {
  if (!getPublicSupabaseConfig()) return null;

  try {
    const { userId } = await auth();
    if (!userId) return null;

    const clerkUser = await currentUser();
    if (!clerkUser) return null;

    const primaryEmail = clerkUser.primaryEmailAddress ?? clerkUser.emailAddresses?.[0] ?? null;
    const email = primaryEmail?.emailAddress ?? null;
    const verified = primaryEmail?.verification?.status === "verified";
    const fullName =
      clerkUser.fullName?.trim() ||
      [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ").trim() ||
      clerkUser.username ||
      "";

    const supabase = await createClient();
    let { profileRow, roles } = await fetchProfileAndRoles(supabase, userId);

    if (!profileRow) {
      await supabase.rpc("ensure_current_user_profile", {
        p_email: email ?? "",
        p_full_name: fullName,
      });
      ({ profileRow, roles } = await fetchProfileAndRoles(supabase, userId));
    }

    const isAdmin = roles.includes("admin");
    const isSeller = roles.includes("seller");
    const primaryRole: AppRole = isAdmin ? "admin" : isSeller ? "seller" : "customer";

    const createdAt = new Date(clerkUser.createdAt ?? Date.now()).toISOString();

    const user: AuthUser = {
      id: userId,
      email,
      created_at: createdAt,
      email_confirmed_at: verified ? createdAt : null,
      user_metadata: fullName ? { full_name: fullName } : {},
      identities: (clerkUser.externalAccounts ?? []).map((account) => ({
        id: account.id,
        provider: account.provider.replace(/^oauth_/, ""),
      })),
    };

    return {
      user,
      profile: profileRow ? mapProfile(profileRow) : null,
      roles,
      isAdmin,
      isSeller,
      primaryRole,
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to resolve the current Clerk session.", error);
    return null;
  }
}

/** Serializable summary for client workspace navigation. */
export function toWorkspaceUser(auth: AuthContext): WorkspaceUser {
  const fallbackName = auth.user.email?.split("@")[0] ?? "Weitrade user";
  const name = auth.profile?.fullName || fallbackName;

  return {
    id: auth.user.id,
    name,
    email: auth.user.email ?? auth.profile?.email ?? "",
    initials: getInitials(name),
    roles: auth.roles,
  };
}
