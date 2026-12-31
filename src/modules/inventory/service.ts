import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  isNull,
  notInArray,
  or,
  sql,
} from "drizzle-orm";
import type { SQL } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";
import { withTenant, type Tx } from "@/db/client";
import {
  auditLogs,
  brands,
  categories,
  inventoryBalances as balances,
  productImages,
  products,
  productVariants as variants,
  stockMovements as movements,
  units,
  user,
} from "@/db/schema";
import { AppError } from "@/lib/errors";
import { assertPermission } from "@/lib/permissions";
import { applyMovement, type MovementType, type StockStatus } from "./domain";
import { movementSchema, productSchema } from "./schema";
import type { ListKind, MovementInput, ProductInput } from "./schema";

export type Ctx = {
  userId: string;
  organizationId: string;
  branchId: string;
  permissions: ReadonlySet<string>;
};

const PAGE_SIZE = 20;
const LISTS = { categories, brands, units };
const PRODUCT_COLUMN = { categories: "categoryId", brands: "brandId", units: "unitId" } as const;

export function audit(tx: Tx, ctx: Ctx, action: string, entityId?: string, details?: unknown) {
  return tx.insert(auditLogs).values({
    organizationId: ctx.organizationId,
    actorUserId: ctx.userId,
    action,
    entityType: action.split(".")[0]!,
    entityId,
    details,
  });
}

/** Finds a category/brand/unit by name (any case) or creates it. */
async function nameId(tx: Tx, ctx: Ctx, kind: ListKind, name: string) {
  const table = LISTS[kind];
  await tx.insert(table).values({ organizationId: ctx.organizationId, name }).onConflictDoNothing();
  const [row] = await tx
    .select()
    .from(table)
    .where(sql`lower(${table.name}) = lower(${name})`);
  return row!.id;
}

type Change = {
  id?: string;
  variantId: string;
  type: MovementType;
  quantity: string;
  unitCost?: string;
  note?: string;
};

/** Changes stock and returns the unit cost used. The balance row is locked, so changes queue up. */
export async function record(tx: Tx, ctx: Ctx, input: Change) {
  const key = and(eq(balances.branchId, ctx.branchId), eq(balances.variantId, input.variantId));
  await tx
    .insert(balances)
    .values({
      organizationId: ctx.organizationId,
      branchId: ctx.branchId,
      variantId: input.variantId,
    })
    .onConflictDoNothing();
  const [balance] = await tx.select().from(balances).where(key).for("update");

  if (input.id) {
    const [done] = await tx.select().from(movements).where(eq(movements.id, input.id));
    if (done) return; // already applied
  }

  const next = applyMovement(balance!, input);
  if (next.negative) throw new AppError("INSUFFICIENT_STOCK");

  await tx
    .update(balances)
    .set({ quantity: next.quantity, averageCost: next.averageCost })
    .where(key);
  await tx.insert(movements).values({
    id: input.id ?? uuidv7(),
    organizationId: ctx.organizationId,
    branchId: ctx.branchId,
    variantId: input.variantId,
    type: input.type,
    quantity: next.delta,
    balanceAfter: next.quantity,
    unitCost: next.unitCost,
    note: input.note,
    createdBy: ctx.userId,
  });
  return next.unitCost;
}

async function assertNoStock(tx: Tx, variantIds: string[]) {
  if (!variantIds.length) return;
  const [row] = await tx
    .select({ n: count() })
    .from(balances)
    .where(and(inArray(balances.variantId, variantIds), sql`${balances.quantity} > 0`));
  if (row!.n) throw new AppError("HAS_STOCK");
}

