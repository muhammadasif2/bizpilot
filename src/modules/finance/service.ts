import { desc, eq, sql } from "drizzle-orm";
import { withTenant } from "@/db/client";
import { expenses } from "@/db/schema";
import { exists, lock, post, today } from "@/lib/documents";
import { AppError } from "@/lib/errors";
import { assertPermission } from "@/lib/permissions";
import { audit, type Ctx } from "@/modules/inventory/service";
import { expenseSchema, type ExpenseInput } from "./schema";

function allow(ctx: Ctx) {
  assertPermission(ctx.permissions, "expenses.manage");
  assertPermission(ctx.permissions, "finance.view");
}

export async function addExpense(ctx: Ctx, input: ExpenseInput) {
  allow(ctx);
  const data = expenseSchema.parse(input);
  await withTenant(ctx, async (tx) => {
    await lock(tx, ctx);
    if (await exists(tx, expenses, data.id)) return;
    const amount = data.amount.toFixed(4);
    await tx.insert(expenses).values({
      ...data,
      amount,
      organizationId: ctx.organizationId,
      branchId: ctx.branchId,
      createdBy: ctx.userId,
    });
    await post(tx, ctx, { date: data.date, source: "expense", sourceId: data.id }, [
      { account: "expense", amount },
      { account: data.method, amount: `-${amount}` },
    ]);
    await audit(tx, ctx, "expense.create", data.id, input);
  });
}

export async function voidExpense(ctx: Ctx, id: string) {
  allow(ctx);
  await withTenant(ctx, async (tx) => {
    await lock(tx, ctx);
    const [row] = await tx.select().from(expenses).where(eq(expenses.id, id));
    if (!row) throw new AppError("NOT_FOUND");
    if (row.voidedAt) return;
    await tx.update(expenses).set({ voidedAt: new Date() }).where(eq(expenses.id, id));
    // Reversed on the expense's own date, so that period's report is corrected.
    await post(tx, ctx, { date: row.date, source: "void", sourceId: id }, [
      { account: "expense", amount: `-${row.amount}` },
      { account: row.method, amount: row.amount },
    ]);
    await audit(tx, ctx, "expense.void", id);
  });
}

export async function listExpenses(ctx: Ctx) {
  allow(ctx);
  return withTenant(ctx, (tx) =>
    tx.select().from(expenses).orderBy(desc(expenses.date), desc(expenses.createdAt)).limit(500),
  );
}

/** Profit, cash movement and what sells, for a period. Money figures come from the journal. */
export async function report(ctx: Ctx, from: string, to: string) {
  assertPermission(ctx.permissions, "reports.view");
  assertPermission(ctx.permissions, "finance.view");
  return withTenant(ctx, async (tx) => {
    const rows = async <T>(query: ReturnType<typeof sql>) => (await tx.execute(query)).rows as T[];
    const period = sql`e.doc_date between ${from} and ${to}`;
    const journal = sql`journal_lines l join journal_entries e on e.id = l.entry_id`;

    const [totals] = await rows<Record<"sales" | "cogs" | "cashin" | "cashout", string>>(sql`
      select
        coalesce(-sum(l.amount) filter (where l.account = 'sales'), 0) as sales,
        coalesce(sum(l.amount) filter (where l.account = 'cogs'), 0) as cogs,
        coalesce(sum(l.amount) filter (where l.account in ('cash','bank') and l.amount > 0), 0) as cashin,
        coalesce(-sum(l.amount) filter (where l.account in ('cash','bank') and l.amount < 0), 0) as cashout
      from ${journal} where ${period}`);

    const byCategory = await rows<{ category: string; total: string }>(sql`
      select x.category, sum(l.amount) as total
      from ${journal} join expenses x on x.id = e.source_id
      where l.account = 'expense' and ${period}
      group by x.category having sum(l.amount) <> 0 order by 2 desc`);

    const name = sql`trim(p.name || ' ' || v.name)`;
    const best = await rows<{ name: string; quantity: string }>(sql`
      select ${name} as name, sum(i.quantity - coalesce((
          select sum(r.quantity) from sale_return_items r where r.sale_item_id = i.id), 0)) as quantity
      from sale_items i
      join sales s on s.id = i.sale_id
      join product_variants v on v.id = i.variant_id
      join products p on p.id = v.product_id
      where s.doc_date between ${from} and ${to}
      group by v.id, p.name, v.name order by 2 desc limit 10`);

    // Money sitting on the shelf: in stock, but nothing sold for 30 days.
    const slow = await rows<{ name: string; quantity: string; value: string }>(sql`
      select ${name} as name, b.quantity, b.quantity * b.average_cost as value
      from inventory_balances b
      join product_variants v on v.id = b.variant_id and v.deleted_at is null
      join products p on p.id = v.product_id and p.deleted_at is null
      where b.quantity > 0 and v.created_at < now() - interval '30 days' and not exists (
        select 1 from sale_items i join sales s on s.id = i.sale_id
        where i.variant_id = v.id and s.doc_date > ${today()}::date - 30)
      order by 3 desc limit 10`);

    const sales = Number(totals!.sales);
    const cogs = Number(totals!.cogs);
    const expenseTotal = byCategory.reduce((a, r) => a + Number(r.total), 0);
    return {
      sales,
      cogs,
      grossProfit: sales - cogs,
      expenses: expenseTotal,
      netProfit: sales - cogs - expenseTotal,
      cashIn: Number(totals!.cashin),
      cashOut: Number(totals!.cashout),
      byCategory,
      best,
      slow,
    };
  });
}
