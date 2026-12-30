import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import Decimal from "decimal.js";
import { v7 as uuidv7 } from "uuid";
import { withTenant, type Tx } from "@/db/client";
import {
  customers,
  journalEntries,
  journalLines,
  payments,
  products,
  productVariants as variants,
  saleItems,
  saleReturnItems as returnItems,
  saleReturns as returns,
  sales,
} from "@/db/schema";
import { exists, lineTotal, lock, nextNumber, post, sum, today } from "@/lib/documents";
import { AppError } from "@/lib/errors";
import { assertPermission } from "@/lib/permissions";
import { audit, record, type Ctx } from "@/modules/inventory/service";
import { saleTotals } from "./domain";
import {
  customerSchema,
  receiptSchema,
  saleReturnSchema,
  saleSchema,
  type CustomerInput,
  type ReceiptInput,
  type SaleInput,
  type SaleReturnInput,
} from "./schema";

/* Anyone who can sell may sell and collect money. Changing prices, discounts, returns, voids and
   profit are for people trusted with finances, so a cashier cannot quietly alter a bill. */
const trusted = (ctx: Ctx) => ctx.permissions.has("finance.view");

function allow(ctx: Ctx, money = false) {
  assertPermission(ctx.permissions, "sales.create");
  if (money) assertPermission(ctx.permissions, "finance.view");
}

/** What a customer owes: debits minus credits on the receivable account. */
const due = sql<string>`coalesce((
  select sum(l.amount) from journal_lines l
  where l.customer_id = customers.id and l.account = 'receivable'
), 0)::numeric(19,2)`;

async function findCustomer(tx: Tx, id: string) {
  const [row] = await tx
    .select({
      id: customers.id,
      name: customers.name,
      phone: customers.phone,
      address: customers.address,
      creditLimit: customers.creditLimit,
      due,
    })
    .from(customers)
    .where(and(eq(customers.id, id), isNull(customers.deletedAt)));
  if (!row) throw new AppError("NOT_FOUND");
  return row;
}

/* Customers */

export async function saveCustomer(ctx: Ctx, input: CustomerInput, customerId?: string) {
  allow(ctx);
  const { openingBalance, creditLimit, ...data } = customerSchema.parse(input);
  if (openingBalance) allow(ctx, true);
  const values = {
    name: data.name,
    phone: data.phone ?? null,
    address: data.address ?? null,
    // Only trusted users decide how much credit a customer gets.
    ...(trusted(ctx) ? { creditLimit: creditLimit?.toFixed(4) ?? null } : {}),
  };
  return withTenant(ctx, async (tx) => {
    let id = customerId;
    if (id) {
      await findCustomer(tx, id);
      await tx.update(customers).set(values).where(eq(customers.id, id));
    } else {
      id = uuidv7();
      await tx.insert(customers).values({ id, organizationId: ctx.organizationId, ...values });
      await post(tx, ctx, { date: today(), source: "opening", sourceId: id }, [
        { account: "receivable", customerId: id, amount: openingBalance },
        { account: "adjustment", amount: -openingBalance },
      ]);
    }
    await audit(tx, ctx, customerId ? "customer.update" : "customer.create", id, input);
    return id;
  });
}

export async function deleteCustomer(ctx: Ctx, id: string) {
  allow(ctx, true);
  await withTenant(ctx, async (tx) => {
    await lock(tx, ctx);
    if (Number((await findCustomer(tx, id)).due) !== 0) throw new AppError("HAS_BALANCE");
    await tx.update(customers).set({ deletedAt: new Date() }).where(eq(customers.id, id));
    await audit(tx, ctx, "customer.delete", id);
  });
}

export async function listCustomers(ctx: Ctx) {
  allow(ctx);
  return withTenant(ctx, (tx) =>
    tx
      .select({
        id: customers.id,
        name: customers.name,
        phone: customers.phone,
        address: customers.address,
        creditLimit: customers.creditLimit,
        due,
      })
      .from(customers)
      .where(isNull(customers.deletedAt))
      .orderBy(asc(customers.name)),
  );
}

export type CustomerRow = Awaited<ReturnType<typeof listCustomers>>[number];

