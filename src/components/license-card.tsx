"use client";

import { App, Button, Input, Typography } from "antd";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { activateAction } from "@/modules/license/actions";
import type { LicenseStatus } from "@/modules/license/domain";

export function LicenseCard({ status, machine }: { status: LicenseStatus; machine: string }) {
  const t = useTranslations("license");
  const errors = useTranslations("errors");
  const { message } = App.useApp();
  const [key, setKey] = useState("");
  const [pending, start] = useTransition();

  return (
    <div className="card mt-4 max-w-xl p-6">
      <h2 className="mb-2 font-medium">{t("title")}</h2>
      <p>
        {t(status.daysLeft ? `${status.state}Days` : status.state, { days: status.daysLeft ?? 0 })}
      </p>
      <p className="my-3">
        {t("machine")}:{" "}
        <Typography.Text copyable strong>
          {machine}
        </Typography.Text>
      </p>
      <Input.TextArea
        rows={3}
        aria-label={t("key")}
        placeholder={t("key")}
        value={key}
        onChange={(e) => setKey(e.target.value)}
      />
      <Button
        className="mt-3"
        type="primary"
        loading={pending}
        disabled={!key.trim()}
        onClick={() =>
          start(async () => {
            const { error } = await activateAction(key);
            if (error) return void message.error(errors(error));
            message.success(t("activated"));
            setKey("");
          })
        }
      >
        {t("activate")}
      </Button>
    </div>
  );
}
