"use client";

import {
  DeleteOutlined,
  PlusOutlined,
  PrinterOutlined,
  SaveOutlined,
  WhatsAppOutlined,
} from "@ant-design/icons";
import { Alert, AutoComplete, Button, Form, Input, InputNumber, Table } from "antd";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { money, useSubmit } from "@/components/purchasing/shared";
import { saveClosingAction } from "@/modules/closing/actions";
import { NOTES, summarise, type ClosingFigures } from "@/modules/closing/domain";
import type { Closing } from "@/modules/closing/schema";
import type { getClosing } from "@/modules/closing/service";
import { whatsappLink } from "@/modules/sales/domain";
import { ClosingSheet } from "./closing-sheet";

type Data = Awaited<ReturnType<typeof getClosing>>;
type Values = Partial<Closing>;

/** Empty boxes count as zero, and a blank expense row is not a row. */
function figuresOf(v: Values): ClosingFigures & { leftCash: number } {
  const n = (x: number | null | undefined) => x ?? 0;
  return {
    factoryBill: n(v.factoryBill),
    expenses: (v.expenses ?? [])
      .filter((e) => e?.name || e?.amount)
      .map((e) => ({ name: e.name ?? "", amount: n(e.amount) })),
    salePrice: n(v.salePrice),
    purchasePrice: n(v.purchasePrice),
    previousPending: n(v.previousPending),
    pack: n(v.pack),
    advance: n(v.advance),
    previousCash: n(v.previousCash),
    systemSale: n(v.systemSale),
    notes: Object.fromEntries(Object.entries(v.notes ?? {}).map(([k, x]) => [k, n(x)])),
    oldCash: n(v.oldCash),
    otherCash: n(v.otherCash),
    leftCash: n(v.leftCash),
  };
}

