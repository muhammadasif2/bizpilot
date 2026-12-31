import { expect, test } from "@playwright/test";
import { signUpBusiness } from "./helpers";

test("type the day's figures and get the shop summary sheet", async ({ page }) => {
  await signUpBusiness(page);
  await page.getByRole("link", { name: "Daily closing" }).click();
  await page.getByLabel("Date").fill("2026-12-29");
  await expect(page.getByTestId("sheet")).toContainText("29-12-2026");

  const fill = (label: string, value: number) =>
    page.getByLabel(label, { exact: true }).fill(String(value));
  const expenses = [2400, 600, 9181, 340, 800, 100, 1140, 40, 137];
  for (const [i, amount] of expenses.entries()) {
    if (i) await page.getByRole("button", { name: "Add expense line" }).click();
    await page.getByPlaceholder("Amount").nth(i).fill(String(amount));
    await page.locator(`#closing_expenses_${i}_name`).fill(`Kharcha ${i + 1}`);
  }
  await fill("Factory bill (F.B)", 168447);
  await fill("Previous pending (P.Pending)", 87879);
  await fill("Sale price of goods (S.P)", 70060);
  await fill("Purchase price of goods (P.P)", 46719);
  await fill("T.F.B / Pack (minus from T.C)", 114550);
  await fill("Cash left last night (P.I)", 8245);
  await fill("System sale (NS SYS)", 180393);
  await fill("500 ×", 2);
  await fill("100 ×", 40);
  await fill("50 ×", 28);
  await fill("10 ×", 8);
  await fill("Old", 1590);
  const save = page.getByRole("button", { name: "Save day" });
  await fill("Other", 5055);
  await fill("Left in drawer tonight", 13125);

  const sheet = page.getByTestId("sheet");
  for (const figure of ["14,738", "153,709", "23,341", "177,050", "264,929", "150,379"])
    await expect(sheet).toContainText(figure);
  for (const figure of ["13,125", "189,132", "180,887", "494", "EXCESS"])
    await expect(sheet).toContainText(figure);

  await save.click();
  await expect(page.getByRole("button", { name: "Print report" })).toBeEnabled();
  // Printing shows the sheet and nothing else.
  await page.emulateMedia({ media: "print" });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText("SHOP SUMMARY")).toBeVisible();
  await expect(save).toBeHidden();
  await page.screenshot({ path: "test-results/closing-print.png" });
  await page.emulateMedia({ media: "screen" });

  // The next day starts with what this one left behind.
  await page.getByLabel("Date").fill("2026-12-30");
  await expect(page.getByLabel("Previous pending (P.Pending)")).toHaveValue("150379");
  await expect(page.getByLabel("Cash left last night (P.I)")).toHaveValue("13125");
});
