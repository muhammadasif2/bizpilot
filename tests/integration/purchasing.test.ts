import { eq, sql } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";
import { beforeAll, describe, expect, it } from "vitest";
import { db, withTenant } from "@/db/client";
import { inventoryBalances, journalEntries, journalLines, user } from "@/db/schema";
import { listStock, saveProduct, type Ctx } from "@/modules/inventory/service";
import { createOrganization, findMembership } from "@/modules/organization/service";
import {
  cancelOrder,
  deleteSupplier,
  getOrder,
  getPurchase,
  getSupplier,
  listPurchases,
  listSuppliers,
  paySupplier,
  receivePurchase,
  returnPurchase,
  saveOrder,
  saveSupplier,
  voidPayment,
} from "@/modules/purchasing/service";

const date = "2026-12-01";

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
let other: Ctx;
beforeAll(async () => {
  shop = await newBusiness();
  other = await newBusiness();
});

async function setup(openingBalance = 0) {
  const name = `P${uuidv7()}`;
  await saveProduct(shop, { name, unit: "pcs", variants: [{}] });
  const { rows } = await listStock(shop, { q: name });
  const supplierId = await saveSupplier(shop, { name, openingBalance });
  return { name, supplierId, variantId: rows[0]!.variantId };
}

const owed = async (supplierId: string) =>
  Number((await getSupplier(shop, supplierId))!.supplier.owed);

const stock = (variantId: string) =>
  withTenant(shop, async (tx) => {
    const [row] = await tx
      .select()
      .from(inventoryBalances)
      .where(eq(inventoryBalances.variantId, variantId));
    return { quantity: Number(row?.quantity ?? 0), cost: Number(row?.averageCost ?? 0) };
  });

const receive = (
  supplierId: string,
  variantId: string,
  quantity: number,
  unitCost: number,
  extra: { id?: string; paid?: number; orderId?: string } = {},
) =>
  receivePurchase(shop, {
    id: uuidv7(),
    supplierId,
    date,
    items: [{ variantId, quantity, unitCost }],
    ...extra,
  });

const billsOf = async (name: string) =>
  (await listPurchases(shop)).purchases.filter((p) => p.supplier === name);

describe("receiving goods", () => {
  it("raises stock, average cost and what is owed", async () => {
    const { supplierId, variantId } = await setup(500);
    await receive(supplierId, variantId, 10, 100);
    await receive(supplierId, variantId, 10, 200, { paid: 1000 });
    expect(await stock(variantId)).toEqual({ quantity: 20, cost: 150 });
    expect(await owed(supplierId)).toBe(500 + 1000 + 2000 - 1000);
  });

  it("saves a double submit once", async () => {
    const { supplierId, variantId } = await setup();
    const id = uuidv7();
    await Promise.all([1, 2].map(() => receive(supplierId, variantId, 5, 10, { id })));
    expect((await stock(variantId)).quantity).toBe(5);
    expect(await owed(supplierId)).toBe(50);
  });

  it("tracks a purchase order and refuses to receive more than ordered", async () => {
    const { supplierId, variantId } = await setup();
    const orderId = uuidv7();
    await saveOrder(shop, {
      id: orderId,
      supplierId,
      date,
      items: [{ variantId, quantity: 10, unitCost: 50 }],
    });
    expect((await stock(variantId)).quantity).toBe(0);
    await receive(supplierId, variantId, 4, 50, { orderId });
    expect((await getOrder(shop, orderId))!.status).toBe("partial");
    await expect(receive(supplierId, variantId, 7, 50, { orderId })).rejects.toThrow(
      "OVER_QUANTITY",
    );
    expect((await stock(variantId)).quantity).toBe(4);
    await receive(supplierId, variantId, 6, 50, { orderId });
    expect((await getOrder(shop, orderId))!.status).toBe("received");
    await expect(cancelOrder(shop, orderId)).rejects.toThrow("NOT_ALLOWED");
  });
});

describe("returns and payments", () => {
  it("returns goods once, lowering stock and what is owed", async () => {
    const { name, supplierId, variantId } = await setup();
    await receive(supplierId, variantId, 10, 100);
    const purchaseId = (await billsOf(name))[0]!.id;
    const purchaseItemId = (await getPurchase(shop, purchaseId))!.items[0]!.id;
    const back = (quantity: number) =>
      returnPurchase(shop, {
        id: uuidv7(),
        purchaseId,
        date,
        items: [{ purchaseItemId, quantity }],
      });
    await back(3);
    await expect(back(8)).rejects.toThrow("OVER_QUANTITY");
    expect((await stock(variantId)).quantity).toBe(7);
    expect(await owed(supplierId)).toBe(700);
  });

  it("pays a supplier and can void the payment", async () => {
    const { supplierId } = await setup(1000);
    const id = uuidv7();
    await paySupplier(shop, { id, supplierId, amount: 400, method: "cash", date });
    expect(await owed(supplierId)).toBe(600);
    await expect(deleteSupplier(shop, supplierId)).rejects.toThrow("HAS_BALANCE");
    await voidPayment(shop, id);
    await voidPayment(shop, id);
    expect(await owed(supplierId)).toBe(1000);
  });

  it("keeps the journal balanced and unchangeable", async () => {
    const [sum] = await withTenant(shop, (tx) =>
      tx.select({ total: sql<string>`sum(${journalLines.amount})` }).from(journalLines),
    );
    expect(Number(sum!.total)).toBe(0);
    await expect(withTenant(shop, (tx) => tx.delete(journalLines))).rejects.toThrow();
    await expect(
      withTenant(shop, async (tx) => {
        const entryId = uuidv7();
        const organizationId = shop.organizationId;
        await tx
          .insert(journalEntries)
          .values({ id: entryId, organizationId, date, source: "payment", sourceId: entryId });
        await tx
          .insert(journalLines)
          .values({ organizationId, entryId, account: "cash", amount: "5" });
      }),
    ).rejects.toThrow();
  });
});

describe("access", () => {
  it("hides one business from another", async () => {
    const { supplierId, variantId } = await setup(10);
    expect(await listSuppliers(other)).toEqual([]);
    expect(await getSupplier(other, supplierId)).toBeNull();
    await expect(
      receivePurchase(other, {
        id: uuidv7(),
        supplierId,
        date,
        items: [{ variantId, quantity: 1, unitCost: 1 }],
      }),
    ).rejects.toThrow("NOT_FOUND");
  });

  it("needs permission", async () => {
    const cashier = { ...shop, permissions: new Set(["products.view"]) };
    await expect(listSuppliers(cashier)).rejects.toThrow("purchases.manage");
  });
});
