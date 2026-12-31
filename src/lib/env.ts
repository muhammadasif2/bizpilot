import { z } from "zod";

const schema = z
  .object({
    DATABASE_URL: z.url(),
    BETTER_AUTH_SECRET: z.string().min(32),
    BETTER_AUTH_URL: z.url(),
    EMAIL_TRANSPORT: z.enum(["outbox", "resend"]).default("outbox"),
    EMAIL_FROM: z.string().min(1),
    RESEND_API_KEY: z.string().optional(),
    VERCEL_ENV: z.string().optional(),
    // Set by the desktop app: one computer, no mail server, so no email verification.
    APP_MODE: z.enum(["web", "desktop"]).default("web"),
    // Set by the desktop app: where the activation key is kept, and which computer this is.
    LICENSE_FILE: z.string().optional(),
    MACHINE_CODE: z.string().optional(),
  })
  .refine((e) => e.EMAIL_TRANSPORT !== "resend" || e.RESEND_API_KEY, {
    message: "RESEND_API_KEY is required when EMAIL_TRANSPORT=resend",
  })
  .refine((e) => e.VERCEL_ENV !== "production" || e.EMAIL_TRANSPORT === "resend", {
    message: "Production needs EMAIL_TRANSPORT=resend",
  });

let cached: z.infer<typeof schema> | undefined;

export function env() {
  cached ??= schema.parse(process.env);
  return cached;
}
