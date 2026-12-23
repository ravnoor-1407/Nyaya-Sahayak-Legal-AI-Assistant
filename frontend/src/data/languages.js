// Single source of truth for all 13 prominent languages of India supported by NyayaSahayak.
// Initial default is always English ("en"); users can switch at any time from the header.

export const LANGUAGES = [
  { code: "en", name: "English",   native: "English",   short: "EN", tts: "en-IN", dir: "ltr" },
  { code: "hi", name: "Hindi",     native: "हिन्दी",    short: "हिं", tts: "hi-IN", dir: "ltr" },
  { code: "bn", name: "Bengali",   native: "বাংলা",     short: "বা", tts: "bn-IN", dir: "ltr" },
  { code: "mr", name: "Marathi",   native: "मराठी",     short: "म",  tts: "mr-IN", dir: "ltr" },
  { code: "te", name: "Telugu",    native: "తెలుగు",    short: "తె", tts: "te-IN", dir: "ltr" },
  { code: "ta", name: "Tamil",     native: "தமிழ்",     short: "த",  tts: "ta-IN", dir: "ltr" },
  { code: "gu", name: "Gujarati",  native: "ગુજરાતી",   short: "ગુ", tts: "gu-IN", dir: "ltr" },
  { code: "kn", name: "Kannada",   native: "ಕನ್ನಡ",     short: "ಕ",  tts: "kn-IN", dir: "ltr" },
  { code: "ml", name: "Malayalam", native: "മലയാളം",   short: "മ",  tts: "ml-IN", dir: "ltr" },
  { code: "pa", name: "Punjabi",   native: "ਪੰਜਾਬੀ",    short: "ਪੰ", tts: "pa-IN", dir: "ltr" },
  { code: "or", name: "Odia",      native: "ଓଡ଼ିଆ",      short: "ଓ",  tts: "or-IN", dir: "ltr" },
  { code: "as", name: "Assamese",  native: "অসমীয়া",   short: "অ",  tts: "as-IN", dir: "ltr" },
  { code: "ur", name: "Urdu",      native: "اردو",      short: "ار", tts: "ur-IN", dir: "rtl" },
];

export const LANG_MAP = Object.fromEntries(LANGUAGES.map((l) => [l.code, l]));

export const VOICE_MAP = Object.fromEntries(LANGUAGES.map((l) => [l.code, l.tts]));

export const LANG_NAMES = Object.fromEntries(
  LANGUAGES.map((l) => [l.code, l.code === "en" ? "English" : `${l.native} (${l.name})`])
);

// Detect dominant Indic script from user input so AI responds in the script the citizen typed.
export function detectScript(text, fallback = null) {
  if (!text) return fallback;
  const counts = {
    hi: 0, // Devanagari (shared by Hindi & Marathi)
    bn: 0, // Bengali / Assamese script
    pa: 0, // Gurmukhi
    gu: 0, // Gujarati
    or: 0, // Odia
    ta: 0, // Tamil
    te: 0, // Telugu
    kn: 0, // Kannada
    ml: 0, // Malayalam
    ur: 0, // Arabic/Urdu
  };
  let hasAssameseChar = false;
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (code >= 0x0900 && code <= 0x097f) counts.hi++;
    else if (code >= 0x0980 && code <= 0x09ff) {
      counts.bn++;
      if (ch === "ৰ" || ch === "ৱ") hasAssameseChar = true;
    } else if (code >= 0x0a00 && code <= 0x0a7f) counts.pa++;
    else if (code >= 0x0a80 && code <= 0x0aff) counts.gu++;
    else if (code >= 0x0b00 && code <= 0x0b7f) counts.or++;
    else if (code >= 0x0b80 && code <= 0x0bff) counts.ta++;
    else if (code >= 0x0c00 && code <= 0x0c7f) counts.te++;
    else if (code >= 0x0c80 && code <= 0x0cff) counts.kn++;
    else if (code >= 0x0d00 && code <= 0x0d7f) counts.ml++;
    else if (code >= 0x0600 && code <= 0x06ff) counts.ur++;
  }
  let bestLang = null;
  let bestCount = 0;
  for (const [k, v] of Object.entries(counts)) {
    if (v > bestCount) {
      bestCount = v;
      bestLang = k;
    }
  }
  if (!bestLang) return fallback;
  if (bestLang === "bn" && (hasAssameseChar || fallback === "as")) return "as";
  if (bestLang === "hi" && fallback === "mr") return "mr";
  return bestLang;
}
