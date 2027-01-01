import { expect, test } from "@playwright/test";
import { signUpBusiness } from "./helpers";

test("table colours follow the theme after a reload", async ({ page }) => {
  await signUpBusiness(page);
  await page.goto("/inventory/new");
  await page.getByLabel("Name", { exact: true }).fill("Ghee");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("row", { name: /Ghee/ })).toBeVisible();
  const header = page.getByRole("columnheader", { name: "Name" });
  const toggle = page.getByRole("button", { name: "Toggle dark mode" });

  await toggle.click();
  await expect(header).toHaveCSS("background-color", "rgb(38, 44, 89)");
  await page.reload();
  await toggle.click();
  await expect(header).toHaveCSS("background-color", "rgb(243, 244, 251)");
});
