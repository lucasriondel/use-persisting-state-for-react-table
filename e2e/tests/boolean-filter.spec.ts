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

test.describe("booleanFilter", () => {
  test("filters the table and saves false in the URL", async ({ page }) => {
    await page.getByTestId("active-filter").selectOption("false");
    await waitForDataToLoad(page);

    await expect(page).toHaveURL(/[?&]test-table\.active=false(&|$)/);
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 1");
    const cells = page.locator('[data-testid^="cell-active-"]');
    await expect(cells.first()).toBeVisible();
    for (const text of await cells.allTextContents()) expect(text).toBe("No");
  });

  test("restores the value after a reload", async ({ page }) => {
    await page.getByTestId("active-filter").selectOption("true");
    await waitForDataToLoad(page);
    const rowCount = await page.getByTestId("row-count").textContent();

    await page.reload();
    await waitForDataToLoad(page);

    await expect(page.getByTestId("active-filter")).toHaveValue("true");
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 1");
    await expect(page.getByTestId("row-count")).toHaveText(rowCount ?? "");
  });

  test("ignores a shared URL value that is not a boolean", async ({ page }) => {
    await page.goto("/?test-table.active=yes");
    await waitForDataToLoad(page);
    await expect(page.getByTestId("active-filter")).toHaveValue("");
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 0");
  });

  test("clearing the value removes it from the URL", async ({ page }) => {
    await page.getByTestId("active-filter").selectOption("false");
    await waitForDataToLoad(page);
    await page.getByTestId("active-filter").selectOption("");
    await waitForDataToLoad(page);

    await expect(page).not.toHaveURL(/active/);
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 0");
  });
});