/** A customer's details, khata (statement) and payments. */
export async function getCustomer(ctx: Ctx, id: string) {
  allow(ctx);
  return withTenant(ctx, async (tx) => {
    const customer = await findCustomer(tx, id).catch(() => null);
    if (!customer) return null;
    const lines = await tx
      .select({
        id: journalLines.id,
        date: journalEntries.date,
        source: journalEntries.source,
        memo: journalEntries.memo,
        amount: journalLines.amount,
      })
      .from(journalLines)
      .innerJoin(journalEntries, eq(journalEntries.id, journalLines.entryId))
      .where(and(eq(journalLines.customerId, id), eq(journalLines.account, "receivable")))
      .orderBy(asc(journalEntries.date), asc(journalEntries.createdAt), asc(journalLines.id));
    let balance = new Decimal(0);
    const statement = lines.map((l) => {
      balance = balance.plus(l.amount);
      return { ...l, amount: Number(l.amount), balance: balance.toNumber() };
    });
    const received = await tx
      .select()
      .from(payments)
      .where(eq(payments.customerId, id))
      .orderBy(desc(payments.date), desc(payments.createdAt));
    return { customer, statement, payments: received };
  });
}

/* Money received against udhaar */

export async function receiveMoney(ctx: Ctx, input: ReceiptInput) {
  allow(ctx);
  const data = receiptSchema.parse(input);
  await withTenant(ctx, async (tx) => {
    await lock(tx, ctx);
    if (await exists(tx, payments, data.id)) return;
    await findCustomer(tx, data.customerId);
    const amount = data.amount.toFixed(4);
    const date = today();
    await tx.insert(payments).values({
      ...data,
      amount,
      date,
      organizationId: ctx.organizationId,
      branchId: ctx.branchId,
      createdBy: ctx.userId,
    });
    await post(tx, ctx, { date, source: "payment", sourceId: data.id, memo: data.note }, [
      { account: data.method, amount },
      { account: "receivable", customerId: data.customerId, amount: `-${amount}` },
    ]);
    await audit(tx, ctx, "receipt.create", data.id, input);
  });
}

export async function voidReceipt(ctx: Ctx, id: string) {
  allow(ctx, true);
  await withTenant(ctx, async (tx) => {
    await lock(tx, ctx);
    const [row] = await tx.select().from(payments).where(eq(payments.id, id));
    if (!row?.customerId) throw new AppError("NOT_FOUND");
    if (row.voidedAt) return;
    await findCustomer(tx, row.customerId);
    await tx.update(payments).set({ voidedAt: new Date() }).where(eq(payments.id, id));
    await post(tx, ctx, { date: today(), source: "void", sourceId: id }, [
      { account: row.method, amount: `-${row.amount}` },
      { account: "receivable", customerId: row.customerId, amount: row.amount },
    ]);
    await audit(tx, ctx, "receipt.void", id);
  });
}

/* Selling: stock, money and udhaar change in one transaction. */

export async function createSale(ctx: Ctx, input: SaleInput) {
  allow(ctx);
  const data = saleSchema.parse(input);
  if (!trusted(ctx) && (data.discount || data.taxRate)) throw new AppError("PRICE_LOCKED");
  await withTenant(ctx, async (tx) => {
    await lock(tx, ctx);
    if (await exists(tx, sales, data.id)) return;

    const ids = [...new Set(data.items.map((i) => i.variantId))];
    const found = await tx
      .select({ id: variants.id, salePrice: variants.salePrice })
      .from(variants)
      .where(and(inArray(variants.id, ids), isNull(variants.deletedAt)))
      .orderBy(asc(variants.id))
      .for("share");
    if (found.length !== ids.length) throw new AppError("NOT_FOUND");
    const listPrice = new Map(found.map((v) => [v.id, v.salePrice]));
    if (
      !trusted(ctx) &&
      data.items.some((i) => !new Decimal(listPrice.get(i.variantId)!).eq(i.unitPrice))
    )
      throw new AppError("PRICE_LOCKED");

    const { subtotal, discount, tax, total } = saleTotals(data.items, data.discount, data.taxRate);
    // Cash handed over beyond the bill is change, not payment.
    const paid = Decimal.min(data.paid, total);
    const credit = total.minus(paid);
    if (credit.gt(0)) {
      if (!data.customerId) throw new AppError("CUSTOMER_REQUIRED");
      const customer = await findCustomer(tx, data.customerId);
      if (customer.creditLimit && credit.plus(customer.due).gt(customer.creditLimit))
        throw new AppError("CREDIT_LIMIT");
    } else if (data.customerId) await findCustomer(tx, data.customerId);

    const number = await nextNumber(tx, sales);
    const date = today();
    await tx.insert(sales).values({
      id: data.id,
      organizationId: ctx.organizationId,
      branchId: ctx.branchId,
      customerId: data.customerId,
      number,
      date,
      note: data.note,
      subtotal: subtotal.toFixed(4),
      discount: discount.toFixed(4),
      tax: tax.toFixed(4),
      total: total.toFixed(4),
      paid: paid.toFixed(4),
      method: data.method,
      createdBy: ctx.userId,
    });

    // Variants in a fixed order, so two sales cannot deadlock.
    const rows = [];
    for (const item of [...data.items].sort((a, b) => a.variantId.localeCompare(b.variantId))) {
      const unitCost = await record(tx, ctx, {
        variantId: item.variantId,
        type: "out",
        quantity: item.quantity.toFixed(4),
        note: `SALE-${number}`,
      });
      rows.push({
        organizationId: ctx.organizationId,
        saleId: data.id,
        variantId: item.variantId,
        quantity: item.quantity.toFixed(4),
        unitPrice: item.unitPrice.toFixed(4),
        unitCost: unitCost!,
      });
    }
    await tx.insert(saleItems).values(rows);

    const cost = sum(rows.map((r) => lineTotal(r.quantity, r.unitCost)));
    await post(tx, ctx, { date, source: "sale", sourceId: data.id, memo: `SALE-${number}` }, [
      { account: data.method, amount: paid },
      { account: "receivable", customerId: data.customerId, amount: credit },
      { account: "sales", amount: tax.minus(total) },
      { account: "tax", amount: tax.negated() },
      { account: "cogs", amount: cost },
      { account: "inventory", amount: cost.negated() },
    ]);
    await audit(tx, ctx, "sale.create", data.id, input);
  });
}

