"use client";

import { MoonOutlined, SunOutlined } from "@ant-design/icons";
import { Button } from "antd";
import { useLocale, useTranslations } from "next-intl";
import { setPreference } from "@/lib/preferences";

export function PreferenceButtons() {
  const locale = useLocale();
  const t = useTranslations("nav");

  async function change(key: "locale" | "theme", value: string) {
    await setPreference(key, value);
    // A full reload: refreshing in place keeps the old theme's styles around.
    window.location.reload();
  }

  return (
    <div className="flex gap-2">
      <Button onClick={() => change("locale", locale === "en" ? "ur" : "en")}>
        {locale === "en" ? "اردو" : "English"}
      </Button>
      <Button
        aria-label={t("theme")}
        icon={
          <>
            <MoonOutlined className="[[data-theme=dark]_&]:!hidden" />
            <SunOutlined className="!hidden [[data-theme=dark]_&]:!inline-block" />
          </>
        }
        onClick={() =>
          change("theme", document.documentElement.dataset.theme === "dark" ? "light" : "dark")
        }
      />
    </div>
  );
}
