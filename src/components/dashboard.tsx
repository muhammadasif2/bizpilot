"use client";

import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  DollarOutlined,
  InboxOutlined,
  LineChartOutlined,
  ShoppingCartOutlined,
  ShoppingOutlined,
  TeamOutlined,
  WalletOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { Button, Empty, Table, Tag } from "antd";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { Activity, overview } from "@/modules/dashboard/service";
import type { StockRow, stockSummary } from "@/modules/inventory/service";
import type { todaySummary } from "@/modules/sales/service";
import { StatusTag } from "./inventory/status-tag";
import { money } from "./purchasing/shared";
import { SalesChart } from "./sales-chart";

type Props = {
  userName: string;
  today: Awaited<ReturnType<typeof todaySummary>> | null;
  money: Awaited<ReturnType<typeof overview>> | null;
  summary: Awaited<ReturnType<typeof stockSummary>>;
  rows: StockRow[];
};

const TYPE_COLOR = {
  sale: "green",
  credit: "orange",
  received: "blue",
  paid: "purple",
  purchase: "red",
  expense: "magenta",
} as const;

function Kpi(props: {
  label: string;
  value: string;
  note: string;
  icon: React.ReactNode;
  tone: string;
}) {
  return (
    <div className={`kpi ${props.tone}`}>
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white/20 text-2xl">
        {props.icon}
      </span>
      <div className="min-w-0">
        <div className="text-sm opacity-90">{props.label}</div>
        <div className="truncate text-2xl font-bold">{props.value}</div>
        <div className="truncate text-xs opacity-85">{props.note}</div>
      </div>
    </div>
  );
}

