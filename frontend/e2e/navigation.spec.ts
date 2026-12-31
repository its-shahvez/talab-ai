import { test, expect } from "@playwright/test";
test("demo navigation, real modification, multilingual layouts and unavailable items", async ({
  page: p,
}) => {
  await p.goto("/demo");
  await p.getByRole("button", { name: "Try Live Demo" }).click();
  const msg = p.getByLabel("Customer message"),
    parse = p.getByText("Parse order", { exact: true });
  await msg.fill("two pizzas");
  await parse.click();
  await expect(p.getByText(/No match for/)).toBeVisible();
  await msg.fill("3 chicken shawarma and 2 Pepsi");
  await parse.click();
  await p.getByText("Confirm & send to kitchen").click();
  await p.getByText("Edit order").click();
  await msg.fill("Actually make it 2 shawarma and remove Pepsi.");
  await parse.click();
  await expect(p.locator("#review")).toContainText("SAR 24.00");
  await p.getByText("Confirm changes").click();
  await expect(p.locator(".receipt")).toContainText("SAR 24.00");
  await p.getByRole("button", { name: "العربية" }).first().click();
  for (const path of [
    "dashboard",
    "new",
    "assistant",
    "voice",
    "kitchen",
    "orders",
    "menu",
    "scan",
    "analytics",
    "team",
    "settings",
    "usage",
    "audit",
    "profile",
  ]) {
    await p.goto("/app/" + path);
    await expect(p.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(p.locator("main .panel,main .tile").first()).toBeVisible();
    await expect(p.getByRole("alert")).toHaveCount(0);
    for (const width of [360, 768, 1024, 1440]) {
      await p.setViewportSize({ width, height: 850 });
      expect
        .soft(
          await p.evaluate(() => document.documentElement.scrollWidth),
          path + " " + width,
        )
        .toBe(width);
    }
    if (path === "new")
      await p.screenshot({ path: "../docs/screens/order-ar.png" });
  }
});
