import { test, expect } from "@playwright/test";
test("responsive public site", async ({ page }) => {
  page.on("pageerror", (e) => console.error(e.message));
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [1440, 1024, 768, 390, 360]) {
    await page.setViewportSize({ width, height: width > 800 ? 960 : 844 });
    await page.screenshot({
      path: "../docs/screens/landing-" + width + ".png",
    });
    expect
      .soft(await page.evaluate(() => document.documentElement.scrollWidth))
      .toBe(width);
  }
  await page.getByText("العربية", { exact: true }).first().click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.screenshot({ path: "../docs/screens/arabic.png" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360,
  );
});
