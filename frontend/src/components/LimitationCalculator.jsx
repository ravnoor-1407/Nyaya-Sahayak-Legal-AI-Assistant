import { useMemo, useState } from "react";
import { Calendar, Clock, AlertTriangle, CheckCircle2, Sparkles, Check } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useLang } from "../LangContext";
import { addDeadline, downloadIcsReminder } from "../lib/storage";

const RULES = [
  {
    id: "ni138_notice",
    law: "Sec 138(b) NI Act, 1881",
    title: ["Cheque Bounce — Send Demand Notice", "चेक बाउंस — मांग नोटिस भेजना", "ਚੈੱਕ ਬਾਊਂਸ — ਡਿਮਾਂਡ ਨੋਟਿਸ ਭੇਜਣਾ"],
    triggerLabel: ["Bank Return Memo Date", "बैंक रिटर्न मेमो तिथि", "ਬੈਂਕ ਰਿਟਰਨ ਮੈਮੋ ਮਿਤੀ"],
    addDays: 30,
    windowText: "30 days from bank return memo",
    tip: ["Send via Registered AD / Speed Post and keep receipt + tracking proof safely.", "स्पीड पोस्ट से भेजें और रसीद संभाल कर रखें।", "ਸਪੀਡ ਪੋਸਟ ਰਾਹੀਂ ਭੇਜੋ ਅਤੇ ਰਸੀਦ ਸੰਭਾਲੋ।"],
    ask: "What happens if I miss the 30-day cheque bounce notice deadline?",
  },
  {
    id: "ni138_pay",
    law: "Sec 138(c) NI Act, 1881",
    title: ["Cheque Bounce — Payment Window After Notice", "चेक बाउंस — नोटिस के बाद भुगतान समय", "ਚੈੱਕ ਬਾਊਂਸ — ਨੋਟਿਸ ਤੋਂ ਬਾਅਦ ਭੁਗਤਾਨ ਸਮਾਂ"],
    triggerLabel: ["Date Notice Was Received by Drawer", "नोटिस प्राप्ति तिथि", "ਨੋਟਿਸ ਮਿਲਣ ਦੀ ਮਿਤੀ"],
    addDays: 15,
    windowText: "15 days from receipt of notice",
    tip: ["If paid within 15 days, no criminal offence arises under Sec 138.", "15 दिन में भुगतान करने पर धारा 138 का अपराध नहीं बनता।", "15 ਦਿਨਾਂ ਵਿੱਚ ਭੁਗਤਾਨ ਕਰਨ 'ਤੇ ਕੇਸ ਨਹੀਂ ਬਣਦਾ।"],
    ask: "How do I count the 15-day payment window in a cheque bounce case?",
  },
  {
    id: "ni138_court",
    law: "Sec 142(1)(b) NI Act, 1881",
    title: ["Cheque Bounce — File Court Complaint", "चेक बाउंस — कोर्ट में शिकायत दर्ज करना", "ਚੈੱਕ ਬਾਊਂਸ — ਅਦਾਲਤ ਵਿੱਚ ਸ਼ਿਕਾਇਤ"],
    triggerLabel: ["End Date of 15-Day Payment Window", "15-दिवसीय अवधि समाप्ति तिथि", "15-ਦਿਨਾਂ ਦੀ ਮਿਆਦ ਖਤਮ ਮਿਤੀ"],
    addDays: 30,
    windowText: "30 days after 15-day notice period expires",
    tip: ["File before Judicial Magistrate where the payee maintains their bank account (Sec 142(2)).", "जहाँ प्राप्तकर्ता का बैंक खाता है उसी न्यायालय में दायर करें।", "ਜਿੱਥੇ ਬੈਂਕ ਖਾਤਾ ਹੈ, ਉੱਥੋਂ ਦੀ ਅਦਾਲਤ ਵਿੱਚ ਦਾਇਰ ਕਰੋ।"],
    ask: "Where is a Section 138 cheque bounce complaint filed?",
  },
  {
    id: "consumer",
    law: "Sec 69 Consumer Protection Act, 2019",
    title: ["Consumer Commission Complaint", "उपभोक्ता आयोग शिकायत", "ਖਪਤਕਾਰ ਕਮਿਸ਼ਨ ਸ਼ਿਕਾਇਤ"],
    triggerLabel: ["Date Defect / Deficiency Arose", "समस्या उत्पन्न होने की तिथि", "ਸਮੱਸਿਆ ਆਉਣ ਦੀ ਮਿਤੀ"],
    addYears: 2,
    windowText: "2 years from cause of action",
    tip: ["File online at e-jagriti.gov.in; helpline 1915. Condonation requires sufficient cause.", "e-jagriti.gov.in पर ऑनलाइन दर्ज करें; हेल्पलाइन 1915।", "e-jagriti.gov.in 'ਤੇ ਆਨਲਾਈਨ ਦਰਜ ਕਰੋ।"],
    ask: "How do I file a complaint in the District Consumer Commission?",
  },
  {
    id: "rti_reply",
    law: "Sec 7(1) RTI Act, 2005",
    title: ["RTI — PIO Reply Deadline", "आरटीआई — पीआईओ उत्तर समय-सीमा", "ਆਰਟੀਆਈ — ਜਵਾਬ ਦੀ ਸਮਾਂ-ਸੀਮਾ"],
    triggerLabel: ["Date RTI Application Was Received", "आरटीआई प्राप्ति तिथि", "ਆਰਟੀਆਈ ਮਿਲਣ ਦੀ ਮਿਤੀ"],
    addDays: 30,
    windowText: "30 days (48 hours if life or liberty)",
    tip: ["If no reply in 30 days, deemed refusal applies — file First Appeal free of cost.", "30 दिन में उत्तर न मिलने पर प्रथम अपील मुफ्त में दर्ज करें।", "30 ਦਿਨਾਂ ਵਿੱਚ ਜਵਾਬ ਨਾ ਮਿਲੇ ਤਾਂ ਪਹਿਲੀ ਅਪੀਲ ਕਰੋ।"],
    ask: "What can I do if PIO does not reply to my RTI within 30 days?",
  },
  {
    id: "rti_appeal",
    law: "Sec 19(1) RTI Act, 2005",
    title: ["RTI — First Appeal Deadline", "आरटीआई — प्रथम अपील समय-सीमा", "ਆਰਟੀਆਈ — ਪਹਿਲੀ ਅਪੀਲ ਮਿਤੀ"],
    triggerLabel: ["Date Reply Received (or 30-Day Expiry)", "उत्तर प्राप्ति / 30 दिन समाप्ति तिथि", "ਜਵਾਬ ਮਿਲਣ / 30 ਦਿਨ ਸਮਾਪਤੀ ਮਿਤੀ"],
    addDays: 30,
    windowText: "30 days from reply or expiry",
    tip: ["Address to First Appellate Authority (FAA) of the same department; no fee.", "उसी विभाग के प्रथम अपीलीय अधिकारी को भेजें; कोई शुल्क नहीं।", "ਉਸੇ ਵਿਭਾਗ ਦੇ FAA ਨੂੰ ਭੇਜੋ; ਕੋਈ ਫੀਸ ਨਹੀਂ।"],
    ask: "How do I file an RTI First Appeal?",
  },
  {
    id: "posh",
    law: "Sec 9 POSH Act, 2013",
    title: ["Workplace Harassment (POSH) Complaint", "कार्यस्थल उत्पीड़न (POSH) शिकायत", "ਕੰਮ ਦੀ ਥਾਂ 'ਤੇ ਪਰੇਸ਼ਾਨੀ (POSH) ਸ਼ਿਕਾਇਤ"],
    triggerLabel: ["Date of Incident (or Last Incident)", "घटना / अंतिम घटना की तिथि", "ਘਟਨਾ / ਆਖਰੀ ਘਟਨਾ ਦੀ ਮਿਤੀ"],
    addMonths: 3,
    windowText: "3 months (extendable by +3 months)",
    tip: ["Submit to ICC (≥10 staff) or District Local Committee (<10 staff) / shebox.wcd.gov.in.", "ICC या ज़िला लोकल कमेटी / shebox.wcd.gov.in पर दर्ज करें।", "ICC ਜਾਂ ਲੋਕਲ ਕਮੇਟੀ / shebox.wcd.gov.in 'ਤੇ ਦਰਜ ਕਰੋ।"],
    ask: "Can a POSH complaint be filed after 3 months?",
  },
  {
    id: "mact",
    law: "Sec 166(3) Motor Vehicles Act (Amended)",
    title: ["Motor Accident Compensation Claim (MACT)", "सड़क दुर्घटना मुआवज़ा दावा (MACT)", "ਸੜਕ ਹਾਦਸਾ ਮੁਆਵਜ਼ਾ ਦਾਅਵਾ (MACT)"],
    triggerLabel: ["Date of Accident", "दुर्घटना की तिथि", "ਹਾਦਸੇ ਦੀ ਮਿਤੀ"],
    addMonths: 6,
    windowText: "6 months from occurrence of accident",
    tip: ["Keep FIR copy, MLR/hospital bills, RC/DL/insurance copies, and post-mortem report if applicable.", "FIR, अस्पताल बिल, RC/DL और बीमा प्रति सुरक्षित रखें।", "FIR, ਹਸਪਤਾਲ ਬਿੱਲ ਅਤੇ ਬੀਮਾ ਕਾਪੀ ਰੱਖੋ।"],
    ask: "What is the time limit to file a motor accident claim?",
  },
  {
    id: "civil_money",
    law: "Limitation Act, 1963 (Art. 19–26)",
    title: ["Civil Money / Debt Recovery Suit", "दीवानी राशि / बकाया वसूली दावा", "ਦੀਵਾਨੀ ਪੈਸਾ ਵਸੂਲੀ ਦਾਅਵਾ"],
    triggerLabel: ["Date Debt Became Due / Defaulted", "बकाया / डिफ़ॉल्ट तिथि", "ਬਕਾਇਆ ਮਿਤੀ"],
    addYears: 3,
    windowText: "3 years from date amount became payable",
    tip: ["Written acknowledgement of debt before 3 years can extend limitation (Sec 18 Limitation Act).", "3 साल पहले लिखित स्वीकारोक्ति से समय-सीमा बढ़ सकती है।", "3 ਸਾਲਾਂ ਤੋਂ ਪਹਿਲਾਂ ਲਿਖਤੀ ਮਨਜ਼ੂਰੀ ਨਾਲ ਸਮਾਂ ਵੱਧ ਸਕਦਾ ਹੈ।"],
    ask: "What is the limitation period for recovering lent money in India?",
  },
  {
    id: "defamation_civil",
    law: "Limitation Act, 1963 (Art. 75–76)",
    title: ["Civil Defamation Compensation Suit", "दीवानी मानहानि मुआवज़ा दावा", "ਦੀਵਾਨੀ ਮਾਣਹਾਨੀ ਦਾਅਵਾ"],
    triggerLabel: ["Date Statement Was Published / Spoken", "प्रकाशन / कथन की तिथि", "ਪ੍ਰਕਾਸ਼ਨ ਮਿਤੀ"],
    addYears: 1,
    windowText: "1 year from publication / utterance",
    tip: ["Preserve archived screenshots, URLs, timestamps, and witness details promptly.", "स्क्रीनशॉट, URL और समय प्रमाण सुरक्षित रखें।", "ਸਕ੍ਰੀਨਸ਼ਾਟ ਅਤੇ URL ਸਬੂਤ ਰੱਖੋ।"],
    ask: "What is the limitation period for filing defamation in India?",
  },
];

