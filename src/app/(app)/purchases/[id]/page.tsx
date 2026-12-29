import { notFound } from "next/navigation";
import { z } from "zod";
import { PurchaseDetail } from "@/components/purchasing/purchase-detail";
import { getCtx } from "@/lib/context";
import { getPurchase } from "@/modules/purchasing/service";

export default async function PurchasePage({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  const purchase = id.success ? await getPurchase(await getCtx(), id.data) : null;
  if (!purchase) notFound();
  return <PurchaseDetail purchase={purchase} />;
}
