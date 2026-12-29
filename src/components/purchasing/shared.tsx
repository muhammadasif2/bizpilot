"use client";

import { App } from "antd";
import { useTranslations } from "next-intl";
import { useTransition } from "react";

export const money = (value: string | number) =>
  Number(value).toLocaleString("en-PK", { maximumFractionDigits: 2 });

export const today = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());

/** Runs a server action, showing its error or "Saved". */
export function useSubmit() {
  const t = useTranslations("purchasing");
  const errors = useTranslations("errors");
  const { message } = App.useApp();
  const [pending, start] = useTransition();
  function run(action: () => Promise<{ error?: string }>, done?: () => void) {
    start(async () => {
      const { error } = await action();
      if (error) return void message.error(errors(error));
      message.success(t("saved"));
      done?.();
    });
  }
  return [pending, run] as const;
}
