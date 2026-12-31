"use client";

import {
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  PlusOutlined,
  SwapOutlined,
  UploadOutlined,
} from "@ant-design/icons";
import {
  App,
  Avatar,
  Button,
  Dropdown,
  Empty,
  Input,
  Popconfirm,
  Select,
  Space,
  Table,
} from "antd";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { deleteProductAction } from "@/modules/inventory/actions";
import type { StockRow } from "@/modules/inventory/service";
import { StatusTag } from "./status-tag";
import { StockModal } from "./stock-modal";

type Props = {
  rows: StockRow[];
  total: number;
  pageSize: number;
  categories: { id: string; name: string }[];
  value: string | null;
  canManage: boolean;
  canMove: boolean;
};

export function InventoryTable(props: Props) {
  const t = useTranslations("inventory");
  const errors = useTranslations("errors");
  const router = useRouter();
  const params = useSearchParams();
  const { message, modal } = App.useApp();
  const [moving, setMoving] = useState<StockRow>();

  // Filters live in the URL, so the back button and links keep them.
  function filter(key: string, value?: string) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    router.push(`/inventory?${next}`);
  }

  async function remove(productId: string, writeOff = false) {
    const result = await deleteProductAction(productId, writeOff);
    if (result.error === "HAS_STOCK" && props.canMove) {
      modal.confirm({
        title: t("writeOffTitle"),
        content: t("writeOffText"),
        okText: t("writeOffOk"),
        okButtonProps: { danger: true },
        cancelText: t("cancel"),
        onOk: () => remove(productId, true),
      });
    } else if (result.error) message.error(errors(result.error));
  }

  return (
    <section className="card p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="font-medium">{t("title")}</h2>
        {props.value !== null && (
          <span className="text-sm text-(--muted)">
            {t("value", { value: Number(props.value).toLocaleString("en-PK") })}
          </span>
        )}
        <Space className="ms-auto" wrap>
          {props.canManage && (
            <Link href="/inventory/lists">
              <Button>{t("lists")}</Button>
            </Link>
          )}
          {props.canMove && <Link href="/inventory/history">{t("history")}</Link>}
          {props.canManage && (
            <>
              <Button icon={<UploadOutlined />} href="/inventory/import">
                {t("import")}
              </Button>
              <Dropdown
                menu={{
                  items: ["xlsx", "csv"].map((f) => ({
                    key: f,
                    label: <a href={`/api/products/export.${f}`}>{f.toUpperCase()}</a>,
                  })),
                }}
              >
                <Button icon={<DownloadOutlined />}>{t("export")}</Button>
              </Dropdown>
              <Link href="/inventory/new">
                <Button type="primary" icon={<PlusOutlined />}>
                  {t("add")}
                </Button>
              </Link>
            </>
          )}
        </Space>
      </div>
      <div className="mb-3 flex flex-wrap gap-2">
        <Input.Search
          key={params.get("q")}
          className="!w-72"
          placeholder={t("search")}
          defaultValue={params.get("q") ?? ""}
          allowClear
          onSearch={(q) => filter("q", q)}
        />
        <Select
          className="w-52"
          value={params.get("category") ?? ""}
          onChange={(v) => filter("category", v)}
          options={[
            { value: "", label: t("allCategories") },
            ...props.categories.map((c) => ({ value: c.id, label: c.name })),
          ]}
        />
        <Select
          className="w-44"
          value={params.get("status") ?? ""}
          onChange={(v) => filter("status", v)}
          options={[
            { value: "", label: t("allStatuses") },
            ...(["in", "low", "out"] as const).map((s) => ({ value: s, label: t(s) })),
          ]}
        />
      </div>
      <Table<StockRow>
        rowKey="variantId"
        dataSource={props.rows}
        scroll={{ x: "max-content" }}
        locale={{ emptyText: <Empty description={t("empty")} /> }}
        pagination={{
          current: Number(params.get("page") ?? 1),
          total: props.total,
          pageSize: props.pageSize,
          hideOnSinglePage: true,
          showSizeChanger: false,
          onChange: (page) => filter("page", String(page)),
        }}
        columns={[
          {
            title: t("name"),
            render: (_, r) => (
              <Space>
                <Avatar shape="square" src={r.hasImage ? `/api/images/${r.productId}` : undefined}>
                  {r.name.charAt(0)}
                </Avatar>
                <span>
                  {r.name}
                  {r.variant && <span className="text-(--muted)"> · {r.variant}</span>}
                </span>
              </Space>
            ),
          },
          { title: t("sku"), dataIndex: "sku" },
          { title: t("category"), dataIndex: "category" },
          { title: t("salePrice"), render: (_, r) => Number(r.salePrice).toLocaleString("en-PK") },
          { title: t("quantity"), render: (_, r) => `${Number(r.quantity)} ${r.unit}` },
          { title: t("status"), render: (_, r) => <StatusTag {...r} /> },
          {
            title: t("actions"),
            fixed: "right",
            render: (_, r) => (
              <Space>
                {props.canMove && (
                  <Button
                    aria-label={t("adjust")}
                    title={t("adjust")}
                    icon={<SwapOutlined />}
                    onClick={() => setMoving(r)}
                  />
                )}
                {props.canManage && (
                  <>
                    <Link href={`/inventory/${r.productId}`}>
                      <Button aria-label={t("edit")} title={t("edit")} icon={<EditOutlined />} />
                    </Link>
                    <Popconfirm
                      title={t("deleteConfirm")}
                      okText={t("delete")}
                      cancelText={t("cancel")}
                      onConfirm={() => remove(r.productId)}
                    >
                      <Button danger aria-label={t("delete")} icon={<DeleteOutlined />} />
                    </Popconfirm>
                  </>
                )}
              </Space>
            ),
          },
        ]}
      />
      {moving && <StockModal row={moving} onClose={() => setMoving(undefined)} />}
    </section>
  );
}
