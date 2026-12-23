import { useState } from "react";
import { Shield, Printer, Download, PhoneCall } from "lucide-react";
import { useLang } from "../LangContext";

const HELPLINES = [
  ["112", "Police / Emergency"],
  ["15100", "Free Legal Aid (NALSA)"],
  ["1930", "Cyber / UPI Fraud"],
  ["181", "Women Helpline"],
  ["1098", "Childline"],
];

const PHRASES = [
  [
    "\"Please inform me of the exact grounds of arrest under Section 47 BNSS.\"",
    "\"कृपया धारा 47 BNSS के तहत गिरफ्तारी का स्पष्ट कारण बताइए।\"",
    "\"ਕਿਰਪਾ ਕਰਕੇ ਧਾਰਾ 47 BNSS ਤਹਿਤ ਗ੍ਰਿਫ਼ਤਾਰੀ ਦਾ ਕਾਰਨ ਦੱਸੋ।\"",
  ],
  [
    "\"Please prepare an Arrest Memo signed by a witness and let me inform my family (Sec 48 BNSS).\"",
    "\"कृपया गवाह के हस्ताक्षर वाला अरेस्ट मेमो बनाएँ और परिवार को सूचित करने दें।\"",
    "\"ਕਿਰਪਾ ਕਰਕੇ ਅਰੈਸਟ ਮੈਮੋ ਬਣਾਓ ਅਤੇ ਪਰਿਵਾਰ ਨੂੰ ਸੂਚਨਾ ਦੇਣ ਦਿਓ।\"",
  ],
  [
    "\"I wish to consult my lawyer / free DLSA lawyer (Article 22(1) & 15100).\"",
    "\"मैं अपने वकील या मुफ्त DLSA वकील (15100) से सलाह लेना चाहता/चाहती हूँ।\"",
    "\"ਮੈਂ ਆਪਣੇ ਵਕੀਲ ਜਾਂ ਮੁਫ਼ਤ DLSA ਵਕੀਲ (15100) ਨਾਲ ਗੱਲ ਕਰਨੀ ਚਾਹੁੰਦਾ ਹਾਂ।\"",
  ],
  [
    "\"Do not sign blank papers. Produce before a Magistrate within 24 hours (Art. 22(2) / Sec 58 BNSS).\"",
    "\"खाली कागज़ पर हस्ताक्षर न करें। 24 घंटे में मजिस्ट्रेट के सामने पेश करना अनिवार्य है।\"",
    "\"ਖਾਲੀ ਕਾਗਜ਼ 'ਤੇ ਦਸਤਖ਼ਤ ਨਾ ਕਰੋ। 24 ਘੰਟਿਆਂ ਵਿੱਚ ਮੈਜਿਸਟ੍ਰੇਟ ਅੱਗੇ ਪੇਸ਼ ਕਰਨਾ ਲਾਜ਼ਮੀ ਹੈ।\"",
  ],
];

