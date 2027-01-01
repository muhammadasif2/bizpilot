"use client";

import { LockOutlined, MailOutlined } from "@ant-design/icons";
import { App, Button, Form, Input, Typography } from "antd";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { resetPasswordAction } from "@/modules/license/actions";
import { AuthCard } from "./auth-card";

type Values = { email: string; key: string; password: string };

/** The desktop app's "forgot password": no email, a key from the seller instead. */
export function PasswordReset({ machine }: { machine: string }) {
  const t = useTranslations("auth");
  const errors = useTranslations("errors");
  const { message } = App.useApp();
  const router = useRouter();
  const [pending, start] = useTransition();

  const submit = (values: Values) =>
    start(async () => {
      const { error } = await resetPasswordAction(values);
      if (error) {
        return void message.error(error === "NOT_FOUND" ? t("resetNoUser") : errors(error));
      }
      message.success(t("resetDone"));
      router.push("/login");
    });

  return (
    <AuthCard title={t("forgot")} subtitle={t("resetIntro")}>
      <p className="mb-4">
        {t("machine")}:{" "}
        <Typography.Text copyable strong>
          {machine}
        </Typography.Text>
      </p>
      <Form<Values>
        name="password-reset"
        layout="vertical"
        size="large"
        onFinish={submit}
        requiredMark={false}
      >
        <Form.Item name="email" label={t("email")} rules={[{ required: true, type: "email" }]}>
          <Input prefix={<MailOutlined />} autoComplete="email" />
        </Form.Item>
        <Form.Item name="key" label={t("resetKey")} rules={[{ required: true }]}>
          <Input.TextArea rows={3} />
        </Form.Item>
        <Form.Item
          name="password"
          label={t("newPassword")}
          extra={t("passwordHint")}
          rules={[{ required: true, min: 10 }]}
        >
          <Input.Password prefix={<LockOutlined />} autoComplete="new-password" />
        </Form.Item>
        <Button type="primary" htmlType="submit" block loading={pending}>
          {t("changePassword")}
        </Button>
      </Form>
      <div className="mt-4 text-center text-sm">
        <Link href="/login" className="font-semibold !text-[#c96a0b]">
          {t("haveAccount")}
        </Link>
      </div>
    </AuthCard>
  );
}
