import { getCtx } from "@/lib/context";
import { assertPermission } from "@/lib/permissions";
import { COLUMNS, exportProducts, toFile } from "@/modules/inventory/files";

const TYPES = {
  csv: "text/csv; charset=utf-8",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
};

// /api/products/export.xlsx, export.csv, template.xlsx, template.csv
export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const [name, format] = (await params).file.split(".");
  if ((name !== "export" && name !== "template") || (format !== "csv" && format !== "xlsx")) {
    return new Response(null, { status: 404 });
  }
  const ctx = await getCtx();
  assertPermission(ctx.permissions, "products.manage");
  const body =
    name === "export"
      ? await exportProducts(ctx, format)
      : await toFile(
          [[...COLUMNS], ["Sugar", "1 kg", "SUG-1", "", "Grocery", "", "pcs", 140, 160, 10, 50]],
          format,
        );
  return new Response(new Uint8Array(body), {
    headers: {
      "Content-Type": TYPES[format],
      "Content-Disposition": `attachment; filename="products-${name}.${format}"`,
      "Cache-Control": "no-store",
    },
  });
}
