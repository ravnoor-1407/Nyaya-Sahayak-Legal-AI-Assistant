import { useEffect, useState } from "react";
import { Delete, Space, X, Keyboard } from "lucide-react";
import { LANGUAGES, LANG_MAP } from "../data/languages";

// Native script virtual keyboard layouts for all 13 prominent languages of India
const LAYOUTS = {
  en: {
    main: [
      "q", "w", "e", "r", "t", "y", "u", "i", "o", "p",
      "a", "s", "d", "f", "g", "h", "j", "k", "l",
      "z", "x", "c", "v", "b", "n", "m", "?", ".", ",",
    ],
    marks: [
      "Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P",
      "A", "S", "D", "F", "G", "H", "J", "K", "L",
      "Z", "X", "C", "V", "B", "N", "M", "(", ")", "-", "/",
    ],
  },
  hi: {
    main: [
      "क", "ख", "ग", "घ", "ङ", "च", "छ", "ज", "झ", "ञ",
      "ट", "ठ", "ड", "ढ", "ण", "त", "थ", "द", "ध", "न",
      "प", "फ", "ब", "भ", "म", "य", "र", "ल", "व", "श",
      "ष", "स", "ह", "क्ष", "त्र", "ज्ञ", "ड़", "ढ़", "।", "?",
    ],
    marks: [
      "अ", "आ", "इ", "ई", "उ", "ऊ", "ऋ", "ए", "ऐ", "ओ", "औ",
      "ा", "ि", "ी", "ु", "ू", "ृ", "े", "ै", "ो", "ौ",
      "ं", "ँ", "ः", "्", "़", "ऑ", "ॅ", "क़", "ख़", "ग़", "ज़", "फ़",
    ],
  },
  mr: {
    main: [
      "क", "ख", "ग", "घ", "ङ", "च", "छ", "ज", "झ", "ञ",
      "ट", "ठ", "ड", "ढ", "ण", "त", "थ", "द", "ध", "न",
      "प", "फ", "ब", "भ", "म", "य", "र", "ल", "व", "श",
      "ष", "स", "ह", "ळ", "क्ष", "ज्ञ", "ऱ", "।", "?",
    ],
    marks: [
      "अ", "आ", "इ", "ई", "उ", "ऊ", "ऋ", "ए", "ऐ", "ओ", "औ",
      "ॲ", "ऑ", "ा", "ि", "ी", "ु", "ू", "ृ", "े", "ै", "ो", "ौ",
      "ॅ", "ॉ", "ं", "ँ", "ः", "्", "़",
    ],
  },
  bn: {
    main: [
      "ক", "খ", "গ", "ঘ", "ঙ", "চ", "ছ", "জ", "ঝ", "ঞ",
      "ট", "ঠ", "ড", "ঢ", "ণ", "ত", "থ", "দ", "ধ", "ন",
      "প", "ফ", "ব", "ভ", "ম", "য", "র", "ল", "শ", "ষ",
      "স", "হ", "ড়", "ঢ়", "য়", "ৎ", "।", "?",
    ],
    marks: [
      "অ", "আ", "ই", "ঈ", "উ", "ঊ", "ঋ", "এ", "ঐ", "ও", "ঔ",
      "া", "ি", "ী", "ু", "ূ", "ৃ", "ে", "ৈ", "ো", "ৌ",
      "ং", "ঃ", "ঁ", "্", "্য", "্র", "র্",
    ],
  },
  as: {
    main: [
      "ক", "খ", "গ", "ঘ", "ঙ", "চ", "ছ", "জ", "ঝ", "ঞ",
      "ট", "ঠ", "ড", "ঢ", "ণ", "ত", "থ", "দ", "ধ", "ন",
      "প", "ফ", "ব", "ভ", "ম", "য", "ৰ", "ল", "ৱ", "শ",
      "ষ", "স", "হ", "ক্ষ", "ড়", "ঢ়", "য়", "ৎ", "।", "?",
    ],
    marks: [
      "অ", "আ", "ই", "ঈ", "উ", "ঊ", "ঋ", "এ", "ঐ", "ও", "ঔ",
      "া", "ি", "ী", "ু", "ূ", "ৃ", "ে", "ৈ", "ো", "ৌ",
      "ং", "ঃ", "ঁ", "্", "্য", "্ৰ",
    ],
  },
  pa: {
    main: [
      "ਕ", "ਖ", "ਗ", "ਘ", "ਙ", "ਚ", "ਛ", "ਜ", "ਝ", "ਞ",
      "ਟ", "ਠ", "ਡ", "ਢ", "ਣ", "ਤ", "ਥ", "ਦ", "ਧ", "ਨ",
      "ਪ", "ਫ", "ਬ", "ਭ", "ਮ", "ਯ", "ਰ", "ਲ", "ਵ", "ੜ",
      "ਸ", "ਹ", "ਸ਼", "ਖ਼", "ਗ਼", "ਜ਼", "ਫ਼", "ਲ਼", "।", "?",
    ],
    marks: [
      "ੳ", "ਅ", "ੲ", "ਆ", "ਇ", "ਈ", "ਉ", "ਊ", "ਏ", "ਐ", "ਓ", "ਔ",
      "ਾ", "ਿ", "ੀ", "ੁ", "ੂ", "ੇ", "ੈ", "ੋ", "ੌ",
      "ੰ", "ਂ", "ੱ", "੍", "਼", "ਃ",
    ],
  },
  gu: {
    main: [
      "ક", "ખ", "ગ", "ઘ", "ઙ", "ચ", "છ", "જ", "ઝ", "ઞ",
      "ટ", "ઠ", "ડ", "ઢ", "ણ", "ત", "થ", "દ", "ધ", "ન",
      "પ", "ફ", "બ", "ભ", "મ", "ય", "ર", "લ", "વ", "શ",
      "ષ", "સ", "હ", "ળ", "ક્ષ", "જ્ઞ", "।", "?",
    ],
    marks: [
      "અ", "આ", "ઇ", "ઈ", "ઉ", "ઊ", "ઋ", "એ", "ઐ", "ઓ", "ઔ",
      "ા", "િ", "ી", "ુ", "ૂ", "ૃ", "ે", "ૈ", "ો", "ૌ",
      "ં", "ઃ", "ઁ", "્", "ૅ", "ૉ",
    ],
  },
  te: {
    main: [
      "క", "ఖ", "గ", "ఘ", "ఙ", "చ", "ఛ", "జ", "ఝ", "ఞ",
      "ట", "ఠ", "డ", "ఢ", "ణ", "త", "థ", "ద", "ధ", "న",
      "ప", "ఫ", "బ", "భ", "మ", "య", "ర", "ల", "వ", "శ",
      "ష", "స", "హ", "ళ", "క్ష", "ఱ", "?",
    ],
    marks: [
      "అ", "ఆ", "ఇ", "ఈ", "ఉ", "ఊ", "ఋ", "ఎ", "ఏ", "ఐ", "ఒ", "ఓ", "ఔ",
      "ా", "ి", "ీ", "ు", "ూ", "ృ", "ె", "ే", "ై", "ొ", "ో", "ౌ",
      "ం", "ః", "్",
    ],
  },
  ta: {
    main: [
      "க", "ங", "ச", "ஞ", "ட", "ண", "த", "ந", "ப", "ம",
      "ய", "ர", "ல", "வ", "ழ", "ள", "ற", "ன", "ஜ", "ஷ",
      "ஸ", "ஹ", "க்ஷ", "?", ".", ",",
    ],
    marks: [
      "அ", "ஆ", "இ", "ஈ", "உ", "ஊ", "எ", "ஏ", "ஐ", "ஒ", "ஓ", "ஔ",
      "ா", "ி", "ீ", "ு", "ூ", "ெ", "ே", "ை", "ொ", "ோ", "ௌ",
      "்", "ஃ",
    ],
  },
  kn: {
    main: [
      "ಕ", "ಖ", "ಗ", "ಘ", "ಙ", "ಚ", "ಛ", "ಜ", "ಝ", "ಞ",
      "ಟ", "ಠ", "ಡ", "ಢ", "ಣ", "ತ", "ಥ", "ದ", "ಧ", "ನ",
      "ಪ", "ಫ", "ಬ", "ಭ", "ಮ", "ಯ", "ರ", "ಲ", "ವ", "ಶ",
      "ಷ", "ಸ", "ಹ", "ಳ", "?",
    ],
    marks: [
      "ಅ", "ಆ", "ಇ", "ಈ", "ಉ", "ಊ", "ಋ", "ಎ", "ಏ", "ಐ", "ಒ", "ಓ", "ಔ",
      "ಾ", "ಿ", "ೀ", "ು", "ೂ", "ೃ", "ೆ", "ೇ", "ೈ", "ೊ", "ೋ", "ೌ",
      "ಂ", "ಃ", "್",
    ],
  },
  ml: {
    main: [
      "ക", "ഖ", "ഗ", "ഘ", "ങ", "ച", "ഛ", "ജ", "ഝ", "ഞ",
      "ട", "ഠ", "ഡ", "ഢ", "ണ", "ത", "ഥ", "ദ", "ധ", "ന",
      "പ", "ഫ", "ബ", "ഭ", "മ", "യ", "ര", "ല", "വ", "ശ",
      "ഷ", "സ", "ഹ", "ള", "ഴ", "റ", "?",
    ],
    marks: [
      "അ", "ആ", "ഇ", "ഈ", "ഉ", "ഊ", "ഋ", "എ", "ഏ", "ഐ", "ഒ", "ഓ", "ഔ",
      "ാ", "ി", "ീ", "ു", "ൂ", "ൃ", "െ", "േ", "ൈ", "ൊ", "ോ", "ൌ",
      "ം", "ഃ", "്", "ൺ", "ൻ", "ർ", "ൽ", "ൾ",
    ],
  },
  or: {
    main: [
      "କ", "ଖ", "ଗ", "ଘ", "ଙ", "ଚ", "ଛ", "ଜ", "ଝ", "ଞ",
      "ଟ", "ଠ", "ଡ", "ଢ", "ଣ", "ତ", "ଥ", "ଦ", "ଧ", "ନ",
      "ପ", "ଫ", "ବ", "ଭ", "ମ", "ଯ", "ର", "ଲ", "ଳ", "ଵ",
      "ଶ", "ଷ", "ସ", "ହ", "ୟ", "ଡ଼", "ଢ଼", "।", "?",
    ],
    marks: [
      "ଅ", "ଆ", "ଇ", "ଈ", "ଉ", "ଊ", "ଋ", "ଏ", "ଐ", "ଓ", "ଔ",
      "ା", "ି", "ୀ", "ୁ", "ୂ", "ୃ", "େ", "ୈ", "ୋ", "ୌ",
      "ଂ", "ଃ", "ଁ", "୍",
    ],
  },
  ur: {
    main: [
      "ا", "ب", "پ", "ت", "ٹ", "ث", "ج", "چ", "ح", "خ",
      "د", "ڈ", "ذ", "ر", "ڑ", "ز", "ژ", "س", "ش", "ص",
      "ض", "ط", "ظ", "ع", "غ", "ف", "ق", "ک", "گ", "ل",
      "م", "ن", "ں", "و", "ہ", "ھ", "ء", "ی", "ے", "؟",
    ],
    marks: [
      "آ", "ئ", "ؤ", "إ", "أ", "َ", "ِ", "ُ", "ً", "ٍ", "ٌ", "ّ", "ْ", "۔", "،",
    ],
  },
};

