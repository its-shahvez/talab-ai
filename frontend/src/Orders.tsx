import { useEffect, useState, useRef } from "react";
import { Link, useParams } from "react-router-dom";
import {
  Bell,
  BellOff,
  ChefHat,
  Check,
  Clock,
  Maximize,
  Printer,
  Download,
  Share2,
  ArrowRight,
} from "lucide-react";
import {
  AI,
  api,
  Bill,
  CopyText,
  date,
  ErrorBox,
  Guard,
  KitchenLanguage,
  Order,
  Page,
  refresh,
  sar,
  Status,
  useAction,
  useData,
  useLang,
  useMe,
} from "./core";
import { translate } from "./translations";
import { Breakdown } from "./Create";
const next: Record<string, string> = {
  NEW: "ACCEPTED",
  ACCEPTED: "PREPARING",
  PREPARING: "READY",
  READY: "COMPLETED",
};
function Advance({ o, cancel = false }: { o: Order; cancel?: boolean }) {
  const { t } = useLang();
  const m = useAction(
    (status: string) =>
      api("/orders/" + o.id + "/status", { version: o.version, status }),
    refresh,
  );
  if (!next[o.status]) return null;
  return (
    <>
      <div className="actions">
        <button
          className="primary"
          disabled={m.isPending}
          onClick={() => m.mutate(next[o.status])}
        >
          <Check />
          {t("go" + next[o.status])}
        </button>
        {cancel && (
          <button
            className="danger"
            disabled={m.isPending}
            onClick={() => confirm(t("cancelConfirm")) && m.mutate("CANCELLED")}
          >
            {t("cancelOrder")}
          </button>
        )}
      </div>
      <ErrorBox error={m.error} />
    </>
  );
}
export function Kitchen() {
  const { t, ar } = useLang(),
    [lang, set] = useState(
      localStorage.getItem("kitchen") || (ar ? "ar" : "en"),
    ),
    [now, tick] = useState(Date.now()),
    [sound, enable] = useState(false),
    [online, connect] = useState(false);
  const context = useRef<AudioContext | null>(null),
    prior = useRef<string[] | null>(null),
    q = useData<Order[]>("/kitchen", 10000),
    orders = q.data || [],
    ai = useData<AI>("/ai");
  const [cache, store] = useState<Record<string, Record<string, string>>>({});
  useEffect(() => {
    const events = new EventSource("/api/v1/events");
    events.onopen = () => {
      connect(true);
      q.refetch();
    };
    events.onmessage = () => q.refetch();
    events.onerror = () => connect(false);
    const id = setInterval(() => tick(Date.now()), 10000);
    return () => {
      events.close();
      clearInterval(id);
      context.current?.close();
    };
  }, []);
  useEffect(() => {
    if (!q.data) return;
    if (
      sound &&
      prior.current &&
      orders.some(
        (o) => !prior.current!.includes(o.id) && o.status === "NEW",
      ) &&
      context.current
    ) {
      const a = context.current,
        osc = a.createOscillator(),
        gain = a.createGain();
      gain.gain.value = 0.09;
      osc.frequency.value = 740;
      osc.connect(gain).connect(a.destination);
      osc.start();
      osc.stop(a.currentTime + 0.18);
    }
    prior.current = orders.map((o) => o.id);
  }, [q.data, sound]);
  const tr = (s: string) => translate(s, lang, cache[lang]);
  const missing = Array.from(
    new Set(
      orders
        .flatMap((o) => [
          o.bill.cart.notes,
          ...o.bill.rows.flatMap((r) => [
            ...(["en", "ar"].includes(lang) ? [] : [r.en]),
            r.line.note,
            ...r.line.extras,
            r.line.size,
          ]),
        ])
        .filter(
          (x) => x && x.length <= 500 && tr(x) === x && !cache[lang]?.[x],
        ),
    ),
  ).slice(0, 50);
  const m = useAction(
    async () => ({
      lang,
      result: await api("/ai/translate", {
        lang,
        texts: missing,
        consent: true,
      }),
    }),
    (d) => store({ ...cache, [d.lang]: { ...cache[d.lang], ...d.result } }),
  );
  const full = useAction(async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  });
  function note(s: string) {
    return (
      s && (
        <p className="instruction" dir="auto">
          {tr(s)}
          {tr(s) !== s && <small dir="auto">{s}</small>}
        </p>
      )
    );
  }
  return (
    <Page
      title={t("kitchen")}
      actions={
        <>
          <span className="badge">{t(online ? "live" : "polling")}</span>
          <KitchenLanguage
            lang={lang}
            set={(v) => {
              set(v);
              localStorage.setItem("kitchen", v);
            }}
          />
          <button
            aria-label={t("sound")}
            aria-pressed={sound}
            onClick={() => {
              if (!context.current || context.current.state === "closed")
                context.current = new AudioContext();
              context.current.resume();
              enable(!sound);
            }}
          >
            {sound ? <Bell /> : <BellOff />}
          </button>
          <button aria-label={t("fullscreen")} onClick={() => full.mutate()}>
            <Maximize />
          </button>
        </>
      }
    >
      {!!missing.length && ai.data?.enabled && (
        <button disabled={m.isPending} onClick={() => m.mutate()}>
          {t("translate")}
        </button>
      )}
      <ErrorBox error={m.error || full.error} />
      <Guard q={q}>
        {!orders.length ? (
          <div className="empty panel">
            <ChefHat />
            <h2>{t("clear")}</h2>
          </div>
        ) : (
          <div className="board">
            {[...orders]
              .sort(
                (a, b) =>
                  Number(b.bill.cart.priority) - Number(a.bill.cart.priority),
              )
              .map((o) => (
                <article className={"panel tile " + o.status} key={o.id}>
                  <div className="spread">
                    <h2>#{o.number}</h2>
                    <Status value={o.status} />
                  </div>
                  <div className="spread">
                    <small>{date(o.created)}</small>
                    <b>
                      <Clock />{" "}
                      {Math.max(
                        0,
                        Math.floor((now - Date.parse(o.created)) / 60000),
                      )}{" "}
                      {t("min")}
                    </b>
                  </div>
                  {o.bill.cart.priority && (
                    <span className="badge CANCELLED">{t("priority")}</span>
                  )}
                  {o.bill.cart.allergy && (
                    <p className="alert alert-danger">{t("allergy")}</p>
                  )}
                  <section dir={lang === "ar" || lang === "ur" ? "rtl" : "ltr"}>
                    {o.bill.rows.map(({ line: x, en, ar }, i) => (
                      <div className="dish" key={i}>
                        <b>
                          {x.qty} ×{" "}
                          {lang === "ar" ? ar : lang === "en" ? en : tr(en)}
                        </b>
                        <small>
                          {[x.size, ...x.extras]
                            .filter(Boolean)
                            .map(tr)
                            .join(" · ")}
                        </small>
                        {note(x.note)}
                      </div>
                    ))}
                    {note(o.bill.cart.notes)}
                  </section>
                  <Advance o={o} />
                </article>
              ))}
          </div>
        )}
      </Guard>
    </Page>
  );
}
export function List({ recent = false }: { recent?: boolean }) {
  const { t } = useLang(),
    [page, set] = useState(0),
    [status, change] = useState(""),
    q = useData<Order[]>("/orders?page=" + page + "&status=" + status, 20000);
  return (
    <section className="panel">
      <div className="spread">
        <h2>{t(recent ? "recent" : "orders")}</h2>
        {recent ? (
          <Link to="/app/orders">{t("all")}</Link>
        ) : (
          <select
            aria-label={t("status")}
            className="compact"
            onChange={(e) => {
              set(0);
              change(e.target.value);
            }}
          >
            <option value="">{t("all")}</option>
            {[...Object.keys(next), "COMPLETED", "CANCELLED"].map((s) => (
              <option value={s} key={s}>
                {t(s)}
              </option>
            ))}
          </select>
        )}
      </div>
      <Guard q={q}>
        {!q.data?.length && (
          <div className="empty">
            <p>{t("empty")}</p>
            {!status && !page && (
              <Link className="secondary" to="/app/new">
                {t("new")} <ArrowRight className="forward" />
              </Link>
            )}
          </div>
        )}
        {q.data?.slice(0, recent ? 5 : 25).map((o) => (
          <Link className="order-row" key={o.id} to={"/app/orders/" + o.id}>
            <b>#{o.number}</b>
            <small>{date(o.created)}</small>
            <Status value={o.status} />
            <b dir="ltr">SAR {sar(o.bill.total)}</b>
            <ArrowRight className="forward" />
          </Link>
        ))}
        {!recent && (
          <div className="actions">
            <button disabled={!page} onClick={() => set(page - 1)}>
              {t("prev")}
            </button>
            <button
              disabled={q.data?.length !== 25}
              onClick={() => set(page + 1)}
            >
              {t("next")}
            </button>
          </div>
        )}
      </Guard>
    </section>
  );
}
function rows(b: Bill, arabic: boolean) {
  return b.rows.map(({ line: x, en, ar, unit, amount }, i) => (
    <div className="receipt-line" key={i}>
      <b>{arabic ? ar : en}</b> {[x.size, ...x.extras].join(" ")}
      <div dir="ltr" className="spread">
        <span>
          {x.qty} × {sar(unit)}
        </span>
        <b>{sar(amount)}</b>
      </div>
      {x.note && <small dir="auto">{x.note}</small>}
    </div>
  ));
}
export function Details({ receipt = false }: { receipt?: boolean }) {
  const { t, ar } = useLang(),
    { id } = useParams(),
    me = useMe(),
    q = useData<Order>("/orders/" + id, 15000),
    revs = useData<Bill[]>("/orders/" + id + "/revisions"),
    [arabic, set] = useState(ar),
    ref = useRef<HTMLDivElement>(null);
  const pdf = useAction(async () => {
    const [{ jsPDF }, { default: capture }] = await Promise.all([
      import("jspdf"),
      import("html2canvas"),
    ]);
    await document.fonts.ready;
    const canvas = await capture(ref.current!, {
      scale: 2,
      backgroundColor: "#fff",
    });
    const height = (80 * canvas.height) / canvas.width;
    const doc = new jsPDF({
      unit: "mm",
      format: [80, height],
      orientation: "portrait",
    });
    doc.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, 80, height);
    doc.save("Talab-" + q.data?.number + ".pdf");
  });
  const o = q.data;
  if (!o) return <Guard q={q}>{null}</Guard>;
  const b = o.bill,
    la = (en: string, a: string) => (arabic ? a : en);
  const message = [
    la("Order", "طلب") + " #" + o.number + " · " + b.restaurant,
    ...b.rows.map(
      ({ line: x, en, ar }) =>
        x.qty +
        " × " +
        (arabic ? ar : en) +
        " " +
        [x.size, ...x.extras, x.note].filter(Boolean).join(" · "),
    ),
    b.cart.notes,
    la("Total", "الإجمالي") + " SAR " + sar(b.total),
    b.minutes
      ? la("Estimated preparation", "وقت التحضير المتوقع") +
        " " +
        b.minutes +
        la(" min", " دقيقة")
      : "",
  ]
    .filter(Boolean)
    .join("\n");
  return (
    <Page
      title={t(receipt ? "receipt" : "details") + " #" + o.number}
      actions={
        <>
          {!receipt && (
            <Link className="primary" to={"/app/receipt/" + id}>
              <Printer />
              {t("receipt")}
            </Link>
          )}
          <Link className="secondary" to="/app/kitchen">
            <ChefHat />
            {t("kitchen")}
          </Link>
        </>
      }
    >
      <div className="split details">
        <section className="panel">
          <div className="spread">
            <Status value={o.status} />
            <button onClick={() => set(!arabic)}>
              {arabic ? "English" : "العربية"}
            </button>
          </div>
          <div className="receipt" ref={ref} dir={arabic ? "rtl" : "ltr"}>
            {me.logo && <img src={me.logo} alt="" />}
            <h2>{me.member.demo && arabic ? "مطبخ نخلة" : b.restaurant}</h2>
            {me.member.demo && (
              <strong>{la("SAMPLE RECEIPT", "إيصال تجريبي")}</strong>
            )}
            <p>
              <bdi dir="ltr">#{o.number}</bdi> ·{" "}
              <bdi>
                {new Date(o.created).toLocaleString(
                  arabic ? "ar-SA-u-ca-gregory" : "en-GB",
                  {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                    timeZone: "Asia/Riyadh",
                  },
                )}
              </bdi>
            </p>
            {rows(b, arabic)}
            <div className="breakdown">
              {[
                [la("Subtotal", "المجموع"), b.subtotal],
                [la("Discount", "الخصم"), b.cart.discount],
                [
                  la("VAT", "الضريبة") +
                    " " +
                    b.vat +
                    "% " +
                    (b.inclusive ? la("(included)", "(مشمولة)") : ""),
                  b.tax,
                ],
                [la("Total", "الإجمالي"), b.total],
              ].map(([k, v]) => (
                <div className="spread" key={k}>
                  <span>{k}</span>
                  <b dir="ltr">SAR {sar(v)}</b>
                </div>
              ))}
            </div>
            <p dir="auto">{b.cart.notes}</p>
            <small>
              {la(
                "Order summary · Not a tax invoice",
                "ملخص الطلب · ليس فاتورة ضريبية",
              )}
            </small>
          </div>
          <div className="actions">
            <button onClick={() => window.print()}>
              <Printer />
              {t("print")}
            </button>
            <button disabled={pdf.isPending} onClick={() => pdf.mutate()}>
              <Download /> PDF
            </button>
          </div>
          <ErrorBox error={pdf.error} />
        </section>
        <div>
          {next[o.status] && (
            <section className="panel">
              <h2>{t("status")}</h2>
              {b.cart.allergy && (
                <p className="alert alert-danger">{t("allergy")}</p>
              )}
              <Advance o={o} cancel />
              {["NEW", "ACCEPTED"].includes(o.status) && (
                <Link className="secondary mt-3" to={"/app/edit/" + id}>
                  {t("edit")}
                </Link>
              )}
            </section>
          )}
          <section className="panel">
            <h2>{t("share")}</h2>
            <p className="chat" dir={arabic ? "rtl" : "ltr"}>
              {message}
            </p>
            <small>{t("manualShare")}</small>
            <div className="actions">
              <CopyText value={message} />
              <a
                className="secondary"
                target="_blank"
                rel="noreferrer"
                href={"https://wa.me/?text=" + encodeURIComponent(message)}
              >
                <Share2 />
                WhatsApp
              </a>
            </div>
          </section>
          {revs.data?.map((r, n) => (
            <details className="panel" key={n}>
              <summary>
                {t("before")} · {revs.data!.length - n}
              </summary>
              {rows(r, arabic)}
              <Breakdown bill={r} />
            </details>
          ))}
        </div>
      </div>
    </Page>
  );
}
