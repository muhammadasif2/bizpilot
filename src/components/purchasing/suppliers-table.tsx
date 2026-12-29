"use client";

import { DeleteOutlined, EditOutlined, PlusOutlined } from "@ant-design/icons";
import { Button, Empty, Form, Input, InputNumber, Modal, Popconfirm, Space, Table } from "antd";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { deleteSupplierAction, saveSupplierAction } from "@/modules/purchasing/actions";
import type { SupplierInput } from "@/modules/purchasing/schema";
import type { listSuppliers } from "@/modules/purchasing/service";
import { money, useSubmit } from "./shared";

type Row = Awaited<ReturnType<typeof listSuppliers>>[number];

export function SuppliersTable({ rows, showMoney }: { rows: Row[]; showMoney: boolean }) {
  const t = useTranslations("purchasing");
  const [editing, setEditing] = useState<Row | "new">();
  const [pending, run] = useSubmit();
  const row = editing === "new" ? undefined : editing;

  return (
    <section className="card p-4">
      <div className="mb-3 flex items-center gap-3">
        <h2 className="me-auto font-medium">
          {t("suppliers")}
          {showMoney && (
            <span className="ms-3 text-sm font-normal text-(--muted)">
              {t("totalOwed", { value: money(rows.reduce((a, r) => a + Number(r.owed), 0)) })}
            </span>
          )}
        </h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing("new")}>
          {t("addSupplier")}
        </Button>
      </div>
      <Table<Row>
        rowKey="id"
        dataSource={rows}
        pagination={{ pageSize: 20, hideOnSinglePage: true }}
        locale={{ emptyText: <Empty description={t("noSuppliers")} /> }}
        columns={[
          {
            title: t("name"),
            render: (_, r) =>
              showMoney ? <Link href={`/suppliers/${r.id}`}>{r.name}</Link> : r.name,
          },
          { title: t("phone"), dataIndex: "phone" },
          { title: t("address"), dataIndex: "address" },
          ...(showMoney
            ? [{ title: t("youOwe"), render: (_: unknown, r: Row) => money(r.owed!) }]
            : []),
          {
            title: t("actions"),
            width: 110,
            render: (_, r) => (
              <Space>
                <Button
                  aria-label={t("edit")}
                  icon={<EditOutlined />}
                  onClick={() => setEditing(r)}
                />
                <Popconfirm
                  title={t("deleteSupplier")}
                  okText={t("delete")}
                  cancelText={t("cancel")}
                  onConfirm={() => run(() => deleteSupplierAction(r.id))}
                >
                  <Button danger aria-label={t("delete")} icon={<DeleteOutlined />} />
                </Popconfirm>
              </Space>
            ),
          },
        ]}
      />
      {editing && (
        <Modal
          open
          title={row ? t("edit") : t("addSupplier")}
          okText={t("save")}
          cancelText={t("cancel")}
          okButtonProps={{ htmlType: "submit", form: "supplier" }}
          confirmLoading={pending}
          onCancel={() => setEditing(undefined)}
        >
          <Form<SupplierInput>
            id="supplier"
            name="supplier"
            layout="vertical"
            initialValues={{ name: row?.name, phone: row?.phone, address: row?.address }}
            onFinish={(values) =>
              run(
                () => saveSupplierAction(values, row?.id),
                () => setEditing(undefined),
              )
            }
          >
            <Form.Item name="name" label={t("name")} rules={[{ required: true }]}>
              <Input maxLength={150} autoFocus />
            </Form.Item>
            <Form.Item name="phone" label={t("phone")}>
              <Input maxLength={30} />
            </Form.Item>
            <Form.Item name="address" label={t("address")}>
              <Input maxLength={300} />
            </Form.Item>
            {!row && showMoney && (
              <Form.Item name="openingBalance" label={t("openingBalance")}>
                <InputNumber className="!w-full" min={0} />
              </Form.Item>
            )}
          </Form>
        </Modal>
      )}
    </section>
  );
}
