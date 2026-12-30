"use server";

import { attempt } from "@/lib/action";
import type { ExpenseInput } from "./schema";
import * as service from "./service";

export async function addExpenseAction(data: ExpenseInput) {
  return attempt((ctx) => service.addExpense(ctx, data));
}
export async function voidExpenseAction(id: string) {
  return attempt((ctx) => service.voidExpense(ctx, id));
}
