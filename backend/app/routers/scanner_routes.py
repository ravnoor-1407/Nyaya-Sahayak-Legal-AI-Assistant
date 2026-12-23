# scanner_routes.py
# This file deals with "Document risk analysis, non-legal document filtering, PDF/DOCX/Vision OCR extraction, and localized fallback legal risk reports"

import io
import os
import re
from typing import Any

from fastapi import APIRouter, File, Form, HTTPException, Request, UploadFile
from pydantic import BaseModel

from .. import llm
from ..core import MAX_PDF_PAGES, MAX_UPLOAD_BYTES, check_rate_limit
from ..languages import LANGS
from ..observability import log_event
from ..safety import scrub  # type: ignore[reportUnknownVariableType]

router = APIRouter()


class AnalyzeDocIn(BaseModel):
    text: str
    doc_type: str | None = None
    lang: str = "en"


def validate_legal_document(text: str, filename: str = "") -> tuple[bool, str]:
    """Verify whether uploaded or pasted text represents a genuine legal instrument rather than academic/misc content."""
    text_clean = text.strip()
    combined = f"{filename} {text_clean}"
    if len(text_clean) < 35:
        return False, "The document text is too brief to constitute an official legal notice, court summons, or contract."

    is_academic_or_misc = bool(re.search(
        r"\b(university assignment|homework|class test|midterm exam|practical file|"
        r"course code|faculty supervisor|curriculum vitae|laboratory assignment|"
        r"semester\s+(?:i|ii|iii|iv|v|vi|vii|viii|\d)|syllabus|b\.tech|m\.tech|"
        r"roll\s*no\.?|uid\s*:\s*\d+|invention disclosure form|patent application title)\b",
        combined, re.I,
    ))

    has_legal_heading = bool(re.search(
        r"\b(notice of appearance|statutory legal notice|legal notice|demand notice|show cause notice|"
        r"eviction notice|summons to appear|summons to accused|warrant of arrest|bailable warrant|"
        r"court summons|lease agreement|tenancy agreement|rental agreement|indemnity bond|"
        r"power of attorney|affidavit|memorandum of understanding|consumer complaint|cheque dishonour notice|"
        r"first information report|zero fir|quashing petition|bail application)\b",
        combined, re.I,
    ))

    has_procedural_terms = bool(re.search(
        r"\b(under instructions from our client|under instructions from my client|hereby call upon you to|"
        r"failing which legal proceedings|take notice that|whereas,? an inquiry|whereas,? an investigation|"
        r"directed to appear in person|in the court of|judicial magistrate|police station|station house officer|"
        r"investigating officer|return memo dated|dishonoured on presentation|forfeiture of.*deposit|"
        r"without prejudice to rights|hereby serve you with this notice)\b",
        text_clean, re.I,
    ))

    has_statutory_and_roles = (
        bool(re.search(r"\b(section\s+\d+|sec\.?\s*\d+|article\s+\d+|bnss|bns|ipc|crpc|negotiable instruments act|consumer protection act|contract act)\b", text_clean, re.I))
        and bool(re.search(r"\b(complainant|accused|petitioner|respondent|plaintiff|defendant|opposite party|landlord|tenant|noticee|advocate|counsel|sub-inspector)\b", text_clean, re.I))
    )

    if is_academic_or_misc and not (has_legal_heading and has_procedural_terms):
        return False, "Academic paper, university assignment, or non-legal educational document detected."

    if not (has_legal_heading or has_procedural_terms or has_statutory_and_roles):
        return False, "No formal legal notice, police summons, court warrant, or agreement structure detected."

    return True, "Valid legal document."


