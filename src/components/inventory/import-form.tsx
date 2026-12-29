"use client";

import { DownloadOutlined, UploadOutlined } from "@ant-design/icons";
import { Alert, Button, Space, Upload } from "antd";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { importAction } from "@/modules/inventory/actions";

type Result = Awaited<ReturnType<typeof importAction>>;

export function ImportForm() {
  const t = useTranslations("inventory");
  const errors = useTranslations("errors");
  const [result, setResult] = useState<Result>();
  const [pending, start] = useTransition();

  function upload(file: File) {
    const data = new FormData();
    data.set("file", file);
    start(async () => setResult(await importAction(data)));
    return false;
  }

  const rowText = (row: number, reason: "INVALID" | "DUPLICATE") =>
    t(reason === "INVALID" ? "rowInvalid" : "rowDuplicate", { row });

  return (
    <section className="card max-w-2xl p-6">
      <h2 className="mb-2 font-medium">{t("import")}</h2>
      <p className="mb-4 text-(--muted)">{t("importHelp")}</p>
      <Space wrap>
        <Button icon={<DownloadOutlined />} href="/api/products/template.xlsx">
          {t("template")}
        </Button>
        <Upload accept=".xlsx,.csv" showUploadList={false} beforeUpload={upload}>
          <Button type="primary" icon={<UploadOutlined />} loading={pending}>
            {t("chooseFile")}
          </Button>
        </Upload>
        <Link href="/inventory">{t("title")}</Link>
      </Space>
      {result?.error !== undefined && (
        <Alert
          className="!mt-4"
          type="error"
          title={errors(result.error)}
          description={result.row ? rowText(result.row, "DUPLICATE") : undefined}
        />
      )}
      {result?.data?.errors.length ? (
        <Alert
          className="!mt-4"
          type="error"
          title={result.data.errors.slice(0, 20).map((e) => (
            <div key={e.row}>{rowText(e.row, e.reason)}</div>
          ))}
        />
      ) : (
        result?.data && (
          <Alert
            className="!mt-4"
            type="success"
            title={t("imported", { count: result.data.imported })}
          />
        )
      )}
    </section>
  );
}
