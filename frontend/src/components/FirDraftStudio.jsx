import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FileText, Copy, Printer, Check, Sparkles, AlertCircle, RefreshCw, Download, Bookmark } from "lucide-react";
import { useLang } from "../LangContext";
import { draftDocument } from "../api";
import { saveDraftLocal } from "../lib/storage";

const PRESETS = {
  theft: {
    doc_type: "fir",
    label: "Sample: Mobile Theft (BNS 303)",
    data: {
      complainant_name: "Rahul Verma",
      contact: "+91 9876543210",
      address: "H.No. 42, Sector 15, Chandigarh",
      police_station: "Sector 17 Central Police Station, Chandigarh",
      accused_name: "Unknown suspect (approx 25 yrs, black jacket)",
      date: "14/11/2026 at 07:30 PM",
      location: "Near Sector 17 Plaza Market, Chandigarh",
      description: "While walking near the market entrance, two unidentified persons on a black motorcycle snatched my Samsung Galaxy S24 Ultra (IMEI: 354892019485721, Value approx Rs. 85,000) from my hand and fled towards Jan Marg. Kindly register an FIR and recover the stolen device.",
      amount: "Rs. 85,000",
    },
  },
  cheque: {
    doc_type: "cheque_notice",
    label: "Sample: Cheque Bounce (Sec 138 NI Act)",
    data: {
      complainant_name: "Suresh Sharma",
      contact: "+91 9812345678",
      address: "B-12, Model Town, Jalandhar, Punjab",
      opposite_party: "M/s Apex Enterprises (Prop. Amit Kumar)",
      date: "01/11/2026",
      location: "State Bank of India, Main Branch, Jalandhar",
      cheque_number: "482019",
      bank_name: "HDFC Bank, Civil Lines, Jalandhar",
      amount: "2,50,000",
      description: "Cheque issued towards outstanding payment for supply of construction material. Returned dishonoured on presentation with return memo dated 05/11/2026 citing 'Funds Insufficient'.",
    },
  },
  consumer: {
    doc_type: "consumer_notice",
    label: "Sample: Defective Laptop (Consumer Act 2019)",
    data: {
      complainant_name: "Priya Nair",
      contact: "+91 9988776655",
      address: "Flat 402, Green Glen Heights, Bengaluru",
      opposite_party: "ElectroTech Retail Pvt. Ltd. & Dell India",
      date: "10/10/2026",
      location: "Koramangala, Bengaluru",
      amount: "68,000",
      description: "Purchased laptop on 10/10/2026 (Invoice No. ET-8841). Motherboard failed within 10 days. Authorized service center refused replacement or repair citing unreasonable pretexts, constituting gross deficiency in service.",
    },
  },
  sp: {
    doc_type: "sp_complaint",
    label: "Sample: FIR Refusal (Sec 173(4) BNSS)",
    data: {
      complainant_name: "Vikram Singh",
      contact: "+91 9815012345",
      address: "H.No. 18, Civil Lines, Ludhiana",
      police_station: "PS Model Town, Ludhiana",
      date: "18/12/2026",
      location: "Ludhiana, Punjab",
      description: "Approached PS Model Town on 18/12/2026 regarding theft of my motorcycle (PB-10-AB-4321). The SHO refused to register an FIR or issue a receipt. Kindly direct registration under Section 173(4) BNSS.",
    },
  },
  rti: {
    doc_type: "rti_application",
    label: "Sample: RTI Application (Sec 6(1))",
    data: {
      complainant_name: "Meera Devi",
      contact: "+91 9876098760",
      address: "Sector 22, Chandigarh",
      opposite_party: "Public Information Officer, Municipal Corporation",
      date: "Jan 2026 to Dec 2026",
      location: "Chandigarh",
      description: "Please provide: (1) Certified copy of approved road repair tender for Sector 22, (2) Name of contractor and completion deadline, and (3) Total funds released to date.",
    },
  },
  bank: {
    doc_type: "bank_fraud",
    label: "Sample: UPI Fraud Dispute (RBI Norms)",
    data: {
      complainant_name: "Ankit Joshi",
      contact: "+91 9911223344",
      address: "Malviya Nagar, Jaipur",
      bank_name: "State Bank of India, Malviya Nagar Branch",
      date: "22/12/2026",
      location: "Jaipur, Rajasthan",
      amount: "28,500",
      description: "Unauthorized UPI debit of Rs. 28,500 (UTR: 635789123456) occurred without my consent. Reported immediately to helpline 1930 (Ack No. 221226001234). Kindly freeze beneficiary funds and initiate provisional reversal.",
    },
  },
  reply: {
    doc_type: "cheque_reply",
    label: "Sample: Reply to Sec 138 Notice",
    data: {
      complainant_name: "Rohan Mehta",
      contact: "+91 9822001122",
      address: "Kothrud, Pune",
      opposite_party: "Adv. K. Deshmukh (for M/s Sunrise Traders)",
      date: "15/12/2026",
      location: "Pune, Maharashtra",
      cheque_number: "331045",
      bank_name: "ICICI Bank, Kothrud Branch, Pune",
      amount: "1,20,000",
      description: "The said cheque was issued solely as an undated blank security cheque against an already settled invoice dated 02/08/2026 (bank receipt attached). No legally enforceable debt exists.",
    },
  },
};

