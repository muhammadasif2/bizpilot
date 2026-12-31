import { AppShell } from "@/components/app-shell";
import { getCtx, requireMembership } from "@/lib/context";
import { licenseStatus } from "@/modules/license/service";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, roleName, organization, permissions } = await requireMembership();
  const license = await licenseStatus(await getCtx());
  return (
    <AppShell
      userName={user.name}
      roleName={roleName}
      businessName={organization.name}
      canPurchase={permissions.has("purchases.manage")}
      canSell={permissions.has("sales.create")}
      canFinance={permissions.has("finance.view")}
      license={license}
    >
      {children}
    </AppShell>
  );
}
