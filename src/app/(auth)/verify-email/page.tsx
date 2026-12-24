import { redirect } from "next/navigation";

/** Clerk verifies email addresses during its sign-in and sign-up flows. */
export default function VerifyEmailPage() {
  redirect("/sign-in");
}
