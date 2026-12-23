import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Volume2, Square, ThumbsUp, ThumbsDown, Copy, Check, ShieldCheck, AlertTriangle, Share2, Sparkles } from "lucide-react";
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
  if (s.act && s.act.startsWith("Supreme Court")) return "SC: " + (s.section || s.title.split("—")[0].trim());
  const name = s.act.split(",")[0];
  return (SHORT[name] || name) + " " + s.unit + " " + s.section;
}

const VOICE = { en: "en-IN", hi: "hi-IN", pa: "pa-IN" };

export default function AnswerBlock({
  text,
  sources = [],
  lang = "en",
  compact = false,
  feedback = true,
  grounding_audit = null,
  onFollowUp = null,
}) {
  const { tr } = useLang();
  const [open, setOpen] = useState(null);
  const [speaking, setSpeaking] = useState(false);
  const [voted, setVoted] = useState(null);
  const [copied, setCopied] = useState(false);
  const canSpeak = typeof window !== "undefined" && "speechSynthesis" in window;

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

  const shareWhatsApp = () => {
    const clean = text
      .replace(/^\s*[-*]\s+/gm, "• ")
      .replace(/[*_#`>]/g, "")
      .trim()
      .slice(0, 1400);
    const footer = "\n\n— Shared via NyayaSahayak (Free Legal Aid Helpline: 15100)";
    const url = "https://wa.me/?text=" + encodeURIComponent(clean + footer);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  const vote = (up) => {
    setVoted(up);
    sendFeedback(up);
  };

  const active = open !== null ? sources[open] : null;

  return (
    <div>
      <div className={"md text-sm " + (compact ? "max-h-56 overflow-y-auto pr-1" : "")}>
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{text}</ReactMarkdown>
      </div>

      {sources.length > 0 && (
        <div className="mt-3">
          <div className="mb-1.5 text-xs text-muted">
            {tr("Sources", "स्रोत", "ਸਰੋਤ")}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {sources.map((s, i) => (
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
        <button type="button" onClick={shareWhatsApp} className="chip" aria-label={tr("Share on WhatsApp", "WhatsApp पर साझा करें", "WhatsApp 'ਤੇ ਸਾਂਝਾ ਕਰੋ")}>
          <Share2 size={13} />
          {tr("WhatsApp", "WhatsApp", "WhatsApp")}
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
              onFollowUp(
                tr(
                  "Explain this in very simple everyday words without legal jargon.",
                  "इसे बिना कठिन कानूनी शब्दों के बहुत सरल भाषा में समझाइए।",
                  "ਇਸ ਨੂੰ ਬਿਨਾਂ ਔਖੇ ਕਾਨੂੰਨੀ ਸ਼ਬਦਾਂ ਦੇ ਬਹੁਤ ਸੌਖੀ ਭਾਸ਼ਾ ਵਿੱਚ ਸਮਝਾਓ।"
                )
              )
            }
          >
            {tr("Explain simply", "सरल भाषा में", "ਸੌਖੀ ਭਾਸ਼ਾ ਵਿੱਚ")}
          </button>
          <button
            type="button"
            className="chip text-[11px]"
            onClick={() =>
              onFollowUp(
                tr(
                  "Give me a clear step-by-step action checklist of what I should do right now.",
                  "मुझे अभी क्या करना चाहिए, इसकी चरण-दर-चरण कार्रवाई सूची दें।",
                  "ਮੈਨੂੰ ਹੁਣ ਕੀ ਕਰਨਾ ਚਾਹੀਦਾ ਹੈ, ਇਸਦੀ ਕਦਮ-ਦਰ-ਕਦਮ ਸੂਚੀ ਦਿਓ।"
                )
              )
            }
          >
            {tr("Action checklist", "कार्रवाई सूची", "ਕਾਰਵਾਈ ਸੂਚੀ")}
          </button>
          <button
            type="button"
            className="chip text-[11px]"
            onClick={() =>
              onFollowUp(
                tr(
                  "Which official government portal, office, or court should I approach for this, and what documents are needed?",
                  "इसके लिए मुझे किस सरकारी पोर्टल, कार्यालय या अदालत में जाना चाहिए और कौन से दस्तावेज़ लगेंगे?",
                  "ਇਸ ਲਈ ਮੈਨੂੰ ਕਿਸ ਸਰਕਾਰੀ ਪੋਰਟਲ, ਦਫ਼ਤਰ ਜਾਂ ਅਦਾਲਤ ਵਿੱਚ ਜਾਣਾ ਚਾਹੀਦਾ ਹੈ ਅਤੇ ਕਿਹੜੇ ਦਸਤਾਵੇਜ਼ ਚਾਹੀਦੇ ਹਨ?"
                )
              )
            }
          >
            {tr("Where do I file?", "कहाँ शिकायत करें?", "ਕਿੱਥੇ ਸ਼ਿਕਾਇਤ ਕਰੀਏ?")}
          </button>
        </div>
      )}
    </div>
  );
}