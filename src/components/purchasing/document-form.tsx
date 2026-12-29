"use client";

import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { Button, Form, Input, InputNumber, Select } from "antd";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { v7 as uuidv7 } from "uuid";
import { receivePurchaseAction, saveOrderAction } from "@/modules/purchasing/actions";
import type { PurchaseInput } from "@/modules/purchasing/schema";
import { money, today, useSubmit } from "./shared";

type Values = Omit<PurchaseInput, "id">;

type Props = {
  mode: "order" | "purchase";
  suppliers: { id: string; name: string }[];
  products: { id: string; label: string; cost: number }[];
  canPay: boolean;
  initial?: Partial<Values>;
};

/** One form for both a purchase order and received goods with their bill. */
export function DocumentForm({ mode, suppliers, products, canPay, initial }: Props) {
  const t = useTranslations("purchasing");
  const router = useRouter();
  const [form] = Form.useForm<Values>();
  const items = Form.useWatch("items", form);
  const [id] = useState(() => uuidv7());
  const [pending, run] = useSubmit();
  const bill = mode === "purchase";
  const total = (items ?? []).reduce(
    (a, i) => a + Number(i?.quantity ?? 0) * Number(i?.unitCost ?? 0),
    0,
  );

  return (
    <Form
      form={form}
      name="document"
      layout="vertical"
      className="card p-4"
      initialValues={{ date: today(), method: "cash", items: [{}], ...initial }}
      onFinish={(values: Values) =>
        run(
          () => (bill ? receivePurchaseAction : saveOrderAction)({ ...values, id }),
          () => router.push("/purchases"),
        )
      }
    >
      <h2 className="mb-3 font-medium">{t(bill ? "newBill" : "newOrder")}</h2>
      <div className="grid gap-x-3 md:grid-cols-3">
        <Form.Item name="supplierId" label={t("supplier")} rules={[{ required: true }]}>
          <Select
            showSearch={{ optionFilterProp: "label" }}
            disabled={Boolean(initial?.orderId)}
            options={suppliers.map((s) => ({ value: s.id, label: s.name }))}
          />
        </Form.Item>
        <Form.Item name="date" label={t("date")} rules={[{ required: true }]}>
          <Input type="date" />
        </Form.Item>
        {bill && (
          <Form.Item name="billNumber" label={t("billNumber")}>
            <Input maxLength={60} />
          </Form.Item>
        )}
      </div>

      <Form.List name="items">
        {(fields, { add, remove }) => (
          <>
            {fields.map((field) => (
              <div key={field.key} className="flex flex-wrap items-end gap-2">
                <Form.Item
                  name={[field.name, "variantId"]}
                  label={t("product")}
                  className="min-w-64 flex-1"
                  rules={[{ required: true }]}
                >
                  <Select
                    showSearch={{ optionFilterProp: "label" }}
                    options={products.map((p) => ({ value: p.id, label: p.label }))}
                    onChange={(value) =>
                      form.setFieldValue(
                        ["items", field.name, "unitCost"],
                        products.find((p) => p.id === value)?.cost,
                      )
                    }
                  />
                </Form.Item>
                <Form.Item
                  name={[field.name, "quantity"]}
                  label={t("quantity")}
                  rules={[{ required: true }]}
                >
                  <InputNumber min={0.0001} />
                </Form.Item>
                <Form.Item
                  name={[field.name, "unitCost"]}
                  label={t("unitCost")}
                  rules={[{ required: true }]}
                >
                  <InputNumber min={0} />
                </Form.Item>
                <Form.Item label=" ">
                  <Button
                    aria-label={t("removeLine")}
                    icon={<DeleteOutlined />}
                    disabled={fields.length === 1}
                    onClick={() => remove(field.name)}
                  />
                </Form.Item>
              </div>
            ))}
            <Button icon={<PlusOutlined />} onClick={() => add({})}>
              {t("addLine")}
            </Button>
          </>
        )}
      </Form.List>

      <div className="my-3 text-end text-lg font-semibold">
        {t("total")}: {money(total)}
      </div>
      <div className="grid gap-x-3 md:grid-cols-3">
        {bill && canPay && (
          <>
            <Form.Item name="paid" label={t("paidNow")}>
              <InputNumber className="!w-full" min={0} />
            </Form.Item>
            <Form.Item name="method" label={t("method")}>
              <Select
                options={(["cash", "bank"] as const).map((m) => ({ value: m, label: t(m) }))}
              />
            </Form.Item>
          </>
        )}
        <Form.Item name="note" label={t("note")}>
          <Input maxLength={300} />
        </Form.Item>
      </div>
      <Form.Item name="orderId" hidden>
        <Input />
      </Form.Item>
      <Button type="primary" htmlType="submit" loading={pending}>
        {t("save")}
      </Button>
    </Form>
  );
}
