"use client";

import {
  AppstoreOutlined,
  BellOutlined,
  DollarOutlined,
  HomeOutlined,
  InboxOutlined,
  LineChartOutlined,
  LogoutOutlined,
  MenuOutlined,
  SearchOutlined,
  SettingOutlined,
  ShoppingCartOutlined,
  ShoppingOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import { Avatar, Button, Drawer, Input, Tag } from "antd";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { PreferenceButtons } from "./preference-buttons";

// Items without an href belong to later phases, so they are listed last.
const NAV = [
  { key: "dashboard", href: "/dashboard", icon: <HomeOutlined /> },
  { key: "inventory", href: "/inventory", icon: <AppstoreOutlined /> },
  { key: "suppliers", href: "/suppliers", icon: <InboxOutlined /> },
  { key: "purchases", href: "/purchases", icon: <ShoppingOutlined /> },
  { key: "settings", href: "/settings", icon: <SettingOutlined /> },
  { key: "sales", icon: <ShoppingCartOutlined /> },
  { key: "customers", icon: <TeamOutlined /> },
  { key: "cashflow", icon: <DollarOutlined /> },
  { key: "reports", icon: <LineChartOutlined /> },
] as const;

const PURCHASING: string[] = ["suppliers", "purchases"];

type Props = {
  userName: string;
  roleName: string;
  businessName: string;
  canPurchase: boolean;
  children: React.ReactNode;
};

export function AppShell({ userName, roleName, businessName, canPurchase, children }: Props) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function signOut() {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }

  const sidebar = (
    <div className="flex h-full flex-col gap-1">
      <div className="traffic-space" />
      <div className="px-3 pb-4">
        <div className="text-lg font-bold text-[#7c6cf2]">BizPilot</div>
        <div className="truncate text-xs text-(--muted)">{businessName}</div>
      </div>
      <nav className="flex flex-1 flex-col gap-1">
        {NAV.filter((n) => canPurchase || !PURCHASING.includes(n.key)).map((item) => {
          const label = (
            <>
              {item.icon}
              <span className="flex-1">{t(item.key)}</span>
            </>
          );
          const base = "relative flex items-center gap-3 rounded-md px-3 py-1.5";
          if (!("href" in item))
            return (
              <span key={item.key} aria-disabled className={`${base} text-(--muted) opacity-60`}>
                {label}
                <Tag>{t("soon")}</Tag>
              </span>
            );
          const active = pathname.startsWith(item.href);
          return (
            <Link
              key={item.key}
              href={item.href}
              onClick={() => setOpen(false)}
              aria-current={active ? "page" : undefined}
              className={`${base} !text-(--text) ${active ? "bg-[#7c6cf2]/10 font-semibold before:absolute before:inset-y-2 before:start-0 before:w-[3px] before:rounded-full before:bg-[#7c6cf2]" : "hover:bg-[#7c6cf2]/5"}`}
            >
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="card flex items-center gap-2 p-2">
        <Avatar>{userName.charAt(0).toUpperCase()}</Avatar>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium">{userName}</div>
          <div className="text-xs text-(--muted)">{roleName}</div>
        </div>
        <Button type="text" aria-label={t("signOut")} icon={<LogoutOutlined />} onClick={signOut} />
      </div>
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden">
      <aside className="hidden w-[220px] shrink-0 border-e border-(--line) p-3 lg:block">
        {sidebar}
      </aside>
      <Drawer open={open} onClose={() => setOpen(false)} placement="left" size={260}>
        {sidebar}
      </Drawer>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="titlebar flex shrink-0 items-center gap-3 border-b border-(--line) bg-(--card) px-4 py-2.5">
          <Button
            className="lg:!hidden"
            aria-label={t("menu")}
            icon={<MenuOutlined />}
            onClick={() => setOpen(true)}
          />
          <h1 className="me-auto truncate text-base font-semibold">
            {t(NAV.find((n) => "href" in n && pathname.startsWith(n.href))?.key ?? "dashboard")}
          </h1>
          <Input.Search
            className="!w-72"
            prefix={<SearchOutlined />}
            placeholder={t("search")}
            allowClear
            onSearch={(q) => router.push(`/inventory?q=${encodeURIComponent(q)}`)}
          />
          <Button aria-label={t("notifications")} icon={<BellOutlined />} disabled />
          <PreferenceButtons />
        </header>
        <main className="flex-1 overflow-auto p-4">{children}</main>
      </div>
    </div>
  );
}
