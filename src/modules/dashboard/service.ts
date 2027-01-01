import { sql } from "drizzle-orm";
import { withTenant } from "@/db/client";
import { today } from "@/lib/documents";
import { assertPermission } from "@/lib/permissions";
import type { Ctx } from "@/modules/inventory/service";

export type Activity = {
  id: string;
  date: string;
  type: "sale" | "credit" | "received" | "paid" | "purchase" | "expense";
  party: string | null; // no name means a walk-in customer
  detail: string;
  amount: number;
};

/** The owner's front page: who owes what, the last 30 days and the latest entries. */
export async function overview(ctx: Ctx) {
  assertPermission(ctx.permissions, "finance.view");
  const date = today();
  return withTenant(ctx, async (tx) => {
    const rows = async <T>(query: ReturnType<typeof sql>) => (await tx.execute(query)).rows as T[];

    // One party owing us money, or owed by us, counts once whatever the number of bills.
    const dues = async (account: "receivable" | "payable") => {
      const party = account === "receivable" ? sql`customer_id` : sql`supplier_id`;
      const sign = account === "receivable" ? sql`1` : sql`-1`;
      const [row] = await rows<{ total: number; count: number }>(sql`
        select coalesce(sum(due), 0)::float as total, count(*)::int as count
        from (select ${sign} * sum(amount) as due from journal_lines
              where account = ${account} group by ${party}) x
        where due > 0`);
      return row!;
    };

    const days = await rows<{ date: string; sales: number; profit: number }>(sql`
      select d::date::text as date,
        coalesce(-sum(l.amount) filter (where l.account = 'sales'), 0)::float as sales,
        coalesce(-sum(l.amount) filter (where l.account in ('sales','cogs')), 0)::float as profit
      from generate_series(${date}::date - 29, ${date}::date, interval '1 day') d
      left join journal_entries e on e.doc_date = d::date
      left join journal_lines l on l.entry_id = e.id
      group by d order by d`);

    const recent = await rows<Activity>(sql`
      select id, date::text as date, type, party, detail, amount::float as amount from (
        select s.id, s.doc_date as date, s.created_at,
          case when s.paid < s.total then 'credit' else 'sale' end as type,
          c.name as party, 'SALE-' || s.number as detail, s.total as amount
        from sales s left join customers c on c.id = s.customer_id
        union all
        select p.id, p.doc_date, p.created_at,
          case when p.customer_id is null then 'paid' else 'received' end,
          coalesce(c.name, x.name), coalesce(p.note, ''),
          case when p.customer_id is null then -p.amount else p.amount end
        from payments p
        left join customers c on c.id = p.customer_id
        left join suppliers x on x.id = p.supplier_id
        where p.voided_at is null
        union all
        select b.id, b.doc_date, b.created_at, 'purchase', x.name, 'PUR-' || b.number, -b.total
        from purchases b join suppliers x on x.id = b.supplier_id
        union all
        select e.id, e.doc_date, e.created_at, 'expense', e.category, coalesce(e.note, ''), -e.amount
        from expenses e where e.voided_at is null
      ) a order by created_at desc limit 6`);

    return {
      receivable: await dues("receivable"),
      payable: await dues("payable"),
      days,
      recent,
    };
  });
}
