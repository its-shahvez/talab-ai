import { useState, useEffect, createContext, useContext } from "react";
import { QueryClient, useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Globe, LoaderCircle, Utensils, Check, Copy } from "lucide-react";
import i18n from "i18next";
import { initReactI18next, useTranslation } from "react-i18next";
import { strings } from "./locales";
export type Item = {
  id?: string;
  en: string;
  ar: string;
  category: string;
  price: number | string;
  photo: string;
  description: string;
  aliases: string[];
  variants: Record<string, string | number>;
  modifiers: Record<string, string | number>;
  available: boolean;
};
export type Line = {
  id: string;
  qty: number;
  size: string;
  note: string;
  extras: string[];
};
export type Cart = {
  lines: Line[];
  discount: number | string;
  notes: string;
  priority: boolean;
  allergy: boolean;
};
export type Bill = {
  rows: { line: Line; en: string; ar: string; unit: number; amount: number }[];
  cart: Cart;
  vat: number;
  inclusive: boolean;
  total: number;
  tax: number;
  subtotal: number;
  minutes: number;
  restaurant: string;
};
export type Order = {
  id: string;
  number: number;
  status: string;
  created: string;
  version: number;
  bill: Bill;
  assisted: boolean;
};
export type Me = {
  member: { id: string; role: string; demo: boolean };
  restaurant: string;
  name: string;
  email: string;
  vat: number;
  inclusive: boolean;
  minutes: number;
  logo: string;
  retention: number;
};
export type AI = {
  samples: string[];
  textEnabled: boolean;
  available: boolean;
  enabled: boolean;
  limit: number;
  used: number;
  seconds: number;
  mb: number;
};
export const User = createContext<Me>(null!);
export const useMe = () => useContext(User);
export const qc = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
});
const language = localStorage.getItem("language") === "ar" ? "ar" : "en";
i18n.use(initReactI18next).init({
  resources: {
    en: {
      translation: Object.fromEntries(
        Object.entries(strings).map(([k, v]) => [k, v[0]]),
      ),
    },
    ar: {
      translation: Object.fromEntries(
        Object.entries(strings).map(([k, v]) => [k, v[1]]),
      ),
    },
  },
  lng: language,
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});
export function useLang() {
  const { t, i18n } = useTranslation();
  const ar = i18n.language === "ar";
  return { t, ar, l: (en: string, arabic: string) => (ar ? arabic : en) };
}
export function Language() {
  const { ar } = useLang();
  useEffect(() => {
    document.documentElement.dir = ar ? "rtl" : "ltr";
    document.documentElement.lang = ar ? "ar" : "en";
  }, [ar]);
  return (
    <button
      className="plain lang"
      onClick={() => {
        localStorage.setItem("language", ar ? "en" : "ar");
        i18n.changeLanguage(ar ? "en" : "ar");
      }}
    >
      <Globe />
      {ar ? "English" : "العربية"}
    </button>
  );
}
export function Logo() {
  return (
    <Link to="/" className="brand" dir="ltr">
      <img src="/logo.svg" alt="" />
      Talab <b>AI</b>
    </Link>
  );
}
export function Loading() {
  const { t } = useLang();
  return (
    <div role="status" className="loading">
      <LoaderCircle className="spin" />
      {t("loading")}
      <small>{t("waking")}</small>
    </div>
  );
}
export function ErrorBox({ error }: { error: unknown }) {
  const { t } = useLang();
  if (!error) return null;
  const key = error instanceof Error ? error.message : "";
  return (
    <div className="alert alert-danger" role="alert">
      {key in strings ? t(key) : t("error")}
    </div>
  );
}
export function CopyText({ value }: { value: string }) {
  const [ok, set] = useState(false);
  const { t } = useLang();
  const m = useAction(async () => {
    await navigator.clipboard.writeText(value);
    set(true);
    setTimeout(() => set(false), 1800);
  });
  return (
    <>
      <button className="secondary" onClick={() => m.mutate()}>
        {ok ? <Check /> : <Copy />}
        {t(ok ? "copied" : "copy")}
      </button>
      <ErrorBox error={m.error} />
    </>
  );
}
export function Photo({ src }: { src?: string }) {
  const [fail, set] = useState(false);
  return src && !fail ? (
    <img className="photo" src={src} alt="" onError={() => set(true)} />
  ) : (
    <span className="photo fallback">
      <Utensils />
    </span>
  );
}
let csrf = "";
export async function api<T = any>(
  path: string,
  body?: unknown,
  method = body === undefined ? "GET" : "POST",
): Promise<T> {
  const headers: Record<string, string> = {};
  if (method !== "GET") {
    if (!csrf) csrf = (await api("/auth/csrf")).token;
    headers["X-CSRF-TOKEN"] = csrf;
    if (!(body instanceof FormData))
      headers["Content-Type"] = "application/json";
  }
  // Only safe reads can repeat while the service is waking up.
  const request = () =>
    fetch("/api/v1" + path, {
      method,
      headers,
      body: body instanceof FormData ? body : JSON.stringify(body),
    });
  let res = await request();
  if (method === "GET") {
    for (const delay of [1000, 2500, 5000, 10000]) {
      if (![502, 503, 504].includes(res.status)) break;
      await new Promise((resolve) => setTimeout(resolve, delay));
      res = await request();
    }
  }
  if (path.startsWith("/auth/") || res.status === 403) csrf = "";
  if (
    res.ok &&
    [
      "/auth/demo",
      "/auth/login",
      "/auth/logout",
      "/auth/register",
      "/auth/reset",
    ].includes(path)
  )
    localStorage.setItem("sessionChanged", String(Date.now()));
  if ((res.status === 401 || res.status === 403) && path != "/me")
    qc.invalidateQueries({ queryKey: ["/me"] });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    throw Error("error");
  }
  if (!res.ok) throw Error(data?.error || "error");
  return data;
}
export function useData<T>(path: string, ms?: number) {
  return useQuery<T>({
    queryKey: [path],
    queryFn: () => api(path),
    enabled: !!path,
    refetchInterval: ms,
  });
}
export function useAction<T = void, R = unknown>(
  fn: (v: T) => Promise<R>,
  success?: (data: R) => void,
) {
  return useMutation({ mutationFn: fn, onSuccess: success });
}
export function refresh() {
  return qc.invalidateQueries();
}
export function date(time: string) {
  return new Date(time).toLocaleString(
    i18n.language === "ar" ? "ar-SA-u-ca-gregory" : "en-GB",
    {
      timeZone: "Asia/Riyadh",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    },
  );
}
export const sar = (n: number | string = 0) =>
  new Intl.NumberFormat("en", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(n));