/** Creates or updates a product inside an open transaction. */
export async function writeProduct(tx: Tx, ctx: Ctx, input: ProductInput, productId?: string) {
  const data = productSchema.parse(input);
  const values = {
    name: data.name,
    categoryId: data.category ? await nameId(tx, ctx, "categories", data.category) : null,
    brandId: data.brand ? await nameId(tx, ctx, "brands", data.brand) : null,
    unitId: await nameId(tx, ctx, "units", data.unit),
  };

  let id = productId;
  if (id) {
    const changed = await tx
      .update(products)
      .set(values)
      .where(and(eq(products.id, id), isNull(products.deletedAt)))
      .returning();
    if (!changed.length) throw new AppError("NOT_FOUND");

    // Variants left out of the form are removed, but only when they hold no stock.
    const kept = data.variants.flatMap((v) => (v.id ? [v.id] : []));
    const removed = await tx
      .update(variants)
      .set({ deletedAt: new Date() })
      .where(
        and(
          eq(variants.productId, id),
          isNull(variants.deletedAt),
          kept.length ? notInArray(variants.id, kept) : undefined,
        ),
      )
      .returning();
    await assertNoStock(
      tx,
      removed.map((v) => v.id),
    );
  } else {
    const [row] = await tx
      .insert(products)
      .values({ organizationId: ctx.organizationId, ...values })
      .returning();
    id = row!.id;
  }

  for (const { id: variantId, openingStock, ...v } of data.variants) {
    const fields = {
      name: v.name ?? "",
      sku: v.sku ?? `SKU-${uuidv7().slice(-8).toUpperCase()}`,
      barcode: v.barcode ?? null,
      purchasePrice: v.purchasePrice.toFixed(4),
      salePrice: v.salePrice.toFixed(4),
      minStock: v.minStock.toFixed(4),
    };
    if (variantId) {
      const own = and(eq(variants.id, variantId), eq(variants.productId, id));
      const changed = await tx
        .update(variants)
        .set(fields)
        .where(and(own, isNull(variants.deletedAt)))
        .returning();
      if (!changed.length) throw new AppError("NOT_FOUND");
      continue;
    }
    const [created] = await tx
      .insert(variants)
      .values({ organizationId: ctx.organizationId, productId: id, ...fields })
      .returning();
    if (openingStock > 0) {
      assertPermission(ctx.permissions, "inventory.manage");
      await record(tx, ctx, {
        variantId: created!.id,
        type: "opening",
        quantity: openingStock.toFixed(4),
        unitCost: fields.purchasePrice,
      });
    }
  }
  return id;
}

export async function saveProduct(ctx: Ctx, input: ProductInput, productId?: string) {
  assertPermission(ctx.permissions, "products.manage");
  return withTenant(ctx, async (tx) => {
    const id = await writeProduct(tx, ctx, input, productId);
    await audit(tx, ctx, productId ? "product.update" : "product.create", id, input);
    return id;
  });
}

/** `writeOff` first brings remaining stock to zero, recorded in stock history. */
export async function deleteProduct(ctx: Ctx, productId: string, writeOff = false) {
  assertPermission(ctx.permissions, "products.manage");
  if (writeOff) assertPermission(ctx.permissions, "inventory.manage");
  await withTenant(ctx, async (tx) => {
    const deleted = await tx
      .update(products)
      .set({ deletedAt: new Date() })
      .where(and(eq(products.id, productId), isNull(products.deletedAt)))
      .returning();
    if (!deleted.length) throw new AppError("NOT_FOUND");
    const removed = await tx
      .update(variants)
      .set({ deletedAt: new Date() })
      .where(and(eq(variants.productId, productId), isNull(variants.deletedAt)))
      .returning();
    const ids = removed.map((v) => v.id);
    if (writeOff && ids.length) {
      const stocked = await tx
        .select()
        .from(balances)
        .where(and(inArray(balances.variantId, ids), sql`${balances.quantity} > 0`));
      for (const { branchId, variantId } of stocked) {
        const change = {
          variantId,
          type: "count" as const,
          quantity: "0",
          note: "Product deleted",
        };
        await record(tx, { ...ctx, branchId }, change);
      }
    }
    await assertNoStock(tx, ids);
    await audit(tx, ctx, "product.delete", productId, { writeOff });
  });
}

export async function moveStock(ctx: Ctx, input: MovementInput) {
  assertPermission(ctx.permissions, "inventory.manage");
  const data = movementSchema.parse(input);
  await withTenant(ctx, async (tx) => {
    // The share lock stops the variant being deleted while its stock changes.
    const [variant] = await tx
      .select()
      .from(variants)
      .where(and(eq(variants.id, data.variantId), isNull(variants.deletedAt)))
      .for("share");
    if (!variant) throw new AppError("NOT_FOUND");
    await record(tx, ctx, {
      ...data,
      quantity: data.quantity.toFixed(4),
      unitCost: data.unitCost != null ? data.unitCost.toFixed(4) : undefined,
    });
  });
}

const onHand = sql<string>`coalesce(${balances.quantity}, 0)`;
const STATUS: Record<StockStatus, SQL> = {
  out: sql`${onHand} <= 0`,
  low: sql`${onHand} > 0 and ${onHand} <= ${variants.minStock}`,
  in: sql`${onHand} > ${variants.minStock}`,
};
const balanceOf = (ctx: Ctx) =>
  and(eq(balances.variantId, variants.id), eq(balances.branchId, ctx.branchId));

export type StockFilter = {
  q?: string;
  category?: string;
  status?: StockStatus;
  page?: number;
  all?: boolean;
};

