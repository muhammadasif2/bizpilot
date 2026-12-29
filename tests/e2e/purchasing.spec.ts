import { expect, test } from "@playwright/test";
import { signUpBusiness } from "./helpers";

test("supplier, order, receive, return and pay", async ({ page }) => {
  await signUpBusiness(page);

  await page.goto("/inventory/new");
  await page.getByLabel("Name", { exact: true }).fill("Ghee");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("row", { name: /Ghee/ })).toBeVisible();

  await page.getByRole("link", { name: "Suppliers" }).click();
  await page.getByRole("button", { name: "Add supplier" }).click();
  await page.getByLabel("Name").fill("Ali Traders");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("row", { name: /Ali Traders/ })).toBeVisible();

  await page.goto("/purchases/orders/new");
  await page.getByLabel("Supplier").click();
  await page.getByTitle("Ali Traders").click();
  await page.getByLabel("Product").click();
  await page.getByTitle(/Ghee/).click();
  await page.getByLabel("Quantity").fill("10");
  await page.getByLabel("Unit cost").fill("500");
  await page.getByRole("button", { name: "Save" }).click();

  await page.getByRole("tab", { name: "Purchase orders" }).click();
  await page.getByRole("link", { name: "PO-1" }).click();
  await page.getByRole("button", { name: "Receive goods" }).click();
  await page.getByLabel("Paid now").fill("1000");
  await page.getByRole("button", { name: "Save" }).click();

  await page.getByRole("link", { name: "PUR-1" }).click();
  await page.getByRole("button", { name: "Return goods" }).click();
  await page.getByRole("dialog").getByRole("spinbutton").fill("2");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByText(/RET-1/)).toBeVisible();

  await page.getByRole("link", { name: "Ali Traders" }).click();
  await page.getByRole("button", { name: "Pay supplier" }).click();
  await page.getByLabel("Amount").fill("3000");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  // 5000 bought - 1000 paid - 1000 returned - 3000 paid
  await expect(page.getByRole("row", { name: /Payment/ }).last()).toContainText("0");

  await page.goto("/inventory");
  await expect(page.getByRole("row", { name: /Ghee/ })).toContainText("8 pcs");
});
