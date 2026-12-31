"use client";

import { DeleteOutlined, UserAddOutlined } from "@ant-design/icons";
import { App, Button, Empty, Input, InputNumber, Select, Table, type InputRef } from "antd";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { v7 as uuidv7 } from "uuid";
import { money, useSubmit } from "@/components/purchasing/shared";
import { createSaleAction } from "@/modules/sales/actions";
import { saleTotals } from "@/modules/sales/domain";
import { CustomerModal } from "./customer-modal";

export type PosProduct = {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  price: number;
  stock: number;
  unit: string;
};
type Customer = { id: string; name: string; due: number };
type Line = PosProduct & { quantity: number };

type Props = { products: PosProduct[]; customers: Customer[]; trusted: boolean };

export function Pos({ products, customers, trusted }: Props) {
  const t = useTranslations("sales");
  const router = useRouter();
  const { message } = App.useApp();
  const search = useRef<InputRef>(null);
  const [saleId] = useState(() => uuidv7()); // one id per bill, so it is saved once
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState(0); // the highlighted row under the search box
  const [lines, setLines] = useState<Line[]>([]);
  const [customerId, setCustomerId] = useState<string>();
  const [discount, setDiscount] = useState<number | null>(null);
  const [taxRate, setTaxRate] = useState<number | null>(null);
  const [paid, setPaid] = useState<number | null>(null); // empty means paid in full
  const [method, setMethod] = useState<"cash" | "bank">("cash");
  const [adding, setAdding] = useState(false);
  const [pending, run] = useSubmit();

  const totals = saleTotals(
    lines.map((l) => ({ quantity: l.quantity, unitPrice: l.price })),
    discount ?? 0,
    taxRate ?? 0,
  );
  const total = totals.total.toNumber();
  const balance = total - (paid ?? total);

  const q = query.trim().toLowerCase();
  const matches = q
    ? products
        .filter((p) => `${p.name} ${p.sku} ${p.barcode ?? ""}`.toLowerCase().includes(q))
        .slice(0, 8)
    : [];

  function add(product: PosProduct) {
    setLines((current) =>
      current.some((l) => l.id === product.id)
        ? current.map((l) => (l.id === product.id ? { ...l, quantity: l.quantity + 1 } : l))
        : [...current, { ...product, quantity: 1 }],
    );
    setQuery("");
    setPicked(0);
    search.current?.focus();
  }
  const change = (id: string, values: Partial<Line>) =>
    setLines((current) => current.map((l) => (l.id === id ? { ...l, ...values } : l)));

  /** A scanner types the code and presses Enter: an exact code wins over a name match. */
  function enter() {
    const exact = products.find((p) => p.barcode?.toLowerCase() === q || p.sku.toLowerCase() === q);
    // A long number is a barcode: never guess another product from part of it.
    const product = exact ?? (/^\d{6,}$/.test(q) ? undefined : matches[picked]);
    // Nothing typed: the bill is complete, go to the money. Enter again saves it.
    if (!q) {
      if (lines.length) document.querySelector<HTMLElement>("[data-enter-save]")?.focus();
      return;
    }
    if (product) return add(product);
    // Say so and empty the box, or the next scan is typed onto the end of this one.
    message.warning(`${t("noMatch")} (${query.trim()})`);
    setQuery("");
    setPicked(0);
  }

  function arrows(event: React.KeyboardEvent) {
    const step = event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (!step || !matches.length) return;
    event.preventDefault(); // keep the cursor where it is in the box
    const next = (picked + step + matches.length) % matches.length;
    setPicked(next);
    document.getElementById(`match-${next}`)?.scrollIntoView({ block: "nearest" });
  }

  function save() {
    if (!lines.length || pending) return;
    run(
      () =>
        createSaleAction({
          id: saleId,
          customerId,
          items: lines.map((l) => ({ variantId: l.id, quantity: l.quantity, unitPrice: l.price })),
          discount: discount ?? 0,
          taxRate: taxRate ?? 0,
          paid: paid ?? total,
          method,
        }),
      () => router.push(`/sales/${saleId}`),
    );
  }

  // F2 jumps to the search box, F9 saves the bill.
  useEffect(() => {
    function keys(event: KeyboardEvent) {
      if (event.key === "F2") search.current?.focus();
      else if (event.key === "F9") save();
      else return;
      event.preventDefault();
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  });

  return (
    <div data-keys className="grid gap-4 xl:grid-cols-[1fr_20rem]">
      <section className="card p-4">
        <div className="relative mb-3 flex gap-2">
          <Input
            ref={search}
            autoFocus
            size="large"
            aria-label={t("scan")}
            placeholder={t("scan")}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPicked(0);
            }}
            onKeyDown={arrows}
            data-own={q ? "all" : "enter"}
            onPressEnter={enter}
          />
          <Link href="/sales">
            <Button size="large">{t("history")}</Button>
          </Link>
          {q && (
            <div className="card absolute inset-x-0 top-full z-10 mt-1 max-h-80 overflow-auto p-1">
              {matches.map((p, i) => (
                <button
                  key={p.id}
                  id={`match-${i}`}
                  type="button"
                  aria-current={i === picked}
                  className={`flex w-full cursor-pointer gap-3 rounded-md px-3 py-2 text-start hover:bg-[#7c6cf2]/10 ${i === picked ? "bg-[#7c6cf2]/20" : ""}`}
                  onMouseEnter={() => setPicked(i)}
                  onClick={() => add(p)}
                >
                  <span className="flex-1">{p.name}</span>
                  <span className="text-(--muted)">
                    {t("inStock", { quantity: p.stock, unit: p.unit })}
                  </span>
                  <span className="font-semibold">{money(p.price)}</span>
                </button>
              ))}
              {!matches.length && <div className="p-3 text-(--muted)">{t("noMatch")}</div>}
            </div>
          )}
        </div>
        <Table<Line>
          rowKey="id"
          dataSource={lines}
          pagination={false}
          locale={{ emptyText: <Empty description={t("emptyBill")} /> }}
          columns={[
            { title: t("product"), dataIndex: "name" },
            {
              title: t("quantity"),
              width: 130,
              render: (_, l) => (
                <InputNumber
                  aria-label={t("quantity")}
                  min={0.0001}
                  value={l.quantity}
                  status={l.quantity > l.stock ? "error" : undefined}
                  onChange={(v) => change(l.id, { quantity: v ?? 1 })}
                />
              ),
            },
            {
              title: t("price"),
              width: 140,
              render: (_, l) => (
                <InputNumber
                  aria-label={t("price")}
                  min={0}
                  value={l.price}
                  disabled={!trusted}
                  onChange={(v) => change(l.id, { price: v ?? 0 })}
                />
              ),
            },
            { title: t("amount"), render: (_, l) => money(l.quantity * l.price) },
            {
              width: 60,
              render: (_, l) => (
                <Button
                  aria-label={t("removeLine")}
                  icon={<DeleteOutlined />}
                  onClick={() => setLines((c) => c.filter((x) => x.id !== l.id))}
                />
              ),
            },
          ]}
        />
      </section>

      <section className="card flex flex-col gap-3 self-start p-4">
        <div className="flex gap-2">
          <Select
            className="min-w-0 flex-1"
            aria-label={t("customer")}
            placeholder={t("walkIn")}
            allowClear
            showSearch={{ optionFilterProp: "label" }}
            value={customerId}
            onChange={setCustomerId}
            options={customers.map((c) => ({
              value: c.id,
              label: c.due > 0 ? `${c.name} (${money(c.due)})` : c.name,
            }))}
          />
          <Button
            aria-label={t("addCustomer")}
            icon={<UserAddOutlined />}
            onClick={() => setAdding(true)}
          />
        </div>
        {trusted && (
          <div className="grid grid-cols-2 gap-2">
            <InputNumber
              className="!w-full"
              aria-label={t("discount")}
              placeholder={t("discount")}
              min={0}
              value={discount}
              onChange={setDiscount}
            />
            <InputNumber
              className="!w-full"
              aria-label={t("taxRate")}
              placeholder={t("taxRate")}
              min={0}
              max={100}
              value={taxRate}
              onChange={setTaxRate}
            />
          </div>
        )}
        <div className="flex items-baseline justify-between border-y border-(--line) py-3">
          <span className="text-(--muted)">{t("total")}</span>
          <span className="text-4xl font-bold">{money(total)}</span>
        </div>
        <InputNumber
          className="!w-full"
          size="large"
          aria-label={t("received")}
          data-enter-save
          placeholder={t("receivedHint")}
          min={0}
          value={paid}
          onChange={setPaid}
        />
        <Select
          aria-label={t("method")}
          value={method}
          onChange={setMethod}
          options={(["cash", "bank"] as const).map((m) => ({ value: m, label: t(m) }))}
        />
        {balance > 0 && (
          <div className="font-semibold text-red-500">{t("udhaar", { value: money(balance) })}</div>
        )}
        {balance < 0 && (
          <div className="font-semibold text-green-600">
            {t("changeDue", { value: money(-balance) })}
          </div>
        )}
        <Button
          type="primary"
          data-save
          size="large"
          disabled={!lines.length}
          loading={pending}
          onClick={save}
        >
          {t("complete")}
        </Button>
        <div className="text-center text-xs text-(--muted)">{t("keys")}</div>
      </section>
      {adding && (
        <CustomerModal trusted={trusted} onClose={() => setAdding(false)} onSaved={setCustomerId} />
      )}
    </div>
  );
}