export function ClosingForm({
  date,
  shopName,
  ownerPhone,
  data,
}: {
  date: string;
  shopName: string;
  ownerPhone: string | null;
  data: Data;
}) {
  const t = useTranslations("closing");
  const router = useRouter();
  const [form] = Form.useForm<Values>();
  const [dirty, setDirty] = useState(!data.saved);
  const [pending, run] = useSubmit();
  const [added, setAdded] = useState(false); // a line added by hand takes the cursor
  const initial: Values = data.saved ?? {
    expenses: [{} as Closing["expenses"][number]],
    previousPending: data.previous?.pending,
    previousCash: data.previous?.leftCash,
  };
  const figures = figuresOf(Form.useWatch([], { form, preserve: true }) ?? initial);
  const totals = summarise(figures);
  const summary = t("summary", {
    shop: shopName,
    date,
    sale: money(totals.netSale),
    difference: money(totals.difference),
    expense: money(totals.expense),
    pack: money(figures.pack),
    pending: money(totals.pending),
    inHand: money(totals.inHand),
  });
  const whatsapp = whatsappLink(ownerPhone, summary);
  const names = [...new Set(data.previous?.expenseNames)].map((value) => ({ value }));

  const number = (name: string | string[], label: string, signed = false) => (
    <Form.Item name={name} label={label} className="!mb-2">
      <InputNumber className="!w-full" precision={0} min={signed ? undefined : 0} />
    </Form.Item>
  );
  const section = (title: string, children: React.ReactNode) => (
    <section className="card p-4">
      <h2 className="mb-2 font-medium">{title}</h2>
      {children}
    </section>
  );

  return (
    <div className="grid items-start gap-4 xl:grid-cols-2">
      <Form<Values>
        form={form}
        name="closing"
        layout="vertical"
        initialValues={initial}
        onValuesChange={() => setDirty(true)}
        onFinish={() =>
          run(
            () => saveClosingAction({ ...figures, date }),
            () => setDirty(false),
          )
        }
        className="flex flex-col gap-4"
      >
        <label className="card flex items-center gap-3 p-4">
          {t("date")}
          <Input
            type="date"
            className="!w-48"
            value={date}
            onChange={(e) => e.target.value && router.push(`/closing?date=${e.target.value}`)}
          />
          <span className="text-(--muted)">{data.saved ? t("isSaved") : t("notSaved")}</span>
        </label>

        {section(
          t("expenses"),
          <Form.List name="expenses">
            {(fields, { add, remove }) => (
              <>
                {fields.map((field) => (
                  <div key={field.key} className="flex items-start gap-2">
                    <Form.Item
                      name={[field.name, "name"]}
                      className="!mb-2 flex-1"
                      rules={[
                        ({ getFieldValue }) => ({
                          required: !!getFieldValue(["expenses", field.name, "amount"]),
                          message: t("nameNeeded"),
                        }),
                      ]}
                    >
                      <AutoComplete
                        options={names}
                        showSearch={{
                          filterOption: (q, o) =>
                            !!o?.value.toLowerCase().includes(q.toLowerCase()),
                        }}
                        placeholder={t("expenseName")}
                        autoFocus={added}
                      />
                    </Form.Item>
                    <Form.Item name={[field.name, "amount"]} className="!mb-2 w-36">
                      <InputNumber
                        className="!w-full"
                        precision={0}
                        min={0}
                        placeholder={t("amount")}
                      />
                    </Form.Item>
                    <Button
                      aria-label={t("remove")}
                      icon={<DeleteOutlined />}
                      onClick={() => remove(field.name)}
                    />
                  </div>
                ))}
                <Button
                  data-key-stop
                  icon={<PlusOutlined />}
                  onClick={() => {
                    setAdded(true);
                    add({});
                  }}
                >
                  {t("addExpense")}
                </Button>
              </>
            )}
          </Form.List>,
        )}

        {section(
          t("factory"),
          <div className="grid grid-cols-2 gap-x-3">
            {number("factoryBill", t("factoryBill"))}
            {number("previousPending", t("previousPending"), true)}
            {number("salePrice", t("salePrice"))}
            {number("purchasePrice", t("purchasePrice"))}
          </div>,
        )}
        {data.previous && figures.previousPending !== data.previous.pending && (
          <Alert
            type="warning"
            showIcon
            title={t("pendingDiffers", {
              date: data.previous.date,
              amount: money(data.previous.pending),
            })}
          />
        )}

        {section(
          t("cash"),
          <>
            <div className="grid grid-cols-2 gap-x-3">
              {number("pack", t("pack"))}
              {number("previousCash", t("previousCash"))}
              {number("advance", t("advance"))}
              {number("systemSale", t("systemSale"))}
            </div>
            {data.posSale > 0 && data.posSale !== figures.systemSale && (
              <Button
                type="link"
                className="!px-0"
                onClick={() => {
                  form.setFieldValue("systemSale", data.posSale);
                  setDirty(true);
                }}
              >
                {t("usePos", { amount: money(data.posSale) })}
              </Button>
            )}
          </>,
        )}

        {section(
          t("notes"),
          <div className="grid grid-cols-3 gap-x-3">
            {NOTES.map((n) => (
              <div key={n}>{number(["notes", `${n}`], `${n} ×`)}</div>
            ))}
            {number("oldCash", t("oldCash"))}
            {number("otherCash", t("otherCash"))}
            {number("leftCash", t("leftCash"))}
          </div>,
        )}

        <Alert showIcon type="info" title={t("totalCash", { amount: money(totals.totalCash) })} />
        {!whatsapp && <Link href="/settings">{t("noPhone")}</Link>}
        <div className="flex gap-2">
          <Button type="primary" htmlType="submit" icon={<SaveOutlined />} loading={pending}>
            {t("save")}
          </Button>
          {/* Only a saved sheet is printed, so paper and records cannot disagree. */}
          <Button icon={<PrinterOutlined />} disabled={dirty} onClick={() => window.print()}>
            {t("print")}
          </Button>
          <Button
            icon={<WhatsAppOutlined />}
            href={whatsapp ?? undefined}
            target="_blank"
            disabled={dirty || !whatsapp}
            title={whatsapp ? undefined : t("noPhone")}
          >
            {t("sendOwner")}
          </Button>
        </div>
      </Form>

      <div className="flex flex-col gap-4">
        <ClosingSheet shopName={shopName} date={date} figures={figures} />
        {data.recent.length > 0 &&
          section(
            t("recent"),
            <Table
              size="small"
              rowKey="date"
              pagination={false}
              dataSource={data.recent}
              columns={[
                {
                  title: t("date"),
                  render: (_, r) => <Link href={`/closing?date=${r.date}`}>{r.date}</Link>,
                },
                { title: t("pending"), render: (_, r) => money(r.pending) },
                { title: t("difference"), render: (_, r) => money(r.difference) },
              ]}
            />,
          )}
      </div>
    </div>
  );
}
