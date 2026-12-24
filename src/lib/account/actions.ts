"use server";

import { revalidatePath } from "next/cache";

import type { ProfileFormState } from "@/lib/auth/form-state";
import { getAuthContext } from "@/lib/auth/session";
import { getPublicSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { profileSchema, toFieldErrors } from "@/lib/validation/auth";

export async function updateProfileAction(
  _previousState: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const parsed = profileSchema.safeParse({
    fullName: String(formData.get("fullName") ?? ""),
    phone: String(formData.get("phone") ?? ""),
    bio: String(formData.get("bio") ?? ""),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields and try again.",
      fieldErrors: toFieldErrors(parsed.error),
    };
  }

  if (!getPublicSupabaseConfig()) {
    return {
      status: "error",
      message: "Profile updates are temporarily unavailable. Please try again shortly.",
    };
  }

  const auth = await getAuthContext();

  if (!auth) {
    return {
      status: "error",
      message: "Your session has expired. Sign in again to update your profile.",
    };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("profiles")
      .update({
        full_name: parsed.data.fullName,
        phone: parsed.data.phone,
        bio: parsed.data.bio,
      })
      .eq("id", auth.user.id)
      .select("id")
      .returns<{ id: string }[]>();

    if (error || !data || data.length === 0) {
      return {
        status: "error",
        message: "We could not update your profile. Check your details and try again.",
      };
    }
  } catch {
    return {
      status: "error",
      message: "We could not update your profile right now. Try again shortly.",
    };
  }

  revalidatePath("/customer/profile");
  revalidatePath("/customer/dashboard");
  revalidatePath("/seller/settings");
  revalidatePath("/seller/dashboard");

  return {
    status: "success",
    message: "Your profile has been updated.",
  };
}
