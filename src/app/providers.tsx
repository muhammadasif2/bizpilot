"use client";

import { App, ConfigProvider, theme } from "antd";
import { KeyboardNav } from "@/components/keyboard-nav";

export function Providers(props: { dark: boolean; rtl: boolean; children: React.ReactNode }) {
  // Windows 11 (WinUI 3 / Fluent) surfaces: 4px controls, 8px cards, neutral greys.
  // Table colours are stated outright, so header and hover text stay readable in both themes.
  const table = props.dark
    ? { headerBg: "#262c59", headerColor: "#ffffff", rowHoverBg: "#2a3060" }
    : { headerBg: "#f3f4fb", headerColor: "#1b1d35", rowHoverBg: "#f6f7fd" };
  const surfaces = props.dark
    ? { colorBgContainer: "#1c2147", colorBgElevated: "#232956", colorBorder: "#3a4173" }
    : { colorBgContainer: "#ffffff", colorBgElevated: "#ffffff", colorBorder: "#dfe1ee" };
  return (
    <ConfigProvider
      direction={props.rtl ? "rtl" : "ltr"}
      theme={{
        algorithm: props.dark ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: {
          colorPrimary: props.dark ? "#5b68d6" : "#2b3590",
          borderRadius: 8,
          borderRadiusLG: 12,
          controlHeight: 32,
          fontFamily: "inherit",
          ...surfaces,
        },
        components: { Table: { ...table, headerSplitColor: "transparent", cellPaddingBlock: 10 } },
      }}
    >
      <KeyboardNav />
      <App>{props.children}</App>
    </ConfigProvider>
  );
}
