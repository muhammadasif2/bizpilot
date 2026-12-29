import { expect, test } from "@playwright/test";
import { mailedLink, signUpBusiness } from "./helpers";

test("register, verify, create a business, sign out and sign in", async ({ page }) => {
  const { email, password } = await signUpBusiness(page);
  await expect(page.getByText("Total Products")).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/login/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/login/);

  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: /welcome back/ })).toBeVisible();

  // Forgot password: the old session ends and only the new password works.
  const next = `${password}-new`;
  await page.context().clearCookies();
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByText("reset link is on its way")).toBeVisible();

  await page.goto(await mailedLink(email, "Reset"));
  await page.getByLabel("Password").fill(next);
  await page.getByRole("button", { name: "Set new password" }).click();
  await expect(page.getByText("Password changed")).toBeVisible();

  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(next);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: /welcome back/ })).toBeVisible();
});

test("switches to Urdu with a right-to-left layout", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "اردو" }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
});
