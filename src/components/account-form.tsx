"use client";

import { App, Button, Form, Input } from "antd";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

/** The signed-in person's own name, shown at the top of every screen. */
export function AccountForm({ name }: { name: string }) {
  const t = useTranslations("auth");
  const saved = useTranslations("business");
  const { message } = App.useApp();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function submit(values: { owner: string }) {
    setBusy(true);
    const { error } = await authClient.updateUser({ name: values.owner.trim() });
    setBusy(false);
    if (error) return void message.error(t("failed"));
    message.success(saved("saved"));
    router.refresh();
  }

  return (
    <Form name="account" layout="vertical" initialValues={{ owner: name }} onFinish={submit}>
      <Form.Item
        name="owner"
        label={t("name")}
        rules={[{ required: true, whitespace: true, max: 100 }]}
      >
        <Input autoComplete="name" />
      </Form.Item>
      <Button type="primary" htmlType="submit" loading={busy}>
        {saved("save")}
      </Button>
    </Form>
  );
}
