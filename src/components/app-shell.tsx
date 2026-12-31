"use client";

import {
  AppstoreOutlined,
  BellOutlined,
  CalculatorOutlined,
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
import { Alert, Avatar, Button, Drawer, Input } from "antd";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import { PreferenceButtons } from "./preference-buttons";

const NAV = [
  { key: "dashboard", href: "/dashboard", icon: <HomeOutlined /> },
  { key: "sales", href: "/pos", icon: <ShoppingCartOutlined /> },
  { key: "customers", href: "/customers", icon: <TeamOutlined /> },
  { key: "inventory", href: "/inventory", icon: <AppstoreOutlined /> },
  { key: "suppliers", href: "/suppliers", icon: <InboxOutlined /> },
  { key: "purchases", href: "/purchases", icon: <ShoppingOutlined /> },
  { key: "closing", href: "/closing", icon: <CalculatorOutlined /> },
  { key: "expenses", href: "/expenses", icon: <DollarOutlined /> },
  { key: "reports", href: "/reports", icon: <LineChartOutlined /> },
  { key: "settings", href: "/settings", icon: <SettingOutlined /> },
] as const;

const PURCHASING: string[] = ["suppliers", "purchases"];
const SELLING: string[] = ["sales", "customers"];
const FINANCE: string[] = ["closing", "expenses", "reports"];
// Sales history and receipts belong to the sales item too.
const under = (pathname: string, href: string) =>
  pathname.startsWith(href) || (href === "/pos" && pathname.startsWith("/sales"));

type Props = {
  userName: string;
  roleName: string;
  businessName: string;
  canPurchase: boolean;
  canSell: boolean;
  canFinance: boolean;
  license: { state: "licensed" | "trial" | "expired"; daysLeft?: number };
  children: React.ReactNode;
};

export function AppShell({
  userName,
  roleName,
  businessName,
  canPurchase,
  canSell,
  canFinance,
  license,
  children,
}: Props) {
  const t = useTranslations("nav");
  const tl = useTranslations("license");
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
        {NAV.filter(
          (n) =>
            (canPurchase || !PURCHASING.includes(n.key)) &&
            (canSell || !SELLING.includes(n.key)) &&
            (canFinance || !FINANCE.includes(n.key)),
        ).map((item) => {
          const base = "relative flex h-9 items-center gap-3 rounded px-3";
          const active = under(pathname, item.href);
          return (
            <Link
              key={item.key}
              href={item.href}
              onClick={() => setOpen(false)}
              aria-current={active ? "page" : undefined}
              className={`${base} !text-(--text) ${active ? "bg-(--hover) font-semibold before:absolute before:inset-y-2.5 before:start-0 before:w-[3px] before:rounded-full before:bg-[#7c6cf2]" : "hover:bg-(--hover)"}`}
            >
              {item.icon}
              <span className="flex-1">{t(item.key)}</span>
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
      <aside className="hidden w-[220px] shrink-0 p-2 lg:block">{sidebar}</aside>
      <Drawer open={open} onClose={() => setOpen(false)} placement="left" size={260}>
        {sidebar}
      </Drawer>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="titlebar flex shrink-0 items-center gap-3 px-4 py-2">
          <Button
            className="lg:!hidden"
            aria-label={t("menu")}
            icon={<MenuOutlined />}
            onClick={() => setOpen(true)}
          />
          <h1 className="me-auto truncate text-xl font-semibold">
            {t(NAV.find((n) => under(pathname, n.href))?.key ?? "dashboard")}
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
        <main className="flex-1 overflow-auto rounded-ss-lg border-s border-t border-(--line) bg-(--layer) p-4">
          {license.state !== "licensed" && (
            <Alert
              className="!mb-4"
              showIcon
              type={license.state === "expired" ? "error" : "info"}
              title={tl(license.daysLeft ? "trialDays" : "expired", {
                days: license.daysLeft ?? 0,
              })}
              action={<Link href="/settings">{tl("activate")}</Link>}
            />
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
