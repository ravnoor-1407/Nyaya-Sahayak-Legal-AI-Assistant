import { createContext, useContext, useEffect, useState } from "react";
import { LANG_MAP } from "./data/languages";
import { UI_I18N } from "./data/ui_i18n";
import { UI_EXTRA_I18N } from "./data/ui_extra_i18n";
import { UI_TOOLS_I18N } from "./data/ui_tools_i18n";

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

  // Resolves explicit native args first, then native UI_I18N dictionary for all 13 Indian languages.
  // Never silently substitutes Hindi for Marathi or other distinct languages.
  const tr = (en, hi, pa, mr, bn) => {
    if (lang === "en") return en;
    if (lang === "hi") return hi || en;
    if (lang === "pa") return pa || en;
    if (lang === "mr") return mr || UI_I18N.mr?.[en] || UI_EXTRA_I18N.mr?.[en] || UI_TOOLS_I18N.mr?.[en] || en;
    if (lang === "bn") return bn || UI_I18N.bn?.[en] || UI_EXTRA_I18N.bn?.[en] || UI_TOOLS_I18N.bn?.[en] || en;
    return UI_I18N[lang]?.[en] || UI_EXTRA_I18N[lang]?.[en] || UI_TOOLS_I18N[lang]?.[en] || en;
  };
  const t = (k) => k; // fallback for any old page that still calls t()

  return <Ctx.Provider value={{ lang, setLang, tr, t }}>{children}</Ctx.Provider>;
}

export const useLang = () => useContext(Ctx);