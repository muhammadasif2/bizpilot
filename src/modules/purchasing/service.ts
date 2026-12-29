import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import Decimal from "decimal.js";
import { v7 as uuidv7 } from "uuid";
import { withTenant, type Tx } from "@/db/client";
import {
  journalEntries,
  journalLines,
  payments,
  products,
  productVariants as variants,
  purchaseItems,
  purchaseOrderItems as orderItems,
  purchaseOrders as orders,
  purchaseReturnItems as returnItems,
  purchaseReturns as returns,
  purchases,
  suppliers,
  ACCOUNTS,
} from "@/db/schema";
import { AppError } from "@/lib/errors";
import { assertPermission } from "@/lib/permissions";
import { audit, record, type Ctx } from "@/modules/inventory/service";
import {
  orderSchema,
  paymentSchema,
  purchaseSchema,
  returnSchema,
  supplierSchema,
  type OrderInput,
  type PaymentInput,
  type PurchaseInput,
  type ReturnInput,
  type SupplierInput,
} from "./schema";

const lineTotal = (quantity: Decimal.Value, unitCost: Decimal.Value) =>
  new Decimal(quantity).times(unitCost).toDecimalPlaces(2);
const sum = (values: Decimal[]) => values.reduce((a, b) => a.plus(b), new Decimal(0));

function allow(ctx: Ctx, money = false) {
  assertPermission(ctx.permissions, "purchases.manage");
  if (money) assertPermission(ctx.permissions, "finance.view");
}

/** One writer per business at a time, so document numbers and balances cannot race. */
const lock = (tx: Tx, ctx: Ctx) =>
  tx.execute(sql`select pg_advisory_xact_lock(hashtext(${ctx.organizationId}))`);

async function exists(tx: Tx, table: PgTable & { id: PgColumn }, id: string) {
  const [row] = await tx.select({ id: table.id }).from(table).where(eq(table.id, id));
  return Boolean(row);
}

async function nextNumber(tx: Tx, table: typeof orders | typeof purchases | typeof returns) {
  const [row] = await tx
    .select({ n: sql<number>`coalesce(max(${table.number}), 0)::int + 1` })
    .from(table);
  return row!.n;
}

type Line = {
  account: (typeof ACCOUNTS)[number];
  amount: Decimal.Value;
  supplierId?: string;
};

/** Posts a journal entry. Debits are positive, credits negative, and they must cancel out. */
async function post(
  tx: Tx,
  ctx: Ctx,
  entry: {
    date: string;
    source: (typeof journalEntries.$inferInsert)["source"];
    sourceId: string;
    memo?: string;
  },
  lines: Line[],
) {
  const real = lines.filter((l) => !new Decimal(l.amount).isZero());
  if (!real.length) return;
  if (!sum(real.map((l) => new Decimal(l.amount))).isZero()) throw new Error("Unbalanced entry");
  const entryId = uuidv7();
  const organizationId = ctx.organizationId;
  await tx.insert(journalEntries).values({ id: entryId, organizationId, ...entry });
  await tx.insert(journalLines).values(
    real.map((l) => ({
      organizationId,
      entryId,
      account: l.account,
      supplierId: l.supplierId,
      amount: new Decimal(l.amount).toFixed(4),
    })),
  );
}

/** What is owed to a supplier: credits minus debits on the payable account. */
const owed = sql<string>`coalesce((
  select -sum(l.amount) from journal_lines l
  where l.supplier_id = suppliers.id and l.account = 'payable'
), 0)::numeric(19,2)`;

async function findSupplier(tx: Tx, id: string) {
  const [row] = await tx
    .select()
    .from(suppliers)
    .where(and(eq(suppliers.id, id), isNull(suppliers.deletedAt)));
  if (!row) throw new AppError("NOT_FOUND");
  return row;
}

/* Suppliers */