/** One row per variant, for the inventory table and export. */
export async function listStock(ctx: Ctx, filter: StockFilter = {}) {
  assertPermission(ctx.permissions, "products.view");
  const showCost = ctx.permissions.has("products.manage");
  const like = filter.q ? `%${filter.q.replace(/[\\%_]/g, "\\$&")}%` : undefined;
  const where = and(
    isNull(variants.deletedAt),
    isNull(products.deletedAt),
    like
      ? or(ilike(products.name, like), ilike(variants.sku, like), ilike(variants.barcode, like))
      : undefined,
    filter.category ? eq(products.categoryId, filter.category) : undefined,
    filter.status ? STATUS[filter.status] : undefined,
  );

  return withTenant(ctx, async (tx) => {
    const query = tx
      .select({
        variantId: variants.id,
        productId: products.id,
        name: products.name,
        variant: variants.name,
        sku: variants.sku,
        barcode: variants.barcode,
        category: categories.name,
        brand: brands.name,
        unit: units.name,
        quantity: onHand,
        minStock: variants.minStock,
        salePrice: variants.salePrice,
        purchasePrice: variants.purchasePrice,
        hasImage: sql<boolean>`${productImages.productId} is not null`,
      })
      .from(variants)
      .innerJoin(products, eq(products.id, variants.productId))
      .innerJoin(units, eq(units.id, products.unitId))
      .leftJoin(categories, eq(categories.id, products.categoryId))
      .leftJoin(brands, eq(brands.id, products.brandId))
      .leftJoin(productImages, eq(productImages.productId, products.id))
      .leftJoin(balances, balanceOf(ctx))
      .where(where)
      .orderBy(asc(products.name), asc(variants.name), asc(variants.id))
      .$dynamic();
    const rows = filter.all
      ? await query
      : await query.limit(PAGE_SIZE).offset((Math.max(filter.page ?? 1, 1) - 1) * PAGE_SIZE);

    const [total] = await tx
      .select({ n: count() })
      .from(variants)
      .innerJoin(products, eq(products.id, variants.productId))
      .leftJoin(balances, balanceOf(ctx))
      .where(where);

    return {
      rows: rows.map((r) => ({ ...r, purchasePrice: showCost ? r.purchasePrice : null })),
      total: total!.n,
      pageSize: PAGE_SIZE,
    };
  });
}

export type StockRow = Awaited<ReturnType<typeof listStock>>["rows"][number];

export async function stockSummary(ctx: Ctx) {
  assertPermission(ctx.permissions, "products.view");
  return withTenant(ctx, async (tx) => {
    const counted = (s: StockStatus) => sql<number>`count(*) filter (where ${STATUS[s]})::int`;
    const [row] = await tx
      .select({
        total: sql<number>`count(*)::int`,
        in: counted("in"),
        low: counted("low"),
        out: counted("out"),
        value: sql<string>`coalesce(sum(${balances.quantity} * ${balances.averageCost}), 0)::numeric(19,2)`,
      })
      .from(variants)
      .innerJoin(products, eq(products.id, variants.productId))
      .leftJoin(balances, balanceOf(ctx))
      .where(and(isNull(variants.deletedAt), isNull(products.deletedAt)));
    return { ...row!, value: ctx.permissions.has("finance.view") ? row!.value : null };
  });
}

export async function getProduct(ctx: Ctx, productId: string) {
  assertPermission(ctx.permissions, "products.manage");
  return withTenant(ctx, async (tx) => {
    const [row] = await tx
      .select({
        name: products.name,
        category: categories.name,
        brand: brands.name,
        unit: units.name,
        hasImage: sql<boolean>`${productImages.productId} is not null`,
      })
      .from(products)
      .innerJoin(units, eq(units.id, products.unitId))
      .leftJoin(categories, eq(categories.id, products.categoryId))
      .leftJoin(brands, eq(brands.id, products.brandId))
      .leftJoin(productImages, eq(productImages.productId, products.id))
      .where(and(eq(products.id, productId), isNull(products.deletedAt)));
    if (!row) return null;
    const list = await tx
      .select()
      .from(variants)
      .where(and(eq(variants.productId, productId), isNull(variants.deletedAt)))
      .orderBy(asc(variants.id));
    return {
      ...row,
      variants: list.map((v) => ({
        id: v.id,
        name: v.name,
        sku: v.sku,
        barcode: v.barcode ?? "",
        purchasePrice: Number(v.purchasePrice),
        salePrice: Number(v.salePrice),
        minStock: Number(v.minStock),
      })),
    };
  });
}

