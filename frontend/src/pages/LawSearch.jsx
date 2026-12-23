import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, SlidersHorizontal, Sparkles, ScanSearch, Copy, Check, Bookmark, Keyboard } from "lucide-react";
import { useLang } from "../LangContext";
import { getJSON } from "../api";
import { list, pick, flat } from "../lib/normalize";
import { getBookmarks, toggleBookmark } from "../lib/storage";
import { LANG_MAP } from "../data/languages";
import VirtualKeyboard from "../components/VirtualKeyboard";

const TONES = ["var(--c-gold)", "var(--c-blue)", "var(--c-green)", "var(--c-purple)", "var(--c-rose)"];

const IDEAS = [
  ["Fundamental duties", "मौलिक कर्तव्य", "ਮੌਲਿਕ ਫ਼ਰਜ਼"],
  ["Right to equality", "समानता का अधिकार", "ਬਰਾਬਰੀ ਦਾ ਅਧਿਕਾਰ"],
  ["Theft punishment", "चोरी की सज़ा", "ਚੋਰੀ ਦੀ ਸਜ਼ਾ"],
  ["Bail", "जमानत", "ਜ਼ਮਾਨਤ"],
  ["RTI time limit", "आरटीआई समय सीमा", "ਆਰਟੀਆਈ ਸਮਾਂ ਸੀਮਾ"],
  ["Consumer refund", "उपभोक्ता रिफंड", "ਖਪਤਕਾਰ ਰਿਫੰਡ"],
];

const SEARCH_CATEGORIES = [
  ["", ["All Categories", "सभी श्रेणियाँ", "ਸਾਰੀਆਂ ਸ਼੍ਰੇਣੀਆਂ"]],
  ["criminal", ["Criminal Law", "आपराधिक कानून", "ਫੌਜਦਾਰੀ ਕਾਨੂੰਨ"]],
  ["constitutional", ["Constitutional", "संवैधानिक", "ਸੰਵਿਧਾਨਕ"]],
  ["family", ["Marriage & Family", "विवाह और परिवार", "ਵਿਆਹ ਅਤੇ ਪਰਿਵਾਰ"]],
  ["consumer", ["Consumer", "उपभोक्ता", "ਖਪਤਕਾਰ"]],
  ["cyber", ["Cyber & IT", "साइबर और आईटी", "ਸਾਈਬਰ ਅਤੇ ਆਈਟੀ"]],
  ["commercial", ["Commercial & Cheque", "व्यापार और चेक", "ਵਪਾਰ ਅਤੇ ਚੈੱਕ"]],
  ["motor_vehicle", ["Traffic & Motor Vehicles", "ट्रैफिक और वाहन", "ਟ੍ਰੈਫਿਕ ਅਤੇ ਵਾਹਨ"]],
  ["evidence", ["Evidence", "साक्ष्य", "ਸਬੂਤ"]],
  ["property", ["Property & Tenancy", "संपत्ति और किराया", "ਜਾਇਦਾਦ ਅਤੇ ਕਿਰਾਇਆ"]],
  ["legal_aid", ["Legal Aid", "विधिक सहायता", "ਕਾਨੂੰਨੀ ਸਹਾਇਤਾ"]],
  ["administrative", ["RTI & Admin", "आरटीआई", "ਆਰਟੀਆਈ"]],
  ["workplace_safety", ["Workplace (POSH)", "कार्यस्थल (POSH)", "ਕੰਮ ਦੀ ਥਾਂ (POSH)"]],
  ["child_safety", ["Child Safety (POCSO)", "बाल सुरक्षा (POCSO)", "ਬਾਲ ਸੁਰੱਖਿਆ (POCSO)"]],
  ["civil", ["Civil Procedure", "दीवानी कानून", "ਦੀਵਾਨੀ ਕਾਨੂੰਨ"]],
];

