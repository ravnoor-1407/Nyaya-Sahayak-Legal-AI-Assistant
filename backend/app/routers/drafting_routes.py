# drafting_routes.py
# This file deals with "Formal Indian legal document drafting (Zero-FIR, SP complaint, cheque notices/replies, RTI, bank fraud dispute, consumer and tenant notices) with offline statutory templates"

import re
import time
from typing import Any

from fastapi import APIRouter, Request
from pydantic import BaseModel

from .. import llm, rag
from ..core import check_rate_limit
from ..observability import log_event

router = APIRouter()


class DraftIn(BaseModel):
    doc_type: str = "fir"
    inputs: dict[str, Any] = {}
    lang: str = "en"


def _build_fallback_template(dt: str, fields: dict[str, Any]) -> str:
    """Return a formal, ready-to-print Indian legal template when the LLM provider is unavailable."""
    c_name = fields["c_name"]
    c_contact = fields["c_contact"]
    c_addr = fields["c_addr"]
    op_name = fields["op_name"]
    incident_dt = fields["incident_dt"]
    cheque_dt = fields["cheque_dt"]
    incident_place = fields["incident_place"]
    desc = fields["desc"]
    amount = fields["amount"]
    chq_num = fields["chq_num"]
    bank = fields["bank"]
    police_stn = fields["police_stn"]
    is_company = fields["is_company"]
    today = time.strftime("%d/%m/%Y")

    if dt == "cheque_notice":
        sec_ref = "Section 138 read with Section 141" if is_company else "Section 138"
        return f"""LEGAL DEMAND NOTICE
(UNDER {sec_ref.upper()} OF THE NEGOTIABLE INSTRUMENTS ACT, 1881)

REGISTERED A.D. / SPEED POST
Date: {today}

TO,
{op_name}
{incident_place}

FROM,
{c_name}
{c_addr}
Contact: {c_contact}

SUBJECT: STATUTORY DEMAND NOTICE UNDER SECTION 138 OF THE NEGOTIABLE INSTRUMENTS ACT, 1881 FOR DISHONOUR OF CHEQUE NO. {chq_num} FOR RS. {amount}/- DRAWN ON {bank}.

Sir/Madam,

Under instructions from and on behalf of my client {c_name}, I hereby serve upon you the following statutory notice:

1. That in discharge of your legally enforceable debt and liability towards my client, you had issued Cheque bearing No. {chq_num} dated {cheque_dt} for a sum of Rs. {amount}/- drawn on {bank}.
2. That my client presented the said cheque for encashment through their bankers within the period of its validity.
3. That the said cheque was returned unpaid and dishonoured by your bankers with the return memo stating reason 'Funds Insufficient' / 'Payment Stopped' (attach exact return memo date: [RETURN MEMO DATE]).
4. That the said dishonour of cheque attracts criminal culpability under {sec_ref} of the Negotiable Instruments Act, 1881.
5. {desc}

NOW THEREFORE, I hereby call upon you to make the payment of the aforesaid cheque amount of Rs. {amount}/- to my client within 15 (FIFTEEN) DAYS from the date of receipt of this notice, failing which my client shall be constrained to initiate criminal proceedings against you in the Competent Court of Judicial Magistrate under Section 138 of the Negotiable Instruments Act, 1881, at your sole cost and peril.

Copy retained for legal record.

{c_name}
(Complainant / Payee)"""

    if dt == "rti_application":
        return f"""APPLICATION FOR INFORMATION UNDER SECTION 6(1)
OF THE RIGHT TO INFORMATION ACT, 2005

Date: {today}

TO,
THE PUBLIC INFORMATION OFFICER (PIO),
{op_name}
{incident_place}

1. FULL NAME OF APPLICANT: {c_name}
2. ADDRESS: {c_addr}
3. CONTACT (Phone / Email): {c_contact}

4. PARTICULARS OF INFORMATION SOUGHT:
   Period / Reference Date: {incident_dt}
   {desc}

   Please furnish certified copies of the relevant records, file notings, and action-taken reports (if applicable) under Section 2(j) of the RTI Act, 2005.

5. APPLICATION FEE:
   Enclosed application fee of Rs. 10/- via Postal Order / DD / Online Portal (or attach BPL Card copy for complete fee exemption under proviso to Section 7(5) of the RTI Act, 2005).

6. STATUTORY TIMELINE:
   Under Section 7(1) of the RTI Act, 2005, information is required to be furnished within 30 days of receipt (or 48 hours if it concerns life or liberty).

7. I hereby declare that I am a citizen of India.

Yours faithfully,

{c_name}
(Applicant)"""

    if dt == "sp_complaint":
        return f"""APPLICATION UNDER SECTION 173(4) OF THE BHARATIYA NAGARIK SURAKSHA SANHITA, 2023 (BNSS)
(SENT BY REGISTERED POST A.D. / SPEED POST)

Date: {today}

TO,
THE SUPERINTENDENT OF POLICE (SP) / DEPUTY COMMISSIONER OF POLICE (DCP),
{incident_place}

FROM,
{c_name}
{c_addr}
Contact: {c_contact}

SUBJECT: REFUSAL BY SHO ({police_stn}) TO REGISTER FIR — REQUEST FOR DIRECTION UNDER SECTION 173(4) BNSS, 2023

Respected Sir/Madam,

1. That on {incident_dt}, a cognizable offence occurred at {incident_place} involving {op_name}.
2. Substance of Information / Facts: {desc}
3. That I approached the Officer-in-Charge of {police_stn} to register a First Information Report under Section 173(1) BNSS, 2023 (which is mandatory as affirmed by the Hon'ble Supreme Court in Lalita Kumari v. Govt. of U.P., (2014) 2 SCC 1). However, the concerned officer refused / failed to register the FIR.
4. A copy of my written complaint originally submitted to the police station is enclosed herewith.

PRAYER:
Under Section 173(4) of the BNSS, 2023, it is respectfully requested that you either investigate the matter personally or direct an officer subordinate to you to immediately register an FIR, initiate investigation, and furnish a free copy of the FIR to the Complainant.

Yours faithfully,

{c_name}
(Complainant)"""

    if dt == "bank_fraud":
        return f"""FORMAL DISPUTE LETTER — UNAUTHORIZED ELECTRONIC / UPI TRANSACTION
(PURSUANT TO RBI CIRCULAR ON LIMITING LIABILITY OF CUSTOMERS)

Date: {today}

TO,
THE BRANCH MANAGER / NODAL GRIEVANCE OFFICER,
{bank}
{incident_place}

FROM,
{c_name}
{c_addr}
Contact: {c_contact}

SUBJECT: IMMEDIATE DISPUTE & REVERSAL REQUEST — UNAUTHORIZED TRANSACTION OF RS. {amount}/- (DATED {incident_dt})

Sir/Madam,

1. I maintain a bank account with your branch ({bank}). I hereby formally notify you of an unauthorized / fraudulent electronic transaction of Rs. {amount}/- debited on {incident_dt}.
2. Details (UTR / Reference No. / Mode / Incident Facts): {desc}
3. I have promptly reported this fraud to the National Cyber Crime Reporting Helpline (1930) / cybercrime.gov.in (attach Acknowledgment No.: [ACK NO.]) and requested immediate blocking/re-issuance of compromised credentials.
4. Under the Reserve Bank of India (RBI) circular on Customer Protection — Limiting Liability of Customers in Unauthorised Electronic Banking Transactions, prompt reporting within 3 working days entitles the customer to zero/limited liability pending investigation.

REQUESTED ACTION:
a) Register this formal dispute and furnish a written Complaint / SR Number;
b) Initiate immediate chargeback / lien / freeze coordination with the beneficiary bank and NPCI/I4C;
c) Grant provisional shadow reversal within 10 working days as per RBI norms.

Yours faithfully,

{c_name}"""

    if dt == "cheque_reply":
        return f"""FORMAL REPLY TO STATUTORY LEGAL NOTICE
(UNDER SECTION 138 OF THE NEGOTIABLE INSTRUMENTS ACT, 1881)

REGISTERED A.D. / SPEED POST — WITHOUT PREJUDICE
Date: {today}

TO,
{op_name} (Noticee's Advocate / Payee)
{incident_place}

FROM,
{c_name}
{c_addr}
Contact: {c_contact}

SUBJECT: REPLY TO YOUR LEGAL DEMAND NOTICE DATED {incident_dt} REGARDING CHEQUE NO. {chq_num} FOR RS. {amount}/- DRAWN ON {bank}

Sir/Madam,

In response to your legal notice referenced above, I hereby submit my formal reply without prejudice to all legal rights and defences:

1. Preliminary Denial: All allegations, claims, and assertions of criminal liability under Section 138 of the Negotiable Instruments Act, 1881 are denied as misconceived, exaggerated, and legally unsustainable unless specifically admitted herein.
2. Specific Facts & Defence: {desc}
3. That there exists no legally enforceable debt or liability of Rs. {amount}/- payable on the date of presentation of Cheque No. {chq_num} ({bank}) as required under Section 138 of the NI Act.
4. You are therefore requested to withdraw your unwarranted demand notice immediately. Should any proceeding be initiated despite this reply, the same shall be contested strictly in accordance with law at your sole risk and cost.

Copy retained for record.

Yours faithfully,

{c_name}"""

    if dt in ("tenant_notice", "rent_notice", "security_deposit"):
        return f"""LEGAL DEMAND NOTICE FOR REFUND OF SECURITY DEPOSIT
(UNDER APPLICABLE CONTRACT & TENANCY LAWS)

REGISTERED A.D. / SPEED POST
Date: {today}

TO,
{op_name} (Landlord / Owner)
{incident_place}

FROM,
{c_name} (Former Tenant)
{c_addr}
Contact: {c_contact}

SUBJECT: DEMAND NOTICE FOR REFUND OF REFUNDABLE SECURITY DEPOSIT OF RS. {amount}/-

Sir/Madam,

I, {c_name}, hereby serve upon you this formal legal demand notice:

1. That I occupied your rental premises situated at {incident_place} and peacefully vacated and handed over vacant possession on {incident_dt}, after clearing all agreed rent and utility dues.
2. That at the commencement of the tenancy, I paid an interest-free refundable security deposit of Rs. {amount}/- subject to refund upon handing over vacant possession.
3. Particulars & Facts: {desc}
4. That despite repeated requests and lawful surrender of keys/possession, you have unlawfully withheld the refundable security deposit of Rs. {amount}/- without furnishing itemized proof of legitimate deductions.
5. That retaining a refundable deposit without lawful justification constitutes breach of contract under the Indian Contract Act, 1872 and violates applicable state tenancy/rent control norms.

NOW THEREFORE, you are hereby called upon to refund the full sum of Rs. {amount}/- (or provide itemized repair bills with the undisputed balance) within 15 (FIFTEEN) DAYS of receipt of this notice, failing which I shall initiate appropriate proceedings before the competent Rent Authority / Civil Court / Consumer Forum (as applicable) for recovery of the deposit along with interest and legal costs.

Copy retained for record.

Yours faithfully,

{c_name}
(Former Tenant)"""

    if dt in ("consumer_notice", "consumer"):
        return f"""LEGAL NOTICE FOR DEFICIENCY IN SERVICE & UNFAIR TRADE PRACTICE
(UNDER THE CONSUMER PROTECTION ACT, 2019)

Date: {today}

TO,
{op_name}
{incident_place}

FROM,
{c_name}
{c_addr}
Contact: {c_contact}

SUBJECT: NOTICE FOR DEFICIENCY IN SERVICE, DEFECTIVE PRODUCT, AND DAMAGES UNDER SECTIONS 2(11) & 35 OF THE CONSUMER PROTECTION ACT, 2019.

Sir/Madam,

1. That the Complainant had engaged your services / purchased goods from you on {incident_dt} for valuable consideration amounting to Rs. {amount}/-.
2. That upon receiving the said goods/services, the Complainant discovered severe deficiency, negligence, and non-compliance with statutory standards.
3. Particulars of Deficiency: {desc}
4. That despite repeated reminders and representations, you have failed and neglected to rectify the defect, provide replacement, or refund the consideration amount.
5. That your aforesaid acts constitute gross deficiency in service under Section 2(11) and Unfair Trade Practice under Section 2(47) of the Consumer Protection Act, 2019.

NOW THEREFORE, you are hereby called upon to:
a) Refund the sum of Rs. {amount}/- along with interest @ 18% p.a.;
b) Pay a sum of Rs. 25,000/- towards mental harassment and litigation expenses;
within 15 days of receipt of this notice, failing which a formal Consumer Complaint shall be instituted before the Competent District Consumer Disputes Redressal Commission under Section 35 of the Consumer Protection Act, 2019.

Yours faithfully,

{c_name}"""

    return f"""FORMAL POLICE COMPLAINT / ZERO-FIR APPLICATION
(UNDER SECTION 173 OF THE BHARATIYA NAGARIK SURAKSHA SANHITA, 2023)

TO,
THE STATION HOUSE OFFICER (SHO),
{police_stn}
Date: {today}

SUBJECT: COMPLAINT UNDER SECTION 173 BHARATIYA NAGARIK SURAKSHA SANHITA, 2023 (BNSS) FOR REGISTRATION OF FIR IN RESPECT OF COGNIZABLE OFFENCES COMMITTED UNDER THE BHARATIYA NYAYA SANHITA, 2023 (BNS).

1. COMPLAINANT DETAILS:
   - Full Name: {c_name}
   - Contact Number: {c_contact}
   - Permanent / Current Address: {c_addr}

2. INCIDENT DETAILS:
   - Date and Time of Incident: {incident_dt}
   - Exact Place of Occurrence: {incident_place}
   - Details of Suspect/Accused (if known): {op_name}

3. FACTS OF THE COMPLAINT:
   {desc}

4. OFFENCES COMMITTED:
   The acts committed by the accused persons disclose cognizable offences under the Bharatiya Nyaya Sanhita, 2023 (including Section 303 for theft, Section 318 for cheating/fraud, Section 115 for hurt, and Section 351 for criminal intimidation, as applicable).

5. PRAYER:
   In light of Section 173(1) of the Bharatiya Nagarik Suraksha Sanhita, 2023, it is mandatory for the police officer to register a First Information Report (FIR) upon receiving information disclosing a cognizable offence. It is therefore respectfully prayed that:
   a) A First Information Report (FIR) be registered forthwith;
   b) A free copy of the registered FIR be provided to the Complainant as mandated by Section 173(2) BNSS;
   c) Immediate investigation be launched and appropriate legal action be taken against the culprits.

VERIFICATION:
I, {c_name}, do hereby verify and declare that the contents of the above complaint are true and correct to the best of my personal knowledge and belief, and nothing material has been concealed therein.

Place: {incident_place}
Date: {today}

____________________________
Signature / Thumb Impression of Complainant
({c_name})"""


