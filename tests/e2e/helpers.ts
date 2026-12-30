import { readdir, readFile } from "node:fs/promises";
import { expect, type Page } from "@playwright/test";

export async function mailedLink(email: string, subject: string) {
  let link = "";
  await expect
    .poll(async () => {
      for (const file of await readdir(".data/outbox").catch(() => [])) {
        const mail = JSON.parse(await readFile(`.data/outbox/${file}`, "utf8"));
        if (mail.to === email && mail.subject.includes(subject)) link = mail.url;
      }
      return link;
    })
    .not.toBe("");
  return link;
}

/** Registers, verifies and creates a business, ending on the dashboard. */
export async function signUpBusiness(page: Page) {
  const email = `owner-${Date.now()}@example.test`;
  const password = `E2e-${Date.now()}-pass`;

  await page.goto("/register");
  await page.getByLabel("Your name").fill("Test Owner");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  // Sign-up is rate limited, and tests register faster than people do: wait and try again.
  await expect(async () => {
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page.getByText("Check your email")).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 45_000, intervals: [5_000] });

  await page.goto(await mailedLink(email, "Verify"));
  await expect(page).toHaveURL(/onboarding/);
  await page.getByLabel("Business name").fill("E2E Store");
  await page.getByLabel("Business type").click();
  await page.getByTitle("Retail shop").click();
  await page.getByRole("button", { name: "Create business" }).click();
  await expect(page.getByRole("heading", { name: /welcome back/ })).toBeVisible();
  return { email, password };
}
