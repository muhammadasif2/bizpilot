"use client";

import { Button, Form, Input, InputNumber, Modal, Popconfirm, Select, Table, Tag } from "antd";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { v7 as uuidv7 } from "uuid";
import { paySupplierAction, voidPaymentAction } from "@/modules/purchasing/actions";
import type { PaymentInput } from "@/modules/purchasing/schema";
import type { getSupplier } from "@/modules/purchasing/service";
import { money, today, useSubmit } from "./shared";

type Data = NonNullable<Awaited<ReturnType<typeof getSupplier>>>;

export function SupplierDetail({ supplier, statement, payments }: Data) {
  const t = useTranslations("purchasing");
  const [payId, setPayId] = useState<string>(); // one id per opening of the dialog
  const [pending, run] = useSubmit();

  return (
    <div className="flex flex-col gap-4">
      <section className="card flex flex-wrap items-center gap-3 p-4">
        <div className="me-auto">
          <h2 className="text-lg font-semibold">{supplier.name}</h2>
          <div className="text-(--muted)">
            {[supplier.phone, supplier.address].filter(Boolean).join(" · ")}
          </div>
        </div>
        <div className="text-end">
          <div className="text-sm text-(--muted)">{t("youOwe")}</div>
          <div className="text-2xl font-semibold">{money(supplier.owed)}</div>
        </div>
        <Button type="primary" onClick={() => setPayId(uuidv7())}>
          {t("pay")}
        </Button>
      </section>
      <section className="card p-4">
        <h2 className="mb-3 font-medium">{t("statement")}</h2>
        <Table
          rowKey="id"
          dataSource={statement}
          pagination={{ pageSize: 20, hideOnSinglePage: true }}
          columns={[
            { title: t("date"), dataIndex: "date" },
            {
              title: t("detail"),
              render: (_, l) => [t(`source.${l.source}`), l.memo].filter(Boolean).join(" · "),
            },
            { title: t("amount"), render: (_, l) => money(l.amount) },
            { title: t("balance"), render: (_, l) => money(l.balance) },
          ]}
        />
      </section>
      <section className="card p-4">
        <h2 className="mb-3 font-medium">{t("payments")}</h2>
        <Table
          rowKey="id"
          dataSource={payments}
          pagination={{ pageSize: 10, hideOnSinglePage: true }}
          columns={[
            { title: t("date"), dataIndex: "date" },
            { title: t("method"), render: (_, p) => t(p.method) },
            { title: t("amount"), render: (_, p) => money(p.amount) },
            { title: t("note"), dataIndex: "note" },
            {
              title: t("actions"),
              render: (_, p) =>
                p.voidedAt ? (
                  <Tag color="red">{t("voided")}</Tag>
                ) : (
                  <Popconfirm
                    title={t("voidConfirm")}
                    okText={t("void")}
                    cancelText={t("cancel")}
                    onConfirm={() => run(() => voidPaymentAction(p.id))}
                  >
                    <Button size="small">{t("void")}</Button>
                  </Popconfirm>
                ),
            },
          ]}
        />
      </section>
      {payId && (
        <Modal
          open
          title={t("pay")}
          okText={t("save")}
          cancelText={t("cancel")}
          okButtonProps={{ htmlType: "submit", form: "payment" }}
          confirmLoading={pending}
          onCancel={() => setPayId(undefined)}
        >
          <Form<PaymentInput>
            id="payment"
            name="payment"
            layout="vertical"
            initialValues={{ method: "cash", date: today() }}
            onFinish={(values) =>
              run(
                () => paySupplierAction({ ...values, id: payId, supplierId: supplier.id }),
                () => setPayId(undefined),
              )
            }
          >
            <Form.Item name="amount" label={t("amount")} rules={[{ required: true }]}>
              <InputNumber className="!w-full" min={0.01} autoFocus />
            </Form.Item>
            <Form.Item name="method" label={t("method")}>
              <Select
                options={(["cash", "bank"] as const).map((m) => ({ value: m, label: t(m) }))}
              />
            </Form.Item>
            <Form.Item name="date" label={t("date")} rules={[{ required: true }]}>
              <Input type="date" />
            </Form.Item>
            <Form.Item name="note" label={t("note")}>
              <Input maxLength={300} />
            </Form.Item>
          </Form>
        </Modal>
      )}
    </div>
  );
}
