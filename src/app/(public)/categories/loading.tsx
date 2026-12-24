import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { PageLoader } from "@/components/ui/loading";

export default function CategoriesLoading() {
  const localize = translator(useLocale());

  return <PageLoader label={localize("Loading categories")} />;
}
