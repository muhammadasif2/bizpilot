import { expect, test } from "@playwright/test";
import { signUpBusiness } from "./helpers";

test("a scanner can fill a barcode and sell by it", async ({ page }) => {
  await signUpBusiness(page);

  await page.goto("/inventory/new");
  await page.getByLabel("Barcode").fill("8964000101234");
  await page.getByLabel("Barcode").press("Enter"); // what a scanner sends
  await expect(page.getByLabel("Barcode")).toHaveValue("8964000101234");
  await expect(page).toHaveURL(/inventory\/new/);
  await expect(page.getByText(/enter/i)).toHaveCount(0); // no "please enter a name" error yet

  await page.getByLabel("Name", { exact: true }).fill("Soap");
  await page.getByLabel("Sale price").fill("50");
  await page.getByLabel("Opening stock").fill("5");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("row", { name: /Soap/ })).toBeVisible();

  await page.getByRole("link", { name: "Sales & POS" }).click();
  const search = page.getByRole("textbox", { name: /Scan barcode/ });
  // Part of a real barcode must not add that product.
  await search.fill("8964000101");
  await search.press("Enter");
  await expect(search).toHaveValue("");
  await expect(page.getByRole("spinbutton", { name: "Quantity" })).toHaveCount(0);

  for (let scan = 0; scan < 2; scan++) {
    await search.pressSequentially("8964000101234");
    await search.press("Enter");
  }
  await expect(page.getByRole("spinbutton", { name: "Quantity" })).toHaveValue("2");
});

test("arrow keys choose a product in the POS search", async ({ page }) => {
  await signUpBusiness(page);
  for (const name of ["Rice Basmati", "Rice Broken"]) {
    await page.goto("/inventory/new");
    await page.getByLabel("Name", { exact: true }).fill(name);
    await page.getByLabel("Opening stock").fill("5");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("row", { name: new RegExp(name) })).toBeVisible();
  }

  await page.getByRole("link", { name: "Sales & POS" }).click();
  const search = page.getByRole("textbox", { name: /Scan barcode/ });
  await search.fill("rice");
  const rows = page.locator("[id^=match-]");
  await expect(rows).toHaveCount(2);
  const second = (await rows.nth(1).locator("span").first().innerText()).trim();

  // Up from the first row wraps to the last, down comes back round.
  await search.press("ArrowUp");
  await expect(rows.nth(1)).toHaveAttribute("aria-current", "true");
  await search.press("ArrowDown");
  await search.press("ArrowDown");
  await search.press("Enter");
  await expect(page.getByRole("row", { name: new RegExp(second) })).toBeVisible();
  await expect(page.getByRole("spinbutton", { name: "Quantity" })).toHaveCount(1);
});
