"use server";

import { attempt } from "@/lib/action";
import type * as input from "./schema";
import * as service from "./service";

export async function saveCustomerAction(data: input.CustomerInput, customerId?: string) {
  return attempt((ctx) => service.saveCustomer(ctx, data, customerId));
}
export async function deleteCustomerAction(id: string) {
  return attempt((ctx) => service.deleteCustomer(ctx, id));
}
export async function receiveMoneyAction(data: input.ReceiptInput) {
  return attempt((ctx) => service.receiveMoney(ctx, data));
}
export async function voidReceiptAction(id: string) {
  return attempt((ctx) => service.voidReceipt(ctx, id));
}
export async function createSaleAction(data: input.SaleInput) {
  return attempt((ctx) => service.createSale(ctx, data));
}
export async function returnSaleAction(data: input.SaleReturnInput) {
  return attempt((ctx) => service.returnSale(ctx, data));
}
