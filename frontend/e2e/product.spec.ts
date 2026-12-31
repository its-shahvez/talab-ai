import { test, expect, Page } from "@playwright/test";
import { mkdirSync, statSync } from "node:fs";
const button = (p: Page, name: string) =>
  p.getByRole("button", { name, exact: true });
const link = (p: Page, name: string) =>
  p.getByRole("link", { name, exact: true });
const shot = async (p: Page, name: string) => {
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({
    path: "../docs/screens/" + name + ".png",
    fullPage: true,
  });
};
test("Arabic demo to live kitchen, receipt and sales", async ({
  page: p,
  context,
}) => {
  p.on("pageerror", (e) => console.error(e.message));
  p.on("response", (r) => {
    if (r.status() >= 400) console.error(r.status(), r.url());
  });
  await p.goto("/");
  await button(p, "Try Live Demo").first().click();
  await p
    .getByLabel("Customer message")
    .fill("ابي ٣ شاورما دجاج بدون ثوم و٢ بيبسي");
  await button(p, "Parse order").click();
  await expect(p.getByText("SAR 42.00").first()).toBeVisible();
  await expect(p.getByLabel("Special instructions").first()).toHaveValue(
    "بدون ثوم",
  );
  await shot(p, "order");
  await p.setViewportSize({ width: 390, height: 844 });
  await shot(p, "order-mobile");
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await p.setViewportSize({ width: 1440, height: 960 });
  const k = await context.newPage();
  await k.goto("/app/kitchen");
  await expect(k.getByText("Live", { exact: true })).toBeVisible();
  await button(p, "Confirm & send to kitchen").click();
  await expect(k.getByText("Chicken Shawarma", { exact: false })).toBeVisible({
    timeout: 4800,
  });
  await k.getByLabel("Kitchen language").selectOption("hi");
  await expect(k.getByText(/चिकन शावरमा/)).toBeVisible();
  await expect(k.getByText(/बिना लहसुन के/)).toBeVisible();
  await button(k, "Accept order").click();
  await button(k, "Start preparing").click();
  await expect(button(k, "Mark ready")).toBeVisible();
  await shot(k, "kitchen");
  await link(p, "Receipt").click();
  await expect(p.locator(".receipt")).toContainText("42.00");
  await button(p, "العربية").last().click();
  await expect(p.locator(".receipt")).toContainText("شاورما");
  const pending = p.waitForEvent("download", { timeout: 14000 });
  await button(p, "PDF").click();
  const file = await pending;
  expect(statSync(await file.path()).size).toBeGreaterThan(5000);
  mkdirSync("../.local", { recursive: true });
  await file.saveAs("../.local/sample.pdf");
  await p.emulateMedia({ media: "print" });
  await shot(p, "print");
  await p.emulateMedia({ media: "screen" });
  await button(k, "Mark ready").click();
  await button(k, "Complete order").click();
  await expect(k.getByText("No active tickets")).toBeVisible();
  await link(p, "Analytics").click();
  await expect(p.locator(".stats")).toContainText("42.00");
  await expect(p.getByText("Completed", { exact: true })).toBeVisible();
  await shot(p, "analytics");
  await link(p, "Menu").click();
  await expect(p.getByText("Chicken Shawarma")).toBeVisible();
  await shot(p, "menu");
});
test("Owner creates a menu and grants a chef kitchen access", async ({
  page: p,
}) => {
  const id = Date.now(),
    pw = "Test-" + crypto.randomUUID(),
    email = "owner" + id + "@example.test",
    chef = "chef" + id + "@example.test";
  await p.goto("/register");
  await p.getByLabel("Restaurant name").fill("QA Kitchen");
  await p.getByLabel("Name", { exact: true }).fill("Owner");
  await p.getByLabel("Email").fill(email);
  await p.getByLabel(/Password/).fill(pw);
  await button(p, "Create account").click();
  await link(p, "Menu").click();
  await button(p, "Add item").click();
  await p.getByLabel("English name").fill("Dates");
  await p.getByLabel("Arabic name").fill("تمر");
  await p.locator("form").getByLabel("Category").fill("Fruit");
  await p.getByLabel("Price (SAR)").fill("9.50");
  await button(p, "Save").click();
  await expect(p.locator(".menu-grid")).toContainText("Dates");
  await link(p, "Team").click();
  await p.getByLabel("Name", { exact: true }).fill("Chef");
  await p.getByLabel("Email").fill(chef);
  await p.getByLabel(/Password/).fill(pw);
  await button(p, "Save").click();
  await expect(p.getByText(chef)).toBeVisible();
  await button(p, "Sign out").click();
  await link(p, "Sign In").click();
  await p.getByLabel("Email").fill(chef);
  await p.getByLabel(/Password/).fill(pw);
  await button(p, "Sign In").click();
  await expect(p.getByText("No active tickets")).toBeVisible();
  await expect(link(p, "Menu")).toHaveCount(0);
});
