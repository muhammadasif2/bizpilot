import { notFound } from "next/navigation";
import { z } from "zod";
import { SupplierDetail } from "@/components/purchasing/supplier-detail";
import { getCtx } from "@/lib/context";
import { getSupplier } from "@/modules/purchasing/service";

export default async function SupplierPage({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  const data = id.success ? await getSupplier(await getCtx(), id.data) : null;
  if (!data) notFound();
  return <SupplierDetail {...data} />;
}
