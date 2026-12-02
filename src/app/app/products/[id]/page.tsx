import { Suspense } from "react";
import { ProductWorkspace } from "@/components/product-workspace";

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <Suspense
      fallback={
        <div className="py-12 text-center text-sm text-muted-foreground">
          Loading product...
        </div>
      }
    >
      <ProductWorkspace productId={id} />
    </Suspense>
  );
}