const returnedSoFar = sql<string>`coalesce((
  select sum(r.quantity) from sale_return_items r where r.sale_item_id = sale_items.id
), 0)`;

/** Takes goods back. Udhaar is reduced first; anything beyond it is refunded. */
export async function returnSale(ctx: Ctx, input: SaleReturnInput) {
  allow(ctx, true);
  const data = saleReturnSchema.parse(input);
  await withTenant(ctx, async (tx) => {
    await lock(tx, ctx);
    if (await exists(tx, returns, data.id)) return;
    const [sale] = await tx.select().from(sales).where(eq(sales.id, data.saleId));
    if (!sale) throw new AppError("NOT_FOUND");
    const sold = await tx
      .select({
        id: saleItems.id,
        variantId: saleItems.variantId,
        quantity: saleItems.quantity,
        unitPrice: saleItems.unitPrice,
        unitCost: saleItems.unitCost,
        returned: returnedSoFar,
      })
      .from(saleItems)
      .where(eq(saleItems.saleId, sale.id));

    const lines = data.items.map((item) => {
      const line = sold.find((s) => s.id === item.saleItemId);
      if (!line) throw new AppError("NOT_FOUND");
      const returned = new Decimal(line.returned).plus(item.quantity);
      if (returned.gt(line.quantity)) throw new AppError("OVER_QUANTITY");
      line.returned = returned.toFixed(4);
      return { ...item, line };
    });

    /* The share of the bill (after discount and tax) for everything returned so far, less what
       earlier returns already gave back. Returning every item gives back exactly the bill. */
    const [before] = await tx
      .select({
        total: sql<string>`coalesce(sum(${returns.total}), 0)`,
        tax: sql<string>`coalesce(sum(${returns.tax}), 0)`,
      })
      .from(returns)
      .where(eq(returns.saleId, sale.id));
    const gross = sum(sold.map((s) => lineTotal(s.returned, s.unitPrice)));
    const share = (whole: string) =>
      new Decimal(sale.subtotal).isZero()
        ? new Decimal(0)
        : gross.times(whole).dividedBy(sale.subtotal).toDecimalPlaces(2);
    const total = share(sale.total).minus(before!.total);
    const tax = share(sale.tax).minus(before!.tax);

    // Read straight from the journal: the customer may have been removed after settling up.
    const [khata] = await tx
      .select({ due: sql<string>`coalesce(sum(${journalLines.amount}), 0)` })
      .from(journalLines)
      .where(
        and(
          eq(journalLines.customerId, sale.customerId ?? sale.id),
          eq(journalLines.account, "receivable"),
        ),
      );
    const owes = new Decimal(khata!.due);
    const lessDue = Decimal.max(0, Decimal.min(total, owes));
    const refund = total.minus(lessDue);

    const number = await nextNumber(tx, returns);
    const date = today();
    await tx.insert(returns).values({
      id: data.id,
      organizationId: ctx.organizationId,
      branchId: ctx.branchId,
      customerId: sale.customerId,
      saleId: sale.id,
      number,
      date,
      tax: tax.toFixed(4),
      total: total.toFixed(4),
      refund: refund.toFixed(4),
      method: data.method,
      createdBy: ctx.userId,
    });
    await tx.insert(returnItems).values(
      lines.map((l) => ({
        organizationId: ctx.organizationId,
        returnId: data.id,
        saleItemId: l.saleItemId,
        quantity: l.quantity.toFixed(4),
      })),
    );

    // Goods come back at the cost they left with.
    let cost = new Decimal(0);
    for (const l of [...lines].sort((a, b) => a.line.variantId.localeCompare(b.line.variantId))) {
      await record(tx, ctx, {
        variantId: l.line.variantId,
        type: "in",
        quantity: l.quantity.toFixed(4),
        unitCost: l.line.unitCost,
        note: `SRET-${number}`,
      });
      cost = cost.plus(lineTotal(l.quantity, l.line.unitCost));
    }
    await post(tx, ctx, { date, source: "sale_return", sourceId: data.id }, [
      { account: "sales", amount: total.minus(tax) },
      { account: "tax", amount: tax },
      { account: "receivable", customerId: sale.customerId, amount: lessDue.negated() },
      { account: data.method, amount: refund.negated() },
      { account: "inventory", amount: cost },
      { account: "cogs", amount: cost.negated() },
    ]);
    await audit(tx, ctx, "sale.return", data.id, input);
  });
}

