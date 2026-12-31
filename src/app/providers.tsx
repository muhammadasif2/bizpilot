"use client";

import { App, ConfigProvider, theme } from "antd";
import { KeyboardNav } from "@/components/keyboard-nav";

export function Providers(props: { dark: boolean; rtl: boolean; children: React.ReactNode }) {
  // Windows 11 (WinUI 3 / Fluent) surfaces: 4px controls, 8px cards, neutral greys.
  // Table colours are stated outright, so header and hover text stay readable in both themes.
  const table = props.dark
    ? { headerBg: "#323232", headerColor: "#ffffff", rowHoverBg: "#383838" }
    : { headerBg: "#f9f9f9", headerColor: "#1b1b1b", rowHoverBg: "#f5f5f5" };
  const surfaces = props.dark
    ? { colorBgContainer: "#2d2d2d", colorBgElevated: "#2c2c2c", colorBorder: "#404040" }
    : { colorBgContainer: "#ffffff", colorBgElevated: "#f9f9f9", colorBorder: "#e5e5e5" };
  return (
    <ConfigProvider
      direction={props.rtl ? "rtl" : "ltr"}
      theme={{
        algorithm: props.dark ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: {
          colorPrimary: "#7c6cf2",
          borderRadius: 4,
          borderRadiusLG: 8,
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