export async function stockHistory(ctx: Ctx, filter: { variantId?: string; page?: number } = {}) {
  assertPermission(ctx.permissions, "inventory.manage");
  const where = filter.variantId ? eq(movements.variantId, filter.variantId) : undefined;
  return withTenant(ctx, async (tx) => {
    const rows = await tx
      .select({
        id: movements.id,
        createdAt: movements.createdAt,
        name: products.name,
        variant: variants.name,
        sku: variants.sku,
        type: movements.type,
        quantity: movements.quantity,
        balanceAfter: movements.balanceAfter,
        note: movements.note,
        by: user.name,
      })
      .from(movements)
      .innerJoin(variants, eq(variants.id, movements.variantId))
      .innerJoin(products, eq(products.id, variants.productId))
      .leftJoin(user, eq(user.id, movements.createdBy))
      .where(where)
      .orderBy(desc(movements.createdAt), desc(movements.id))
      .limit(PAGE_SIZE)
      .offset((Math.max(filter.page ?? 1, 1) - 1) * PAGE_SIZE);
    const [total] = await tx.select({ n: count() }).from(movements).where(where);
    return { rows, total: total!.n, pageSize: PAGE_SIZE };
  });
}

export async function listNames(ctx: Ctx) {
  assertPermission(ctx.permissions, "products.view");
  return withTenant(ctx, async (tx) => {
    const read = (kind: ListKind) =>
      tx
        .select({ id: LISTS[kind].id, name: LISTS[kind].name })
        .from(LISTS[kind])
        .orderBy(asc(LISTS[kind].name));
    return {
      categories: await read("categories"),
      brands: await read("brands"),
      units: await read("units"),
    };
  });
}

/** Adds a category, brand or unit. One that already exists (in any case) is left as it is. */
export async function addListItem(ctx: Ctx, kind: ListKind, name: string) {
  assertPermission(ctx.permissions, "products.manage");
  const clean = name.trim().slice(0, kind === "units" ? 30 : 60);
  if (!clean) return;
  await withTenant(ctx, async (tx) => {
    const id = await nameId(tx, ctx, kind, clean);
    await audit(tx, ctx, `${kind}.add`, id, { name: clean });
  });
}

export async function renameListItem(ctx: Ctx, kind: ListKind, id: string, name: string) {
  assertPermission(ctx.permissions, "products.manage");
  const clean = name.trim().slice(0, 60);
  if (!clean) return;
  await withTenant(ctx, async (tx) => {
    await tx.update(LISTS[kind]).set({ name: clean }).where(eq(LISTS[kind].id, id));
    await audit(tx, ctx, `${kind}.rename`, id, { name: clean });
  });
}

export async function deleteListItem(ctx: Ctx, kind: ListKind, id: string) {
  assertPermission(ctx.permissions, "products.manage");
  const column = PRODUCT_COLUMN[kind];
  await withTenant(ctx, async (tx) => {
    if (kind === "units") {
      // Every product needs a unit, so a unit in use cannot go.
      const [used] = await tx.select({ n: count() }).from(products).where(eq(products.unitId, id));
      if (used!.n) throw new AppError("IN_USE");
    } else {
      await tx
        .update(products)
        .set({ [column]: null })
        .where(eq(products[column], id));
    }
    await tx.delete(LISTS[kind]).where(eq(LISTS[kind].id, id));
    await audit(tx, ctx, `${kind}.delete`, id);
  });
}

const IMAGE_TYPES = [
  { mime: "image/png", bytes: [0x89, 0x50, 0x4e, 0x47] },
  { mime: "image/jpeg", bytes: [0xff, 0xd8, 0xff] },
  { mime: "image/webp", bytes: [0x52, 0x49, 0x46, 0x46] },
];

/** The type comes from the file's own bytes, never from the name the browser sent. */
export async function saveImage(ctx: Ctx, productId: string, data: Buffer) {
  assertPermission(ctx.permissions, "products.manage");
  const type = IMAGE_TYPES.find((t) => t.bytes.every((b, i) => data[i] === b));
  if (!type || data.length > 1_000_000) throw new AppError("BAD_FILE");
  await withTenant(ctx, async (tx) => {
    const [product] = await tx.select().from(products).where(eq(products.id, productId));
    if (!product) throw new AppError("NOT_FOUND");
    const row = { mimeType: type.mime, data };
    await tx
      .insert(productImages)
      .values({ productId, organizationId: ctx.organizationId, ...row })
      .onConflictDoUpdate({ target: productImages.productId, set: row });
    await audit(tx, ctx, "product.image", productId);
  });
}

export async function getImage(ctx: Ctx, productId: string) {
  assertPermission(ctx.permissions, "products.view");
  return withTenant(ctx, async (tx) => {
    const [row] = await tx
      .select()
      .from(productImages)
      .where(eq(productImages.productId, productId));
    return row ?? null;
  });
}
