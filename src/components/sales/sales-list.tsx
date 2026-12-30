"use client";

import { Button, Empty, Table, Tag } from "antd";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { money } from "@/components/purchasing/shared";
import type { listSales } from "@/modules/sales/service";

type Row = Awaited<ReturnType<typeof listSales>>[number];

export function SalesList({ rows }: { rows: Row[] }) {
  const t = useTranslations("sales");
  return (
    <section className="card p-4">
      <div className="mb-3 flex items-center gap-3">
        <h2 className="me-auto font-medium">{t("history")}</h2>
        <Link href="/pos">
          <Button type="primary">{t("newSale")}</Button>
        </Link>
      </div>
      <Table<Row>
        rowKey="id"
        dataSource={rows}
        pagination={{ pageSize: 20, hideOnSinglePage: true }}
        locale={{ emptyText: <Empty description={t("noSales")} /> }}
        columns={[
          {
            title: t("number"),
            render: (_, r) => <Link href={`/sales/${r.id}`}>SALE-{r.number}</Link>,
          },
          { title: t("date"), dataIndex: "date" },
          { title: t("customer"), render: (_, r) => r.customer ?? t("walkIn") },
          { title: t("total"), render: (_, r) => money(r.total) },
          {
            title: t("status"),
            render: (_, r) =>
              Number(r.paid) < Number(r.total) ? (
                <Tag color="orange">{t("onCredit")}</Tag>
              ) : (
                <Tag color="green">{t("paid")}</Tag>
              ),
          },
        ]}
      />
    </section>
  );
}
