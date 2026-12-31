"use client";

import { PrinterOutlined } from "@ant-design/icons";
import { Button, InputNumber, Modal, Select } from "antd";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { v7 as uuidv7 } from "uuid";
import { money, useSubmit } from "@/components/purchasing/shared";
import { returnSaleAction } from "@/modules/sales/actions";
import type { getSale } from "@/modules/sales/service";

type Sale = NonNullable<Awaited<ReturnType<typeof getSale>>>;
type Business = { name: string; phone: string | null };

export function SaleReceipt({
  sale,
  business,
  trusted,
}: {
  sale: Sale;
  business: Business;
  trusted: boolean;
}) {
  const t = useTranslations("sales");
  const [returnId, setReturnId] = useState<string>();
  const [quantities, setQuantities] = useState<Record<string, number | null>>({});
  const [method, setMethod] = useState<"cash" | "bank">("cash");
  const [pending, run] = useSubmit();
  const chosen = Object.entries(quantities).flatMap(([saleItemId, quantity]) =>
    quantity ? [{ saleItemId, quantity }] : [],
  );
  const row = (label: string, value: string | number, bold = false) => (
    <div className={`flex justify-between ${bold ? "text-base font-bold" : ""}`}>
      <span>{label}</span>
      <span>{money(value)}</span>
    </div>
  );

  return (
    <div className="mx-auto flex max-w-md flex-col gap-3">
      <div className="flex gap-2">
        <Link href="/pos" className="me-auto">
          {/* Focused, so Enter starts the next bill. */}
          <Button type="primary" autoFocus>
            {t("newSale")}
          </Button>
        </Link>
        {trusted && (
          <Button
            onClick={() => {
              setQuantities({});
              setReturnId(uuidv7());
            }}
          >
            {t("returnGoods")}
          </Button>
        )}
        <Button icon={<PrinterOutlined />} onClick={() => window.print()}>
          {t("print")}
        </Button>
      </div>

      <section className="receipt card flex flex-col gap-2 p-4 text-sm">
        <div className="text-center">
          <div className="text-lg font-bold">{business.name}</div>
          <div>{business.phone}</div>
          <div>
            SALE-{sale.number} · {sale.date}
          </div>
          {sale.customer && <div>{sale.customer}</div>}
        </div>
        <div className="border-y border-dashed border-(--line) py-2">
          {sale.items.map((item) => (
            <div key={item.id} className="mb-1">
              <div>{item.name}</div>
              <div className="flex justify-between">
                <span>
                  {Number(item.quantity)} × {money(item.unitPrice)}
                </span>
                <span>{money(Number(item.quantity) * Number(item.unitPrice))}</span>
              </div>
            </div>
          ))}
        </div>
        {Number(sale.discount) > 0 && row(t("discount"), sale.discount)}
        {Number(sale.tax) > 0 && row(t("tax"), sale.tax)}
        {row(t("total"), sale.total, true)}
        {row(t("paid"), sale.paid)}
        {Number(sale.total) > Number(sale.paid) &&
          row(t("onCredit"), Number(sale.total) - Number(sale.paid))}
        {sale.returns.map((r) => (
          <div key={r.id}>{row(`SRET-${r.number} (${r.date})`, -Number(r.total))}</div>
        ))}
        <div className="mt-2 text-center">{t("thanks")}</div>
      </section>

      {returnId && (
        <Modal
          open
          title={t("returnGoods")}
          okText={t("save")}
          cancelText={t("cancel")}
          okButtonProps={{ disabled: !chosen.length }}
          confirmLoading={pending}
          onCancel={() => setReturnId(undefined)}
          onOk={() =>
            run(
              () => returnSaleAction({ id: returnId, saleId: sale.id, method, items: chosen }),
              () => setReturnId(undefined),
            )
          }
        >
          {sale.items.map((item) => {
            const left = Number(item.quantity) - Number(item.returned);
            return (
              <div key={item.id} className="mb-2 flex items-center gap-2">
                <span className="flex-1">
                  {item.name} ({t("upTo", { quantity: left })})
                </span>
                <InputNumber
                  aria-label={`${t("quantity")} ${item.name}`}
                  min={0}
                  max={left}
                  disabled={!left}
                  value={quantities[item.id]}
                  onChange={(v) => setQuantities((q) => ({ ...q, [item.id]: v }))}
                />
              </div>
            );
          })}
          <Select
            className="!w-full"
            aria-label={t("refundFrom")}
            value={method}
            onChange={setMethod}
            options={(["cash", "bank"] as const).map((m) => ({
              value: m,
              label: `${t("refundFrom")}: ${t(m)}`,
            }))}
          />
        </Modal>
      )}
    </div>
  );
}
