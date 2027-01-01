import { Pos } from "@/components/sales/pos";
import { getCtx, requireContext } from "@/lib/context";
import { listStock } from "@/modules/inventory/service";
import { listCustomers } from "@/modules/sales/service";

export default async function PosPage() {
  const { permissions } = await requireContext("sales.create");
  const ctx = await getCtx();
  const [stock, customers] = await Promise.all([listStock(ctx, { all: true }), listCustomers(ctx)]);
  return (
    <Pos
      trusted={permissions.has("finance.view")}
      customers={customers.map((c) => ({ id: c.id, name: c.name, due: Number(c.due) }))}
      products={stock.rows.map((r) => ({
        id: r.variantId,
        name: `${r.name} ${r.variant}`.trim(),
        sku: r.sku,
        barcode: r.barcode,
        price: Number(r.salePrice),
        stock: Number(r.quantity),
        minStock: Number(r.minStock),
        unit: r.unit,
      }))}
    />
  );
}
