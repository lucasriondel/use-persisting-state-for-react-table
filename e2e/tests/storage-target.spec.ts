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
    await page.getByTestId("email-filter").fill("user1");
    await waitForDataToLoad(page);

    await expect(page).not.toHaveURL(/email/);
    expect(await savedInLocalStorage(page)).toEqual({ email: "user1" });
    const emails = page.locator('[data-testid^="cell-email-"]');
    await expect(emails.first()).toBeVisible();
    for (const email of await emails.allTextContents()) expect(email).toContain("user1");
  });

  test("restores both targets side by side after a reload", async ({ page }) => {
    await page.getByTestId("first-name-filter").fill("a");
    await page.getByTestId("email-filter").fill("1");
    await waitForDataToLoad(page);
    const rowCount = await page.getByTestId("row-count").textContent();

    await page.reload();
    await waitForDataToLoad(page);

    await expect(page.getByTestId("first-name-filter")).toHaveValue("a");
    await expect(page.getByTestId("email-filter")).toHaveValue("1");
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 2");
    await expect(page.getByTestId("row-count")).toHaveText(rowCount ?? "");
    await expect(page).toHaveURL(/[?&]test-table\.firstName=a(&|$)/);
    expect(await savedInLocalStorage(page)).toEqual({ email: "1" });
  });

  test("the local storage value survives leaving the page with a clean URL", async ({ page }) => {
    await page.getByTestId("email-filter").fill("user1");
    await waitForDataToLoad(page);

    await page.goto("/");
    await waitForDataToLoad(page);

    await expect(page.getByTestId("email-filter")).toHaveValue("user1");
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 1");
  });

  test("a local storage Filter ignores a same-named search param", async ({ page }) => {
    await page.goto("/?test-table.email=user1");
    await waitForDataToLoad(page);

    await expect(page.getByTestId("email-filter")).toHaveValue("");
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 0");
  });

  test("clearing a local storage Filter removes it from local storage", async ({ page }) => {
    await page.getByTestId("email-filter").fill("user1");
    await waitForDataToLoad(page);
    await page.getByTestId("email-filter").fill("");
    await waitForDataToLoad(page);

    expect(await savedInLocalStorage(page)).toEqual({});
    await expect(page.getByTestId("current-state")).toHaveText("Column Filters: 0");
  });
});
