import { redirect } from "next/navigation";

/** Clerk handles password reset links and the new-password form. */
export default function ResetPasswordPage() {
  redirect("/sign-in");
}