function computeDue(baseIso, rule) {
  const d = new Date(baseIso + "T00:00:00");
  if (Number.isNaN(d.getTime())) return null;
  if (rule.addDays) d.setDate(d.getDate() + rule.addDays);
  if (rule.addMonths) d.setMonth(d.getMonth() + rule.addMonths);
  if (rule.addYears) d.setFullYear(d.getFullYear() + rule.addYears);
  return d;
}

export default function LimitationCalculator() {
  const { tr } = useLang();
  const nav = useNavigate();
  const [ruleId, setRuleId] = useState(RULES[0].id);
  const [triggerDate, setTriggerDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [saved, setSaved] = useState(false);

  const rule = RULES.find((r) => r.id === ruleId) || RULES[0];
  const dueDateObj = useMemo(() => computeDue(triggerDate, rule), [triggerDate, rule]);
  const dueIso = dueDateObj
    ? `${dueDateObj.getFullYear()}-${String(dueDateObj.getMonth() + 1).padStart(2, "0")}-${String(dueDateObj.getDate()).padStart(2, "0")}`
    : "";
  const dueDisplay = dueDateObj
    ? dueDateObj.toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" })
    : "--";
  const daysLeft = dueDateObj
    ? Math.ceil((new Date(dueIso + "T23:59:59") - new Date()) / 86400000)
    : 0;
  const expired = daysLeft < 0;
  const urgent = !expired && daysLeft <= 7;

  return (
    <div className="space-y-6">
      <div className="card card-accent card-raised p-6 space-y-5">
        <div className="flex items-center gap-2.5 border-b border-line pb-4">
          <span className="tone-icon-sm" style={{ background: "rgba(245,158,11,0.14)", color: "var(--c-gold)" }}>
            <Clock size={18} />
          </span>
          <div>
            <h2 className="text-xl font-bold font-display text-ink">
              {tr("Limitation Period & Filing Deadline Calculator", "कानूनी समय-सीमा व अंतिम तिथि कैलकुलेटर", "ਕਾਨੂੰਨੀ ਸਮਾਂ-ਸੀਮਾ ਕੈਲਕੁਲੇਟਰ")}
            </h2>
            <p className="text-xs text-muted mt-0.5">
              {tr(
                "Never miss a statutory deadline — compute exact filing windows and save 1-click calendar reminders.",
                "कोई भी कानूनी समय-सीमा न चूकें — सही अंतिम तिथि जानें और कैलेंडर रिमाइंडर सहेजें।",
                "ਕੋਈ ਵੀ ਕਾਨੂੰਨੀ ਸਮਾਂ-ਸੀਮਾ ਨਾ ਖੁੰਝੋ — ਸਹੀ ਅੰਤਿਮ ਮਿਤੀ ਜਾਣੋ।"
              )}
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-semibold text-muted block mb-1">
              {tr("Select Legal Matter / Statutory Window", "कानूनी मामला चुनें", "ਕਾਨੂੰਨੀ ਮਾਮਲਾ ਚੁਣੋ")}
            </label>
            <select
              value={ruleId}
              onChange={(e) => { setRuleId(e.target.value); setSaved(false); }}
              className="input w-full text-sm"
            >
              {RULES.map((r) => (
                <option key={r.id} value={r.id}>{tr(...r.title)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-muted block mb-1">
              {tr(...rule.triggerLabel)}
            </label>
            <input
              type="date"
              value={triggerDate}
              onChange={(e) => { setTriggerDate(e.target.value); setSaved(false); }}
              className="input w-full text-sm"
            />
          </div>
        </div>

        {/* Verdict Banner */}
        <div className={`rounded-2xl border-2 p-5 sm:p-6 space-y-3 ${
          expired
            ? "border-red-500/50 bg-red-500/10"
            : urgent
            ? "border-amber-500/60 bg-amber-500/10"
            : "border-emerald-500/50 bg-emerald-500/10"
        }`}>
          <div className="flex items-start justify-between gap-3 flex-wrap">
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="tone-badge font-mono text-[11px]">{rule.law}</span>
                <span className="text-xs font-bold text-muted">{rule.windowText}</span>
              </div>
              <div className="text-2xl sm:text-3xl font-black text-ink">
                {dueDisplay}
              </div>
              <div className={`text-xs font-bold flex items-center gap-1.5 ${
                expired ? "text-red-600 dark:text-red-400" : urgent ? "text-amber-700 dark:text-amber-300" : "text-emerald-700 dark:text-emerald-300"
              }`}>
                {expired ? <AlertTriangle size={14} /> : <CheckCircle2 size={14} />}
                <span>
                  {expired
                    ? tr(`Deadline passed ${Math.abs(daysLeft)} day(s) ago — consult a lawyer about condonation of delay.`, `समय-सीमा ${Math.abs(daysLeft)} दिन पहले बीत चुकी है — वकील से सलाह लें।`, `ਮਿਆਦ ${Math.abs(daysLeft)} ਦਿਨ ਪਹਿਲਾਂ ਲੰਘ ਚੁੱਕੀ ਹੈ।`)
                    : tr(`${daysLeft} day(s) remaining to act within the statutory window.`, `कार्रवाई के लिए ${daysLeft} दिन शेष हैं।`, `ਕਾਰਵਾਈ ਲਈ ${daysLeft} ਦਿਨ ਬਾਕੀ ਹਨ।`)}
                </span>
              </div>
            </div>
          </div>

          <p className="text-xs text-ink/85 leading-relaxed pt-2 border-t border-line/60">
            <strong>{tr("Practical tip:", "व्यावहारिक सुझाव:", "ਸੁਝਾਅ:")}</strong> {tr(...rule.tip)}
          </p>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              disabled={!dueIso}
              onClick={() => downloadIcsReminder({
                title: tr(...rule.title),
                dueDate: dueIso,
                description: `${rule.law} — ${rule.windowText}. Verify exact court holidays with an advocate.`,
              })}
              className="btn btn-sm btn-primary text-xs font-bold flex items-center gap-1.5"
            >
              <Calendar size={13} /> {tr("Download .ics Reminder", "कैलेंडर (.ics) डाउनलोड", "ਕੈਲੰਡਰ (.ics)")}
            </button>
            <button
              type="button"
              disabled={!dueIso}
              onClick={() => {
                addDeadline({ title: `${tr(...rule.title)} (${rule.law})`, dueDate: dueIso, notes: rule.windowText, category: "limitation" });
                setSaved(true);
              }}
              className="btn btn-sm btn-ghost border border-line text-xs font-bold flex items-center gap-1.5"
            >
              {saved ? <Check size={13} className="text-emerald-500" /> : <Clock size={13} />}
              {saved ? tr("Saved to Dashboard!", "सहेजा गया!", "ਸੰਭਾਲਿਆ!") : tr("Save to Dashboard", "डैशबोर्ड में सहेजें", "ਡੈਸ਼ਬੋਰਡ ਵਿੱਚ ਸੰਭਾਲੋ")}
            </button>
            <button
              type="button"
              onClick={() => nav("/assistant", { state: { q: rule.ask } })}
              className="btn btn-sm btn-ghost border border-line text-xs font-bold flex items-center gap-1.5"
            >
              <Sparkles size={13} className="text-accent" /> {tr("Ask AI", "AI से पूछें", "AI ਤੋਂ ਪੁੱਛੋ")}
            </button>
          </div>
        </div>

        <p className="text-[11px] text-muted">
          {tr(
            "Disclaimer: General statutory calculator. Court vacations, holidays, notice receipt proof, or Limitation Act exceptions can shift the exact filing date. Confirm with an advocate or DLSA (15100).",
            "अस्वीकरण: सामान्य जानकारी के लिए। अवकाश या अपवाद के कारण सटीक तिथि बदल सकती है — वकील या 15100 से पुष्टि करें।",
            "ਅਸਵੀਕਾਰ: ਆਮ ਜਾਣਕਾਰੀ ਲਈ। ਛੁੱਟੀਆਂ ਜਾਂ ਕਾਨੂੰਨੀ ਅਪਵਾਦਾਂ ਨਾਲ ਮਿਤੀ ਬਦਲ ਸਕਦੀ ਹੈ।"
          )}
        </p>
      </div>
    </div>
  );
}
