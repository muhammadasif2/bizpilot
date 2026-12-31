import { v7 as uuidv7 } from "uuid";
import { describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { user } from "@/db/schema";
import { getClosing, saveClosing } from "@/modules/closing/service";
import type { Ctx } from "@/modules/inventory/service";
import { createOrganization, findMembership } from "@/modules/organization/service";

async function newBusiness(): Promise<Ctx> {
  const [row] = await db
    .insert(user)
    .values({ name: "Owner", email: `${uuidv7()}@example.test`, emailVerified: true })
    .returning();
  await createOrganization(row!.id, { name: "Shop", businessType: "retail" });
  const m = (await findMembership(row!.id))!;
  return {
    userId: row!.id,
    organizationId: m.organization.id,
    branchId: m.branchId,
    permissions: m.permissions,
  };
}

const day = (date: string, oldCash: number) => ({
  date,
  factoryBill: 1000,
  previousPending: 200,
  pack: 500,
  oldCash,
  leftCash: 70,
});

describe("daily closing", () => {
  it("carries pending and drawer cash forward, and corrects a day in place", async () => {
    const shop = await newBusiness();
    await saveClosing(shop, day("2026-12-28", 100));
    await saveClosing(shop, { ...day("2026-12-28", 150), factoryBill: 1100 });
    const next = await getClosing(shop, "2026-12-29");
    expect(next.saved).toBeUndefined();
    expect(next.previous).toMatchObject({ date: "2026-12-28", pending: 800, leftCash: 70 });
    expect(next.recent).toHaveLength(1);
  });

  it("refuses a cashier, and hides the day from another business", async () => {
    const shop = await newBusiness();
    const cashier: Ctx = { ...shop, permissions: new Set(["sales.create"]) };
    await expect(saveClosing(cashier, day("2026-12-29", 100))).rejects.toThrow("permission");

    await saveClosing(shop, day("2026-12-29", 100));
    const other = await newBusiness();
    const seen = await getClosing(other, "2026-12-29");
    expect(seen.saved).toBeUndefined();
    expect(seen.recent).toHaveLength(0);
  });
});
