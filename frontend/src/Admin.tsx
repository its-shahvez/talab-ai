import { useState } from "react";
import { Link } from "react-router-dom";
import {
  api,
  AI,
  date,
  ErrorBox,
  Guard,
  jpeg,
  Page,
  refresh,
  useAction,
  useData,
  useLang,
  useMe,
} from "./core";
export function Admin({ page }: { page: string }) {
  const u = useMe(),
    { t, l } = useLang(),
    demo = u.member.demo;
  const [n, set] = useState(0),
    [logo, change] = useState(u.logo);
  const team = useData<
    { id: string; name: string; email: string; role: string }[]
  >(page === "team" && !demo ? "/team" : "");
  const logs = useData<{ created: string; name: string; action: string }[]>(
    page === "audit" ? "/audit?page=" + n : "",
  );
  const ai = useData<AI>(page === "usage" ? "/ai" : "");
  const photo = useAction(jpeg, change);
  const save = useAction(async (form: HTMLFormElement) => {
    const data = Object.fromEntries(new FormData(form)) as Record<
      string,
      unknown
    >;
    if (page === "settings") {
      data.logo = logo;
      data.inclusive = !!data.inclusive;
    }
    await api(page === "profile" ? "/me" : "/" + page, data);
    if (page === "team") form.reset();
  }, refresh);
  const remove = useAction(
    (path: string) => api(path, undefined, "DELETE"),
    refresh,
  );
  const name = (
    <label>
      {t("name")}
      <input
        required
        name="name"
        defaultValue={page === "profile" ? u.name : ""}
      />
    </label>
  );
  return (
    <Page title={t(page)}>
      {page === "team" && !demo && (
        <Guard q={team}>
          <section className="panel">
            {team.data?.map((m) => (
              <div className="spread line" key={m.id}>
                <div>
                  {m.name}
                  <small>{m.email}</small>
                </div>
                <StatusRole role={m.role} />
                {m.role !== "OWNER" && (
                  <button
                    className="danger"
                    onClick={() =>
                      confirm(t("remove") + " " + m.name + "?") &&
                      remove.mutate("/team/" + m.id)
                    }
                  >
                    {t("remove")}
                  </button>
                )}
              </div>
            ))}
          </section>
        </Guard>
      )}
      {["team", "settings", "profile"].includes(page) && (
        <section className="panel narrow">
          {demo && page !== "settings" ? (
            <>
              <div className="spread">
                <h2>{u.restaurant}</h2>
                <StatusRole role={u.member.role} />
              </div>
              <p className="mt-3">{t("demoOnly")}</p>
              {page === "team" && (
                <div className="role-guide">
                  {[
                    [
                      "MANAGER",
                      l(
                        "Update menus and review sales.",
                        "تحديث القائمة ومراجعة المبيعات",
                      ),
                    ],
                    [
                      "CASHIER",
                      l(
                        "Take orders and share receipts.",
                        "استقبال الطلبات ومشاركة الإيصالات",
                      ),
                    ],
                    [
                      "CHEF",
                      l(
                        "Prepare orders from kitchen tickets.",
                        "تحضير الطلبات من تذاكر المطبخ",
                      ),
                    ],
                  ].map(([role, desc]) => (
                    <div className="spread line" key={role}>
                      <StatusRole role={role} />
                      <small>{desc}</small>
                    </div>
                  ))}
                </div>
              )}
              <Link className="primary mt-3" to="/register">
                {t("register")}
              </Link>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                save.mutate(e.currentTarget);
              }}
            >
              {page === "profile" ? (
                <>
                  {name}
                  <p>
                    {u.email} · {t(u.member.role)}
                  </p>
                  <Link to="/forgot">{t("forgot")}</Link>
                </>
              ) : page === "team" ? (
                <>
                  <h2>{t("employee")}</h2>
                  {name}
                  <label>
                    {t("email")}
                    <input type="email" required name="email" />
                  </label>
                  <label>
                    {t("password")}
                    <input
                      required
                      autoComplete="new-password"
                      type="password"
                      minLength={10}
                      maxLength={72}
                      name="password"
                    />
                  </label>
                  <label>
                    {t("role")}
                    <select name="role">
                      {["CHEF", "MANAGER", "CASHIER"].map((r) => (
                        <option key={r} value={r}>
                          {t(r)}
                        </option>
                      ))}
                    </select>
                  </label>
                </>
              ) : (
                <>
                  <label>
                    {t("restaurant")}
                    <input
                      name="restaurant"
                      required
                      defaultValue={u.restaurant}
                    />
                  </label>
                  {logo && <img className="photo" src={logo} alt="" />}
                  <label>
                    {t("logo")}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        e.target.files && photo.mutate(e.target.files[0])
                      }
                    />
                  </label>
                  <label>
                    {t("vat")} %
                    <input
                      name="vat"
                      required
                      type="number"
                      min={0}
                      max={100}
                      step=".01"
                      defaultValue={u.vat}
                    />
                  </label>
                  <label className="check">
                    <input
                      name="inclusive"
                      type="checkbox"
                      defaultChecked={u.inclusive}
                    />
                    {t("included")}
                  </label>
                  <label>
                    {t("estimate")}
                    <input
                      name="minutes"
                      required
                      type="number"
                      min={0}
                      max={720}
                      defaultValue={u.minutes}
                    />
                  </label>
                  <label>
                    {t("retention")}
                    <input
                      name="retention"
                      required
                      type="number"
                      min={1}
                      max={3650}
                      defaultValue={u.retention}
                    />
                  </label>
                </>
              )}
              <button
                className="primary"
                disabled={save.isPending || photo.isPending}
              >
                {t("save")}
              </button>
            </form>
          )}
          {page === "settings" && (
            <button
              className="danger mt-4"
              onClick={() =>
                confirm(t("purgeConfirm")) && remove.mutate("/history")
              }
            >
              {t("purge")}
            </button>
          )}
        </section>
      )}
      <ErrorBox error={save.error || remove.error || photo.error} />
      {(save.isSuccess || remove.isSuccess) && (
        <p className="badge" role="status">
          {t("saved")}
        </p>
      )}
      {page === "usage" && (
        <Guard q={ai}>
          <section className="panel narrow">
            <h2>{ai.data?.textEnabled ? "Gemini" : t("local")}</h2>
            <p>
              {demo ? t("sessionUsed") : l("Requests today", "طلبات اليوم")}{" "}
              <b dir="ltr">
                {ai.data?.used} / {ai.data?.limit}
              </b>
              {ai.data?.textEnabled && (
                <progress
                  aria-label={t("usage")}
                  max={ai.data.limit || 1}
                  value={ai.data.used}
                />
              )}
            </p>
            {ai.data?.textEnabled && (
              <p>{t(demo ? "sampleOnly" : "consent")}</p>
            )}
            {ai.data?.textEnabled && !ai.data.available && (
              <p>{t("quotaLocal")}</p>
            )}
            {!ai.data?.enabled && <p>{t("offline")}</p>}
          </section>
        </Guard>
      )}
      {page === "audit" && (
        <Guard q={logs}>
          <section className="panel">
            {!logs.data?.length && <p>{t("empty")}</p>}
            {logs.data?.map((x, i) => (
              <div key={i} className="spread line">
                <small>{date(x.created)}</small>
                <b>{demo ? t("demo") : x.name}</b>
                {x.action}
              </div>
            ))}
            <div className="actions">
              <button disabled={!n} onClick={() => set(n - 1)}>
                {t("prev")}
              </button>
              <button
                disabled={logs.data?.length !== 50}
                onClick={() => set(n + 1)}
              >
                {t("next")}
              </button>
            </div>
          </section>
        </Guard>
      )}
    </Page>
  );
}
function StatusRole({ role }: { role: string }) {
  const { t } = useLang();
  return <span className="badge">{t(role)}</span>;
}
