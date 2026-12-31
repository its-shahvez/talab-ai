import { test, expect, Page } from "@playwright/test";

async function screenshot(p: Page, name: string) {
  await p.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      Array.from(document.images, (img) => img.decode().catch(() => {})),
    );
  });
  await p.screenshot({
    path: "../docs/screens/" + name + ".png",
    fullPage: true,
    animations: "disabled",
  });
}
async function layout(p: Page, name: string) {
  for (const width of [360, 768, 1440]) {
    await p.setViewportSize({ width, height: 960 });
    expect
      .soft(
        await p.evaluate(() => document.documentElement.scrollWidth),
        name + " " + width,
      )
      .toBe(width);
  }
}

test("deep links, demo resume, recent orders, WhatsApp preview, cancellation and logout", async ({
  page: p,
}) => {
  test.setTimeout(150000);
  const errors: string[] = [];
  p.on("pageerror", (e) => errors.push(e.name));
  p.on("response", (r) => {
    if (
      r.status() >= 400 &&
      r.url().includes("/api/") &&
      !r.url().endsWith("/me")
    )
      errors.push(r.status() + " " + new URL(r.url()).pathname);
  });
  for (const route of [
    "login",
    "register",
    "forgot",
    "reset",
    "privacy",
    "terms",
    "demo",
  ]) {
    await p.goto("/" + route);
    await expect(p.locator("h1")).toBeVisible();
    await layout(p, route);
    await screenshot(p, route);
  }
  await p.getByRole("button", { name: "Try Live Demo" }).click();
  await p.getByText("Parse order", { exact: true }).click();
  await expect(p.locator("#review")).toContainText("Local parser");
  await p.getByText("Confirm & send to kitchen").click();
  await expect(p.locator(".receipt")).toContainText("SAR 42.00");
  const detail = p.url();
  await p.reload();
  await expect(p.locator(".receipt")).toContainText("Chicken Shawarma");
  const share = new URL(
    (await p.getByRole("link", { name: "WhatsApp" }).getAttribute("href"))!,
  );
  expect(share.origin).toBe("https://wa.me");
  expect(share.searchParams.get("text")).toContain("بدون ثوم");
  expect(share.searchParams.get("text")).toContain("SAR 42.00");
  await layout(p, "details");
  await screenshot(p, "details");
  await p.getByRole("link", { name: "Receipt" }).click();
  await expect(p.locator("h1")).toContainText("Receipt");
  await p.reload();
  await expect(p.locator(".receipt")).toContainText("SAMPLE RECEIPT");
  await layout(p, "receipt");
  await p.getByRole("button", { name: "العربية" }).last().click();
  await expect(p.locator(".receipt")).toContainText("شاورما");
  await screenshot(p, "receipt");
  await p.getByRole("link", { name: "Edit order" }).click();
  await expect(p.locator("#review")).toContainText("42.00");
  await layout(p, "modify");
  await screenshot(p, "modify");
  await p.goto("/demo");
  await p.getByRole("button", { name: "Try Live Demo" }).click();
  await p.waitForURL("/app/new");
  for (const route of [
    "dashboard",
    "new",
    "assistant",
    "voice",
    "orders",
    "menu",
    "scan",
    "kitchen",
    "team",
    "settings",
    "usage",
    "profile",
    "audit",
    "analytics",
  ]) {
    await p.goto("/app/" + route);
    await expect(p.locator("main .panel,main .tile").first()).toBeVisible();
    await expect(p.locator("main .loading")).toHaveCount(0);
    await expect(p.getByRole("alert")).toHaveCount(0);
    if (["dashboard", "analytics", "orders"].includes(route)) {
      await expect(p.locator(".order-row")).toContainText("42.00");
      if (route !== "orders") {
        await expect(p.getByText("Recent orders")).toBeVisible();
        await expect(p.locator(".stats")).toContainText("42.00");
        await expect(
          p.locator(".recharts-bar-rectangle").first(),
        ).toBeAttached();
      }
    }
    if (route === "kitchen") {
      for (const [lang, word] of [
        ["ur", "لہسن کے بغیر"],
        ["bn", "রসুন ছাড়া"],
        ["hi", "बिना लहसुन के"],
        ["ar", "شاورما دجاج"],
        ["en", "Chicken Shawarma"],
      ]) {
        await p.getByLabel("Kitchen language").selectOption(lang);
        await expect(p.locator(".board")).toContainText(word);
      }
    }
    await layout(p, route);
    if (["dashboard", "analytics"].includes(route))
      await expect(p.locator(".recharts-wrapper")).toHaveCSS("width", /^[1-9]/);
    await screenshot(p, route === "kitchen" ? "kitchen-en" : route);
  }
  await p.goto("/app/dashboard");
  await p.reload();
  await p.locator(".order-row").click();
  expect(p.url()).toBe(detail);
  p.once("dialog", (d) => d.accept());
  await p.getByText("Cancel order", { exact: true }).click();
  await expect(p.getByText("Cancelled", { exact: true })).toBeVisible();
  await p.goto("/app/dashboard");
  await expect(p.locator(".stats")).toContainText("SAR 0.00");
  await expect(p.locator(".order-row")).toContainText("Cancelled");
  await p.getByText("Exit demo", { exact: true }).click();
  await p.waitForURL("/");
  await p.goto(detail);
  await p.waitForURL("/login");
  expect(errors).toEqual([]);
});
