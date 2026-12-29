import { notFound } from "next/navigation";
import { z } from "zod";
import { OrderDetail } from "@/components/purchasing/order-detail";
import { getCtx } from "@/lib/context";
import { getOrder } from "@/modules/purchasing/service";

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  const order = id.success ? await getOrder(await getCtx(), id.data) : null;
  if (!order) notFound();
  return <OrderDetail order={order} />;
}
