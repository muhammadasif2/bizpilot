"use client";

import { Button, Form, InputNumber, Modal, Table } from "antd";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { v7 as uuidv7 } from "uuid";
import { returnPurchaseAction } from "@/modules/purchasing/actions";
import type { getPurchase } from "@/modules/purchasing/service";
import { money, today, useSubmit } from "./shared";

type Data = NonNullable<Awaited<ReturnType<typeof getPurchase>>>;

export function PurchaseDetail({ purchase }: { purchase: Data }) {
  const t = useTranslations("purchasing");
  const [returnId, setReturnId] = useState<string>();
  const [pending, run] = useSubmit();
  const left = (i: Data["items"][number]) => Number(i.quantity) - Number(i.returned);

  return (
    <section className="card p-4">
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <div className="me-auto">
          <h2 className="text-lg font-semibold">PUR-{purchase.number}</h2>
          <div className="text-(--muted)">
            <Link href={`/suppliers/${purchase.supplierId}`}>{purchase.supplier}</Link>
            {" · "}
            {purchase.date}
            {purchase.billNumber && ` · ${t("billNumber")}: ${purchase.billNumber}`}
          </div>
        </div>
        <Button
          disabled={purchase.items.every((i) => left(i) <= 0)}
          onClick={() => setReturnId(uuidv7())}
        >
          {t("returnGoods")}
        </Button>
      </div>
      <Table
        rowKey="id"
        dataSource={purchase.items}
        pagination={false}
        columns={[
          { title: t("product"), dataIndex: "name" },
          { title: t("quantity"), render: (_, i) => Number(i.quantity) },
          { title: t("returned"), render: (_, i) => Number(i.returned) },
          { title: t("unitCost"), render: (_, i) => money(i.unitCost) },
          { title: t("amount"), render: (_, i) => money(Number(i.quantity) * Number(i.unitCost)) },
        ]}
      />
      <div className="mt-3 text-end text-lg font-semibold">
        {t("total")}: {money(purchase.total)}
      </div>
      {purchase.note && <p className="text-(--muted)">{purchase.note}</p>}
      {purchase.returns.map((r) => (
        <div key={r.id} className="text-sm text-(--muted)">
          RET-{r.number} · {r.date} · {money(r.total)}
        </div>
      ))}
      {returnId && (
        <Modal
          open
          title={t("returnGoods")}
          okText={t("save")}
          cancelText={t("cancel")}
          okButtonProps={{ htmlType: "submit", form: "return" }}
          confirmLoading={pending}
          onCancel={() => setReturnId(undefined)}
        >
          <Form
            id="return"
            name="return"
            layout="vertical"
            onFinish={(values: Record<string, number | undefined>) =>
              run(
                () =>
                  returnPurchaseAction({
                    id: returnId,
                    purchaseId: purchase.id,
                    date: today(),
                    items: Object.entries(values).flatMap(([purchaseItemId, quantity]) =>
                      quantity ? [{ purchaseItemId, quantity }] : [],
                    ),
                  }),
                () => setReturnId(undefined),
              )
            }
          >
            {purchase.items
              .filter((i) => left(i) > 0)
              .map((i) => (
                <Form.Item key={i.id} name={i.id} label={`${i.name} (${left(i)})`}>
                  <InputNumber className="!w-full" min={0} max={left(i)} />
                </Form.Item>
              ))}
          </Form>
        </Modal>
      )}
    </section>
  );
}
