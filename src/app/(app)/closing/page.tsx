import { z } from "zod";
import { ClosingForm } from "@/components/finance/closing";
import { getCtx, requireMembership } from "@/lib/context";
import { today } from "@/lib/documents";
import { getClosing } from "@/modules/closing/service";

export default async function ClosingPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const date = z.iso
    .date()
    .catch(today())
    .parse((await searchParams).date);
  const [{ organization }, data] = await Promise.all([
    requireMembership(),
    getClosing(await getCtx(), date),
  ]);
  return (
    <ClosingForm
      key={date}
      date={date}
      shopName={organization.name}
      ownerPhone={organization.phone}
      data={data}
    />
  );
}
