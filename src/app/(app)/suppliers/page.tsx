import { SuppliersTable } from "@/components/purchasing/suppliers-table";
import { getCtx } from "@/lib/context";
import { listSuppliers } from "@/modules/purchasing/service";

export default async function SuppliersPage() {
  const ctx = await getCtx();
  return (
    <SuppliersTable
      rows={await listSuppliers(ctx)}
      showMoney={ctx.permissions.has("finance.view")}
    />
  );
}
