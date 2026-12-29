import { HistoryTable } from "@/components/inventory/history-table";
import { getCtx } from "@/lib/context";
import { stockHistory } from "@/modules/inventory/service";

export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const page = Math.max(Math.floor(Number((await searchParams).page)) || 1, 1);
  return <HistoryTable {...await stockHistory(await getCtx(), { page })} page={page} />;
}
