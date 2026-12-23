import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeftRight, Search, Sparkles, Scale, Copy, Check } from "lucide-react";
import { useLang } from "../LangContext";
import ipcBnsRows from "../data/ipc_bns_map.json";

// Core high-frequency CrPC <-> BNSS (2023) procedural mappings
const CRPC_BNSS = [
  ["41A", "35(3)", "Notice of Appearance (up to 7 yrs offences)", "Key Reform"],
  ["41", "35(1)", "When police may arrest without warrant", "Change"],
  ["46", "43", "How arrest is made (incl. handcuffing rule)", "Change"],
  ["50", "47", "Grounds of arrest & right to bail info", ""],
  ["50A", "48", "Inform family/friend of arrest", ""],
  ["51", "49", "Search of arrested person", ""],
  ["54", "53", "Medical examination of arrested person", ""],
  ["57", "58", "24-hour limit before Magistrate production", ""],
  ["154", "173", "FIR registration & Zero FIR / e-FIR", "Key Reform"],
  ["156(3)", "175(3)", "Magistrate direction for police investigation", "Change"],
  ["161", "180", "Police examination of witnesses", ""],
  ["164", "183", "Recording of confessions & statements", "Change"],
  ["167", "187", "Remand / Default bail (60/90 days)", "Change"],
  ["173", "193", "Police chargesheet / completion report", "Change"],
  ["190", "210", "Cognizance of offences by Magistrate", ""],
  ["200", "223", "Private complaint before Magistrate", "Change"],
  ["320", "359", "Compounding of offences", ""],
  ["357", "395", "Order to pay compensation", ""],
  ["436", "478", "Bail in bailable offences (right)", ""],
  ["436A", "479", "Undertrial maximum detention (1/3rd first-timer)", "Key Reform"],
  ["437", "480", "Bail in non-bailable offences (Magistrate)", ""],
  ["438", "482", "Anticipatory bail", ""],
  ["439", "483", "Special bail powers (Sessions / High Court)", ""],
  ["482", "528", "Inherent powers of High Court (quashing FIR)", ""],
  ["125", "144", "Maintenance of wife, children & parents", ""],
  ["144", "163", "Urgent order in nuisance / apprehension", ""],
];

// Core high-frequency IEA <-> BSA (2023) evidence mappings
const IEA_BSA = [
  ["3", "2(1)", "Definitions (Document incl. electronic records)", "Change"],
  ["24", "22", "Confession caused by inducement, threat or promise", ""],
  ["25", "23(1)", "Confession to police officer not to be proved", ""],
  ["27", "23(2)", "Discovery of fact from information in custody", ""],
  ["32", "26", "Dying declaration / statements of deceased", ""],
  ["45", "39", "Opinions of experts", ""],
  ["59", "54", "Proof of facts by oral evidence", ""],
  ["61", "56", "Proof of contents of documents", ""],
  ["62", "57", "Primary evidence (incl. electronic files)", "Change"],
  ["63", "58", "Secondary evidence", ""],
  ["65B", "63", "Admissibility & certificate for electronic records", "Key Reform"],
  ["73", "72", "Comparison of signature, writing, or seal", ""],
  ["74", "74", "Public documents", ""],
  ["101", "104", "Burden of proof", ""],
  ["113A", "117", "Presumption as to abetment of suicide by married woman", ""],
  ["113B", "118", "Presumption as to dowry death", ""],
  ["114A", "120", "Presumption as to absence of consent in rape", ""],
  ["122", "128", "Communications during marriage (privileged)", ""],
  ["137", "142", "Examination-in-chief, cross & re-examination", ""],
];

const QUICK = ["420", "302", "498A", "376", "307", "41A", "154", "436A", "65B", "125"];