const NUMBERS_LEGAL = [
  "1", "2", "3", "4", "5", "6", "7", "8", "9", "0",
  "?", ".", ",", "/", "-", "(", ")",
  "BNS ", "BNSS ", "BSA ", "FIR ", "RTI ", "IPC ", "138", "303", "479", "173", "21", "14",
];

export default function VirtualKeyboard({
  open,
  onClose,
  lang,
  onInsert,
  onBackspace,
  onClear,
  onSubmit,
}) {
  const [kbLang, setKbLang] = useState(lang || "en");
  const [tab, setTab] = useState("main"); // main | marks | num

  useEffect(() => {
    if (lang && LAYOUTS[lang]) setKbLang(lang);
  }, [lang]);

  if (!open) return null;

  const layout = LAYOUTS[kbLang] || LAYOUTS.en;
  const meta = LANG_MAP[kbLang] || LANG_MAP.en;
  const keys = tab === "main" ? layout.main : tab === "marks" ? layout.marks : NUMBERS_LEGAL;

  return (
    <div
      className="mt-2 rounded-2xl border-2 border-accent/40 bg-surface p-2.5 sm:p-3 shadow-lg space-y-2"
      role="region"
      aria-label={`${meta.name} virtual keyboard`}
    >
      {/* Top Bar: Language Picker + Tabs + Close */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-line/70">
        <div className="flex items-center gap-2">
          <Keyboard size={14} className="text-accent shrink-0" />
          <select
            value={kbLang}
            onChange={(e) => { setKbLang(e.target.value); setTab("main"); }}
            aria-label="Keyboard language"
            className="rounded-lg border border-line bg-surface-2 px-2 py-1 text-xs font-bold text-ink focus:outline-none focus:border-accent"
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code}>
                {l.native} ({l.name})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1">
          {[
            ["main", kbLang === "en" ? "abc" : "Letters"],
            ["marks", kbLang === "en" ? "ABC" : "Vowels / Marks"],
            ["num", "123 / Law"],
          ].map(([id, lbl]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-2 py-1 rounded-lg text-[11px] font-bold border transition-all ${
                tab === id
                  ? "border-accent bg-accent/15 text-ink"
                  : "border-line bg-surface-2/60 text-muted hover:text-ink"
              }`}
            >
              {lbl}
            </button>
          ))}
          <button
            type="button"
            onClick={onClose}
            className="ml-1 p-1 rounded-lg text-muted hover:text-ink hover:bg-surface-2"
            aria-label="Close virtual keyboard"
          >
            <X size={15} />
          </button>
        </div>
      </div>

      {/* Key Grid */}
      <div
        dir={meta.dir || "ltr"}
        className="flex flex-wrap gap-1 sm:gap-1.5 justify-center max-h-44 overflow-y-auto py-0.5"
      >
        {keys.map((k, idx) => (
          <button
            key={`${kbLang}-${tab}-${idx}`}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => onInsert(k)}
            className={`${
              tab === "num" && k.trim().length > 1 ? "px-2.5 text-[11px] font-mono" : "min-w-[2.15rem] sm:min-w-[2.45rem] text-sm sm:text-base"
            } h-9 sm:h-10 rounded-lg border border-line bg-surface-2 hover:border-accent hover:bg-accent/15 active:scale-95 text-ink font-semibold transition-all shadow-xs select-none`}
          >
            {k.trim() || k}
          </button>
        ))}
      </div>

      {/* Bottom Action Row */}
      <div className="flex items-center gap-1.5 pt-1 border-t border-line/70">
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={onClear}
          className="px-2.5 h-9 rounded-lg border border-line bg-surface-2 text-[11px] font-bold text-muted hover:text-red-500"
        >
          Clear
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onInsert(" ")}
          className="flex-1 h-9 rounded-lg border border-line bg-surface-2 hover:border-accent text-xs font-semibold text-ink flex items-center justify-center gap-1.5"
        >
          <Space size={14} /> Space
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={onBackspace}
          className="px-3 h-9 rounded-lg border border-line bg-surface-2 hover:border-accent text-ink flex items-center gap-1 text-xs font-bold"
          aria-label="Backspace"
        >
          <Delete size={14} />
        </button>
        {onSubmit && (
          <button
            type="button"
            onClick={onSubmit}
            className="btn btn-primary btn-sm h-9 px-3.5 text-xs font-bold"
          >
            Enter
          </button>
        )}
      </div>
    </div>
  );
}
