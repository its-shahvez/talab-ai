import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Download, Upload, ScanLine, Plus, Trash2, Pencil } from "lucide-react";
import Papa from "papaparse";
import {
  api,
  AI,
  ErrorBox,
  Guard,
  Item,
  jpeg,
  Page,
  Photo,
  refresh,
  sar,
  useAction,
  useData,
  useLang,
} from "./core";
const blank = {
  en: "",
  ar: "",
  category: "",
  price: "",
  aliases: "",
  variants: "",
  modifiers: "",
  description: "",
  photo: "",
  available: true,
};
type Draft = Omit<typeof blank, "price"> & {
  price: string | number;
  id?: string;
};
function pairs(map: Item["variants"]) {
  return Object.entries(map)
    .map(([n, p]) => n + "=" + p)
    .join(", ");
}
function draft(i: Item): Draft {
  return {
    ...i,
    aliases: i.aliases.join(", "),
    variants: pairs(i.variants),
    modifiers: pairs(i.modifiers),
  };
}
function list(v: string) {
  return v
    .split(/[,،]/)
    .map((x) => x.trim())
    .filter(Boolean);
}
function options(s: string) {
  return Object.fromEntries(
    list(s).map((x) => {
      const [name, p, ...rest] = x.split("=");
      if (!name.trim() || !p?.trim() || isNaN(+p) || rest.length)
        throw Error("optionFormat");
      return [name.trim(), p.trim()];
    }),
  );
}
function item(i: Draft) {
  if (
    !i.en.trim() ||
    !i.ar.trim() ||
    !i.category.trim() ||
    String(i.price).trim() === "" ||
    !Number.isFinite(+i.price)
  )
    throw Error("invalid");
  return {
    ...i,
    aliases: list(i.aliases),
    variants: options(i.variants),
    modifiers: options(i.modifiers),
  };
}
function csv(menu: Item[]) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [
        "\ufeff" +
          Papa.unparse(
            menu.map((i) => {
              const { id, photo, ...rest } = draft(i);
              return rest;
            }),
            { escapeFormulae: true },
          ),
      ],
      { type: "text/csv;charset=utf-8" },
    ),
  );
  a.download = "talab-menu.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const fields = [
  "en",
  "ar",
  "category",
  "price",
  "description",
  "aliases",
  "variants",
  "modifiers",
] as const;
export function Menu() {
  const { t, l, ar } = useLang(),
    q = useData<Item[]>("/menu"),
    ai = useData<AI>("/ai"),
    menu = q.data || [];
  const [search, type] = useState(""),
    [query, filter] = useState(""),
    [cat, choose] = useState(""),
    [page, turn] = useState(0),
    [editing, edit] = useState<Draft>(),
    [rows, review] = useState<Draft[]>(),
    [file, select] = useState<File>(),
    [available, show] = useState(false);
  const scan = useLocation().pathname.endsWith("scan");
  useEffect(() => {
    const id = setTimeout(() => {
      filter(search.toLowerCase());
      turn(0);
    }, 200);
    return () => clearTimeout(id);
  }, [search]);
  const cats = Array.from(new Set(menu.map((x) => x.category)));
  const found = menu.filter(
    (i) =>
      (!cat || cat === i.category) &&
      (!available || i.available) &&
      [i.en, i.ar, ...i.aliases].join(" ").toLowerCase().includes(query),
  );
  const save = useAction(
    async (v: Draft | Draft[] | string) =>
      typeof v === "string"
        ? api("/menu/" + v, undefined, "DELETE")
        : Array.isArray(v)
          ? api("/menu/import", { items: v.map(item) })
          : api("/menu", item(v)),
    () => {
      edit(undefined);
      review(undefined);
      turn(0);
      refresh();
    },
  );
  const photo = useAction(jpeg, (photo) =>
    edit((old) => old && { ...old, photo }),
  );
  const read = useAction(async (f: File) => {
    if (f.size > 2000000) throw Error("tooLarge");
    const data = Papa.parse<Record<string, string>>(await f.text(), {
      header: true,
      skipEmptyLines: true,
    });
    if (data.errors.length || !data.data.length || data.data.length > 100)
      throw Error("invalid");
    return data.data.map((i) => ({
      ...blank,
      ...Object.fromEntries(fields.map((k) => [k, i[k] || ""])),
      available: i.available !== "false",
    }));
  }, review);
  const extract = useAction(
    async () => {
      const form = new FormData();
      form.append("file", file!);
      form.append("consent", "true");
      return api("/ai/scan", form);
    },
    (data) => review(data.items.map((x: Draft) => ({ ...blank, ...x }))),
  );
  const duplicate = (r: Draft, n: number) =>
    [...menu, ...(rows || []).slice(0, n)].some(
      (i) => i.en.toLowerCase().trim() === r.en.toLowerCase().trim(),
    );
  return (
    <Page
      title={t(scan ? "scan" : "menu")}
      actions={
        scan ? (
          <Link className="secondary" to="/app/menu">
            {t("menu")}
          </Link>
        ) : (
          <>
            <Link className="secondary" to="/app/scan">
              <ScanLine />
              {t("scan")}
            </Link>
            <button disabled={!menu.length} onClick={() => csv(menu)}>
              <Download />
              CSV
            </button>
            <label className="secondary file">
              <Upload />
              CSV
              <input
                type="file"
                accept=".csv"
                onChange={(e) => {
                  if (e.target.files?.[0]) read.mutate(e.target.files[0]);
                  e.target.value = "";
                }}
              />
            </label>
            <button
              className="primary"
              onClick={() => {
                edit(blank);
                save.reset();
              }}
            >
              <Plus />
              {t("add")}
            </button>
          </>
        )
      }
    >
      <Guard q={q}>
        <datalist id="categories">
          {cats.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </datalist>
        {scan && !rows && (
          <section className="panel narrow">
            <h2>
              <ScanLine />
              {l("Import a menu photo", "استيراد صورة قائمة الطعام")}
            </h2>
            <p>
              {l(
                "Select a JPEG, PNG or WebP. Send only menu information. Review every field before import.",
                "اختر JPEG أو PNG أو WebP يحتوي على القائمة فقط وراجع الحقول قبل الاستيراد.",
              )}
            </p>
            {ai.data?.enabled ? (
              <>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => select(e.target.files?.[0])}
                />
                <button
                  className="primary"
                  disabled={!file || extract.isPending}
                  onClick={() => extract.mutate()}
                >
                  {extract.isPending
                    ? t("loading")
                    : l("Send image to Gemini", "إرسال الصورة إلى Gemini")}
                </button>
              </>
            ) : (
              <div className="scan-info">
                <p>{t("offline")}</p>
                <small>
                  {l(
                    "Try entering a dish and its price below. You can edit the row before saving it to the menu.",
                    "جرّب إدخال صنف وسعره يدويًا. يمكنك تعديل الصف قبل حفظه في القائمة.",
                  )}
                </small>
              </div>
            )}
            <button className="mt-2" onClick={() => review([blank])}>
              {t("manual")}
            </button>
          </section>
        )}
        {editing && (
          <section className="panel">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                save.mutate(editing);
              }}
            >
              <h2>{t(editing.id ? "editItem" : "add")}</h2>
              <div className="form-grid">
                {fields.map((k) => (
                  <label key={k}>
                    {t(k)}
                    <input
                      list={k === "category" ? "categories" : undefined}
                      required={["en", "ar", "category", "price"].includes(k)}
                      dir={k === "ar" ? "rtl" : "auto"}
                      type={k === "price" ? "number" : "text"}
                      min={0}
                      step=".01"
                      value={editing[k]}
                      onChange={(e) =>
                        edit({ ...editing, [k]: e.target.value })
                      }
                    />
                  </label>
                ))}
              </div>
              <small>{t("optionFormat")}</small>
              <div className="actions">
                <Photo src={editing.photo} />
                <label className="file secondary">
                  {t("photo")}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      e.target.files && photo.mutate(e.target.files[0])
                    }
                  />
                </label>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={editing.available}
                    onChange={(e) =>
                      edit({ ...editing, available: e.target.checked })
                    }
                  />
                  {t("available")}
                </label>
              </div>
              <div className="actions">
                <button
                  className="primary"
                  disabled={save.isPending || photo.isPending}
                >
                  {t("save")}
                </button>
                <button type="button" onClick={() => edit(undefined)}>
                  {t("cancel")}
                </button>
              </div>
            </form>
          </section>
        )}
        {rows && (
          <section className="panel">
            <h2>{t("reviewImport")}</h2>
            <p>{t("optionFormat")}</p>
            <div className="table-responsive">
              <table>
                <thead>
                  <tr>
                    {fields.map((k) => (
                      <th key={k}>{t(k)}</th>
                    ))}
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, n) => (
                    <tr key={n}>
                      {fields.map((k) => (
                        <td key={k}>
                          <input
                            className="cell"
                            aria-label={t(k)}
                            value={r[k]}
                            onChange={(e) =>
                              review(
                                rows.map((v, j) =>
                                  n === j ? { ...v, [k]: e.target.value } : v,
                                ),
                              )
                            }
                          />
                          {k === "en" && duplicate(r, n) && (
                            <small className="danger">{t("duplicate")}</small>
                          )}
                        </td>
                      ))}
                      <td>
                        <button
                          aria-label={t("remove")}
                          onClick={() => review(rows.filter((_, j) => j !== n))}
                        >
                          <Trash2 />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="actions">
              <button onClick={() => review([...rows, blank])}>
                {t("add")}
              </button>
              <button
                className="primary"
                disabled={
                  !rows.length || rows.some(duplicate) || save.isPending
                }
                onClick={() => save.mutate(rows)}
              >
                {t("import")}
              </button>
              <button onClick={() => review(undefined)}>{t("cancel")}</button>
            </div>
          </section>
        )}
        <ErrorBox
          error={save.error || extract.error || read.error || photo.error}
        />
        {save.isSuccess && (
          <p role="status" className="badge">
            {t("saved")}
          </p>
        )}
        {!scan && (
          <section className="panel">
            <div className="toolbar">
              <input
                type="search"
                aria-label={t("search")}
                placeholder={t("search")}
                value={search}
                onChange={(e) => type(e.target.value)}
              />
              <select
                aria-label={t("category")}
                value={cat}
                onChange={(e) => {
                  choose(e.target.value);
                  turn(0);
                }}
              >
                <option value="">{t("categories")}</option>
                {cats.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <label className="check">
                <input
                  type="checkbox"
                  checked={available}
                  onChange={(e) => {
                    show(e.target.checked);
                    turn(0);
                  }}
                />
                {t("available")}
              </label>
            </div>
            <div className="menu-grid">
              {found.slice(page * 12, page * 12 + 12).map((i) => (
                <article className="menu-item" key={i.id}>
                  <Photo src={i.photo} />
                  <div>
                    <b>{ar ? i.ar : i.en}</b>
                    <small>{ar ? i.en : i.ar}</small>
                    <strong>SAR {sar(i.price)}</strong>
                  </div>
                  <div className="actions">
                    <button
                      disabled={save.isPending}
                      className={"badge " + (!i.available ? "CANCELLED" : "")}
                      onClick={() =>
                        save.mutate({ ...draft(i), available: !i.available })
                      }
                    >
                      {t(i.available ? "available" : "unavailableShort")}
                    </button>
                    <button
                      aria-label={t("editItem")}
                      onClick={() => {
                        edit(draft(i));
                        window.scrollTo(0, 0);
                      }}
                    >
                      <Pencil />
                    </button>
                    <button
                      aria-label={t("remove")}
                      onClick={() =>
                        confirm(t("archive")) && save.mutate(i.id!)
                      }
                    >
                      <Trash2 />
                    </button>
                  </div>
                </article>
              ))}
            </div>
            {!found.length && <div className="empty">{t("empty")}</div>}
            {found.length > 12 && (
              <div className="actions">
                <button disabled={!page} onClick={() => turn(page - 1)}>
                  {t("prev")}
                </button>
                <button
                  disabled={found.length <= (page + 1) * 12}
                  onClick={() => turn(page + 1)}
                >
                  {t("next")}
                </button>
              </div>
            )}
          </section>
        )}
      </Guard>
    </Page>
  );
}