export default function LawConverter() {
  const { tr } = useLang();
  const nav = useNavigate();
  const [family, setFamily] = useState("all"); // all | ipc | crpc | iea
  const [query, setQuery] = useState("");
  const [copiedKey, setCopiedKey] = useState("");

  const allEntries = useMemo(() => {
    const ipc = ipcBnsRows.map(([oldSec, newSec, title, status, oldTitle]) => ({
      fam: "ipc",
      oldAct: "IPC",
      newAct: "BNS",
      oldSec: oldSec || "—",
      newSec: newSec || "Deleted",
      title: title || oldTitle || "",
      oldTitle: oldTitle || "",
      status: status || "",
    }));
    const crpc = CRPC_BNSS.map(([oldSec, newSec, title, status]) => ({
      fam: "crpc",
      oldAct: "CrPC",
      newAct: "BNSS",
      oldSec,
      newSec,
      title,
      oldTitle: "",
      status,
    }));
    const iea = IEA_BSA.map(([oldSec, newSec, title, status]) => ({
      fam: "iea",
      oldAct: "IEA",
      newAct: "BSA",
      oldSec,
      newSec,
      title,
      oldTitle: "",
      status,
    }));
    return [...crpc, ...iea, ...ipc];
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^(ipc|bns|crpc|bnss|iea|bsa|sec\.?|section)\s+/i, "");
    const base = family === "all" ? allEntries : allEntries.filter((e) => e.fam === family);
    if (!q) {
      // Show most common landmark sections first when empty
      return base
        .filter((e) =>
          ["35(3)", "173", "479", "482", "63", "144", "318", "103", "85", "303", "309", "64", "109", "356", "137"].some(
            (s) => e.newSec === s || e.newSec.startsWith(s + "(")
          ) || e.status === "Key Reform"
        )
        .slice(0, 24);
    }
    const exact = [];
    const partial = [];
    for (const e of base) {
      const os = e.oldSec.toLowerCase();
      const ns = e.newSec.toLowerCase();
      const txt = `${os} ${ns} ${e.oldAct} ${e.newAct} ${e.title} ${e.oldTitle}`.toLowerCase();
      if (os === q || ns === q || ns.startsWith(q + "(") || os.startsWith(q + "(")) exact.push(e);
      else if (txt.includes(q)) partial.push(e);
    }
    return [...exact, ...partial].slice(0, 40);
  }, [family, query, allEntries]);

  const handleCopy = (e, k) => {
    const line = `${e.oldAct} ${e.oldSec} → ${e.newAct} ${e.newSec}: ${e.title}`;
    navigator.clipboard?.writeText(line);
    setCopiedKey(k);
    setTimeout(() => setCopiedKey(""), 1500);
  };

  return (
    <div className="space-y-6">
      <div className="card card-accent card-raised p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line pb-4">
          <div className="flex items-center gap-2.5">
            <span className="tone-icon-sm" style={{ background: "rgba(59,130,246,0.12)", color: "var(--c-blue)" }}>
              <ArrowLeftRight size={18} />
            </span>
            <div>
              <h2 className="text-xl font-bold font-display text-ink">
                {tr("Old ↔ New Criminal Law Converter", "पुराना ↔ नया कानून कन्वर्टर", "ਪੁਰਾਣਾ ↔ ਨਵਾਂ ਕਾਨੂੰਨ ਕਨਵਰਟਰ")}
              </h2>
              <p className="text-xs text-muted mt-0.5">
                {tr(
                  "Offline instant lookup across 578 IPC↔BNS mappings plus key CrPC↔BNSS & Evidence Act↔BSA sections.",
                  "578 IPC↔BNS और प्रमुख CrPC↔BNSS व IEA↔BSA धाराओं की तुरंत ऑफ़लाइन खोज।",
                  "578 IPC↔BNS ਅਤੇ ਮੁੱਖ CrPC↔BNSS ਤੇ IEA↔BSA ਧਾਰਾਵਾਂ ਦੀ ਤੁਰੰਤ ਆਫ਼ਲਾਈਨ ਖੋਜ।"
                )}
              </p>
            </div>
          </div>
          <span className="badge bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30 text-[11px] font-bold self-start">
            {tr("Works 100% Offline", "100% ऑफ़लाइन कार्य", "100% ਆਫ਼ਲਾਈਨ")}
          </span>
        </div>

        {/* Search + Filter */}
        <div className="space-y-3">
          <div className="relative">
            <Search size={16} className="absolute left-3.5 top-3.5 text-accent" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr(
                "Enter old or new section (e.g. 420, 498A, 302, 41A, 154, 65B) or keyword (cheating, FIR, bail)…",
                "पुरानी या नई धारा (जैसे 420, 498A, 41A, 154, 65B) या शब्द लिखें…",
                "ਪੁਰਾਣੀ ਜਾਂ ਨਵੀਂ ਧਾਰਾ (ਜਿਵੇਂ 420, 498A, 41A, 154, 65B) ਜਾਂ ਸ਼ਬਦ ਲਿਖੋ…"
              )}
              className="input w-full pl-10 text-sm"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {[
                ["all", tr("All Laws", "सभी कानून", "ਸਾਰੇ ਕਾਨੂੰਨ")],
                ["ipc", "IPC ↔ BNS (578)"],
                ["crpc", "CrPC ↔ BNSS"],
                ["iea", "IEA ↔ BSA"],
              ].map(([id, lbl]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFamily(id)}
                  className={`chip text-xs ${family === id ? "chip-active font-bold" : ""}`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[11px] text-muted mr-1">{tr("Popular:", "प्रमुख:", "ਪ੍ਰਸਿੱਧ:")}</span>
              {QUICK.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => { setFamily("all"); setQuery(s); }}
                  className="px-2 py-0.5 rounded-md border border-line bg-surface-2 text-[11px] font-mono font-bold hover:border-accent"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Results */}
        {filtered.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted">
            {tr("No matching section found. Try a number like 420, 302, 41A, or keyword.", "कोई मिलती धारा नहीं मिली।", "ਕੋਈ ਮਿਲਦੀ ਧਾਰਾ ਨਹੀਂ ਮਿਲੀ।")}
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {filtered.map((e, i) => {
              const k = `${e.fam}-${e.oldSec}-${e.newSec}-${i}`;
              return (
                <div key={k} className="rounded-2xl border border-line bg-surface-2/40 p-4 space-y-2.5 hover:border-accent/60 transition-all">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 font-mono text-xs font-extrabold">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-500/15 text-ink">
                        {e.oldAct} {e.oldSec}
                      </span>
                      <ArrowLeftRight size={13} className="text-accent" />
                      <span className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-900 dark:text-amber-200 border border-amber-500/40">
                        {e.newAct} {e.newSec}
                      </span>
                    </div>
                    {e.status && (
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        e.status === "Key Reform"
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : e.status === "Deleted"
                          ? "bg-red-500/15 text-red-600 dark:text-red-400"
                          : "bg-blue-500/15 text-blue-700 dark:text-blue-300"
                      }`}>
                        {e.status}
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-bold text-ink leading-snug">{e.title}</div>
                  {e.oldTitle && e.oldTitle !== e.title && (
                    <div className="text-[11px] text-muted">{tr("Old title:", "पुराना शीर्षक:", "ਪੁਰਾਣਾ ਸਿਰਲੇਖ:")} {e.oldTitle}</div>
                  )}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => nav("/assistant", { state: { q: `Compare old ${e.oldAct} Section ${e.oldSec} with new ${e.newAct} Section ${e.newSec} (${e.title}) in simple words.` } })}
                      className="btn btn-xs btn-primary text-[11px] font-bold flex items-center gap-1 py-1 px-2.5"
                    >
                      <Sparkles size={11} /> {tr("Ask AI", "AI से पूछें", "AI ਤੋਂ ਪੁੱਛੋ")}
                    </button>
                    {e.newAct === "BNS" && e.newSec !== "Deleted" && (
                      <button
                        type="button"
                        onClick={() => nav("/bail-calculator")}
                        className="btn btn-xs btn-ghost border border-line text-[11px] flex items-center gap-1 py-1 px-2"
                      >
                        <Scale size={11} /> {tr("Bail Calc", "जमानत", "ਜ਼ਮਾਨਤ")}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCopy(e, k)}
                      className="btn btn-xs btn-ghost border border-line text-[11px] flex items-center gap-1 py-1 px-2"
                    >
                      {copiedKey === k ? <Check size={11} className="text-emerald-500" /> : <Copy size={11} />}
                      {copiedKey === k ? tr("Copied", "कॉपी", "ਕਾਪੀ") : tr("Copy", "कॉपी", "ਕਾਪੀ")}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