export default function EmergencyCard() {
  const { tr } = useLang();
  const [name, setName] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");

  const printCard = () => {
    const win = window.open("", "_blank", "width=700,height=900");
    if (!win) return;
    const esc = (s) => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    win.document.write(`<!DOCTYPE html><html><head><title>Emergency Legal Rights Pocket Card</title><style>
      @page{size:A4;margin:15mm}
      body{font-family:Arial,sans-serif;color:#111;margin:0;padding:12px}
      .card{width:175mm;border:2px dashed #555;border-radius:10px;display:grid;grid-template-columns:1fr 1fr;overflow:hidden}
      .half{padding:12px 14px;font-size:8.5pt;line-height:1.4}
      .left{background:#0f172a;color:#fff;border-right:1px solid #999}
      h3{margin:0 0 6px;font-size:10pt;color:#f59e0b}
      .right h3{color:#b45309}
      .pill{display:inline-block;background:#f59e0b;color:#111;font-weight:bold;padding:1px 6px;border-radius:4px;margin:2px 3px 2px 0;font-size:8pt}
      ul{margin:4px 0 0 14px;padding:0}
      li{margin-bottom:4px}
      .cut{font-size:8pt;color:#666;margin-top:8px}
    </style></head><body>
      <div class="card">
        <div class="half left">
          <h3>⚖ NYAYASAHAYAK RIGHTS CARD</h3>
          <div><b>Name:</b> ${esc(name || "____________________")} ${bloodGroup ? `| <b>Blood:</b> ${esc(bloodGroup)}` : ""}</div>
          <div style="margin-top:4px"><b>Emergency Contact:</b><br/>${esc(contactName || "________________")} ${esc(contactPhone || "")}</div>
          <div style="margin-top:8px"><b>24×7 Official Helplines:</b><br/>
            ${HELPLINES.map(([n, l]) => `<span class="pill">${n}</span> ${l}<br/>`).join("")}
          </div>
          <div style="margin-top:6px;font-size:7pt;color:#cbd5e1">General citizen info, not legal advice.</div>
        </div>
        <div class="half right">
          <h3>MY CONSTITUTIONAL RIGHTS</h3>
          <ul>
            <li><b>Grounds of Arrest:</b> Must be told why (Art. 22(1), Sec 47 BNSS).</li>
            <li><b>Up to 7 Yrs Offence:</b> Notice first, no routine arrest (Arnesh Kumar / Sec 35 BNSS).</li>
            <li><b>Family Info & Memo:</b> Witness-signed memo & inform family (Sec 48 BNSS).</li>
            <li><b>24-Hour Rule:</b> Must see a Magistrate within 24 hrs (Sec 58 BNSS).</li>
            <li><b>Women Rule:</b> Search only by female officer (Sec 47(2) BNSS).</li>
            <li><b>Never sign blank papers</b> or confess under pressure.</li>
          </ul>
        </div>
      </div>
      <div class="cut">✂ Cut along dashed border and fold down the center to fit in your wallet.</div>
    </body></html>`);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); win.close(); }, 250);
  };

  const downloadPng = () => {
    const W = 1080;
    const H = 640;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    // Dark navy card background
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "#f59e0b";
    ctx.lineWidth = 8;
    ctx.strokeRect(18, 18, W - 36, H - 36);

    // Left column: Identity & Helplines
    ctx.fillStyle = "#f59e0b";
    ctx.font = "bold 32px Arial, sans-serif";
    ctx.fillText("NYAYASAHAYAK — RIGHTS CARD", 48, 80);
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "20px Arial, sans-serif";
    ctx.fillText(`Name: ${name || "Not set"}${bloodGroup ? `   |   Blood: ${bloodGroup}` : ""}`, 48, 128);
    ctx.fillText(`Emergency: ${contactName || "—"} ${contactPhone || ""}`, 48, 162);

    ctx.fillStyle = "#f59e0b";
    ctx.font = "bold 24px Arial, sans-serif";
    ctx.fillText("24x7 OFFICIAL HELPLINES", 48, 224);
    ctx.font = "bold 22px Arial, sans-serif";
    HELPLINES.forEach(([num, label], i) => {
      const y = 268 + i * 48;
      ctx.fillStyle = "#f59e0b";
      ctx.fillText(num, 48, y);
      ctx.fillStyle = "#f8fafc";
      ctx.fillText(label, 148, y);
    });

    // Divider
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(520, 110);
    ctx.lineTo(520, H - 90);
    ctx.stroke();

    // Right column: Key Arrest Rights
    ctx.fillStyle = "#f59e0b";
    ctx.font = "bold 24px Arial, sans-serif";
    ctx.fillText("KNOW YOUR ARREST RIGHTS", 554, 140);
    ctx.fillStyle = "#e2e8f0";
    ctx.font = "20px Arial, sans-serif";
    const lines = [
      "• Right to know grounds of arrest",
      "  (Art. 22(1), Sec 47 BNSS)",
      "• Up to 7 yrs: Notice first (Sec 35)",
      "• Witness-signed memo & call",
      "  family immediately (Sec 48 BNSS)",
      "• Magistrate within 24 hrs (Sec 58)",
      "• Woman searched ONLY by female",
      "  police officer (Sec 47(2) BNSS)",
      "• Free govt lawyer: Dial 15100",
      "• NEVER sign blank papers!",
    ];
    lines.forEach((l, i) => ctx.fillText(l, 554, 188 + i * 36));

    ctx.fillStyle = "#94a3b8";
    ctx.font = "16px Arial, sans-serif";
    ctx.fillText("Save this image to your phone gallery for instant offline access. General legal info, not advice.", 48, H - 44);

    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = "NyayaSahayak_Emergency_Rights_Card.png";
    a.click();
  };

  return (
    <div className="space-y-6">
      <div className="card card-accent card-raised p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-line pb-4">
          <div className="flex items-center gap-2.5">
            <span className="tone-icon-sm" style={{ background: "rgba(239,68,68,0.14)", color: "#ef4444" }}>
              <Shield size={18} />
            </span>
            <div>
              <h2 className="text-xl font-bold font-display text-ink">
                {tr("1-Tap Emergency Rights Pocket Card", "आपातकालीन अधिकार पॉकेट कार्ड", "ਐਮਰਜੈਂਸੀ ਅਧਿਕਾਰ ਪਾਕੇਟ ਕਾਰਡ")}
              </h2>
              <p className="text-xs text-muted mt-0.5">
                {tr(
                  "Save as a phone wallpaper/image or print & fold into your wallet — works 100% offline with zero signal.",
                  "फ़ोन में फोटो के रूप में सहेजें या प्रिंट करके पर्स में रखें — बिना इंटरनेट के भी तुरंत उपलब्ध।",
                  "ਫ਼ੋਨ ਵਿੱਚ ਫੋਟੋ ਵਜੋਂ ਸੰਭਾਲੋ ਜਾਂ ਪ੍ਰਿੰਟ ਕਰਕੇ ਪਰਸ ਵਿੱਚ ਰੱਖੋ।"
                )}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={downloadPng} className="btn btn-sm btn-primary text-xs font-bold flex items-center gap-1.5">
              <Download size={13} /> {tr("Download PNG Image", "PNG कार्ड डाउनलोड", "PNG ਡਾਊਨਲੋਡ")}
            </button>
            <button type="button" onClick={printCard} className="btn btn-sm btn-ghost border border-line text-xs font-bold flex items-center gap-1.5">
              <Printer size={13} /> {tr("Print Foldable Card", "प्रिंट कार्ड", "ਪ੍ਰਿੰਟ ਕਾਰਡ")}
            </button>
          </div>
        </div>

        {/* Optional Personalization */}
        <div className="grid gap-3 sm:grid-cols-4">
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder={tr("Your Name (optional)", "आपका नाम (वैकल्पिक)", "ਤੁਹਾਡਾ ਨਾਮ")} className="input input-sm text-xs" />
          <input type="text" value={bloodGroup} onChange={(e) => setBloodGroup(e.target.value)} placeholder={tr("Blood Group (e.g. O+)", "ब्लड ग्रुप", "ਬਲੱਡ ਗਰੁੱਪ")} className="input input-sm text-xs" />
          <input type="text" value={contactName} onChange={(e) => setContactName(e.target.value)} placeholder={tr("Emergency Contact Name", "आपातकालीन संपर्क नाम", "ਐਮਰਜੈਂਸੀ ਸੰਪਰਕ ਨਾਮ")} className="input input-sm text-xs" />
          <input type="tel" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} placeholder={tr("Contact Phone (+91…)", "संपर्क फ़ोन नंबर", "ਫ਼ੋਨ ਨੰਬਰ")} className="input input-sm text-xs" />
        </div>

        {/* Live Card Preview */}
        <div className="rounded-2xl border-2 border-amber-500/70 bg-slate-950 text-white p-5 sm:p-6 grid gap-5 md:grid-cols-2 shadow-lg">
          <div className="space-y-3">
            <div className="text-amber-400 font-black tracking-wide text-sm">⚖️ NYAYASAHAYAK — RIGHTS CARD</div>
            <div className="text-xs text-slate-300 space-y-0.5">
              <div><strong className="text-white">{tr("Holder:", "नाम:", "ਨਾਮ:")}</strong> {name || "—"} {bloodGroup ? `• ${bloodGroup}` : ""}</div>
              <div><strong className="text-white">{tr("Emergency Contact:", "संपर्क:", "ਸੰਪਰਕ:")}</strong> {contactName || "—"} {contactPhone || ""}</div>
            </div>
            <div className="space-y-1.5 pt-2">
              {HELPLINES.map(([num, lbl]) => (
                <a key={num} href={`tel:${num}`} className="flex items-center justify-between rounded-lg bg-white/10 hover:bg-white/15 px-3 py-1.5 text-xs transition-colors">
                  <span className="flex items-center gap-2 font-semibold"><PhoneCall size={12} className="text-amber-400" /> {lbl}</span>
                  <span className="font-mono font-black text-amber-400">{num}</span>
                </a>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 md:border-l md:border-white/15 md:pl-5">
            <div className="text-amber-400 font-black text-xs uppercase tracking-wider">
              {tr("Exact Polite Phrases to Say", "पुलिस से कहने हेतु सटीक वाक्य", "ਕਹਿਣ ਲਈ ਸਹੀ ਸ਼ਬਦ")}
            </div>
            <ul className="space-y-2 text-xs text-slate-200 leading-relaxed">
              {PHRASES.map((p, i) => (
                <li key={i} className="rounded-lg bg-white/5 border border-white/10 p-2">{tr(...p)}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
