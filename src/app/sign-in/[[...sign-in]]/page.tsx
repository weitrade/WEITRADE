import { translator } from "@/i18n/translate";
import { getLocale } from "next-intl/server";
import { AccountEntry } from "@/components/auth/account-entry";

export async function generateMetadata() {
  const translated = translator(await getLocale());
  return { title: translated("Sign in") };
}

export default function SignInPage() {
  return <AccountEntry />;
}
