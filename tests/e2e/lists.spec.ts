import { expect, test } from "@playwright/test";
import { signUpBusiness } from "./helpers";

test("a shop adds its own brands, categories and units and picks them", async ({ page }) => {
  await signUpBusiness(page);
  await page.goto("/inventory/lists");
  for (const [box, name] of [
    ["New category", "Grocery"],
    ["New brand", "Tapal"],
    ["New brand", "Lipton"],
    ["New unit", "bori"],
  ]) {
    await page.getByLabel(box!).fill(name!);
    await page.getByLabel(box!).press("Enter");
    await expect(page.getByText(name!, { exact: true })).toBeVisible();
    await expect(page.getByLabel(box!)).toHaveValue("");
  }

  await page.goto("/inventory/new");
  await page.getByLabel("Name", { exact: true }).fill("Tea");
  for (const [label, choice] of [
    ["Category", "Grocery"],
    ["Brand", "Tapal"],
    ["Unit", "bori"],
  ]) {
    await page.getByLabel(label!, { exact: true }).click();
    await page.getByTitle(choice!, { exact: true }).click();
    await expect(page.getByLabel(label!, { exact: true })).toHaveValue(choice!);
  }
  // A filled box still offers the other names.
  await page.getByLabel("Brand", { exact: true }).click();
  await expect(page.getByTitle("Lipton", { exact: true })).toBeVisible();
  await page.getByLabel("Name", { exact: true }).click();

  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("row", { name: /Tea/ })).toContainText("bori");
});