export async function saveSupplier(ctx: Ctx, input: SupplierInput, supplierId?: string) {
  allow(ctx);
  const { openingBalance, ...data } = supplierSchema.parse(input);
  if (openingBalance) allow(ctx, true);
  const values = { name: data.name, phone: data.phone ?? null, address: data.address ?? null };
  return withTenant(ctx, async (tx) => {
    let id = supplierId;
    if (id) {
      await findSupplier(tx, id);
      await tx.update(suppliers).set(values).where(eq(suppliers.id, id));
    } else {
      id = uuidv7();
      await tx.insert(suppliers).values({ id, organizationId: ctx.organizationId, ...values });
      await post(tx, ctx, { date: today(), source: "opening", sourceId: id }, [
        { account: "payable", supplierId: id, amount: -openingBalance },
        { account: "adjustment", amount: openingBalance },
      ]);
    }
    await audit(tx, ctx, supplierId ? "supplier.update" : "supplier.create", id, input);
    return id;
  });
}

export async function deleteSupplier(ctx: Ctx, id: string) {
  allow(ctx);
  await withTenant(ctx, async (tx) => {
    await lock(tx, ctx);
    const [row] = await tx
      .select({ owed })
      .from(suppliers)
      .where(and(eq(suppliers.id, id), isNull(suppliers.deletedAt)));
    if (!row) throw new AppError("NOT_FOUND");
    if (Number(row.owed) !== 0) throw new AppError("HAS_BALANCE");
    await tx.update(suppliers).set({ deletedAt: new Date() }).where(eq(suppliers.id, id));
    await audit(tx, ctx, "supplier.delete", id);
  });
}

export async function listSuppliers(ctx: Ctx) {
  allow(ctx);
  const money = ctx.permissions.has("finance.view");
  return withTenant(ctx, async (tx) => {
    const rows = await tx
      .select({
        id: suppliers.id,
        name: suppliers.name,
        phone: suppliers.phone,
        address: suppliers.address,
        owed,
      })
      .from(suppliers)
      .where(isNull(suppliers.deletedAt))
      .orderBy(asc(suppliers.name));
    return rows.map((r) => ({ ...r, owed: money ? r.owed : null }));
  });
}

/** A supplier's details, account statement and payments. */
export async function getSupplier(ctx: Ctx, id: string) {
  allow(ctx, true);
  return withTenant(ctx, async (tx) => {
    const [supplier] = await tx
      .select({
        id: suppliers.id,
        name: suppliers.name,
        phone: suppliers.phone,
        address: suppliers.address,
        owed,
      })
      .from(suppliers)
      .where(and(eq(suppliers.id, id), isNull(suppliers.deletedAt)));
    if (!supplier) return null;
    const lines = await tx
      .select({
        id: journalLines.id,
        date: journalEntries.date,
        source: journalEntries.source,
        sourceId: journalEntries.sourceId,
        memo: journalEntries.memo,
        amount: journalLines.amount,
      })
      .from(journalLines)
      .innerJoin(journalEntries, eq(journalEntries.id, journalLines.entryId))
      .where(and(eq(journalLines.supplierId, id), eq(journalLines.account, "payable")))
      .orderBy(asc(journalEntries.date), asc(journalEntries.createdAt), asc(journalLines.id));
    let balance = new Decimal(0);
    const statement = lines.map((l) => {
      balance = balance.minus(l.amount);
      return { ...l, amount: -Number(l.amount), balance: balance.toNumber() };
    });
    const paid = await tx
      .select()
      .from(payments)
      .where(eq(payments.supplierId, id))
      .orderBy(desc(payments.date), desc(payments.createdAt));
    return { supplier, statement, payments: paid };
  });
}

/* Payments */

async function pay(tx: Tx, ctx: Ctx, data: ReturnType<typeof paymentSchema.parse>) {
  const amount = data.amount.toFixed(4);
  await tx.insert(payments).values({
    ...data,
    amount,
    organizationId: ctx.organizationId,
    branchId: ctx.branchId,
    createdBy: ctx.userId,
  });
  await post(tx, ctx, { date: data.date, source: "payment", sourceId: data.id, memo: data.note }, [
    { account: "payable", supplierId: data.supplierId, amount },
    { account: data.method, amount: `-${amount}` },
  ]);
}

export async function paySupplier(ctx: Ctx, input: PaymentInput) {
  allow(ctx, true);
  const data = paymentSchema.parse(input);
  await withTenant(ctx, async (tx) => {
    await lock(tx, ctx);
    if (await exists(tx, payments, data.id)) return;
    await findSupplier(tx, data.supplierId);
    await pay(tx, ctx, data);
    await audit(tx, ctx, "payment.create", data.id, input);
  });
}

