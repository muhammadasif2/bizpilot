"use server";

import { attempt } from "@/lib/action";
import type * as input from "./schema";
import * as service from "./service";

export async function saveSupplierAction(data: input.SupplierInput, supplierId?: string) {
  return attempt((ctx) => service.saveSupplier(ctx, data, supplierId));
}
export async function deleteSupplierAction(id: string) {
  return attempt((ctx) => service.deleteSupplier(ctx, id));
}
export async function paySupplierAction(data: input.PaymentInput) {
  return attempt((ctx) => service.paySupplier(ctx, data));
}
export async function voidPaymentAction(id: string) {
  return attempt((ctx) => service.voidPayment(ctx, id));
}
export async function saveOrderAction(data: input.OrderInput) {
  return attempt((ctx) => service.saveOrder(ctx, data));
}
export async function cancelOrderAction(id: string) {
  return attempt((ctx) => service.cancelOrder(ctx, id));
}
export async function receivePurchaseAction(data: input.PurchaseInput) {
  return attempt((ctx) => service.receivePurchase(ctx, data));
}
export async function returnPurchaseAction(data: input.ReturnInput) {
  return attempt((ctx) => service.returnPurchase(ctx, data));
}
