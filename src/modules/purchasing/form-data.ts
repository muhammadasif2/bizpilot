import { getCtx } from "@/lib/context";
import { listStock } from "@/modules/inventory/service";
import { listSuppliers } from "./service";

/** What the order and bill forms need to choose from. */
export async function documentFormData() {
  const ctx = await getCtx();
  const [suppliers, stock] = await Promise.all([listSuppliers(ctx), listStock(ctx, { all: true })]);
  return {
    ctx,
    suppliers: suppliers.map((s) => ({ id: s.id, name: s.name })),
    products: stock.rows.map((r) => ({
      id: r.variantId,
      label: `${r.name} ${r.variant} (${r.sku})`,
      cost: Number(r.purchasePrice ?? 0),
    })),
    canPay: ctx.permissions.has("finance.view"),
  };
}
