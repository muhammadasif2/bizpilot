import { InventoryTable } from "@/components/inventory/inventory-table";
import { getCtx } from "@/lib/context";
import { listNames, listStock, stockSummary } from "@/modules/inventory/service";
import { z } from "zod";

// Anything odd in the URL is ignored rather than trusted.
const filters = z.object({
  q: z.string().max(100).optional().catch(undefined),
  category: z.uuid().optional().catch(undefined),
  status: z.enum(["in", "low", "out"]).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(100_000).catch(1),
});

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const ctx = await getCtx();
  const [stock, names, summary] = await Promise.all([
    listStock(ctx, filters.parse(await searchParams)),
    listNames(ctx),
    stockSummary(ctx),
  ]);
  return (
    <InventoryTable
      {...stock}
      categories={names.categories}
      value={summary.value}
      canManage={ctx.permissions.has("products.manage")}
      canMove={ctx.permissions.has("inventory.manage")}
    />
  );
}
