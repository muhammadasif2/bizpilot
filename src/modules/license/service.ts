import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { eq, max } from "drizzle-orm";
import { z } from "zod";
import { withTenant } from "@/db/client";
import { auditLogs, organizations } from "@/db/schema";
import { auth } from "@/lib/auth";
import { today } from "@/lib/documents";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { assertPermission } from "@/lib/permissions";
import { audit, type Ctx } from "@/modules/inventory/service";
import { findMembership } from "@/modules/organization/service";
import { isResetKey, readKey, statusOf, type LicenseStatus } from "./domain";
import { PUBLIC_KEY } from "./public-key";

const resetSchema = z.object({
  email: z.email(),
  password: z.string().min(10).max(128),
  key: z.string().max(2000),
});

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

/**
 * The desktop app sends no email, so a forgotten password is changed with a key from the seller.
 * Anyone can call this without signing in: nothing happens without a valid signature.
 */
export async function resetPassword(input: { email: string; password: string; key: string }) {
  const { APP_MODE, MACHINE_CODE: machine } = env();
  const { email, password, key } = resetSchema.parse(input);
  const asked = { machine: machine ?? "", email, today: today() };
  if (APP_MODE !== "desktop" || !machine || !isResetKey(key, asked, PUBLIC_KEY)) {
    throw new AppError("BAD_KEY");
  }
  const { internalAdapter, password: passwords } = await auth.$context;
  const found = await internalAdapter.findUserByEmail(email.toLowerCase());
  if (!found) throw new AppError("NOT_FOUND");
  await internalAdapter.updatePassword(found.user.id, await passwords.hash(password));
  await internalAdapter.deleteUserSessions(found.user.id);

  const membership = await findMembership(found.user.id);
  if (!membership) return;
  const ctx = {
    userId: found.user.id,
    organizationId: membership.organization.id,
    branchId: membership.branchId,
    permissions: membership.permissions,
  };
  await withTenant(ctx, (tx) => audit(tx, ctx, "auth.password_reset", found.user.id));
}
