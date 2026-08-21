const { test, expect } = require("@playwright/test");
const BASE_URL = process.env.BASE_URL || "http://127.0.0.1:4174";

test.use({ viewport: { width: 390, height: 844 } });

test("runs a real download test and presents a capability", async ({ page }) => {
  const consoleErrors = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });

  await page.goto(`${BASE_URL}/`);
  await page.getByRole("button", { name: "Test my speed" }).click();
  await expect(page.locator("body")).toHaveClass(/is-testing/);
  await expect(page.locator("body")).toHaveClass(/has-result/, { timeout: 35_000 });
  await expect(page.locator("#reading")).not.toHaveText("0");
  await expect(page.locator("#verdict")).not.toBeEmpty();
  expect(await page.evaluate(async () => Boolean(await navigator.serviceWorker.ready))).toBe(true);
  await page.screenshot({ path: "artifacts/mobile-result.png", fullPage: true });
  expect(consoleErrors).toEqual([]);
});

test("uses the no-travel reduced-motion variant", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${BASE_URL}/`);
  const transition = await page.locator("#scale-fill").evaluate((node) => getComputedStyle(node).transitionProperty);
  expect(transition).not.toContain("transform");
  const reachedTransform = await page.locator(".milestone").first().evaluate((node) => {
    node.classList.add("reached");
    return getComputedStyle(node).transform;
  });
  expect(reachedTransform).toBe("none");
});
