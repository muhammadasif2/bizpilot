import { notFound } from "next/navigation";
import { z } from "zod";
import { ProductForm } from "@/components/inventory/product-form";
import { getCtx } from "@/lib/context";
import { getProduct, listNames } from "@/modules/inventory/service";

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) notFound();
  const ctx = await getCtx();
  const product = await getProduct(ctx, id.data);
  if (!product) notFound();
  const { hasImage, ...initial } = product;
  return (
    <ProductForm
      productId={id.data}
      initial={initial}
      hasImage={hasImage}
      names={await listNames(ctx)}
    />
  );
}
