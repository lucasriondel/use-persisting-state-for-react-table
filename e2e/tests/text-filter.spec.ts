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

test.describe("textFilter", () => {
  test("filters the table and saves the text in the URL", async ({ page }) => {
    await page.getByTestId("first-name-filter").fill("Jane");
    await waitForDataToLoad(page);

    await expect(page).toHaveURL(/[?&]test-table\.firstName=Jane(&|$)/);
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 1");
    const firstNames = page.locator('[data-testid^="cell-firstName-"]');
    await expect(firstNames.first()).toBeVisible();
    for (const name of await firstNames.allTextContents()) expect(name.toLowerCase()).toContain("jane");
  });

  test("restores the typed text after a reload", async ({ page }) => {
    await page.getByTestId("first-name-filter").fill("Jane");
    await waitForDataToLoad(page);
    const rowCount = await page.getByTestId("row-count").textContent();

    await page.reload();
    await waitForDataToLoad(page);

    await expect(page.getByTestId("first-name-filter")).toHaveValue("Jane");
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 1");
    await expect(page.getByTestId("row-count")).toHaveText(rowCount ?? "");
  });

  test("restores digits as text, not as a number", async ({ page }) => {
    await page.getByTestId("first-name-filter").fill("123");
    await waitForDataToLoad(page);
    await expect(page).toHaveURL(/[?&]test-table\.firstName=123(&|$)/);

    await page.reload();
    await waitForDataToLoad(page);

    await expect(page.getByTestId("first-name-filter")).toHaveValue("123");
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 1");
    await expect(page.getByTestId("row-count")).toHaveText("Rows: 0");
  });

  test("restores the text from a shared URL", async ({ page }) => {
    await page.goto("/?test-table.firstName=Jane");
    await waitForDataToLoad(page);
    await expect(page.getByTestId("first-name-filter")).toHaveValue("Jane");
  });

  test("clearing the text removes it from the URL", async ({ page }) => {
    await page.getByTestId("first-name-filter").fill("Jane");
    await waitForDataToLoad(page);
    await page.getByTestId("first-name-filter").fill("");
    await waitForDataToLoad(page);

    await expect(page).not.toHaveURL(/firstName/);
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 0");
  });
});
