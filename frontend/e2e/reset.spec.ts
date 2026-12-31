import { test, expect } from "@playwright/test";
test("Mailpit reset and new password login", async ({ page: p, request }) => {
  test.skip(
    !process.env.MAILPIT_URL,
    "Set MAILPIT_URL to the local Mailpit HTTP origin",
  );
  const email = "recovery" + Date.now() + "@example.test",
    pw = crypto.randomUUID();
  await p.goto("/register");
  await p.getByLabel("Restaurant name").fill("Reset test");
  await p.getByLabel("Name", { exact: true }).fill("User");
  await p.getByLabel("Email").fill(email);
  await p.getByLabel(/Password/).fill(crypto.randomUUID());
  await p.getByRole("button", { name: "Create account" }).click();
  await p.getByRole("button", { name: "Sign out" }).click();
  await p.waitForURL("/");
  await p.goto("/forgot");
  await p.getByLabel("Email").fill(email);
  await p.getByRole("button", { name: "Forgot password?" }).click();
  await expect(p.getByRole("status")).toBeVisible();
  const mail = process.env.MAILPIT_URL + "/api/v1";
  let id = "";
  await expect
    .poll(async () => {
      const inbox = await (await request.get(mail + "/messages")).json();
      id = inbox.messages.find((x: any) =>
        x.To.some((r: any) => r.Address === email),
      )?.ID;
      return !!id;
    })
    .toBe(true);
  const text = (await (await request.get(mail + "/message/" + id)).json()).Text;
  const link = text.match(/https?:\/\/[^\s/]+\/reset#[0-9a-f-]+/)[0];
  expect(new URL(link).origin).toBe(new URL(p.url()).origin);
  await p.goto(link);
  await p.getByLabel(/Password/).fill(pw);
  await p.getByRole("button", { name: "Reset password" }).click();
  await expect(p.getByText("Saved successfully")).toBeVisible();
  await p.goto("/login");
  await p.getByLabel("Email").fill(email);
  await p.getByLabel(/Password/).fill(pw);
  await p.getByRole("button", { name: "Sign In" }).click();
  await expect(p.getByRole("heading", { name: "Dashboard" })).toBeVisible();
});
