import { expect, test } from "@playwright/test";
import { signUpBusiness } from "./helpers";

test("sell on udhaar, see the khata, collect money and return", async ({ page }) => {
  await signUpBusiness(page);

  await page.goto("/inventory/new");
  await page.getByLabel("Name", { exact: true }).fill("Sugar");
  await page.getByLabel("Sale price").fill("100");
  await page.getByLabel("Purchase price").fill("80");
  await page.getByLabel("Opening stock").fill("10");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("row", { name: /Sugar/ })).toBeVisible();

  await page.getByRole("link", { name: "Sales & POS" }).click();
  const search = page.getByRole("textbox", { name: /Scan barcode/ });
  await search.fill("sug");
  await search.press("Enter");
  await page.getByRole("spinbutton", { name: "Quantity" }).fill("3");

  await page.getByRole("button", { name: "Add customer" }).click();
  await page.getByRole("dialog").getByLabel("Name").fill("Bilal");
  await page.getByRole("dialog").getByLabel("Phone").fill("03001234567");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();

  await page.getByRole("spinbutton", { name: "Cash received" }).fill("100");
  await expect(page.getByText("Udhaar: 200")).toBeVisible();
  await page.keyboard.press("F9");
  await expect(page.locator(".receipt")).toContainText("SALE-1");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".receipt")).toBeVisible();
  await page.emulateMedia({ media: "screen" });

  await page.getByRole("button", { name: "Return goods" }).click();
  await page.getByRole("dialog").getByRole("spinbutton").fill("1");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".receipt")).toContainText("SRET-1");

  await page.getByRole("link", { name: "Customers" }).click();
  await expect(page.getByRole("link", { name: "WhatsApp reminder" })).toHaveAttribute(
    "href",
    /wa\.me\/923001234567/,
  );
  await page.getByRole("link", { name: "Bilal" }).click();
  await page.getByRole("button", { name: "Receive money" }).click();
  await page.getByRole("dialog").getByLabel("Amount").fill("100");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  // 300 sold - 100 paid - 100 returned - 100 received
  await expect(page.getByRole("row", { name: /Money received/ }).last()).toContainText("0");

  await page.getByRole("link", { name: "Expenses" }).click();
  await page.getByRole("button", { name: "Add expense" }).click();
  await page.getByRole("dialog").getByLabel("Category").fill("Rent");
  await page.getByRole("dialog").getByLabel("Amount").fill("15");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("row", { name: /Rent/ })).toBeVisible();

  await page.getByRole("link", { name: "Reports" }).click();
  // 2 kept at 100 = 200 sales, 160 cost, 15 rent
  await expect(page.getByText("Net profit").locator("..")).toContainText("25");

  await page.getByRole("link", { name: "Dashboard" }).click();
  await expect(page.getByText("Today's profit")).toBeVisible();
  await expect(page.getByRole("row", { name: /Sugar/ })).toContainText("8 pcs");
});
