/* Activation keys are signed by the seller; the app only holds the public half, so it cannot make them. */
import { verify } from "node:crypto";

export const TRIAL_DAYS = 14;
const DAY = 86_400_000;

/** `until` is the last paid day (YYYY-MM-DD). Without it the licence never expires. */
export type License = { machine: string; shop: string; until?: string };

export type LicenseStatus = { state: "licensed" | "trial" | "expired"; daysLeft?: number };

/** The licence inside a key, or null unless it was signed by us and made for this computer. */
export function readKey(key: string, machine: string, publicKey: string): License | null {
  try {
    const [body, signature] = key.replace(/\s/g, "").split(".");
    const signed = verify(
      null,
      Buffer.from(body!),
      publicKey,
      Buffer.from(signature!, "base64url"),
    );
    if (!signed) return null;
    const license = JSON.parse(Buffer.from(body!, "base64url").toString()) as License;
    return license.machine === machine ? license : null;
  } catch {
    return null;
  }
}

export function statusOf(license: License | null, startedAt: Date, now: Date): LicenseStatus {
  if (license) {
    if (!license.until) return { state: "licensed" };
    // Paid through the end of that day in Pakistan.
    const daysLeft = Math.ceil((Date.parse(`${license.until}T23:59:59+05:00`) - +now) / DAY);
    if (daysLeft > 0) return { state: "licensed", daysLeft };
  }
  const daysLeft = Math.ceil((+startedAt + TRIAL_DAYS * DAY - +now) / DAY);
  return daysLeft > 0 ? { state: "trial", daysLeft } : { state: "expired" };
}
