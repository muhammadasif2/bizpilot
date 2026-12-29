"use client";

import { Button, Result } from "antd";
import { useTranslations } from "next-intl";

export default function ErrorPage({ reset }: { reset: () => void }) {
  const t = useTranslations("errors");
  return (
    <Result
      status="error"
      title={t("title")}
      extra={<Button onClick={reset}>{t("retry")}</Button>}
    />
  );
}
