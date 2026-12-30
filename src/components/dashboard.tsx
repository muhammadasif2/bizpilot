"use client";

import { Button, Empty, Table } from "antd";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { StockRow, stockSummary } from "@/modules/inventory/service";
import type { todaySummary } from "@/modules/sales/service";
import { StatusTag } from "./inventory/status-tag";
import { money } from "./purchasing/shared";

type Props = {
  userName: string;
  showFinance: boolean;
  today: Awaited<ReturnType<typeof todaySummary>> | null;
  summary: Awaited<ReturnType<typeof stockSummary>>;
  rows: StockRow[];
};

const COLORS = { in: "#6cc58a", low: "#f0a24a", out: "#f58b87" };

export function Dashboard({ userName, showFinance, today, summary, rows }: Props) {
  const t = useTranslations("dashboard");
  const columns = useTranslations("inventory");
  const sales = useTranslations("sales");
  const stats = [
    ["totalProducts", summary.total],
    ["inStock", summary.in],
    ["lowStock", summary.low],
    ["outOfStock", summary.out],
  ] as const;

  const peak = Math.max(1, ...(today?.week ?? []).flatMap((d) => [d.in, d.out]));

  // Donut drawn with a CSS gradient, so it needs no chart library.
  const counted = summary.in + summary.low + summary.out;
  const inEnd = (summary.in / counted) * 100;
  const lowEnd = inEnd + (summary.low / counted) * 100;

  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-xl font-semibold">{t("greeting", { name: userName })}</h2>
      {today && (
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {(
            [
              ["todaySales", today.sales],
              ["todayProfit", today.profit],
              ["todayCredit", today.credit],
              ["allDue", today.totalDue],
            ] as const
          ).map(([key, value]) => (
            <div key={key} className="card p-4">
              <div className="text-sm text-(--muted)">{sales(key)}</div>
              <div className="mt-2 text-3xl font-semibold">Rs {money(value)}</div>
            </div>
          ))}
        </div>
      )}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {stats.map(([key, value]) => (
          <div key={key} className="card p-4">
            <div className="text-sm text-(--muted)">{t(key)}</div>
            <div className="mt-2 text-3xl font-semibold">{value.toLocaleString("en-PK")}</div>
          </div>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        {showFinance && (
          <section className="card p-4 xl:col-span-2">
            <h2 className="font-medium">{t("cashFlow")}</h2>
            {today?.week.length ? (
              today.week.map((day) => (
                <div key={day.date} className="mt-3 flex items-center gap-3 text-sm">
                  <span className="w-24 text-(--muted)">{day.date}</span>
                  <div className="flex-1">
                    {(["in", "out"] as const).map((key) => (
                      <div key={key} className="flex items-center gap-2">
                        <div
                          className="h-2 rounded-full"
                          style={{
                            width: `${(day[key] / peak) * 80}%`,
                            background: key === "in" ? COLORS.in : COLORS.out,
                          }}
                        />
                        <span>{money(day[key])}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            ) : (
              <Empty className="!py-10" description={t("noCashFlow")} />
            )}
          </section>
        )}
        <section className="card p-4">
          <h2 className="font-medium">{t("alerts")}</h2>
          {counted === 0 ? (
            <Empty className="!py-10" description={t("noAlerts")} />
          ) : (
            <>
              <div
                className="mx-auto my-4 grid size-40 place-items-center rounded-full"
                style={{
                  background: `conic-gradient(${COLORS.in} 0 ${inEnd}%, ${COLORS.low} 0 ${lowEnd}%, ${COLORS.out} 0)`,
                }}
              >
                <div className="grid size-24 place-items-center rounded-full bg-(--card) text-xl font-semibold">
                  {counted}
                </div>
              </div>
              <div className="flex justify-around">
                {(["in", "low", "out"] as const).map((key) => (
                  <Link key={key} href={`/inventory?status=${key}`} className="text-center">
                    <div className="text-xs text-(--muted)">
                      <span style={{ color: COLORS[key] }}>● </span>
                      {columns(key)}
                    </div>
                    <div className="font-semibold text-(--text)">{summary[key]}</div>
                  </Link>
                ))}
              </div>
            </>
          )}
        </section>
      </div>
      <section className="card p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-medium">{t("products")}</h2>
          <Link href="/inventory">
            <Button>{t("seeAll")}</Button>
          </Link>
        </div>
        <Table<StockRow>
          rowKey="variantId"
          dataSource={rows}
          pagination={false}
          scroll={{ x: "max-content" }}
          locale={{ emptyText: <Empty description={t("noProducts")} /> }}
          columns={[
            { title: t("colName"), render: (_, r) => `${r.name} ${r.variant}` },
            { title: t("colSku"), dataIndex: "sku" },
            { title: t("colCategory"), dataIndex: "category" },
            { title: t("colUnits"), render: (_, r) => `${Number(r.quantity)} ${r.unit}` },
            { title: t("colStatus"), render: (_, r) => <StatusTag {...r} /> },
          ]}
        />
      </section>
    </div>
  );
}
