import { SalesList } from "@/components/sales/sales-list";
import { getCtx } from "@/lib/context";
import { listSales } from "@/modules/sales/service";

export default async function SalesPage() {
  return <SalesList rows={await listSales(await getCtx())} />;
}
