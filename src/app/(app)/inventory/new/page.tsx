import { ProductForm } from "@/components/inventory/product-form";
import { getCtx, requireContext } from "@/lib/context";
import { listNames } from "@/modules/inventory/service";

export default async function NewProductPage() {
  await requireContext("products.manage");
  return <ProductForm names={await listNames(await getCtx())} />;
}
