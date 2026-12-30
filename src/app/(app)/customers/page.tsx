import { CustomersTable } from "@/components/sales/customers-table";
import { getCtx, requireMembership } from "@/lib/context";
import { listCustomers } from "@/modules/sales/service";

export default async function CustomersPage() {
  const rows = await listCustomers(await getCtx());
  const { organization, permissions } = await requireMembership();
  return (
    <CustomersTable
      rows={rows}
      business={organization.name}
      trusted={permissions.has("finance.view")}
    />
  );
}