export async function voidPayment(ctx: Ctx, id: string) {
  allow(ctx, true);
  await withTenant(ctx, async (tx) => {
    await lock(tx, ctx);
    const [row] = await tx.select().from(payments).where(eq(payments.id, id));
    if (!row) throw new AppError("NOT_FOUND");
    if (row.voidedAt) return;
    await tx.update(payments).set({ voidedAt: new Date() }).where(eq(payments.id, id));
    await post(tx, ctx, { date: today(), source: "void", sourceId: id }, [
      { account: "payable", supplierId: row.supplierId, amount: `-${row.amount}` },
      { account: row.method, amount: row.amount },
    ]);
    await audit(tx, ctx, "payment.void", id);
  });
}

/* Purchase orders */

type Item = { variantId: string; quantity: number; unitCost: number };

/** Locks each product in a fixed order, so two documents cannot deadlock or meet a deletion. */
async function lockVariants(tx: Tx, items: { variantId: string }[]) {
  const ids = [...new Set(items.map((i) => i.variantId))];
  const found = await tx
    .select({ id: variants.id })
    .from(variants)
    .where(and(inArray(variants.id, ids), isNull(variants.deletedAt)))
    .orderBy(asc(variants.id))
    .for("share");
  if (found.length !== ids.length) throw new AppError("NOT_FOUND");
}

const header = (ctx: Ctx, data: { id: string; date: string; note?: string }, number: number) => ({
  id: data.id,
  organizationId: ctx.organizationId,
  branchId: ctx.branchId,
  number,
  date: data.date,
  note: data.note,
  createdBy: ctx.userId,
});

const itemRow = (ctx: Ctx, item: Item) => ({
  organizationId: ctx.organizationId,
  variantId: item.variantId,
  quantity: item.quantity.toFixed(4),
  unitCost: item.unitCost.toFixed(4),
});

export async function saveOrder(ctx: Ctx, input: OrderInput) {
  allow(ctx);
  const data = orderSchema.parse(input);
  await withTenant(ctx, async (tx) => {
    await lock(tx, ctx);
    if (await exists(tx, orders, data.id)) return;
    await findSupplier(tx, data.supplierId);
    await lockVariants(tx, data.items);
    const total = sum(data.items.map((i) => lineTotal(i.quantity, i.unitCost)));
    await tx.insert(orders).values({
      ...header(ctx, data, await nextNumber(tx, orders)),
      supplierId: data.supplierId,
      total: total.toFixed(4),
    });
    await tx
      .insert(orderItems)
      .values(data.items.map((i) => ({ ...itemRow(ctx, i), orderId: data.id })));
    await audit(tx, ctx, "purchase_order.create", data.id, input);
  });
}

export async function cancelOrder(ctx: Ctx, id: string) {
  allow(ctx);
  await withTenant(ctx, async (tx) => {
    await lock(tx, ctx);
    const changed = await tx
      .update(orders)
      .set({ status: "cancelled" })
      .where(and(eq(orders.id, id), inArray(orders.status, ["open", "partial"])))
      .returning();
    if (!changed.length) throw new AppError("NOT_ALLOWED");
    await audit(tx, ctx, "purchase_order.cancel", id);
  });
}

/** Marks received quantities on an order; refuses more than was ordered. */
async function receiveOrder(tx: Tx, orderId: string, supplierId: string, items: Item[]) {
  const [order] = await tx.select().from(orders).where(eq(orders.id, orderId));
  if (!order || order.supplierId !== supplierId) throw new AppError("NOT_FOUND");
  if (order.status === "cancelled") throw new AppError("NOT_ALLOWED");
  const lines = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  for (const item of items) {
    let left = new Decimal(item.quantity);
    for (const line of lines.filter((l) => l.variantId === item.variantId)) {
      const take = Decimal.min(left, new Decimal(line.quantity).minus(line.receivedQuantity));
      if (take.lte(0)) continue;
      line.receivedQuantity = new Decimal(line.receivedQuantity).plus(take).toFixed(4);
      await tx
        .update(orderItems)
        .set({ receivedQuantity: line.receivedQuantity })
        .where(eq(orderItems.id, line.id));
      left = left.minus(take);
    }
    if (left.gt(0)) throw new AppError("OVER_QUANTITY");
  }
  const done = lines.every((l) => new Decimal(l.receivedQuantity).gte(l.quantity));
  await tx
    .update(orders)
    .set({ status: done ? "received" : "partial" })
    .where(eq(orders.id, orderId));
}

