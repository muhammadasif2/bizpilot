import { eq, sql } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";
import { beforeAll, describe, expect, it } from "vitest";
import { db, withTenant } from "@/db/client";
import { inventoryBalances, products, stockMovements, user } from "@/db/schema";
import { SYSTEM_ROLES } from "@/lib/permissions";
import { exportProducts, importProducts, readRows } from "@/modules/inventory/files";
import {
  deleteProduct,
  getProduct,
  listStock,
  moveStock,
  saveImage,
  saveProduct,
  stockSummary,
  type Ctx,
} from "@/modules/inventory/service";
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

let shop: Ctx;
let other: Ctx;
beforeAll(async () => {
  shop = await newBusiness();
  other = await newBusiness();
});

async function newProduct(ctx: Ctx, name: string, openingStock = 0) {
  const id = await saveProduct(ctx, {
    name,
    unit: "pcs",
    category: "Grocery",
    variants: [{ purchasePrice: 100, salePrice: 130, minStock: 5, openingStock }],
  });
  const { rows } = await listStock(ctx, { q: name });
  return { id, variantId: rows[0]!.variantId };
}

const move = (ctx: Ctx, variantId: string, type: "in" | "out" | "count", quantity: number) =>
  moveStock(ctx, { id: uuidv7(), variantId, type, quantity });

async function totals(ctx: Ctx, variantId: string) {
  return withTenant(ctx, async (tx) => {
    const [balance] = await tx
      .select()
      .from(inventoryBalances)
      .where(eq(inventoryBalances.variantId, variantId));
    const [sum] = await tx
      .select({ total: sql<string>`sum(${stockMovements.quantity})` })
      .from(stockMovements)
      .where(eq(stockMovements.variantId, variantId));
    return { balance: Number(balance!.quantity), movements: Number(sum!.total) };
  });
}

describe("stock", () => {
  it("keeps the balance equal to the movements under concurrent writes", async () => {
    const { variantId } = await newProduct(shop, "Concurrent", 10);
    await Promise.all(
      Array.from({ length: 30 }, (_, i) => move(shop, variantId, i % 3 ? "in" : "out", 1)),
    );
    expect(await totals(shop, variantId)).toEqual({ balance: 20, movements: 20 });
  });

  it("never lets two sales take the same last units", async () => {
    const { variantId } = await newProduct(shop, "Last units", 5);
    const results = await Promise.allSettled([
      move(shop, variantId, "out", 4),
      move(shop, variantId, "out", 4),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await totals(shop, variantId)).toEqual({ balance: 1, movements: 1 });
  });

  it("applies a double submit once", async () => {
    const { variantId } = await newProduct(shop, "Double click");
    const input = { id: uuidv7(), variantId, type: "in" as const, quantity: 7 };
    await Promise.all([moveStock(shop, input), moveStock(shop, input)]);
    expect((await totals(shop, variantId)).balance).toBe(7);
  });

  it("records the difference found by a stock count", async () => {
    const { variantId } = await newProduct(shop, "Counted", 10);
    await move(shop, variantId, "count", 8);
    expect(await totals(shop, variantId)).toEqual({ balance: 8, movements: 8 });
  });

  it("does not allow history to be rewritten", async () => {
    await expect(withTenant(shop, (tx) => tx.delete(stockMovements))).rejects.toThrow();
  });
});

describe("products", () => {
  it("refuses to delete a product that still has stock", async () => {
    const { id, variantId } = await newProduct(shop, "Stocked", 3);
    await expect(deleteProduct(shop, id)).rejects.toThrow("HAS_STOCK");
    await move(shop, variantId, "out", 3);
    await deleteProduct(shop, id);
    expect((await listStock(shop, { q: "Stocked" })).total).toBe(0);
  });

  it("can write off the stock while deleting, keeping it in history", async () => {
    const { id, variantId } = await newProduct(shop, "Written off", 4);
    await deleteProduct(shop, id, true);
    expect((await listStock(shop, { q: "Written off" })).total).toBe(0);
    expect(await totals(shop, variantId)).toEqual({ balance: 0, movements: 0 });
  });

  it("counts low and out of stock", async () => {
    const ctx = await newBusiness();
    await newProduct(ctx, "Plenty", 50);
    await newProduct(ctx, "Few", 5);
    await newProduct(ctx, "None");
    expect(await stockSummary(ctx)).toMatchObject({ total: 3, in: 1, low: 1, out: 1 });
  });

  it("accepts only real images", async () => {
    const { id } = await newProduct(shop, "Pictured");
    await expect(saveImage(shop, id, Buffer.from("<svg onload=alert(1)>"))).rejects.toThrow(
      "BAD_FILE",
    );
    await saveImage(shop, id, Buffer.from([0x89, 0x50, 0x4e, 0x47, 1]));
  });
});

describe("another business", () => {
  it("cannot see, change or move stock of this one", async () => {
    const { id, variantId } = await newProduct(shop, "Private", 9);
    expect((await listStock(other, { q: "Private" })).total).toBe(0);
    expect(await getProduct(other, id)).toBeNull();
    await expect(deleteProduct(other, id)).rejects.toThrow("NOT_FOUND");
    await expect(move(other, variantId, "out", 1)).rejects.toThrow("NOT_FOUND");
    expect(await withTenant(other, (tx) => tx.select().from(products))).toEqual([]);
  });
});

describe("cashier", () => {
  it("can look up products but not change them or see cost", async () => {
    const { variantId } = await newProduct(shop, "Visible", 4);
    const cashier = { ...shop, permissions: new Set<string>(SYSTEM_ROLES.Cashier) };
    const { rows } = await listStock(cashier, { q: "Visible" });
    expect(rows[0]!.purchasePrice).toBeNull();
    await expect(move(cashier, variantId, "in", 1)).rejects.toThrow("Missing permission");
    await expect(newProduct(cashier, "Sneaky")).rejects.toThrow("Missing permission");
  });
});

describe("import and export", () => {
  const header = [
    "name",
    "variant",
    "sku",
    "unit",
    "purchase_price",
    "sale_price",
    "opening_stock",
  ];

  it("imports variants and stock, and round-trips through Excel and CSV", async () => {
    const ctx = await newBusiness();
    const result = await importProducts(ctx, [
      header,
      ["چینی", "1 kg", "S1", "pcs", 140, 160, 12],
      ["چینی", "5 kg", "S5", "pcs", 700, 800, 0],
      ["=HYPERLINK(1)", "", "X1", "pcs", 1, 2, 0],
    ]);
    expect(result).toEqual({ imported: 2, errors: [] });

    for (const format of ["xlsx", "csv"] as const) {
      const rows = await readRows(await exportProducts(ctx, format), format);
      expect(rows).toHaveLength(4);
      expect(rows.flat()).toContain("چینی");
    }
    const csv = (await exportProducts(ctx, "csv")).toString();
    expect(csv).toContain("'=HYPERLINK(1)");
  });

  it("saves nothing when any row is wrong", async () => {
    const ctx = await newBusiness();
    const result = await importProducts(ctx, [
      header,
      ["Good", "", "G1", "pcs", 1, 2, 0],
      ["Bad", "", "B1", "pcs", "abc", 2, 0],
      ["Twin", "", "G1", "pcs", 1, 2, 0],
    ]);
    expect(result.errors).toEqual([
      { row: 3, reason: "INVALID" },
      { row: 4, reason: "DUPLICATE" },
    ]);
    expect((await listStock(ctx)).total).toBe(0);
  });
});
