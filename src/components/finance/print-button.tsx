"use client";

import { PrinterOutlined } from "@ant-design/icons";
import { Button } from "antd";

export function PrintButton({ label }: { label: string }) {
  return (
    <Button icon={<PrinterOutlined />} onClick={() => window.print()}>
      {label}
    </Button>
  );
}