/* Reading */

const customerName = sql<
  string | null
>`(select c.name from customers c where c.id = sales.customer_id)`;

export async function listSales(ctx: Ctx) {
  allow(ctx);
  return withTenant(ctx, (tx) =>
    tx
      .select({
        id: sales.id,
        number: sales.number,
        date: sales.date,
        total: sales.total,
        paid: sales.paid,
        customer: customerName,
      })
      .from(sales)
      .orderBy(desc(sales.number))
      .limit(500),
  );
}

export async function getSale(ctx: Ctx, id: string) {
  allow(ctx);
  return withTenant(ctx, async (tx) => {
    const [sale] = await tx
      .select({
        id: sales.id,
        number: sales.number,
        date: sales.date,
        createdAt: sales.createdAt,
        subtotal: sales.subtotal,
        discount: sales.discount,
        tax: sales.tax,
        total: sales.total,
        paid: sales.paid,
        note: sales.note,
        customer: customerName,
        customerPhone: sql<
          string | null
        >`(select c.phone from customers c where c.id = sales.customer_id)`,
      })
      .from(sales)
      .where(eq(sales.id, id));
    if (!sale) return null;
    const items = await tx
      .select({
        id: saleItems.id,
        name: sql<string>`trim(${products.name} || ' ' || ${variants.name})`,
        quantity: saleItems.quantity,
        unitPrice: saleItems.unitPrice,
        returned: returnedSoFar,
      })
      .from(saleItems)
      .innerJoin(variants, eq(variants.id, saleItems.variantId))
      .innerJoin(products, eq(products.id, variants.productId))
      .where(eq(saleItems.saleId, id))
      .orderBy(asc(saleItems.id));
    const sentBack = await tx
      .select({
        id: returns.id,
        number: returns.number,
        date: returns.date,
        total: returns.total,
        refund: returns.refund,
      })
      .from(returns)
      .where(eq(returns.saleId, id))
      .orderBy(asc(returns.number));
    return { ...sale, items, returns: sentBack };
  });
}

/** Today's selling at a glance. Profit is sales (before tax) less what the goods cost. */
export async function todaySummary(ctx: Ctx) {
  allow(ctx, true);
  const date = today();
  return withTenant(ctx, async (tx) => {
    const [row] = await tx
      .select({
        sales: sql<string>`coalesce(-sum(l.amount) filter (where l.account = 'sales'), 0)::numeric(19,2)`,
        profit: sql<string>`coalesce(-sum(l.amount) filter (where l.account in ('sales','cogs')), 0)::numeric(19,2)`,
        credit: sql<string>`coalesce(sum(l.amount) filter (where l.account = 'receivable' and e.source = 'sale'), 0)::numeric(19,2)`,
      })
      .from(sql`journal_lines l join journal_entries e on e.id = l.entry_id`)
      .where(sql`e.doc_date = ${date}`);
    const [udhaar] = await tx
      .select({ total: sql<string>`coalesce(sum(amount), 0)::numeric(19,2)` })
      .from(journalLines)
      .where(eq(journalLines.account, "receivable"));
    const week = await tx.execute(sql`
      select e.doc_date::text as date,
        coalesce(sum(l.amount) filter (where l.amount > 0), 0)::float as "in",
        coalesce(-sum(l.amount) filter (where l.amount < 0), 0)::float as "out"
      from journal_lines l join journal_entries e on e.id = l.entry_id
      where l.account in ('cash','bank') and e.doc_date > ${date}::date - 7
      group by e.doc_date order by e.doc_date`);
    return {
      ...row!,
      totalDue: udhaar!.total,
      week: week.rows as { date: string; in: number; out: number }[],
    };
  });
}
