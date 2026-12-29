import { z } from "zod";
import { DocumentForm } from "@/components/purchasing/document-form";
import { documentFormData } from "@/modules/purchasing/form-data";
import { getOrder } from "@/modules/purchasing/service";

export default async function NewPurchasePage({
  searchParams,
}: {
  searchParams: Promise<{ order?: string }>;
}) {
  const { ctx, suppliers, products, canPay } = await documentFormData();
  const id = z.uuid().safeParse((await searchParams).order);
  const order = id.success ? await getOrder(ctx, id.data) : null;
  // Receiving an order starts with what is still to come.
  const initial = order
    ? {
        orderId: order.id,
        supplierId: order.supplierId,
        items: order.items
          .map((i) => ({
            variantId: i.variantId,
            quantity: Number(i.quantity) - Number(i.received),
            unitCost: Number(i.unitCost),
          }))
          .filter((i) => i.quantity > 0),
      }
    : undefined;
  return (
    <DocumentForm
      mode="purchase"
      suppliers={suppliers}
      products={products}
      canPay={canPay}
      initial={initial}
    />
  );
}
