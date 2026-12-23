import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Mic, Send, Sparkles, Scale, RotateCcw, Info, Lock, LogIn, Keyboard } from "lucide-react";
import { useLang } from "../LangContext";
import { useAuth } from "../AuthContext";
import { chat } from "../api";
import { FAQ } from "../data/faq";
import { VOICE_MAP, LANG_MAP, detectScript } from "../data/languages";
import AnswerBlock from "../components/AnswerBlock";
import VirtualKeyboard from "../components/VirtualKeyboard";

const VOICE = VOICE_MAP;

export default function Assistant() {
  const { lang, tr } = useLang();
  const { user, ready } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const started = useRef(false);
  const scroller = useRef(null);
  const lastUserRef = useRef(null);
  const lastAnswerRef = useRef(null);
  const lastScrolledIdxRef = useRef(-1);
  const [msgs, setMsgs] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [voiceNote, setVoiceNote] = useState("");
  const [kbOpen, setKbOpen] = useState(false);
  const inputRef = useRef(null);

  const insertAtCursor = (str) => {
    const el = inputRef.current;
    if (!el) {
      setInput((prev) => prev + str);
      return;
    }
    const start = el.selectionStart ?? input.length;
    const end = el.selectionEnd ?? input.length;
    const next = input.slice(0, start) + str + input.slice(end);
    setInput(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + str.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const backspaceAtCursor = () => {
    const el = inputRef.current;
    if (!el) {
      setInput((prev) => prev.slice(0, -1));
      return;
    }
    const start = el.selectionStart ?? input.length;
    const end = el.selectionEnd ?? input.length;
    if (start !== end) {
      const next = input.slice(0, start) + input.slice(end);
      setInput(next);
      requestAnimationFrame(() => { el.focus(); el.setSelectionRange(start, start); });
    } else if (start > 0) {
      const next = input.slice(0, start - 1) + input.slice(end);
      setInput(next);
      requestAnimationFrame(() => { el.focus(); el.setSelectionRange(start - 1, start - 1); });
    }
  };

  // Compute layout offsetTop relative to container, ignoring CSS transform animations (e.g. msg-in)
  const getOffsetTopWithin = (child, container) => {
    let top = 0;
    let node = child;
    while (node && node !== container) {
      top += node.offsetTop;
      node = node.offsetParent;
    }
    return top;
  };

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;

    if (msgs.length === 0) {
      lastScrolledIdxRef.current = -1;
      el.scrollTop = 0;
      return;
    }

    const lastIdx = msgs.length - 1;
    const lastMsg = msgs[lastIdx];

    if (lastMsg?.role === "assistant" && lastIdx !== lastScrolledIdxRef.current) {
      lastScrolledIdxRef.current = lastIdx;
      const scrollToAnswerStart = () => {
        if (!scroller.current) return;
        const container = scroller.current;
        if (msgs.length <= 2) {
          // First Q&A pair: start at very top so user sees their question + start of answer
          container.scrollTop = 0;
          return;
        }
        const answerEl = lastAnswerRef.current;
        const userEl = lastUserRef.current;
        if (!answerEl) return;
        // Prefer showing the user's question + beginning of answer together when question is compact
        const preferEl =
          userEl && userEl.offsetHeight < container.clientHeight * 0.25 ? userEl : answerEl;
        const targetTop = getOffsetTopWithin(preferEl, container) - 16;
        container.scrollTop = Math.max(0, targetTop);
      };
      // Run after current frame AND once more after Markdown layout settles
      const raf1 = requestAnimationFrame(() => {
        scrollToAnswerStart();
        requestAnimationFrame(scrollToAnswerStart);
      });
      const timer = setTimeout(scrollToAnswerStart, 120);
      return () => {
        cancelAnimationFrame(raf1);
        clearTimeout(timer);
      };
    }

    if (lastMsg?.role === "user" && lastIdx !== lastScrolledIdxRef.current) {
      lastScrolledIdxRef.current = lastIdx;
      const raf = requestAnimationFrame(() => {
        if (!scroller.current || !lastUserRef.current) return;
        if (msgs.length <= 1) {
          scroller.current.scrollTop = 0;
          return;
        }
        const targetTop = getOffsetTopWithin(lastUserRef.current, scroller.current) - 16;
        scroller.current.scrollTo({ top: Math.max(0, targetTop), behavior: "smooth" });
      });
      return () => cancelAnimationFrame(raf);
    }
  }, [msgs]);

  const findAnchorQuestion = (list) => {
    for (let idx = list.length - 1; idx >= 0; idx--) {
      if (list[idx].role === "user" && !list[idx].isFollowUp && list[idx].text) {
        return list[idx].text;
      }
    }
    return "";
  };

  const isRefusalText = (txt) =>
    /(could not find the (relevant|specific)?\s*information|not enough information in the provided context|जानकारी नहीं मिली|ਜਾਣਕਾਰੀ ਨਹੀਂ ਮਿਲੀ)/i.test(
      txt || ""
    );

  const send = async (text, followUpMeta = null) => {
    const rawQuestion = (text !== undefined ? text : input).trim();
    if (!rawQuestion || busy) return;
    const isFollowUp = Boolean(followUpMeta && followUpMeta.mode);
    const anchorQ = findAnchorQuestion(msgs);
    const displayText = isFollowUp ? followUpMeta.label || rawQuestion : rawQuestion;
    // Always anchor follow-up queries with the real legal topic so retrieval stays accurate
    // even across chained chips (Simplify -> Checklist -> Where to file) or older backends.
    const apiQuestion =
      isFollowUp && anchorQ
        ? `${anchorQ} — ${rawQuestion}`
        : rawQuestion;
    const effectiveLang = detectScript(anchorQ || rawQuestion, lang) || lang;
    const historyPayload = msgs.slice(-6).map((m) => ({
      role: m.role,
      text: (m.apiText || m.text || "").slice(0, 600),
    }));
    setMsgs((m) => [
      ...m,
      { role: "user", text: displayText, apiText: apiQuestion, isFollowUp },
    ]);
    setInput("");
    setBusy(true);
    try {
      const d = await chat(apiQuestion, effectiveLang, historyPayload, isFollowUp ? followUpMeta.mode : null);
      const answerLang = d.lang || effectiveLang;
      const ansText = d.answer || "...";
      const ok = d.answered !== false && !isRefusalText(ansText);
      setMsgs((m) => [
        ...m,
        {
          role: "assistant",
          text: ansText,
          sources: d.sources || [],
          lang: answerLang,
          grounding_audit: d.grounding_audit,
          answered: ok,
          questionRef: anchorQ || rawQuestion,
        },
      ]);
    } catch (e) {
      setMsgs((m) => [
        ...m,
        {
          role: "assistant",
          lang: effectiveLang,
          sources: [],
          answered: false,
          questionRef: anchorQ || rawQuestion,
          text: tr(
            "Could not reach the server. Please check your connection or call 15100 for free legal aid.",
            "सर्वर तक नहीं पहुँच पाए। कृपया कनेक्शन जाँचें या मुफ्त विधिक सहायता के लिए 15100 पर कॉल करें।",
            "ਸਰਵਰ ਤੱਕ ਨਹੀਂ ਪਹੁੰਚ ਸਕੇ। ਕਿਰਪਾ ਕਰਕੇ ਕੁਨੈਕਸ਼ਨ ਜਾਂਚੋ ਜਾਂ 15100 'ਤੇ ਕਾਲ ਕਰੋ।"
          ),
        },
      ]);
    }
    setBusy(false);
  };

  useEffect(() => {
    const q = location.state && location.state.q;
    if (q && !started.current) {
      started.current = true;
      send(q);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.state]);

  const voice = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setVoiceNote(
        tr(
          "Voice input is not supported in this browser. Try Google Chrome or Edge.",
          "इस ब्राउज़र में वॉइस इनपुट समर्थित नहीं है। कृपया Chrome या Edge उपयोग करें।",
          "ਇਸ ਬ੍ਰਾਊਜ਼ਰ ਵਿੱਚ ਵੌਇਸ ਇਨਪੁੱਟ ਸਮਰਥਿਤ ਨਹੀਂ ਹੈ। Chrome ਜਾਂ Edge ਵਰਤੋ।"
        )
      );
      return;
    }
    setVoiceNote("");
    const rec = new SR();
    rec.lang = VOICE[lang] || "en-IN";
    rec.onresult = (e) => setInput(e.results[0][0].transcript);
    rec.start();
  };

  const onSubmit = (e) => {
    e.preventDefault();
    send();
  };

  return (
    <div className="card card-accent card-raised mx-auto flex h-[calc(100dvh-8.5rem)] min-h-[34rem] max-w-3xl flex-col overflow-hidden">
      <div className="chat-head flex items-center justify-between gap-3 px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="btn-primary grid h-10 w-10 place-items-center rounded-xl">
            <Scale size={18} />
          </span>
          <div className="leading-tight">
            <div className="font-display flex flex-wrap items-center gap-2 text-base font-bold">
              {tr("Nyaya AI Legal Assistant", "न्याय एआई कानूनी सहायक", "ਨਿਆਂ ਏਆਈ ਕਾਨੂੰਨੀ ਸਹਾਇਕ")}
              <span className="tone-badge" style={{ "--tone": "var(--c-green)" }}>
                {tr("Grounded RAG", "आधारित आरएजी", "ਆਧਾਰਿਤ ਆਰਏਜੀ")}
              </span>
            </div>
            <div className="text-xs text-muted">
              {tr(
                "Grounded in indexed statutes · Voice readout · Free public help",
                "शामिल कानूनों पर आधारित · आवाज़ में सुनें · निःशुल्क जन-सहायता",
                "ਸ਼ਾਮਲ ਕਾਨੂੰਨਾਂ 'ਤੇ ਆਧਾਰਿਤ · ਆਵਾਜ਼ ਵਿੱਚ ਸੁਣੋ · ਮੁਫ਼ਤ ਜਨਤਕ ਸਹਾਇਤਾ"
              )}
            </div>
          </div>
        </div>
        {msgs.length > 0 && (
          <button type="button" onClick={() => setMsgs([])} className="btn btn-ghost btn-sm">
            <RotateCcw size={13} />
            {tr("New chat", "नई चैट", "ਨਵੀਂ ਚੈਟ")}
          </button>
        )}
      </div>

      {ready && !user && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-xs font-medium"
          style={{ background: "var(--accent-soft)" }}
        >
          <span className="flex items-center gap-1.5">
            <Info size={13} className="shrink-0 text-accent" />
            {tr(
              "Free public access active — ask any legal question immediately. Sign in only if you want to save history.",
              "निःशुल्क जन-सहायता चालू है — तुरंत प्रश्न पूछें। चैट इतिहास सहेजने के लिए ही साइन इन करें।",
              "ਮੁਫ਼ਤ ਜਨਤਕ ਸਹਾਇਤਾ ਚਾਲੂ ਹੈ — ਤੁਰੰਤ ਸਵਾਲ ਪੁੱਛੋ। ਇਤਿਹਾਸ ਸੁਰੱਖਿਅਤ ਕਰਨ ਲਈ ਹੀ ਸਾਈਨ ਇਨ ਕਰੋ।"
            )}
          </span>
          <Link to="/auth" state={{ from: "/assistant" }} className="text-xs font-bold text-accent hover:underline">
            {tr("Sign in →", "साइन इन →", "ਸਾਈਨ ਇਨ →")}
          </Link>
        </div>
      )}

      <div
        ref={scroller}
        className="relative flex-1 overflow-y-auto px-4 py-5 flex flex-col"
        style={{ overflowAnchor: "none" }}
      >
        <div className={"space-y-4" + (msgs.length === 0 ? " my-auto" : "")}>
            {msgs.length === 0 && (
              <div className="mx-auto max-w-lg">
                <h2 className="font-display text-center text-2xl font-bold">
                  {tr("Welcome to NyayaSahayak", "न्यायसहायक में आपका स्वागत है", "ਨਿਆਂਸਹਾਇਕ ਵਿੱਚ ਜੀ ਆਇਆਂ ਨੂੰ")}
                </h2>
                <p className="mx-auto mt-1 max-w-md text-center text-sm text-muted">
                  {tr(
                    "Ask any question in plain language. Answers come from the indexed Acts and cite the section.",
                    "सरल भाषा में कोई भी प्रश्न पूछिए। उत्तर शामिल अधिनियमों से आते हैं और धारा बताते हैं।",
                    "ਸੌਖੀ ਭਾਸ਼ਾ ਵਿੱਚ ਕੋਈ ਵੀ ਸਵਾਲ ਪੁੱਛੋ। ਜਵਾਬ ਸ਼ਾਮਲ ਐਕਟਾਂ ਤੋਂ ਆਉਂਦੇ ਹਨ ਅਤੇ ਧਾਰਾ ਦੱਸਦੇ ਹਨ।"
                  )}
                </p>
                <div className="mb-2 mt-5 flex items-center justify-between text-xs font-semibold">
                  <span className="text-muted">
                    {tr("Frequently asked questions", "अक्सर पूछे जाने वाले प्रश्न", "ਅਕਸਰ ਪੁੱਛੇ ਜਾਂਦੇ ਸਵਾਲ")}
                  </span>
                  <span className="text-accent">
                    {tr("Click to ask instantly", "तुरंत पूछने के लिए दबाएँ", "ਤੁਰੰਤ ਪੁੱਛਣ ਲਈ ਦਬਾਓ")}
                  </span>
                </div>
                <div className="space-y-2">
                  {FAQ.map((f, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => send(tr(...f.q))}
                      className={
                        "rise zoom-hover-sm group card flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-medium " +
                        (i === 0 ? "faq-top" : "")
                      }
                      style={{ animationDelay: i * 70 + "ms" }}
                    >
                      <span>{tr(...f.q)}</span>
                      <Sparkles size={15} className="icon-pop shrink-0 text-accent" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {msgs.map((m, i) => {
              const isLastUser =
                m.role === "user" &&
                (i === msgs.length - 1 || (i === msgs.length - 2 && msgs[msgs.length - 1]?.role === "assistant"));
              if (m.role === "user") {
                return (
                  <div
                    key={i}
                    ref={isLastUser ? lastUserRef : null}
                    className="msg-in flex justify-end"
                  >
                    <div className="bubble-user max-w-[85%] px-4 py-2.5 text-sm">{m.text}</div>
                  </div>
                );
              }
              return (
                <div
                  key={i}
                  ref={i === msgs.length - 1 ? lastAnswerRef : null}
                  className="msg-in flex justify-start"
                >
                  <div className="bubble-ai max-w-[92%] px-4 py-3">
                    <AnswerBlock
                      text={m.text}
                      sources={m.sources}
                      lang={m.lang}
                      question={m.questionRef || findAnchorQuestion(msgs.slice(0, i))}
                      grounding_audit={m.grounding_audit}
                      onFollowUp={
                        i === msgs.length - 1 &&
                        !busy &&
                        m.answered !== false &&
                        !isRefusalText(m.text) &&
                        m.sources?.length > 0
                          ? (fu) => send(fu.text, fu)
                          : null
                      }
                    />
                  </div>
                </div>
              );
            })}

            {busy && (
              <div className="flex items-center gap-2 text-sm text-muted" role="status">
                <Scale size={16} className="animate-bounce text-accent" />
                {tr("Searching the law…", "कानून में खोज रहे हैं…", "ਕਾਨੂੰਨ ਵਿੱਚ ਖੋਜ ਰਹੇ ਹਾਂ…")}
              </div>
            )}
          </div>
      </div>

      <div className="border-t p-3">
        {voiceNote && (
          <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs text-ink">
            <span>{voiceNote}</span>
            <button type="button" onClick={() => setVoiceNote("")} className="font-bold text-muted hover:text-ink" aria-label="Dismiss">✕</button>
          </div>
        )}
        <form onSubmit={onSubmit} className="flex gap-2">
          <button
            type="button"
            onClick={voice}
            className="btn btn-ghost px-3"
            aria-label={tr("Speak your question", "बोलकर पूछें", "ਬੋਲ ਕੇ ਪੁੱਛੋ")}
          >
            <Mic size={17} />
          </button>
          <button
            type="button"
            onClick={() => setKbOpen((v) => !v)}
            className={"btn px-3 " + (kbOpen ? "btn-primary" : "btn-ghost")}
            aria-pressed={kbOpen}
            aria-label={tr("Toggle virtual keyboard", "वर्चुअल कीबोर्ड खोलें", "ਵਰਚੁਅਲ ਕੀਬੋਰਡ")}
            title={tr("Virtual keyboard (13 Indian languages)", "वर्चुअल कीबोर्ड (13 भारतीय भाषाएँ)", "ਵਰਚੁਅਲ ਕੀਬੋਰਡ")}
          >
            <Keyboard size={17} />
          </button>
          <input
            ref={inputRef}
            dir={LANG_MAP[lang]?.dir || "ltr"}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="input flex-1"
            placeholder={tr(
              "Ask in any of 13 Indian languages (English, Hindi, Bengali, Marathi, Telugu, Tamil, Gujarati, Kannada, Malayalam, Punjabi, Odia, Assamese, Urdu)…",
              "कोई भी कानूनी प्रश्न पूछिए (13 भारतीय भाषाओं में)…",
              "ਕੋਈ ਵੀ ਕਾਨੂੰਨੀ ਸਵਾਲ ਪੁੱਛੋ (13 ਭਾਰਤੀ ਭਾਸ਼ਾਵਾਂ ਵਿੱਚ)…",
              "कोणताही कायदेशीर प्रश्न विचारा (13 भारतीय भाषांमध्ये)…",
              "যেকোনো আইনি প্রশ্ন জিজ্ঞাসা করুন (১৩টি ভারতীয় ভাষায়)…"
            )}
          />
          <button type="submit" disabled={busy || !input.trim()} className="btn btn-primary">
            <Send size={16} />
            <span className="hidden sm:inline">{tr("Consult", "पूछें", "ਪੁੱਛੋ")}</span>
          </button>
        </form>
        <VirtualKeyboard
          open={kbOpen}
          onClose={() => setKbOpen(false)}
          lang={lang}
          onInsert={insertAtCursor}
          onBackspace={backspaceAtCursor}
          onClear={() => setInput("")}
          onSubmit={() => {
            if (input.trim() && !busy) {
              setKbOpen(false);
              send();
            }
          }}
        />
        <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-xs text-muted">
          <Info size={12} className="shrink-0" />
          {tr(
            "General legal information, not legal advice. For free legal aid call 15100.",
            "यह सामान्य कानूनी जानकारी है, कानूनी सलाह नहीं। निःशुल्क विधिक सहायता के लिए 15100 पर कॉल करें।",
            "ਇਹ ਆਮ ਕਾਨੂੰਨੀ ਜਾਣਕਾਰੀ ਹੈ, ਕਾਨੂੰਨੀ ਸਲਾਹ ਨਹੀਂ। ਮੁਫ਼ਤ ਕਾਨੂੰਨੀ ਸਹਾਇਤਾ ਲਈ 15100 'ਤੇ ਕਾਲ ਕਰੋ।"
          )}
        </p>
      </div>
    </div>
  );
}
