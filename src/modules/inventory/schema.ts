import { z } from "zod";

const text = (max: number) => z.string().trim().max(max);
const optional = (max: number) =>
  text(max)
    .nullish()
    .transform((v) => v || undefined);
const number = z.coerce.number().min(0).max(1_000_000_000_000);

export const variantSchema = z.object({
  id: z.uuid().optional(),
  name: optional(100),
  sku: optional(60),
  barcode: optional(60),
  purchasePrice: number.default(0),
  salePrice: number.default(0),
  minStock: number.default(0),
  openingStock: number.default(0), // only used when the variant is created
});

export const productSchema = z.object({
  name: text(150).min(1),
  category: optional(60),
  brand: optional(60),
  unit: text(30).min(1),
  variants: z.array(variantSchema).min(1).max(50),
});

export const movementSchema = z
  .object({
    id: z.uuid(), // chosen by the client, so a double submit is applied once
    variantId: z.uuid(),
    type: z.enum(["in", "out", "count"]),
    quantity: number,
    unitCost: number.nullish(),
    note: optional(300),
  })
  .refine((m) => m.type === "count" || m.quantity > 0, { path: ["quantity"] });

export type ProductInput = z.input<typeof productSchema>;
export type MovementInput = z.input<typeof movementSchema>;

export const UNIT_SUGGESTIONS = ["pcs", "kg", "g", "ltr", "ml", "meter", "box", "carton", "dozen"];
export const LIST_KINDS = ["categories", "brands", "units"] as const;
export type ListKind = (typeof LIST_KINDS)[number];
