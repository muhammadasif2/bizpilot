"use client";

import { PlusOutlined } from "@ant-design/icons";
import {
  AutoComplete,
  Button,
  Empty,
  Form,
  Input,
  InputNumber,
  Modal,
  Popconfirm,
  Select,
  Table,
  Tag,
} from "antd";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { v7 as uuidv7 } from "uuid";
import { money, today, useSubmit } from "@/components/purchasing/shared";
import { addExpenseAction, voidExpenseAction } from "@/modules/finance/actions";
import { EXPENSE_SUGGESTIONS, type ExpenseInput } from "@/modules/finance/schema";
import type { listExpenses } from "@/modules/finance/service";

type Row = Awaited<ReturnType<typeof listExpenses>>[number];

export function Expenses({ rows }: { rows: Row[] }) {
  const t = useTranslations("finance");
  const [newId, setNewId] = useState<string>(); // one id per opening of the dialog
  const [pending, run] = useSubmit();

  return (
    <section className="card p-4">
      <div className="mb-3 flex items-center gap-3">
        <h2 className="me-auto font-medium">{t("expenses")}</h2>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => setNewId(uuidv7())}>
          {t("addExpense")}
        </Button>
      </div>
      <Table<Row>
        rowKey="id"
        dataSource={rows}
        pagination={{ pageSize: 20, hideOnSinglePage: true }}
        locale={{ emptyText: <Empty description={t("noExpenses")} /> }}
        columns={[
          { title: t("date"), dataIndex: "date" },
          { title: t("category"), dataIndex: "category" },
          { title: t("amount"), render: (_, r) => money(r.amount) },
          { title: t("method"), render: (_, r) => t(r.method) },
          { title: t("note"), dataIndex: "note" },
          {
            title: t("actions"),
            render: (_, r) =>
              r.voidedAt ? (
                <Tag color="red">{t("voided")}</Tag>
              ) : (
                <Popconfirm
                  title={t("voidConfirm")}
                  okText={t("void")}
                  cancelText={t("cancel")}
                  onConfirm={() => run(() => voidExpenseAction(r.id))}
                >
                  <Button size="small">{t("void")}</Button>
                </Popconfirm>
              ),
          },
        ]}
      />
      {newId && (
        <Modal
          open
          title={t("addExpense")}
          okText={t("save")}
          cancelText={t("cancel")}
          okButtonProps={{ htmlType: "submit", form: "expense" }}
          confirmLoading={pending}
          onCancel={() => setNewId(undefined)}
        >
          <Form<ExpenseInput>
            id="expense"
            name="expense"
            layout="vertical"
            initialValues={{ method: "cash", date: today() }}
            onFinish={(values) =>
              run(
                () => addExpenseAction({ ...values, id: newId }),
                () => setNewId(undefined),
              )
            }
          >
            <Form.Item name="category" label={t("category")} rules={[{ required: true }]}>
              <AutoComplete
                options={EXPENSE_SUGGESTIONS.map((value) => ({ value }))}
                showSearch={{
                  filterOption: (q, o) => !!o?.value.toLowerCase().includes(q.toLowerCase()),
                }}
              />
            </Form.Item>
            <Form.Item name="amount" label={t("amount")} rules={[{ required: true }]}>
              <InputNumber className="!w-full" min={0.01} />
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
    </section>
  );
}
