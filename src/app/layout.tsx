import { AntdRegistry } from "@ant-design/nextjs-registry";
import type { Metadata } from "next";
import { Noto_Naskh_Arabic } from "next/font/google";
import { cookies } from "next/headers";
import { NextIntlClientProvider } from "next-intl";
import { getLocale } from "next-intl/server";
import "./globals.css";
import { Providers } from "./providers";

const urdu = Noto_Naskh_Arabic({ subsets: ["arabic"], variable: "--font-urdu" });

export const metadata: Metadata = {
  title: "BizPilot",
  description: "Smart inventory and business manager",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const rtl = locale === "ur";
  const dark = (await cookies()).get("theme")?.value === "dark";
  return (
    <html
      lang={locale}
      dir={rtl ? "rtl" : "ltr"}
      data-theme={dark ? "dark" : "light"}
      data-desktop={process.env.APP_MODE === "desktop" || undefined}
      data-mac={(process.env.APP_MODE === "desktop" && process.platform === "darwin") || undefined}
      className={urdu.variable}
    >
      <body>
        <NextIntlClientProvider>
          <AntdRegistry layer>
            <Providers dark={dark} rtl={rtl}>
              {children}
            </Providers>
          </AntdRegistry>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
