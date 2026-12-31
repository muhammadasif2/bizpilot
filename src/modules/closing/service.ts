import { and, desc, eq, lt, sql } from "drizzle-orm";
import { withTenant } from "@/db/client";
import { dailyClosings, sales } from "@/db/schema";
import { lock } from "@/lib/documents";
import { assertPermission } from "@/lib/permissions";
import { audit, type Ctx } from "@/modules/inventory/service";
import { summarise } from "./domain";
import { closingSchema, type ClosingInput } from "./schema";

function allow(ctx: Ctx) {
  assertPermission(ctx.permissions, "expenses.manage");
  assertPermission(ctx.permissions, "finance.view");
}

/** Saves a day. Saving the same date again corrects it; the audit log keeps every version. */
export async function saveClosing(ctx: Ctx, input: ClosingInput) {
  allow(ctx);
  const data = closingSchema.parse(input);
  await withTenant(ctx, async (tx) => {
    await lock(tx, ctx);
    const [row] = await tx
      .insert(dailyClosings)
      .values({
        organizationId: ctx.organizationId,
        branchId: ctx.branchId,
        date: data.date,
        data,
        createdBy: ctx.userId,
      })
      .onConflictDoUpdate({
        target: [dailyClosings.organizationId, dailyClosings.branchId, dailyClosings.date],
        set: { data, updatedAt: new Date() },
      })
      .returning({ id: dailyClosings.id });
    await audit(tx, ctx, "closing.save", row!.id, data);
  });
}

/** One day's sheet, what the day before carries into it, and the latest saved days. */
export async function getClosing(ctx: Ctx, date: string) {
  allow(ctx);
  return withTenant(ctx, async (tx) => {
    const here = eq(dailyClosings.branchId, ctx.branchId);
    const [saved] = await tx
      .select()
      .from(dailyClosings)
      .where(and(here, eq(dailyClosings.date, date)));
    const [previous] = await tx
      .select()
      .from(dailyClosings)
      .where(and(here, lt(dailyClosings.date, date)))
      .orderBy(desc(dailyClosings.date))
      .limit(1);
    const recent = await tx
      .select()
      .from(dailyClosings)
      .where(here)
      .orderBy(desc(dailyClosings.date))
      .limit(14);
    const [pos] = await tx
      .select({ total: sql<string>`coalesce(sum(${sales.total}), 0)` })
      .from(sales)
      .where(and(eq(sales.branchId, ctx.branchId), eq(sales.date, date)));
    return {
      saved: saved?.data,
      previous: previous && {
        date: previous.date,
        pending: summarise(previous.data).pending,
        leftCash: previous.data.leftCash,
        expenseNames: previous.data.expenses.map((e) => e.name),
      },
      posSale: Math.round(Number(pos!.total)),
      recent: recent.map(({ date, data }) => {
        const { pending, difference } = summarise(data);
        return { date, pending, difference };
      }),
    };
  });
}
