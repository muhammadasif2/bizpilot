import { z } from "zod";

const rupees = z.number().int().min(0).max(1_000_000_000).default(0);

export const closingSchema = z.object({
  date: z.iso.date(),
  factoryBill: rupees,
  expenses: z
    .array(z.object({ name: z.string().trim().min(1).max(60), amount: rupees }))
    .max(50)
    .default([]),
  salePrice: rupees,
  purchasePrice: rupees,
  // Negative when the factory was paid more than was owed.
  previousPending: z.number().int().min(-1_000_000_000).max(1_000_000_000).default(0),
  pack: rupees,
  advance: rupees,
  previousCash: rupees,
  systemSale: rupees,
  notes: z.record(z.string(), rupees).default({}),
  oldCash: rupees,
  otherCash: rupees,
  leftCash: rupees, // left in the drawer tonight: tomorrow's P.I
});

export type ClosingInput = z.input<typeof closingSchema>;
export type Closing = z.output<typeof closingSchema>;
