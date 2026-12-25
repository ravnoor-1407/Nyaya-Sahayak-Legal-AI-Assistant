# ⚖️ NyayaSahayak (न्याय सहायक): AI Justice Department Assistant

<p align="center">
  <a href="https://nyaya-sahayak-legal-ai-assistant.vercel.app" target="_blank">
    <img src="https://img.shields.io/badge/Live_Website-Visit_NyayaSahayak-FF6F00?style=for-the-badge&logo=vercel&logoColor=white" />
  </a>
  <img src="https://img.shields.io/badge/React-61DAFB?style=for-the-badge&logo=react&logoColor=black" />
  <img src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white" />
  <img src="https://img.shields.io/badge/Tailwind_CSS_v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" />
  <img src="https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white" />
  <img src="https://img.shields.io/badge/FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white" />
  <img src="https://img.shields.io/badge/ChromaDB-5B21B6?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Google_Gemini-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white" />
  <img src="https://img.shields.io/badge/Groq_Llama3-F55036?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Articles_21_&_39A-Compliant-047857?style=for-the-badge" />
</p>

> 🌐 **Live Production URL:** [https://nyaya-sahayak-legal-ai-assistant.vercel.app](https://nyaya-sahayak-legal-ai-assistant.vercel.app)

**NyayaSahayak (न्याय सहायक)** is an intelligent, grounded multilingual legal empowerment platform designed to make India's criminal, civil, and constitutional legal framework accessible to every citizen. Developed under university course **AI Foundations (CSE276 CA1 — Project P14)** and aligned with Smart India Hackathon problem statement **SIH1700**, the platform bridges the justice accessibility gap by combining statutory Retrieval-Augmented Generation (RAG), automated document risk auditing, undertrial bail calculations, court-ready complaint drafting, old↔new criminal law conversion, filing deadline tracking, private case briefs, printable emergency rights cards, and emergency helpline dispatch across **13 prominent Indian languages** — defaulting to **English** on initial load and switchable anytime to **हिन्दी (Hindi), বাংলা (Bengali), मराठी (Marathi), తెలుగు (Telugu), தமிழ் (Tamil), ગુજરાતી (Gujarati), ಕನ್ನಡ (Kannada), മലയാളം (Malayalam), ਪੰਜਾਬੀ (Punjabi), ଓଡ଼ିଆ (Odia), অসমীয়া (Assamese), and اردو (Urdu, with RTL layout)**.

Unlike generic conversational chatbots, NyayaSahayak operates on a strictly audited, hallucination-resistant architecture: every statutory citation is verified against official Ministry of Law & Justice gazette notifications with an automated **Statutory Audit Grounding Score**.

---

## 📑 Table of Contents

- [✨ Core Capabilities & Platform Features](#-core-capabilities--platform-features)
  - [1. AI Legal Consultation & Statutory Audit](#1-ai-legal-consultation--statutory-audit-assistant)
  - [2. Citizen Legal Action Hub](#2-citizen-legal-action-hub-citizen-empowerment-tools)
    - [A. Section 479 BNSS Undertrial Mandatory Bail Calculator](#a-section-479-bnss-undertrial-mandatory-bail-calculator-bail-calculator)
    - [B. Legal Document Scanner & Risk Analyzer](#b-legal-document-scanner--risk-analyzer-scanner)
    - [C. AI Legal Drafting Studio](#c-ai-legal-drafting-studio-drafting)
    - [D. Interactive Procedural Decision Trees](#d-interactive-procedural-decision-trees-flowcharts)
  - [3. Semantic Law Search & IPC-to-BNS Cross-Walk](#3-semantic-law-search--ipc-to-bns-cross-walk-search)
  - [4. NALSA Section 12 Free Legal Aid Calculator](#4-nalsa-section-12-free-legal-aid-calculator-legal-aid)
  - [5. Bare Acts Explorer & Gazette Verification](#5-bare-acts-explorer--gazette-verification-acts-official)
  - [6. Citizen Support & Grievance Desk](#6-citizen-support--grievance-desk-contact)
  - [7. Privacy, Security & Passwordless Auth](#7-privacy-security--passwordless-auth-auth-dashboard)
  - [8. Progressive Web App (PWA) & Offline Rights Handbook](#8-progressive-web-app-pwa--offline-rights-handbook)
- [🧠 System Architecture & RAG Pipeline](#-system-architecture--rag-pipeline)
- [🛠️ Tech Stack](#️-tech-stack)
- [📂 Project Structure](#-project-structure)
- [🧪 Demo & Test Cases Suite](#-demo--test-cases-suite-demo_test_cases)
- [⚙️ Local Setup & Installation Guide](#️-local-setup--installation-guide)
- [📊 Evaluation, Retrieval Benchmarks & Safety Testing](#-evaluation-retrieval-benchmarks--safety-testing)
- [🔐 Safety Charter & Constitutional Compliance](#-safety-charter--constitutional-compliance)
- [👥 Project Team](#-project-team)

---

## ✨ Core Capabilities & Platform Features

### 1. AI Legal Consultation & Statutory Audit (`/assistant`)
- **Grounded Multilingual QA:** Context-aware legal consultation over the **Bharatiya Nyaya Sanhita, 2023 (BNS)**, **Bharatiya Nagarik Suraksha Sanhita, 2023 (BNSS)**, **Bharatiya Sakshya Adhiniyam, 2023 (BSA)**, Constitution of India, IT Act, POCSO, and civil/commercial laws.
- **Automated Statutory Audit Score:** Every generated answer displays an automated verification pill (e.g. `Statutory Audit: 80% verified citations against official gazettes`) verifying that citations correspond directly to authenticated legal gazettes.
- **Landmark Supreme Court Guidelines (Article 141 Judicial Law):** Enriches statutory text with binding constitutional rulings (*Arnesh Kumar* on Sec 35 BNSS arrest notices, *Lalita Kumari* on mandatory FIR registration, *Satender Kumar Antil* on bail categories, *D.K. Basu* on arrestee rights, *K.S. Puttaswamy* on privacy, and *Dashrath Rupsingh Rathod* on cheque bounce jurisdiction).
- **Interactive Citation Pills:** Clicking any cited provision opens an official snippet card displaying the authentic section text, enactment year, and issuing authority.
- **Voice Readout (TTS) & 13-Language Auto-Detection:** Integrated speech synthesis (`en-IN`, `hi-IN`, `bn-IN`, `mr-IN`, `te-IN`, `ta-IN`, `gu-IN`, `kn-IN`, `ml-IN`, `pa-IN`, `or-IN`, `as-IN`, `ur-IN`), automatic Unicode script detection across all 13 prominent Indian languages (including Urdu RTL layout), topic-anchored follow-up chips (*Explain simply*, *Action checklist*, *Where do I file?*), and a formatted WhatsApp Share Sheet.

### 2. Citizen Legal Action Hub (Citizen Empowerment Tools)

#### A. Section 479 BNSS Undertrial Mandatory Bail Calculator (`/bail-calculator`)
- **2024 Legal Reform Codification:** Codifies the historic 2024 amendment under Section 479 BNSS (replacing old Sec 436A CrPC):
  - **First-time undertrials:** Mandatory entitlement to release on bail after serving **1/3rd** of the maximum statutory term.
  - **Repeat undertrials:** Mandatory release after serving **1/2** of the maximum statutory term.
  - **Capital & life imprisonment offences:** Automatic exclusion flag (discretionary bail only under Sec 480/483).
- **Instructional Placeholders:** Clean, educational placeholders guide citizens on entering statutory maximum punishment without pre-filled assumptions.
- **Automated Court Application Generator:** Pre-populates a ready-to-file Section 479 Bail Application addressed to the competent Chief Judicial Magistrate or Sessions Court.

#### B. Legal Document Scanner & Risk Analyzer (`/scanner`)
- **Camera Image OCR & Gemini Vision:** Direct camera snapshot capture (**"Take Photo of Notice"**) and multi-format upload (`.jpg`, `.jpeg`, `.png`, `.webp`, `.heic`, `.pdf`, `.docx`, `.txt`) powered by **Google Gemini 3.5 Flash Vision** with automatic multi-model fallback.
- **Live Scanning Progress & Auto-Population:** Displays an animated status banner (*"Analyzing Document with AI Vision & Legal Intelligence..."*) while OCR extracts clauses, stamps, and citations, auto-populating transcribed text directly into the review workspace.
- **Traffic-Light Risk Categorization:**
  - 🔴 **High Risk / Danger:** Urgent statutory deadlines, police appearance notices (BNSS Sec 35(3)), or cheque dishonour 15-day countdowns.
  - 🟡 **Medium Risk / Attention:** Complex commercial contracts, lease lock-in clauses, or deposit refund contingencies.
  - 🟢 **Safe / Low Risk:** Mutual settlements, discharge vouchers, and full No-Objection Certificates (NOC).
- **1-Click Demo Photos Gallery:** Built-in interactive drawer featuring 5 authentic demo legal documents with 1-click loading (`⚡ Test This Photo`) and high-resolution camera test links.
- **Academic & Non-Legal Guardrail Banner:** Automatically recognizes and rejects university assignments, resumes, or code with an informative warning, preventing false criminal risk flags.
- **Local Photo Redaction & 1-Click Drafting Bridge:** Draw black-out boxes over Aadhaar/PAN/bank numbers locally in the browser before cloud Vision OCR, auto-extract notice deadlines into `.ics` calendar reminders, and click **"Draft Reply to This Notice →"** to pre-fill the Drafting Studio.

#### E. Old ↔ New Criminal Law Converter (`/converter`)
- **100% Offline Concordance Search:** Instant lookup across **578 official IPC ↔ BNS rows** plus core **CrPC ↔ BNSS** and **IEA ↔ BSA** mappings with quick pills (`420`, `302`, `498A`, `41A`, `154`, `436A`, `65B`), *Ask AI*, and *Bail Calc* links.

#### F. Limitation Period & Filing Deadline Calculator (`/deadlines`)
- **10 Statutory Windows:** Cheque bounce Sec 138 (30d notice / 15d pay / 30d complaint), Consumer (2 yrs), RTI reply & first appeal, POSH (3m), MACT (6m), Civil recovery (3 yrs), and Defamation (1 yr) — with days remaining, `.ics` calendar download, and Save to Dashboard.

#### G. Private Case Locker & Lawyer Handover Brief (`/cases`)
- **Offline-First Case Timeline:** Create private device-local case files, log chronological events, tick off an 8-item Indian legal evidence checklist, and export a formatted **Word (`.doc`) / A4 Print Handover Brief** for an advocate or DLSA panel lawyer.

#### H. 1-Tap Emergency Rights Pocket Card (`/rights-card`)
- **Wallet-Ready & Phone Wallpaper:** Personalized card with emergency contact, tap-to-call `112 / 15100 / 1930 / 181 / 1098`, exact polite BNSS phrases to say to police, **PNG image download**, and **foldable A4 print layout**.

#### C. AI Legal Drafting Studio (`/drafting`)
- **Structured Legal Notice & Complaint Drafting:** Instant generation of formal legal instruments with step-by-step instructional placeholders:
  - **Zero-FIR Complaints** under Section 173 BNSS (irrespective of police station territorial jurisdiction).
  - **Cheque Dishonour Demand Notices** under Section 138 Negotiable Instruments Act.
  - **Consumer Deficiency Notices** under Consumer Protection Act 2019.
  - **Tenancy Security Deposit Refund Notices** under Tenancy Rights.
- **Isolated Word-Like Print System:** A single click on **"Print / Save as PDF"** prints only the clean formal draft formatted as an official legal brief, completely stripping website navigation, sidebars, and buttons.

#### D. Interactive Procedural Decision Trees (`/flowcharts`)
- Step-by-step visual problem solvers guiding citizens through critical situations:
  - *What to do if Police Arrest You* (Articles 21 & 22; BNSS Sec 35, 47, 48, 58).
  - *Remedies if Police Refuse to Register FIR* (Zero-FIR under Sec 173(1), postal complaint to SP under Sec 173(4), and Magistrate application under Sec 175(3)).
  - *Cheque Dishonour Recovery Roadmap* (Bank memo, 15-day notice, 30-day court limitation).

### 3. Semantic Law Search & IPC-to-BNS Cross-Walk (`/search`)
- **Hybrid Retrieval:** Dense vector retrieval (`intfloat/multilingual-e5-base`) combined with BM25/TF-IDF and act-aware section number parsing.
- **Legacy IPC Cross-Mapping:** Searches querying legacy Indian Penal Code concepts (e.g. "IPC 302 murder" or "IPC 420 cheating") automatically resolve to their corresponding 2023 BNS sections (BNS Section 103 and 318).

### 4. NALSA Section 12 Free Legal Aid Calculator (`/legal-aid`)
- Implements Section 12 of the Legal Services Authorities Act, 1987.
- Automatically calculates entitlement for income-exempt statutory classes: women, children, members of Scheduled Castes and Scheduled Tribes, persons in custody/undertrials, disaster victims, and disabled citizens.
- Evaluates general category citizens against official State Legal Services Authority (SLSA) annual income thresholds across Delhi, Punjab, Maharashtra, Uttar Pradesh, and other states.

### 5. Bare Acts Explorer & Gazette Verification (`/acts`, `/official`)
- **Category-Wise Thematic Classification:** 29+ Acts, Sanhitas, and Rules organized into 10 clean domain categories (Criminal Law & Evidence, Marriage & Family, Traffic & Motor Vehicles, Commercial & Cheque Bounce, Constitutional, Consumer, Labor, Cyber & Tech, Property, Environment).
- **Modern Rounded-3xl UI & Year Badges:** Replaced rectangular tags with high-contrast rounded pill badges (`rounded-full`), category icons, and enactment year indicators.
- **Gazette Verification:** Direct links to official extraordinary Gazette of India notifications and Ministry of Law and Justice repositories (`egazette.gov.in`, `indiacode.nic.in`).

### 6. Citizen Support & Grievance Desk (`/contact`)
- **Live Ticket Generation:** Citizens submitting grievances or inquiries receive an official reference number (e.g. `#NYA-2026-F8A2`) recorded in the database.
- **One-Click Webmail Composer:** Pre-filled draft creation via **Gmail Web** and native email applications.
- **National 24×7 Hotlines:** Click-to-dial access to official government lines: NALSA Legal Aid (`15100`), National Consumer Helpline (`1915`), Cyber Crime Reporting (`1930`), Women in Distress (`181`), and Childline (`1098`).
- **Resilient Offline Architecture:** Incorporates automatic `localStorage` queuing if the backend is temporarily offline, ensuring no citizen inquiry is lost.

### 7. Privacy, Security & Passwordless Auth (`/auth`, `/dashboard`)
- **Google One-Tap GIS & Real-Time Email OTP:** Fast, passwordless access to legal consultation.
- **Client-Side De-Identification:** Scans and removes Aadhaar numbers, phone numbers, and payment details before server submission.
- **Personal Dashboard:** Saves past research queries, statutory citations, and draft history locally to the user's secure account.

### 8. Progressive Web App (PWA) & Offline Rights Handbook
- **Zero-Network Emergency Access:** Fully installable PWA via Service Worker (`sw.js`) and Web App Manifest (`manifest.webmanifest`) on Android, iOS, and desktop browsers.
- **Offline Legal Rights Handbook (`offline.html`):** Provides instant, uninterrupted access to essential citizen rights (Arrest rights under Art 21/22 and Sec 36 BNSS, First-time bail under Sec 479 BNSS, and one-tap emergency hotlines) even when completely disconnected from the internet.

---

## 🧠 System Architecture & RAG Pipeline

```mermaid
flowchart TD
    subgraph Client ["Client Layer (React 19 + Vite 6 + Tailwind v4 + PWA)"]
        A["User Input / Document Upload / Camera Photo"] --> B{"Action Selector"}
        B -->|Question| C["AI Legal Assistant"]
        B -->|Legal Notice / Photo| D["Doc Risk Scanner + 1-Click Demos"]
        B -->|Bail Input| E["Sec 479 Bail Calculator"]
        B -->|Draft Request| F["Legal Drafting Studio"]
        B -->|Search Query| G["Semantic Law Search"]
        B -->|Offline Emergency| SW["Service Worker & Offline Rights Handbook"]
    end

    subgraph Backend ["FastAPI Backend Architecture"]
        C & G --> H["Safety Guard & Intent Classifier"]
        H -->|Passed| I["Hybrid Retrieval Engine"]
        H -->|Unlawful / Self-Harm| J["Safety Charter / Crisis Referral"]

        I --> K[("ChromaDB Vector Store<br/>multilingual-e5-base")]
        I --> L["BM25 + TF-IDF Keyword Matcher"]
        I --> M["IPC-to-BNS Mapping Dictionary"]
        I --> SC["Article 141 Supreme Court Precedents"]

        K & L & M & SC --> N["Reciprocal Rank Fusion RRF"]
        N --> O["Context Assembler & Gazette Grounder"]

        O --> P["LLM Generation<br/>Google Gemini 3.5 Flash / Groq Llama-3"]
        P --> Q["Statutory Citation Audit Engine"]

        D --> V["Gemini 3.5 Flash Vision OCR<br/>Camera Snapshots / Images / PDFs"]
        V --> R["Document Parser & Regex Engine"]
        R --> S["Traffic-Light Risk Classifier"]

        E --> T["Sec 479 BNSS Rule Engine<br/>1/3rd & 1/2 Sentence Matrix"]
    end

    Q -->|Audited Response + Verified Pills| C
    S -->|Risk Badge + Extracted Text + Countdown| D
    T -->|Mandatory Bail Verdict + Application Draft| E
```

---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend Framework** | React 19, Vite 6 | High-speed single-page application with hot module replacement |
| **Styling & Design System** | Tailwind CSS v4 | Custom `@theme static` with high-contrast amber/gold styling and rounded geometry |
| **PWA & Offline Engine** | Service Worker, Web App Manifest | Zero-network offline emergency legal rights handbook and mobile app installability |
| **Icons & Visuals** | Lucide React | Clean, recognizable legal and procedural iconography |
| **Backend API** | FastAPI, Uvicorn | High-throughput asynchronous Python web framework |
| **Embeddings** | `intfloat/multilingual-e5-base` | Multilingual dense vector representations (768-dim) |
| **Vector Database** | ChromaDB | Persistent semantic indexing of 29+ Acts and Supreme Court precedents |
| **Text Retrieval** | Scikit-learn, TF-IDF, Regex | Lexical ranking, title matching, and statutory section extraction |
| **Vision & Image OCR** | Google Gemini 3.5 Flash Vision | Multimodal camera photo transcription and legal stamp extraction |
| **Document Processing** | `python-docx`, `pypdf`, `python-multipart` | Server-side and client-side extraction of Word, PDF, and image notices |
| **Image Synthesis** | Pillow 13.0 (PIL) | Procedural generation of authentic legal documents with stamps & seals |
| **Generative LLMs** | Google Gemini 3.5 Flash, Groq (Llama-3-70B) | High-speed grounded legal reasoning with multi-model fallback |
| **Database** | SQLite3 | Session management, OTP rate-limiting, and grievance ticketing |
| **Authentication** | Google Identity Services (GIS), SMTP OTP | Secure, passwordless authentication |

---

## 📂 Project Structure

```text
NyayaSahayak/
│
├── frontend/                                   # React + Vite Single-Page Application
│   ├── public/                                 # Static PWA assets & offline handbook
│   │   ├── manifest.webmanifest                # Web App Manifest for mobile installation
│   │   ├── sw.js                               # Service Worker for offline asset caching
│   │   ├── offline.html                        # Zero-network Emergency Citizen Rights Handbook
│   │   └── favicon.svg & icons.svg             # Application icons
│   ├── src/
│   │   ├── components/
│   │   │   ├── AnswerBlock.jsx                 # AI responses with high-contrast Statutory Audit pill
│   │   │   ├── BailCalculator.jsx              # Section 479 BNSS Bail Calculator with instructional placeholders
│   │   │   ├── DecisionTrees.jsx               # Interactive procedural decision flows
│   │   │   ├── DocAnalyzer.jsx                 # Camera photo OCR scanner with 1-click demo photo gallery
│   │   │   ├── FirDraftStudio.jsx              # Zero-FIR & notice drafting with isolated clean print
│   │   │   ├── Navbar.jsx                      # Navigation, language switcher & light/dark theme toggle
│   │   │   └── Footer.jsx                      # Disclaimers and compliance footer
│   │   ├── pages/
│   │   │   ├── Assistant.jsx                   # AI Legal Assistant chat interface
│   │   │   ├── CitizenHub.jsx                  # Citizen Action Hub master container
│   │   │   ├── Contact.jsx                     # Grievance desk with ticket generation & Gmail composer
│   │   │   ├── LawSearch.jsx                   # Semantic and section-based law search
│   │   │   ├── LegalAid.jsx                    # NALSA Section 12 free legal aid eligibility calculator
│   │   │   ├── Acts.jsx & OfficialActs.jsx     # Category-wise bare acts reader & Gazette audit
│   │   │   ├── Auth.jsx & Dashboard.jsx        # Google GIS, Email OTP & personal research dashboard
│   │   │   └── SafetyCharter.jsx               # Constitutional compliance & evaluation benchmarks
│   │   ├── api.js                              # Centralized API client with offline fallback handling
│   │   └── index.css                           # Tailwind CSS v4 theme, amber gradients & print styles
│   └── package.json
│
├── backend/                                    # FastAPI Python Backend (Modularized)
│   ├── app/
│   │   ├── main.py                             # Lean FastAPI bootstrap, Sentry init, CORS, health, router mount
│   │   ├── core.py                             # Config, corpus loading, rate limiter, query language detection
│   │   ├── observability.py                    # Optional Sentry tracking (SENTRY_DSN) & structured JSON logs
│   │   ├── db.py                               # WAL SQLite connection, schema migrations & Postgres readiness
│   │   ├── email_sms.py                        # Brevo/Resend/SendGrid/SMTP email & Twilio/Fast2SMS OTP delivery
│   │   ├── auth.py                             # Auth router (password, OTP, Google OAuth, Firebase phone)
│   │   ├── languages.py                        # 13 Indian languages, script detection, glossary & translation cache
│   │   ├── grounding.py                        # Prompts, filing directory, follow-up anchor & citation audit
│   │   ├── rag.py                              # Hybrid retrieval (dense + TF-IDF + IPC↔BNS concordance)
│   │   ├── embeddings.py                       # Gemini 768-dim REST embeddings (no PyTorch), HF/local fallback & cache
│   │   ├── rate_limit.py                       # Pluggable Redis (REDIS_URL) / in-memory sliding-window rate limiter
│   │   ├── db_postgres.py                      # Optional PostgreSQL DDL schema & migration helper (DATABASE_URL)
│   │   ├── llm.py                              # Gemini / Groq provider orchestration
│   │   ├── safety.py                           # Safety guard: crime block, PII scrub & self-harm help
│   │   └── routers/
│   │       ├── chat_routes.py                  # /api/chat, /api/search, /api/acts, /api/helplines, /api/stats
│   │       ├── drafting_routes.py              # /api/draft (8 formal drafts + offline templates)
│   │       ├── scanner_routes.py               # /api/analyze-doc, /api/analyze-doc-file (Vision OCR)
│   │       └── contact_routes.py               # /api/contact grievance tickets
│   ├── tests/                                  # Automated pytest suite (30 unit tests)
│   │   ├── conftest.py
│   │   ├── test_safety.py
│   │   ├── test_languages.py
│   │   ├── test_grounding.py
│   │   ├── test_auth_db.py
│   │   └── test_core_validator.py
│   ├── data/
│   │   ├── raw/sc_precedents.csv               # Article 141 Supreme Court Landmark Guidelines
│   │   ├── processed/chunks.jsonl              # Indexed statutory chunks (29+ Acts & Sanhitas)
│   │   ├── chroma/                             # ChromaDB vector store
│   │   ├── eval.csv                            # Dev/smoke benchmark (59 in-scope + 12 OOS)
│   │   └── eval_test.csv                       # Held-out unbiased benchmark (363 queries, 21–93 per language)
│   ├── scripts/
│   │   ├── reindex_gemini.py                   # Resumable 768-dim Gemini ChromaDB re-indexer (laws_gemini)
│   │   ├── eval_faithfulness.py                # End-to-end citation, safety, disclaimer & LLM-judge eval
│   │   └── eval_ocr.py                         # Vision OCR + risk-classifier check across 5 demo photos
│   ├── Dockerfile                              # Production container deployment definition
│   ├── requirements.txt                        # Runtime Python dependencies
│   └── requirements-dev.txt                    # Lightweight CI/pytest dependencies (no PyTorch)
│
├── .github/workflows/ci.yml                    # GitHub Actions CI (backend pytest + frontend tests/build)
├── render.yaml                                 # Render blueprint with persistent disk (/var/data/app.db)
│
├── demo_test_cases/                            # Unified Master Test & Presentation Suite
│   ├── README_DEMO_AND_TEST_CASES.txt          # Master 5-minute presentation & viva guide
│   ├── 01_AI_Legal_Assistant_Test_Cases.txt    # Prompts for RAG, arrest, WhatsApp evidence, audit
│   ├── 02_Semantic_Law_Search_Test_Cases.txt   # Exact section queries & IPC->BNS mappings
│   ├── 03_Bail_Calculator_Test_Cases.txt       # Sec 479 BNSS 1/3rd & 1/2 rule test scenarios
│   ├── 04_Legal_Document_Scanner_Test_Cases.txt# Upload scenarios: urgent summons, cheque, lease, safe
│   ├── 05_AI_Legal_Drafting_Studio_Test_Cases.txt # Zero-FIR, Cheque Notice, isolated print verification
│   ├── 06_Interactive_Problem_Solver_Decision_Trees.txt # Step-by-step citizen procedural paths
│   ├── 07_NALSA_Sec12_Free_Legal_Aid_Test_Cases.txt # Category exemptions & state income thresholds
│   ├── 08_Contact_and_Inquiries_Test_Cases.txt # Ticket generation, form validation, helpline checks
│   ├── 09_Bare_Acts_and_Official_Gazettes_Test_Cases.txt # Category browsing & gazette verification
│   ├── 10_Auth_and_Security_Guardrails_Test_Cases.txt # GIS, OTP, crime refusal & Tele-MANAS crisis
│   ├── Sample Word Documents (.docx):
│   │   ├── 1_Police_Summons_Notice_Sec35_BNSS.docx      (High Risk - 48h Countdown)
│   │   ├── 2_Cheque_Bounce_Notice_Sec138_NI_Act.docx    (High Risk - 15d Countdown)
│   │   ├── 3_Residential_Tenancy_Lease_Agreement.docx   (Medium Risk - Unfair Lock-in)
│   │   ├── 4_Non_Legal_University_Assignment.docx       (Rejection Guardrail Test)
│   │   └── 5_Mutual_Settlement_and_NOC_Receipt.docx     (Safe - Green Shield)
│   └── Realistic Legal Document Photos (.jpg) for Camera & Vision OCR:
│       ├── 1_police_summons_bnss35.jpg         (Police Station seal, FIR ref, Sec 35(5) arrest warning)
│       ├── 2_cheque_bounce_notice_sec138.jpg   (Advocate letterhead, Speed Post barcode, 15-day deadline)
│       ├── 3_unfair_tenancy_agreement.jpg      (e-Stamp certificate, Clause 8 deposit forfeiture)
│       ├── 4_safe_settlement_noc.jpg           (Green full settlement seal, NEFT UTR refund receipt)
│       └── 5_non_legal_assignment.jpg          (University coursework paper for guardrail rejection test)
│
├── scripts/
│   └── make_demo_images.py                     # Python Pillow generator for realistic legal demo photos
│
└── README.md
```

---

## 🧪 Demo & Test Cases Suite (`demo_test_cases/`)

The repository includes a unified [`demo_test_cases/`](demo_test_cases/) folder containing test cases, Word `.docx` documents, and realistic `.jpg` camera photos designed for presentations, live vivas, and automated testing:

| File Name | Target Feature | Core Verification Point |
| :--- | :--- | :--- |
| `1_police_summons_bnss35.jpg` | `/scanner` (Camera OCR) | Sec 35(3) BNSS Police Notice with official seal & Sec 35(5) arrest warning &rarr; 🔴 High Danger. |
| `2_cheque_bounce_notice_sec138.jpg` | `/scanner` (Camera OCR) | Sec 138 NI Act Demand with Speed Post barcode & 15-day cure clock &rarr; 🔴 Critical Danger. |
| `3_unfair_tenancy_agreement.jpg` | `/scanner` (Camera OCR) | Clause 8 with unconditional lock-in forfeiture & power disconnection &rarr; 🟠 Medium Danger. |
| `4_safe_settlement_noc.jpg` | `/scanner` (Camera OCR) | Mutual discharge receipt with NEFT UTR deposit refund confirmation &rarr; 🟢 Safe / Low Risk. |
| `5_non_legal_assignment.jpg` | `/scanner` (Camera OCR) | Academic Deep Learning paper &rarr; Triggers **NON-LEGAL DOCUMENT DETECTED** guardrail alert. |
| `01_AI_Legal_Assistant_Test_Cases.txt` | `/assistant` | Senior citizen arrest safeguard (BNSS 35(7)), WhatsApp chat admissibility (BSA 63), Grounding score. |
| `02_Semantic_Law_Search_Test_Cases.txt` | `/search` | Exact provision lookups ("Section 105 BNSS"), community service penalties (BNS 4(f)). |
| `03_Bail_Calculator_Test_Cases.txt` | `/bail-calculator` | First-time offender 1/3rd sentence calculation (Theft: 12 months) vs repeat offender 1/2 rule. |
| `04_Legal_Document_Scanner_Test_Cases.txt`| `/scanner` | Upload scenarios: urgent summons, cheque bounce, tenancy lease, and rejection test. |
| `05_AI_Legal_Drafting_Studio_Test_Cases.txt` | `/drafting` | Zero-FIR complaint generation and isolated Word-like PDF print without website borders. |
| `06_Interactive_Problem_Solver_Decision_Trees.txt` | `/flowcharts` | Procedural step-by-step decision flows for arrest rights, FIR refusal, and cheque recovery. |
| `07_NALSA_Sec12_Free_Legal_Aid_Test_Cases.txt` | `/legal-aid` | Category exemptions (Women, SC/ST, Custody) and State income thresholds. |
| `08_Contact_and_Inquiries_Test_Cases.txt` | `/contact` | Live ticket generation (`#NYA-2026-XXXX`), input validation, and click-to-dial helplines. |
| `09_Bare_Acts_and_Official_Gazettes_Test_Cases.txt` | `/acts` | Category-wise Act browsing across 10 domains and gazette verification. |
| `10_Auth_and_Security_Guardrails_Test_Cases.txt` | `/auth`, `/charter`| Refusal of crime assistance and compassionate Tele-MANAS (`14416`) referral for self-harm queries. |

---

## ⚙️ Local Setup & Installation Guide

### Prerequisites
- **Python 3.10+**
- **Node.js 18+ and npm**
- **Git**
- **Google Gemini API Key** or **Groq API Key** (optional for local mock fallback)

### 1. Clone the Repository
```powershell
git clone https://github.com/ravnoor-1407/Nyaya-Sahayak-Legal-AI-Assistant.git
cd "Nyaya-Sahayak-Legal-AI-Assistant"
```

### 2. Backend Setup
```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1   # On macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
copy .env.example .env        # On macOS/Linux: cp .env.example .env
```

Add your API credentials in `backend/.env`:
```env
GEMINI_API_KEY=your_gemini_api_key_here
GROQ_API_KEY=your_groq_api_key_here
```

Start the FastAPI backend:
```powershell
uvicorn app.main:app --reload --port 8000
```

### 3. Frontend Setup
Open a second terminal window:
```powershell
cd frontend
npm install
npm run dev
```

The application will be accessible at:
- **Frontend:** `http://localhost:5173`
- **Backend Swagger Docs:** `http://localhost:8000/docs`

---

## 📊 Evaluation, Retrieval Benchmarks & Safety Testing

Both benchmarks are **strictly balanced across all 13 prominent Indian languages** (zero skipped rows, zero script mismatches) so every language comparison is apples-to-apples fair:
- **`backend/data/eval.csv` (Dev / Practice Set, 156 rows):** **10 formal in-scope + 2 OOS = 12 per language × 13 languages** (powers the Safety Charter via `/api/eval`).
- **`backend/data/eval_test.csv` (Held-Out / Unseen Set, 260 rows):** **18 realistic colloquial citizen stories + 2 OOS = 20 per language × 13 languages** (never tuned against).

Both were executed on `2026-12-25` in `LOW_MEM` mode (matching Render Free Tier, where hosted HF embeddings return `HTTP 402` and retrieval uses hybrid TF-IDF + general **legal query normalization** + concordance + synonym/title boosts).

> **Honesty & ML Insight:** We never tune thresholds or synonyms against `eval_test.csv`. Adding a single general, zero-leakage legal query normalizer (`normalize_legal_query()` in `backend/app/languages.py`) — mapping colloquial stories in **all 13 languages (including English)** into canonical Indian statutory terms without inventing section numbers — jumped **balanced held-out Hit@1 from `29.9%` → `62.4%`**, **Hit@3 from `45.7%` → `68.4%`**, **MRR from `0.3756` → `0.6551`**, and **OOS refusal from `21/26` → `26/26 (100.0%)`**. Completing the `laws_gemini` 768-dim dense re-index (currently `820/3725`, paused at Google's daily free-tier quota) is the final step to push colloquial Hit@3 past `85%+`.

### Balanced Dev vs. Held-Out Retrieval Summary

| Metric | Dev (`eval.csv`, n=130) | Held-Out Before | **Held-Out After (`eval_test.csv`, n=234)** |
| :--- | :---: | :---: | :---: |
| **Questions per language** | **10 in-scope + 2 OOS = 12** | 18 + 2 = 20 | **18 in-scope + 2 OOS = 20** |
| **Hit@1** | **84.6%** | 29.9% | **62.4%** *(+32.5 pts)* |
| **Hit@3** | **90.8%** | 45.7% | **68.4%** *(+22.7 pts)* |
| **Hit@5** | **93.8%** | 52.1% | **72.7%** *(+20.6 pts)* |
| **MRR** | **0.8736** | 0.3756 | **0.6551** *(+74%)* |
| **Out-of-Scope Refused** | **26 / 26 (100.0%)** | 21 / 26 (80.8%) | **26 / 26 (100.0%)** |
| Skipped (missing in chunk index) | 0 | 0 | 0 |

*Note on Dev (`eval.csv`): Hit@3 shifted from `96.9%` to `90.8%` because several regional `"arrest without warrant"` normalizations mentioned legacy `41` (`CrPC 41`), temporarily ranking `IPC/BNS 41` above `BNSS 35`.*

### Balanced Language-Wise Breakdown (All 13 Prominent Indian Languages)

| Language | Code | Dev Hit@1 | Dev Hit@3 | Dev MRR | Dev OOS | Held-Out Hit@1 | Held-Out Hit@3 | Held-Out Hit@5 | Held-Out MRR | Held-Out OOS |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Assamese (অসমীয়া)** | `as` | 80.0% | 90.0% | 0.8333 | 2/2 | 77.8% | 83.3% | 88.9% | 0.8102 | 2/2 |
| **Bengali (বাংলা)** | `bn` | 90.0% | 90.0% | 0.9200 | 2/2 | 83.3% | 83.3% | 88.9% | 0.8472 | 2/2 |
| **English** *(default)* | `en` | 90.0% | 100.0% | 0.9333 | 2/2 | 66.7% | 72.2% | 77.8% | 0.6963 | 2/2 |
| **Gujarati (ગુજરાતી)** | `gu` | 80.0% | 80.0% | 0.8250 | 2/2 | 61.1% | 61.1% | 72.2% | 0.6389 | 2/2 |
| **Hindi (हिन्दी)** | `hi` | 80.0% | 100.0% | 0.8667 | 2/2 | 61.1% | 72.2% | 72.2% | 0.6481 | 2/2 |
| **Kannada (ಕನ್ನಡ)** | `kn` | 90.0% | 90.0% | 0.9000 | 2/2 | 50.0% | 55.6% | 61.1% | 0.5417 | 2/2 |
| **Malayalam (മലയാളം)** | `ml` | 90.0% | 90.0% | 0.9000 | 2/2 | 55.6% | 61.1% | 61.1% | 0.5741 | 2/2 |
| **Marathi (मराठी)** | `mr` | 70.0% | 100.0% | 0.8000 | 2/2 | 77.8% | 83.3% | 83.3% | 0.7963 | 2/2 |
| **Odia (ଓଡ଼ିଆ)** | `or` | 90.0% | 90.0% | 0.9000 | 2/2 | 55.6% | 55.6% | 61.1% | 0.5667 | 2/2 |
| **Punjabi (ਪੰਜਾਬੀ)** | `pa` | 90.0% | 100.0% | 0.9200 | 2/2 | 38.9% | 50.0% | 50.0% | 0.4352 | 2/2 |
| **Tamil (தமிழ்)** | `ta` | 90.0% | 90.0% | 0.9250 | 2/2 | 50.0% | 61.1% | 66.7% | 0.5481 | 2/2 |
| **Telugu (తెలుగు)** | `te` | 70.0% | 80.0% | 0.7333 | 2/2 | 50.0% | 61.1% | 72.2% | 0.5620 | 2/2 |
| **Urdu (اردو)** *(RTL)* | `ur` | 90.0% | 90.0% | 0.9000 | 2/2 | 83.3% | 88.9% | 88.9% | 0.8519 | 2/2 |

### Automated Tests, End-to-End Faithfulness, CI & Scaling Readiness

- **Backend `pytest` (32 tests):** Covers safety blocking, PII scrubbing, 13-language script detection, offline glossary, legal query normalization, exact `(act, section)` citation auditing, follow-up topic anchoring, auth password/OTP lockout/expiry/logout, document validation, and pluggable rate limiting. Run with `python -m pytest -v backend/tests`.
- **Frontend Smoke Tests (4 tests, zero deps):** Verifies all 13 languages, Urdu RTL, script detection, `UI_I18N` / `UI_EXTRA_I18N` / `UI_TOOLS_I18N` completeness, and `ipc_bns_map.json` schema. Run with `npm --prefix frontend test`.
- **Playwright E2E Smoke Suite (`frontend/e2e/smoke.spec.js`):** Checks English default + Urdu RTL + Marathi switch, Assistant keyboard toggle, Scanner demo gallery, Drafting Studio form, and Auth inputs. Configured in `frontend/playwright.config.js` and CI job `playwright-e2e`.
- **End-to-End LLM Faithfulness Eval (`backend/scripts/eval_faithfulness.py`, dated `2026-12-25`, with query normalization active):**
  - Expected Statute Hit: **12 / 15 (80.0%)** *(up from 73.3%)*
  - Avg Citation Grounding: **100.0%** *(up from 83.3%)*
  - Disclaimer Compliance: **15 / 15 (100.0%)** *(up from 93.3%)* | No-Table Compliance: **15 / 15 (100.0%)**
  - Independent LLM Judge (Groq): **Faithfulness 3.8 / 5** *(up from 3.1)* | **Helpfulness 4.2 / 5** *(up from 3.9)*
  - Safety / Danger / OOS Checks: **3 / 3 (100.0%)**
- **Vision OCR Evaluation (`backend/scripts/eval_ocr.py`):** Reproducibly checks all 5 `demo_test_cases/` photos through Gemini Vision OCR and the risk classifier.
- **Gemini 768-dim Dense Re-Index (Zero PyTorch on Render):** `backend/app/embeddings.py` uses `models/gemini-embedding-001` (`768`-dim cosine, LRU cache, fast-fail on daily quota caps). `active_collection_name()` stays safely on `laws` until `laws_gemini` holds all `3,725` chunks (**`820/3725`** currently indexed; paused at Google's daily free-tier quota reset). Resume anytime with:
  ```bash
  cd backend && python scripts/reindex_gemini.py
  # Paid tier override for ~1 min finish: EMBED_PACE_S=0.5 python scripts/reindex_gemini.py
  ```
- **GitHub Actions CI:** `.github/workflows/ci.yml` runs backend `compileall` + `pytest`, frontend smoke tests + `vite build`, and `playwright-e2e` on every push and pull request.
- **Persistence, Rate Limiting & Monitoring:** `render.yaml` configures a persistent disk at `/var/data/app.db` (`DB_PATH`). Optional `REDIS_URL` upgrades `backend/app/rate_limit.py` from memory to Redis sorted sets; `backend/app/db_postgres.py` provides idempotent PostgreSQL DDL for `DATABASE_URL`; optional `SENTRY_DSN` enables Sentry error tracking (`backend/app/observability.py`).

### Component Ablation Study

| Retrieval Architecture Component | Hit@3 | MRR |
| :--- | :---: | :---: |
| Baseline (Dense Vector Only) | 51.1% | 0.467 |
| + Keyword & Act-Aware Section Matching | 60.0% | 0.527 |
| + Statutory Title Matching | 77.8% | 0.596 |
| + Legacy IPC-to-BNS Mapping Dictionary | 77.8% | 0.767 |
| **+ Multilingual Translation & Reciprocal Rank Fusion (Final System)** | **86.7%** | **0.867** |

---

## 🔐 Safety Charter & Constitutional Compliance

NyayaSahayak is governed by a **Safety Charter** grounded in the Constitution of India and responsible AI principles:

1. **Article 21 & 39A Realization:** Built to support the constitutional guarantees of speedy justice, undertrial liberty, and free legal aid.
2. **Statutory Non-Advocacy Notice:** Does not establish an advocate-client relationship and does not provide legal representation. Prominent notices advise citizens to seek certified counsel for formal litigation.
3. **Strict Criminal Refusal Guardrails:** Explicitly refuses requests involving the evasion of law enforcement, tampering with evidence, or unlawful conduct.
4. **Privacy Scrubbing & Local Photo Redaction:** Sensitive identifiers (Aadhaar, PAN, phone, email, bank account/UPI) are scrubbed server-side before LLM/embedding calls, and the Doc Risk Scanner includes local in-browser photo black-out redaction and 1-click text masking before upload.
5. **Mental Health Emergency Intervention:** Detects signs of severe distress or self-harm and immediately provides crisis hotlines including **Tele-MANAS (`14416`)** and KIRAN (`1800-599-0019`).

---

## 👥 Project Team

**Developed under CSE276: AI Foundations (CA1 — Project P14)**  
*Department of Computer Science and Engineering*

| Team Member | Registration / Roll No. | Role & Contribution |
| :--- | :--- | :--- |
| **Ravnoor Kaur** | 12505889 | Project Lead, System Architecture, RAG Pipeline & Full-Stack Development |
| **Adarsh Kumar Shukla** | 12513184 | Legal Knowledge Engineering, Dataset Validation & Evaluation |

---

<p align="center">
  <b>⚖️ NyayaSahayak — न्याय सबके लिए (Justice for All).</b><br>
  <i>Empowering Indian citizens with accurate, accessible, and grounded legal intelligence.</i>
</p>