def _deterministic_risk_fallback(text_clean: str, lang: str, is_benign: bool, is_danger: bool) -> tuple[bool, str, str]:
    """Generate a deterministic, localized risk assessment when LLM analysis is unavailable."""
    has_138 = bool(re.search(r"section\s+138|sec\.?\s*138|138\s+(?:of\s+the\s+)?(?:ni|negotiable)|cheque.*dishonour|dishonour.*cheque", text_clean, re.I))
    has_bnss_notice = bool(re.search(r"notice of appearance|directed to appear|summons.*police|35\(3\)", text_clean, re.I))

    if is_benign and not is_danger:
        is_safe, risk_level = True, "LOW"
        if lang == "hi":
            summary = "यह दस्तावेज़ एक सामान्य पावती, रसीद या अनापत्ति प्रमाणपत्र (NOC) प्रतीत होता है। इसमें किसी दंडात्मक खतरे का उल्लेख नहीं है।"
            risks = "- खतरा / रेड फ्लैग: कोई नहीं। गिरफ्तारी, मुकदमे या ज़ब्ती की कोई धमकी नहीं।\n- समय सीमा: कोई नहीं।\n- जोखिम स्तर: कम (सुरक्षित दस्तावेज़)।"
            rights = "सामान्य दीवानी कानून के तहत यह भुगतान या आपसी समझौते का वैध प्रमाण है।"
            steps = "1. नाम, राशि और तारीखों की जांच करें।\n2. डिजिटल और मूल प्रति सुरक्षित रखें।\n3. किसी आपातकालीन कानूनी कार्रवाई की आवश्यकता नहीं।"
        elif lang == "pa":
            summary = "ਇਹ ਦਸਤਾਵੇਜ਼ ਇੱਕ ਆਮ ਰਸੀਦ ਜਾਂ NOC ਜਾਪਦਾ ਹੈ। ਇਸ ਵਿੱਚ ਕੋਈ ਗ੍ਰਿਫ਼ਤਾਰੀ ਜਾਂ ਸਜ਼ਾ ਦੀ ਧਮਕੀ ਨਹੀਂ ਹੈ।"
            risks = "- ਖ਼ਤਰਾ / ਰੈੱਡ ਫਲੈਗ: ਕੋਈ ਨਹੀਂ।\n- ਸਮਾਂ ਸੀਮਾ: ਕੋਈ ਨਹੀਂ।\n- ਜੋਖਮ ਪੱਧਰ: ਘੱਟ (ਸੁਰੱਖਿਅਤ)।"
            rights = "ਇਹ ਭੁਗਤਾਨ ਜਾਂ ਆਪਸੀ ਸਮਝੌਤੇ ਦਾ ਕਾਨੂੰਨੀ ਸਬੂਤ ਹੈ।"
            steps = "1. ਨਾਮ, ਰਕਮ ਅਤੇ ਮਿਤੀ ਦੀ ਜਾਂਚ ਕਰੋ।\n2. ਅਸਲੀ ਅਤੇ ਡਿਜੀਟਲ ਕਾਪੀ ਸੁਰੱਖਿਅਤ ਰੱਖੋ।\n3. ਕਿਸੇ ਤੁਰੰਤ ਕਾਰਵਾਈ ਦੀ ਲੋੜ ਨਹੀਂ।"
        else:
            summary = "This document appears to be a standard acknowledgment, receipt, or no-objection certificate. It serves as legitimate proof of transaction or clearance without punitive threats."
            risks = "- Danger / Red Flags Detected: None. No threats of arrest, prosecution, or financial forfeiture found.\n- Critical Deadlines: None. No statutory limitation clock is ticking.\n- Risk Severity: LOW. This is an informational or receipt document."
            rights = "Standard civil law protections apply. You are entitled to keep this document as valid legal proof of payment or mutual agreement."
            steps = "1. Verify that all personal details (name, amount, dates) are accurate.\n2. Save a digital copy and file the original safely for future tax or legal records.\n3. No urgent legal action or court appearance required."
    elif has_138:
        is_safe, risk_level = False, "CRITICAL"
        if lang == "hi":
            summary = "यह चेक बाउंस से संबंधित नेगोशिएबल इंस्ट्रूमेंट्स एक्ट, 1881 की धारा 138 के तहत वैधानिक कानूनी नोटिस है।"
            risks = "- खतरा / रेड फ्लैग: धारा 138 के तहत 2 साल तक की जेल या दोगुने जुर्माने का जोखिम।\n- समय सीमा: नोटिस मिलने की तारीख से 15 दिन में भुगतान आवश्यक; इसके बाद 30 दिनों में अदालत में केस हो सकता है।\n- जोखिम स्तर: अति गंभीर। इसे नज़रअंदाज़ न करें।"
            rights = "आप बैंक रिटर्न मेमो की जांच कर सकते हैं और कानूनी देयता न होने का बचाव (जैसे सुरक्षा चेक या धोखाधड़ी) रख सकते हैं।"
            steps = "1. नोटिस प्राप्ति की सही तारीख नोट करें (15 दिन वहीं से गिने जाते हैं)।\n2. 15 दिनों के भीतर वकील से औपचारिक उत्तर तैयार करवाएँ।\n3. यदि रकम वाजिब है तो भुगतान कर लिखित रसीद लें।"
        elif lang == "pa":
            summary = "ਇਹ ਚੈੱਕ ਬਾਊਂਸ ਬਾਰੇ NI ਐਕਟ ਦੀ ਧਾਰਾ 138 ਅਧੀਨ ਕਾਨੂੰਨੀ ਨੋਟਿਸ ਹੈ।"
            risks = "- ਖ਼ਤਰਾ / ਰੈੱਡ ਫਲੈਗ: 2 ਸਾਲ ਦੀ ਕੈਦ ਜਾਂ ਦੁੱਗਣੇ ਜੁਰਮਾਨੇ ਦਾ ਖ਼ਤਰਾ।\n- ਸਮਾਂ ਸੀਮਾ: ਨੋਟਿਸ ਮਿਲਣ ਤੋਂ 15 ਦਿਨਾਂ ਵਿੱਚ ਭੁਗਤਾਨ ਕਰਨਾ ਜ਼ਰੂਰੀ।\n- ਜੋਖਮ ਪੱਧਰ: ਬਹੁਤ ਗੰਭੀਰ।"
            rights = "ਤੁਸੀਂ ਬੈਂਕ ਰਿਟਰਨ ਮੈਮੋ ਦੀ ਜਾਂਚ ਕਰਕੇ ਕਾਨੂੰਨੀ ਬਚਾਓ ਕਰ ਸਕਦੇ ਹੋ।"
            steps = "1. ਨੋਟਿਸ ਮਿਲਣ ਦੀ ਮਿਤੀ ਨੋਟ ਕਰੋ।\n2. 15 ਦਿਨਾਂ ਅੰਦਰ ਵਕੀਲ ਨਾਲ ਜਵਾਬ ਤਿਆਰ ਕਰੋ।\n3. ਜੇ ਰਕਮ ਬਕਾਇਆ ਹੈ ਤਾਂ ਭੁਗਤਾਨ ਕਰਕੇ ਰਸੀਦ ਲਓ।"
        else:
            summary = "This document is a Statutory Legal Notice under Section 138 of the Negotiable Instruments Act, 1881 regarding dishonour of a cheque."
            risks = "- Danger / Red Flags Detected: Threat of criminal complaint under Section 138 NI Act with up to 2 years imprisonment or fine up to double the cheque amount.\n- Critical Deadlines: CRITICAL: 15-day statutory cure window from the date of receipt. Failure to pay permits criminal court filing within 30 days thereafter.\n- Risk Severity: CRITICAL DANGER. Do not ignore this document under any circumstances."
            rights = "You have the right to inspect bank return memos, verify if a legally enforceable debt actually existed, and raise defenses (e.g. stop payment for fraud or advance security cheque)."
            steps = "1. Immediately check the date this notice was received (day 1 of 15 starts then).\n2. Consult an advocate to prepare a formal reply within 15 days.\n3. If amount is legitimately due, pay and obtain a signed written receipt/acknowledgment."
    elif has_bnss_notice:
        is_safe, risk_level = False, "HIGH"
        if lang == "hi":
            summary = "यह बीएनएसएस, 2023 की धारा 35(3) (पूर्व में धारा 41A CrPC) के तहत पुलिस द्वारा जारी उपस्थिति नोटिस है।"
            risks = "- खतरा / रेड फ्लैग: पुलिस जांच जारी है; अनुपस्थिति पर धारा 35(5) बीएनएसएस में मजिस्ट्रेट की अनुमति से गिरफ्तारी हो सकती है।\n- समय सीमा: नोटिस में दर्ज तारीख और समय।\n- जोखिम स्तर: उच्च खतरा।"
            rights = "धारा 35(3)/(4) बीएनएसएस के अनुसार सहयोग करने पर पुलिस लिखित कारण बिना गिरफ्तार नहीं कर सकती। अनुच्छेद 22(1) के तहत वकील का अधिकार है।"
            steps = "1. तारीख, समय और थाना नोट करें।\n2. नोटिस से बचें नहीं, सहयोग करें।\n3. उपस्थिति पर जांच अधिकारी से अपनी कॉपी पर हस्ताक्षर/रसीद लें।\n4. मुफ्त वकील के लिए 15100 पर कॉल करें।"
        elif lang == "pa":
            summary = "ਇਹ ਧਾਰਾ 35(3) ਬੀਐਨਐਸਐਸ, 2023 ਅਧੀਨ ਪੁਲਿਸ ਵੱਲੋਂ ਜਾਰੀ ਹਾਜ਼ਰੀ ਨੋਟਿਸ ਹੈ।"
            risks = "- ਖ਼ਤਰਾ / ਰੈੱਡ ਫਲੈਗ: ਗੈਰ-ਹਾਜ਼ਰੀ 'ਤੇ ਧਾਰਾ 35(5) ਅਧੀਨ ਗ੍ਰਿਫ਼ਤਾਰੀ ਹੋ ਸਕਦੀ ਹੈ।\n- ਸਮਾਂ ਸੀਮਾ: ਨੋਟਿਸ ਵਿੱਚ ਦਰਜ ਮਿਤੀ ਅਤੇ ਸਮਾਂ।\n- ਜੋਖਮ ਪੱਧਰ: ਉੱਚ ਖ਼ਤਰਾ।"
            rights = "ਸਹਿਯੋਗ ਕਰਨ 'ਤੇ ਪੁਲਿਸ ਬਿਨਾਂ ਲਿਖਤੀ ਕਾਰਨ ਗ੍ਰਿਫ਼ਤਾਰ ਨਹੀਂ ਕਰ ਸਕਦੀ। ਅਨੁਛੇਦ 22(1) ਅਧੀਨ ਵਕੀਲ ਦਾ ਅਧਿਕਾਰ ਹੈ।"
            steps = "1. ਮਿਤੀ, ਸਮਾਂ ਅਤੇ ਥਾਣਾ ਨੋਟ ਕਰੋ।\n2. ਨੋਟਿਸ ਤੋਂ ਨਾ ਭੱਜੋ।\n3. ਹਾਜ਼ਰੀ 'ਤੇ ਆਪਣੀ ਕਾਪੀ ਉੱਤੇ ਅਫ਼ਸਰ ਦੇ ਦਸਤਖਤ ਲਓ।\n4. ਮੁਫ਼ਤ ਵਕੀਲ ਲਈ 15100 'ਤੇ ਕਾਲ ਕਰੋ।"
        else:
            summary = "This document is a formal Notice of Appearance issued by the Police under Section 35(3) of the Bharatiya Nagarik Suraksha Sanhita, 2023 (formerly Sec 41A CrPC)."
            risks = "- Danger / Red Flags Detected: Formal police investigation. Failure to appear can lead to arrest with prior Magistrate permission under Section 35(5) BNSS.\n- Critical Deadlines: Strict date and time of appearance mentioned in the notice.\n- Risk Severity: HIGH DANGER. Immediate legal attention required."
            rights = "Under Section 35(3) & 35(4) BNSS, as long as you comply with the notice and appear, police CANNOT arrest you without recorded reasons and Magistrate permission. You have the right to legal counsel under Article 22(1)."
            steps = "1. Note the exact date, time, and police station mentioned.\n2. Do NOT evade the notice. Cooperate in the inquiry.\n3. Take a copy of the notice and get your attendance marked/signed by the investigating officer.\n4. Call 15100 for free legal aid if you cannot afford an advocate."
    else:
        is_safe, risk_level = True, "LOW"
        if lang == "hi":
            summary = "यह एक सामान्य कानूनी अनुबंध या पत्राचार प्रतीत होता है। कोई तत्काल गिरफ्तारी वारंट या आपातकालीन न्यायालय सीमा नहीं मिली।"
            risks = "- खतरा / रेड फ्लैग: कोई तत्काल पुलिस हिरासत या आपराधिक खतरा नहीं मिला।\n- समय सीमा: अनुबंध की नोटिस अवधि की समीक्षा करें।\n- जोखिम स्तर: कम / सामान्य।"
            rights = "सामान्य दीवानी व अनुबंध कानून के संरक्षण लागू होते हैं।"
            steps = "1. सभी शर्तों को ध्यान से पढ़ें।\n2. विवाद की स्थिति में NALSA हेल्पलाइन 15100 से संपर्क करें।\n3. किसी आपातकालीन कार्रवाई की आवश्यकता नहीं।"
        elif lang == "pa":
            summary = "ਇਹ ਇੱਕ ਆਮ ਕਾਨੂੰਨੀ ਇਕਰਾਰਨਾਮਾ ਜਾਂ ਚਿੱਠੀ ਜਾਪਦਾ ਹੈ। ਕੋਈ ਤੁਰੰਤ ਗ੍ਰਿਫ਼ਤਾਰੀ ਵਾਰੰਟ ਨਹੀਂ ਮਿਲਿਆ।"
            risks = "- ਖ਼ਤਰਾ: ਕੋਈ ਤੁਰੰਤ ਫੌਜਦਾਰੀ ਖ਼ਤਰਾ ਨਹੀਂ।\n- ਸਮਾਂ ਸੀਮਾ: ਇਕਰਾਰਨਾਮੇ ਦੀ ਮਿਆਦ ਜਾਂਚੋ।\n- ਜੋਖਮ ਪੱਧਰ: ਘੱਟ।"
            rights = "ਆਮ ਦੀਵਾਨੀ ਅਤੇ ਇਕਰਾਰਨਾਮਾ ਕਾਨੂੰਨ ਲਾਗੂ ਹਨ।"
            steps = "1. ਸਾਰੀਆਂ ਸ਼ਰਤਾਂ ਧਿਆਨ ਨਾਲ ਪੜ੍ਹੋ।\n2. ਵਿਵਾਦ ਹੋਣ 'ਤੇ 15100 'ਤੇ ਕਾਲ ਕਰੋ।"
        else:
            summary = "This document represents standard legal agreement terms, settlement, or formal correspondence. No coercive arrest summons, criminal complaint, or emergency court deadline was detected."
            risks = "- Danger / Red Flags Detected: No imminent threat of police detention or criminal prosecution identified.\n- Critical Deadlines: Review any standard contractual notice periods.\n- Risk Severity: LOW / STANDARD."
            rights = "Standard civil rights, contract law, and constitutional protections apply."
            steps = "1. Review all terms carefully for your personal records.\n2. If this relates to an ongoing dispute, consult free legal aid at 15100.\n3. No emergency legal action required."

    markdown = f"""### 1. Executive Summary (In Plain Words)
{summary}

### 2. Automated Legal Risk Assessment
{risks}

### 3. Key Statutory Safeguards & Citizen Rights
{rights}

### 4. Recommended Action Checklist
{steps}"""
    return is_safe, risk_level, markdown


