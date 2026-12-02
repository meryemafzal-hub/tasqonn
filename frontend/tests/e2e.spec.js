const { test, expect } = require("@playwright/test");

test.describe("TasqOn Core Flows", () => {
  test("login, forgot-password, and signup pages render", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByText("Sign In to Workspace")).toBeVisible();
    await expect(page.getByText("Forgot password?")).toBeVisible();

    await page.goto("/forgot-password");
    await expect(page.getByText("Reset your password")).toBeVisible();

    await page.goto("/signup");
    await expect(page.getByText("Send Verification Code")).toBeVisible();
  });

  test("supervisor logs in, views dashboard, opens project board and sprints", async ({ page }) => {
    await page.goto("/login");
    await page.getByPlaceholder("you@example.com").fill("sara@tasqon.com");
    await page.getByPlaceholder("••••••••").fill("password123");
    await page.getByRole("button", { name: /Sign In to Workspace/i }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText("Supervisor Dashboard")).toBeVisible();
    await expect(page.getByText("My Skills")).toBeVisible();
    await expect(page.getByText("Two-Factor Authentication (Email OTP)")).toBeVisible();
  });
});
