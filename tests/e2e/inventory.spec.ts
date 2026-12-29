import { expect, test } from "@playwright/test";
import { signUpBusiness } from "./helpers";

test("add a product, move stock, import and export", async ({ page }) => {
  await signUpBusiness(page);

  await page.getByRole("link", { name: "Inventory" }).click();
  await page.getByRole("button", { name: "Add product" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Basmati Rice");
  await page.getByLabel("Category").fill("Grocery");
  await page.getByLabel("Purchase price").fill("200");
  await page.getByLabel("Sale price").fill("250");
  await page.getByLabel("Minimum stock").fill("5");
  await page.getByLabel("Opening stock").fill("20");
  await page.getByRole("button", { name: "Save" }).click();

  const row = page.getByRole("row", { name: /Basmati Rice/ });
  await expect(row).toContainText("20 pcs");
  await expect(row).toContainText("In Stock");

  await row.getByRole("button", { name: "Change stock" }).click();
  await page.getByRole("dialog").getByText("Stock out").click();
  await page.getByLabel("Quantity").fill("16");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(row).toContainText("4 pcs");
  await expect(row).toContainText("Low Stock");

  await page.getByRole("link", { name: "Stock history" }).click();
  await expect(page.getByRole("row", { name: /Stock out/ })).toContainText("-16");

  await page.goto("/inventory/import");
  await page.locator('input[type="file"]').setInputFiles({
    name: "products.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("name,sku,unit,sale_price,opening_stock\nSugar,SUG-9,kg,160,30\n"),
  });
  await expect(page.getByText("1 products imported.")).toBeVisible();

  const download = page.waitForEvent("download");
  await page.goto("/inventory");
  await page.getByRole("button", { name: "Export" }).hover();
  await page.getByRole("link", { name: "XLSX" }).click();
  expect((await download).suggestedFilename()).toBe("products-export.xlsx");

  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByRole("row", { name: /Sugar/ })).toContainText("30 kg");
});
