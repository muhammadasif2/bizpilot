import { ImportForm } from "@/components/inventory/import-form";
import { requireContext } from "@/lib/context";

export default async function ImportPage() {
  await requireContext("products.manage");
  return <ImportForm />;
}
