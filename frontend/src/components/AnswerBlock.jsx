import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Volume2, Square, ThumbsUp, ThumbsDown, Copy, Check, ShieldCheck, AlertTriangle, Share2, Sparkles, MessageCircle, ExternalLink, X } from "lucide-react";
import { useLang } from "../LangContext";
import { sendFeedback } from "../api";

const SHORT = {
  "Bharatiya Nyaya Sanhita": "BNS",
  "Bharatiya Nagarik Suraksha Sanhita": "BNSS",
  "Bharatiya Sakshya Adhiniyam": "BSA",
  "Information Technology Act": "IT Act",
  "Consumer Protection Act": "Consumer Act",
  "Constitution of India": "Constitution",
  "Negotiable Instruments Act": "NI Act",
  "Indian Contract Act": "Contract Act",
  "Code of Civil Procedure": "CPC",
  "Transfer of Property Act": "TPA",
  "Protection of Women from Domestic Violence Act": "DV Act",
  "Hindu Marriage Act": "HMA",
  "Right to Information Act": "RTI Act",
  "Legal Services Authorities Act": "Legal Aid Act",
  "Motor Vehicles Act": "MV Act",
  "Sexual Harassment of Women at Workplace (Prevention, Prohibition and Redressal) Act": "POSH Act",
  "Protection of Children from Sexual Offences Act": "POCSO Act",
  "Consumer Protection (E-Commerce) Rules": "E-Commerce Rules",
  "Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules": "IT Rules",
  "Protection of Women from Domestic Violence Rules": "DV Rules",
  "Right to Information (Regulation of Fee and Cost) Rules": "RTI Fee Rules",
};

function chipLabel(s) {
  if (s.act === "IPC to BNS Mapping") return "IPC " + s.section;
  if (s.act && s.act.startsWith("Supreme Court")) {
    const raw = (s.title || s.label || "").split("—")[0].split("v.")[0].trim();
    if (raw && raw.length <= 28) return "SC: " + raw;
    return "SC: " + (s.section || "Precedent");
  }
  const name = s.act.split(",")[0];
  return (SHORT[name] || name) + " " + s.unit + " " + s.section;
}

