// Excel/CSV import and export.
import { sql } from "drizzle-orm";
import Papa from "papaparse";
import readXlsx from "read-excel-file/node";
import writeXlsx from "write-excel-file/node";
import { withTenant } from "@/db/client";
import { productVariants as variants } from "@/db/schema";
import { AppError, isUniqueViolation } from "@/lib/errors";
import { assertPermission } from "@/lib/permissions";
import { productSchema, type ProductInput } from "./schema";
import { audit, listStock, writeProduct, type Ctx } from "./service";

export const COLUMNS = [
  "name",
  "variant",
  "sku",
  "barcode",
  "category",
  "brand",
  "unit",
  "purchase_price",
  "sale_price",
  "min_stock",
  "opening_stock",
] as const;

export type Format = "xlsx" | "csv";
export type ImportError = { row: number; reason: "INVALID" | "DUPLICATE" };
type Cell = string | number;

export async function toFile(rows: Cell[][], format: Format) {
  if (format === "csv") {
    // Excel runs text starting with = + - @ as a formula, so prefix it with a quote.
    const safe = rows.map((r) =>
      r.map((v) => (typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? `'${v}` : v)),
    );
    return Buffer.from("\uFEFF" + Papa.unparse(safe)); // BOM so Excel reads Urdu
  }
  const cells = rows.map((r) =>
    r.map((value) =>
      typeof value === "number" ? { type: Number, value } : { type: String, value },
    ),
  );
  return writeXlsx(cells).toBuffer();
}

export async function readRows(data: Buffer, format: Format): Promise<unknown[][]> {
  try {
    if (format === "csv") {
      const parsed = Papa.parse<string[]>(data.toString("utf8").replace(/^\uFEFF/, ""), {
        skipEmptyLines: true,
      });
      return parsed.data;
    }
    const sheets = await readXlsx(data);
    return sheets[0]?.data ?? [];
  } catch {
    throw new AppError("BAD_FILE");
  }
}

/** Groups rows with the same product name into one product with several variants. */
export function parseRows(rows: unknown[][]) {
  const [header = [], ...body] = rows;
  const keys = header.map((h) =>
    String(h ?? "")
      .trim()
      .toLowerCase(),
  );
  if (!keys.includes("name") || body.length === 0 || body.length > 5000) {
    throw new AppError("BAD_FILE");
  }

  const products = new Map<string, { input: ProductInput; row: number }>();
  const errors: ImportError[] = [];
  const seen = { sku: new Set<string>(), barcode: new Set<string>() };

  body.forEach((cells, index) => {
    const row = index + 2; // as numbered in the spreadsheet
    const get = (column: string) => String(cells[keys.indexOf(column)] ?? "").trim();
    if (cells.every((c) => String(c ?? "").trim() === "")) return;

    const product: ProductInput = {
      name: get("name"),
      category: get("category"),
      brand: get("brand"),
      unit: get("unit") || "pcs",
      variants: [
        {
          name: get("variant"),
          sku: get("sku"),
          barcode: get("barcode"),
          purchasePrice: get("purchase_price") || 0,
          salePrice: get("sale_price") || 0,
          minStock: get("min_stock") || 0,
          openingStock: get("opening_stock") || 0,
        },
      ],
    };
    if (!productSchema.safeParse(product).success) {
      return errors.push({ row, reason: "INVALID" });
    }
    for (const column of ["sku", "barcode"] as const) {
      const value = get(column).toLowerCase();
      if (value && seen[column].has(value)) return errors.push({ row, reason: "DUPLICATE" });
      seen[column].add(value);
    }

    const key = product.name.toLowerCase();
    const existing = products.get(key);
    if (existing) existing.input.variants.push(product.variants[0]!);
    else products.set(key, { input: product, row });
  });

  return { products: [...products.values()], errors };
}

/** All or nothing: one bad row means nothing is saved. */
export async function importProducts(ctx: Ctx, rows: unknown[][]) {
  assertPermission(ctx.permissions, "products.manage");
  const { products, errors } = parseRows(rows);
  if (errors.length) return { imported: 0, errors };

  return withTenant(ctx, async (tx) => {
    const existing = await tx
      .select({ sku: sql<string>`lower(${variants.sku})`, barcode: variants.barcode })
      .from(variants)
      .where(sql`${variants.deletedAt} is null`);
    const skus = new Set(existing.map((e) => e.sku));
    const barcodes = new Set(existing.map((e) => e.barcode?.toLowerCase()));
    const taken = products.filter((p) =>
      p.input.variants.some(
        (v) =>
          (v.sku && skus.has(String(v.sku).toLowerCase())) ||
          (v.barcode && barcodes.has(String(v.barcode).toLowerCase())),
      ),
    );
    if (taken.length) {
      return {
        imported: 0,
        errors: taken.map((p): ImportError => ({ row: p.row, reason: "DUPLICATE" })),
      };
    }

    for (const product of products) {
      try {
        await writeProduct(tx, ctx, product.input);
      } catch (error) {
        if (isUniqueViolation(error)) throw new AppError("DUPLICATE", product.row);
        throw error;
      }
    }
    await audit(tx, ctx, "product.import", undefined, { products: products.length });
    return { imported: products.length, errors: [] as ImportError[] };
  });
}

export async function exportProducts(ctx: Ctx, format: Format) {
  const { rows } = await listStock(ctx, { all: true });
  const data = rows.map((r) => [
    r.name,
    r.variant,
    r.sku,
    r.barcode ?? "",
    r.category ?? "",
    r.brand ?? "",
    r.unit,
    r.purchasePrice === null ? "" : Number(r.purchasePrice),
    Number(r.salePrice),
    Number(r.minStock),
    Number(r.quantity), // named opening_stock so the file can be imported into a new business
  ]);
  return toFile([[...COLUMNS], ...data], format);
}
