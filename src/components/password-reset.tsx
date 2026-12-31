"use client";

import { App, Button, Form, Input, Typography } from "antd";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { resetPasswordAction } from "@/modules/license/actions";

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
    <div className="card w-[400px] max-w-full p-8">
      <h1 className="mb-3 text-xl font-semibold">{t("forgot")}</h1>
      <p className="mb-3">{t("resetIntro")}</p>
      <p className="mb-4">
        {t("machine")}:{" "}
        <Typography.Text copyable strong>
          {machine}
        </Typography.Text>
      </p>
      <Form<Values> name="password-reset" layout="vertical" onFinish={submit} requiredMark={false}>
        <Form.Item name="email" label={t("email")} rules={[{ required: true, type: "email" }]}>
          <Input autoComplete="email" />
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
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Button type="primary" htmlType="submit" block loading={pending}>
          {t("changePassword")}
        </Button>
      </Form>
      <div className="mt-4 text-sm">
        <Link href="/login">{t("haveAccount")}</Link>
      </div>
    </div>
  );
}
