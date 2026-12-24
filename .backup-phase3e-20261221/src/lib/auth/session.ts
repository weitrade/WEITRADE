import "server-only";

import { unstable_rethrow } from "next/navigation";

import type { User } from "@supabase/supabase-js";

import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import type { AppRole, Profile, ProfileRow, WorkspaceUser } from "@/types/domain";
import { getInitials } from "@/lib/utils";

export interface AuthContext {
  user: User;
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

/**
 * Resolve the signed-in user, profile and roles from Supabase using the user's
 * own session (never the service role). Returns null when Supabase is not
 * configured or no valid session exists.
 */
export async function getAuthContext(): Promise<AuthContext | null> {
  if (!getPublicSupabaseConfig()) return null;

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) return null;

    const [profileResult, rolesResult] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, email, full_name, phone, avatar_url, bio, created_at, updated_at")
        .eq("id", user.id)
        .limit(1)
        .returns<ProfileRow[]>(),
      supabase.from("user_roles").select("role").eq("user_id", user.id).returns<{
        role: AppRole;
      }[]>(),
    ]);

    const roles = Array.from(
      new Set((rolesResult.data ?? []).map((row) => row.role)),
    );
    const isAdmin = roles.includes("admin");
    const isSeller = roles.includes("seller");
    const primaryRole: AppRole = isAdmin
      ? "admin"
      : isSeller
        ? "seller"
        : "customer";

    return {
      user,
      profile: profileResult.data?.[0] ? mapProfile(profileResult.data[0]) : null,
      roles,
      isAdmin,
      isSeller,
      primaryRole,
    };
  } catch (error) {
    unstable_rethrow(error);
    console.error("Unable to resolve the current Supabase session.", error);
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
