import { AppShell } from "@/components/app-shell";
import { requireMembership } from "@/lib/context";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, roleName, organization, permissions } = await requireMembership();
  return (
    <AppShell
      userName={user.name}
      roleName={roleName}
      businessName={organization.name}
      canPurchase={permissions.has("purchases.manage")}
      canSell={permissions.has("sales.create")}
      canFinance={permissions.has("finance.view")}
    >
      {children}
    </AppShell>
  );
}
