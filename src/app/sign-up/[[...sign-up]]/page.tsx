import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { AccountEntry } from "@/components/auth/account-entry";

export async function generateMetadata() {
  const translated = translator(await getLocale());
  return { title: translated("Create an account") };
}

export default function SignUpPage() {
  return <AccountEntry register />;
}
