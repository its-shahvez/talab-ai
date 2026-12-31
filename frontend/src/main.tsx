import { lazy, Suspense, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  useNavigate,
  Navigate,
  NavLink,
  useLocation,
} from "react-router-dom";
import { QueryClientProvider } from "@tanstack/react-query";
import {
  LayoutDashboard,
  ChefHat,
  Utensils,
  ClipboardList,
  Plus,
  AudioLines,
  ChartNoAxesCombined,
  ScanLine,
  Settings,
  Users,
  History,
  UserCircle,
  LogOut,
  Menu as Bars,
  X,
  BotMessageSquare,
  Activity,
  Store,
} from "lucide-react";
import "@fontsource-variable/inter";
import "@fontsource/ibm-plex-sans-arabic/400.css";
import "@fontsource/ibm-plex-sans-arabic/600.css";
import "@fontsource/ibm-plex-sans-arabic/700.css";
import "bootstrap/dist/css/bootstrap.min.css";
import "./styles.css";
import "./app.css";
import {
  api,
  ErrorBox,
  Guard,
  Language,
  Loading,
  Logo,
  Me,
  qc,
  User,
  useAction,
  useData,
  useLang,
} from "./core";
import { Landing, Access } from "./Public";
import { Create } from "./Create";
import { Details, Kitchen, List } from "./Orders";
const Admin = lazy(() => import("./Admin").then((m) => ({ default: m.Admin })));
const Menu = lazy(() => import("./Menu").then((m) => ({ default: m.Menu })));
const Dashboard = lazy(() => import("./Dashboard"));
const links = [
  ["dashboard", LayoutDashboard, "OM"],
  ["new", Plus, "OMC"],
  ["assistant", BotMessageSquare, "OMC"],
  ["voice", AudioLines, "OMC"],
  ["kitchen", ChefHat, "OMCH"],
  ["orders", ClipboardList, "OMC"],
  ["menu", Utensils, "OM"],
  ["scan", ScanLine, "OM"],
  ["analytics", ChartNoAxesCombined, "OM"],
  ["team", Users, "O"],
  ["settings", Settings, "O"],
  ["usage", Activity, "OMCH"],
  ["audit", History, "O"],
  ["profile", UserCircle, "OMCH"],
] as const;
function Workspace() {
  const { t, ar } = useLang(),
    q = useData<Me>("/me"),
    u = q.data,
    [open, toggle] = useState(false),
    nav = useNavigate(),
    path = useLocation().pathname;
  const logout = useAction(
    () => api("/auth/logout", {}),
    () => {
      qc.clear();
      nav("/");
    },
  );
  if (q.error?.message === "loginRequired")
    return <Navigate replace to="/login" />;
  if (!u || q.error) return <Guard q={q}>{null}</Guard>;
  const code = u.member.role === "CHEF" ? "H" : u.member.role[0],
    demo = u.member.demo;
  const allowed = links.filter(([, , roles]) => roles.includes(code));
  return (
    <User.Provider value={u}>
      <div className={"workspace " + (open ? "open" : "")}>
        {open && (
          <button
            className="overlay"
            aria-label={t("cancel")}
            onClick={() => toggle(false)}
          />
        )}
        <aside>
          <div className="spread">
            <Logo />
            <button
              className="plain mobile"
              aria-label={t("cancel")}
              onClick={() => toggle(false)}
            >
              <X />
            </button>
          </div>
          <div className="restaurant">
            <Store />
            <div>
              <b>{demo && ar ? "مطبخ نخلة" : u.restaurant}</b>
              <small>{t(demo ? "demo" : u.member.role)}</small>
            </div>
          </div>
          <nav>
            {allowed.map(([k, Icon]) => (
              <NavLink key={k} to={"/app/" + k} onClick={() => toggle(false)}>
                <Icon />
                {t(k)}
              </NavLink>
            ))}
          </nav>
          <button className="plain" onClick={() => logout.mutate()}>
            <LogOut />
            {t(demo ? "exit" : "logout")}
          </button>
          <ErrorBox error={logout.error} />
        </aside>
        <div className="desk">
          <header className="spread">
            <button
              className="plain mobile"
              aria-label={t("menuOpen")}
              onClick={() => toggle(true)}
            >
              <Bars />
            </button>
            <div>
              {demo ? <span className="badge">{t("sampleData")}</span> : u.name}
            </div>
            <Language />
          </header>
          <main>
            <Suspense fallback={<Loading />}>
              <Routes>
                {allowed.map(([k]) => (
                  <Route
                    key={k}
                    path={k}
                    element={
                      k === "dashboard" || k === "analytics" ? (
                        <Dashboard analytics={k === "analytics"} />
                      ) : k === "menu" || k === "scan" ? (
                        <Menu key={k} />
                      ) : k === "kitchen" ? (
                        <Kitchen />
                      ) : k === "orders" ? (
                        <List />
                      ) : ["new", "assistant", "voice"].includes(k) ? (
                        <Create key={k} />
                      ) : (
                        <Admin key={k} page={k} />
                      )
                    }
                  />
                ))}
                {code !== "H" && (
                  <>
                    <Route path="orders/:id" element={<Details />} />
                    <Route path="receipt/:id" element={<Details receipt />} />
                    <Route path="edit/:id" element={<Create key={path} />} />
                  </>
                )}
                <Route
                  path="*"
                  element={<Navigate replace to={"/app/" + allowed[0][0]} />}
                />
              </Routes>
            </Suspense>
          </main>
        </div>
      </div>
    </User.Provider>
  );
}
window.addEventListener("storage", (event) => {
  if (event.key === "sessionChanged" && location.pathname.startsWith("/app"))
    location.reload();
});
function App() {
  return (
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          {[
            "login",
            "register",
            "forgot",
            "reset",
            "privacy",
            "terms",
            "demo",
          ].map((k) => (
            <Route path={"/" + k} key={k} element={<Access key={k} />} />
          ))}
          <Route path="/app/*" element={<Workspace />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
