import { z } from "zod";

export const expenseSchema = z.object({
  id: z.uuid(), // chosen by the client, so a double submit is saved once
  category: z.string().trim().min(1).max(60),
  amount: z.coerce.number().min(0.01).max(1_000_000_000),
  method: z.enum(["cash", "bank"]).default("cash"),
  date: z.iso.date(),
  note: z
    .string()
    .trim()
    .max(300)
    .nullish()
    .transform((v) => v || undefined),
});

export type ExpenseInput = z.input<typeof expenseSchema>;

export const EXPENSE_SUGGESTIONS = [
  "Rent",
  "Electricity",
  "Salaries",
  "Transport",
  "Tea and food",
  "Repairs",
  "Other",
];
