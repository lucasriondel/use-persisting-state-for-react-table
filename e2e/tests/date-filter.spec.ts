import { expect, type Page, test } from "@playwright/test";
import { waitForDataToLoad } from "./helpers";

const reset = async (page: Page) => {
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.clear();
    history.replaceState({}, "", "/");
  });
  await page.reload();
  await waitForDataToLoad(page);
};

const param = (page: Page, name: string) => new URL(page.url()).searchParams.get(`test-table.${name}`);

test.beforeEach(async ({ page }) => reset(page));

test.describe("dateFilter", () => {
  test("filters the table and saves the day in the URL", async ({ page }) => {
    await page.getByTestId("birthdate-filter").fill("2006-07-03");
    await waitForDataToLoad(page);

    await expect(page).toHaveURL(/[?&]test-table\.birthdate=2006-07-03(&|$)/);
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 1");
    await expect(page.getByTestId("row-count")).toHaveText("Rows: 1");
    await expect(page.locator('[data-testid^="cell-birthdate-"]')).toHaveText(["2006-07-03"]);
  });

  test("restores the picked day after a reload", async ({ page }) => {
    await page.getByTestId("birthdate-filter").fill("2006-07-03");
    await waitForDataToLoad(page);

    await page.reload();
    await waitForDataToLoad(page);

    await expect(page.getByTestId("birthdate-filter")).toHaveValue("2006-07-03");
    await expect(page.getByTestId("row-count")).toHaveText("Rows: 1");
  });

  test("drops a shared day outside its bounds", async ({ page }) => {
    await page.goto("/?test-table.birthdate=1939-12-31");
    await waitForDataToLoad(page);

    await expect(page.getByTestId("birthdate-filter")).toHaveValue("");
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 0");
  });

  test("ignores a shared value that is not a calendar day", async ({ page }) => {
    await page.goto("/?test-table.birthdate=2006-02-30");
    await waitForDataToLoad(page);

    await expect(page.getByTestId("birthdate-filter")).toHaveValue("");
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 0");
  });

  test("clearing the day removes it from the URL", async ({ page }) => {
    await page.getByTestId("birthdate-filter").fill("2006-07-03");
    await waitForDataToLoad(page);
    await page.getByTestId("birthdate-filter").fill("");
    await waitForDataToLoad(page);

    await expect(page).not.toHaveURL(/birthdate/);
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 0");
  });
});

test.describe("dateRangeFilter", () => {
  test("filters the table and saves the range in the URL", async ({ page }) => {
    await page.getByTestId("hiring-date-from-filter").fill("2010-01-01");
    await waitForDataToLoad(page);
    await expect(page).toHaveURL(/[?&]test-table\.hiringDate=2010-01-01\.\.(&|$)/);

    await page.getByTestId("hiring-date-to-filter").fill("2010-12-31");
    await waitForDataToLoad(page);

    expect(param(page, "hiringDate")).toBe("2010-01-01..2010-12-31");
    await expect(page.getByTestId("row-count")).toHaveText("Rows: 65");
    for (const day of await page.locator('[data-testid^="cell-hiringDate-"]').allTextContents()) {
      expect(day >= "2010-01-01" && day <= "2010-12-31").toBe(true);
    }
  });

  test("restores an open range from a shared URL", async ({ page }) => {
    await page.goto("/?test-table.hiringDate=2020-01-01..");
    await waitForDataToLoad(page);

    await expect(page.getByTestId("hiring-date-from-filter")).toHaveValue("2020-01-01");
    await expect(page.getByTestId("hiring-date-to-filter")).toHaveValue("");
    await expect(page.getByTestId("row-count")).toHaveText("Rows: 348");
  });

  test("ignores a shared range that ends before it starts", async ({ page }) => {
    await page.goto("/?test-table.hiringDate=2010-12-31..2010-01-01");
    await waitForDataToLoad(page);

    await expect(page.getByTestId("hiring-date-from-filter")).toHaveValue("");
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 0");
  });

  test("clearing both ends removes the range from the URL", async ({ page }) => {
    await page.getByTestId("hiring-date-from-filter").fill("2010-01-01");
    await waitForDataToLoad(page);
    await page.getByTestId("hiring-date-from-filter").fill("");
    await waitForDataToLoad(page);

    await expect(page).not.toHaveURL(/hiringDate/);
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 0");
  });
});

// The same URL must mean the same days wherever the browser is.
for (const timezoneId of ["Pacific/Kiritimati", "Asia/Kolkata", "America/Los_Angeles", "Pacific/Pago_Pago"]) {
  test.describe(`date Filters in ${timezoneId}`, () => {
    test.use({ timezoneId });

    test("save and restore the picked days unchanged", async ({ page }) => {
      await page.getByTestId("birthdate-filter").fill("2006-07-03");
      await waitForDataToLoad(page);
      await page.getByTestId("hiring-date-from-filter").fill("2024-03-10");
      await waitForDataToLoad(page);
      await page.getByTestId("hiring-date-to-filter").fill("2024-11-03");
      await waitForDataToLoad(page);

      expect(param(page, "birthdate")).toBe("2006-07-03");
      expect(param(page, "hiringDate")).toBe("2024-03-10..2024-11-03");

      await page.reload();
      await waitForDataToLoad(page);

      await expect(page.getByTestId("birthdate-filter")).toHaveValue("2006-07-03");
      await expect(page.getByTestId("hiring-date-from-filter")).toHaveValue("2024-03-10");
      await expect(page.getByTestId("hiring-date-to-filter")).toHaveValue("2024-11-03");
      expect(param(page, "hiringDate")).toBe("2024-03-10..2024-11-03");
    });

    test("read a shared URL as the same days", async ({ page }) => {
      await page.goto("/?test-table.birthdate=2006-07-03");
      await waitForDataToLoad(page);

      await expect(page.getByTestId("birthdate-filter")).toHaveValue("2006-07-03");
      await expect(page.locator('[data-testid^="cell-birthdate-"]')).toHaveText(["2006-07-03"]);
    });
  });
}
