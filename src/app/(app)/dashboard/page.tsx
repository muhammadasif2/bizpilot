import { Dashboard } from "@/components/dashboard";
import { getCtx, requireContext, requireMembership } from "@/lib/context";
import { listStock, stockSummary } from "@/modules/inventory/service";

export default async function DashboardPage() {
  const { permissions } = await requireContext("dashboard.view");
  const ctx = await getCtx();
  const [summary, stock] = await Promise.all([stockSummary(ctx), listStock(ctx)]);
  const { user } = await requireMembership();
  return (
    <Dashboard
      userName={user.name}
      showFinance={permissions.has("finance.view")}
      summary={summary}
      rows={stock.rows.slice(0, 5)}
    />
  );
}
