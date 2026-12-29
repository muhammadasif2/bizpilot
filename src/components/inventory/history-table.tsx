"use client";

import { Table } from "antd";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import type { stockHistory } from "@/modules/inventory/service";

type Props = Awaited<ReturnType<typeof stockHistory>> & { page: number };

export function HistoryTable({ rows, total, pageSize, page }: Props) {
  const t = useTranslations("inventory");
  const locale = useLocale();
  const router = useRouter();
  const label = { opening: "opening", in: "stockIn", out: "stockOut", count: "countType" } as const;
  const when = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Karachi",
  });

  return (
    <section className="card p-4">
      <h2 className="mb-3 font-medium">{t("history")}</h2>
      <Table
        rowKey="id"
        dataSource={rows}
        scroll={{ x: "max-content" }}
        pagination={{
          current: page,
          total,
          pageSize,
          hideOnSinglePage: true,
          showSizeChanger: false,
          onChange: (next) => router.push(`/inventory/history?page=${next}`),
        }}
        columns={[
          { title: t("date"), render: (_, r) => when.format(r.createdAt) },
          { title: t("name"), render: (_, r) => `${r.name} ${r.variant}` },
          { title: t("sku"), dataIndex: "sku" },
          { title: t("type"), render: (_, r) => t(label[r.type]) },
          {
            title: t("change"),
            render: (_, r) => `${Number(r.quantity) > 0 ? "+" : ""}${Number(r.quantity)}`,
          },
          { title: t("balance"), render: (_, r) => Number(r.balanceAfter) },
          { title: t("note"), dataIndex: "note" },
          { title: t("by"), dataIndex: "by" },
        ]}
      />
    </section>
  );
}
