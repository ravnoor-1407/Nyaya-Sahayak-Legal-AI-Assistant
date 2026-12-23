import { lazy, Suspense, useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import {
  BookOpen, ChevronDown, CheckCircle2, Sparkles, HeartHandshake,
  FileText, Scale, Search, GitFork, ArrowLeftRight, Clock, Briefcase, Shield
} from "lucide-react";
import { useLang } from "../LangContext";
const FirDraftStudio = lazy(() => import("../components/FirDraftStudio"));
const BailCalculator = lazy(() => import("../components/BailCalculator"));
const DocAnalyzer = lazy(() => import("../components/DocAnalyzer"));
const DecisionTrees = lazy(() => import("../components/DecisionTrees"));
const LawConverter = lazy(() => import("../components/LawConverter"));
const LimitationCalculator = lazy(() => import("../components/LimitationCalculator"));
const CaseTracker = lazy(() => import("../components/CaseTracker"));
const EmergencyCard = lazy(() => import("../components/EmergencyCard"));

const BOOKS = [
  {
    id: "arrest", tone: "var(--c-rose)",
    cat: ["Criminal law and fundamental rights", "आपराधिक कानून और मौलिक अधिकार", "ਅਪਰਾਧਿਕ ਕਾਨੂੰਨ ਅਤੇ ਮੌਲਿਕ ਅਧਿਕਾਰ"],
    law: "Constitution of India (Articles 21 and 22) | Bharatiya Nagarik Suraksha Sanhita, 2023",
    title: ["Arrest rights and police interaction guide", "गिरफ्तारी के अधिकार और पुलिस से व्यवहार मार्गदर्शिका", "ਗ੍ਰਿਫ਼ਤਾਰੀ ਦੇ ਅਧਿਕਾਰ ਅਤੇ ਪੁਲਿਸ ਨਾਲ ਵਿਹਾਰ ਗਾਈਡ"],
    desc: ["Critical constitutional rights you have during questioning and arrest.", "पूछताछ और गिरफ्तारी के दौरान आपके महत्वपूर्ण संवैधानिक अधिकार।", "ਪੁੱਛਗਿੱਛ ਅਤੇ ਗ੍ਰਿਫ਼ਤਾਰੀ ਦੌਰਾਨ ਤੁਹਾਡੇ ਮਹੱਤਵਪੂਰਨ ਸੰਵਿਧਾਨਕ ਅਧਿਕਾਰ।"],
    rights: [
      ["Right to be told the grounds of arrest (Article 22(1); BNSS s.47).", "गिरफ्तारी के आधार बताए जाने का अधिकार (अनुच्छेद 22(1); बीएनएसएस धारा 47)।", "ਗ੍ਰਿਫ਼ਤਾਰੀ ਦੇ ਆਧਾਰ ਦੱਸੇ ਜਾਣ ਦਾ ਅਧਿਕਾਰ (ਅਨੁਛੇਦ 22(1); ਬੀਐਨਐਸਐਸ ਧਾਰਾ 47)।"],
      ["Right to consult and be defended by a lawyer of your choice (Article 22(1)).", "अपनी पसंद के वकील से परामर्श और बचाव का अधिकार (अनुच्छेद 22(1))।", "ਆਪਣੀ ਪਸੰਦ ਦੇ ਵਕੀਲ ਨਾਲ ਸਲਾਹ ਅਤੇ ਬਚਾਅ ਦਾ ਅਧਿਕਾਰ (ਅਨੁਛੇਦ 22(1))।"],
      ["Must be produced before a Magistrate within 24 hours, excluding travel time (Article 22(2); BNSS s.58).", "यात्रा का समय छोड़कर 24 घंटे में मजिस्ट्रेट के सामने पेश करना ज़रूरी (अनुच्छेद 22(2); बीएनएसएस धारा 58)।", "ਸਫ਼ਰ ਦਾ ਸਮਾਂ ਛੱਡ ਕੇ 24 ਘੰਟਿਆਂ ਵਿੱਚ ਮੈਜਿਸਟ੍ਰੇਟ ਸਾਹਮਣੇ ਪੇਸ਼ ਕਰਨਾ ਜ਼ਰੂਰੀ (ਅਨੁਛੇਦ 22(2); ਬੀਐਨਐਸਐਸ ਧਾਰਾ 58)।"],
      ["Right to have a family member or friend told of the arrest (BNSS s.48).", "परिवार के सदस्य या मित्र को गिरफ्तारी की सूचना दिए जाने का अधिकार (बीएनएसएस धारा 48)।", "ਪਰਿਵਾਰ ਦੇ ਮੈਂਬਰ ਜਾਂ ਮਿੱਤਰ ਨੂੰ ਗ੍ਰਿਫ਼ਤਾਰੀ ਦੀ ਸੂਚਨਾ ਦਿੱਤੇ ਜਾਣ ਦਾ ਅਧਿਕਾਰ (ਬੀਐਨਐਸਐਸ ਧਾਰਾ 48)।"],
      ["Right to free legal aid if you cannot afford a lawyer (Article 39A).", "वकील का खर्च न उठा सकने पर निःशुल्क विधिक सहायता का अधिकार (अनुच्छेद 39A)।", "ਵਕੀਲ ਦਾ ਖਰਚਾ ਨਾ ਝੱਲ ਸਕਣ 'ਤੇ ਮੁਫ਼ਤ ਕਾਨੂੰਨੀ ਸਹਾਇਤਾ ਦਾ ਅਧਿਕਾਰ (ਅਨੁਛੇਦ 39A)।"],
    ],
    steps: [
      ["Stay calm and do not resist, even if you think the arrest is wrong.", "शांत रहें और विरोध न करें, भले ही आपको गिरफ्तारी गलत लगे।", "ਸ਼ਾਂਤ ਰਹੋ ਅਤੇ ਵਿਰੋਧ ਨਾ ਕਰੋ, ਭਾਵੇਂ ਤੁਹਾਨੂੰ ਗ੍ਰਿਫ਼ਤਾਰੀ ਗਲਤ ਲੱਗੇ।"],
      ["Ask for the reason and note the names and badges of the officers.", "कारण पूछिए और अधिकारियों के नाम व बैज नोट कीजिए।", "ਕਾਰਨ ਪੁੱਛੋ ਅਤੇ ਅਧਿਕਾਰੀਆਂ ਦੇ ਨਾਮ ਤੇ ਬੈਜ ਨੋਟ ਕਰੋ।"],
      ["Ask for a lawyer, or call 15100 for a free one.", "वकील माँगिए, या निःशुल्क वकील के लिए 15100 पर कॉल करें।", "ਵਕੀਲ ਮੰਗੋ, ਜਾਂ ਮੁਫ਼ਤ ਵਕੀਲ ਲਈ 15100 'ਤੇ ਕਾਲ ਕਰੋ।"],
      ["Ask the police to inform a relative, and tell the Magistrate about any injury or ill-treatment.", "पुलिस से किसी रिश्तेदार को सूचित करने को कहिए, और चोट या दुर्व्यवहार हो तो मजिस्ट्रेट को बताइए।", "ਪੁਲਿਸ ਨੂੰ ਕਿਸੇ ਰਿਸ਼ਤੇਦਾਰ ਨੂੰ ਦੱਸਣ ਲਈ ਕਹੋ, ਅਤੇ ਸੱਟ ਜਾਂ ਮਾੜੇ ਵਿਹਾਰ ਬਾਰੇ ਮੈਜਿਸਟ੍ਰੇਟ ਨੂੰ ਦੱਸੋ।"],
    ],
    ask: ["What are my rights if police arrest me?", "पुलिस गिरफ्तार करे तो मेरे क्या अधिकार हैं?", "ਪੁਲਿਸ ਗ੍ਰਿਫ਼ਤਾਰ ਕਰੇ ਤਾਂ ਮੇਰੇ ਕੀ ਅਧਿਕਾਰ ਹਨ?"],
  },
  {
    id: "fir", tone: "var(--c-blue)",
    cat: ["FIR and police complaints", "एफआईआर और पुलिस शिकायत", "ਐਫ਼ਆਈਆਰ ਅਤੇ ਪੁਲਿਸ ਸ਼ਿਕਾਇਤ"],
    law: "Bharatiya Nagarik Suraksha Sanhita, 2023 (Section 173)",
    title: ["How to file an FIR, and what if police refuse", "एफआईआर कैसे दर्ज करें और पुलिस मना करे तो क्या करें", "ਐਫ਼ਆਈਆਰ ਕਿਵੇਂ ਦਰਜ ਕਰੀਏ ਅਤੇ ਪੁਲਿਸ ਇਨਕਾਰ ਕਰੇ ਤਾਂ ਕੀ ਕਰੀਏ"],
    desc: ["Registering a complaint, Zero FIR and remedies when a station refuses.", "शिकायत दर्ज कराना, ज़ीरो एफआईआर और थाना मना करे तो उपाय।", "ਸ਼ਿਕਾਇਤ ਦਰਜ ਕਰਵਾਉਣਾ, ਜ਼ੀਰੋ ਐਫ਼ਆਈਆਰ ਅਤੇ ਥਾਣਾ ਇਨਕਾਰ ਕਰੇ ਤਾਂ ਉਪਾਅ।"],
    rights: [
      ["For a cognizable offence, you can report at any police station (Zero FIR).", "संज्ञेय अपराध की सूचना आप किसी भी थाने में दे सकते हैं (ज़ीरो एफआईआर)।", "ਸੰਗਿਆਨਯੋਗ ਅਪਰਾਧ ਦੀ ਸੂਚਨਾ ਤੁਸੀਂ ਕਿਸੇ ਵੀ ਥਾਣੇ ਵਿੱਚ ਦੇ ਸਕਦੇ ਹੋ (ਜ਼ੀਰੋ ਐਫ਼ਆਈਆਰ)।"],
      ["Information can be given orally or electronically, and must be read back to you.", "सूचना मौखिक या इलेक्ट्रॉनिक रूप से दी जा सकती है, और आपको पढ़कर सुनाई जानी चाहिए।", "ਸੂਚਨਾ ਮੌਖਿਕ ਜਾਂ ਇਲੈਕਟ੍ਰਾਨਿਕ ਰੂਪ ਵਿੱਚ ਦਿੱਤੀ ਜਾ ਸਕਦੀ ਹੈ, ਅਤੇ ਤੁਹਾਨੂੰ ਪੜ੍ਹ ਕੇ ਸੁਣਾਈ ਜਾਣੀ ਚਾਹੀਦੀ ਹੈ।"],
      ["You are entitled to a free copy of the FIR.", "एफआईआर की मुफ़्त प्रति पाना आपका अधिकार है।", "ਐਫ਼ਆਈਆਰ ਦੀ ਮੁਫ਼ਤ ਕਾਪੀ ਲੈਣਾ ਤੁਹਾਡਾ ਅਧਿਕਾਰ ਹੈ।"],
      ["If the station refuses, you can send the substance of the information to the Superintendent of Police.", "थाना मना करे तो सूचना का सार पुलिस अधीक्षक को भेज सकते हैं।", "ਥਾਣਾ ਇਨਕਾਰ ਕਰੇ ਤਾਂ ਸੂਚਨਾ ਦਾ ਸਾਰ ਪੁਲਿਸ ਕਪਤਾਨ ਨੂੰ ਭੇਜ ਸਕਦੇ ਹੋ।"],
    ],
    steps: [
      ["Go to the nearest police station and say what happened, when, where and who was involved.", "नज़दीकी थाने जाइए और बताइए कि क्या, कब, कहाँ हुआ और कौन शामिल था।", "ਨੇੜਲੇ ਥਾਣੇ ਜਾਓ ਅਤੇ ਦੱਸੋ ਕਿ ਕੀ, ਕਦੋਂ, ਕਿੱਥੇ ਹੋਇਆ ਅਤੇ ਕੌਣ ਸ਼ਾਮਲ ਸੀ।"],
      ["Read the written report carefully before you sign.", "हस्ताक्षर से पहले लिखी रिपोर्ट ध्यान से पढ़िए।", "ਦਸਤਖ਼ਤ ਤੋਂ ਪਹਿਲਾਂ ਲਿਖੀ ਰਿਪੋਰਟ ਧਿਆਨ ਨਾਲ ਪੜ੍ਹੋ।"],
      ["Take your free copy and note the FIR number.", "अपनी मुफ़्त प्रति लीजिए और एफआईआर संख्या लिख लीजिए।", "ਆਪਣੀ ਮੁਫ਼ਤ ਕਾਪੀ ਲਓ ਅਤੇ ਐਫ਼ਆਈਆਰ ਨੰਬਰ ਲਿਖ ਲਓ।"],
      ["If refused, send your complaint in writing to the Superintendent of Police, or approach a Magistrate.", "मना करने पर लिखित शिकायत पुलिस अधीक्षक को भेजिए, या मजिस्ट्रेट के पास जाइए।", "ਇਨਕਾਰ ਕਰਨ 'ਤੇ ਲਿਖਤੀ ਸ਼ਿਕਾਇਤ ਪੁਲਿਸ ਕਪਤਾਨ ਨੂੰ ਭੇਜੋ, ਜਾਂ ਮੈਜਿਸਟ੍ਰੇਟ ਕੋਲ ਜਾਓ।"],
    ],
    ask: ["What steps should I take if a police station refuses to register my FIR?", "थाना एफआईआर दर्ज करने से मना करे तो मैं क्या करूँ?", "ਥਾਣਾ ਐਫ਼ਆਈਆਰ ਦਰਜ ਕਰਨ ਤੋਂ ਇਨਕਾਰ ਕਰੇ ਤਾਂ ਮੈਂ ਕੀ ਕਰਾਂ?"],
  },
  {
    id: "aid", tone: "var(--c-green)",
    cat: ["Legal aid and access to justice", "विधिक सहायता और न्याय तक पहुँच", "ਕਾਨੂੰਨੀ ਸਹਾਇਤਾ ਅਤੇ ਨਿਆਂ ਤੱਕ ਪਹੁੰਚ"],
    law: "Legal Services Authorities Act, 1987 (Act No. 39 of 1987) | Article 39A",
    title: ["How to get a free government lawyer", "सरकारी निःशुल्क वकील कैसे पाएँ", "ਸਰਕਾਰੀ ਮੁਫ਼ਤ ਵਕੀਲ ਕਿਵੇਂ ਲਈਏ"],
    desc: ["The procedure to access free representation and court-fee exemption through NALSA.", "नालसा के ज़रिए निःशुल्क प्रतिनिधित्व और अदालती शुल्क छूट पाने की प्रक्रिया।", "ਨਾਲਸਾ ਰਾਹੀਂ ਮੁਫ਼ਤ ਪ੍ਰਤੀਨਿਧਤਾ ਅਤੇ ਅਦਾਲਤੀ ਫੀਸ ਛੋਟ ਲੈਣ ਦੀ ਪ੍ਰਕਿਰਿਆ।"],
    rights: [
      ["Section 12 lists who qualifies, including women, children, SC/ST members and persons in custody.", "धारा 12 में पात्र लोग बताए गए हैं, जैसे महिलाएँ, बच्चे, अनुसूचित जाति/जनजाति के सदस्य और हिरासत में व्यक्ति।", "ਧਾਰਾ 12 ਵਿੱਚ ਯੋਗ ਲੋਕ ਦੱਸੇ ਗਏ ਹਨ, ਜਿਵੇਂ ਔਰਤਾਂ, ਬੱਚੇ, ਅਨੁਸੂਚਿਤ ਜਾਤੀ/ਜਨਜਾਤੀ ਦੇ ਮੈਂਬਰ ਅਤੇ ਹਿਰਾਸਤ ਵਿੱਚ ਵਿਅਕਤੀ।"],
      ["A panel lawyer is paid by the State, not by you.", "पैनल वकील का भुगतान राज्य करता है, आप नहीं।", "ਪੈਨਲ ਵਕੀਲ ਦਾ ਭੁਗਤਾਨ ਰਾਜ ਕਰਦਾ ਹੈ, ਤੁਸੀਂ ਨਹੀਂ।"],
      ["Court fees and other charges can be waived.", "अदालती शुल्क और अन्य खर्च माफ़ हो सकते हैं।", "ਅਦਾਲਤੀ ਫੀਸ ਅਤੇ ਹੋਰ ਖਰਚੇ ਮਾਫ਼ ਹੋ ਸਕਦੇ ਹਨ।"],
      ["Others qualify if their income is below the limit set by their State.", "अन्य लोग तब पात्र हैं जब उनकी आय राज्य द्वारा तय सीमा से कम हो।", "ਹੋਰ ਲੋਕ ਯੋਗ ਹਨ ਜੇ ਉਨ੍ਹਾਂ ਦੀ ਆਮਦਨ ਰਾਜ ਦੁਆਰਾ ਤੈਅ ਸੀਮਾ ਤੋਂ ਘੱਟ ਹੋਵੇ।"],
    ],
    steps: [
      ["Call 15100 or visit your District Legal Services Authority (DLSA) or Taluk Legal Services Committee.", "15100 पर कॉल करें या अपने ज़िला विधिक सेवा प्राधिकरण (डीएलएसए) या तालुक विधिक सेवा समिति जाएँ।", "15100 'ਤੇ ਕਾਲ ਕਰੋ ਜਾਂ ਆਪਣੇ ਜ਼ਿਲ੍ਹਾ ਕਾਨੂੰਨੀ ਸੇਵਾਵਾਂ ਅਥਾਰਟੀ (ਡੀਐਲਐਸਏ) ਜਾਂ ਤਾਲੁਕਾ ਕਮੇਟੀ ਜਾਓ।"],
      ["Carry an ID and proof of your category, such as a caste, disability or income certificate.", "पहचान पत्र और अपनी श्रेणी का प्रमाण (जाति, दिव्यांगता या आय प्रमाण पत्र) साथ रखिए।", "ਪਛਾਣ ਪੱਤਰ ਅਤੇ ਆਪਣੀ ਸ਼੍ਰੇਣੀ ਦਾ ਸਬੂਤ (ਜਾਤੀ, ਅਪੰਗਤਾ ਜਾਂ ਆਮਦਨ ਸਰਟੀਫਿਕੇਟ) ਨਾਲ ਰੱਖੋ।"],
      ["Submit the application. You can also apply online through the NALSA website.", "आवेदन जमा कीजिए। आप नालसा की वेबसाइट से ऑनलाइन भी आवेदन कर सकते हैं।", "ਅਰਜ਼ੀ ਜਮ੍ਹਾਂ ਕਰੋ। ਤੁਸੀਂ ਨਾਲਸਾ ਦੀ ਵੈੱਬਸਾਈਟ ਰਾਹੀਂ ਆਨਲਾਈਨ ਵੀ ਅਰਜ਼ੀ ਦੇ ਸਕਦੇ ਹੋ।"],
      ["A panel lawyer is assigned to your case.", "आपके मामले के लिए पैनल वकील नियुक्त किया जाता है।", "ਤੁਹਾਡੇ ਮਾਮਲੇ ਲਈ ਪੈਨਲ ਵਕੀਲ ਨਿਯੁਕਤ ਕੀਤਾ ਜਾਂਦਾ ਹੈ।"],
    ],
    ask: ["Who is eligible for a free government advocate under Section 12?", "धारा 12 के तहत निःशुल्क सरकारी वकील के लिए कौन पात्र है?", "ਧਾਰਾ 12 ਅਧੀਨ ਮੁਫ਼ਤ ਸਰਕਾਰੀ ਵਕੀਲ ਲਈ ਕੌਣ ਯੋਗ ਹੈ?"],
  },
  {
    id: "rti", tone: "var(--c-gold)",
    cat: ["Transparency and citizen governance", "पारदर्शिता और नागरिक शासन", "ਪਾਰਦਰਸ਼ਤਾ ਅਤੇ ਨਾਗਰਿਕ ਸ਼ਾਸਨ"],
    law: "The Right to Information Act, 2005 (Act No. 22 of 2005)",
    title: ["How to file an RTI application", "आरटीआई आवेदन कैसे करें", "ਆਰਟੀਆਈ ਅਰਜ਼ੀ ਕਿਵੇਂ ਕਰੀਏ"],
    desc: ["Ask a public authority for information, and appeal if you do not get it.", "सरकारी निकाय से जानकारी माँगिए, और न मिले तो अपील कीजिए।", "ਸਰਕਾਰੀ ਸੰਸਥਾ ਤੋਂ ਜਾਣਕਾਰੀ ਮੰਗੋ, ਅਤੇ ਨਾ ਮਿਲੇ ਤਾਂ ਅਪੀਲ ਕਰੋ।"],
    rights: [
      ["Every citizen can request information from a public authority.", "हर नागरिक सरकारी निकाय से जानकारी माँग सकता है।", "ਹਰ ਨਾਗਰਿਕ ਸਰਕਾਰੀ ਸੰਸਥਾ ਤੋਂ ਜਾਣਕਾਰੀ ਮੰਗ ਸਕਦਾ ਹੈ।"],
      ["The reply is due within 30 days (48 hours if life or liberty is involved).", "उत्तर 30 दिन में मिलना चाहिए (जीवन या स्वतंत्रता का मामला हो तो 48 घंटे)।", "ਜਵਾਬ 30 ਦਿਨਾਂ ਵਿੱਚ ਮਿਲਣਾ ਚਾਹੀਦਾ ਹੈ (ਜੀਵਨ ਜਾਂ ਆਜ਼ਾਦੀ ਦਾ ਮਾਮਲਾ ਹੋਵੇ ਤਾਂ 48 ਘੰਟੇ)।"],
      ["Applicants below the poverty line pay no fee.", "गरीबी रेखा से नीचे के आवेदकों से कोई शुल्क नहीं लिया जाता।", "ਗਰੀਬੀ ਰੇਖਾ ਤੋਂ ਹੇਠਾਂ ਵਾਲੇ ਬਿਨੈਕਾਰਾਂ ਤੋਂ ਕੋਈ ਫੀਸ ਨਹੀਂ ਲਈ ਜਾਂਦੀ।"],
      ["You can appeal if you get no reply or are not satisfied.", "उत्तर न मिले या संतुष्टि न हो तो आप अपील कर सकते हैं।", "ਜਵਾਬ ਨਾ ਮਿਲੇ ਜਾਂ ਸੰਤੁਸ਼ਟੀ ਨਾ ਹੋਵੇ ਤਾਂ ਤੁਸੀਂ ਅਪੀਲ ਕਰ ਸਕਦੇ ਹੋ।"],
    ],
    steps: [
      ["Address the Public Information Officer (PIO) of the department that holds the information.", "जिस विभाग के पास जानकारी है, उसके जन सूचना अधिकारी (PIO) को संबोधित कीजिए।", "ਜਿਸ ਵਿਭਾਗ ਕੋਲ ਜਾਣਕਾਰੀ ਹੈ, ਉਸਦੇ ਜਨ ਸੂਚਨਾ ਅਧਿਕਾਰੀ (PIO) ਨੂੰ ਸੰਬੋਧਨ ਕਰੋ।"],
      ["Write clear, specific questions and pay the application fee (Rs 10 for central bodies).", "स्पष्ट, विशिष्ट प्रश्न लिखिए और आवेदन शुल्क दीजिए (केंद्रीय निकायों के लिए 10 रुपये)।", "ਸਪੱਸ਼ਟ, ਖਾਸ ਸਵਾਲ ਲਿਖੋ ਅਤੇ ਅਰਜ਼ੀ ਫੀਸ ਦਿਓ (ਕੇਂਦਰੀ ਸੰਸਥਾਵਾਂ ਲਈ 10 ਰੁਪਏ)।"],
      ["Central departments accept applications online at rtionline.gov.in.", "केंद्रीय विभाग rtionline.gov.in पर ऑनलाइन आवेदन लेते हैं।", "ਕੇਂਦਰੀ ਵਿਭਾਗ rtionline.gov.in 'ਤੇ ਆਨਲਾਈਨ ਅਰਜ਼ੀ ਲੈਂਦੇ ਹਨ।"],
      ["No reply or unhappy? File a first appeal within 30 days, then a second appeal to the Information Commission.", "उत्तर न मिले या असंतुष्ट हों? 30 दिन में प्रथम अपील करें, फिर सूचना आयोग में द्वितीय अपील।", "ਜਵਾਬ ਨਾ ਮਿਲੇ ਜਾਂ ਅਸੰਤੁਸ਼ਟ ਹੋ? 30 ਦਿਨਾਂ ਵਿੱਚ ਪਹਿਲੀ ਅਪੀਲ ਕਰੋ, ਫਿਰ ਸੂਚਨਾ ਕਮਿਸ਼ਨ ਕੋਲ ਦੂਜੀ ਅਪੀਲ।"],
    ],
    ask: ["What is the maximum time for an officer to respond under the RTI Act?", "आरटीआई एक्ट में अधिकारी को उत्तर देने की अधिकतम समय सीमा क्या है?", "ਆਰਟੀਆਈ ਐਕਟ ਵਿੱਚ ਅਧਿਕਾਰੀ ਨੂੰ ਜਵਾਬ ਦੇਣ ਦੀ ਵੱਧ ਤੋਂ ਵੱਧ ਸਮਾਂ ਸੀਮਾ ਕੀ ਹੈ?"],
  },
  {
    id: "consumer", tone: "var(--c-purple)",
    cat: ["Consumer rights", "उपभोक्ता अधिकार", "ਖਪਤਕਾਰ ਅਧਿਕਾਰ"],
    law: "Consumer Protection Act, 2019 (Act No. 35 of 2019)",
    title: ["How to file a consumer complaint", "उपभोक्ता शिकायत कैसे दर्ज करें", "ਖਪਤਕਾਰ ਸ਼ਿਕਾਇਤ ਕਿਵੇਂ ਦਰਜ ਕਰੀਏ"],
    desc: ["From keeping proof to filing online with the Consumer Commission.", "सबूत सँभालने से लेकर उपभोक्ता आयोग में ऑनलाइन शिकायत तक।", "ਸਬੂਤ ਸੰਭਾਲਣ ਤੋਂ ਲੈ ਕੇ ਖਪਤਕਾਰ ਕਮਿਸ਼ਨ ਵਿੱਚ ਆਨਲਾਈਨ ਸ਼ਿਕਾਇਤ ਤੱਕ।"],
    rights: [
      ["You can seek a refund, repair, replacement or compensation for defective goods or deficient service.", "खराब सामान या कमी वाली सेवा पर रिफंड, मरम्मत, बदलाव या मुआवज़ा माँग सकते हैं।", "ਖ਼ਰਾਬ ਸਮਾਨ ਜਾਂ ਘਟੀਆ ਸੇਵਾ 'ਤੇ ਰਿਫੰਡ, ਮੁਰੰਮਤ, ਬਦਲੀ ਜਾਂ ਮੁਆਵਜ਼ਾ ਮੰਗ ਸਕਦੇ ਹੋ।"],
      ["Misleading advertisements and unfair trade practices can be challenged.", "भ्रामक विज्ञापनों और अनुचित व्यापार प्रथाओं को चुनौती दी जा सकती है।", "ਗੁੰਮਰਾਹਕੁਨ ਇਸ਼ਤਿਹਾਰਾਂ ਅਤੇ ਅਣਉਚਿਤ ਵਪਾਰਕ ਤਰੀਕਿਆਂ ਨੂੰ ਚੁਣੌਤੀ ਦਿੱਤੀ ਜਾ ਸਕਦੀ ਹੈ।"],
      ["A complaint is generally filed within two years of the problem arising.", "आमतौर पर समस्या होने के दो साल के भीतर शिकायत दर्ज करनी होती है।", "ਆਮ ਤੌਰ 'ਤੇ ਸਮੱਸਿਆ ਹੋਣ ਦੇ ਦੋ ਸਾਲਾਂ ਵਿੱਚ ਸ਼ਿਕਾਇਤ ਦਰਜ ਕਰਨੀ ਹੁੰਦੀ ਹੈ।"],
    ],
    steps: [
      ["Keep the bill, warranty card, photos and messages as proof.", "बिल, वारंटी कार्ड, फ़ोटो और संदेश सबूत के तौर पर रखिए।", "ਬਿੱਲ, ਵਾਰੰਟੀ ਕਾਰਡ, ਫੋਟੋਆਂ ਅਤੇ ਸੁਨੇਹੇ ਸਬੂਤ ਵਜੋਂ ਰੱਖੋ।"],
      ["Send a written notice to the seller or service provider giving them a chance to fix it.", "विक्रेता या सेवा प्रदाता को लिखित नोटिस देकर सुधार का मौक़ा दीजिए।", "ਵੇਚਣ ਵਾਲੇ ਨੂੰ ਲਿਖਤੀ ਨੋਟਿਸ ਦੇ ਕੇ ਠੀਕ ਕਰਨ ਦਾ ਮੌਕਾ ਦਿਓ।"],
      ["Still unresolved? File online at e-jagriti.gov.in with the District Commission.", "बात न बने? e-jagriti.gov.in पर ज़िला आयोग में ऑनलाइन शिकायत दर्ज कीजिए।", "ਮਸਲਾ ਹੱਲ ਨਾ ਹੋਵੇ? e-jagriti.gov.in 'ਤੇ ਜ਼ਿਲ੍ਹਾ ਕਮਿਸ਼ਨ ਕੋਲ ਆਨਲਾਈਨ ਸ਼ਿਕਾਇਤ ਦਰਜ ਕਰੋ।"],
    ],
    ask: ["How do I file a case in the Consumer Forum?", "उपभोक्ता फोरम में केस कैसे दर्ज करें?", "ਖਪਤਕਾਰ ਫੋਰਮ ਵਿੱਚ ਕੇਸ ਕਿਵੇਂ ਦਰਜ ਕਰੀਏ?"],
  },
  {
    id: "cyber", tone: "var(--c-blue)",
    cat: ["Cyber crime and financial fraud", "साइबर अपराध और वित्तीय धोखाधड़ी", "ਸਾਈਬਰ ਅਪਰਾਧ ਅਤੇ ਵਿੱਤੀ ਧੋਖਾਧੜੀ"],
    law: "Information Technology Act, 2000 | Bharatiya Nyaya Sanhita, 2023",
    title: ["Online financial fraud recovery steps", "ऑनलाइन वित्तीय धोखाधड़ी से बचाव के कदम", "ਆਨਲਾਈਨ ਵਿੱਤੀ ਧੋਖਾਧੜੀ ਤੋਂ ਬਚਾਅ"],
    desc: ["Golden hour reporting to freeze fraudulent bank transfers.", "धोखाधड़ी वाले बैंक ट्रांसफर रोकने के लिए पहले घंटों में रिपोर्टिंग।", "ਧੋਖੇਬਾਜ਼ੀ ਵਾਲੇ ਬੈਂਕ ਤਬਾਦਲੇ ਰੋਕਣ ਲਈ ਪਹਿਲੇ ਘੰਟਿਆਂ ਵਿੱਚ ਰਿਪੋਰਟਿੰਗ।"],
    rights: [
      ["Immediate reporting to 1930 alerts the bank nodal officers to freeze recipient accounts.", "1930 पर तुरंत सूचना देने से बैंक नोडल अधिकारी सतर्क होकर लाभार्थी खाता फ़्रीज़ करते हैं।", "1930 'ਤੇ ਤੁਰੰਤ ਸੂਚਨਾ ਦੇਣ ਨਾਲ ਬੈਂਕ ਅਧਿਕਾਰੀ ਖਾਤਾ ਫ੍ਰੀਜ਼ ਕਰਦੇ ਹਨ।"],
      ["RBI guidelines limit customer liability if unauthorized transactions are reported within 3 days.", "3 दिन में अनधिकृत लेनदेन की सूचना देने पर आरबीआई दिशानिर्देश ग्राहक की देनदारी सीमित करते हैं।", "3 ਦਿਨਾਂ ਵਿੱਚ ਸੂਚਨਾ ਦੇਣ 'ਤੇ ਆਰਬੀਆਈ ਗਾਹਕ ਦੀ ਦੇਣਦਾਰੀ ਸੀਮਤ ਕਰਦਾ ਹੈ।"],
    ],
    steps: [
      ["Call 1930 at once. The sooner you report, the better the chance of freezing the transfer.", "तुरंत 1930 पर कॉल करें। जितनी जल्दी शिकायत, पैसा रुकने की संभावना उतनी बेहतर।", "ਤੁਰੰਤ 1930 'ਤੇ ਕਾਲ ਕਰੋ। ਜਿੰਨੀ ਜਲਦੀ ਸ਼ਿਕਾਇਤ, ਪੈਸਾ ਰੁਕਣ ਦੀ ਸੰਭਾਵਨਾ ਓਨੀ ਬਿਹਤਰ।"],
      ["Tell your bank to block the card or account and note the complaint number.", "बैंक से कार्ड या खाता ब्लॉक कराइए और शिकायत संख्या लिख लीजिए।", "ਬੈਂਕ ਨੂੰ ਕਾਰਡ ਜਾਂ ਖਾਤਾ ਬਲਾਕ ਕਰਨ ਲਈ ਕਹੋ ਅਤੇ ਸ਼ਿਕਾਇਤ ਨੰਬਰ ਲਿਖ ਲਓ।"],
      ["File a report at cybercrime.gov.in with screenshots, transaction IDs and phone numbers.", "cybercrime.gov.in पर स्क्रीनशॉट, लेनदेन आईडी और फ़ोन नंबर के साथ शिकायत दर्ज कीजिए।", "cybercrime.gov.in 'ਤੇ ਸਕ੍ਰੀਨਸ਼ਾਟ, ਲੈਣ-ਦੇਣ ਆਈਡੀ ਅਤੇ ਫ਼ੋਨ ਨੰਬਰਾਂ ਨਾਲ ਸ਼ਿਕਾਇਤ ਦਰਜ ਕਰੋ।"],
    ],
    ask: ["What should I do if I lose money in an online fraud?", "ऑनलाइन धोखाधड़ी में पैसा गँवाने पर क्या करूँ?", "ਆਨਲਾਈਨ ਧੋਖਾਧੜੀ ਵਿੱਚ ਪੈਸੇ ਗੁਆਉਣ 'ਤੇ ਕੀ ਕਰਾਂ?"],
  },
  {
    id: "cheque", tone: "var(--c-rose)",
    cat: ["Commercial and banking", "वाणिज्यिक और बैंकिंग", "ਵਪਾਰਕ ਅਤੇ ਬੈਂਕਿੰਗ"],
    law: "Negotiable Instruments Act, 1881 (Sections 138 & 142)",
    title: ["Cheque bounce notice & timeline guide", "चेक बाउंस नोटिस और समय-सीमा मार्गदर्शिका", "ਚੈੱਕ ਬਾਊਂਸ ਨੋਟਿਸ ਅਤੇ ਸਮਾਂ-ਸੀਮਾ ਗਾਈਡ"],
    desc: ["Strict statutory deadlines after a cheque is returned unpaid.", "चेक बाउंस होने के बाद अनिवार्य कानूनी समय-सीमाएँ और कदम।", "ਚੈੱਕ ਬਾਊਂਸ ਹੋਣ ਤੋਂ ਬਾਅਦ ਲਾਜ਼ਮੀ ਕਾਨੂੰਨੀ ਸਮਾਂ-ਸੀਮਾਵਾਂ।"],
    rights: [
      ["The cheque must be presented within its 3-month validity period.", "चेक उसकी 3 महीने की वैधता अवधि के भीतर बैंक में प्रस्तुत होना चाहिए।", "ਚੈੱਕ 3 ਮਹੀਨਿਆਂ ਦੀ ਵੈਧਤਾ ਦੇ ਅੰਦਰ ਪੇਸ਼ ਹੋਣਾ ਚਾਹੀਦਾ ਹੈ।"],
      ["Payee must send a written demand notice within 30 days of receiving the bank return memo.", "बैंक रिटर्न मेमो मिलने के 30 दिन के भीतर लिखित मांग नोटिस भेजना ज़रूरी है।", "ਬੈਂਕ ਰਿਟਰਨ ਮੈਮੋ ਦੇ 30 ਦਿਨਾਂ ਵਿੱਚ ਲਿਖਤੀ ਨੋਟਿਸ ਭੇਜਣਾ ਜ਼ਰੂਰੀ ਹੈ।"],
      ["The drawer gets 15 days from receipt of notice to make payment before any offence arises.", "नोटिस मिलने के बाद भुगतान करने के लिए 15 दिन का समय मिलता है।", "ਨੋਟਿਸ ਮਿਲਣ ਤੋਂ ਬਾਅਦ ਭੁਗਤਾਨ ਲਈ 15 ਦਿਨ ਮਿਲਦੇ ਹਨ।"],
      ["Under Dashrath Rupsingh Rathod / Sec 142(2), jurisdiction lies where the payee maintains their account.", "धारा 142(2) के अनुसार केस वहाँ दायर होता है जहाँ प्राप्तकर्ता का बैंक खाता है।", "ਧਾਰਾ 142(2) ਅਨੁਸਾਰ ਕੇਸ ਉੱਥੇ ਹੁੰਦਾ ਹੈ ਜਿੱਥੇ ਪ੍ਰਾਪਤਕਰਤਾ ਦਾ ਬੈਂਕ ਖਾਤਾ ਹੈ।"],
    ],
    steps: [
      ["Preserve the original dishonoured cheque, bank return memo, and proof of debt/invoice.", "असली चेक, बैंक रिटर्न मेमो और लेन-देन का प्रमाण सुरक्षित रखें।", "ਅਸਲ ਚੈੱਕ, ਰਿਟਰਨ ਮੈਮੋ ਅਤੇ ਕਰਜ਼ੇ ਦਾ ਸਬੂਤ ਸੰਭਾਲ ਕੇ ਰੱਖੋ।"],
      ["Send a 15-day statutory notice via Registered AD / Speed Post within 30 days (use our AI Drafting Studio).", "30 दिन में स्पीड पोस्ट से 15-दिवसीय नोटिस भेजें (ड्राफ्टिंग स्टूडियो का उपयोग करें)।", "30 ਦਿਨਾਂ ਵਿੱਚ ਸਪੀਡ ਪੋਸਟ ਰਾਹੀਂ 15-ਦਿਨਾਂ ਦਾ ਨੋਟਿਸ ਭੇਜੋ।"],
      ["If unpaid after 15 days, file a complaint before the Judicial Magistrate within the next 30 days.", "15 दिन बाद भी भुगतान न होने पर अगले 30 दिन के भीतर मजिस्ट्रेट कोर्ट में शिकायत दर्ज करें।", "15 ਦਿਨਾਂ ਬਾਅਦ ਵੀ ਪੈਸੇ ਨਾ ਮਿਲਣ 'ਤੇ ਅਗਲੇ 30 ਦਿਨਾਂ ਵਿੱਚ ਅਦਾਲਤ ਵਿੱਚ ਕੇਸ ਕਰੋ।"],
    ],
    ask: ["What is the exact timeline to file a Section 138 cheque bounce case?", "धारा 138 चेक बाउंस केस की सही समय-सीमा क्या है?", "ਧਾਰਾ 138 ਚੈੱਕ ਬਾਊਂਸ ਕੇਸ ਦੀ ਸਹੀ ਸਮਾਂ-ਸੀਮਾ ਕੀ ਹੈ?"],
  },
  {
    id: "rent", tone: "var(--c-gold)",
    cat: ["Housing and tenancy", "आवास और किरायेदारी", "ਰਿਹਾਇਸ਼ ਅਤੇ ਕਿਰਾਏਦਾਰੀ"],
    law: "State Rent Control Acts | Indian Contract Act, 1872",
    title: ["Rent, security deposit & illegal eviction guide", "किराया, सिक्योरिटी डिपॉजिट और अवैध बेदखली गाइड", "ਕਿਰਾਇਆ, ਸਕਿਓਰਿਟੀ ਡਿਪਾਜ਼ਿਟ ਅਤੇ ਬੇਦਖਲੀ ਗਾਈਡ"],
    desc: ["Protecting tenants and landlords with written agreements and fair notice.", "लिखित अनुबंध, उचित नोटिस और डिपॉजिट वापसी के नियम।", "ਲਿਖਤੀ ਇਕਰਾਰਨਾਮੇ, ਨੋਟਿਸ ਅਤੇ ਡਿਪਾਜ਼ਿਟ ਵਾਪਸੀ ਦੇ ਨਿਯਮ।"],
    rights: [
      ["A landlord cannot lock you out or disconnect electricity/water without a court order.", "मकान मालिक बिना अदालत आदेश के ताला नहीं लगा सकता या बिजली-पानी नहीं काट सकता।", "ਮਕਾਨ ਮਾਲਕ ਬਿਨਾਂ ਅਦਾਲਤੀ ਹੁਕਮ ਦੇ ਤਾਲਾ ਜਾਂ ਬਿਜਲੀ-ਪਾਣੀ ਨਹੀਂ ਕੱਟ ਸਕਦਾ।"],
      ["Refundable security deposits can only be reduced for actual, documented damage beyond normal wear and tear.", "सिक्योरिटी डिपॉजिट से केवल सामान्य टूट-फूट से अधिक प्रमाणित नुकसान ही काटा जा सकता है।", "ਸਕਿਓਰਿਟੀ ਡਿਪਾਜ਼ਿਟ ਤੋਂ ਸਿਰਫ਼ ਸਾਬਤ ਹੋਏ ਨੁਕਸਾਨ ਦੀ ਰਕਮ ਹੀ ਕੱਟੀ ਜਾ ਸਕਦੀ ਹੈ।"],
      ["Written rent receipts and a signed agreement protect both tenant and owner.", "लिखित किराया रसीद और हस्ताक्षरित अनुबंध दोनों पक्षों की सुरक्षा करते हैं।", "ਲਿਖਤੀ ਕਿਰਾਏ ਦੀ ਰਸੀਦ ਅਤੇ ਇਕਰਾਰਨਾਮਾ ਦੋਵਾਂ ਧਿਰਾਂ ਨੂੰ ਸੁਰੱਖਿਅਤ ਰੱਖਦਾ ਹੈ।"],
    ],
    steps: [
      ["Always document move-in and move-out condition with dated photos and videos.", "घर में आने और खाली करने समय की तारीख वाली फोटो व वीडियो सुरक्षित रखें।", "ਘਰ ਵਿੱਚ ਆਉਣ ਅਤੇ ਛੱਡਣ ਵੇਲੇ ਦੀਆਂ ਫੋਟੋਆਂ ਤੇ ਵੀਡੀਓ ਰੱਖੋ।"],
      ["If deposit is withheld, send a 15-day written demand notice via Speed Post.", "डिपॉजिट रोके जाने पर स्पीड पोस्ट से 15-दिवसीय लिखित नोटिस भेजें।", "ਡਿਪਾਜ਼ਿਟ ਰੋਕਣ 'ਤੇ ਸਪੀਡ ਪੋਸਟ ਰਾਹੀਂ 15-ਦਿਨਾਂ ਦਾ ਨੋਟਿਸ ਭੇਜੋ।"],
      ["For forceful lock-out, call 112 immediately and approach the Rent Authority / Civil Court.", "ज़बरन ताला लगाने पर तुरंत 112 पर कॉल करें और रेंट अथॉरिटी / सिविल कोर्ट जाएँ।", "ਜ਼ਬਰਦਸਤੀ ਤਾਲਾ ਲਾਉਣ 'ਤੇ 112 'ਤੇ ਕਾਲ ਕਰੋ ਅਤੇ ਰੈਂਟ ਅਥਾਰਟੀ ਜਾਓ।"],
    ],
    ask: ["Can a landlord keep my security deposit or cut electricity without a court order?", "क्या मकान मालिक बिना अदालत आदेश के डिपॉजिट रोक सकता है या बिजली काट सकता है?", "ਕੀ ਮਕਾਨ ਮਾਲਕ ਬਿਨਾਂ ਅਦਾਲਤੀ ਹੁਕਮ ਦੇ ਡਿਪਾਜ਼ਿਟ ਰੋਕ ਸਕਦਾ ਹੈ ਜਾਂ ਬਿਜਲੀ ਕੱਟ ਸਕਦਾ ਹੈ?"],
  },
  {
    id: "dv", tone: "var(--c-purple)",
    cat: ["Women & family protection", "महिला और परिवार सुरक्षा", "ਮਹਿਲਾ ਅਤੇ ਪਰਿਵਾਰ ਸੁਰੱਖਿਆ"],
    law: "Protection of Women from Domestic Violence Act, 2005",
    title: ["Domestic violence protection & rights guide", "घरेलू हिंसा सुरक्षा और कानूनी अधिकार गाइड", "ਘਰੇਲੂ ਹਿੰਸਾ ਸੁਰੱਖਿਆ ਅਤੇ ਅਧਿਕਾਰ ਗਾਈਡ"],
    desc: ["Emergency help, right to live in the shared household, and free legal aid.", "तत्काल मदद, साझा घर में रहने का अधिकार और मुफ्त सरकारी वकील।", "ਤੁਰੰਤ ਮਦਦ, ਸਾਂਝੇ ਘਰ ਵਿੱਚ ਰਹਿਣ ਦਾ ਅਧਿਕਾਰ ਅਤੇ ਮੁਫ਼ਤ ਵਕੀਲ।"],
    rights: [
      ["Covers physical, verbal, emotional, sexual, and economic abuse.", "इसमें शारीरिक, मौखिक, मानसिक, यौन और आर्थिक प्रताड़ना शामिल है।", "ਇਸ ਵਿੱਚ ਸਰੀਰਕ, ਮਾਨਸਿਕ ਅਤੇ ਆਰਥਿਕ ਸ਼ੋਸ਼ਣ ਸ਼ਾਮਲ ਹੈ।"],
      ["Right to reside in the shared household — cannot be thrown out unlawfully (Sec 17).", "साझा घर में रहने का अधिकार — गैरकानूनी रूप से बाहर नहीं निकाला जा सकता (धारा 17)।", "ਸਾਂਝੇ ਘਰ ਵਿੱਚ ਰਹਿਣ ਦਾ ਅਧਿਕਾਰ (ਧਾਰਾ 17)।"],
      ["Eligible for free legal representation regardless of income (Sec 12(c) LSA Act).", "आय की परवाह किए बिना मुफ्त सरकारी वकील का अधिकार (धारा 12(c))।", "ਆਮਦਨ ਦੇ ਬਿਨਾਂ ਮੁਫ਼ਤ ਸਰਕਾਰੀ ਵਕੀਲ ਦਾ ਅਧਿਕਾਰ।"],
    ],
    steps: [
      ["In immediate danger, call 112 or the 24×7 Women Helpline 181.", "तत्काल खतरे में तुरंत 112 या 24×7 महिला हेल्पलाइन 181 पर कॉल करें।", "ਤੁਰੰਤ ਖਤਰੇ ਵਿੱਚ 112 ਜਾਂ ਮਹਿਲਾ ਹੈਲਪਲਾਈਨ 181 'ਤੇ ਕਾਲ ਕਰੋ।"],
      ["Visit a One Stop Centre (Sakhi) or District Protection Officer to record a Domestic Incident Report (DIR).", "सखी सेंटर या संरक्षण अधिकारी के पास घरेलू घटना रिपोर्ट (DIR) दर्ज कराएँ।", "ਸਖੀ ਸੈਂਟਰ ਜਾਂ ਪ੍ਰੋਟੈਕਸ਼ਨ ਅਫ਼ਸਰ ਕੋਲ DIR ਦਰਜ ਕਰਵਾਓ।"],
      ["Request Protection, Residence, and Maintenance orders before the Judicial Magistrate.", "मजिस्ट्रेट के समक्ष सुरक्षा, आवास और गुजारा भत्ता आदेश मांगें।", "ਮੈਜਿਸਟ੍ਰੇਟ ਅੱਗੇ ਸੁਰੱਖਿਆ, ਰਿਹਾਇਸ਼ ਅਤੇ ਗੁਜ਼ਾਰਾ ਭੱਤਾ ਮੰਗੋ।"],
    ],
    ask: ["What protection and residence rights does a woman have under the Domestic Violence Act 2005?", "घरेलू हिंसा अधिनियम 2005 में महिला को कौन से सुरक्षा और आवास अधिकार मिलते हैं?", "ਘਰੇਲੂ ਹਿੰਸਾ ਐਕਟ 2005 ਤਹਿਤ ਔਰਤ ਦੇ ਕੀ ਅਧਿਕਾਰ ਹਨ?"],
  },
  {
    id: "traffic", tone: "var(--c-green)",
    cat: ["Traffic & Lok Adalat", "ट्रैफिक और लोक अदालत", "ਟ੍ਰੈਫਿਕ ਅਤੇ ਲੋਕ ਅਦਾਲਤ"],
    law: "Motor Vehicles Act, 1988 | Legal Services Authorities Act, 1987",
    title: ["Traffic e-Challan & Lok Adalat settlement guide", "ट्रैफिक ई-चालान और लोक अदालत निपटारा गाइड", "ਟ੍ਰੈਫਿਕ ਈ-ਚਲਾਨ ਅਤੇ ਲੋਕ ਅਦਾਲਤ ਗਾਈਡ"],
    desc: ["How to verify, dispute, or settle pending challans in National Lok Adalat.", "लंबित चालान जांचने, गलत चालान का विरोध करने और लोक अदालत में निपटारे की प्रक्रिया।", "ਚਲਾਨ ਜਾਂਚਣ, ਗਲਤ ਚਲਾਨ ਚੁਣੌਤੀ ਦੇਣ ਅਤੇ ਲੋਕ ਅਦਾਲਤ ਵਿੱਚ ਨਿਪਟਾਰੇ ਦੀ ਵਿਧੀ।"],
    rights: [
      ["Digital documents in DigiLocker and mParivahan are legally valid across India (MV Rules).", "डिजीलॉकर और एम-परिवहन के डिजिटल दस्तावेज़ पूरे भारत में कानूनी रूप से मान्य हैं।", "DigiLocker ਅਤੇ mParivahan ਦੇ ਡਿਜੀਟਲ ਦਸਤਾਵੇਜ਼ ਕਾਨੂੰਨੀ ਤੌਰ 'ਤੇ ਵੈਧ ਹਨ।"],
      ["You may contest a wrongful e-challan online via the Parivahan grievance portal or virtual court.", "गलत ई-चालान को परिवहन शिकायत पोर्टल या वर्चुअल कोर्ट में चुनौती दी जा सकती है।", "ਗਲਤ ਈ-ਚਲਾਨ ਨੂੰ ਪੋਰਟਲ ਜਾਂ ਵਰਚੁਅਲ ਕੋਰਟ ਵਿੱਚ ਚੁਣੌਤੀ ਦਿੱਤੀ ਜਾ ਸਕਦੀ ਹੈ।"],
      ["Pending compoundable challans can often be settled faster with reduced fines at National Lok Adalat.", "राष्ट्रीय लोक अदालत में लंबित चालानों का तेज़ी और कम जुर्माने के साथ निपटारा हो सकता है।", "ਨੈਸ਼ਨਲ ਲੋਕ ਅਦਾਲਤ ਵਿੱਚ ਲੰਬਿਤ ਚਲਾਨਾਂ ਦਾ ਤੇਜ਼ੀ ਨਾਲ ਨਿਪਟਾਰਾ ਹੋ ਸਕਦਾ ਹੈ।"],
    ],
    steps: [
      ["Check pending challans officially only on echallan.parivahan.gov.in (beware of fake SMS links!).", "चालान केवल echallan.parivahan.gov.in पर जाँचें (फर्जी SMS लिंक से बचें!)।", "ਚਲਾਨ ਸਿਰਫ਼ echallan.parivahan.gov.in 'ਤੇ ਜਾਂਚੋ (ਫਰਜ਼ੀ ਲਿੰਕਾਂ ਤੋਂ ਬਚੋ!)।"],
      ["Raise a written grievance with photo/date proof if the challan shows a wrong vehicle or location.", "गलत वाहन या स्थान होने पर फोटो प्रमाण सहित ऑनलाइन शिकायत दर्ज करें।", "ਗਲਤ ਗੱਡੀ ਜਾਂ ਥਾਂ ਹੋਣ 'ਤੇ ਫੋਟੋ ਸਬੂਤ ਨਾਲ ਸ਼ਿਕਾਇਤ ਕਰੋ।"],
      ["Track upcoming National Lok Adalat dates on nalsa.gov.in to settle compoundable traffic challans.", "लोक अदालत की तारीखें nalsa.gov.in पर देखें और चालान निपटाएँ।", "ਲੋਕ ਅਦਾਲਤ ਦੀਆਂ ਤਰੀਕਾਂ nalsa.gov.in 'ਤੇ ਵੇਖੋ।"],
    ],
    ask: ["Are DigiLocker driving licences valid and how do I dispute a wrong traffic e-challan?", "क्या डिजीलॉकर लाइसेंस मान्य है और गलत ई-चालान कैसे चुनौती दें?", "ਕੀ DigiLocker ਲਾਇਸੈਂਸ ਵੈਧ ਹੈ ਅਤੇ ਗਲਤ ਈ-ਚਲਾਨ ਕਿਵੇਂ ਚੁਣੌਤੀ ਦੇਈਏ?"],
  },
];

export default function CitizenHub({ defaultTab = "handbooks" }) {
  const { tr } = useLang();
  const nav = useNavigate();
  const location = useLocation();

  // Detect active tab from prop or route
  const getInitialTab = () => {
    if (location.pathname === "/drafting") return "drafting";
    if (location.pathname === "/bail-calculator") return "bail";
    if (location.pathname === "/scanner") return "scanner";
    if (location.pathname === "/flowcharts") return "flowcharts";
    if (location.pathname === "/converter") return "converter";
    if (location.pathname === "/deadlines") return "limitation";
    if (location.pathname === "/cases") return "cases";
    if (location.pathname === "/rights-card") return "card";
    return defaultTab || "handbooks";
  };

  const [activeTab, setActiveTab] = useState(getInitialTab());
  const [open, setOpen] = useState(null);

  useEffect(() => {
    setActiveTab(getInitialTab());
  }, [location.pathname, defaultTab]);

  const tabs = [
    { id: "handbooks", icon: BookOpen, label: tr("Rights Handbooks", "अधिकार मार्गदर्शिकाएँ", "ਅਧਿਕਾਰ ਗਾਈਡਾਂ", "हक्क मार्गदर्शिका", "অধিকার নির্দেশিকা"), tone: "var(--c-gold)" },
    { id: "drafting", icon: FileText, label: tr("AI Drafting Studio", "प्रारूपण स्टूडियो", "ਡਰਾਫਟਿੰਗ ਸਟੂਡੀਓ", "AI मसुदा स्टुडिओ", "AI খসড়া স্টুডিও"), tone: "var(--c-rose)" },
    { id: "bail", icon: Scale, label: tr("Sec 479 Bail Calculator", "जमानत कैलकुलेटर", "ਜ਼ਮਾਨਤ ਕੈਲਕੁਲੇਟਰ", "जामीन कॅल्क्युलेटर", "জামিন ক্যালকুলেটর"), tone: "var(--c-blue)" },
    { id: "scanner", icon: Search, label: tr("Doc Risk Scanner", "दस्तावेज़ स्कैनर", "ਦਸਤਾਵੇਜ਼ ਸਕੈਨਰ", "दस्तऐवज स्कॅनर", "নথি স্ক্যানার"), tone: "var(--c-purple)" },
    { id: "flowcharts", icon: GitFork, label: tr("Decision Trees", "निर्णय वृक्ष", "ਫੈਸਲਾ ਰੁੱਖ", "निर्णय तक्ता", "সিদ্ধান্ত গাছ"), tone: "#10b981" },
    { id: "converter", icon: ArrowLeftRight, label: tr("IPC↔BNS Converter", "कानून कन्वर्टर", "ਕਾਨੂੰਨ ਕਨਵਰਟਰ", "IPC↔BNS कन्व्हर्टर", "IPC↔BNS রূপান্তর"), tone: "var(--c-blue)" },
    { id: "limitation", icon: Clock, label: tr("Deadline Calculator", "समय-सीमा कैलकुलेटर", "ਸਮਾਂ-ਸੀਮਾ ਕੈਲਕੁਲੇਟਰ", "मुदत कॅल्क्युलेटर", "সময়সীমা ক্যালকুলেটর"), tone: "var(--c-gold)" },
    { id: "cases", icon: Briefcase, label: tr("Case Locker", "केस लॉकर", "ਕੇਸ ਲਾਕਰ", "केस लॉकर", "কেস লকার"), tone: "#10b981" },
    { id: "card", icon: Shield, label: tr("Rights Pocket Card", "अधिकार कार्ड", "ਅਧਿਕਾਰ ਕਾਰਡ", "हक्क कार्ड", "অধিকার কার্ড"), tone: "var(--c-rose)" },
  ];

  return (
    <div className="space-y-6">
      {/* Top Hero Banner */}
      <section className="hero-bg card card-accent card-raised px-5 py-8 sm:px-10">
        <span className="tone-badge rise" style={{ "--tone": "var(--c-gold)" }}>
          <Sparkles size={12} />
          {tr("Interactive Citizen Empowerment Tools", "इंटरैक्टिव नागरिक सशक्तिकरण उपकरण", "ਇੰਟਰਐਕਟਿਵ ਨਾਗਰਿਕ ਸੰਦ")}
        </span>
        <h1 className="rise mt-3 text-3xl font-bold sm:text-4xl" style={{ animationDelay: "60ms" }}>
          {tr("Citizen Legal Action Hub", "नागरिक कानूनी कार्य केंद्र", "ਨਾਗਰਿਕ ਕਾਨੂੰਨੀ ਐਕਸ਼ਨ ਹੱਬ")}
        </h1>
        <p className="rise mt-2 max-w-2xl text-muted text-sm sm:text-base" style={{ animationDelay: "120ms" }}>
          {tr(
            "Draft police complaints, calculate mandatory undertrial bail under Section 479 BNSS, scan legal notices, and navigate procedural rights.",
            "पुलिस शिकायत तैयार करें, धारा 479 बीएनएसएस के तहत जमानत की गणना करें, नोटिस स्कैन करें और अपने अधिकारों को समझें।",
            "ਪੁਲਿਸ ਸ਼ਿਕਾਇਤਾਂ ਤਿਆਰ ਕਰੋ, ਧਾਰਾ 479 ਅਧੀਨ ਜ਼ਮਾਨਤ ਦੀ ਗਣਨਾ ਕਰੋ ਅਤੇ ਕਾਨੂੰਨੀ ਨੋਟਿਸ ਸਕੈਨ ਕਰੋ।"
          )}
        </p>

        {/* Navigation Tabs Bar */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 mt-6 border-t border-line/60 pt-5 no-scrollbar">
          {tabs.map((t) => {
            const Icon = t.icon;
            const isSel = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs whitespace-nowrap transition-all border ${
                  isSel
                    ? "tab-active bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600 text-slate-950 border-amber-600 font-black shadow-md ring-2 ring-amber-400/40"
                    : "bg-surface text-ink hover:text-ink hover:bg-surface-2 border-line font-bold"
                }`}
                style={isSel ? { color: "#0f172a", backgroundColor: "#f59e0b" } : undefined}
              >
                <Icon size={15} className={`shrink-0 ${isSel ? "text-slate-950" : "text-ink/70"}`} style={isSel ? { color: "#0f172a" } : undefined} />
                <span className={isSel ? "font-black tracking-tight" : "text-ink font-bold"} style={isSel ? { color: "#0f172a" } : undefined}>{t.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      <Suspense fallback={<div className="card p-8 text-center text-sm text-muted">{tr("Loading tool…", "लोड हो रहा है…", "ਲੋਡ ਹੋ ਰਿਹਾ ਹੈ…")}</div>}>
        {activeTab === "drafting" && <FirDraftStudio />}
        {activeTab === "bail" && <BailCalculator />}
        {activeTab === "scanner" && <DocAnalyzer />}
        {activeTab === "flowcharts" && <DecisionTrees />}
        {activeTab === "converter" && <LawConverter />}
        {activeTab === "limitation" && <LimitationCalculator />}
        {activeTab === "cases" && <CaseTracker />}
        {activeTab === "card" && <EmergencyCard />}
      </Suspense>

      {/* Tab 5: Original Legal Handbooks */}
      {activeTab === "handbooks" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between pb-2">
            <span className="text-xs uppercase tracking-wider font-bold text-muted">
              {tr("Core Civic Rights Guides", "प्रमुख नागरिक अधिकार मार्गदर्शिकाएँ", "ਮੁੱਖ ਨਾਗਰਿਕ ਅਧਿਕਾਰ ਗਾਈਡਾਂ")}
            </span>
            <span className="text-xs text-muted">
              {tr("10 Verified Handbooks", "10 सत्यापित पुस्तिकाएँ", "10 ਪ੍ਰਮਾਣਿਤ ਗਾਈਡਾਂ")}
            </span>
          </div>

          {BOOKS.map((b, i) => {
            const isOpen = open === b.id;
            return (
              <article
                key={b.id}
                className={"card acc zoom-hover-sm rise " + (isOpen ? "acc-open" : "")}
                style={{ "--tone": b.tone, animationDelay: i * 70 + "ms" }}
              >
                <button
                  type="button"
                  className="acc-head"
                  aria-expanded={isOpen}
                  aria-controls={"hb-" + b.id}
                  onClick={() => setOpen(isOpen ? null : b.id)}
                >
                  <span className="min-w-0 flex-1">
                    <span className="tone-badge">{tr(...b.cat)}</span>
                    <span className="mono-line mt-2 block">{b.law}</span>
                    <span className={"font-display mt-1 block text-xl font-bold " + (isOpen ? "text-accent" : "")}>
                      {tr(...b.title)}
                    </span>
                    <span className="mt-1 block text-sm text-muted">{tr(...b.desc)}</span>
                  </span>
                  <span className="acc-chev">
                    <ChevronDown size={18} />
                  </span>
                </button>

                <div id={"hb-" + b.id} className={"acc-body " + (isOpen ? "open" : "")}>
                  <div>
                    <div className="acc-inner">
                      {b.rights.length > 0 && (
                        <>
                          <h3 className="eyebrow flex items-center gap-1.5">
                            <CheckCircle2 size={13} />
                            {tr("Your legal rights under the law", "कानून के तहत आपके अधिकार", "ਕਾਨੂੰਨ ਅਧੀਨ ਤੁਹਾਡੇ ਅਧਿਕਾਰ")}
                          </h3>
                          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                            {b.rights.map((r, k) => (
                              <div key={k} className="check-item">
                                <CheckCircle2 size={16} className="mt-0.5 shrink-0 tone-text" />
                                <span>{tr(...r)}</span>
                              </div>
                            ))}
                          </div>
                        </>
                      )}

                      <h3 className="eyebrow mt-5">
                        {tr("What to do, step by step", "क्या करें, चरण-दर-चरण", "ਕੀ ਕਰੀਏ, ਕਦਮ-ਦਰ-ਕਦਮ")}
                      </h3>
                      <ol className="mt-3 space-y-3">
                        {b.steps.map((s, k) => (
                          <li key={k} className="flex gap-3">
                            <span className="btn-primary grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold">
                              {k + 1}
                            </span>
                            <p className="pt-0.5 text-sm">{tr(...s)}</p>
                          </li>
                        ))}
                      </ol>

                      <div className="mt-5 flex flex-wrap gap-2 border-t pt-4">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => nav("/assistant", { state: { q: tr(...b.ask) } })}
                        >
                          <Sparkles size={14} />
                          {tr("Ask the AI about this", "इस बारे में एआई से पूछें", "ਇਸ ਬਾਰੇ ਏਆਈ ਤੋਂ ਪੁੱਛੋ")}
                        </button>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => nav("/legal-aid")}>
                          <HeartHandshake size={14} />
                          {tr("Check free legal aid", "निःशुल्क विधिक सहायता जाँचें", "ਮੁਫ਼ਤ ਕਾਨੂੰਨੀ ਸਹਾਇਤਾ ਜਾਂਚੋ")}
                        </button>
                      </div>
                      <p className="mt-3 text-xs text-muted">
                        {tr(
                          "General information, not legal advice.",
                          "यह सामान्य जानकारी है, कानूनी सलाह नहीं।",
                          "ਇਹ ਆਮ ਜਾਣਕਾਰੀ ਹੈ, ਕਾਨੂੰਨੀ ਸਲਾਹ ਨਹੀਂ।"
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
