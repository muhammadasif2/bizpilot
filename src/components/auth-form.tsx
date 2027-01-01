"use client";

import { LockOutlined, MailOutlined, UserOutlined } from "@ant-design/icons";
import { Alert, Button, Checkbox, Form, Input } from "antd";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { AuthCard } from "./auth-card";

type Mode = "login" | "register" | "forgot" | "reset";
type Values = { name: string; email: string; password: string; remember?: boolean };

type Props = { mode: Mode; localMail: boolean; desktop: boolean };

export function AuthForm({ mode, localMail, desktop }: Props) {
  const t = useTranslations("auth");
  const router = useRouter();
  const token = useSearchParams().get("token");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
    mail?: boolean;
  }>();

  const [form] = Form.useForm<Values>();
  const typed: string = Form.useWatch("password", form) ?? "";
  // One bar each for: long enough, both cases, a number, a symbol.
  const strength = [
    typed.length >= 10,
    /[a-z]/.test(typed) && /[A-Z]/.test(typed),
    /\d/.test(typed),
    /[^A-Za-z0-9]/.test(typed),
  ].filter(Boolean).length;

  function call({ name, email, password, remember: rememberMe }: Values) {
    if (mode === "login")
      return authClient.signIn.email({ email, password, rememberMe, callbackURL: "/dashboard" });
    if (mode === "register")
      return authClient.signUp.email({ name, email, password, callbackURL: "/onboarding" });
    if (mode === "forgot")
      return authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    return authClient.resetPassword({ newPassword: password, token: token! });
  }

  async function submit(values: Values) {
    setBusy(true);
    setNotice(undefined);
    const { error } = await call(values);
    setBusy(false);
    if (error) {
      const text =
        error.status === 429
          ? t("tooMany")
          : error.code === "EMAIL_NOT_VERIFIED"
            ? t("unverified")
            : mode === "login"
              ? t("invalid")
              : mode === "reset"
                ? t("badLink")
                : t("failed");
      return setNotice({ type: "error", text, mail: error.code === "EMAIL_NOT_VERIFIED" });
    }
    if (mode === "login") return router.push("/dashboard");
    if (mode === "register" && desktop) return router.push("/onboarding");
    const done = { register: "checkEmail", forgot: "resetSent", reset: "resetDone" } as const;
    setNotice({ type: "success", text: t(done[mode]), mail: mode !== "reset" });
  }

  const title = { login: "login", register: "register", forgot: "forgot", reset: "reset" } as const;
  const heading = {
    login: "welcome",
    register: "create",
    forgot: "forgot",
    reset: "reset",
  } as const;
  const link = "font-semibold !text-[#c96a0b]";

  return (
    <AuthCard
      title={t(heading[mode])}
      subtitle={
        mode === "login" ? (
          <Link href="/register" className={link}>
            {t("noAccount")}
          </Link>
        ) : (
          <Link href="/login" className={link}>
            {t("haveAccount")}
          </Link>
        )
      }
    >
      {notice && <Alert type={notice.type} title={notice.text} className="!mb-4" showIcon />}
      {localMail && notice?.mail && (
        <Alert type="warning" title={t("localMail")} className="!mb-4" />
      )}
      {mode === "reset" && !token ? (
        <Alert type="error" title={t("badLink")} />
      ) : (
        <Form
          form={form}
          layout="vertical"
          size="large"
          initialValues={{ remember: true }}
          onFinish={submit}
          requiredMark={false}
        >
          {mode === "register" && (
            <Form.Item name="name" label={t("name")} rules={[{ required: true }]}>
              <Input prefix={<UserOutlined />} autoComplete="name" />
            </Form.Item>
          )}
          {mode !== "reset" && (
            <Form.Item name="email" label={t("email")} rules={[{ required: true, type: "email" }]}>
              <Input prefix={<MailOutlined />} autoComplete="email" />
            </Form.Item>
          )}
          {mode !== "forgot" && (
            <Form.Item
              name="password"
              label={t("password")}
              extra={
                mode === "login" ? undefined : (
                  <>
                    <div className="my-2 flex gap-1.5" aria-hidden>
                      {[1, 2, 3, 4].map((bar) => (
                        <span
                          key={bar}
                          className={`h-1 flex-1 rounded-full ${bar <= strength ? "bg-(--good)" : "bg-(--line)"}`}
                        />
                      ))}
                    </div>
                    {t("passwordHint")}
                  </>
                )
              }
              rules={[{ required: true, min: mode === "login" ? 1 : 10 }]}
            >
              <Input.Password
                prefix={<LockOutlined />}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
              />
            </Form.Item>
          )}
          {mode === "login" && (
            <div className="mb-4 flex items-center justify-between text-sm">
              <Form.Item name="remember" valuePropName="checked" noStyle>
                <Checkbox>{t("remember")}</Checkbox>
              </Form.Item>
              <Link href="/forgot-password" className={link}>
                {t("forgot")}
              </Link>
            </div>
          )}
          <Button type="primary" htmlType="submit" block loading={busy}>
            {t(mode === "forgot" ? "sendLink" : title[mode])}
          </Button>
        </Form>
      )}
    </AuthCard>
  );
}
