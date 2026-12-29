"use client";

import { DeleteOutlined } from "@ant-design/icons";
import { App, Button, Empty, Popconfirm, Typography } from "antd";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { deleteListAction, renameListAction } from "@/modules/inventory/actions";
import { LIST_KINDS, type ListKind } from "@/modules/inventory/schema";

type Props = Record<ListKind, { id: string; name: string }[]>;

export function NameLists(lists: Props) {
  const t = useTranslations("inventory");
  const errors = useTranslations("errors");
  const { message } = App.useApp();

  async function run(action: ReturnType<typeof deleteListAction>) {
    const result = await action;
    if (result?.error) message.error(errors(result.error));
  }

  return (
    <>
      <Link href="/inventory">{t("title")}</Link>
      <div className="mt-3 grid gap-4 lg:grid-cols-3">
        {LIST_KINDS.map((kind) => (
          <section key={kind} className="card p-4">
            <h2 className="mb-3 font-medium">{t(kind)}</h2>
            {!lists[kind].length && <Empty />}
            {lists[kind].map((item) => (
              <div key={item.id} className="flex items-center gap-2 py-1">
                <Typography.Text
                  className="!mb-0 flex-1"
                  editable={{ onChange: (name) => run(renameListAction(kind, item.id, name)) }}
                >
                  {item.name}
                </Typography.Text>
                <Popconfirm
                  title={`${t("delete")}: ${item.name}?`}
                  okText={t("delete")}
                  cancelText={t("cancel")}
                  onConfirm={() => run(deleteListAction(kind, item.id))}
                >
                  <Button type="text" danger aria-label={t("delete")} icon={<DeleteOutlined />} />
                </Popconfirm>
              </div>
            ))}
          </section>
        ))}
      </div>
    </>
  );
}
