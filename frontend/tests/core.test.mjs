// core.test.mjs
// This file deals with "Zero-dependency frontend smoke tests verifying 13-language metadata, script detection, i18n coverage, and IPC↔BNS concordance data"

import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { LANGUAGES, LANG_MAP, VOICE_MAP, detectScript } from "../src/data/languages.js";
import { UI_I18N } from "../src/data/ui_i18n.js";
import { UI_EXTRA_I18N } from "../src/data/ui_extra_i18n.js";
import { UI_TOOLS_I18N } from "../src/data/ui_tools_i18n.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXTRA_LANGS = ["bn", "mr", "te", "ta", "gu", "kn", "ml", "or", "as", "ur"];

test("LANGUAGES includes all 13 prominent Indian languages with English first and Urdu RTL", () => {
  assert.equal(LANGUAGES.length, 13);
  assert.equal(LANGUAGES[0].code, "en");
  assert.equal(LANG_MAP.ur.dir, "rtl");
  for (const lang of LANGUAGES) {
    assert.ok(lang.code && lang.name && lang.native && lang.tts && lang.dir);
    assert.equal(VOICE_MAP[lang.code], lang.tts);
  }
});

test("detectScript recognizes all 13 Indian scripts including Marathi & Assamese hints", () => {
  assert.equal(detectScript("What is theft?", "en"), "en");
  assert.equal(detectScript("चोरी की सज़ा क्या है?", "en"), "hi");
  assert.equal(detectScript("चोरीची शिक्षा काय आहे?", "mr"), "mr");
  assert.equal(detectScript("চুরির শাস্তি কী?", "en"), "bn");
  assert.equal(detectScript("চুৰিৰ শাস্তি কি?", "en"), "as");
  assert.equal(detectScript("ਚੋਰੀ ਦੀ ਸਜ਼ਾ ਕੀ ਹੈ?", "en"), "pa");
  assert.equal(detectScript("ચોરીની સજા શું છે?", "en"), "gu");
  assert.equal(detectScript("ଚୋରିର ଦଣ୍ଡ କଣ?", "en"), "or");
  assert.equal(detectScript("திருட்டுக்கான தண்டனை என்ன?", "en"), "ta");
  assert.equal(detectScript("దొంగతనానికి శిక్ష ఏమిటి?", "en"), "te");
  assert.equal(detectScript("ಕಳ್ಳತನಕ್ಕೆ ಶಿಕ್ಷೆ ಏನು?", "en"), "kn");
  assert.equal(detectScript("മോഷണത്തിനുള്ള ശിക്ഷ എന്താണ്?", "en"), "ml");
  assert.equal(detectScript("چوری کی سزا کیا ہے؟", "en"), "ur");
});

test("UI_I18N, UI_EXTRA_I18N, and UI_TOOLS_I18N cover all 10 extra Indian languages", () => {
  for (const code of EXTRA_LANGS) {
    assert.ok(UI_I18N[code], `Missing UI_I18N for ${code}`);
    assert.ok(Object.keys(UI_I18N[code]).length >= 30, `Too few UI_I18N keys for ${code}`);
    assert.ok(UI_EXTRA_I18N[code], `Missing UI_EXTRA_I18N for ${code}`);
    assert.ok(UI_TOOLS_I18N[code], `Missing UI_TOOLS_I18N for ${code}`);
    assert.ok(
      UI_TOOLS_I18N[code]["Generate Legal Draft"],
      `Missing Drafting Studio button translation for ${code}`
    );
    assert.ok(
      UI_EXTRA_I18N[code]["What are my rights if police arrest me?"],
      `Missing arrest FAQ translation for ${code}`
    );
  }
});

test("ipc_bns_map.json exists and contains valid IPC↔BNS concordance rows", () => {
  const mapPath = path.join(__dirname, "../src/data/ipc_bns_map.json");
  const rows = JSON.parse(fs.readFileSync(mapPath, "utf-8"));
  assert.ok(Array.isArray(rows) && rows.length >= 500, `Expected >=500 rows, got ${rows.length}`);
  const sample = rows.find((r) => Array.isArray(r) && String(r[0]) === "420" && String(r[1]).startsWith("318"));
  assert.ok(sample, "Expected IPC 420 -> BNS 318 mapping row");
});
