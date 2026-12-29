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
const date = z.iso.date();
// Chosen by the client, so a double submit is saved once.
const id = z.uuid();

export const supplierSchema = z.object({
  name: z.string().trim().min(1).max(150),
  phone: optional(30),
  address: optional(300),
  openingBalance: money.default(0), // what you already owe; only used when created
});

const items = z
  .array(z.object({ variantId: z.uuid(), quantity, unitCost: money }))
  .min(1)
  .max(200);

export const orderSchema = z.object({
  id,
  supplierId: z.uuid(),
  date,
  note: optional(300),
  items,
});

export const purchaseSchema = orderSchema.extend({
  orderId: z.uuid().nullish(),
  billNumber: optional(60),
  paid: money.default(0),
  method: z.enum(["cash", "bank"]).default("cash"),
});

export const returnSchema = z.object({
  id,
  purchaseId: z.uuid(),
  date,
  note: optional(300),
  items: z.array(z.object({ purchaseItemId: z.uuid(), quantity })).min(1),
});

export const paymentSchema = z.object({
  id,
  supplierId: z.uuid(),
  amount: money.min(0.01),
  method: z.enum(["cash", "bank"]),
  date,
  note: optional(300),
});

export type SupplierInput = z.input<typeof supplierSchema>;
export type OrderInput = z.input<typeof orderSchema>;
export type PurchaseInput = z.input<typeof purchaseSchema>;
export type ReturnInput = z.input<typeof returnSchema>;
export type PaymentInput = z.input<typeof paymentSchema>;
