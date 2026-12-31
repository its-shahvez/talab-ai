import { test, expect } from "@playwright/test";
test.use({
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});
test("synthetic microphone, local playback and CSV review", async ({
  page: p,
}) => {
  await p.goto("/demo");
  await p.getByRole("button", { name: "Try Live Demo" }).click();
  await p.getByRole("link", { name: "Voice order" }).click();
  await p.getByRole("button", { name: "Record" }).click();
  await expect(p.getByRole("button", { name: /Stop [1-9]/ })).toBeVisible();
  await p.getByRole("button", { name: /Stop/ }).click();
  await expect(p.locator("audio")).toHaveAttribute("src", /^blob:/);
  await p.locator("audio").evaluate(async (a: HTMLAudioElement) => {
    await a.play();
    a.pause();
  });
  await expect(
    p.getByRole("button", { name: /Send to Gemini/ }),
  ).toBeDisabled();
  await p.getByRole("button", { name: "Record" }).click();
  await p.getByRole("button", { name: "Cancel" }).click();
  await expect(p.locator("audio")).toHaveCount(0);
  await p.getByRole("link", { name: "Menu", exact: true }).click();
  await p.locator('input[accept=".csv"]').setInputFiles({
    name: "menu.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("en,ar,price,category\nDates,تمر,7,Dessert"),
  });
  await expect(p.getByText("Review menu rows")).toBeVisible();
  await p.getByRole("button", { name: "Confirm prices & import" }).click();
  await expect(p.getByText("Saved successfully")).toBeVisible();
  await p.getByRole("searchbox").fill("Dates");
  await expect(p.locator(".menu-grid")).toContainText("Dates");
  await p.getByRole("button", { name: "Available", exact: true }).click();
  await expect(p.getByRole("button", { name: "Sold out" })).toBeVisible();
});
