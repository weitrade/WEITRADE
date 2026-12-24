import { redirect } from "next/navigation";

/** Clerk's sign-in component includes the password recovery flow. */
export default function ForgotPasswordPage() {
  redirect("/sign-in");
}
