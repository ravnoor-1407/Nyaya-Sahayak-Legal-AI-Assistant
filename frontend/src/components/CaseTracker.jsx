import { useState } from "react";
import { Briefcase, Plus, Trash2, CheckSquare, Square, Printer, Download, Calendar, FileText, Lock } from "lucide-react";
import { useLang } from "../LangContext";
import { getCases, saveCaseLocal, removeCaseLocal, getSavedDrafts, getDeadlines } from "../lib/storage";

const DEFAULT_EVIDENCE = [
  "ID proof copy (Aadhaar / Voter ID / PAN)",
  "Written chronological summary of facts",
  "Notice / FIR / Return Memo copy",
  "Speed Post receipt & tracking screenshot",
  "Payment proof / bank statement / UTR ID",
  "Screenshots of WhatsApp / SMS / email chats",
  "Photos, videos, or CCTV / MLR medical report",
  "Witness names & contact numbers",
];

const CASE_TYPES = [
  "Police / FIR / Bail",
  "Cheque Bounce (Sec 138)",
  "Consumer Complaint",
  "Tenant / Deposit / Property",
  "Cyber / UPI Fraud",
  "Domestic Violence / Family",
  "Workplace (POSH)",
  "Traffic / MACT",
  "RTI / Govt Grievance",
  "General Civil",
];

