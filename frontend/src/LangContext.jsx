import { createContext, useContext, useEffect, useState } from "react";
import { LANG_MAP } from "./data/languages";

const Ctx = createContext(null);
const KEY = "ns-lang";

export function LangProvider({ children }) {
  // Always default to English ("en") on first visit; persist user's explicit selection thereafter.
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem(KEY);
      return saved && LANG_MAP[saved] ? saved : "en";
    } catch (e) {
      return "en";
    }
  });

  const setLang = (next) => {
    if (LANG_MAP[next]) setLangState(next);
  };

  useEffect(() => {
    const meta = LANG_MAP[lang] || LANG_MAP.en;
    document.documentElement.lang = meta.code;
    document.documentElement.dir = meta.dir || "ltr";
    try {
      localStorage.setItem(KEY, meta.code);
    } catch (e) {
      /* ignore */
    }
  }, [lang]);

  // Native copy where provided (en, hi, pa, mr, bn); graceful English fallback for all other languages.
  const tr = (en, hi, pa, mr, bn) => {
    if (lang === "hi") return hi || en;
    if (lang === "pa") return pa || en;
    if (lang === "mr") return mr || hi || en;
    if (lang === "bn") return bn || en;
    return en;
  };
  const t = (k) => k; // fallback for any old page that still calls t()

  return <Ctx.Provider value={{ lang, setLang, tr, t }}>{children}</Ctx.Provider>;
}

export const useLang = () => useContext(Ctx);