/* Purchases: receiving goods raises stock and what is owed, in one transaction. */

export async function receivePurchase(ctx: Ctx, input: PurchaseInput) {
  allow(ctx);
  const data = purchaseSchema.parse(input);
  if (data.paid) allow(ctx, true);
  await withTenant(ctx, async (tx) => {
    await lock(tx, ctx);
    if (await exists(tx, purchases, data.id)) return;
    await findSupplier(tx, data.supplierId);
    await lockVariants(tx, data.items);
    if (data.orderId) await receiveOrder(tx, data.orderId, data.supplierId, data.items);

    const number = await nextNumber(tx, purchases);
    const total = sum(data.items.map((i) => lineTotal(i.quantity, i.unitCost)));
    await tx.insert(purchases).values({
      ...header(ctx, data, number),
      supplierId: data.supplierId,
      total: total.toFixed(4),
      orderId: data.orderId,
      billNumber: data.billNumber,
    });
    await tx
      .insert(purchaseItems)
      .values(data.items.map((i) => ({ ...itemRow(ctx, i), purchaseId: data.id })));

    for (const item of [...data.items].sort((a, b) => a.variantId.localeCompare(b.variantId))) {
      const unitCost = item.unitCost.toFixed(4);
      await record(tx, ctx, {
        variantId: item.variantId,
        type: "in",
        quantity: item.quantity.toFixed(4),
        unitCost,
        note: `PUR-${number}`,
      });
      await tx
        .update(variants)
        .set({ purchasePrice: unitCost })
        .where(eq(variants.id, item.variantId));
    }

    await post(tx, ctx, { date: data.date, source: "purchase", sourceId: data.id }, [
      { account: "inventory", amount: total },
      { account: "payable", supplierId: data.supplierId, amount: total.negated() },
    ]);
    if (data.paid) {
      await pay(tx, ctx, {
        id: uuidv7(),
        supplierId: data.supplierId,
        amount: data.paid,
        method: data.method,
        date: data.date,
        note: `PUR-${number}`,
      });
    }
    await audit(tx, ctx, "purchase.create", data.id, input);
  });
}

const returnedSoFar = sql<string>`coalesce((
  select sum(r.quantity) from purchase_return_items r
  where r.purchase_item_id = purchase_items.id
), 0)`;

/** Sends goods back: stock goes down and so does what is owed. */
export async function returnPurchase(ctx: Ctx, input: ReturnInput) {
  allow(ctx);
  const data = returnSchema.parse(input);
  await withTenant(ctx, async (tx) => {
    await lock(tx, ctx);
    if (await exists(tx, returns, data.id)) return;
    const [purchase] = await tx.select().from(purchases).where(eq(purchases.id, data.purchaseId));
    if (!purchase) throw new AppError("NOT_FOUND");
    const bought = await tx
      .select({
        id: purchaseItems.id,
        variantId: purchaseItems.variantId,
        quantity: purchaseItems.quantity,
        unitCost: purchaseItems.unitCost,
        returned: returnedSoFar,
      })
      .from(purchaseItems)
      .where(eq(purchaseItems.purchaseId, purchase.id));

    const lines = data.items.map((item) => {
      const line = bought.find((b) => b.id === item.purchaseItemId);
      if (!line) throw new AppError("NOT_FOUND");
      const returned = new Decimal(line.returned).plus(item.quantity);
      if (returned.gt(line.quantity)) throw new AppError("OVER_QUANTITY");
      line.returned = returned.toFixed(4);
      return { ...item, line };
    });
    await lockVariants(
      tx,
      lines.map((l) => l.line),
    );

    const number = await nextNumber(tx, returns);
    const total = sum(lines.map((l) => lineTotal(l.quantity, l.line.unitCost)));
    await tx.insert(returns).values({
      ...header(ctx, data, number),
      supplierId: purchase.supplierId,
      total: total.toFixed(4),
      purchaseId: purchase.id,
    });
    await tx.insert(returnItems).values(
      lines.map((l) => ({
        organizationId: ctx.organizationId,
        returnId: data.id,
        purchaseItemId: l.purchaseItemId,
        quantity: l.quantity.toFixed(4),
      })),
    );

    // Stock leaves at its average cost; any difference from the bill price is an adjustment.
    let stockValue = new Decimal(0);
    for (const l of [...lines].sort((a, b) => a.line.variantId.localeCompare(b.line.variantId))) {
      const cost = await record(tx, ctx, {
        variantId: l.line.variantId,
        type: "out",
        quantity: l.quantity.toFixed(4),
        note: `RET-${number}`,
      });
      stockValue = stockValue.plus(lineTotal(l.quantity, cost!));
    }
    await post(tx, ctx, { date: data.date, source: "return", sourceId: data.id }, [
      { account: "payable", supplierId: purchase.supplierId, amount: total },
      { account: "inventory", amount: stockValue.negated() },
      { account: "adjustment", amount: stockValue.minus(total) },
    ]);
    await audit(tx, ctx, "purchase.return", data.id, input);
  });
}

