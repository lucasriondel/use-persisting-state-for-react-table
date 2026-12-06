import { expect, test } from "@playwright/test";
import { waitForDataToLoad } from "./helpers";

const savedInLocalStorage = (page: import("@playwright/test").Page) =>
  page.evaluate(() => JSON.parse(localStorage.getItem("e2e-test-table") ?? "{}"));

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.clear();
    history.replaceState({}, "", "/");
  });
  await page.reload();
  await waitForDataToLoad(page);
});

test.describe("storage targets", () => {
  test("a Filter set to local storage is saved there, not in the URL", async ({ page }) => {
    await page.getByTestId("last-name-filter").fill("Smith");
    await waitForDataToLoad(page);

    await expect(page).not.toHaveURL(/lastName/);
    expect(await savedInLocalStorage(page)).toEqual({ lastName: "Smith" });
    const lastNames = page.locator('[data-testid^="cell-lastName-"]');
    await expect(lastNames.first()).toBeVisible();
    for (const name of await lastNames.allTextContents()) expect(name.toLowerCase()).toContain("smith");
  });

  test("restores both targets side by side after a reload", async ({ page }) => {
    await page.getByTestId("first-name-filter").fill("a");
    await page.getByTestId("last-name-filter").fill("s");
    await waitForDataToLoad(page);
    const rowCount = await page.getByTestId("row-count").textContent();

    await page.reload();
    await waitForDataToLoad(page);

    await expect(page.getByTestId("first-name-filter")).toHaveValue("a");
    await expect(page.getByTestId("last-name-filter")).toHaveValue("s");
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 2");
    await expect(page.getByTestId("row-count")).toHaveText(rowCount ?? "");
    await expect(page).toHaveURL(/[?&]test-table\.firstName=a(&|$)/);
    expect(await savedInLocalStorage(page)).toEqual({ lastName: "s" });
  });

  test("the local storage value survives leaving the page with a clean URL", async ({ page }) => {
    await page.getByTestId("last-name-filter").fill("Smith");
    await waitForDataToLoad(page);

    await page.goto("/");
    await waitForDataToLoad(page);

    await expect(page.getByTestId("last-name-filter")).toHaveValue("Smith");
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 1");
  });

  test("a local storage Filter ignores a same-named search param", async ({ page }) => {
    await page.goto("/?test-table.lastName=Smith");
    await waitForDataToLoad(page);

    await expect(page.getByTestId("last-name-filter")).toHaveValue("");
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 0");
  });

  test("clearing a local storage Filter removes it from local storage", async ({ page }) => {
    await page.getByTestId("last-name-filter").fill("Smith");
    await waitForDataToLoad(page);
    await page.getByTestId("last-name-filter").fill("");
    await waitForDataToLoad(page);

    expect(await savedInLocalStorage(page)).toEqual({});
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 0");
  });
});
