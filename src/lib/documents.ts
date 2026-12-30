import { eq, sql } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";
import Decimal from "decimal.js";
import { v7 as uuidv7 } from "uuid";
import type { Tx } from "@/db/client";
import { journalEntries, journalLines, ACCOUNTS } from "@/db/schema";

/* Shared by everything that writes numbered documents and journal entries. */

type Scope = { organizationId: string };

export const sum = (values: Decimal[]) => values.reduce((a, b) => a.plus(b), new Decimal(0));

export const lineTotal = (quantity: Decimal.Value, price: Decimal.Value) =>
  new Decimal(quantity).times(price).toDecimalPlaces(2);

/** One writer per business at a time, so document numbers and balances cannot race. */
export const lock = (tx: Tx, ctx: Scope) =>
  tx.execute(sql`select pg_advisory_xact_lock(hashtext(${ctx.organizationId}))`);

export async function exists(tx: Tx, table: PgTable & { id: PgColumn }, id: string) {
  const [row] = await tx.select({ id: table.id }).from(table).where(eq(table.id, id));
  return Boolean(row);
}

export async function nextNumber(tx: Tx, table: PgTable & { number: PgColumn }) {
  const [row] = await tx
    .select({ n: sql<number>`coalesce(max(${table.number}), 0)::int + 1` })
    .from(table);
  return row!.n;
}

type Line = {
  account: (typeof ACCOUNTS)[number];
  amount: Decimal.Value;
  supplierId?: string;
  customerId?: string | null;
};

/** Posts a journal entry. Debits are positive, credits negative, and they must cancel out. */
export async function post(
  tx: Tx,
  ctx: Scope,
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
    real.map(({ amount, ...l }) => ({
      organizationId,
      entryId,
      ...l,
      amount: new Decimal(amount).toFixed(4),
    })),
  );
}

/** Today's date in Pakistan, as YYYY-MM-DD. */
export function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
}