function dedupeSources(list) {
  const seen = new Set();
  const out = [];
  for (const s of list || []) {
    const key = `${(s.act || "").trim().toLowerCase()}|${String(s.section || "").trim().toUpperCase()}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(s);
    }
  }
  return out;
}

function buildWhatsAppMessage({ text, question, sources, lang }) {
  // Convert markdown bold (**x**) -> WhatsApp native bold (*x*) and bullets cleanly
  let body = String(text || "")
    .replace(/\*\*(.+?)\*\*/g, "*$1*")
    .replace(/^#{1,4}\s+(.+)$/gm, "*$1*")
    .replace(/^\s*[-*]\s+/gm, "• ")
    .replace(/`/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  // Truncate cleanly on a line boundary (up to 3,200 chars, well within WhatsApp limits)
  const MAX_LEN = 3200;
  if (body.length > MAX_LEN) {
    const cut = body.lastIndexOf("\n", MAX_LEN);
    body = body.slice(0, cut > 500 ? cut : MAX_LEN).trim() + "\n…";
  }

  const citeList = (sources || []).slice(0, 6).map(chipLabel).join(", ");
  const parts = [];
  if (question) {
    const qLbl =
      lang === "hi" || lang === "mr" ? "*कानूनी प्रश्न:*"
      : lang === "pa" ? "*ਕਾਨੂੰਨੀ ਸਵਾਲ:*"
      : lang === "bn" ? "*আইনি প্রশ্ন:*"
      : "*Legal Question:*";
    parts.push(`${qLbl} ${question.trim()}`);
  }
  const aLbl =
    lang === "hi" || lang === "mr" ? "*मुख्य जानकारी:*"
    : lang === "pa" ? "*ਮੁੱਖ ਜਾਣਕਾਰੀ:*"
    : lang === "bn" ? "*মূল তথ্য:*"
    : "*Key Guidance:*";
  parts.push(`${aLbl}\n${body}`);
  if (citeList) {
    const sLbl =
      lang === "hi" || lang === "mr" ? "*संदर्भित धाराएँ:*"
      : lang === "pa" ? "*ਹਵਾਲਾ ਧਾਰਾਵਾਂ:*"
      : lang === "bn" ? "*উল্লেখিত ধারা:*"
      : "*Cited Laws:*";
    parts.push(`${sLbl} ${citeList}`);
  }
  const foot =
    lang === "hi"
      ? "📞 *मुफ्त सरकारी वकील (NALSA):* 15100 | *आपातकाल:* 112\n_NyayaSahayak द्वारा साझा (सामान्य जानकारी, कानूनी सलाह नहीं)_"
      : lang === "mr"
      ? "📞 *मोफत सरकारी वकील (NALSA):* 15100 | *आपत्कालीन:* 112\n_NyayaSahayak द्वारे सामायिक (सामान्य माहिती, कायदेशीर सल्ला नाही)_"
      : lang === "bn"
      ? "📞 *বিনামূল্যে সরকারি আইনজীবী (NALSA):* 15100 | *জরুরি:* 112\n_NyayaSahayak দ্বারা শেয়ার করা (সাধারণ তথ্য, আইনি পরামর্শ নয়)_"
      : lang === "pa"
      ? "📞 *ਮੁਫ਼ਤ ਸਰਕਾਰੀ ਵਕੀਲ (NALSA):* 15100 | *ਐਮਰਜੈਂਸੀ:* 112\n_NyayaSahayak ਰਾਹੀਂ ਸਾਂਝਾ (ਆਮ ਜਾਣਕਾਰੀ, ਕਾਨੂੰਨੀ ਸਲਾਹ ਨਹੀਂ)_"
      : "📞 *Free Legal Aid (NALSA):* 15100 | *Emergency:* 112\n_Shared via NyayaSahayak (General information, not legal advice)_";
  parts.push(foot);
  return parts.join("\n\n");
}

const VOICE = { en: "en-IN", hi: "hi-IN", pa: "pa-IN", mr: "mr-IN", bn: "bn-IN" };

export default function AnswerBlock({
  text,
  sources = [],
  lang = "en",
  compact = false,
  feedback = true,
  grounding_audit = null,
  onFollowUp = null,
  question = "",
}) {
  const { tr } = useLang();
  const [open, setOpen] = useState(null);
  const [speaking, setSpeaking] = useState(false);
  const [voted, setVoted] = useState(null);
  const [copied, setCopied] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [waPhone, setWaPhone] = useState("");
  const [waCopied, setWaCopied] = useState(false);
  const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;
  const canNativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  const uniqueSources = dedupeSources(sources);

  useEffect(() => {
    return () => {
      if (canSpeak) window.speechSynthesis.cancel();
    };
  }, [canSpeak]);

  const speak = () => {
    if (!canSpeak) return;
    const synth = window.speechSynthesis;
    if (speaking) {
      synth.cancel();
      setSpeaking(false);
      return;
    }
    const plain = text
      .replace(/\[[^\]]*\]/g, " ")
      .replace(/^\s*[-*]\s+/gm, "")
      .replace(/[*_#`>|]/g, " ");
    const u = new SpeechSynthesisUtterance(plain);
    u.lang = VOICE[lang] || "en-IN";
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    synth.cancel();
    synth.speak(u);
    setSpeaking(true);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (e) {
      /* ignore */
    }
  };

  const waText = buildWhatsAppMessage({ text, question, sources: uniqueSources, lang });

  const openWhatsAppApp = () => {
    const digits = waPhone.replace(/\D/g, "");
    const phoneParam = digits.length === 10 ? "91" + digits : digits;
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || "");
    const encoded = encodeURIComponent(waText);
    const url = isMobile
      ? `https://wa.me/${phoneParam}?text=${encoded}`
      : phoneParam
      ? `https://web.whatsapp.com/send?phone=${phoneParam}&text=${encoded}`
      : `https://web.whatsapp.com/send?text=${encoded}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const copyWaText = async () => {
    try {
      await navigator.clipboard.writeText(waText);
      setWaCopied(true);
      setTimeout(() => setWaCopied(false), 1800);
    } catch (e) {
      /* ignore */
    }
  };

  const nativeShare = async () => {
    try {
      await navigator.share({
        title: question || "NyayaSahayak Legal Guidance",
        text: waText,
      });
    } catch (e) {
      /* user cancelled */
    }
  };

  const vote = (up) => {
    setVoted(up);
    sendFeedback(up);
  };

  const active = open !== null ? uniqueSources[open] : null;

  return (
    <div>
      <div className={"md text-sm " + (compact ? "max-h-56 overflow-y-auto pr-1" : "")}>
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
      </div>

      {uniqueSources.length > 0 && (
        <div className="mt-3">
          <div className="mb-1.5 text-xs text-muted">
            {tr("Sources", "स्रोत", "ਸਰੋਤ")}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {uniqueSources.map((s, i) => (
              <button
                key={i}
                type="button"
                aria-expanded={open === i}
                onClick={() => setOpen(open === i ? null : i)}
                className={"chip chip-cite " + (open === i ? "chip-active" : "")}
              >
                {chipLabel(s)}
              </button>
            ))}
          </div>
          {active && (
            <div className="msg-in bg-surface-2 mt-2 whitespace-pre-wrap rounded-xl border p-3 text-xs text-muted">
              <b className="text-ink">
                {active.label}
                {active.title ? " - " + active.title : ""}
              </b>
              {"\n"}
              {active.snippet}
            </div>
          )}
        </div>
      )}

      {grounding_audit && grounding_audit.total_citations > 0 && (() => {
        const pctVal = Math.round(grounding_audit.grounding_score * 100);
        const isHigh = grounding_audit.grounding_score >= 0.8;
        const isMid = grounding_audit.grounding_score >= 0.5 && !isHigh;
        const cls = isHigh
          ? "text-emerald-950 dark:text-emerald-100 bg-emerald-100/95 dark:bg-emerald-950/70 border-emerald-600/60 dark:border-emerald-500/50"
          : isMid
          ? "text-amber-950 dark:text-amber-100 bg-amber-100/95 dark:bg-amber-950/70 border-amber-600/60 dark:border-amber-500/50"
          : "text-red-950 dark:text-red-100 bg-red-100/95 dark:bg-red-950/70 border-red-600/60 dark:border-red-500/50";
        const iconCls = isHigh
          ? "text-emerald-800 dark:text-emerald-300"
          : isMid
          ? "text-amber-800 dark:text-amber-300"
          : "text-red-800 dark:text-red-300";
        const unverified = Array.isArray(grounding_audit.unverified_citations)
          ? grounding_audit.unverified_citations
          : [];
        return (
          <div className={`mt-3 rounded-lg border-2 px-3 py-1.5 w-fit max-w-full shadow-xs ${cls}`}>
            <div className="flex items-center gap-2 text-xs font-bold">
              {isHigh ? (
                <ShieldCheck size={15} className={`shrink-0 ${iconCls}`} />
              ) : (
                <AlertTriangle size={15} className={`shrink-0 ${iconCls}`} />
              )}
              <span className="leading-snug">
                {tr(
                  `Statutory Audit: ${pctVal}% verified citations (${grounding_audit.verified_citations?.length || 0}/${grounding_audit.total_citations})`,
                  `वैधानिक ऑडिट: ${pctVal}% सत्यापित संदर्भ (${grounding_audit.verified_citations?.length || 0}/${grounding_audit.total_citations})`,
                  `ਕਾਨੂੰਨੀ ਆਡਿਟ: ${pctVal}% ਪ੍ਰਮਾਣਿਤ ਹਵਾਲੇ (${grounding_audit.verified_citations?.length || 0}/${grounding_audit.total_citations})`
                )}
              </span>
            </div>
            {unverified.length > 0 && (
              <div className="mt-1 text-[11px] font-medium opacity-90">
                {tr(
                  `Double-check manually: ${unverified.join(", ")}`,
                  `कृपया मैनुअल रूप से जांचें: ${unverified.join(", ")}`,
                  `ਕਿਰਪਾ ਕਰਕੇ ਖ਼ੁਦ ਜਾਂਚੋ: ${unverified.join(", ")}`
                )}
              </div>
            )}
          </div>
        );
      })()}

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {canSpeak && (
          <button type="button" onClick={speak} className="chip">
            {speaking ? <Square size={12} /> : <Volume2 size={13} />}
            {speaking ? tr("Stop", "रोकें", "ਰੋਕੋ") : tr("Listen", "सुनें", "ਸੁਣੋ")}
          </button>
        )}
        <button type="button" onClick={copy} className="chip">
          {copied ? <Check size={13} /> : <Copy size={13} />}
          {copied ? tr("Copied", "कॉपी हुआ", "ਕਾਪੀ ਹੋਇਆ") : tr("Copy", "कॉपी", "ਕਾਪੀ")}
        </button>
        <button
          type="button"
          onClick={() => setShareOpen((v) => !v)}
          className={"chip " + (shareOpen ? "chip-active" : "")}
          aria-expanded={shareOpen}
          aria-label={tr("Share on WhatsApp", "WhatsApp पर साझा करें", "WhatsApp 'ਤੇ ਸਾਂਝਾ ਕਰੋ")}
        >
          <MessageCircle size={13} className="text-emerald-600 dark:text-emerald-400" />
          {tr("Share", "साझा करें", "ਸਾਂਝਾ ਕਰੋ")}
        </button>
        {feedback && (
          <span className="ml-auto flex">
            <button
              type="button"
              className="icon-btn"
              aria-label="Helpful"
              aria-pressed={voted === true}
              onClick={() => vote(true)}
              style={voted === true ? { color: "var(--ok)" } : undefined}
            >
              <ThumbsUp size={15} />
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label="Not helpful"
              aria-pressed={voted === false}
              onClick={() => vote(false)}
              style={voted === false ? { color: "var(--danger)" } : undefined}
            >
              <ThumbsDown size={15} />
            </button>
          </span>
        )}
      </div>

      {shareOpen && (
        <div className="msg-in mt-3 rounded-xl border border-emerald-500/40 bg-emerald-500/5 p-3 space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="font-bold text-ink flex items-center gap-1.5">
              <MessageCircle size={14} className="text-emerald-600 dark:text-emerald-400" />
              {tr("Share Formatted Summary (WhatsApp Ready)", "व्हाट्सऐप सारांश साझा करें", "WhatsApp ਸਾਰ ਸਾਂਝਾ ਕਰੋ")}
            </span>
            <button
              type="button"
              onClick={() => setShareOpen(false)}
              className="p-1 rounded hover:bg-surface-2 text-muted hover:text-ink"
              aria-label="Close share panel"
            >
              <X size={13} />
            </button>
          </div>
          <pre className="max-h-36 overflow-y-auto whitespace-pre-wrap rounded-lg border border-line bg-surface p-2.5 font-sans text-[11px] leading-relaxed text-ink">
            {waText}
          </pre>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="tel"
              inputMode="numeric"
              value={waPhone}
              onChange={(e) => setWaPhone(e.target.value)}
              placeholder={tr("Optional: 10-digit WhatsApp no.", "वैकल्पिक: 10 अंकों का नंबर", "ਚੋਣਵਾਂ: 10 ਅੰਕਾਂ ਦਾ ਨੰਬਰ")}
              className="input input-sm text-xs flex-1 min-w-[11rem] bg-surface"
            />
            <button
              type="button"
              onClick={openWhatsAppApp}
              className="btn btn-sm text-xs font-bold text-white flex items-center gap-1.5"
              style={{ background: "#16a34a" }}
            >
              <ExternalLink size={12} />
              {tr("Open WhatsApp", "WhatsApp खोलें", "WhatsApp ਖੋਲ੍ਹੋ")}
            </button>
            <button
              type="button"
              onClick={copyWaText}
              className="btn btn-sm btn-ghost border border-line text-xs font-semibold flex items-center gap-1"
            >
              {waCopied ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
              {waCopied ? tr("Copied!", "कॉपी हो गया!", "ਕਾਪੀ!") : tr("Copy Msg", "संदेश कॉपी", "ਸੁਨੇਹਾ ਕਾਪੀ")}
            </button>
            {canNativeShare && (
              <button
                type="button"
                onClick={nativeShare}
                className="btn btn-sm btn-ghost border border-line text-xs font-semibold flex items-center gap-1"
              >
                <Share2 size={12} />
                {tr("More", "अन्य", "ਹੋਰ")}
              </button>
            )}
          </div>
          <p className="text-[11px] text-muted">
            {tr(
              "Tip: On desktop, 'Copy Msg' lets you paste straight into any WhatsApp Desktop or group chat instantly.",
              "सुझाव: डेस्कटॉप पर 'संदेश कॉपी' दबाकर किसी भी व्हाट्सऐप चैट में तुरंत पेस्ट करें।",
              "ਸੁਝਾਅ: ਡੈਸਕਟਾਪ 'ਤੇ 'ਸੁਨੇਹਾ ਕਾਪੀ' ਕਰਕੇ ਸਿੱਧਾ ਕਿਸੇ ਵੀ ਚੈਟ ਵਿੱਚ ਪੇਸਟ ਕਰੋ।"
            )}
          </p>
        </div>
      )}

      {onFollowUp && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-line/60 pt-2.5">
          <span className="text-[11px] font-semibold text-muted inline-flex items-center gap-1 mr-0.5">
            <Sparkles size={11} className="text-accent" />
            {tr("Follow up:", "आगे पूछें:", "ਅੱਗੇ ਪੁੱਛੋ:")}
          </span>
          <button
            type="button"
            className="chip text-[11px]"
            onClick={() =>
              onFollowUp({
                mode: "simplify",
                label: tr("Explain simply", "सरल भाषा में समझाएँ", "ਸੌਖੀ ਭਾਸ਼ਾ ਵਿੱਚ ਸਮਝਾਓ"),
                text: tr(
                  "Explain this in very simple everyday words without legal jargon.",
                  "इसे बिना कठिन कानूनी शब्दों के बहुत सरल भाषा में समझाइए।",
                  "ਇਸ ਨੂੰ ਬਿਨਾਂ ਔਖੇ ਕਾਨੂੰਨੀ ਸ਼ਬਦਾਂ ਦੇ ਬਹੁਤ ਸੌਖੀ ਭਾਸ਼ਾ ਵਿੱਚ ਸਮਝਾਓ।"
                ),
              })
            }
          >
            {tr("Explain simply", "सरल भाषा में", "ਸੌਖੀ ਭਾਸ਼ਾ ਵਿੱਚ")}
          </button>
          <button
            type="button"
            className="chip text-[11px]"
            onClick={() =>
              onFollowUp({
                mode: "checklist",
                label: tr("Action checklist", "चरण-दर-चरण कार्रवाई सूची", "ਕਦਮ-ਦਰ-ਕਦਮ ਕਾਰਵਾਈ ਸੂਚੀ"),
                text: tr(
                  "Give me a clear step-by-step action checklist of what I should do right now.",
                  "मुझे अभी क्या करना चाहिए, इसकी चरण-दर-चरण कार्रवाई सूची दें।",
                  "ਮੈਨੂੰ ਹੁਣ ਕੀ ਕਰਨਾ ਚਾਹੀਦਾ ਹੈ, ਇਸਦੀ ਕਦਮ-ਦਰ-ਕਦਮ ਸੂਚੀ ਦਿਓ।"
                ),
              })
            }
          >
            {tr("Action checklist", "कार्रवाई सूची", "ਕਾਰਵਾਈ ਸੂਚੀ")}
          </button>
          <button
            type="button"
            className="chip text-[11px]"
            onClick={() =>
              onFollowUp({
                mode: "where_to_file",
                label: tr("Where do I file & what documents?", "कहाँ शिकायत करें और कौन से दस्तावेज़?", "ਕਿੱਥੇ ਸ਼ਿਕਾਇਤ ਕਰੀਏ ਅਤੇ ਕਿਹੜੇ ਦਸਤਾਵੇਜ਼?"),
                text: tr(
                  "Which official government portal, office, or court should I approach for this, and what documents are needed?",
                  "इसके लिए मुझे किस सरकारी पोर्टल, कार्यालय या अदालत में जाना चाहिए और कौन से दस्तावेज़ लगेंगे?",
                  "ਇਸ ਲਈ ਮੈਨੂੰ ਕਿਸ ਸਰਕਾਰੀ ਪੋਰਟਲ, ਦਫ਼ਤਰ ਜਾਂ ਅਦਾਲਤ ਵਿੱਚ ਜਾਣਾ ਚਾਹੀਦਾ ਹੈ ਅਤੇ ਕਿਹੜੇ ਦਸਤਾਵੇਜ਼ ਚਾਹੀਦੇ ਹਨ?"
                ),
              })
            }
          >
            {tr("Where do I file?", "कहाँ शिकायत करें?", "ਕਿੱਥੇ ਸ਼ਿਕਾਇਤ ਕਰੀਏ?")}
          </button>
        </div>
      )}
    </div>
  );
}