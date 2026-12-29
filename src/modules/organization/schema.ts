import { z } from "zod";

export const BUSINESS_TYPES = [
  "retail",
  "grocery",
  "wholesale",
  "distribution",
  "electronics",
  "clothing",
  "other",
] as const;

export const organizationSchema = z.object({
  name: z.string().trim().min(2).max(100),
  businessType: z.enum(BUSINESS_TYPES),
  phone: z
    .string()
    .trim()
    .max(20)
    .regex(/^[0-9+\-\s]*$/)
    .optional(),
});

export type OrganizationInput = z.infer<typeof organizationSchema>;
