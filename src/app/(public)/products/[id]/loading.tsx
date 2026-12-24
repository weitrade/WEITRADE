import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { CardSkeleton, PageLoader } from "@/components/ui/loading";

export default function ProductDetailLoading() {
  const localize = translator(useLocale());

  return (
    <div className="container-page space-y-8 py-10">
      <PageLoader label={localize("Loading product")} />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="aspect-[4/3] rounded-panel bg-surface-muted motion-safe:animate-pulse" />
        <CardSkeleton />
      </div>
    </div>
  );
}
