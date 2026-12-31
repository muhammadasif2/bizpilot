"use server";

import { attempt } from "@/lib/action";
import { AppError } from "@/lib/errors";
import { importProducts, readRows } from "./files";
import { LIST_KINDS, type ListKind, type MovementInput, type ProductInput } from "./schema";
import * as service from "./service";

async function fileBytes(form: FormData) {
  const file = form.get("file");
  if (!(file instanceof File) || file.size > 3_000_000) throw new AppError("BAD_FILE");
  return { name: file.name.toLowerCase(), data: Buffer.from(await file.arrayBuffer()) };
}

export async function saveProductAction(input: ProductInput, productId?: string) {
  return attempt((ctx) => service.saveProduct(ctx, input, productId));
}
export async function deleteProductAction(productId: string, writeOff = false) {
  return attempt((ctx) => service.deleteProduct(ctx, productId, writeOff === true));
}
export async function moveStockAction(input: MovementInput) {
  return attempt((ctx) => service.moveStock(ctx, input));
}
export async function saveImageAction(productId: string, form: FormData) {
  return attempt(async (ctx) => service.saveImage(ctx, productId, (await fileBytes(form)).data));
}
export async function importAction(form: FormData) {
  return attempt(async (ctx) => {
    const { name, data } = await fileBytes(form);
    return importProducts(ctx, await readRows(data, name.endsWith(".csv") ? "csv" : "xlsx"));
  });
}
export async function addListAction(kind: ListKind, name: string) {
  if (!LIST_KINDS.includes(kind)) return;
  return attempt((ctx) => service.addListItem(ctx, kind, String(name)));
}
export async function renameListAction(kind: ListKind, id: string, name: string) {
  if (!LIST_KINDS.includes(kind)) return;
  return attempt((ctx) => service.renameListItem(ctx, kind, id, name));
}
export async function deleteListAction(kind: ListKind, id: string) {
  if (!LIST_KINDS.includes(kind)) return;
  return attempt((ctx) => service.deleteListItem(ctx, kind, id));
}