def perform_doc_analysis(text: str, lang: str = "en", filename: str = "") -> dict[str, Any]:
    """Validate a legal document, scrub PII, and generate a structured risk assessment."""
    text_clean = text.strip()
    if not text_clean:
        return {"error": "Document text cannot be empty.", "analyzed": False}

    is_legal, reason = validate_legal_document(text_clean, filename)
    if not is_legal:
        return {
            "analyzed": False,
            "is_legal_document": False,
            "error": "NON_LEGAL_DOCUMENT",
            "error_title": "Non-Legal Document Detected",
            "reason": reason,
            "filename": filename,
            "lang": lang,
        }

    is_benign = bool(re.search(r"\b(receipt|no objection certificate|noc|clearance|satisfaction|full and final|settlement agreement|consent)\b", text_clean, re.I))
    is_danger = bool(re.search(
        r"\b(warrant of arrest|summons to accused|notice of appearance|directed to appear|"
        r"police station|cheque bounce|dishonour of cheque|forfeiture of.*deposit|criminal complaint|"
        r"section\s+138|sec\.?\s*138|138\s+(?:of\s+the\s+)?(?:ni|negotiable)|35\(3\)|eviction notice)\b",
        text_clean, re.I,
    ))

    scrubbed_text = scrub(text_clean[:4000])
    prompt = f"""You are a senior Indian legal analyst assessing a document for an ordinary citizen.
Analyze the following formal legal document / notice / summons / agreement:
\"\"\"{scrubbed_text}\"\"\"

Respond strictly in the following format:
STATUS: [SAFE or DANGER]
RISK_LEVEL: [LOW, MEDIUM, HIGH, or CRITICAL]

### 1. Executive Summary (In Plain Words)
What is this document and why did the citizen receive it? (Explain simply without confusing legal jargon)

### 2. Automated Legal Risk Assessment
- Danger / Red Flags Detected: (Are there threats of arrest, financial forfeiture, court litigation, or criminal prosecution?)
- Critical Deadlines: (Exact number of days to respond, appearance dates, or specify if there is no deadline)
- Risk Severity: (Explain why this is safe or dangerous)

### 3. Key Statutory Safeguards & Citizen Rights
What rights protect the citizen under Indian law (e.g. Constitution Articles 21/22, BNSS Section 35, Consumer Protection Act, NI Act Section 138, etc.)?

### 4. Recommended Action Checklist
Clear, numbered step-by-step instructions on what the citizen should do right now.

Provide the text in {lang} language."""

    try:
        raw_output = llm.generate(prompt)
        if raw_output and len(raw_output.strip()) > 80:
            lines = raw_output.strip().splitlines()
            status_val = "DANGER" if is_danger else "SAFE"
            risk_val = "HIGH" if is_danger else "LOW"
            content_start_idx = 0

            for i, line in enumerate(lines[:6]):
                l_str = line.strip().upper()
                if l_str.startswith("STATUS:"):
                    status_val = "SAFE" if "SAFE" in l_str else "DANGER"
                    content_start_idx = max(content_start_idx, i + 1)
                elif l_str.startswith("RISK_LEVEL:") or l_str.startswith("RISK:"):
                    if "LOW" in l_str or "SAFE" in l_str:
                        risk_val = "LOW"
                    elif "CRITICAL" in l_str:
                        risk_val = "CRITICAL"
                    elif "MEDIUM" in l_str:
                        risk_val = "MEDIUM"
                    else:
                        risk_val = "HIGH"
                    content_start_idx = max(content_start_idx, i + 1)

            cleaned_markdown = "\n".join(lines[content_start_idx:]).strip()
            is_safe = (status_val == "SAFE" or risk_val == "LOW") and not is_danger
            return {
                "analyzed": True,
                "is_legal_document": True,
                "is_safe": is_safe,
                "risk_status": "safe" if is_safe else "danger",
                "risk_level": "LOW" if is_safe else risk_val,
                "extracted_text": text_clean[:2500],
                "analysis": cleaned_markdown or raw_output.strip(),
                "filename": filename,
                "lang": lang,
            }
    except Exception as e:
        log_event("scanner_llm_fallback", level="warning", error=str(e))

    is_safe, risk_level, fallback_analysis = _deterministic_risk_fallback(text_clean, lang, is_benign, is_danger)
    return {
        "analyzed": True,
        "is_legal_document": True,
        "is_safe": is_safe,
        "risk_status": "safe" if is_safe else "danger",
        "risk_level": risk_level,
        "extracted_text": text_clean[:2500],
        "analysis": fallback_analysis,
        "filename": filename,
        "lang": lang,
    }


