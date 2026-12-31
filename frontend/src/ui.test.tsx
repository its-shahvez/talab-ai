// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import { Access, Landing } from "./Public";
import { api, ErrorBox, qc, User, sample } from "./core";
import { Create } from "./Create";
import { Kitchen } from "./Orders";
import { Menu } from "./Menu";
import { translate } from "./translations";
import { ReactNode } from "react";
const item = {
  en: "Shawarma",
  ar: "شاورما",
  category: "Main",
  price: 12,
  available: true,
  id: "x",
  modifiers: {},
  variants: {},
  aliases: [],
  photo: "",
};
function renderApp(child: ReactNode, path = "/") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <QueryClientProvider client={qc}>
        <User.Provider value={{ member: { demo: true } } as any}>
          {child}
        </User.Provider>
      </QueryClientProvider>
    </MemoryRouter>,
  );
}
function mock() {
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async (path: string) =>
        new Response(
          JSON.stringify(
            path.endsWith("/menu")
              ? [item]
              : path.endsWith("/kitchen")
                ? []
                : path.endsWith("/ai/parse")
                  ? {
                      mode: "local",
                      issues: [],
                      lines: [
                        { id: "x", qty: 3, note: "", size: "", extras: [] },
                      ],
                    }
                  : path.endsWith("/quote")
                    ? {
                        rows: [{ amount: 36 }],
                        cart: { discount: 0 },
                        total: 36,
                        subtotal: 36,
                        tax: 0,
                        vat: 0,
                      }
                    : { enabled: false, token: "test" },
          ),
        ),
    ),
  );
}
afterEach(() => {
  cleanup();
  qc.clear();
  vi.unstubAllGlobals();
});
test("a warming server retries reads but never replays a mutation", async () => {
  vi.useFakeTimers();
  try {
    const calls = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 503 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true })))
      .mockResolvedValueOnce(new Response(JSON.stringify({ token: "fixture" })))
      .mockResolvedValueOnce(new Response(null, { status: 502 }));
    vi.stubGlobal("fetch", calls);
    const result = api("/menu");
    await vi.advanceTimersByTimeAsync(1100);
    expect(await result).toEqual({ ok: true });
    await expect(api("/auth/demo", {})).rejects.toThrow();
    expect(calls).toHaveBeenCalledTimes(4);
  } finally {
    vi.useRealTimers();
  }
});
test("login rejects incomplete credentials", async () => {
  renderApp(<Access />, "/login");
  fireEvent.click(screen.getByRole("button", { name: "Sign In" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Check the required fields",
  );
});
test("safe error message", () => {
  renderApp(<ErrorBox error={Error("invalid")} />);
  expect(screen.getByRole("alert")).toHaveTextContent("Check");
});
test("local parser populates a review and uses a server quote", async () => {
  mock();
  renderApp(<Create />);
  expect(await screen.findByDisplayValue(sample)).toBeVisible();
  fireEvent.click(screen.getByText("Parse order"));
  expect(await screen.findByText("Confirm & send to kitchen")).toBeVisible();
  await waitFor(() => expect(screen.getAllByText("SAR 36.00")).toHaveLength(3));
});
test("menu editing form", async () => {
  mock();
  renderApp(<Menu />);
  await screen.findByText("Shawarma");
  fireEvent.click(screen.getByText("Add item"));
  expect(screen.getByLabelText("English name")).toBeRequired();
});
test("empty kitchen and cleanup", async () => {
  mock();
  vi.stubGlobal(
    "EventSource",
    class {
      close() {}
    },
  );
  renderApp(<Kitchen />);
  expect(await screen.findByText("No active tickets")).toBeVisible();
});
test("Hindi negation and original fallback", () => {
  expect(translate("بدون ثوم", "hi")).toBe("बिना लहसुन के");
  expect(translate("special", "bn")).toBe("special");
});
test("RTL switch", async () => {
  renderApp(<Landing />);
  fireEvent.click(screen.getByRole("button", { name: "العربية" }));
  await waitFor(() => expect(document.documentElement.dir).toBe("rtl"));
  fireEvent.click(screen.getByRole("button", { name: "English" }));
});
