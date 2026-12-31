import { test, expect } from "@playwright/test";
test.use({
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});
test("simulated media responses, real review, menu persistence and voice quote", async ({
  page: p,
}) => {
  let scans = 0,
    clips = 0;
  await p.route("**/api/v1/ai", async (route) => {
    const r = await route.fetch();
    await route.fulfill({
      json: {
        ...(await r.json()),
        enabled: true,
        textEnabled: true,
        available: true,
      },
    });
  });
  // Intercept only the two external processing endpoints. Exercise the actual import and pricing APIs.
  await p.route("**/api/v1/ai/scan", async (route) => {
    const form = route.request().postDataBuffer()!.toString("latin1");
    expect(form).toContain("image/png");
    expect(form).toContain('name="consent"\r\n\r\ntrue');
    scans++;
    await route.fulfill({
      json: {
        items: [{ en: "Dates", ar: "تمر", category: "Fruit", price: "7" }],
      },
    });
  });
  await p.route("**/api/v1/ai/audio", async (route) => {
    const form = route.request().postDataBuffer()!.toString("latin1");
    expect(form).toContain("RIFF");
    expect(form).toContain('name="consent"\r\n\r\ntrue');
    clips++;
    await route.fulfill({ json: { text: "٢ تمر" } });
  });
  await p.goto("/register");
  await p.getByLabel("Restaurant name").fill("Date House");
  await p.getByLabel("Name", { exact: true }).fill("Demo Owner");
  await p
    .getByLabel("Email")
    .fill("qa-" + crypto.randomUUID() + "@example.test");
  await p.getByLabel(/Password/).fill(crypto.randomUUID());
  await p.getByRole("button", { name: "Create account" }).click();
  await p.getByRole("link", { name: "Menu scanner" }).click();
  const fixture = await p.evaluate(() => {
    const c = document.createElement("canvas");
    const ctx = c.getContext("2d")!;
    ctx.font = "24px sans-serif";
    ctx.fillText("Dates / تمر  7 SAR", 10, 45);
    return c.toDataURL().split(",")[1];
  });
  await p.locator('input[accept^="image/png"]').setInputFiles({
    name: "dates.png",
    mimeType: "image/png",
    buffer: Buffer.from(fixture, "base64"),
  });
  expect(scans).toBe(0);
  await p.getByText("Send image to Gemini").click();
  await expect(p.getByText("Review menu rows")).toBeVisible();
  await p.getByText("Confirm prices & import").click();
  await expect(p.getByText("Saved successfully")).toBeVisible();
  await p.goto("/app/menu");
  await expect(p.locator(".menu-grid")).toContainText("Dates");
  await p.getByRole("link", { name: "Voice order" }).click();
  await p.getByRole("button", { name: "Record" }).click();
  await p.getByRole("button", { name: /Stop [1-9]/ }).click();
  expect(clips).toBe(0);
  await p.getByRole("button", { name: /Send to Gemini/ }).click();
  await expect(p.getByLabel("Customer message")).toHaveValue("٢ تمر");
  expect([scans, clips]).toEqual([1, 1]);
  await p.getByText("Parse order", { exact: true }).click();
  await expect(p.locator("#review")).toContainText("SAR 14.00");
});
test("one-time demo consent and quota fallback with simulated availability", async ({
  page: p,
}) => {
  let requests = 0;
  await p.route("**/api/v1/ai", async (route) => {
    const r = await route.fetch();
    await route.fulfill({
      json: {
        ...(await r.json()),
        textEnabled: true,
        available: requests === 0,
      },
    });
  });
  await p.route("**/api/v1/ai/parse", async (route) => {
    const data = route.request().postDataJSON();
    expect(data.consent).toBe(true);
    requests++;
    const r = await route.fetch({ postData: { ...data, consent: false } });
    await route.fulfill({ json: { ...(await r.json()), mode: "quota" } });
  });
  await p.goto("/demo");
  await p.getByText("Try Live Demo").click();
  const consent = p.getByLabel(/Send this sample/);
  await expect(consent).not.toBeChecked();
  await consent.check();
  await p.getByLabel("Customer message").fill("custom");
  await expect(consent).toHaveCount(0);
  await p.locator(".sample").first().click();
  await expect(consent).not.toBeChecked();
  await consent.check();
  await p.getByText("Parse order", { exact: true }).click();
  await expect(p.locator("#review")).toContainText("Local parser");
  await expect(p.getByText(/AI limit reached/)).toBeVisible();
  await expect(p.locator("#review")).toContainText("SAR 42.00");
  expect(requests).toBe(1);
});
