import { expect, test } from "@playwright/test";
import { signUpBusiness } from "./helpers";

test("add a product and sell it without the mouse", async ({ page }) => {
  await signUpBusiness(page);
  await page.goto("/inventory/new");
  const name = page.getByLabel("Name", { exact: true });
  await name.click();
  await page.keyboard.type("Tea");
  await page.keyboard.press("Enter"); // to the next box, not saved yet
  await expect(name).not.toBeFocused();
  await expect(page).toHaveURL(/inventory\/new/);
  await page.keyboard.press("ArrowUp");
  await expect(name).toBeFocused();

  // Arrows move between number boxes without changing them.
  const price = page.getByLabel("Sale price");
  await price.click();
  await page.keyboard.type("80");
  await page.keyboard.press("ArrowDown");
  await expect(price).toHaveValue("80");

  // Enter on the last box saves.
  await page.getByLabel("Opening stock").click();
  await page.keyboard.type("10");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("row", { name: /Tea/ })).toContainText("10 pcs");

  await page.getByRole("link", { name: "Sales & POS" }).click();
  const search = page.getByRole("textbox", { name: /Scan barcode/ });
  await expect(search).toBeFocused();
  await page.keyboard.type("tea");
  await page.keyboard.press("Enter"); // add to the bill
  await expect(search).toHaveValue("");
  await page.keyboard.press("Enter"); // to the money
  await expect(page.getByRole("spinbutton", { name: "Cash received" })).toBeFocused();
  await page.keyboard.press("Enter"); // save
  await expect(page.locator(".receipt")).toContainText("SALE-1");

  await expect(page.getByRole("button", { name: "New sale" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(search).toBeFocused();

  // A dialog: down to step in, Enter between boxes, Enter on the last saves.
  await page.getByRole("link", { name: "Expenses" }).click();
  await page.getByRole("button", { name: "Add expense" }).click();
  const category = page.getByRole("dialog").getByLabel("Category");
  await category.click();
  await page.keyboard.type("Re"); // "Rent" and "Repairs" are suggested
  await page.keyboard.press("Enter"); // keeps what was typed
  await expect(category).toHaveValue("Re");
  await expect(page.getByRole("dialog").getByLabel("Amount")).toBeFocused();
  await page.keyboard.type("50");
  await page.getByRole("dialog").getByLabel("Note").click();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("row", { name: /\bRe\b/ })).toContainText("50");

  await page.getByRole("button", { name: "Add expense" }).click();
  await category.click();
  await page.keyboard.type("Re");
  await page.keyboard.press("ArrowDown"); // chooses a suggestion
  await page.keyboard.press("Enter");
  await expect(category).toHaveValue("Repairs");
});
