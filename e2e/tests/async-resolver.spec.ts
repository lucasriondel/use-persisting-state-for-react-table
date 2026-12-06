import { expect, test } from "@playwright/test";
import { waitForDataToLoad } from "./helpers";

const teamsParam = (url: string) => new URL(url).searchParams.get("test-table.teams");

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    localStorage.clear();
    history.replaceState({}, "", "/");
  });
  await page.reload();
  await waitForDataToLoad(page);
});

test.describe("async Resolver", () => {
  test("waits for the slow options after a reload, then restores the saved value", async ({ page }) => {
    await page.getByTestId("teams-hr").check();
    await expect.poll(() => teamsParam(page.url())).toBe('["hr"]');

    await page.reload();

    await expect(page.getByTestId("teams-filter-status")).toHaveText("loading");
    await expect(page.getByTestId("teams-hr")).not.toBeChecked();
    expect(teamsParam(page.url())).toBe('["hr"]');

    await expect(page.getByTestId("teams-filter-status")).toHaveText("ready");
    await waitForDataToLoad(page);
    await expect(page.getByTestId("teams-hr")).toBeChecked();
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 1");
    const cells = page.locator('[data-testid^="cell-teams-"]');
    await expect(cells.first()).toBeVisible();
    for (const cell of await cells.allTextContents()) expect(cell).toContain("hr");
  });

  test("drops saved values not among the options once they load", async ({ page }) => {
    await page.goto(`/?test-table.teams=${encodeURIComponent('["dev","marketing"]')}`);

    await expect(page.getByTestId("teams-filter-status")).toHaveText("loading");
    expect(teamsParam(page.url())).toBe('["dev","marketing"]');

    await expect(page.getByTestId("teams-filter-status")).toHaveText("ready");
    await expect(page.getByTestId("teams-dev")).toBeChecked();
    await expect.poll(() => teamsParam(page.url())).toBe('["dev"]');
  });

  test("keeps the saved value without applying it when the Resolver rejects", async ({ page }) => {
    await page.goto(`/?e2e.teamsOptions=fail&test-table.teams=${encodeURIComponent('["hr"]')}`);

    await expect(page.getByTestId("teams-filter-status")).toHaveText("error");
    await waitForDataToLoad(page);
    await expect(page.getByTestId("teams-hr")).not.toBeChecked();
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 0");
    expect(teamsParam(page.url())).toBe('["hr"]');
  });
});