export function Status({ value }: { value: string }) {
  const { t } = useLang();
  return <span className={"badge " + value}>{t(value)}</span>;
}
export function Page({
  title,
  actions,
  children,
}: {
  title: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <>
      <div className="spread page-title">
        <h1>{title}</h1>
        <div className="actions">{actions}</div>
      </div>
      {children}
    </>
  );
}
export function Guard({
  q,
  children,
}: {
  q: { isPending: boolean; error: unknown; refetch: () => unknown };
  children: React.ReactNode;
}) {
  const { t } = useLang();
  return q.isPending ? (
    <Loading />
  ) : q.error ? (
    <>
      <ErrorBox error={q.error} />
      <button onClick={() => q.refetch()}>{t("retry")}</button>
    </>
  ) : (
    children
  );
}
export const sample = "ابي ٣ شاورما دجاج بدون ثوم و٢ بيبسي";
export const languages = {
  en: "English",
  ar: "العربية",
  hi: "हिन्दी",
  ur: "اردو",
  bn: "বাংলা",
};
export function KitchenLanguage({
  lang,
  set,
}: {
  lang: string;
  set: (lang: string) => void;
}) {
  const { t } = useLang();
  return (
    <select
      className="compact"
      aria-label={t("kitchenLang")}
      value={lang}
      onChange={(e) => set(e.target.value)}
    >
      {Object.entries(languages).map(([k, v]) => (
        <option value={k} key={k}>
          {v}
        </option>
      ))}
    </select>
  );
}
export async function jpeg(file: File) {
  const img = await createImageBitmap(file);
  const ratio = Math.min(1, 640 / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = img.width * ratio;
  canvas.height = img.height * ratio;
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  img.close();
  return canvas.toDataURL("image/jpeg", 0.76);
}