/* Reading documents */

const supplierName = sql<string>`(select s.name from suppliers s where s.id = supplier_id)`;

export async function listPurchases(ctx: Ctx) {
  allow(ctx);
  return withTenant(ctx, async (tx) => ({
    purchases: await tx
      .select({
        id: purchases.id,
        number: purchases.number,
        date: purchases.date,
        billNumber: purchases.billNumber,
        total: purchases.total,
        supplier: suppliers.name,
      })
      .from(purchases)
      .innerJoin(suppliers, eq(suppliers.id, purchases.supplierId))
      .orderBy(desc(purchases.number))
      .limit(500),
    orders: await tx
      .select({
        id: orders.id,
        number: orders.number,
        date: orders.date,
        status: orders.status,
        total: orders.total,
        supplier: suppliers.name,
      })
      .from(orders)
      .innerJoin(suppliers, eq(suppliers.id, orders.supplierId))
      .orderBy(desc(orders.number))
      .limit(500),
  }));
}

const productName = sql<string>`trim(${products.name} || ' ' || ${variants.name})`;

export async function getPurchase(ctx: Ctx, id: string) {
  allow(ctx);
  return withTenant(ctx, async (tx) => {
    const [purchase] = await tx
      .select({
        id: purchases.id,
        number: purchases.number,
        date: purchases.date,
        billNumber: purchases.billNumber,
        note: purchases.note,
        total: purchases.total,
        supplierId: purchases.supplierId,
        supplier: supplierName,
      })
      .from(purchases)
      .where(eq(purchases.id, id));
    if (!purchase) return null;
    const items = await tx
      .select({
        id: purchaseItems.id,
        name: productName,
        quantity: purchaseItems.quantity,
        unitCost: purchaseItems.unitCost,
        returned: returnedSoFar,
      })
      .from(purchaseItems)
      .innerJoin(variants, eq(variants.id, purchaseItems.variantId))
      .innerJoin(products, eq(products.id, variants.productId))
      .where(eq(purchaseItems.purchaseId, id))
      .orderBy(asc(purchaseItems.id));
    const sentBack = await tx
      .select({ id: returns.id, number: returns.number, date: returns.date, total: returns.total })
      .from(returns)
      .where(eq(returns.purchaseId, id))
      .orderBy(asc(returns.number));
    return { ...purchase, items, returns: sentBack };
  });
}

export async function getOrder(ctx: Ctx, id: string) {
  allow(ctx);
  return withTenant(ctx, async (tx) => {
    const [order] = await tx
      .select({
        id: orders.id,
        number: orders.number,
        date: orders.date,
        note: orders.note,
        status: orders.status,
        total: orders.total,
        supplierId: orders.supplierId,
        supplier: supplierName,
      })
      .from(orders)
      .where(eq(orders.id, id));
    if (!order) return null;
    const items = await tx
      .select({
        id: orderItems.id,
        variantId: orderItems.variantId,
        name: productName,
        quantity: orderItems.quantity,
        unitCost: orderItems.unitCost,
        received: orderItems.receivedQuantity,
      })
      .from(orderItems)
      .innerJoin(variants, eq(variants.id, orderItems.variantId))
      .innerJoin(products, eq(products.id, variants.productId))
      .where(eq(orderItems.orderId, id))
      .orderBy(asc(orderItems.id));
    return { ...order, items };
  });
}

/** Today's date in Pakistan, as YYYY-MM-DD. */
function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
}
