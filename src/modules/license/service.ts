import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { eq, max } from "drizzle-orm";
import { withTenant } from "@/db/client";
import { auditLogs, organizations } from "@/db/schema";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { assertPermission } from "@/lib/permissions";
import type { Ctx } from "@/modules/inventory/service";
import { readKey, statusOf, type LicenseStatus } from "./domain";
import { PUBLIC_KEY } from "./public-key";

/** Licensing applies to the installed desktop app only. */
export async function licenseStatus(ctx: Ctx): Promise<LicenseStatus & { machine?: string }> {
  const { APP_MODE, LICENSE_FILE, MACHINE_CODE: machine } = env();
  if (APP_MODE !== "desktop" || !LICENSE_FILE || !machine) return { state: "licensed" };
  const key = existsSync(LICENSE_FILE) ? readFileSync(LICENSE_FILE, "utf8") : "";
  const [start, seen] = await withTenant(ctx, async (tx) => {
    const [org] = await tx
      .select({ at: organizations.createdAt })
      .from(organizations)
      .where(eq(organizations.id, ctx.organizationId));
    const [last] = await tx.select({ at: max(auditLogs.createdAt) }).from(auditLogs);
    return [org!.at, last?.at] as const;
  });
  // Turning the computer's clock back does not help: records already carry later dates.
  const now = new Date(Math.max(Date.now(), seen ? +seen : 0));
  return { ...statusOf(readKey(key, machine, PUBLIC_KEY), start, now), machine };
}

/** Once the trial or paid period ends, records can be read and printed but not added to. */
export async function assertLicensed(ctx: Ctx) {
  if ((await licenseStatus(ctx)).state === "expired") throw new AppError("LICENSE_EXPIRED");
}

export async function activate(ctx: Ctx, key: string) {
  assertPermission(ctx.permissions, "organization.manage");
  const { LICENSE_FILE, MACHINE_CODE } = env();
  if (!LICENSE_FILE || !MACHINE_CODE || !readKey(key, MACHINE_CODE, PUBLIC_KEY)) {
    throw new AppError("BAD_KEY");
  }
  writeFileSync(LICENSE_FILE, key.trim(), { mode: 0o600 });
}
