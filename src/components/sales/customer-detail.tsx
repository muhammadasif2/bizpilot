"use client";

import { Button, Form, Input, InputNumber, Modal, Popconfirm, Select, Table, Tag } from "antd";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { v7 as uuidv7 } from "uuid";
import { money, useSubmit } from "@/components/purchasing/shared";
import { receiveMoneyAction, voidReceiptAction } from "@/modules/sales/actions";
import type { ReceiptInput } from "@/modules/sales/schema";
import type { getCustomer } from "@/modules/sales/service";
import { WhatsappButton } from "./whatsapp-button";

type Data = NonNullable<Awaited<ReturnType<typeof getCustomer>>>;

export function CustomerDetail({
  customer,
  statement,
  payments,
  trusted,
  business,
}: Data & { trusted: boolean; business: string }) {
  const t = useTranslations("sales");
  const [receiptId, setReceiptId] = useState<string>(); // one id per opening of the dialog
  const [pending, run] = useSubmit();

  return (
    <div className="flex flex-col gap-4">
      <section className="card flex flex-wrap items-center gap-3 p-4">
        <div className="me-auto">
          <h2 className="text-lg font-semibold">{customer.name}</h2>
          <div className="text-(--muted)">
            {[customer.phone, customer.address].filter(Boolean).join(" · ")}
          </div>
        </div>
        <div className="text-end">
          <div className="text-sm text-(--muted)">{t("due")}</div>
          <div className="text-2xl font-semibold">{money(customer.due)}</div>
        </div>
        <WhatsappButton {...customer} due={Number(customer.due)} business={business} />
        <Button type="primary" onClick={() => setReceiptId(uuidv7())}>
          {t("receiveMoney")}
        </Button>
      </section>
      <section className="card p-4">
        <h2 className="mb-3 font-medium">{t("khata")}</h2>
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
                  trusted && (
                    <Popconfirm
                      title={t("voidConfirm")}
                      okText={t("void")}
                      cancelText={t("cancel")}
                      onConfirm={() => run(() => voidReceiptAction(p.id))}
                    >
                      <Button size="small">{t("void")}</Button>
                    </Popconfirm>
                  )
                ),
            },
          ]}
        />
      </section>
      {receiptId && (
        <Modal
          open
          title={t("receiveMoney")}
          okText={t("save")}
          cancelText={t("cancel")}
          okButtonProps={{ htmlType: "submit", form: "receipt" }}
          confirmLoading={pending}
          onCancel={() => setReceiptId(undefined)}
        >
          <Form<ReceiptInput>
            id="receipt"
            name="receipt"
            layout="vertical"
            initialValues={{ method: "cash" }}
            onFinish={(values) =>
              run(
                () => receiveMoneyAction({ ...values, id: receiptId, customerId: customer.id }),
                () => setReceiptId(undefined),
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
            <Form.Item name="note" label={t("note")}>
              <Input maxLength={300} />
            </Form.Item>
          </Form>
        </Modal>
      )}
    </div>
  );
}
