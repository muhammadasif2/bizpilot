"use client";

import { PlusOutlined } from "@ant-design/icons";
import { Button, Empty, Table, Tabs, Tag } from "antd";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { listPurchases } from "@/modules/purchasing/service";
import { money } from "./shared";

type Data = Awaited<ReturnType<typeof listPurchases>>;

export const STATUS_COLOR = {
  open: "blue",
  partial: "orange",
  received: "green",
  cancelled: "default",
} as const;

export function PurchasesList({ purchases, orders }: Data) {
  const t = useTranslations("purchasing");
  const pagination = { pageSize: 20, hideOnSinglePage: true };
  const empty = { emptyText: <Empty description={t("noDocuments")} /> };

  return (
    <section className="card p-4">
      <Tabs
        tabBarExtraContent={
          <div className="flex gap-2">
            <Link href="/purchases/orders/new">
              <Button icon={<PlusOutlined />}>{t("newOrder")}</Button>
            </Link>
            <Link href="/purchases/new">
              <Button type="primary" icon={<PlusOutlined />}>
                {t("newBill")}
              </Button>
            </Link>
          </div>
        }
        items={[
          {
            key: "bills",
            label: t("bills"),
            children: (
              <Table
                rowKey="id"
                dataSource={purchases}
                pagination={pagination}
                locale={empty}
                columns={[
                  {
                    title: t("number"),
                    render: (_, p) => <Link href={`/purchases/${p.id}`}>PUR-{p.number}</Link>,
                  },
                  { title: t("date"), dataIndex: "date" },
                  { title: t("supplier"), dataIndex: "supplier" },
                  { title: t("billNumber"), dataIndex: "billNumber" },
                  { title: t("total"), render: (_, p) => money(p.total) },
                ]}
              />
            ),
          },
          {
            key: "orders",
            label: t("orders"),
            children: (
              <Table
                rowKey="id"
                dataSource={orders}
                pagination={pagination}
                locale={empty}
                columns={[
                  {
                    title: t("number"),
                    render: (_, o) => <Link href={`/purchases/orders/${o.id}`}>PO-{o.number}</Link>,
                  },
                  { title: t("date"), dataIndex: "date" },
                  { title: t("supplier"), dataIndex: "supplier" },
                  { title: t("total"), render: (_, o) => money(o.total) },
                  {
                    title: t("status"),
                    render: (_, o) => (
                      <Tag color={STATUS_COLOR[o.status]}>{t(`orderStatus.${o.status}`)}</Tag>
                    ),
                  },
                ]}
              />
            ),
          },
        ]}
      />
    </section>
  );
}
