import { NameLists } from "@/components/inventory/name-lists";
import { getCtx, requireContext } from "@/lib/context";
import { listNames } from "@/modules/inventory/service";

export default async function ListsPage() {
  await requireContext("products.manage");
  return <NameLists {...await listNames(await getCtx())} />;
}
