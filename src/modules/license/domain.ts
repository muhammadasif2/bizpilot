/* Activation keys are signed by the seller; the app only holds the public half, so it cannot make them. */
import { verify } from "node:crypto";

export const TRIAL_DAYS = 14;
const DAY = 86_400_000;

/** `until` is the last paid day (YYYY-MM-DD). Without it the licence never expires. */
export type License = { machine: string; shop: string; until?: string };

export type LicenseStatus = { state: "licensed" | "trial" | "expired"; daysLeft?: number };

/** What a key says, or null unless we signed it for this computer. */
function open(key: string, machine: string, publicKey: string) {
  try {
    const [body, signature] = key.replace(/\s/g, "").split(".");
    const signed = verify(
      null,
      Buffer.from(body!),
      publicKey,
      Buffer.from(signature!, "base64url"),
    );
    if (!signed) return null;
    const data = JSON.parse(Buffer.from(body!, "base64url").toString()) as License & {
      reset?: string; // only in password reset keys
    };
    return data.machine === machine ? data : null;
  } catch {
    return null;
  }
}

/** The licence inside an activation key. A password reset key is not one. */
export function readKey(key: string, machine: string, publicKey: string): License | null {
  const data = open(key, machine, publicKey);
  return data && !data.reset ? data : null;
}

/** A reset key names one account and stops working after the date in it. */
export function isResetKey(
  key: string,
  { machine, email, today }: { machine: string; email: string; today: string },
  publicKey: string,
) {
  const data = open(key, machine, publicKey);
  return !!data?.until && data.reset === email.toLowerCase() && data.until >= today;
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
