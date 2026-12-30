"use client";

import { Form, Input, InputNumber, Modal } from "antd";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { useSubmit } from "@/components/purchasing/shared";
import { saveCustomerAction } from "@/modules/sales/actions";
import type { CustomerInput } from "@/modules/sales/schema";
import type { CustomerRow } from "@/modules/sales/service";

type Props = {
  trusted: boolean;
  row?: CustomerRow;
  onClose: () => void;
  onSaved?: (id: string) => void;
};

export function CustomerModal({ trusted, row, onClose, onSaved }: Props) {
  const t = useTranslations("sales");
  const saved = useRef<string>(undefined);
  const [pending, run] = useSubmit();

  return (
    <Modal
      open
      title={row ? t("editCustomer") : t("addCustomer")}
      okText={t("save")}
      cancelText={t("cancel")}
      okButtonProps={{ htmlType: "submit", form: "customer" }}
      confirmLoading={pending}
      onCancel={onClose}
    >
      <Form<CustomerInput>
        id="customer"
        name="customer"
        layout="vertical"
        initialValues={{
          name: row?.name,
          phone: row?.phone,
          address: row?.address,
          creditLimit: row?.creditLimit ? Number(row.creditLimit) : undefined,
        }}
        onFinish={(values) =>
          run(
            async () => {
              const result = await saveCustomerAction(values, row?.id);
              saved.current = result.data;
              return result;
            },
            () => {
              if (saved.current) onSaved?.(saved.current);
              onClose();
            },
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
        {trusted && (
          <Form.Item name="creditLimit" label={t("creditLimit")}>
            <InputNumber className="!w-full" min={0} />
          </Form.Item>
        )}
        {trusted && !row && (
          <Form.Item name="openingBalance" label={t("openingBalance")}>
            <InputNumber className="!w-full" min={0} />
          </Form.Item>
        )}
      </Form>
    </Modal>
  );
}
