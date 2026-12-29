"use client";

import { Tag } from "antd";
import { useTranslations } from "next-intl";
import { stockStatus } from "@/modules/inventory/domain";

const COLOR = { in: "success", low: "warning", out: "error" } as const;

export function StatusTag({ quantity, minStock }: { quantity: string; minStock: string }) {
  const t = useTranslations("inventory");
  const status = stockStatus(quantity, minStock);
  return <Tag color={COLOR[status]}>{t(status)}</Tag>;
}
