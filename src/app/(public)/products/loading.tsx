import { translator } from "@/i18n/translate";
import { useLocale } from "next-intl";
import { CardSkeleton, PageLoader } from "@/components/ui/loading";

export default function ProductsLoading() {
  const localize = translator(useLocale());

  return (
    <div className="container-page space-y-6 py-8">
      <PageLoader label={localize("Loading products")} />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5">
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
        <CardSkeleton />
      </div>
    </div>
  );
}
