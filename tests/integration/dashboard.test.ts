import { v7 as uuidv7 } from "uuid";
import { describe, expect, it } from "vitest";
import { db } from "@/db/client";
import { user } from "@/db/schema";
import { today } from "@/lib/documents";
import { overview } from "@/modules/dashboard/service";
import { addExpense } from "@/modules/finance/service";
import { listStock, saveProduct, type Ctx } from "@/modules/inventory/service";
import { createOrganization, findMembership } from "@/modules/organization/service";
import { createSale, saveCustomer } from "@/modules/sales/service";

async function newBusiness(): Promise<Ctx> {
  const [row] = await db
    .insert(user)
    .values({ name: "Owner", email: `${uuidv7()}@example.test`, emailVerified: true })
    .returning();
  await createOrganization(row!.id, { name: "Shop", businessType: "retail" });
  const m = (await findMembership(row!.id))!;
  const { organization, branchId, permissions } = m;
  return { userId: row!.id, organizationId: organization.id, branchId, permissions };
}

describe("dashboard overview", () => {
  it("adds up dues, today's figures and recent entries for one shop only", async () => {
    const shop = await newBusiness();
    const other = await newBusiness();
    await saveProduct(shop, {
      name: "Soap",
      unit: "pcs",
      variants: [{ purchasePrice: 60, salePrice: 100, openingStock: 10 }],
    });
    const variantId = (await listStock(shop, {})).rows[0]!.variantId;
    const customerId = await saveCustomer(shop, { name: "Bilal" });
    const items = [{ variantId, quantity: 2, unitPrice: 100 }];
    await createSale(shop, { id: uuidv7(), customerId, paid: 50, items });
    await addExpense(shop, { id: uuidv7(), category: "Rent", amount: 30, date: today() });

    const seen = await overview(shop);
    expect(seen.receivable).toEqual({ total: 150, count: 1 });
    expect(seen.payable).toEqual({ total: 0, count: 0 });
    expect(seen.days).toHaveLength(30);
    expect(seen.days.at(-1)).toEqual({ date: today(), sales: 200, profit: 80 });
    expect(seen.recent.map((r) => [r.type, r.party, r.amount])).toEqual([
      ["expense", "Rent", -30],
      ["credit", "Bilal", 200],
    ]);

    const empty = await overview(other);
    expect(empty.recent).toEqual([]);
    expect(empty.receivable).toEqual({ total: 0, count: 0 });
    expect(empty.days.every((d) => d.sales === 0)).toBe(true);

    const cashier = { ...shop, permissions: new Set(["products.view", "sales.create"]) };
    await expect(overview(cashier)).rejects.toThrow("finance.view");
  });
});
