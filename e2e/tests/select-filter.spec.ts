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

test.describe("selectFilter", () => {
  test("filters the table and saves the option in the URL", async ({ page }) => {
    await page.getByTestId("status-filter").selectOption("inactive");
    await waitForDataToLoad(page);

    await expect(page).toHaveURL(/[?&]test-table\.status=inactive(&|$)/);
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 1");
    const statuses = page.locator('[data-testid^="cell-status-"]');
    await expect(statuses.first()).toBeVisible();
    for (const status of await statuses.allTextContents()) expect(status).toBe("inactive");
  });

  test("restores the option after a reload", async ({ page }) => {
    await page.getByTestId("status-filter").selectOption("inactive");
    await expect(page).toHaveURL(/status=inactive/);

    await page.reload();
    await waitForDataToLoad(page);

    await expect(page.getByTestId("status-filter")).toHaveValue("inactive");
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 1");
    const statuses = page.locator('[data-testid^="cell-status-"]');
    await expect(statuses.first()).toBeVisible();
    for (const status of await statuses.allTextContents()) expect(status).toBe("inactive");
  });

  test("drops a saved value that is not among the options", async ({ page }) => {
    await page.goto("/?test-table.status=archived");
    await waitForDataToLoad(page);

    await expect(page.getByTestId("status-filter")).toHaveValue("");
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 0");
    await expect(page).not.toHaveURL(/status/);
  });

  test("picking All removes the option from the URL", async ({ page }) => {
    await page.getByTestId("status-filter").selectOption("active");
    await waitForDataToLoad(page);
    await page.getByTestId("status-filter").selectOption("");
    await waitForDataToLoad(page);

    await expect(page).not.toHaveURL(/status/);
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 0");
  });
});

test.describe("multiSelectFilter", () => {
  const teamsParam = (url: string) => new URL(url).searchParams.get("test-table.teams");

  test("filters the table and saves the picked options in the URL", async ({ page }) => {
    await page.getByTestId("teams-finance").check();
    await page.getByTestId("teams-dev").check();
    await waitForDataToLoad(page);

    expect(teamsParam(page.url())).toBe('["finance","dev"]');
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 1");
    const cells = page.locator('[data-testid^="cell-teams-"]');
    await expect(cells.first()).toBeVisible();
    for (const cell of await cells.allTextContents()) expect(cell).toMatch(/finance|dev/);
  });

  test("restores the picked options after a reload", async ({ page }) => {
    await page.getByTestId("teams-sales").check();
    await expect(page).toHaveURL(/teams/);

    await page.reload();
    await waitForDataToLoad(page);

    await expect(page.getByTestId("teams-sales")).toBeChecked();
    await expect(page.getByTestId("teams-finance")).not.toBeChecked();
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 1");
    const cells = page.locator('[data-testid^="cell-teams-"]');
    await expect(cells.first()).toBeVisible();
    for (const cell of await cells.allTextContents()) expect(cell).toContain("sales");
  });

  test("drops saved values that are not among the options", async ({ page }) => {
    await page.goto(`/?test-table.teams=${encodeURIComponent('["hr","marketing"]')}`);
    await waitForDataToLoad(page);

    await expect(page.getByTestId("teams-hr")).toBeChecked();
    await expect.poll(() => teamsParam(page.url())).toBe('["hr"]');
  });

  test("unpicking every option removes them from the URL", async ({ page }) => {
    await page.getByTestId("teams-hr").check();
    await waitForDataToLoad(page);
    await page.getByTestId("teams-hr").uncheck();
    await waitForDataToLoad(page);

    await expect(page).not.toHaveURL(/teams/);
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 0");
  });
});