export function Dashboard({ userName, today, money: figures, summary, rows }: Props) {
  const t = useTranslations("dashboard");
  const sales = useTranslations("sales");
  const rs = (value: string | number) => `Rs ${money(value)}`;

  const actions = [
    ["newSale", "/pos", <ShoppingCartOutlined key="i" />, "#e8861f"],
    ["receivePayment", "/customers", <WalletOutlined key="i" />, "#3b49b8"],
    ["newPurchase", "/purchases", <ShoppingOutlined key="i" />, "#23883f"],
    ["addExpense", "/expenses", <DollarOutlined key="i" />, "#c93a32"],
  ] as const;

  const alerts = [
    ...(figures
      ? ([
          [
            "customersOwe",
            figures.receivable.count,
            rs(figures.receivable.total),
            "/customers",
            <TeamOutlined key="i" />,
          ],
          [
            "suppliersToPay",
            figures.payable.count,
            rs(figures.payable.total),
            "/suppliers",
            <InboxOutlined key="i" />,
          ],
        ] as const)
      : []),
    ["lowStock", summary.low, null, "/inventory?status=low", <WarningOutlined key="i" />],
    ["outOfStock", summary.out, null, "/inventory?status=out", <WarningOutlined key="i" />],
  ] as const;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-2xl font-bold text-(--brand)">{t("greeting", { name: userName })}</h2>
          <div className="text-sm text-(--muted)">{t("subtitle")}</div>
        </div>
        <Link href="/pos">
          <Button size="large" className="btn-accent" icon={<ShoppingCartOutlined />}>
            {sales("newSale")}
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {today && figures ? (
          <>
            <Kpi
              tone="kpi-navy"
              icon={<LineChartOutlined />}
              label={sales("todaySales")}
              value={rs(today.sales)}
              note={`${sales("todayCredit")}: ${rs(today.credit)}`}
            />
            <Kpi
              tone="kpi-orange"
              icon={<DollarOutlined />}
              label={sales("todayProfit")}
              value={rs(today.profit)}
              note={t("beforeExpenses")}
            />
            <Kpi
              tone="kpi-green"
              icon={<ArrowDownOutlined />}
              label={t("youGet")}
              value={rs(figures.receivable.total)}
              note={t("customersCount", { count: figures.receivable.count })}
            />
            <Kpi
              tone="kpi-red"
              icon={<ArrowUpOutlined />}
              label={t("youGive")}
              value={rs(figures.payable.total)}
              note={t("suppliersCount", { count: figures.payable.count })}
            />
          </>
        ) : (
          (
            [
              ["totalProducts", summary.total, "kpi-navy"],
              ["inStock", summary.in, "kpi-green"],
              ["lowStock", summary.low, "kpi-orange"],
              ["outOfStock", summary.out, "kpi-red"],
            ] as const
          ).map(([key, value, tone]) => (
            <Kpi
              key={key}
              tone={tone}
              icon={<InboxOutlined />}
              label={t(key)}
              value={value.toLocaleString("en-PK")}
              note=""
            />
          ))
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {figures && (
          <section className="card p-4 lg:col-span-2">
            <h2 className="mb-2 font-semibold text-(--brand)">{t("recent")}</h2>
            <Table<Activity>
              rowKey="id"
              size="small"
              dataSource={figures.recent}
              pagination={false}
              scroll={{ x: "max-content" }}
              locale={{ emptyText: <Empty description={t("noActivity")} /> }}
              columns={[
                { title: sales("date"), dataIndex: "date" },
                {
                  title: t("colType"),
                  render: (_, r) => <Tag color={TYPE_COLOR[r.type]}>{t(`type.${r.type}`)}</Tag>,
                },
                {
                  title: t("colParty"),
                  render: (_, r) => r.party ?? sales("walkIn"),
                },
                { title: sales("detail"), dataIndex: "detail" },
                {
                  title: sales("amount"),
                  align: "end",
                  render: (_, r) => (
                    <b style={{ color: r.amount < 0 ? "var(--bad)" : "var(--good)" }}>
                      {r.amount < 0 ? "−" : "+"}
                      {money(Math.abs(r.amount))}
                    </b>
                  ),
                },
              ]}
            />
          </section>
        )}
        <section className="card p-4">
          <h2 className="mb-3 font-semibold text-(--brand)">{t("quickActions")}</h2>
          <div className="grid grid-cols-2 gap-3">
            {actions.map(([key, href, icon, color]) => (
              <Link
                key={key}
                href={href}
                className="flex h-24 flex-col items-center justify-center gap-2 rounded-xl text-center font-semibold !text-(--text) hover:brightness-95"
                style={{ background: `color-mix(in srgb, ${color} 14%, var(--card))` }}
              >
                <span className="text-2xl" style={{ color }}>
                  {icon}
                </span>
                {t(key)}
              </Link>
            ))}
          </div>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {figures && (
          <section className="card p-4 lg:col-span-2">
            <h2 className="mb-2 font-semibold text-(--brand)">{t("overview")}</h2>
            <SalesChart days={figures.days} />
          </section>
        )}
        <section className="card p-4">
          <h2 className="mb-1 font-semibold text-(--brand)">{t("alerts")}</h2>
          {alerts.map(([key, count, value, href, icon]) => (
            <div key={key} className="flex items-center gap-3 border-b border-(--line) py-3">
              <span className="text-xl text-(--brand)">{icon}</span>
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{t(key)}</div>
                <div className="text-xs text-(--muted)">
                  {t(
                    key === "customersOwe"
                      ? "customersCount"
                      : key === "suppliersToPay"
                        ? "suppliersCount"
                        : "count",
                    { count },
                  )}
                </div>
              </div>
              {value && <b className="whitespace-nowrap">{value}</b>}
              <Link href={href}>
                <Button type="primary" size="small">
                  {t("view")}
                </Button>
              </Link>
            </div>
          ))}
        </section>
      </div>

      <section className="card p-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-(--brand)">{t("products")}</h2>
            <div className="text-xs text-(--muted)">
              {t("totalProducts")}: {summary.total} · {t("inStock")}: {summary.in}
            </div>
          </div>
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
