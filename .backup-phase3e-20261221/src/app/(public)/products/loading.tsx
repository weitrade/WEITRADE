import { CardSkeleton, PageLoader } from "@/components/ui/loading";

export default function ProductsLoading() {
  return (
    <div className="space-y-8">
      <PageLoader label="Loading products" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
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
