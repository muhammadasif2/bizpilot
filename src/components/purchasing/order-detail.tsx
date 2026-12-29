"use client";

import { Button, Popconfirm, Table, Tag } from "antd";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { cancelOrderAction } from "@/modules/purchasing/actions";
import type { getOrder } from "@/modules/purchasing/service";
import { STATUS_COLOR } from "./purchases-list";
import { money, useSubmit } from "./shared";

type Data = NonNullable<Awaited<ReturnType<typeof getOrder>>>;

export function OrderDetail({ order }: { order: Data }) {
  const t = useTranslations("purchasing");
  const [pending, run] = useSubmit();
  const open = order.status === "open" || order.status === "partial";

  return (
    <section className="card p-4">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <div className="me-auto">
          <h2 className="text-lg font-semibold">
            PO-{order.number}{" "}
            <Tag color={STATUS_COLOR[order.status]}>{t(`orderStatus.${order.status}`)}</Tag>
          </h2>
          <div className="text-(--muted)">
            {order.supplier} · {order.date}
          </div>
        </div>
        {open && (
          <>
            <Popconfirm
              title={t("cancelOrderConfirm")}
              okText={t("cancelOrder")}
              cancelText={t("cancel")}
              onConfirm={() => run(() => cancelOrderAction(order.id))}
            >
              <Button loading={pending}>{t("cancelOrder")}</Button>
            </Popconfirm>
            <Link href={`/purchases/new?order=${order.id}`}>
              <Button type="primary">{t("receive")}</Button>
            </Link>
          </>
        )}
      </div>
      <Table
        rowKey="id"
        dataSource={order.items}
        pagination={false}
        columns={[
          { title: t("product"), dataIndex: "name" },
          { title: t("ordered"), render: (_, i) => Number(i.quantity) },
          { title: t("received"), render: (_, i) => Number(i.received) },
          { title: t("unitCost"), render: (_, i) => money(i.unitCost) },
        ]}
      />
      <div className="mt-3 text-end text-lg font-semibold">
        {t("total")}: {money(order.total)}
      </div>
    </section>
  );
}
