import { z } from "zod";

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => v || undefined);
const money = z.coerce.number().min(0).max(1_000_000_000);
const quantity = z.coerce.number().min(0.0001).max(1_000_000_000);
// Chosen by the client, so a double submit is saved once.
const id = z.uuid();
const method = z.enum(["cash", "bank"]).default("cash");

export const customerSchema = z.object({
  name: z.string().trim().min(1).max(150),
  phone: optional(30),
  address: optional(300),
  creditLimit: money.nullish(),
  openingBalance: money.default(0), // what they already owe; only used when created
});

export const saleSchema = z.object({
  id,
  customerId: z.uuid().nullish(),
  items: z
    .array(z.object({ variantId: z.uuid(), quantity, unitPrice: money }))
    .min(1)
    .max(200),
  discount: money.default(0),
  taxRate: z.coerce.number().min(0).max(100).default(0),
  paid: money.default(0),
  method,
  note: optional(300),
});

export const saleReturnSchema = z.object({
  id,
  saleId: z.uuid(),
  method,
  items: z.array(z.object({ saleItemId: z.uuid(), quantity })).min(1),
});

export const receiptSchema = z.object({
  id,
  customerId: z.uuid(),
  amount: money.min(0.01),
  method,
  note: optional(300),
});

export type CustomerInput = z.input<typeof customerSchema>;
export type SaleInput = z.input<typeof saleSchema>;
export type SaleReturnInput = z.input<typeof saleReturnSchema>;
export type ReceiptInput = z.input<typeof receiptSchema>;
