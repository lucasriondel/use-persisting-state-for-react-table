import { expect, test } from "@playwright/test";
import { waitForDataToLoad } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.clear();
    history.replaceState({}, "", "/");
  });
  await page.reload();
  await waitForDataToLoad(page);
});

test.describe("customFilter", () => {
  test("filters the table and saves the value through its codec", async ({ page }) => {
    await page.getByTestId("last-name-range-filter").selectOption("N-Z");
    await waitForDataToLoad(page);

    await expect(page).toHaveURL(/[?&]test-table\.lastName=N-Z(&|$)/);
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 1");
    const lastNames = page.locator('[data-testid^="cell-lastName-"]');
    await expect(lastNames.first()).toBeVisible();
    for (const name of await lastNames.allTextContents()) expect(name[0]! >= "N").toBe(true);
  });

  test("restores the value after a reload", async ({ page }) => {
    await page.getByTestId("last-name-range-filter").selectOption("A-M");
    await waitForDataToLoad(page);
    const rowCount = await page.getByTestId("row-count").textContent();

    await page.reload();
    await waitForDataToLoad(page);

    await expect(page.getByTestId("last-name-range-filter")).toHaveValue("A-M");
    await expect(page.getByTestId("row-count")).toHaveText(rowCount ?? "");
  });

  test("ignores a shared URL value its codec rejects", async ({ page }) => {
    await page.goto("/?test-table.lastName=whatever");
    await waitForDataToLoad(page);
    await expect(page.getByTestId("last-name-range-filter")).toHaveValue("");
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 0");
  });
});