export default function FirDraftStudio() {
  const { tr, lang } = useLang();
  const location = useLocation();
  const nav = useNavigate();
  const [docType, setDocType] = useState("fir");
  const [formData, setFormData] = useState({});
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [prefillBanner, setPrefillBanner] = useState("");

  useEffect(() => {
    const pf = location.state?.prefill;
    if (!pf) return;
    if (pf.docType) setDocType(pf.docType);
    if (pf.data) setFormData(pf.data);
    setDraft("");
    setPrefillBanner(pf.sourceLabel || "Scanned Notice");
    nav(location.pathname, { replace: true, state: null });
  }, [location.state]);

  const loadPreset = (key) => {
    const p = PRESETS[key];
    if (p) {
      setDocType(p.doc_type);
      setFormData(p.data);
      setDraft("");
    }
  };

  const handleClearForm = () => {
    setFormData({});
    setDraft("");
  };

  const handleField = (f, v) => {
    setFormData((prev) => ({ ...prev, [f]: v }));
  };

  const handleGenerate = async (e) => {
    if (e) e.preventDefault();
    setBusy(true);
    try {
      const res = await draftDocument(docType, formData, lang);
      setDraft(res.draft || "");
    } catch (_) {
      // Honest offline template fallback matched to the selected document type
      const todayStr = new Date().toLocaleDateString("en-IN");
      const name = formData.complainant_name || "[Your Name]";
      const contact = formData.contact || "[Phone]";
      const addr = formData.address || "[Address]";
      const opp = formData.opposite_party || formData.accused_name || "[Opposite Party]";
      const place = formData.location || "[Location]";
      const dt = formData.date || todayStr;
      const amt = formData.amount || "[Amount]";
      const facts = formData.description || "[Describe facts here]";
      if (docType === "cheque_notice") {
        setDraft(`LEGAL DEMAND NOTICE\n(UNDER SECTION 138 OF THE NEGOTIABLE INSTRUMENTS ACT, 1881)\nDate: ${todayStr}\n\nTO: ${opp}, ${place}\nFROM: ${name}, ${addr} (${contact})\n\nSUBJECT: Statutory Demand Notice — Dishonour of Cheque No. ${formData.cheque_number || "[Cheque No.]"} for Rs. ${amt}/- drawn on ${formData.bank_name || "[Bank Name]"}\n\n1. Cheque No. ${formData.cheque_number || "[Cheque No.]"} dated ${dt} for Rs. ${amt}/- was issued towards legally enforceable liability.\n2. Upon presentation, the cheque was returned unpaid (attach bank return memo date).\n3. Facts: ${facts}\n\nDEMAND: Pay Rs. ${amt}/- within 15 days of receipt of this notice, failing which criminal proceedings under Section 138 NI Act, 1881 may be initiated.\n\n(Generated offline — verify with an advocate before dispatch.)\n\n${name}`);
      } else if (docType === "cheque_reply") {
        setDraft(`FORMAL REPLY TO STATUTORY LEGAL NOTICE\n(UNDER SECTION 138 OF THE NEGOTIABLE INSTRUMENTS ACT, 1881)\nREGISTERED A.D. / SPEED POST — WITHOUT PREJUDICE\nDate: ${todayStr}\n\nTO: ${opp} (Payee / Advocate), ${place}\nFROM: ${name}, ${addr} (${contact})\n\nSUBJECT: Reply to Demand Notice dated ${dt} — Cheque No. ${formData.cheque_number || "[Cheque No.]"} for Rs. ${amt}/- drawn on ${formData.bank_name || "[Bank Name]"}\n\n1. Preliminary Denial: All allegations of criminal liability under Section 138 NI Act, 1881 are denied as misconceived and unsustainable unless specifically admitted.\n2. Specific Defence & Facts: ${facts}\n3. There exists no legally enforceable debt or liability of Rs. ${amt}/- payable on the date of presentation.\n4. Kindly withdraw the demand notice immediately.\n\n(Generated offline — verify with an advocate before dispatch.)\n\n${name}`);
      } else if (docType === "consumer_notice") {
        setDraft(`LEGAL NOTICE — DEFICIENCY IN SERVICE\n(UNDER THE CONSUMER PROTECTION ACT, 2019)\nDate: ${todayStr}\n\nTO: ${opp}, ${place}\nFROM: ${name}, ${addr} (${contact})\n\n1. Goods/services purchased on ${dt} for Rs. ${amt}/-.\n2. Particulars of deficiency / unfair trade practice: ${facts}\n\nDEMAND: Refund/rectify Rs. ${amt}/- within 15 days of receipt, failing which a complaint may be filed before the District Consumer Disputes Redressal Commission (e-Jagriti / Section 35).\n\n(Generated offline — verify with an advocate before dispatch.)\n\n${name}`);
      } else if (docType === "tenant_notice") {
        setDraft(`LEGAL DEMAND NOTICE — REFUND OF SECURITY DEPOSIT\n(UNDER APPLICABLE CONTRACT & TENANCY LAWS)\nDate: ${todayStr}\n\nTO: ${opp} (Landlord / Owner), ${place}\nFROM: ${name} (Former Tenant), ${addr} (${contact})\n\n1. Premises at ${place} vacated peacefully on ${dt} after clearing agreed dues.\n2. Refundable security deposit withheld: Rs. ${amt}/-.\n3. Facts: ${facts}\n\nDEMAND: Refund Rs. ${amt}/- (or provide itemized proof of lawful deductions) within 15 days of receipt, failing which recovery proceedings may be initiated before the competent Rent Authority / Civil Court.\n\n(Generated offline — verify with an advocate before dispatch.)\n\n${name}`);
      } else if (docType === "rti_application") {
        setDraft(`APPLICATION FOR INFORMATION UNDER SECTION 6(1)\n(RIGHT TO INFORMATION ACT, 2005)\nDate: ${todayStr}\n\nTO: The Central / State Public Information Officer (PIO),\n${opp}, ${place}\nFROM: ${name}, ${addr} (${contact})\n\nSUBJECT: Request for Information under the RTI Act, 2005\n\n1. Particulars of information requested:\n${facts}\n2. Time period to which the information relates: ${dt}\n3. Fee Enclosed: Rs. 10/- via Postal Order / Online (exempt if BPL — attach BPL certificate).\n4. I am a citizen of India. Kindly supply certified copies / written response within 30 days under Section 7(1) (48 hours if concerning life or liberty).\n\n(Generated offline — verify department address before dispatch.)\n\nSignature: ___________________ (${name})`);
      } else if (docType === "sp_complaint") {
        setDraft(`REPRESENTATION TO SUPERINTENDENT OF POLICE / DCP\n(UNDER SECTION 173(4), BHARATIYA NAGARIK SURAKSHA SANHITA, 2023)\nDate: ${todayStr}\n\nTO: The Superintendent of Police / DCP, ${place}\nFROM: ${name}, ${addr} (${contact})\n\nSUBJECT: Non-registration of FIR by SHO, ${formData.police_station || "[Police Station]"} — Request under Sec 173(4) BNSS\n\n1. On ${dt}, I approached ${formData.police_station || "[Police Station]"} to report a cognizable offence committed at ${place}.\n2. Substance of Information & Refusal Facts: ${facts}\n3. Under Lalita Kumari v. Govt. of U.P. (2014) and Section 173(1) BNSS, registration of FIR is mandatory for cognizable offences.\n\nPRAYER: Direct registration of an FIR immediately under Section 173(4) BNSS and furnish a free copy under Section 173(2).\n\n(Generated offline — send via Registered Post / Speed Post and keep receipt.)\n\nSignature: ___________________ (${name})`);
      } else if (docType === "bank_fraud") {
        setDraft(`FORMAL DISPUTE LETTER — UNAUTHORIZED UPI / BANK TRANSACTION\n(PURSUANT TO RBI CUSTOMER LIABILITY CIRCULAR)\nDate: ${todayStr}\n\nTO: The Branch Manager / Nodal Grievance Officer,\n${formData.bank_name || opp}, ${place}\nFROM: ${name}, ${addr} (${contact})\n\nSUBJECT: Immediate Dispute & Reversal — Unauthorized Debit of Rs. ${amt}/- (Dated ${dt})\n\n1. An unauthorized / fraudulent electronic transaction of Rs. ${amt}/- occurred on ${dt}.\n2. UTR / Reference / Incident Details: ${facts}\n3. Reported to Cyber Crime Helpline 1930 / cybercrime.gov.in (Ack No.: [ATTACH ACK NO.]).\n4. Under RBI guidelines on Limiting Liability of Customers in Unauthorised Electronic Banking Transactions, prompt reporting within 3 working days protects the customer.\n\nDEMAND: Register complaint, initiate immediate chargeback/lien coordination, and provide provisional reversal within 10 working days.\n\n(Generated offline — submit immediately and obtain stamped acknowledgement.)\n\n${name}`);
      } else {
        setDraft(`FORMAL POLICE COMPLAINT / ZERO-FIR APPLICATION\n(UNDER SECTION 173, BHARATIYA NAGARIK SURAKSHA SANHITA, 2023)\nDate: ${todayStr}\n\nTO: Station House Officer (SHO), ${formData.police_station || "[Police Station]"}\nFROM: ${name}, ${addr} (${contact})\n\n1. Incident Date & Time: ${dt}\n2. Place of Occurrence: ${place}\n3. Suspect/Accused (if known): ${opp}\n4. Facts: ${facts}\n\nPRAYER: Register an FIR under Section 173(1) BNSS, 2023 and furnish a free copy under Section 173(2) BNSS.\n\nVerification: Declared true to the best of my knowledge and belief.\n\nSignature: ___________________ (${name})`);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = () => {
    if (!draft) return;
    navigator.clipboard.writeText(draft);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const DOC_TITLES = {
    fir: "FORMAL POLICE COMPLAINT (ZERO-FIR) UNDER SEC 173 BNSS",
    sp_complaint: "REPRESENTATION TO SP / DCP UNDER SEC 173(4) BNSS (FIR REFUSAL)",
    cheque_notice: "STATUTORY DEMAND NOTICE UNDER SEC 138 NEGOTIABLE INSTRUMENTS ACT",
    cheque_reply: "REPLY TO STATUTORY NOTICE UNDER SEC 138 NI ACT",
    consumer_notice: "LEGAL NOTICE FOR DEFICIENCY IN SERVICE (CONSUMER PROTECTION ACT)",
    tenant_notice: "LEGAL DEMAND NOTICE FOR SECURITY DEPOSIT REFUND",
    rti_application: "RTI APPLICATION UNDER SECTION 6(1), RTI ACT 2005",
    bank_fraud: "DISPUTE LETTER — UNAUTHORIZED UPI / BANK TRANSACTION (RBI NORMS)",
  };

  const handleSaveDraft = () => {
    if (!draft) return;
    saveDraftLocal({
      docType,
      title: DOC_TITLES[docType] || "Legal Draft",
      text: draft,
    });
    setSavedOk(true);
    setTimeout(() => setSavedOk(false), 2200);
  };

  const handlePrint = () => {
    if (!draft) return;
    const printWindow = window.open("", "_blank", "width=850,height=1000");
    if (!printWindow) {
      window.print();
      return;
    }
    const cleanDocTitle = DOC_TITLES[docType] || "FORMAL LEGAL DRAFT";

    const escapedDraft = draft
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    printWindow.document.write(`<!DOCTYPE html>
<html>
  <head>
    <title>${cleanDocTitle}</title>
    <style>
      @page {
        size: A4;
        margin: 25mm 20mm 25mm 20mm;
      }
      body {
        font-family: 'Times New Roman', Times, Georgia, serif;
        font-size: 12pt;
        color: #111111;
        background: #ffffff;
        margin: 0;
        padding: 20px 30px;
        line-height: 1.6;
      }
      .legal-header {
        text-align: center;
        border-bottom: 2px solid #222222;
        padding-bottom: 12px;
        margin-bottom: 24px;
      }
      .legal-title {
        font-size: 13.5pt;
        font-weight: bold;
        text-transform: uppercase;
        letter-spacing: 0.5px;
        margin: 0 0 6px 0;
      }
      .legal-sub {
        font-size: 9pt;
        color: #444444;
        text-transform: uppercase;
        letter-spacing: 1px;
      }
      .legal-content {
        font-family: 'Times New Roman', Times, Georgia, serif;
        font-size: 11.5pt;
        white-space: pre-wrap;
        word-wrap: break-word;
        line-height: 1.65;
        text-align: justify;
      }
      .legal-footer {
        margin-top: 50px;
        padding-top: 10px;
        border-top: 1px solid #cccccc;
        font-size: 8.5pt;
        color: #666666;
        display: flex;
        justify-content: space-between;
      }
    </style>
  </head>
  <body>
    <div class="legal-header">
      <div class="legal-title">${cleanDocTitle}</div>
      <div class="legal-sub">Formal Legal Draft &bull; Prepared via NyayaSahayak Legal AI &bull; Grounded in Indian Law</div>
    </div>
    <div class="legal-content">${escapedDraft}</div>
    <div class="legal-footer">
      <span>NyayaSahayak Citizen Legal Assistant</span>
      <span>Date: ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}</span>
    </div>
  </body>
</html>`);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
      printWindow.close();
    }, 300);
  };

  const handleDownloadDoc = () => {
    if (!draft) return;
    const escaped = draft.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const htmlDoc = `<!DOCTYPE html><html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word"><head><meta charset="utf-8"><title>Legal Draft</title><style>body{font-family:'Times New Roman',serif;font-size:12pt;line-height:1.6;margin:1in;color:#111}pre{font-family:'Times New Roman',serif;font-size:11.5pt;white-space:pre-wrap;word-wrap:break-word}</style></head><body><pre>${escaped}</pre></body></html>`;
    const blob = new Blob(["\ufeff", htmlDoc], { type: "application/msword;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Legal_Draft_${docType}_${new Date().toISOString().slice(0, 10)}.doc`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="card card-accent card-raised p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-line">
          <div>
            <div className="flex items-center gap-2">
              <span className="tone-icon-sm" style={{ background: "rgba(224,90,71,0.12)", color: "var(--c-rose)" }}>
                <FileText size={18} />
              </span>
              <h2 className="text-xl font-bold font-display text-ink">
                {tr("AI Legal Drafting Studio", "एआई कानूनी प्रारूपण स्टूडियो", "ਏਆਈ ਕਾਨੂੰਨੀ ਡਰਾਫਟਿੰਗ ਸਟੂਡੀਓ")}
              </h2>
            </div>
            <p className="text-xs text-muted mt-1">
              {tr(
                "Generate legally structured Police Complaints (Zero-FIR under Sec 173 BNSS) and 15-day statutory notices ready for print.",
                "धारा 173 बीएनएसएस के तहत पुलिस शिकायत और 15-दिवसीय कानूनी नोटिस तुरंत तैयार करें।",
                "ਧਾਰਾ 173 ਬੀਐਨਐਸਐਸ ਤਹਿਤ ਪੁਲਿਸ ਸ਼ਿਕਾਇਤ ਅਤੇ 15-ਦਿਨਾਂ ਦੇ ਕਾਨੂੰਨੀ ਨੋਟਿਸ ਤਿਆਰ ਕਰੋ।"
              )}
            </p>
          </div>

          {/* Quick Preset Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-muted flex items-center gap-1">
              <Sparkles size={12} className="text-accent" /> {tr("Quick Test:", "त्वरित परीक्षण:", "ਤੁਰੰਤ ਟੈਸਟ:")}
            </span>
            <button type="button" onClick={() => loadPreset("theft")} className="btn btn-sm btn-ghost text-xs">
              {tr("Theft FIR", "चोरी एफआईआर", "ਚੋਰੀ ਐਫ਼ਆਈਆਰ")}
            </button>
            <button type="button" onClick={() => loadPreset("sp")} className="btn btn-sm btn-ghost text-xs">
              {tr("SP Complaint", "एसपी शिकायत", "ਐਸਪੀ ਸ਼ਿਕਾਇਤ")}
            </button>
            <button type="button" onClick={() => loadPreset("cheque")} className="btn btn-sm btn-ghost text-xs">
              {tr("Cheque Bounce", "चेक बाउंस", "ਚੈੱਕ ਬਾਊਂਸ")}
            </button>
            <button type="button" onClick={() => loadPreset("reply")} className="btn btn-sm btn-ghost text-xs">
              {tr("138 Reply", "138 जवाब", "138 ਜਵਾਬ")}
            </button>
            <button type="button" onClick={() => loadPreset("consumer")} className="btn btn-sm btn-ghost text-xs">
              {tr("Consumer Notice", "उपभोक्ता नोटिस", "ਖਪਤਕਾਰ ਨੋਟਿਸ")}
            </button>
            <button type="button" onClick={() => loadPreset("rti")} className="btn btn-sm btn-ghost text-xs">
              {tr("RTI", "आरटीआई", "ਆਰਟੀਆਈ")}
            </button>
            <button type="button" onClick={() => loadPreset("bank")} className="btn btn-sm btn-ghost text-xs">
              {tr("UPI Fraud", "यूपीआई फ्रॉड", "UPI ਫਰਾਡ")}
            </button>
            {Object.keys(formData).length > 0 && (
              <button
                type="button"
                onClick={handleClearForm}
                className="btn btn-sm btn-ghost text-xs text-red-600 dark:text-red-400 font-bold border border-red-500/30"
              >
                ✕ {tr("Clear Form", "फ़ॉर्म साफ़ करें", "ਫਾਰਮ ਸਾਫ਼ ਕਰੋ")}
              </button>
            )}
          </div>
        </div>

        {/* Document Type Selector */}
        {prefillBanner && (
          <div className="mt-4 flex items-center justify-between gap-2 rounded-xl border border-amber-500/60 bg-amber-500/10 px-3.5 py-2.5 text-xs text-ink">
            <span className="font-semibold">
              ✨ {tr(
                `Pre-filled from "${prefillBanner}". Add your name, phone & review facts before generating.`,
                `"${prefillBanner}" से विवरण भरा गया है। नाम, फ़ोन जोड़ें और जाँचें।`,
                `"${prefillBanner}" ਤੋਂ ਵੇਰਵੇ ਭਰੇ ਗਏ ਹਨ। ਨਾਮ ਤੇ ਫ਼ੋਨ ਜੋੜੋ।`
              )}
            </span>
            <button type="button" onClick={() => setPrefillBanner("")} className="font-bold text-muted hover:text-ink">✕</button>
          </div>
        )}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-5">
          {[
            ["fir", tr("Zero-FIR / Police Complaint", "ज़ीरो एफआईआर / पुलिस शिकायत", "ਜ਼ੀਰੋ ਐਫ਼ਆਈਆਰ / ਪੁਲਿਸ ਸ਼ਿਕਾਇਤ"), "Sec 173(1) BNSS"],
            ["sp_complaint", tr("SP Complaint (FIR Refusal)", "एसपी शिकायत (FIR मना होने पर)", "ਐਸਪੀ ਸ਼ਿਕਾਇਤ (FIR ਇਨਕਾਰ)"), "Sec 173(4) BNSS"],
            ["cheque_notice", tr("Cheque Dishonour Notice", "चेक अनादर नोटिस", "ਚੈੱਕ ਬਾਊਂਸ ਨੋਟਿਸ"), "Sec 138 NI Act"],
            ["cheque_reply", tr("Sec 138 Reply Notice", "धारा 138 नोटिस का जवाब", "ਧਾਰਾ 138 ਨੋਟਿਸ ਦਾ ਜਵਾਬ"), "Defence Reply"],
            ["consumer_notice", tr("Consumer Deficiency Notice", "उपभोक्ता शिकायत नोटिस", "ਖਪਤਕਾਰ ਨੋਟਿਸ"), "Consumer Act 2019"],
            ["tenant_notice", tr("Security Deposit Refund", "जमानत राशि वापसी नोटिस", "ਸੁਰੱਖਿਆ ਡਿਪਾਜ਼ਿਟ ਵਾਪਸੀ"), "Tenancy Rights"],
            ["rti_application", tr("RTI Application", "आरटीआई आवेदन", "ਆਰਟੀਆਈ ਅਰਜ਼ੀ"), "Sec 6(1) RTI Act"],
            ["bank_fraud", tr("UPI / Bank Fraud Dispute", "यूपीआई / बैंक फ्रॉड विवाद", "UPI / ਬੈਂਕ ਫਰਾਡ ਵਿਵਾਦ"), "RBI Norms"],
          ].map(([id, title, tag]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setDocType(id);
                setDraft("");
              }}
              className={`text-left p-3 rounded-xl border transition-all ${
                docType === id
                  ? "border-accent bg-accent/10 shadow-sm"
                  : "border-line bg-surface/40 hover:bg-surface/80"
              }`}
            >
              <div className="text-xs font-bold text-ink">{title}</div>
              <div className="text-[10px] text-accent font-semibold mt-0.5">{tag}</div>
            </button>
          ))}
        </div>

        {/* Input Form */}
        <form onSubmit={handleGenerate} className="mt-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-muted block mb-1">
                {tr("Your Full Name (Complainant / Sender)", "आपका पूरा नाम (शिकायतकर्ता)", "ਤੁਹਾਡਾ ਪੂਰਾ ਨਾਮ (ਸ਼ਿਕਾਇਤਕਰਤਾ)")} *
              </label>
              <input
                type="text"
                required
                className="input w-full text-sm"
                value={formData.complainant_name || ""}
                onChange={(e) => handleField("complainant_name", e.target.value)}
                placeholder={tr(
                  "e.g. Priya Sharma (Enter full legal name as per Aadhaar/PAN)",
                  "उदा. प्रिया शर्मा (आईडी अनुसार पूरा नाम लिखें)",
                  "ਉਦਾ. ਪ੍ਰਿਆ ਸ਼ਰਮਾ (ਆਈਡੀ ਅਨੁਸਾਰ ਪੂਰਾ ਨਾਮ)"
                )}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted block mb-1">
                {tr("Phone / Mobile Contact", "फोन / मोबाइल नंबर", "ਫੋਨ / ਮੋਬਾਈਲ ਸੰਪਰਕ")} *
              </label>
              <input
                type="text"
                required
                className="input w-full text-sm"
                value={formData.contact || ""}
                onChange={(e) => handleField("contact", e.target.value)}
                placeholder={tr(
                  "e.g. +91 98765 43210 (10-digit mobile number for communication)",
                  "उदा. +91 98765 43210 (10 अंकों का मोबाइल नंबर)",
                  "ਉਦਾ. +91 98765 43210 (10 ਅੰਕਾਂ ਦਾ ਮੋਬਾਈਲ ਨੰਬਰ)"
                )}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold text-muted block mb-1">
                {docType === "fir" || docType === "sp_complaint"
                  ? tr("Concerned Police Station / District", "संबंधित थाना / ज़िला", "ਸੰਬੰਧਿਤ ਪੁਲਿਸ ਥਾਣਾ / ਜ਼ਿਲ੍ਹਾ")
                  : docType === "rti_application"
                  ? tr("Public Authority / Dept (PIO)", "सरकारी विभाग / पीआईओ", "ਸਰਕਾਰੀ ਵਿਭਾਗ / PIO")
                  : docType === "bank_fraud"
                  ? tr("Bank Name & Branch / Nodal Officer", "बैंक का नाम व शाखा", "ਬੈਂਕ ਦਾ ਨਾਮ ਅਤੇ ਸ਼ਾਖਾ")
                  : tr("Opposite Party Name (Company / Person)", "विपक्षी पक्षकार का नाम", "ਦੂਜੀ ਧਿਰ ਦਾ ਨਾਮ")}
              </label>
              <input
                type="text"
                className="input w-full text-sm"
                value={
                  docType === "fir" || docType === "sp_complaint"
                    ? formData.police_station || ""
                    : docType === "bank_fraud"
                    ? formData.bank_name || ""
                    : formData.opposite_party || ""
                }
                onChange={(e) =>
                  handleField(
                    docType === "fir" || docType === "sp_complaint"
                      ? "police_station"
                      : docType === "bank_fraud"
                      ? "bank_name"
                      : "opposite_party",
                    e.target.value
                  )
                }
                placeholder={
                  docType === "fir" || docType === "sp_complaint"
                    ? tr(
                        "e.g. Sector 17 Central Police Station, Chandigarh",
                        "उदा. थाना सेक्टर 17, चंडीगढ़",
                        "ਉਦਾ. ਥਾਣਾ ਸੈਕਟਰ 17, ਚੰਡੀਗੜ੍ਹ"
                      )
                    : docType === "rti_application"
                    ? tr(
                        "e.g. Municipal Corporation / District Collector Office",
                        "उदा. नगर निगम / ज़िला कलेक्टर कार्यालय",
                        "ਉਦਾ. ਨਗਰ ਨਿਗਮ / ਜ਼ਿਲ੍ਹਾ ਕਲੈਕਟਰ ਦਫ਼ਤਰ"
                      )
                    : docType === "bank_fraud"
                    ? tr(
                        "e.g. State Bank of India, Main Branch, Ludhiana",
                        "उदा. भारतीय स्टेट बैंक, मुख्य शाखा, लुधियाना",
                        "ਉਦਾ. ਸਟੇਟ ਬੈਂਕ ਆਫ਼ ਇੰਡੀਆ, ਮੁੱਖ ਸ਼ਾਖਾ, ਲੁਧਿਆਣਾ"
                      )
                    : tr(
                        "e.g. M/s ABC Retail Pvt. Ltd. / Landlord Name",
                        "उदा. मेसर्स एबीसी रिटेल / मकान मालिक का नाम",
                        "ਉਦਾ. ਮੈਸਰਜ਼ ਏਬੀਸੀ ਰਿਟੇਲ / ਮਕਾਨ ਮਾਲਕ ਦਾ ਨਾਮ"
                      )
                }
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-muted block mb-1">
                {tr("Date & Time of Incident / Transaction", "घटना / लेन-देन की तिथि व समय", "ਘਟਨਾ / ਲੈਣ-ਦੇਣ ਦੀ ਮਿਤੀ ਅਤੇ ਸਮਾਂ")}
              </label>
              <input
                type="text"
                className="input w-full text-sm"
                value={formData.date || ""}
                onChange={(e) => handleField("date", e.target.value)}
                placeholder={tr(
                  "e.g. 15/11/2026 at 07:30 PM (When incident/transaction occurred)",
                  "उदा. 15/11/2026 शाम 07:30 बजे (घटना का समय व तारीख)",
                  "ਉਦਾ. 15/11/2026 ਸ਼ਾਮ 07:30 ਵਜੇ (ਘਟਨਾ ਦੀ ਮਿਤੀ ਅਤੇ ਸਮਾਂ)"
                )}
              />
            </div>
          </div>

          {(docType === "cheque_notice" || docType === "cheque_reply") && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted block mb-1">
                  {tr("Cheque Number *", "चेक संख्या *", "ਚੈੱਕ ਨੰਬਰ *")}
                </label>
                <input
                  type="text"
                  className="input w-full text-sm"
                  value={formData.cheque_number || ""}
                  onChange={(e) => handleField("cheque_number", e.target.value)}
                  placeholder={tr("e.g. 482019 (6-digit number)", "उदा. 482019 (6 अंक)", "ਉਦਾ. 482019 (6 ਅੰਕ)")}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted block mb-1">
                  {tr("Bank Name & Branch *", "बैंक का नाम व शाखा *", "ਬੈਂਕ ਦਾ ਨਾਮ ਅਤੇ ਸ਼ਾਖਾ *")}
                </label>
                <input
                  type="text"
                  className="input w-full text-sm"
                  value={formData.bank_name || ""}
                  onChange={(e) => handleField("bank_name", e.target.value)}
                  placeholder={tr("e.g. HDFC Bank, Civil Lines", "उदा. एचडीएफसी बैंक, सिविल लाइन्स", "ਉਦਾ. HDFC ਬੈਂਕ, ਸਿਵਲ ਲਾਈਨਜ਼")}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted block mb-1">
                  {tr("Amount (Rs.) *", "राशि (₹) *", "ਰਕਮ (₹) *")}
                </label>
                <input
                  type="text"
                  className="input w-full text-sm"
                  value={formData.amount || ""}
                  onChange={(e) => handleField("amount", e.target.value)}
                  placeholder={tr("e.g. 2,50,000", "उदा. 2,50,000", "ਉਦਾ. 2,50,000")}
                />
              </div>
            </div>
          )}

          {(docType === "bank_fraud" || docType === "consumer_notice" || docType === "tenant_notice") && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-muted block mb-1">
                  {tr("Disputed Amount (Rs.)", "विवादित राशि (₹)", "ਵਿਵਾਦਿਤ ਰਕਮ (₹)")}
                </label>
                <input
                  type="text"
                  className="input w-full text-sm"
                  value={formData.amount || ""}
                  onChange={(e) => handleField("amount", e.target.value)}
                  placeholder={tr("e.g. 25,000", "उदा. 25,000", "ਉਦਾ. 25,000")}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-muted block mb-1">
                  {tr("City / Branch / Premises Location", "शहर / शाखा / संपत्ति स्थान", "ਸ਼ਹਿਰ / ਸ਼ਾਖਾ / ਸਥਾਨ")}
                </label>
                <input
                  type="text"
                  className="input w-full text-sm"
                  value={formData.location || ""}
                  onChange={(e) => handleField("location", e.target.value)}
                  placeholder={tr("e.g. Model Town, Jalandhar", "उदा. मॉडल टाउन, जालंधर", "ਉਦਾ. ਮਾਡਲ ਟਾਊਨ, ਜਲੰਧਰ")}
                />
              </div>
            </div>
          )}

          <div>
            <label className="text-xs font-semibold text-muted block mb-1">
              {tr("Detailed Facts of Grievance / Incident Description", "शिकायत के विस्तृत तथ्य / घटना का विवरण", "ਸ਼ਿਕਾਇਤ ਦੇ ਵਿਸਥਾਰਪੂਰਵਕ ਤੱਥ")} *
            </label>
            <textarea
              required
              rows={4}
              className="input w-full text-sm leading-relaxed"
              value={formData.description || ""}
              onChange={(e) => handleField("description", e.target.value)}
              placeholder={tr(
                "Describe clearly what happened, who was involved, stolen items or service deficiency, and the exact action demanded...\n\nExample for Police Complaint:\n'While walking near the market entrance, two unidentified persons on a black motorcycle snatched my mobile phone and fled. Kindly register an FIR under Section 173 BNSS and investigate.'",
                "विस्तार से लिखें कि क्या हुआ, कौन शामिल था, क्या नुकसान हुआ और आप क्या कानूनी कार्रवाई चाहते हैं...",
                "ਵੇਰਵੇ ਸਹਿਤ ਲਿਖੋ ਕਿ ਕੀ ਹੋਇਆ, ਕੌਣ ਸ਼ਾਮਲ ਸੀ, ਕੀ ਨੁਕਸਾਨ ਹੋਇਆ ਅਤੇ ਤੁਸੀਂ ਕੀ ਕਾਰਵਾਈ ਚਾਹੁੰਦੇ ਹੋ..."
              )}
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-xs font-semibold text-ink/80 flex items-center gap-1.5">
              <AlertCircle size={15} className="text-accent shrink-0" />
              {tr(
                "Drafts are formatted under modern 2023 statutes with verification declarations.",
                "प्रारूप 2023 के आधुनिक कानूनों के तहत तैयार किए जाते हैं।",
                "ਡਰਾਫਟ 2023 ਦੇ ਨਵੇਂ ਕਾਨੂੰਨਾਂ ਤਹਿਤ ਤਿਆਰ ਕੀਤੇ ਜਾਂਦੇ ਹਨ।"
              )}
            </span>
            <button type="submit" disabled={busy} className="btn btn-primary px-6 flex items-center gap-2">
              {busy ? (
                <>
                  <RefreshCw size={15} className="animate-spin" />
                  <span>{tr("Drafting in Progress...", "प्रारूपण जारी है...", "ਡਰਾਫਟਿੰਗ ਜਾਰੀ ਹੈ...")}</span>
                </>
              ) : (
                <>
                  <Sparkles size={16} />
                  <span>{tr("Generate Legal Draft", "कानूनी प्रारूप तैयार करें", "ਕਾਨੂੰਨੀ ਡਰਾਫਟ ਤਿਆਰ ਕਰੋ")}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Generated Draft Preview */}
      {draft && (
        <div className="card card-accent card-raised p-6 sm:p-8 relative bg-surface border-2 border-line">
          <div className="flex items-center justify-between pb-4 mb-4 border-b border-line print:hidden">
            <div className="flex items-center gap-2">
              <span className="tone-icon-sm" style={{ background: "rgba(16,185,129,0.15)", color: "#10b981" }}>
                <Check size={16} />
              </span>
              <span className="text-sm font-extrabold text-ink">
                {tr("Statutory Legal Draft Ready", "वैधानिक कानूनी प्रारूप तैयार है", "ਕਾਨੂੰਨੀ ਡਰਾਫਟ ਤਿਆਰ ਹੈ")}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSaveDraft}
                className="btn btn-sm btn-ghost border border-line flex items-center gap-1.5 text-xs font-bold text-ink hover:bg-surface-2"
              >
                {savedOk ? <Check size={14} className="text-emerald-500" /> : <Bookmark size={14} />}
                <span>{savedOk ? tr("Saved!", "सहेजा गया!", "ਸੰਭਾਲਿਆ!") : tr("Save to Dashboard", "डैशबोर्ड में सहेजें", "ਡੈਸ਼ਬੋਰਡ ਵਿੱਚ ਸੰਭਾਲੋ")}</span>
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="btn btn-sm btn-ghost flex items-center gap-1.5 text-xs font-bold text-ink hover:bg-surface-2"
              >
                {copied ? <Check size={14} className="text-emerald-500" /> : <Copy size={14} />}
                <span>{copied ? tr("Copied!", "कॉपी हो गया!", "ਕਾਪੀ ਹੋ ਗਿਆ!") : tr("Copy Text", "टेक्स्ट कॉपी करें", "ਟੈਕਸਟ ਕਾਪੀ ਕਰੋ")}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadDoc}
                className="btn btn-sm btn-ghost border border-line flex items-center gap-1.5 text-xs font-bold text-ink hover:bg-surface-2"
              >
                <Download size={14} />
                <span>{tr("Word (.doc)", "वर्ड (.doc)", "ਵਰਡ (.doc)")}</span>
              </button>
              <button
                type="button"
                onClick={handlePrint}
                className="btn btn-sm btn-primary flex items-center gap-1.5 text-xs font-bold"
              >
                <Printer size={14} />
                <span>{tr("Print / PDF", "प्रिंट / पीडीएफ", "ਪ੍ਰਿੰਟ / ਪੀਡੀਐਫ")}</span>
              </button>
            </div>
          </div>

          {/* Directly Editable Printable Letterhead Format */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-muted print:hidden">
              <span>
                {tr(
                  "Click inside to edit any name, date, amount, or wording before saving, copying, or printing.",
                  "सहेजने, कॉपी या प्रिंट करने से पहले आप नीचे सीधे नाम, तिथि या शब्द बदल सकते हैं।",
                  "ਸੰਭਾਲਣ, ਕਾਪੀ ਜਾਂ ਪ੍ਰਿੰਟ ਕਰਨ ਤੋਂ ਪਹਿਲਾਂ ਤੁਸੀਂ ਸਿੱਧਾ ਇੱਥੇ ਸੋਧ ਕਰ ਸਕਦੇ ਹੋ।"
                )}
              </span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                {tr("Editable", "संपादन योग्य", "ਸੋਧਣ ਯੋਗ")}
              </span>
            </div>
            <textarea
              id="printable-legal-draft"
              rows={18}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="w-full p-5 sm:p-7 border-2 border-line bg-surface-2 rounded-xl font-mono text-xs sm:text-sm text-ink leading-relaxed selection:bg-amber-500/20 shadow-inner focus:outline-none focus:border-accent resize-y"
            />
          </div>
        </div>
      )}
    </div>
  );
}
