import { Dashboard } from "@/components/dashboard";
import { getCtx, requireContext, requireMembership } from "@/lib/context";
import { overview } from "@/modules/dashboard/service";
import { listStock, stockSummary } from "@/modules/inventory/service";
import { todaySummary } from "@/modules/sales/service";

export default async function DashboardPage() {
  const { permissions } = await requireContext("dashboard.view");
  const ctx = await getCtx();
  const owner = permissions.has("finance.view") && permissions.has("sales.create");
  const [summary, stock, today, money] = await Promise.all([
    stockSummary(ctx),
    listStock(ctx),
    owner ? todaySummary(ctx) : null,
    owner ? overview(ctx) : null,
  ]);
  const { user } = await requireMembership();
  return (
    <Dashboard
      userName={user.name}
      today={today}
      money={money}
      summary={summary}
      rows={stock.rows.slice(0, 5)}
    />
  );
}
