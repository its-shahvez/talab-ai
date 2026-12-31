import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams, useNavigate, useLocation } from "react-router-dom";
import {
  ClipboardPaste,
  Mic,
  Plus,
  Minus,
  Trash2,
  ChefHat,
  MessageCircle,
  ShoppingBag,
  ArrowRight,
  Check,
  TriangleAlert,
} from "lucide-react";
import {
  AI,
  api,
  Bill,
  Cart,
  CopyText,
  ErrorBox,
  Guard,
  Item,
  Line,
  Order,
  Page,
  Photo,
  refresh,
  qc,
  sample,
  sar,
  useAction,
  useData,
  useLang,
  useMe,
} from "./core";
import { Voice } from "./Voice";
export function Breakdown({ bill: b }: { bill: Bill }) {
  const { t } = useLang();
  return (
    <div className="breakdown">
      {[
        [t("subtotal"), b.subtotal],
        [t("discount"), b.cart.discount],
        [
          t("vat") + " " + b.vat + "% " + (b.inclusive ? t("included") : ""),
          b.tax,
        ],
        [t("total"), b.total],
      ].map(([name, v]) => (
        <div className="spread" key={name}>
          <span>{name}</span>
          <b dir="ltr">SAR {sar(v)}</b>
        </div>
      ))}
    </div>
  );
}
export function Create() {
  const { id } = useParams(),
    q = useData<Item[]>("/menu"),
    ai = useData<AI>("/ai"),
    o = useData<Order>(id ? "/orders/" + id : "");
  const body = <Builder menu={q.data!} config={ai.data!} old={o.data} />;
  return (
    <Guard q={q}>
      <Guard q={ai}>{id ? <Guard q={o}>{body}</Guard> : body}</Guard>
    </Guard>
  );
}
type Result = {
  lines: Line[];
  issues: { en: string; ar: string }[];
  allergy: boolean;
  mode: string;
};
function Builder({
  menu,
  config,
  old,
}: {
  menu: Item[];
  config: AI;
  old?: Order;
}) {
  const { l, t, ar } = useLang(),
    me = useMe(),
    go = useNavigate(),
    path = useLocation().pathname;
  const [message, setText] = useState(
      me.member.demo && !old && !path.endsWith("voice") ? sample : "",
    ),
    [voice, toggle] = useState(path.endsWith("voice")),
    [consent, allow] = useState(false);
  const [cart, update] = useState<Cart>(
    old?.bill.cart || {
      lines: [],
      discount: 0,
      notes: "",
      priority: false,
      allergy: false,
    },
  );
  const [thread, append] = useState<string[]>([]),
    [issues, warn] = useState<Result["issues"]>([]),
    [key] = useState(() => crypto.randomUUID()),
    [mode, source] = useState("local");
  function set(value: string) {
    allow(false);
    setText(value);
  }
  const demo = me.member.demo;
  const eligible =
    config.textEnabled &&
    config.available &&
    (!demo || (!old && !cart.lines.length && config.samples.includes(message)));
  const [ready, debounce] = useState(cart);
  useEffect(() => {
    const id = setTimeout(() => debounce(cart), 150);
    return () => clearTimeout(id);
  }, [cart]);
  const bill = useQuery<Bill>({
    queryKey: ["quote", ready],
    queryFn: () => api("/quote", ready),
    enabled:
      !!ready.lines.length &&
      ready.lines.every(
        (x) =>
          x.qty > 0 &&
          (!Object.keys(menu.find((i) => i.id === x.id)?.variants || {})
            .length ||
            x.size),
      ),
  });
  const parse = useAction(
    () =>
      api<Result>("/ai/parse", {
        message,
        previous: cart.lines,
        request: key,
        consent: eligible && consent,
      }),
    (r) => {
      update({ ...cart, allergy: cart.allergy || r.allergy, lines: r.lines });
      warn(r.issues);
      source(r.mode);
      if (consent) qc.invalidateQueries({ queryKey: ["/ai"] });
      append([...thread, message]);
      set("");
      if (window.innerWidth < 741)
        requestAnimationFrame(() =>
          document.getElementById("review")?.scrollIntoView({ block: "start" }),
        );
    },
  );
  const paste = useAction(
    () => navigator.clipboard.readText(),
    (s) => set(s.slice(0, 2400)),
  );
  const submit = useAction(
    () =>
      api<Order>(
        old ? "/orders/" + old.id : "/orders",
        {
          cart: { ...cart, allergy: alert },
          request: key,
          expected: bill.data!.total,
          source: mode,
          version: old?.version || 0,
        },
        old ? "PUT" : "POST",
      ),
    (o) => {
      refresh();
      go("/app/orders/" + o.id, { replace: true });
    },
  );
  function patch(p: Partial<Cart>) {
    update({ ...cart, ...p });
  }
  function line(n: number, p?: Partial<Line>) {
    patch({
      lines: p
        ? cart.lines.map((x, j) => (n === j ? { ...x, ...p } : x))
        : cart.lines.filter((_, j) => n !== j),
    });
  }
  const alert =
    cart.allergy ||
    /allerg|حساس|تحسس/i.test(
      [cart.notes, ...cart.lines.map((x) => x.note)].join(" "),
    );
  return (
    <Page
      title={
        old
          ? t("edit") + " #" + old.number
          : t(
              path.endsWith("voice")
                ? "voice"
                : path.endsWith("assistant")
                  ? "assistant"
                  : "new",
            )
      }
      actions={
        <Link className="secondary" to="/app/kitchen">
          <ChefHat />
          {t("kitchen")}
        </Link>
      }
    >
      <div className="split builder">
        <div>
          <section className="panel">
            <div className="spread">
              <h2>
                <MessageCircle />
                {t("message")}
              </h2>
              {demo && config.textEnabled && !old && (
                <small>
                  {t("sessionUsed")} · {config.used} / {config.limit}
                </small>
              )}
            </div>
            {thread.map((s, i) => (
              <p className="chat" dir="auto" key={i}>
                {s}
              </p>
            ))}
            <div className="inputbox">
              <textarea
                maxLength={2400}
                rows={5}
                aria-label={t("message")}
                placeholder={thread.length ? t("reply") : t("paste")}
                dir="auto"
                disabled={parse.isPending}
                value={message}
                onChange={(e) => set(e.target.value)}
              />
              <div className="spread">
                <div className="actions">
                  <button
                    disabled={parse.isPending}
                    onClick={() => paste.mutate()}
                  >
                    <ClipboardPaste />
                    {t("paste")}
                  </button>
                  <button aria-pressed={voice} onClick={() => toggle(!voice)}>
                    <Mic />
                    {t("voice")}
                  </button>
                </div>
                <small>
                  {message &&
                    (/[\u0600-\u06ff]/.test(message) ? "العربية" : "English")}
                </small>
              </div>
            </div>
            {voice && <Voice config={config} transcript={set} />}
            {eligible ? (
              <label className="check">
                <input
                  type="checkbox"
                  disabled={parse.isPending}
                  checked={consent}
                  onChange={(e) => allow(e.target.checked)}
                />
                {t(demo ? "demoConsent" : "consent")}
              </label>
            ) : (
              <small className="parse-hint">
                {config.textEnabled
                  ? t(config.available ? "sampleOnly" : "quotaLocal")
                  : t("local")}
              </small>
            )}
            <button
              className="primary wide"
              disabled={!message.trim() || parse.isPending}
              onClick={() => parse.mutate()}
            >
              {t(parse.isPending ? "loading" : "parse")}
              <ArrowRight className="forward" />
            </button>
            <ErrorBox error={parse.error || paste.error} />
            {mode === "quota" && config.available && (
              <p role="status">{t("quotaLocal")}</p>
            )}
            {mode === "recovered" && (
              <p className="alert alert-warning">{t("recovered")}</p>
            )}
          </section>
          {me.member.demo && !old && (
            <details className="panel samples" open={!thread.length}>
              <summary>{t("samples")}</summary>
              {(
                config.samples ?? [
                  sample,
                  "أبغى كبسة دجاج و٢ عصير مانجو",
                  "٢ فلافل و١ شاي كرك",
                  "2 large chicken burgers and fries",
                ]
              ).map((x) => (
                <button
                  disabled={parse.isPending}
                  className="sample"
                  key={x}
                  dir="auto"
                  onClick={() => set(x)}
                >
                  {x}
                </button>
              ))}
            </details>
          )}
          {old && (
            <section className="panel">
              <h3>{t("before")}</h3>
              {old.bill.rows.map((r, n) => (
                <p key={n}>
                  {r.line.qty} × {ar ? r.ar : r.en} {r.line.size}{" "}
                  {r.line.extras.join(", ")} {r.line.note}
                </p>
              ))}
              <Breakdown bill={old.bill} />
            </section>
          )}
        </div>
        <section className="panel" id="review">
          <div className="spread">
            <h2>
              <ShoppingBag />
              {t(old ? "after" : "review")}
            </h2>
            {thread.length > 0 && (
              <span className="badge" role="status">
                {mode === "gemini" ? "Gemini AI" : t("local")}
              </span>
            )}
          </div>
          {alert && (
            <div className="alert alert-danger">
              <TriangleAlert />
              {t("allergy")}
            </div>
          )}
          {issues.length > 0 && (
            <div className="alert alert-warning">
              {issues.map((x, n) => (
                <div key={n}>
                  <p>{x.en}</p>
                  <p dir="rtl">{x.ar}</p>
                  <CopyText value={ar ? x.ar : x.en} />
                </div>
              ))}
              <button onClick={() => warn([])}>
                <Check />
                {t("resolved")}
              </button>
            </div>
          )}
          {!cart.lines.length && (
            <div className="empty">
              <ShoppingBag />
              <p>{t("noLines")}</p>
            </div>
          )}
          {cart.lines.map((x, n) => {
            const i = menu.find((it) => it.id === x.id);
            return (
              <div className="line" key={n}>
                <div className="spread">
                  <div className="actions">
                    <Photo src={i?.photo} />
                    <div>
                      <b>{i ? (ar ? i.ar : i.en) : t("unavailable")}</b>
                      <small>{i && (ar ? i.en : i.ar)}</small>
                    </div>
                  </div>
                  <b dir="ltr">
                    {cart === ready && bill.data
                      ? "SAR " + sar(bill.data.rows[n]?.amount)
                      : "—"}
                  </b>
                </div>
                <div className="spread">
                  <div className="actions">
                    <div className="counter">
                      <button
                        aria-label={t("decrease")}
                        disabled={x.qty <= 1}
                        onClick={() => line(n, { qty: x.qty - 1 })}
                      >
                        <Minus />
                      </button>
                      {x.qty}
                      <button
                        aria-label={t("increase")}
                        disabled={x.qty >= 99}
                        onClick={() => line(n, { qty: x.qty + 1 })}
                      >
                        <Plus />
                      </button>
                    </div>
                    {!!i && !!Object.keys(i.variants).length && (
                      <select
                        aria-label={t("size")}
                        className="compact"
                        value={x.size}
                        onChange={(e) => line(n, { size: e.target.value })}
                      >
                        <option value="">{t("size")}</option>
                        {Object.entries(i.variants).map(([v, p]) => (
                          <option key={v} value={v}>
                            {v} · {p}
                          </option>
                        ))}
                      </select>
                    )}
                    {i &&
                      Object.entries(i.modifiers).map(([m, p]) => (
                        <label className="check" key={m}>
                          <input
                            type="checkbox"
                            checked={x.extras.includes(m)}
                            onChange={(e) =>
                              line(n, {
                                extras: e.target.checked
                                  ? [...x.extras, m]
                                  : x.extras.filter((y) => y !== m),
                              })
                            }
                          />
                          {m} +{p}
                        </label>
                      ))}
                  </div>
                  <button
                    className="plain danger"
                    aria-label={t("remove")}
                    onClick={() => line(n)}
                  >
                    <Trash2 />
                  </button>
                </div>
                <input
                  maxLength={500}
                  dir="auto"
                  aria-label={t("instructions")}
                  placeholder={t("instructions")}
                  value={x.note}
                  onChange={(e) => line(n, { note: e.target.value })}
                />
              </div>
            );
          })}
          <select
            value=""
            aria-label={t("add")}
            onChange={(e) =>
              patch({
                lines: [
                  ...cart.lines,
                  {
                    id: e.target.value,
                    qty: 1,
                    size: "",
                    extras: [],
                    note: "",
                  },
                ],
              })
            }
          >
            <option disabled value="">
              ＋ {t("add")}
            </option>
            {menu.map((i) => (
              <option disabled={!i.available} value={i.id} key={i.id}>
                {ar ? i.ar : i.en} · {sar(i.price)}
              </option>
            ))}
          </select>
          {!menu.length && <Link to="/app/menu">{t("menu")}</Link>}
          {!!cart.lines.length && (
            <>
              <label>
                {t("notes")}
                <textarea
                  rows={2}
                  dir="auto"
                  maxLength={1500}
                  value={cart.notes}
                  onChange={(e) => patch({ notes: e.target.value })}
                />
              </label>
              <div className="spread">
                <label>
                  {t("discount")} (SAR)
                  <input
                    type="number"
                    min="0"
                    step=".01"
                    value={cart.discount}
                    onChange={(e) => patch({ discount: e.target.value || 0 })}
                  />
                </label>
                <div>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={cart.priority}
                      onChange={(e) => patch({ priority: e.target.checked })}
                    />
                    {t("priority")}
                  </label>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={alert}
                      disabled={alert && !cart.allergy}
                      onChange={(e) => patch({ allergy: e.target.checked })}
                    />
                    {t("allergyFlag")}
                  </label>
                </div>
              </div>
              {bill.data && ready === cart && <Breakdown bill={bill.data} />}
              <ErrorBox error={bill.error || submit.error} />
              <button
                className="primary wide"
                disabled={
                  parse.isPending ||
                  !bill.data ||
                  bill.isFetching ||
                  cart !== ready ||
                  submit.isPending ||
                  !!issues.length
                }
                onClick={() => {
                  if (!alert || confirm(t("allergy"))) submit.mutate();
                }}
              >
                <ChefHat />
                {t(
                  submit.isPending
                    ? "loading"
                    : old
                      ? "saveChanges"
                      : "confirm",
                )}
              </button>
            </>
          )}
        </section>
      </div>
    </Page>
  );
}
