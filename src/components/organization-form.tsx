"use client";

import { Alert, App, Button, Form, Input, Select } from "antd";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { createOrganizationAction, updateOrganizationAction } from "@/modules/organization/actions";
import { BUSINESS_TYPES, type OrganizationInput } from "@/modules/organization/schema";

type Props = { initial?: OrganizationInput; readOnly?: boolean };

export function OrganizationForm({ initial, readOnly }: Props) {
  const t = useTranslations("business");
  const types = useTranslations("types");
  const { message } = App.useApp();
  const [pending, start] = useTransition();

  function submit(values: OrganizationInput) {
    start(async () => {
      if (!initial) return createOrganizationAction(values);
      await updateOrganizationAction(values);
      message.success(t("saved"));
    });
  }

  return (
    <Form layout="vertical" initialValues={initial} onFinish={submit} disabled={readOnly}>
      {readOnly && <Alert type="info" title={t("readOnly")} className="!mb-4" />}
      <Form.Item name="name" label={t("name")} rules={[{ required: true, min: 2, max: 100 }]}>
        <Input />
      </Form.Item>
      <Form.Item name="businessType" label={t("type")} rules={[{ required: true }]}>
        <Select options={BUSINESS_TYPES.map((value) => ({ value, label: types(value) }))} />
      </Form.Item>
      <Form.Item name="phone" label={t("phone")} rules={[{ pattern: /^[0-9+\-\s]*$/, max: 20 }]}>
        <Input inputMode="tel" />
      </Form.Item>
      <Button type="primary" htmlType="submit" loading={pending}>
        {t(initial ? "save" : "create")}
      </Button>
    </Form>
  );
}
