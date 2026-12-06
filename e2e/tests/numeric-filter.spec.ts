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

const ageCells = '[data-testid^="cell-age-"]';
const salaryCells = '[data-testid^="cell-salary-"]';

test.describe("numericFilter", () => {
  test("filters the table and saves the number in the URL", async ({ page }) => {
    await page.getByTestId("age-filter").fill("36");
    await expect(page.getByTestId("row-count")).toHaveText("Rows: 20");

    await expect(page).toHaveURL(/[?&]test-table\.age=36(&|$)/);
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 1");
    await expect(page.locator(ageCells).first()).toBeVisible();
    for (const age of await page.locator(ageCells).allTextContents()) expect(age).toBe("36");
  });

  test("restores the number after a reload", async ({ page }) => {
    await page.getByTestId("age-filter").fill("36");
    await expect(page.getByTestId("row-count")).toHaveText("Rows: 20");

    await page.reload();
    await waitForDataToLoad(page);

    await expect(page.getByTestId("age-filter")).toHaveValue("36");
    await expect(page.getByTestId("row-count")).toHaveText("Rows: 20");
  });

  test("ignores a number outside min and max in a shared URL", async ({ page }) => {
    await page.goto("/?test-table.age=500");
    await waitForDataToLoad(page);

    await expect(page.getByTestId("age-filter")).toHaveValue("");
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 0");
  });

  test("clearing the number removes it from the URL", async ({ page }) => {
    await page.getByTestId("age-filter").fill("36");
    await waitForDataToLoad(page);
    await page.getByTestId("age-filter").fill("");
    await waitForDataToLoad(page);

    await expect(page).not.toHaveURL(/age=/);
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 0");
  });
});

test.describe("numericRangeFilter", () => {
  test("filters the table and saves the range in the URL", async ({ page }) => {
    await page.getByTestId("salary-min-filter").fill("50000");
    await page.getByTestId("salary-max-filter").fill("80000");
    await expect(page.getByTestId("row-count")).toHaveText("Rows: 191");

    await expect(page).toHaveURL(/[?&]test-table\.salary=50000%2C80000(&|$)/);
    await expect(page.locator(salaryCells).first()).toBeVisible();
    for (const salary of await page.locator(salaryCells).allTextContents()) {
      expect(Number(salary)).toBeGreaterThanOrEqual(50000);
      expect(Number(salary)).toBeLessThanOrEqual(80000);
    }
  });

  test("puts a reversed range back in order", async ({ page }) => {
    await page.getByTestId("salary-min-filter").fill("80000");
    await page.getByTestId("salary-max-filter").fill("50000");
    await waitForDataToLoad(page);

    await expect(page.getByTestId("salary-min-filter")).toHaveValue("50000");
    await expect(page.getByTestId("salary-max-filter")).toHaveValue("80000");
    await expect(page).toHaveURL(/[?&]test-table\.salary=50000%2C80000(&|$)/);
  });

  test("restores the range after a reload", async ({ page }) => {
    await page.getByTestId("salary-min-filter").fill("50000");
    await page.getByTestId("salary-max-filter").fill("80000");
    await expect(page.getByTestId("row-count")).toHaveText("Rows: 191");

    await page.reload();
    await waitForDataToLoad(page);

    await expect(page.getByTestId("salary-min-filter")).toHaveValue("50000");
    await expect(page.getByTestId("salary-max-filter")).toHaveValue("80000");
    await expect(page.getByTestId("row-count")).toHaveText("Rows: 191");
  });

  test("ignores a range with an end outside min and max in a shared URL", async ({ page }) => {
    await page.goto("/?test-table.salary=50000,900000");
    await waitForDataToLoad(page);

    await expect(page.getByTestId("salary-min-filter")).toHaveValue("");
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 0");
  });
});
