import { Dashboard } from "@/components/dashboard";
import { getCtx, requireContext, requireMembership } from "@/lib/context";
import { listStock, stockSummary } from "@/modules/inventory/service";
import { todaySummary } from "@/modules/sales/service";

export default async function DashboardPage() {
  const { permissions } = await requireContext("dashboard.view");
  const ctx = await getCtx();
  const [summary, stock, today] = await Promise.all([
    stockSummary(ctx),
    listStock(ctx),
    permissions.has("finance.view") && permissions.has("sales.create") ? todaySummary(ctx) : null,
  ]);
  const { user } = await requireMembership();
  return (
    <Dashboard
      userName={user.name}
      showFinance={permissions.has("finance.view")}
      today={today}
      summary={summary}
      rows={stock.rows.slice(0, 5)}
    />
  );
}
