import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { PrintButton } from "@/components/finance/print-button";
import { getCtx } from "@/lib/context";
import { today } from "@/lib/documents";
import { report } from "@/modules/finance/service";

const money = (v: string | number) =>
  Number(v).toLocaleString("en-PK", { maximumFractionDigits: 2 });

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  const params = await searchParams;
  const date = z.iso.date();
  const to = date.catch(today()).parse(params.to);
  const from = date.catch(`${to.slice(0, 8)}01`).parse(params.from); // this month
  const [data, t] = await Promise.all([
    report(await getCtx(), from, to),
    getTranslations("finance"),
  ]);

  const list = (title: string, rows: [string, string | number][]) => (
    <section className="card p-4">
      <h2 className="mb-2 font-medium">{title}</h2>
      {rows.length ? (
        rows.map(([label, value]) => (
          <div key={label} className="flex justify-between border-t border-(--line) py-1.5">
            <span>{label}</span>
            <span>{value}</span>
          </div>
        ))
      ) : (
        <div className="text-(--muted)">{t("nothing")}</div>
      )}
    </section>
  );

  return (
    <div className="flex flex-col gap-4">
      <form className="card flex flex-wrap items-end gap-3 p-4">
        {(["from", "to"] as const).map((key) => (
          <label key={key} className="flex flex-col text-sm">
            {t(key)}
            <input
              type="date"
              name={key}
              defaultValue={key === "from" ? from : to}
              className="rounded-md border border-(--line) bg-(--card) px-2 py-1"
            />
          </label>
        ))}
        <button className="cursor-pointer rounded-md bg-[#7c6cf2] px-4 py-1.5 text-white">
          {t("show")}
        </button>
        <span className="ms-auto">
          <PrintButton label={t("print")} />
        </span>
      </form>
      <div className="printable grid gap-4 xl:grid-cols-2">
        {list(`${t("profit")} (${from} – ${to})`, [
          [t("sales"), money(data.sales)],
          [t("cogs"), money(data.cogs)],
          [t("grossProfit"), money(data.grossProfit)],
          [t("expenses"), money(data.expenses)],
          [t("netProfit"), money(data.netProfit)],
        ])}
        {list(t("cashFlow"), [
          [t("cashIn"), money(data.cashIn)],
          [t("cashOut"), money(data.cashOut)],
          [t("cashNet"), money(data.cashIn - data.cashOut)],
        ])}
        {list(
          t("byCategory"),
          data.byCategory.map((r) => [r.category, money(r.total)]),
        )}
        {list(
          t("best"),
          data.best.map((r) => [r.name, Number(r.quantity)]),
        )}
        {list(
          t("slow"),
          data.slow.map((r) => [`${r.name} (${Number(r.quantity)})`, money(r.value)]),
        )}
      </div>
    </div>
  );
}
