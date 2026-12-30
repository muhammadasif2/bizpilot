import { eq } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";
import { beforeAll, describe, expect, it } from "vitest";
import { db, withTenant } from "@/db/client";
import { inventoryBalances, sales, user } from "@/db/schema";
import { listStock, saveProduct, type Ctx } from "@/modules/inventory/service";
import { addExpense, report, voidExpense } from "@/modules/finance/service";
import { createOrganization, findMembership } from "@/modules/organization/service";
import {
  createSale,
  deleteCustomer,
  getCustomer,
  getSale,
  listCustomers,
  listSales,
  receiveMoney,
  returnSale,
  saveCustomer,
  todaySummary,
  voidReceipt,
} from "@/modules/sales/service";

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

let shop: Ctx;
let cashier: Ctx;
beforeAll(async () => {
  shop = await newBusiness();
  cashier = { ...shop, permissions: new Set(["products.view", "sales.create"]) };
});

/** A product with 10 in stock, bought at 60 and sold at 100. */
async function product() {
  const name = `S${uuidv7()}`;
  await saveProduct(shop, {
    name,
    unit: "pcs",
    variants: [{ purchasePrice: 60, salePrice: 100, openingStock: 10 }],
  });
  return (await listStock(shop, { q: name })).rows[0]!.variantId;
}

const stock = (variantId: string) =>
  withTenant(shop, async (tx) => {
    const [row] = await tx
      .select()
      .from(inventoryBalances)
      .where(eq(inventoryBalances.variantId, variantId));
    return Number(row!.quantity);
  });

const due = async (id: string) => Number((await getCustomer(shop, id))!.customer.due);

const sell = async (
  variantId: string,
  quantity: number,
  extra: Partial<Parameters<typeof createSale>[1]> = {},
  ctx = shop,
) => {
  const id = uuidv7();
  await createSale(ctx, { id, items: [{ variantId, quantity, unitPrice: 100 }], ...extra });
  return id;
};

