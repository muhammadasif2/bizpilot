"use client";

import { WhatsAppOutlined } from "@ant-design/icons";
import { Button } from "antd";
import { useTranslations } from "next-intl";
import { money } from "@/components/purchasing/shared";
import { whatsappLink } from "@/modules/sales/domain";

type Props = { name: string; phone: string | null; due: number; business: string };

/** Opens WhatsApp with a polite reminder typed in. Nothing is sent until the user presses send. */
export function WhatsappButton({ name, phone, due, business }: Props) {
  const t = useTranslations("sales");
  const link = whatsappLink(phone, t("reminder", { name, business, amount: money(due) }));
  return (
    <Button
      icon={<WhatsAppOutlined />}
      href={link ?? undefined}
      target="_blank"
      disabled={!link || due <= 0}
      aria-label={t("remind")}
      title={link ? t("remind") : t("noPhone")}
    />
  );
}
