"use client";

import {
  AppstoreOutlined,
  CalculatorOutlined,
  DollarOutlined,
  HomeOutlined,
  InboxOutlined,
  LineChartOutlined,
  LogoutOutlined,
  SearchOutlined,
  SettingOutlined,
  ShoppingCartOutlined,
  ShoppingOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import { Alert, Avatar, Button, Input } from "antd";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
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
  const locale = useLocale();
  const router = useRouter();

  async function signOut() {
    await authClient.signOut();
    router.push("/login");
    router.refresh();
  }

  // A desktop-style top bar: the menu runs across the window and the page gets the full width.
  return (
    <div className="flex h-screen flex-col overflow-hidden">
      <header className="titlebar shrink-0">
        <div className="topbar flex items-center gap-3 px-4 py-2">
          <div className="max-w-44 border-e border-white/20 pe-4">
            <div className="text-lg leading-tight font-bold">
              Biz<span className="text-[#ffa73d]">Pilot</span>
            </div>
            <div className="truncate text-xs text-white/70">{businessName}</div>
          </div>
          <h1 className="truncate text-xl font-semibold">
            {t(NAV.find((n) => under(pathname, n.href))?.key ?? "dashboard")}
          </h1>
          <div className="me-auto truncate ps-2 text-2xl font-bold" suppressHydrationWarning>
            {pathname === "/pos" &&
              new Intl.DateTimeFormat(locale === "ur" ? "ur-PK" : "en-GB", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
                timeZone: "Asia/Karachi",
              }).format(new Date())}
          </div>
          <Input.Search
            className="!w-52 xl:!w-72"
            prefix={<SearchOutlined />}
            placeholder={t("search")}
            allowClear
            onSearch={(q) => router.push(`/inventory?q=${encodeURIComponent(q)}`)}
          />
          <PreferenceButtons />
          <div className="flex items-center gap-2 border-s border-white/20 ps-3">
            <Avatar>{userName.charAt(0).toUpperCase()}</Avatar>
            <div className="hidden max-w-32 xl:block">
              <div className="truncate text-sm leading-tight font-medium">{userName}</div>
              <div className="text-xs text-white/70">{roleName}</div>
            </div>
            <Button
              type="text"
              className="!text-white"
              aria-label={t("signOut")}
              icon={<LogoutOutlined />}
              onClick={signOut}
            />
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-2">
          {NAV.filter(
            (n) =>
              (canPurchase || !PURCHASING.includes(n.key)) &&
              (canSell || !SELLING.includes(n.key)) &&
              (canFinance || !FINANCE.includes(n.key)),
          ).map((item) => {
            const base =
              "flex h-14 min-w-22 shrink-0 flex-col items-center justify-center gap-1 rounded-xl px-3";
            const active = under(pathname, item.href);
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`${base} !text-white ${active ? "bg-gradient-to-b from-[#f29a2e] to-[#d97610] font-semibold" : "hover:bg-white/10"}`}
              >
                <span className="text-xl leading-none">{item.icon}</span>
                <span className="text-xs whitespace-nowrap">{t(item.key)}</span>
              </Link>
            );
          })}
        </nav>
      </header>
      <main className="min-h-0 flex-1 overflow-auto bg-(--layer) p-4">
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
  );
}
