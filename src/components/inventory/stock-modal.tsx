"use client";

import { App, Form, Input, InputNumber, Modal, Segmented } from "antd";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { v7 as uuidv7 } from "uuid";
import { moveStockAction } from "@/modules/inventory/actions";
import type { StockRow } from "@/modules/inventory/service";

type Values = { type: "in" | "out" | "count"; quantity: number; unitCost?: number; note?: string };

export function StockModal({ row, onClose }: { row: StockRow; onClose: () => void }) {
  const t = useTranslations("inventory");
  const errors = useTranslations("errors");
  const { message } = App.useApp();
  const [form] = Form.useForm<Values>();
  const type = Form.useWatch("type", form);
  const [id] = useState(() => uuidv7()); // one id per opening of the dialog
  const [pending, start] = useTransition();

  function submit(values: Values) {
    start(async () => {
      const result = await moveStockAction({ ...values, id, variantId: row.variantId });
      if (result.error) return void message.error(errors(result.error));
      message.success(t("saved"));
      onClose();
    });
  }

  return (
    <Modal
      open
      title={`${row.name} ${row.variant}`}
      okText={t("save")}
      cancelText={t("cancel")}
      confirmLoading={pending}
      onOk={() => form.submit()}
      onCancel={onClose}
    >
      <p className="mb-3 text-(--muted)">
        {t("current", { quantity: `${Number(row.quantity)} ${row.unit}` })}
      </p>
      <Form form={form} layout="vertical" initialValues={{ type: "in" }} onFinish={submit}>
        <Form.Item name="type">
          <Segmented
            block
            options={[
              { value: "in", label: t("stockIn") },
              { value: "out", label: t("stockOut") },
              { value: "count", label: t("countType") },
            ]}
          />
        </Form.Item>
        <Form.Item
          name="quantity"
          label={t(type === "count" ? "count" : "quantity")}
          rules={[{ required: true }]}
        >
          <InputNumber className="!w-full" min={type === "count" ? 0 : 0.0001} autoFocus />
        </Form.Item>
        {type === "in" && row.purchasePrice !== null && (
          <Form.Item name="unitCost" label={t("unitCost")}>
            <InputNumber
              className="!w-full"
              min={0}
              placeholder={String(Number(row.purchasePrice))}
            />
          </Form.Item>
        )}
        <Form.Item name="note" label={t("note")}>
          <Input maxLength={300} />
        </Form.Item>
      </Form>
    </Modal>
  );
}