export default function LawSearch() {
  const { tr, lang } = useLang();
  const nav = useNavigate();
  const [q, setQ] = useState("");
  const [kbOpen, setKbOpen] = useState(false);
  const inputRef = useRef(null);
  const [act, setAct] = useState("");
  const [category, setCategory] = useState("");
  const [k, setK] = useState(4);
  const [actList, setActList] = useState([]);
  const [res, setRes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  const [asked, setAsked] = useState("");
  const [copiedIdx, setCopiedIdx] = useState(null);
  const [savedLabels, setSavedLabels] = useState(() => new Set(getBookmarks().map((b) => b.label)));

  const handleCopy = async (r, i) => {
    try {
      await navigator.clipboard.writeText(`${r.label}${r.title ? " — " + r.title : ""}\n\n${r.text}`);
      setCopiedIdx(i);
      setTimeout(() => setCopiedIdx(null), 1500);
    } catch (_) {}
  };

  const handleBookmark = (r) => {
    toggleBookmark(r);
    setSavedLabels(new Set(getBookmarks().map((b) => b.label)));
  };

  useEffect(() => {
    getJSON("/api/acts")
      .then((d) =>
        setActList(
          list(d, "acts", "items", "results").map((r) => ({
            id: String(pick(r, "id", "act_id", "slug", "name", "act", "title")),
            name: String(pick(r, "name", "act", "title", "id")),
          }))
        )
      )
      .catch(() => {});
  }, []);

  const run = async (text) => {
    const query = (text !== undefined ? text : q).trim();
    if (!query) return;
    setQ(query);
    setBusy(true);
    setErr(false);
    setAsked(query);
    try {
      let url = "/api/search?q=" + encodeURIComponent(query) + "&k=" + k;
      if (act) url += "&act=" + encodeURIComponent(act);
      if (category) url += "&category=" + encodeURIComponent(category);
      const d = await getJSON(url);
      const rows = list(d, "results", "hits", "items", "sources").map((r) => {
        const m = flat(r);
        const actName = String(pick(m, "act", "act_name"));
        const unit = String(pick(m, "unit") || "Section");
        const section = String(pick(m, "section", "number", "article"));
        return {
          act: actName,
          label: String(pick(m, "label")) || [actName, unit, section].filter(Boolean).join(" "),
          title: String(pick(m, "title", "heading")),
          text: String(pick(m, "text", "snippet", "document", "content")),
        };
      });
      setRes(rows.slice(0, k));
    } catch (e) {
      setErr(true);
      setRes(null);
    }
    setBusy(false);
  };

  const onSubmit = (e) => {
    e.preventDefault();
    run();
  };

  return (
    <div className="space-y-6">
      <section className="hero-bg card card-accent card-raised px-5 py-8 sm:px-10">
        <span className="tone-badge rise" style={{ "--tone": "var(--c-green)" }}>
          <ScanSearch size={12} />
          {tr("Direct passage retrieval", "सीधा अंश पुनर्प्राप्ति", "ਸਿੱਧੀ ਅੰਸ਼ ਪ੍ਰਾਪਤੀ")}
        </span>
        <h1 className="rise mt-3 text-3xl font-bold sm:text-4xl" style={{ animationDelay: "60ms" }}>
          {tr("Indian statutory document search", "भारतीय कानूनी दस्तावेज़ खोज", "ਭਾਰਤੀ ਕਾਨੂੰਨੀ ਦਸਤਾਵੇਜ਼ ਖੋਜ")}
        </h1>
        <p className="rise mt-2 max-w-2xl text-muted" style={{ animationDelay: "120ms" }}>
          {tr(
            "Search by meaning, not just exact words. You can type in English, Hindi or Punjabi.",
            "सिर्फ़ सटीक शब्दों से नहीं, अर्थ से खोजिए। आप अंग्रेज़ी, हिंदी या पंजाबी में लिख सकते हैं।",
            "ਸਿਰਫ਼ ਸਹੀ ਸ਼ਬਦਾਂ ਨਾਲ ਨਹੀਂ, ਅਰਥ ਨਾਲ ਖੋਜੋ। ਤੁਸੀਂ ਅੰਗਰੇਜ਼ੀ, ਹਿੰਦੀ ਜਾਂ ਪੰਜਾਬੀ ਵਿੱਚ ਲਿਖ ਸਕਦੇ ਹੋ।"
          )}
        </p>

        <form onSubmit={onSubmit} className="rise mt-5 space-y-3" style={{ animationDelay: "180ms" }}>
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1 flex gap-2">
              <div className="relative flex-1">
                <Search size={16} className="absolute left-3 top-3.5 text-accent" />
                <input
                  ref={inputRef}
                  dir={LANG_MAP[lang]?.dir || "ltr"}
                  className="input pl-10"
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder={tr(
                    "Search legal topics (e.g. Fundamental Duties, Constitutional Remedies, Legal Aid)",
                    "कानूनी विषय खोजें (जैसे मौलिक कर्तव्य, संवैधानिक उपचार, विधिक सहायता)",
                    "ਕਾਨੂੰਨੀ ਵਿਸ਼ੇ ਖੋਜੋ (ਜਿਵੇਂ ਮੌਲਿਕ ਫ਼ਰਜ਼, ਸੰਵਿਧਾਨਕ ਉਪਾਅ, ਕਾਨੂੰਨੀ ਸਹਾਇਤਾ)"
                  )}
                  aria-label={tr("Search the laws", "कानून खोजें", "ਕਾਨੂੰਨ ਖੋਜੋ")}
                />
              </div>
              <button
                type="button"
                onClick={() => setKbOpen((v) => !v)}
                className={"btn px-3 shrink-0 " + (kbOpen ? "btn-primary" : "btn-ghost border border-line")}
                aria-pressed={kbOpen}
                aria-label="Toggle virtual keyboard"
                title="Virtual keyboard (13 Indian languages)"
              >
                <Keyboard size={17} />
              </button>
            </div>
            <button type="submit" className="btn btn-primary" disabled={busy || !q.trim()}>
              {busy ? tr("Searching…", "खोज रहे हैं…", "ਖੋਜ ਰਹੇ ਹਾਂ…") : tr("Search corpus", "संग्रह खोजें", "ਸੰਗ੍ਰਹਿ ਖੋਜੋ")}
              <Search size={15} />
            </button>
          </div>
          <VirtualKeyboard
            open={kbOpen}
            onClose={() => setKbOpen(false)}
            lang={lang}
            onInsert={(str) => setQ((prev) => prev + str)}
            onBackspace={() => setQ((prev) => prev.slice(0, -1))}
            onClear={() => setQ("")}
            onSubmit={() => { if (q.trim() && !busy) { setKbOpen(false); run(); } }}
          />

          <div className="flex flex-wrap items-center gap-3 text-sm">
            <span className="inline-flex items-center gap-1.5 font-semibold text-muted">
              <SlidersHorizontal size={14} className="text-accent" />
              {tr("Filters", "फ़िल्टर", "ਫਿਲਟਰ")}
            </span>
            <select
              className="input w-auto"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label={tr("Category", "श्रेणी", "ਸ਼੍ਰੇਣੀ")}
            >
              {SEARCH_CATEGORIES.map(([id, labels]) => (
                <option key={id || "all"} value={id}>
                  {tr(...labels)}
                </option>
              ))}
            </select>
            <select
              className="input w-auto"
              value={act}
              onChange={(e) => setAct(e.target.value)}
              aria-label={tr("Act", "अधिनियम", "ਐਕਟ")}
            >
              <option value="">{tr("All Acts", "सभी अधिनियम", "ਸਾਰੇ ਐਕਟ")}</option>
              {actList.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
            <select
              className="input w-auto"
              value={k}
              onChange={(e) => setK(Number(e.target.value))}
              aria-label={tr("Passages to retrieve", "कितने अंश", "ਕਿੰਨੇ ਅੰਸ਼")}
            >
              {[4, 6, 10].map((n) => (
                <option key={n} value={n}>
                  {tr("Top", "शीर्ष", "ਚੋਟੀ ਦੇ")} {n}
                </option>
              ))}
            </select>
          </div>
        </form>
      </section>

      {!res && !busy && !err && (
        <div className="card p-5">
          <p className="text-sm font-semibold">{tr("Try one of these", "इनमें से कोई आज़माइए", "ਇਨ੍ਹਾਂ ਵਿੱਚੋਂ ਕੋਈ ਅਜ਼ਮਾਓ")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {IDEAS.map((t, i) => (
              <button key={i} type="button" className="chip" onClick={() => run(t[0])}>
                <Search size={12} />
                {tr(...t)}
              </button>
            ))}
          </div>
        </div>
      )}

      {busy && (
        <div className="space-y-3">
          {[0, 1, 2].map((n) => (
            <div key={n} className="skeleton h-24" />
          ))}
        </div>
      )}

      {err && (
        <p className="card p-6 text-center" style={{ color: "var(--danger)" }}>
          {tr(
            "The search failed. Check that the backend is running and try again.",
            "खोज विफल रही। जाँचिए कि बैकएंड चालू है और दोबारा कोशिश कीजिए।",
            "ਖੋਜ ਅਸਫਲ ਰਹੀ। ਜਾਂਚੋ ਕਿ ਬੈਕਐਂਡ ਚਾਲੂ ਹੈ ਅਤੇ ਦੁਬਾਰਾ ਕੋਸ਼ਿਸ਼ ਕਰੋ।"
          )}
        </p>
      )}

      {res && !busy && (
        <div className="space-y-4">
          <p className="text-sm text-muted">
            {res.length} {tr("passages for", "अंश, खोज:", "ਅੰਸ਼, ਖੋਜ:")} <b className="text-ink">{asked}</b>
          </p>
          {res.length === 0 && (
            <p className="card p-6 text-center text-muted">
              {tr(
                "Nothing found in the indexed laws. Try different words.",
                "शामिल कानूनों में कुछ नहीं मिला। अलग शब्द आज़माइए।",
                "ਸ਼ਾਮਲ ਕਾਨੂੰਨਾਂ ਵਿੱਚ ਕੁਝ ਨਹੀਂ ਮਿਲਿਆ। ਵੱਖਰੇ ਸ਼ਬਦ ਅਜ਼ਮਾਓ।"
              )}
            </p>
          )}
          {res.map((r, i) => (
            <article
              key={i}
              className="card tone-card zoom-hover-sm rise p-5"
              style={{ "--tone": TONES[i % TONES.length], animationDelay: i * 70 + "ms" }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="tone-badge font-mono">#{i + 1}</span>
                <span className="tone-badge font-mono">{r.label}</span>
              </div>
              {r.title && <h3 className="mt-2 text-lg font-bold">{r.title}</h3>}
              <p className="mt-2 line-clamp-6 whitespace-pre-wrap text-sm text-muted">{r.text}</p>
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => nav("/assistant", { state: { q: "Explain " + r.label + " in simple words" } })}
                >
                  <Sparkles size={14} />
                  {tr("Ask AI about this", "इस बारे में एआई से पूछें", "ਇਸ ਬਾਰੇ ਏਆਈ ਤੋਂ ਪੁੱਛੋ")}
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm border border-line"
                  onClick={() => handleCopy(r, i)}
                >
                  {copiedIdx === i ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                  {copiedIdx === i ? tr("Copied", "कॉपी हुआ", "ਕਾਪੀ ਹੋਇਆ") : tr("Copy", "कॉपी", "ਕਾਪੀ")}
                </button>
                <button
                  type="button"
                  className={`btn btn-sm border ${
                    savedLabels.has(r.label)
                      ? "border-amber-500 bg-amber-500/15 text-amber-800 dark:text-amber-200 font-bold"
                      : "btn-ghost border-line"
                  }`}
                  onClick={() => handleBookmark(r)}
                >
                  <Bookmark size={14} fill={savedLabels.has(r.label) ? "currentColor" : "none"} />
                  {savedLabels.has(r.label) ? tr("Saved", "सहेजा गया", "ਸੁਰੱਖਿਅਤ") : tr("Bookmark", "बुकमार्क", "ਬੁੱਕਮਾਰਕ")}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}