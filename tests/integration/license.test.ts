import { eq } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";
import { describe, expect, it, vi } from "vitest";
import { db, withTenant } from "@/db/client";
import { organizations, user } from "@/db/schema";
import type { Ctx } from "@/modules/inventory/service";
import { activate, assertLicensed, licenseStatus } from "@/modules/license/service";
import { createOrganization, findMembership } from "@/modules/organization/service";

// Set before the imports run: the app reads its environment once.
vi.hoisted(() => {
  process.env.APP_MODE = "desktop";
  process.env.LICENSE_FILE = "test-results/no-such-license.key";
  process.env.MACHINE_CODE = "TEST-TEST-TEST-TEST";
});

describe("licence on the desktop app", () => {
  it("allows the trial, then blocks changes, and rejects a bad key", async () => {
    const [row] = await db
      .insert(user)
      .values({ name: "Owner", email: `${uuidv7()}@example.test`, emailVerified: true })
      .returning();
    await createOrganization(row!.id, { name: "Shop", businessType: "retail" });
    const m = (await findMembership(row!.id))!;
    const ctx: Ctx = {
      userId: row!.id,
      organizationId: m.organization.id,
      branchId: m.branchId,
      permissions: m.permissions,
    };
    expect(await licenseStatus(ctx)).toMatchObject({ state: "trial", daysLeft: 14 });
    await assertLicensed(ctx);

    await withTenant(ctx, (tx) =>
      tx
        .update(organizations)
        .set({ createdAt: new Date(Date.now() - 20 * 86_400_000) })
        .where(eq(organizations.id, ctx.organizationId)),
    );
    await expect(assertLicensed(ctx)).rejects.toMatchObject({ code: "LICENSE_EXPIRED" });
    await expect(activate(ctx, "not-a-key")).rejects.toMatchObject({ code: "BAD_KEY" });
  });
});