export default function CaseTracker() {
  const { tr } = useLang();
  const [cases, setCases] = useState(() => getCases());
  const [activeId, setActiveId] = useState(() => getCases()[0]?.id || null);
  const [showNew, setShowNew] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newCat, setNewCat] = useState(CASE_TYPES[0]);
  const [newOpp, setNewOpp] = useState("");
  const [newRef, setNewRef] = useState("");
  const [evDate, setEvDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [evText, setEvText] = useState("");
  const [docInput, setDocInput] = useState("");

  const savedDrafts = getSavedDrafts();
  const savedDeadlines = getDeadlines();
  const active = cases.find((c) => c.id === activeId) || null;

  const persist = (updated) => {
    saveCaseLocal(updated);
    const all = getCases();
    setCases(all);
    setActiveId(updated.id);
  };

  const handleCreate = (e) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const created = saveCaseLocal({
      title: newTitle.trim(),
      category: newCat,
      oppositeParty: newOpp.trim(),
      refNumber: newRef.trim(),
      events: [{ date: new Date().toISOString().slice(0, 10), text: "Case file opened in NyayaSahayak." }],
      evidence: DEFAULT_EVIDENCE.map((label) => ({ label, done: false })),
      notes: "",
    });
    setCases(getCases());
    setActiveId(created.id);
    setNewTitle("");
    setNewOpp("");
    setNewRef("");
    setShowNew(false);
  };

  const handleDelete = (id) => {
    const next = removeCaseLocal(id);
    setCases(next);
    if (activeId === id) setActiveId(next[0]?.id || null);
  };

  const addEvent = (e) => {
    e.preventDefault();
    if (!active || !evText.trim()) return;
    const events = [...active.events, { date: evDate, text: evText.trim() }].sort((a, b) =>
      a.date.localeCompare(b.date)
    );
    persist({ ...active, events });
    setEvText("");
  };

  const toggleEvidence = (idx) => {
    if (!active) return;
    const evidence = active.evidence.map((item, i) => (i === idx ? { ...item, done: !item.done } : item));
    persist({ ...active, evidence });
  };

  const addEvidenceItem = (e) => {
    e.preventDefault();
    if (!active || !docInput.trim()) return;
    persist({ ...active, evidence: [...active.evidence, { label: docInput.trim(), done: false }] });
    setDocInput("");
  };

  const buildBriefText = (c) => {
    const lines = [
      "CASE HANDOVER BRIEF — PREPARED FOR ADVOCATE / DLSA PANEL LAWYER",
      "================================================================",
      `Case Title: ${c.title}`,
      `Category: ${c.category}`,
      ...(c.oppositeParty ? [`Opposite Party: ${c.oppositeParty}`] : []),
      ...(c.refNumber ? [`FIR / Case / Notice No.: ${c.refNumber}`] : []),
      `Prepared On: ${new Date().toLocaleDateString("en-IN")}`,
      "",
      "1. CHRONOLOGICAL TIMELINE OF EVENTS",
      "-----------------------------------",
      ...(c.events.length ? c.events.map((e, i) => `${i + 1}. [${e.date}] ${e.text}`) : ["(No events added yet)"]),
      "",
      "2. EVIDENCE & DOCUMENT CHECKLIST",
      "--------------------------------",
      ...c.evidence.map((d) => `[${d.done ? "READY" : "PENDING"}] ${d.label}`),
      "",
      "3. ADDITIONAL NOTES / QUESTIONS FOR LAWYER",
      "------------------------------------------",
      c.notes || "(None)",
      "",
      "Note: Generated privately on user's device via NyayaSahayak. Free Legal Aid Helpline (NALSA): 15100.",
    ];
    return lines.join("\n");
  };

  const printBrief = () => {
    if (!active) return;
    const esc = buildBriefText(active).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const win = window.open("", "_blank", "width=850,height=1000");
    if (!win) return;
    win.document.write(`<!DOCTYPE html><html><head><title>Case Brief - ${active.title}</title><style>@page{size:A4;margin:22mm 18mm}body{font-family:'Times New Roman',serif;font-size:11.5pt;line-height:1.55;color:#111}pre{font-family:'Times New Roman',serif;white-space:pre-wrap;word-wrap:break-word}</style></head><body><pre>${esc}</pre></body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); win.close(); }, 250);
  };

  const downloadBriefDoc = () => {
    if (!active) return;
    const esc = buildBriefText(active).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const html = `<!DOCTYPE html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>Case Brief</title><style>body{font-family:'Times New Roman',serif;font-size:12pt;margin:1in}pre{font-family:'Times New Roman',serif;white-space:pre-wrap}</style></head><body><pre>${esc}</pre></body></html>`;
    const blob = new Blob(["\ufeff", html], { type: "application/msword;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Case_Brief_${active.title.replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 35)}.doc`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="card card-accent card-raised p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line pb-4">
          <div className="flex items-center gap-2.5">
            <span className="tone-icon-sm" style={{ background: "rgba(16,185,129,0.14)", color: "#10b981" }}>
              <Briefcase size={18} />
            </span>
            <div>
              <h2 className="text-xl font-bold font-display text-ink">
                {tr("Private Case Timeline & Lawyer Handover Brief", "निजी केस टाइमलाइन व वकील ब्रीफ", "ਨਿੱਜੀ ਕੇਸ ਟਾਈਮਲਾਈਨ ਅਤੇ ਵਕੀਲ ਬ੍ਰੀਫ")}
              </h2>
              <p className="text-xs text-muted mt-0.5 flex items-center gap-1.5">
                <Lock size={11} />
                {tr(
                  "Stored 100% privately on this device (offline-first). Organize events, tick evidence & export a clean brief for your lawyer.",
                  "यह केवल आपके इस डिवाइस पर निजी रूप से सहेजा जाता है। तारीखें व सबूत व्यवस्थित कर वकील के लिए ब्रीफ बनाएं।",
                  "ਇਹ ਸਿਰਫ਼ ਤੁਹਾਡੇ ਡਿਵਾਈਸ 'ਤੇ ਨਿੱਜੀ ਤੌਰ 'ਤੇ ਸੰਭਾਲਿਆ ਜਾਂਦਾ ਹੈ।"
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowNew((v) => !v)}
            className="btn btn-sm btn-primary text-xs font-bold flex items-center gap-1.5 self-start"
          >
            <Plus size={14} /> {tr("New Case File", "नया केस बनाएँ", "ਨਵਾਂ ਕੇਸ ਬਣਾਓ")}
          </button>
        </div>

        {/* New Case Form */}
        {showNew && (
          <form onSubmit={handleCreate} className="rounded-2xl border border-accent/40 bg-surface-2/60 p-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={tr("Case title (e.g. Cheque Bounce vs ABC Traders)", "केस का नाम", "ਕੇਸ ਦਾ ਨਾਮ")}
                className="input text-sm"
              />
              <select value={newCat} onChange={(e) => setNewCat(e.target.value)} className="input text-sm">
                {CASE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              <input
                type="text"
                value={newOpp}
                onChange={(e) => setNewOpp(e.target.value)}
                placeholder={tr("Opposite party (optional)", "विपक्षी पक्ष (वैकल्पिक)", "ਦੂਜੀ ਧਿਰ (ਚੋਣਵਾਂ)")}
                className="input text-sm"
              />
              <input
                type="text"
                value={newRef}
                onChange={(e) => setNewRef(e.target.value)}
                placeholder={tr("FIR / Notice / Case No. (optional)", "FIR / नोटिस संख्या (वैकल्पिक)", "FIR / ਨੋਟਿਸ ਨੰਬਰ (ਚੋਣਵਾਂ)")}
                className="input text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowNew(false)} className="btn btn-sm btn-ghost text-xs">
                {tr("Cancel", "रद्द करें", "ਰੱਦ ਕਰੋ")}
              </button>
              <button type="submit" className="btn btn-sm btn-primary text-xs font-bold">
                {tr("Create Case File", "केस फ़ाइल बनाएँ", "ਕੇਸ ਫਾਈਲ ਬਣਾਓ")}
              </button>
            </div>
          </form>
        )}

        {/* Linked workspace summary */}
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
          <span className="inline-flex items-center gap-1"><Briefcase size={13} className="text-accent" /> <b>{cases.length}</b> {tr("case file(s)", "केस", "ਕੇਸ")}</span>
          <span className="inline-flex items-center gap-1"><FileText size={13} className="text-accent" /> <b>{savedDrafts.length}</b> {tr("saved drafts", "सहेजे प्रारूप", "ਸੰਭਾਲੇ ਡਰਾਫਟ")}</span>
          <span className="inline-flex items-center gap-1"><Calendar size={13} className="text-accent" /> <b>{savedDeadlines.length}</b> {tr("deadlines", "समय-सीमाएँ", "ਤਰੀਕਾਂ")}</span>
        </div>

        {/* Empty state */}
        {cases.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line p-10 text-center space-y-2">
            <Briefcase size={28} className="mx-auto text-muted" />
            <p className="text-sm font-bold text-ink">{tr("No case files yet", "अभी कोई केस फ़ाइल नहीं है", "ਹਾਲੇ ਕੋਈ ਕੇਸ ਫਾਈਲ ਨਹੀਂ ਹੈ")}</p>
            <p className="text-xs text-muted max-w-md mx-auto">
              {tr("Click 'New Case File' above to track your timeline, check off evidence, and export a ready-to-print brief for a lawyer or DLSA (15100).", "अपना केस जोड़ें, तारीखें व सबूत ट्रैक करें और वकील के लिए तैयार ब्रीफ डाउनलोड करें।", "ਆਪਣਾ ਕੇਸ ਜੋੜੋ, ਤਰੀਕਾਂ ਅਤੇ ਸਬੂਤ ਟ੍ਰੈਕ ਕਰੋ।")}
            </p>
          </div>
        ) : (
          <div className="grid gap-5 lg:grid-cols-[260px_1fr]">
            {/* Case Selector Sidebar */}
            <div className="space-y-2">
              {cases.map((c) => (
                <div
                  key={c.id}
                  className={`rounded-xl border p-3 cursor-pointer transition-all ${
                    c.id === activeId ? "border-accent bg-accent/10 shadow-xs" : "border-line bg-surface-2/40 hover:bg-surface-2"
                  }`}
                  onClick={() => setActiveId(c.id)}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-ink truncate">{c.title}</div>
                      <div className="text-[10px] text-accent font-semibold mt-0.5">{c.category}</div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); handleDelete(c.id); }}
                      className="p-1 text-muted hover:text-red-500 rounded"
                      title="Delete case"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                  <div className="text-[10px] text-muted mt-1.5">
                    {c.events.length} events &bull; {c.evidence.filter((x) => x.done).length}/{c.evidence.length} docs ready
                  </div>
                </div>
              ))}
            </div>

            {/* Active Case Detail */}
            {active && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-3">
                  <div>
                    <h3 className="text-lg font-extrabold text-ink">{active.title}</h3>
                    <p className="text-xs text-muted">
                      {active.category}
                      {active.oppositeParty ? ` • vs ${active.oppositeParty}` : ""}
                      {active.refNumber ? ` • Ref: ${active.refNumber}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={downloadBriefDoc} className="btn btn-sm btn-ghost border border-line text-xs font-bold flex items-center gap-1.5">
                      <Download size={13} /> {tr("Word Brief (.doc)", "वर्ड ब्रीफ", "ਵਰਡ ਬ੍ਰੀਫ")}
                    </button>
                    <button type="button" onClick={printBrief} className="btn btn-sm btn-primary text-xs font-bold flex items-center gap-1.5">
                      <Printer size={13} /> {tr("Print Handover Brief", "प्रिंट ब्रीफ", "ਪ੍ਰਿੰਟ ਬ੍ਰੀਫ")}
                    </button>
                  </div>
                </div>

                {/* Timeline */}
                <div className="space-y-3">
                  <h4 className="text-xs font-black uppercase tracking-wider text-ink">{tr("1. Chronological Timeline", "1. घटनाक्रम (टाइमलाइन)", "1. ਘਟਨਾਕ੍ਰਮ")}</h4>
                  <ul className="space-y-2 border-l-2 border-accent/40 pl-4">
                    {active.events.map((ev, i) => (
                      <li key={i} className="text-xs flex items-start justify-between gap-2 bg-surface-2/50 rounded-lg p-2.5 border border-line">
                        <div>
                          <span className="font-mono font-bold text-accent mr-2">{ev.date}</span>
                          <span className="text-ink">{ev.text}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => persist({ ...active, events: active.events.filter((_, j) => j !== i) })}
                          className="text-muted hover:text-red-500 shrink-0"
                        >
                          <Trash2 size={12} />
                        </button>
                      </li>
                    ))}
                  </ul>
                  <form onSubmit={addEvent} className="flex flex-col sm:flex-row gap-2">
                    <input type="date" value={evDate} onChange={(e) => setEvDate(e.target.value)} className="input input-sm text-xs sm:w-40" />
                    <input
                      type="text"
                      value={evText}
                      onChange={(e) => setEvText(e.target.value)}
                      placeholder={tr("Add milestone (e.g. Sent 15-day Speed Post notice)", "नया चरण जोड़ें", "ਨਵਾਂ ਪੜਾਅ ਜੋੜੋ")}
                      className="input input-sm text-xs flex-1"
                    />
                    <button type="submit" className="btn btn-sm btn-primary text-xs font-bold">+ {tr("Add", "जोड़ें", "ਜੋੜੋ")}</button>
                  </form>
                </div>

                {/* Evidence Checklist */}
                <div className="space-y-3">
                  <h4 className="text-xs font-black uppercase tracking-wider text-ink">
                    {tr("2. Evidence & Document Checklist", "2. सबूत व दस्तावेज़ सूची", "2. ਸਬੂਤ ਸੂਚੀ")}
                  </h4>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {active.evidence.map((d, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => toggleEvidence(i)}
                        className={`text-left text-xs p-2.5 rounded-xl border flex items-center gap-2 transition-all ${
                          d.done ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200 line-through" : "border-line bg-surface-2/40 text-ink hover:border-accent"
                        }`}
                      >
                        {d.done ? <CheckSquare size={15} className="text-emerald-600 shrink-0" /> : <Square size={15} className="text-muted shrink-0" />}
                        <span className="flex-1">{d.label}</span>
                      </button>
                    ))}
                  </div>
                  <form onSubmit={addEvidenceItem} className="flex gap-2">
                    <input
                      type="text"
                      value={docInput}
                      onChange={(e) => setDocInput(e.target.value)}
                      placeholder={tr("Add custom document (e.g. Rent Agreement PDF)", "अन्य दस्तावेज़ जोड़ें", "ਹੋਰ ਦਸਤਾਵੇਜ਼ ਜੋੜੋ")}
                      className="input input-sm text-xs flex-1"
                    />
                    <button type="submit" className="btn btn-sm btn-ghost border border-line text-xs font-bold">+ {tr("Add", "जोड़ें", "ਜੋੜੋ")}</button>
                  </form>
                </div>

                {/* Notes */}
                <div className="space-y-1.5">
                  <h4 className="text-xs font-black uppercase tracking-wider text-ink">{tr("3. Notes & Questions for Your Lawyer", "3. वकील से पूछने हेतु नोट्स", "3. ਵਕੀਲ ਲਈ ਨੋਟਸ")}</h4>
                  <textarea
                    rows={3}
                    value={active.notes}
                    onChange={(e) => persist({ ...active, notes: e.target.value })}
                    placeholder={tr("Write key doubts, witness reminders, or relief you are seeking…", "महत्वपूर्ण बिंदु या प्रश्न लिखें…", "ਮੁੱਖ ਸਵਾਲ ਜਾਂ ਨੋਟਸ ਲਿਖੋ…")}
                    className="input w-full text-xs leading-relaxed"
                  />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