describe("sales", () => {
  it("takes stock, records udhaar and counts profit, once per bill", async () => {
    const variantId = await product();
    const customerId = await saveCustomer(shop, { name: "Bilal" });
    const before = await todaySummary(shop);
    const id = await sell(variantId, 3, { customerId, paid: 100, discount: 30, taxRate: 10 });
    // Sending the same bill again changes nothing.
    await createSale(shop, {
      id,
      customerId,
      items: [{ variantId, quantity: 3, unitPrice: 100 }],
    });
    expect(await stock(variantId)).toBe(7);
    expect(Number((await getSale(shop, id))!.total)).toBe(297);
    expect(await due(customerId)).toBe(197);
    const after = await todaySummary(shop);
    expect(Number(after.profit) - Number(before.profit)).toBe(270 - 180);
    expect(Number(after.credit) - Number(before.credit)).toBe(197);
  });

  it("needs a customer for udhaar and respects their limit", async () => {
    const variantId = await product();
    await expect(sell(variantId, 1)).rejects.toMatchObject({ code: "CUSTOMER_REQUIRED" });
    const customerId = await saveCustomer(shop, { name: "Limited", creditLimit: 150 });
    await sell(variantId, 1, { customerId });
    await expect(sell(variantId, 1, { customerId })).rejects.toMatchObject({
      code: "CREDIT_LIMIT",
    });
    expect(await stock(variantId)).toBe(9);
  });

  it("refuses to sell what is not there, and saves nothing", async () => {
    const variantId = await product();
    const count = (await listSales(shop)).length;
    await expect(sell(variantId, 11, { paid: 1100 })).rejects.toMatchObject({
      code: "INSUFFICIENT_STOCK",
    });
    expect((await listSales(shop)).length).toBe(count);
    expect(await stock(variantId)).toBe(10);
  });

  it("keeps a cashier to the list price", async () => {
    const variantId = await product();
    const id = uuidv7();
    await expect(
      createSale(cashier, { id, items: [{ variantId, quantity: 1, unitPrice: 90 }], paid: 90 }),
    ).rejects.toMatchObject({ code: "PRICE_LOCKED" });
    await expect(sell(variantId, 1, { paid: 100, discount: 5 }, cashier)).rejects.toMatchObject({
      code: "PRICE_LOCKED",
    });
    const sold = await sell(variantId, 1, { paid: 500 }, cashier);
    // Change is not payment.
    expect(Number((await getSale(cashier, sold))!.paid)).toBe(100);
    const line = (await getSale(cashier, sold))!.items[0]!;
    await expect(
      returnSale(cashier, {
        id: uuidv7(),
        saleId: sold,
        items: [{ saleItemId: line.id, quantity: 1 }],
      }),
    ).rejects.toThrow("finance.view");
    await expect(todaySummary(cashier)).rejects.toThrow("finance.view");
  });

  it("returns reduce udhaar first, then refund, and never exceed the bill", async () => {
    const variantId = await product();
    const customerId = await saveCustomer(shop, { name: "Returner" });
    const saleId = await sell(variantId, 3, { customerId, paid: 250, discount: 1 });
    const line = (await getSale(shop, saleId))!.items[0]!;
    const back = (quantity: number) =>
      returnSale(shop, { id: uuidv7(), saleId, items: [{ saleItemId: line.id, quantity }] });
    expect(await due(customerId)).toBe(49);
    await back(1);
    await back(2);
    await expect(back(1)).rejects.toMatchObject({ code: "OVER_QUANTITY" });
    const after = (await getSale(shop, saleId))!;
    const sum = (key: "total" | "refund") => after.returns.reduce((a, r) => a + Number(r[key]), 0);
    expect(sum("total")).toBeCloseTo(299, 2);
    expect(sum("refund")).toBeCloseTo(250, 2);
    expect(await due(customerId)).toBe(0);
    expect(await stock(variantId)).toBe(10);
  });

  it("collects udhaar, can void a mistake, and keeps customers who still owe", async () => {
    const customerId = await saveCustomer(shop, { name: "Old khata", openingBalance: 500 });
    const id = uuidv7();
    await receiveMoney(cashier, { id, customerId, amount: 200 });
    await receiveMoney(cashier, { id, customerId, amount: 200 });
    expect(await due(customerId)).toBe(300);
    await expect(voidReceipt(cashier, id)).rejects.toThrow("finance.view");
    await voidReceipt(shop, id);
    expect(await due(customerId)).toBe(500);
    await expect(deleteCustomer(shop, customerId)).rejects.toMatchObject({ code: "HAS_BALANCE" });
  });

  it("hides one business from another and keeps posted bills unchangeable", async () => {
    const other = await newBusiness();
    const variantId = await product();
    const saleId = await sell(variantId, 1, { paid: 100 });
    expect(await getSale(other, saleId)).toBeNull();
    expect(await listCustomers(other)).toEqual([]);
    await expect(
      createSale(other, { id: uuidv7(), items: [{ variantId, quantity: 1, unitPrice: 1 }] }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    await expect(
      withTenant(shop, (tx) => tx.delete(sales).where(eq(sales.id, saleId))),
    ).rejects.toThrow();
  });

  it("reports profit after expenses, matching the journal", async () => {
    const own = await newBusiness();
    await saveProduct(own, {
      name: "Rice",
      unit: "kg",
      variants: [{ purchasePrice: 60, salePrice: 100, openingStock: 5 }],
    });
    const variantId = (await listStock(own)).rows[0]!.variantId;
    await createSale(own, {
      id: uuidv7(),
      items: [{ variantId, quantity: 2, unitPrice: 100 }],
      paid: 200,
    });
    const date = (await listSales(own))[0]!.date;
    const id = uuidv7();
    await addExpense(own, { id, category: "Rent", amount: 30, date });
    await addExpense(own, { id: uuidv7(), category: "Tea", amount: 10, date });
    expect(await report(own, date, date)).toMatchObject({
      sales: 200,
      cogs: 120,
      expenses: 40,
      netProfit: 40,
      cashIn: 200,
      cashOut: 40,
    });
    await voidExpense(own, id);
    expect(await report(own, date, date)).toMatchObject({ expenses: 10, netProfit: 70 });
    await expect(report(cashier, date, date)).rejects.toThrow("reports.view");
  });
});