@router.post("/api/draft")
def draft_doc(body: DraftIn, request: Request) -> dict[str, Any]:
    """Generate legally grounded formal drafts via LLM, falling back to statutory templates if offline."""
    check_rate_limit(request, "draft", max_hits=15, window_s=60)
    dt = (body.doc_type or "fir").lower()
    inp = body.inputs or {}
    lang = body.lang if body.lang in rag.LANGS else "en"

    op_name = inp.get("accused_name") or inp.get("opposite_party") or "Accused / Opposite Party"
    fields: dict[str, Any] = {
        "c_name": inp.get("complainant_name") or inp.get("sender_name") or "Complainant",
        "c_contact": inp.get("contact") or inp.get("phone") or "Provided on Record",
        "c_addr": inp.get("address") or "Residing within Territorial Jurisdiction",
        "op_name": op_name,
        "incident_dt": inp.get("date") or inp.get("incident_date") or time.strftime("%d/%m/%Y"),
        "cheque_dt": inp.get("cheque_date") or inp.get("date") or "[DATE OF CHEQUE]",
        "incident_place": inp.get("location") or inp.get("place") or "Within Jurisdiction",
        "desc": inp.get("description") or "Details of the legal grievance as stated herein.",
        "amount": inp.get("amount") or inp.get("cheque_amount") or "[AMOUNT]",
        "chq_num": inp.get("cheque_number") or "[CHEQUE NO.]",
        "bank": inp.get("bank_name") or "[BANK NAME]",
        "police_stn": inp.get("police_station") or "Station House Officer, Concerned Police Station",
        "is_company": bool(re.search(r"\b(pvt|private|ltd|limited|llp|m/s|company|corp|inc|enterprises|firm)\b", op_name, re.I)),
    }

    prompt = f"""You are a senior Indian legal drafting advocate. Generate a formal, professional legal draft under current Indian law.
DOCUMENT TYPE: {dt}
LANGUAGE: {lang}
INPUT DETAILS:
- Complainant / Sender: {fields['c_name']}
- Contact & Address: {fields['c_contact']}, {fields['c_addr']}
- Opposite Party / Accused / Police Station: {fields['op_name']} at {fields['police_stn']}
- Incident / Transaction Date & Place: {fields['incident_dt']} at {fields['incident_place']}
- Description & Facts: {fields['desc']}
- Financial / Property Value (if any): {fields['amount']} (Cheque No: {fields['chq_num']}, Bank: {fields['bank']})

REQUIREMENTS:
1. Use formal Indian legal court/advocate formatting (all capital headings, numbered paragraphs, verification clause, prayer).
2. Explicitly cite the modern 2023 statutes:
   - For Police Complaint / FIR: Cite Section 173 Bharatiya Nagarik Suraksha Sanhita, 2023 (BNSS) and relevant Bharatiya Nyaya Sanhita, 2023 (BNS) offences (e.g. Theft BNS 303, Cheating BNS 318, Simple Hurt BNS 115, Cyber Offences under IT Act 2000).
   - For Cheque Bounce: Cite Section 138 of Negotiable Instruments Act, 1881 with statutory 15-day demand.
   - For Consumer Notice: Cite Consumer Protection Act, 2019 for deficiency in service and unfair trade practice.
   - For Tenant Notice: Cite statutory tenancy rights and 15-day refund demand.
   - For RTI Application: Format under Section 6(1) of the Right to Information Act, 2005 addressed to the Public Information Officer (PIO), noting Rs. 10 fee (BPL exempt under Sec 7(5)) and 30-day statutory reply window (48 hours for life/liberty).
   - For SP Complaint (FIR Refusal): Cite Section 173(4) BNSS, 2023 addressed to the Superintendent of Police / DCP by Registered Post, enclosing the refused complaint copy.
   - For Bank / UPI Fraud Dispute: Cite RBI Customer Protection (Zero/Limited Liability) Circular for unauthorized electronic banking transactions, noting 1930 cybercrime ticket & cybercrime.gov.in reference.
   - For Sec 138 Reply Notice: Draft a respectful, denial-and-defence reply to a cheque dishonour legal notice preserving defences without admitting liability.
3. Write clean, complete, ready-to-print legal text in {lang} language."""

    try:
        draft_text = llm.generate(prompt)
        if draft_text and len(draft_text.strip()) > 100:
            return {"draft": draft_text.strip(), "doc_type": dt, "status": "generated", "lang": lang}
    except Exception as e:
        log_event("draft_llm_fallback", level="warning", doc_type=dt, error=str(e))

    return {
        "draft": _build_fallback_template(dt, fields).strip(),
        "doc_type": dt,
        "status": "template_fallback",
        "lang": lang,
    }
