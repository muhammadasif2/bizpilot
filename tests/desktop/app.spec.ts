import { execFileSync } from "node:child_process";
import { cpSync, existsSync, readdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { _electron, expect, test } from "@playwright/test";

// Drives the real Mac app with a throwaway data folder.
const executablePath =
  process.env.BIZPILOT_APP ?? "desktop/dist/mac/BizPilot.app/Contents/MacOS/BizPilot";

test("first run, add a product, quit and reopen", async ({}, testInfo) => {
  const args = [`--user-data-dir=${testInfo.outputPath("data")}`];
  const launch = async () => {
    const app = await _electron.launch({ executablePath, args });
    const page = await app.firstWindow();
    await page.waitForURL(/localhost/, { timeout: 90_000 });
    return { app, page };
  };

  let { app, page } = await launch();
  await page.getByRole("link", { name: "Create an account" }).click();
  await page.getByLabel("Your name").fill("Desktop Owner");
  await page.getByLabel("Email").fill("owner@desktop.test");
  await page.getByLabel("Password").fill(`Desk-${Date.now()}`);
  await page.getByRole("button", { name: "Create account" }).click();

  await page.getByLabel("Business name").fill("Desktop Store");
  await page.getByLabel("Business type").click();
  await page.getByTitle("Retail shop").click();
  await page.getByRole("button", { name: "Create business" }).click();
  await expect(page.getByRole("heading", { name: /welcome back/ })).toBeVisible();

  // A new business is on trial; a key made for this computer activates it.
  await page.getByRole("link", { name: "Settings" }).click();
  await expect(page.getByText("Free trial: 14 days left.").first()).toBeVisible();
  const code = await page.getByText(/^[0-9A-F]{4}(-[0-9A-F]{4}){3}$/).innerText();
  // Only the seller has the private key, so elsewhere this part is skipped.
  if (existsSync(`${homedir()}/.bizpilot-license/private.pem`)) {
    const args = ["scripts/license.ts", "issue", code, "Desktop Store"];
    const key = execFileSync("node", args, { encoding: "utf8" }).trim();
    await page.getByLabel("Paste the activation key").fill(key);
    await page.getByRole("button", { name: "Activate" }).click();
    await expect(page.getByText("Activated.")).toBeVisible();
  }

  await page.getByRole("link", { name: "Inventory" }).click();
  await page.getByRole("button", { name: "Add product" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Desktop Sugar");
  await page.getByLabel("Opening stock").fill("12");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("row", { name: /Desktop Sugar/ })).toContainText("12 pcs");
  await page.screenshot({ path: testInfo.outputPath("inventory.png") });
  await app.close();

  // Quitting left a complete backup behind.
  const backups = testInfo.outputPath("data", "backups");
  const [day] = readdirSync(backups);
  expect(existsSync(`${backups}/${day}/database/PG_VERSION`)).toBe(true);
  expect(existsSync(`${backups}/${day}/secrets.json`)).toBe(true);

  // Data and the signed-in session survive a restart.
  ({ app, page } = await launch());
  await expect(page.getByRole("row", { name: /Desktop Sugar/ })).toContainText("12 pcs");
  cpSync(`${backups}/${day}`, testInfo.outputPath("kept"), { recursive: true });
  await page.getByRole("link", { name: "Inventory" }).click();
  await page.getByRole("button", { name: "Add product" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Added Later");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("row", { name: /Added Later/ })).toBeVisible();
  await app.close();

  // Restoring goes back to the earlier copy (the menu writes this same request file).
  writeFileSync(testInfo.outputPath("data", "restore-from"), testInfo.outputPath("kept"));
  ({ app, page } = await launch());
  await expect(page.getByRole("row", { name: /Desktop Sugar/ })).toContainText("12 pcs");
  await expect(page.getByRole("row", { name: /Added Later/ })).toHaveCount(0);
  await app.close();

  // A forgotten password is changed with a key from the seller (needs the private key).
  if (existsSync(`${homedir()}/.bizpilot-license/private.pem`)) {
    ({ app, page } = await launch());
    await page.getByRole("button", { name: "Sign out" }).click();
    await page.getByRole("link", { name: "Forgot password?" }).click();
    const code = await page.getByText(/^[0-9A-F]{4}(-[0-9A-F]{4}){3}$/).innerText();
    const args = ["scripts/license.ts", "reset", code, "owner@desktop.test"];
    const changed = `New-${Date.now()}`;
    await page.getByLabel("Email").fill("owner@desktop.test");
    await page.getByLabel("Reset key").fill(execFileSync("node", args, { encoding: "utf8" }));
    await page.getByLabel("New password").fill(changed);
    await page.getByRole("button", { name: "Change password" }).click();
    await page.waitForURL(/\/login/); // the reset screen has an Email box too
    await page.getByLabel("Email").fill("owner@desktop.test");
    await page.getByLabel("Password").fill(changed);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("link", { name: "Inventory" })).toBeVisible();
    await app.close();
  }
});
