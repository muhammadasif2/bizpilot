"use client";

import { App, ConfigProvider, theme } from "antd";

export function Providers(props: { dark: boolean; rtl: boolean; children: React.ReactNode }) {
  // Table colours are stated outright, so header and hover text stay readable in both themes.
  const table = props.dark
    ? { headerBg: "#20212d", headerColor: "#e8e9f1", rowHoverBg: "#242536" }
    : { headerBg: "#f6f6fa", headerColor: "#4a4e66", rowHoverBg: "#f3f2fe" };
  return (
    <ConfigProvider
      direction={props.rtl ? "rtl" : "ltr"}
      theme={{
        algorithm: props.dark ? theme.darkAlgorithm : theme.defaultAlgorithm,
        token: { colorPrimary: "#7c6cf2", borderRadius: 6, fontFamily: "inherit" },
        components: { Table: { ...table, headerSplitColor: "transparent", cellPaddingBlock: 10 } },
      }}
    >
      <App>{props.children}</App>
    </ConfigProvider>
  );
}
