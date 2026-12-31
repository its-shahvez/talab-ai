import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import { Plus } from "lucide-react";
import { Guard, Page, sar, useLang, useData } from "./core";
import { List } from "./Orders";
type Summary = {
  sales: number;
  average: number;
  orders: number;
  pending: number;
  assisted: number;
  cancelled: number;
  minutes: number;
  popular: { name: string; qty: number }[];
  hours: { hour: number; qty: number }[];
};
export default function Dashboard({
  analytics = false,
}: {
  analytics?: boolean;
}) {
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Riyadh",
  }).format(new Date());
  const [from, start] = useState(today),
    [to, end] = useState(today),
    { t } = useLang();
  const q = useData<Summary>("/analytics?from=" + from + "&to=" + to, 20000),
    s = q.data;
  return (
    <Page
      title={t(analytics ? "analytics" : "dashboard")}
      actions={
        <Link className="primary" to="/app/new">
          <Plus />
          {t("new")}
        </Link>
      }
    >
      <div className="toolbar dates">
        <label>
          {t("from")}
          <input
            type="date"
            value={from}
            max={to}
            onChange={(e) => start(e.target.value)}
          />
        </label>
        <label>
          {t("to")}
          <input
            type="date"
            min={from}
            value={to}
            onChange={(e) => end(e.target.value)}
          />
        </label>
        <button
          onClick={() => {
            start(today);
            end(today);
          }}
        >
          {t("today")}
        </button>
      </div>
      <Guard q={q}>
        {s && (
          <>
            <div className="stats">
              {(
                [
                  "sales",
                  "orders",
                  "pending",
                  "average",
                  "minutes",
                  "cancelled",
                  "assisted",
                ] as const
              ).map((k) => (
                <div className="panel" key={k}>
                  <small>{t(k)}</small>
                  <h2 dir="ltr">
                    {k === "sales" || k === "average"
                      ? "SAR " + sar(s[k])
                      : s[k] + (k === "minutes" ? " " + t("min") : "")}
                  </h2>
                </div>
              ))}
            </div>
            <div className="split charts">
              <section className="panel">
                <h2>{t("hours")}</h2>
                {s.hours.length ? (
                  <div dir="ltr">
                    <ResponsiveContainer width="100%" height={230}>
                      <BarChart
                        data={Array.from({ length: 24 }, (_, hour) => ({
                          hour,
                          qty: s.hours.find((h) => h.hour === hour)?.qty || 0,
                        }))}
                      >
                        <CartesianGrid vertical={false} stroke="#e4e9e6" />
                        <XAxis dataKey="hour" />
                        <YAxis width={28} allowDecimals={false} />
                        <Tooltip />
                        <Bar
                          isAnimationActive={false}
                          dataKey="qty"
                          name={t("orders")}
                          fill="#126b50"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="empty">{t("empty")}</p>
                )}
              </section>
              <section className="panel">
                <h2>{t("popular")}</h2>
                {!s.popular.length && <p className="empty">{t("empty")}</p>}
                {s.popular.map((p) => (
                  <p className="spread" key={p.name}>
                    {p.name}
                    <b>× {p.qty}</b>
                  </p>
                ))}
              </section>
            </div>
          </>
        )}
      </Guard>
      <List recent />
    </Page>
  );
}
