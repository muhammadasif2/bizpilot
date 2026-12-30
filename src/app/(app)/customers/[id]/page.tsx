import { notFound } from "next/navigation";
import { z } from "zod";
import { CustomerDetail } from "@/components/sales/customer-detail";
import { getCtx, requireMembership } from "@/lib/context";
import { getCustomer } from "@/modules/sales/service";

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  const data = id.success ? await getCustomer(await getCtx(), id.data) : null;
  if (!data) notFound();
  const { organization, permissions } = await requireMembership();
  return (
    <CustomerDetail
      {...data}
      business={organization.name}
      trusted={permissions.has("finance.view")}
    />
  );
}
