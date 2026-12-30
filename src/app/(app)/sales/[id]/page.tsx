import { notFound } from "next/navigation";
import { z } from "zod";
import { SaleReceipt } from "@/components/sales/sale-receipt";
import { getCtx, requireMembership } from "@/lib/context";
import { getSale } from "@/modules/sales/service";

export default async function SalePage({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  const sale = id.success ? await getSale(await getCtx(), id.data) : null;
  if (!sale) notFound();
  const { organization, permissions } = await requireMembership();
  return (
    <SaleReceipt
      sale={sale}
      business={{ name: organization.name, phone: organization.phone }}
      trusted={permissions.has("finance.view")}
    />
  );
}
