import { PurchasesList } from "@/components/purchasing/purchases-list";
import { getCtx } from "@/lib/context";
import { listPurchases } from "@/modules/purchasing/service";

export default async function PurchasesPage() {
  return <PurchasesList {...await listPurchases(await getCtx())} />;
}
