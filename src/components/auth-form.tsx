"use client";

import { Alert, Button, Form, Input } from "antd";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

type Mode = "login" | "register" | "forgot" | "reset";
type Values = { name: string; email: string; password: string };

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

  function call({ name, email, password }: Values) {
    if (mode === "login")
      return authClient.signIn.email({ email, password, callbackURL: "/dashboard" });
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

  return (
    <div className="card w-[400px] max-w-full p-8">
      <h1 className="mb-6 text-xl font-semibold">{t(title[mode])}</h1>
      {notice && <Alert type={notice.type} title={notice.text} className="!mb-4" showIcon />}
      {localMail && notice?.mail && (
        <Alert type="warning" title={t("localMail")} className="!mb-4" />
      )}
      {mode === "reset" && !token ? (
        <Alert type="error" title={t("badLink")} />
      ) : (
        <Form layout="vertical" onFinish={submit} requiredMark={false}>
          {mode === "register" && (
            <Form.Item name="name" label={t("name")} rules={[{ required: true }]}>
              <Input autoComplete="name" />
            </Form.Item>
          )}
          {mode !== "reset" && (
            <Form.Item name="email" label={t("email")} rules={[{ required: true, type: "email" }]}>
              <Input autoComplete="email" />
            </Form.Item>
          )}
          {mode !== "forgot" && (
            <Form.Item
              name="password"
              label={t("password")}
              extra={mode === "login" ? undefined : t("passwordHint")}
              rules={[{ required: true, min: mode === "login" ? 1 : 10 }]}
            >
              <Input.Password
                autoComplete={mode === "login" ? "current-password" : "new-password"}
              />
            </Form.Item>
          )}
          <Button type="primary" htmlType="submit" block loading={busy}>
            {t(mode === "forgot" ? "sendLink" : title[mode])}
          </Button>
        </Form>
      )}
      <div className="mt-4 flex flex-col gap-1 text-sm">
        {mode === "login" && !desktop && <Link href="/forgot-password">{t("forgot")}</Link>}
        {mode === "login" && <Link href="/register">{t("noAccount")}</Link>}
        {mode !== "login" && <Link href="/login">{t("haveAccount")}</Link>}
      </div>
    </div>
  );
}