@router.post("/api/analyze-doc")
def analyze_document(body: AnalyzeDocIn, request: Request) -> dict[str, Any]:
    """Scan pasted legal document text and return a structured risk assessment."""
    check_rate_limit(request, "analyze", max_hits=15, window_s=60)
    text = (body.text or "").strip()[:20000]
    lang = body.lang if body.lang in LANGS else "en"
    return perform_doc_analysis(text, lang)


@router.post("/api/analyze-doc-file")
async def analyze_document_file(
    request: Request,
    file: UploadFile = File(...),
    lang: str = Form("en"),
) -> dict[str, Any]:
    """Extract text from uploaded PDF, DOCX, TXT, or camera image files (via Vision OCR) and analyze risks."""
    check_rate_limit(request, "analyze_file", max_hits=10, window_s=60)
    filename = (file.filename or "").lower()
    content_bytes = await file.read(MAX_UPLOAD_BYTES + 1)
    if len(content_bytes) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="File too large. Maximum allowed size is 10 MB.")
    extracted_text = ""

    image_exts = (".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif", ".jfif", ".bmp")
    is_image = filename.endswith(image_exts) or bool(file.content_type and file.content_type.startswith("image/"))

    if filename.endswith(".pdf"):
        import pypdf

        try:
            reader = pypdf.PdfReader(io.BytesIO(content_bytes))
            extracted_text = "\n".join([page.extract_text() or "" for page in reader.pages[:MAX_PDF_PAGES]])
        except Exception as e:
            return {"error": f"Failed to parse PDF document: {e}", "analyzed": False, "is_legal_document": False}
    elif filename.endswith(".docx"):
        import docx

        try:
            doc = docx.Document(io.BytesIO(content_bytes))
            extracted_text = "\n".join([p.text for p in doc.paragraphs if p.text])
        except Exception as e:
            return {"error": f"Failed to parse Word (.docx) document: {e}", "analyzed": False, "is_legal_document": False}
    elif is_image:
        try:
            from google import genai
            from google.genai import types

            key = os.getenv("GEMINI_API_KEY")
            if not key:
                return {
                    "error": "Gemini API key is not configured for image OCR.",
                    "analyzed": False,
                    "is_legal_document": False,
                }

            mime_type = file.content_type or "image/jpeg"
            if filename.endswith(".png"):
                mime_type = "image/png"
            elif filename.endswith(".webp"):
                mime_type = "image/webp"
            elif filename.endswith((".jpg", ".jpeg")):
                mime_type = "image/jpeg"

            client = genai.Client(api_key=key, http_options=types.HttpOptions(timeout=45 * 1000))
            ocr_prompt = (
                "You are an expert Indian Legal OCR Assistant. "
                "Carefully transcribe all readable text from this legal document image, "
                "court summons, police appearance notice (Section 35 BNSS), FIR, demand notice, or legal agreement accurately. "
                "Preserve exact section numbers, party names, court dates, and official stamp/station details. "
                "If the image is completely non-legal (such as a personal selfie, scenery, random non-legal item, or cartoon), "
                "reply with exactly: NON_LEGAL_DOCUMENT_DETECTED"
            )
            part = types.Part.from_bytes(data=content_bytes, mime_type=mime_type)

            raw_text = ""
            models_to_try = ["gemini-3.5-flash", "gemini-3.7-flash", "gemini-3.8-flash", "gemini-flash-latest"]
            last_err = None
            for m in models_to_try:
                try:
                    resp = client.models.generate_content(model=m, contents=[ocr_prompt, part])
                    raw_text = (resp.text or "").strip()
                    if raw_text:
                        break
                except Exception as ex:
                    last_err = ex
                    continue

            if not raw_text and last_err:
                raise last_err

            if "NON_LEGAL_DOCUMENT_DETECTED" in raw_text:
                return {
                    "analyzed": False,
                    "is_legal_document": False,
                    "error": "NON_LEGAL_DOCUMENT",
                    "reason": "The captured photo or uploaded image does not appear to be an official legal notice, court document, summons, or contract.",
                }
            extracted_text = raw_text
        except Exception as e:
            return {"error": f"Failed to perform Vision OCR on image: {e}", "analyzed": False, "is_legal_document": False}
    else:
        try:
            extracted_text = content_bytes.decode("utf-8")
        except UnicodeDecodeError:
            extracted_text = content_bytes.decode("latin-1", errors="ignore")

    extracted_text = extracted_text.strip()
    if not extracted_text:
        return {"error": "Could not extract readable text from the uploaded file.", "analyzed": False, "is_legal_document": False}

    return perform_doc_analysis(extracted_text, lang, filename=file.filename or "")
