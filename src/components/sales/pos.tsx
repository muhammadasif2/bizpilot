"use client";

import {
  DeleteOutlined,
  SearchOutlined,
  ShoppingCartOutlined,
  UserAddOutlined,
} from "@ant-design/icons";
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
import { ProductMatches } from "./product-matches";

export type PosProduct = {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  price: number;
  stock: number;
  minStock: number;
  unit: string;
};
type Customer = { id: string; name: string; due: number };
type Line = PosProduct & { quantity: number };

const BADGES = ["#2b3590", "#c96a0b", "#1c6e30", "#a8231f", "#6b2d8f", "#0f6b78"];
/** A product keeps the same colour each time it is on a bill. */
const badgeColor = (id: string) =>
  BADGES[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % BADGES.length];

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
  const [lastId, setLastId] = useState<string>(); // the product scanned most recently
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
  const last = lines.find((l) => l.id === lastId) ?? lines.at(-1);
  const code = (p: PosProduct) => p.barcode || p.sku;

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
    setLastId(product.id);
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

  const field = (label: string, input: React.ReactNode, className = "") => (
    <div className={`flex flex-col gap-1 ${className}`}>
      <span className="text-xs text-(--muted)">{label}</span>
      {input}
    </div>
  );

  // The search panel comes first in the page so the keyboard starts there; it is shown on the right.
  return (
    <div
      data-keys
      className="grid gap-3 lg:h-full lg:min-h-[34rem] lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_28rem] lg:grid-rows-[minmax(0,1fr)]"
    >
      <aside className="card flex min-h-0 flex-col gap-3 p-3 lg:order-2">
        <div className="relative">
          <Input
            ref={search}
            autoFocus
            size="large"
            prefix={<SearchOutlined />}
            aria-label={t("scan")}
            placeholder={t("searchProduct")}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPicked(0);
            }}
            onKeyDown={arrows}
            data-own={q ? "all" : "enter"}
            onPressEnter={enter}
          />
          {q && <ProductMatches matches={matches} picked={picked} onPick={setPicked} onAdd={add} />}
        </div>

        <div className="flex min-h-40 flex-1 flex-col overflow-hidden rounded-xl border border-(--line)">
          <div className="grid grid-cols-[1.5rem_8.25rem_1fr] gap-2 bg-(--head) px-2 py-2.5 text-xs font-semibold text-white">
            <span>{t("serial")}</span>
            <span>{t("code")}</span>
            <span>{t("productName")}</span>
          </div>
          <ol data-testid="scanned" className="min-h-0 flex-1 overflow-auto">
            {lines.map((l, i) => (
              <li
                key={l.id}
                ref={l.id === last?.id ? (row) => row?.scrollIntoView({ block: "nearest" }) : null}
                className={`grid grid-cols-[1.5rem_8.25rem_1fr] gap-2 border-b border-(--line) px-2 py-1.5 ${l.id === last?.id ? "bg-(--brand)/15 font-semibold" : ""}`}
              >
                <span>{i + 1}</span>
                <span className="truncate">{code(l)}</span>
                <span className="truncate">{l.name}</span>
              </li>
            ))}
          </ol>
          <div
            data-testid="last-item"
            aria-live="polite"
            className="kpi-orange p-3 text-center text-white"
          >
            {last ? (
              <>
                <div className="text-2xl leading-snug font-bold break-words">{last.name}</div>
                <div className="text-4xl font-bold">{money(last.price)}</div>
                <div className="opacity-90">
                  {t("quantity")}: {last.quantity}
                </div>
              </>
            ) : (
              <div className="py-4">{t("emptyBill")}</div>
            )}
          </div>
        </div>
      </aside>

      <section className="card flex min-h-0 flex-col gap-3 p-4 lg:order-1">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3">
            <span className="kpi-orange grid size-12 place-items-center rounded-full text-2xl text-white">
              <ShoppingCartOutlined />
            </span>
            <h2 className="text-2xl font-bold text-(--brand)">{t("invoice")}</h2>
          </div>
          <Link href="/sales">
            <Button>{t("history")}</Button>
          </Link>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          {field(
            t("customer"),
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
            </div>,
            "min-w-56 flex-1",
          )}
          {trusted &&
            field(
              t("discount"),
              <InputNumber
                className="!w-28"
                aria-label={t("discount")}
                placeholder="0"
                min={0}
                value={discount}
                onChange={setDiscount}
              />,
            )}
          {trusted &&
            field(
              t("taxRate"),
              <InputNumber
                className="!w-24"
                aria-label={t("taxRate")}
                placeholder="0"
                min={0}
                max={100}
                value={taxRate}
                onChange={setTaxRate}
              />,
            )}
        </div>

        <div className="pos-lines min-h-40 flex-1 overflow-auto rounded-xl border border-(--line)">
          <Table<Line>
            rowKey="id"
            size="small"
            className="[&_thead_th]:!sticky [&_thead_th]:top-0 [&_thead_th]:z-[1]"
            tableLayout="fixed"
            dataSource={lines}
            pagination={false}
            locale={{ emptyText: <Empty description={t("emptyBill")} /> }}
            columns={[
              {
                title: t("serial"),
                width: 52,
                render: (_, __, i) => (
                  <span className="grid size-7 place-items-center rounded-full bg-(--head) text-xs font-bold text-white">
                    {i + 1}
                  </span>
                ),
              },
              {
                title: t("code"),
                width: 140,
                responsive: ["xl"],
                render: (_, l) => <span className="code-chip">{code(l)}</span>,
              },
              {
                title: t("productName"),
                ellipsis: true,
                render: (_, l) => (
                  <div className="flex items-center gap-2.5" title={l.name}>
                    <span
                      className="match-badge !hidden xl:!grid"
                      style={{ background: badgeColor(l.id) }}
                    >
                      {l.name.charAt(0).toUpperCase()}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{l.name}</span>
                      <span className="block text-xs text-(--muted) xl:hidden">{code(l)}</span>
                    </span>
                  </div>
                ),
              },
              {
                title: t("quantity"),
                width: 84,
                render: (_, l) => (
                  <InputNumber
                    className="!w-full"
                    aria-label={t("quantity")}
                    min={0.0001}
                    value={l.quantity}
                    status={l.quantity > l.stock ? "error" : undefined}
                    onChange={(v) => change(l.id, { quantity: v ?? 1 })}
                  />
                ),
              },
              {
                title: t("unitPrice"),
                width: 100,
                render: (_, l) => (
                  <InputNumber
                    className="!w-full"
                    aria-label={t("price")}
                    min={0}
                    value={l.price}
                    disabled={!trusted}
                    onChange={(v) => change(l.id, { price: v ?? 0 })}
                  />
                ),
              },
              {
                title: t("netPrice"),
                width: 110,
                // Looks like the price box, but is worked out, so the keyboard skips it.
                render: (_, l) => <div className="net-box">{money(l.quantity * l.price)}</div>,
              },
              {
                width: 48,
                render: (_, l) => (
                  <Button
                    type="text"
                    danger
                    aria-label={t("removeLine")}
                    icon={<DeleteOutlined />}
                    onClick={() => setLines((c) => c.filter((x) => x.id !== l.id))}
                  />
                ),
              },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="kpi kpi-navy min-w-64 flex-col !items-start !gap-0 !py-3">
            <div className="text-xs opacity-85">
              {t("subtotal")}: {money(totals.subtotal.toNumber())}
              {totals.discount.gt(0) && ` · ${t("discount")}: ${money(totals.discount.toNumber())}`}
              {totals.tax.gt(0) && ` · ${t("tax")}: ${money(totals.tax.toNumber())}`}
            </div>
            <div className="flex items-baseline gap-3">
              <span>{t("total")}</span>
              <span className="text-4xl font-bold">{money(total)}</span>
            </div>
            {balance > 0 && (
              <div className="font-semibold text-[#ffc078]">
                {t("udhaar", { value: money(balance) })}
              </div>
            )}
            {balance < 0 && (
              <div className="font-semibold text-[#9ff0b0]">
                {t("changeDue", { value: money(-balance) })}
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <InputNumber
              className="!w-64"
              size="large"
              aria-label={t("received")}
              data-enter-save
              placeholder={t("receivedHint")}
              min={0}
              value={paid}
              onChange={setPaid}
            />
            <Select
              className="w-24"
              size="large"
              aria-label={t("method")}
              value={method}
              onChange={setMethod}
              options={(["cash", "bank"] as const).map((m) => ({ value: m, label: t(m) }))}
            />
            <Button
              className="btn-accent"
              data-save
              size="large"
              disabled={!lines.length}
              loading={pending}
              onClick={save}
            >
              {t("complete")}
            </Button>
          </div>
        </div>
        <div className="text-xs text-(--muted)">{t("keys")}</div>
      </section>
      {adding && (
        <CustomerModal trusted={trusted} onClose={() => setAdding(false)} onSaved={setCustomerId} />
      )}
    </div>
  );
}
