"use client";

import { DownOutlined, PlusOutlined, UploadOutlined } from "@ant-design/icons";
import { App, AutoComplete, Avatar, Button, Form, Input, InputNumber, Space, Upload } from "antd";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { saveImageAction, saveProductAction } from "@/modules/inventory/actions";
import { UNIT_SUGGESTIONS, type ProductInput } from "@/modules/inventory/schema";

type Named = { name: string }[];
type Props = {
  productId?: string;
  initial?: ProductInput;
  hasImage?: boolean;
  names: { categories: Named; brands: Named; units: Named };
};

export function ProductForm({ productId, initial, hasImage, names }: Props) {
  const t = useTranslations("inventory");
  const errors = useTranslations("errors");
  const router = useRouter();
  const { message } = App.useApp();
  const [pending, start] = useTransition();

  const options = (list: Named, extra: string[] = []) =>
    [...new Set([...list.map((l) => l.name), ...extra])].map((value) => ({ value }));
  /** Narrows while typing; a box already holding one of the names still offers them all. */
  const picker = (choices: { value: string }[]) => ({
    options: choices,
    suffixIcon: <DownOutlined />,
    showSearch: {
      filterOption: (input: string, option?: { value: string }) =>
        choices.some((c) => c.value === input) ||
        !!option?.value.toLowerCase().includes(input.toLowerCase()),
    },
  });

  function submit({ image, ...values }: ProductInput & { image?: { file: File }[] | File }) {
    start(async () => {
      const result = await saveProductAction(values, productId);
      if (result.error !== undefined) return void message.error(errors(result.error));
      if (image instanceof File) {
        const data = new FormData();
        data.set("file", image);
        const uploaded = await saveImageAction(result.data, data);
        if (uploaded.error) message.error(errors(uploaded.error));
      }
      message.success(t("saved"));
      router.push("/inventory");
    });
  }

  const number = <InputNumber className="!w-full" min={0} />;

  return (
    <Form
      layout="vertical"
      className="max-w-5xl"
      initialValues={initial ?? { unit: "pcs", variants: [{}] }}
      onFinish={submit}
    >
      <section className="card mb-4 grid gap-x-4 p-4 md:grid-cols-2">
        <Form.Item name="name" label={t("name")} rules={[{ required: true, whitespace: true }]}>
          <Input maxLength={150} />
        </Form.Item>
        <Form.Item name="category" label={t("category")}>
          <AutoComplete {...picker(options(names.categories))} />
        </Form.Item>
        <Form.Item name="brand" label={t("brand")}>
          <AutoComplete {...picker(options(names.brands))} />
        </Form.Item>
        <Form.Item
          name="unit"
          label={t("unit")}
          rules={[{ required: true }]}
          extra={<Link href="/inventory/lists">{t("lists")}</Link>}
        >
          <AutoComplete {...picker(options(names.units, UNIT_SUGGESTIONS))} />
        </Form.Item>
        <Form.Item
          name="image"
          label={t("image")}
          extra={t("imageHint")}
          getValueFromEvent={(e) => e.file}
          valuePropName="file"
        >
          <Upload accept="image/png,image/jpeg,image/webp" maxCount={1} beforeUpload={() => false}>
            <Space>
              {hasImage && <Avatar shape="square" src={`/api/images/${productId}`} />}
              <Button icon={<UploadOutlined />}>{t("upload")}</Button>
            </Space>
          </Upload>
        </Form.Item>
      </section>

      <Form.List name="variants">
        {(fields, { add, remove }) => (
          <section className="card mb-4 p-4">
            <h2 className="mb-3 font-medium">{t("variants")}</h2>
            {fields.map((field) => (
              <div
                key={field.key}
                className="mb-3 grid gap-x-3 border-b border-(--line) pb-1 md:grid-cols-4"
              >
                <Form.Item name={[field.name, "id"]} hidden>
                  <Input />
                </Form.Item>
                <Form.Item name={[field.name, "name"]} label={t("variant")}>
                  <Input maxLength={100} />
                </Form.Item>
                <Form.Item name={[field.name, "sku"]} label={t("sku")}>
                  <Input maxLength={60} placeholder={t("skuHint")} />
                </Form.Item>
                <Form.Item name={[field.name, "barcode"]} label={t("barcode")}>
                  <Input maxLength={60} />
                </Form.Item>
                <Form.Item name={[field.name, "minStock"]} label={t("minStock")}>
                  {number}
                </Form.Item>
                <Form.Item name={[field.name, "purchasePrice"]} label={t("purchasePrice")}>
                  {number}
                </Form.Item>
                <Form.Item name={[field.name, "salePrice"]} label={t("salePrice")}>
                  {number}
                </Form.Item>
                <Form.Item noStyle shouldUpdate>
                  {(form) =>
                    !form.getFieldValue(["variants", field.name, "id"]) && (
                      <Form.Item name={[field.name, "openingStock"]} label={t("openingStock")}>
                        {number}
                      </Form.Item>
                    )
                  }
                </Form.Item>
                {fields.length > 1 && (
                  <Form.Item label=" ">
                    <Button danger onClick={() => remove(field.name)}>
                      {t("remove")}
                    </Button>
                  </Form.Item>
                )}
              </div>
            ))}
            <Button icon={<PlusOutlined />} onClick={() => add({})}>
              {t("addVariant")}
            </Button>
          </section>
        )}
      </Form.List>

      <Space>
        <Button type="primary" htmlType="submit" loading={pending}>
          {t("save")}
        </Button>
        <Button onClick={() => router.push("/inventory")}>{t("cancel")}</Button>
      </Space>
    </Form>
  );
}
