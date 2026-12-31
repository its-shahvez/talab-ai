import { Link, useNavigate, useLocation } from "react-router-dom";
import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRight,
  ArrowDown,
  Check,
  ChevronDown,
  MessagesSquare,
  Mic,
  ScanLine,
  Languages,
  ShieldCheck,
  ClipboardCheck,
  AudioLines,
  RefreshCw,
  Play,
  TreePalm,
  TicketCheck,
  MessageCircle,
  Clock3,
} from "lucide-react";
import {
  api,
  ErrorBox,
  KitchenLanguage,
  Language,
  Logo,
  qc,
  sample,
  useAction,
  useLang,
} from "./core";
import { translate } from "./translations";
export function Demo({ primary = false }: { primary?: boolean }) {
  const { t } = useLang();
  const go = useNavigate();
  const m = useAction(
    () => api("/auth/demo", {}),
    () => {
      qc.clear();
      go("/app/new");
    },
  );
  return (
    <>
      <button
        className="primary"
        disabled={m.isPending}
        onClick={() => m.mutate()}
      >
        {t(m.isPending ? "loading" : "try")}
        {primary && <ArrowRight className="forward" />}
      </button>
      <ErrorBox error={m.error} />
    </>
  );
}
function Preview() {
  const { ar, t } = useLang();
  const [lang, set] = useState(ar ? "ar" : "en");
  const [next, change] = useState(false);
  const rows = next
    ? ([
        [1, "Chicken Kabsa", 7, 25],
        [2, "Mango Juice", 10, 20],
      ] as const)
    : ([
        [3, "Chicken Shawarma", 0, 36],
        [2, "Pepsi", 8, 6],
      ] as const);
  return (
    <div className="preview">
      <div className="bubble">
        <div className="spread">
          <strong>
            <MessageCircle />
            {t("message")}
          </strong>
          <small dir="ltr">12:34 PM</small>
        </div>
        <div dir="rtl" lang="ar">
          {next ? "أبي كبسة دجاج و٢ عصير مانجو" : sample}
        </div>
      </div>
      <div className="connector">
        <div>
          <ArrowDown />
        </div>
      </div>
      <div className="ticket">
        <div className="spread">
          <strong>
            <TicketCheck />
            {t("ticket")} <span dir="ltr">#1042</span>
          </strong>
          <span className="parsed">
            <Check />
            {t("parsed")}
          </span>
        </div>
        <div dir={["ar", "ur"].includes(lang) ? "rtl" : "ltr"}>
          {rows.map(([q, name, p, v]) => (
            <div className="preview-line" key={name}>
              <img src={"/" + p + ".webp"} alt="" />
              <div>
                <b>{translate(name, lang)}</b>
                {p === 0 && <small>{translate("No garlic", lang)}</small>}
              </div>
              <span dir="ltr">× {q}</span>
              <b dir="ltr">{v}.00</b>
            </div>
          ))}
        </div>
        <div className="spread sum">
          <b>{t("total")}</b>
          <b dir="ltr">SAR {next ? 45 : 42}.00</b>
        </div>
        <div className="spread preview-foot">
          <span>
            <Languages />
            {t("kitchenLang")}
          </span>
          <KitchenLanguage lang={lang} set={set} />
        </div>
      </div>
      <button className="plain example" onClick={() => change(!next)}>
        <RefreshCw />
        {t("another")}
      </button>
    </div>
  );
}
export function Landing() {
  const { t, l, ar } = useLang();
  return (
    <div className="public">
      <header>
        <div className="wrap spread">
          <Logo />
          <nav>
            <a href="#product">{t("product")}</a>
            <a href="#how">{t("how")}</a>
            <a href="#features">{t("features")}</a>
          </nav>
          <div className="actions">
            <Language />
            <Link className="signin" to="/login">
              {t("login")}
            </Link>
            <Demo />
          </div>
        </div>
      </header>
      <main>
        <section className="hero" id="product">
          <div className="wrap hero-grid">
            <div className="lead-copy">
              <div className="eyebrow">
                <TreePalm />
                {l("Built for Saudi restaurants", "مصمّم للمطاعم السعودية")}
              </div>
              <h1>
                {ar ? (
                  <>
                    حوّل الطلبات العربية إلى <em>تذاكر جاهزة للمطبخ.</em>
                  </>
                ) : (
                  <>
                    Turn Arabic
                    <br /> orders into
                    <br />{" "}
                    <em>
                      kitchen-ready
                      <br /> tickets.
                    </em>
                  </>
                )}
              </h1>
              <p>
                {l(
                  "Understand customer messages, organize orders and help your kitchen work across languages.",
                  "افهم رسائل العملاء ونظّم الطلبات وساعد فريق المطبخ على العمل بلغات مختلفة.",
                )}
              </p>
              <div className="actions">
                <Demo primary />
                <a className="secondary" href="#how">
                  <Play />
                  {t("seeHow")}
                </a>
              </div>
              <small>
                <Check />
                {l("No account required", "لا حاجة إلى حساب")}
                <i /> <Check />
                {l("Sample menu included", "تشمل التجربة قائمة طعام")}
              </small>
            </div>
            <Preview key={String(ar)} />
          </div>
        </section>
        <section className="wrap section" id="how">
          <div className="overline">{t("how")}</div>
          <h2>
            {l(
              "From message to kitchen in three steps",
              "من الرسالة إلى المطبخ في ثلاث خطوات",
            )}
          </h2>
          <div className="steps">
            {(
              [
                [
                  MessagesSquare,
                  l("Capture the order", "استلم الطلب"),
                  l(
                    "Paste an Arabic message or record a voice note.",
                    "الصق رسالة عربية أو سجّل طلبًا صوتيًا.",
                  ),
                ],
                [
                  ClipboardCheck,
                  l("Review the details", "راجع التفاصيل"),
                  l(
                    "Check menu matches, quantities, changes and prices.",
                    "تحقّق من الأصناف والكميات والتعديلات والأسعار.",
                  ),
                ],
                [
                  Languages,
                  l("Send to the kitchen", "أرسل إلى المطبخ"),
                  l(
                    "Confirm a live ticket in your team’s preferred language.",
                    "أكّد التذكرة مباشرة بلغة فريقك المفضّلة.",
                  ),
                ],
              ] as const
            ).map(([Icon, title, body], n) => (
              <article key={n}>
                <div className="spread">
                  <span className="symbol">
                    <Icon />
                  </span>
                  <b>0{n + 1}</b>
                </div>
                <h3>{String(title)}</h3>
                <p>{String(body)}</p>
              </article>
            ))}
          </div>
        </section>
        <section id="features">
          <div className="wrap section split">
            <div>
              <div className="overline">{t("features")}</div>
              <h2>{l("Built for the rush", "وقت الذروة أسهل")}</h2>
              <h3>
                <Mic />
                {t("voice")}
              </h3>
              <p>
                {l(
                  "Record or upload audio. With Gemini enabled, edit the transcript before parsing.",
                  "سجّل أو ارفع الصوت وراجع النص قبل تحليله عند تفعيل Gemini.",
                )}
              </p>
              <h3>
                <ScanLine />
                {t("scan")}
              </h3>
              <p>
                {l(
                  "Turn a menu photo into editable rows. You approve every price before import.",
                  "حوّل صورة القائمة إلى صفوف قابلة للتعديل وراجع الأسعار قبل الاستيراد.",
                )}
              </p>
              <h3>
                <ShieldCheck />
                {t("privacy")}
              </h3>
              <p>
                {l(
                  "Separate restaurant accounts, role permissions and optional AI processing. Demo orders stay local unless you choose Gemini for a sample.",
                  "حسابات منفصلة وصلاحيات محددة ومعالجة اختيارية بالذكاء الاصطناعي. تُحلّل الطلبات محليًا ما لم تختر Gemini لمثال تجريبي.",
                )}
              </p>
            </div>
            <VoiceExample />
          </div>
        </section>
        <section className="wrap section faq">
          <h2>{l("Frequently asked questions", "أسئلة شائعة")}</h2>
          {[
            [
              l(
                "Can I try it without signing up?",
                "هل يمكنني التجربة بدون تسجيل؟",
              ),
              l(
                "Yes. Each demo has a private sample restaurant for two hours.",
                "نعم، لكل تجربة مطعم مستقل لمدة ساعتين.",
              ),
            ],
            [
              l("Does it send WhatsApp messages?", "هل يرسل رسائل واتساب؟"),
              l(
                "You can open a prepared message and decide when to send it yourself.",
                "تفتح الرسالة الجاهزة وتختار إرسالها بنفسك.",
              ),
            ],
            [
              l("Which languages can my kitchen use?", "ما لغات المطبخ؟"),
              l(
                "Arabic, English, Hindi, Urdu and Bengali. Keep original notes visible for review.",
                "العربية والإنجليزية والهندية والأردية والبنغالية مع عرض الملاحظات الأصلية.",
              ),
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <ChevronDown />
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </section>
      </main>
      <footer className="wrap spread">
        <Logo />
        <div className="actions">
          <Link to="/register">{t("register")}</Link>
          <Link to="/privacy">{t("privacy")}</Link>
          <Link to="/terms">{t("terms")}</Link>
        </div>
      </footer>
    </div>
  );
}
function VoiceExample() {
  const { l } = useLang();
  const [show, set] = useState(false);
  const [voice, choose] = useState<SpeechSynthesisVoice>();
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const load = () =>
      choose(speechSynthesis.getVoices().find((v) => v.lang.startsWith("ar")));
    load();
    speechSynthesis.addEventListener("voiceschanged", load);
    return () => speechSynthesis.removeEventListener("voiceschanged", load);
  }, []);
  function play() {
    if (!voice) return;
    const utterance = new SpeechSynthesisUtterance(
      "أبغى اثنين شاورما دجاج بدون ثوم",
    );
    utterance.voice = voice;
    utterance.lang = voice.lang;
    speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
  }
  return (
    <article className="panel">
      <h3>
        <AudioLines />
        {l("Voice note example", "مثال لملاحظة صوتية")}
      </h3>
      <small>
        {l(
          "Sample transcript · No live processing",
          "نص تجريبي · بدون معالجة مباشرة",
        )}
      </small>
      <p dir="rtl">أبغى اثنين شاورما دجاج بدون ثوم</p>
      {voice && (
        <button onClick={play}>
          <Play />
          {l("Play example", "استمع للمثال")}
        </button>
      )}{" "}
      <button className="primary" onClick={() => set(!show)}>
        {show
          ? l("Hide ticket", "إخفاء التذكرة")
          : l("Show sample ticket", "عرض تذكرة تجريبية")}
      </button>
      {show && (
        <p className="mt-3">
          {l("2 × Chicken Shawarma · No garlic", "٢ × شاورما دجاج · بدون ثوم")}
        </p>
      )}
    </article>
  );
}
export function Access() {
  const page = useLocation().pathname.slice(1);
  const go = useNavigate();
  const { l, t } = useLang();
  const signup = page === "register",
    reset = page === "reset",
    forgot = page === "forgot";
  const schema = z.object({
    email: reset ? z.string().optional() : z.email(),
    password: forgot ? z.string().optional() : z.string().min(10).max(72),
    name: signup ? z.string().trim().min(1) : z.string().optional(),
    restaurant: signup ? z.string().trim().min(1) : z.string().optional(),
  });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(schema) });
  const m = useAction(
    (data: z.infer<typeof schema>) =>
      api(
        "/auth/" + page,
        reset ? { ...data, token: location.hash.slice(1) } : data,
      ),
    () => {
      if (!forgot && !reset) {
        qc.clear();
        go("/app");
      }
    },
  );
  return (
    <div className="access">
      <div className="spread">
        <Logo />
        <Language />
      </div>
      <section className="panel">
        <h1>{t(page)}</h1>
        {page === "demo" ? (
          <>
            <p>{t("demoInfo")}</p>
            <Demo />
          </>
        ) : page === "terms" ? (
          <p>
            {l(
              "Review every order, allergy alert and price with staff. Receipts are order summaries and carry no tax certification. Only share information you are authorized to process.",
              "راجع كل طلب وتنبيه حساسية وسعر مع الموظفين. الإيصالات ملخصات للطلبات وغير معتمدة ضريبيًا. شارك البيانات المصرح لك بمعالجتها فقط.",
            )}
          </p>
        ) : page === "privacy" ? (
          <p>
            {l(
              "We use a session cookie for access. Orders and staff actions are stored for the restaurant’s retention period. Optional Gemini features send selected content to Google. Avoid personal details. Audio is processed transiently on our server. Owners can clear closed order history. Demo data expires after two hours.",
              "نستخدم ملف تعريف ارتباط للجلسة. تحفظ الطلبات وسجلات النشاط حسب مدة المطعم. ترسل ميزات Gemini الاختيارية المحتوى المحدد إلى Google. تجنب البيانات الشخصية. نعالج الصوت مؤقتًا على الخادم. يمكن للمالك حذف الطلبات المغلقة وتنتهي التجربة بعد ساعتين.",
            )}
          </p>
        ) : m.isSuccess && (forgot || reset) ? (
          <p role="status">
            {forgot
              ? l(
                  "If the address is registered, check your email for the reset link.",
                  "إذا كان البريد مسجلًا تحقق من رسالة الاستعادة.",
                )
              : t("saved")}
          </p>
        ) : (
          <form onSubmit={handleSubmit((d) => m.mutate(d))} noValidate>
            {signup && (
              <>
                <label>
                  {t("restaurant")}
                  <input {...register("restaurant")} />
                </label>
                <label>
                  {t("name")}
                  <input {...register("name")} />
                </label>
              </>
            )}
            {!reset && (
              <label>
                {t("email")}
                <input
                  type="email"
                  autoComplete="email"
                  {...register("email")}
                />
              </label>
            )}
            {!forgot && (
              <label>
                {t("password")}
                <input
                  type="password"
                  autoComplete={
                    page === "login" ? "current-password" : "new-password"
                  }
                  {...register("password")}
                />
              </label>
            )}
            {Object.keys(errors).length > 0 && (
              <p role="alert">{t("invalid")}</p>
            )}
            <ErrorBox error={m.error} />
            <button disabled={m.isPending} className="primary w-100">
              {t(page)}
            </button>
          </form>
        )}
        <div className="spread mt-4">
          {page === "login" ? (
            <>
              <Link to="/forgot">{t("forgot")}</Link>
              <Link to="/register">{t("register")}</Link>
            </>
          ) : (
            <Link to="/login">{t("login")}</Link>
          )}
          <Link to="/">{t("home")}</Link>
        </div>
      </section>
    </div>
  );
}
