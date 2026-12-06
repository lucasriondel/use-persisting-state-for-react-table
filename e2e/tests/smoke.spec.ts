import { expect, test } from "@playwright/test";

test("test app renders", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("app-title")).toBeVisible();
});
