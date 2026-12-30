"use client";

import { DeleteOutlined, EditOutlined, PlusOutlined } from "@ant-design/icons";
import { Button, Empty, Input, Popconfirm, Space, Table } from "antd";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { money, useSubmit } from "@/components/purchasing/shared";
import { deleteCustomerAction } from "@/modules/sales/actions";
import type { CustomerRow } from "@/modules/sales/service";
import { CustomerModal } from "./customer-modal";
import { WhatsappButton } from "./whatsapp-button";

type Props = { rows: CustomerRow[]; trusted: boolean; business: string };

export function CustomersTable({ rows, trusted, business }: Props) {
  const t = useTranslations("sales");
  const [editing, setEditing] = useState<CustomerRow | "new">();
  const [query, setQuery] = useState("");
  const [, run] = useSubmit();
  const q = query.trim().toLowerCase();

  return (
    <section className="card p-4">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h2 className="me-auto font-medium">
          {t("customers")}
          <span className="ms-3 text-sm font-normal text-(--muted)">
            {t("totalDue", { value: money(rows.reduce((a, r) => a + Number(r.due), 0)) })}
          </span>
        </h2>
        <Input
          className="!w-60"
          allowClear
          placeholder={t("searchCustomers")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing("new")}>
          {t("addCustomer")}
        </Button>
      </div>
      <Table<CustomerRow>
        rowKey="id"
        dataSource={rows.filter((r) => `${r.name} ${r.phone ?? ""}`.toLowerCase().includes(q))}
        pagination={{ pageSize: 20, hideOnSinglePage: true }}
        locale={{ emptyText: <Empty description={t("noCustomers")} /> }}
        columns={[
          { title: t("name"), render: (_, r) => <Link href={`/customers/${r.id}`}>{r.name}</Link> },
          { title: t("phone"), dataIndex: "phone" },
          {
            title: t("due"),
            sorter: (a, b) => Number(a.due) - Number(b.due),
            render: (_, r) => money(r.due),
          },
          { title: t("creditLimit"), render: (_, r) => r.creditLimit && money(r.creditLimit) },
          {
            title: t("actions"),
            width: 150,
            render: (_, r) => (
              <Space>
                <WhatsappButton {...r} due={Number(r.due)} business={business} />
                <Button
                  aria-label={t("editCustomer")}
                  icon={<EditOutlined />}
                  onClick={() => setEditing(r)}
                />
                {trusted && (
                  <Popconfirm
                    title={t("deleteCustomer")}
                    okText={t("delete")}
                    cancelText={t("cancel")}
                    onConfirm={() => run(() => deleteCustomerAction(r.id))}
                  >
                    <Button danger aria-label={t("delete")} icon={<DeleteOutlined />} />
                  </Popconfirm>
                )}
              </Space>
            ),
          },
        ]}
      />
      {editing && (
        <CustomerModal
          trusted={trusted}
          row={editing === "new" ? undefined : editing}
          onClose={() => setEditing(undefined)}
        />
      )}
    </section>
  );
}
