import { useState } from "react";
import { CheckCircle2, AlertTriangle, ArrowRight, RotateCcw, Shield, PhoneCall, AlertOctagon } from "lucide-react";
import { useLang } from "../LangContext";

const SITUATIONS = [
  {
    id: "police",
    icon: "👮",
    title: ["Police Encounter / Confrontation", "पुलिस कार्रवाई या पूछताछ", "ਪੁਲਿਸ ਪੁੱਛਗਿੱਛ ਜਾਂ ਕਾਰਵਾਈ"],
    subtitle: ["Stopped by police or received a notice to visit the station", "पुलिस ने रोका या थाने आने का नोटिस दिया", "ਪੁਲਿਸ ਨੇ ਰੋਕਿਆ ਜਾਂ ਥਾਣੇ ਆਉਣ ਦਾ ਨੋਟਿਸ ਦਿੱਤਾ"],
    questions: {
      step1: {
        question: [
          "What is your current situation with the police?",
          "पुलिस के साथ आपकी वर्तमान स्थिति क्या है?",
          "ਪੁਲਿਸ ਨਾਲ ਤੁਹਾਡੀ ਮੌਜੂਦਾ ਸਥਿਤੀ ਕੀ ਹੈ?",
        ],
        subtitle: [
          "Select the option that best describes what is happening right now:",
          "वह विकल्प चुनें जो अभी हो रही स्थिति को सबसे सही बताता है:",
          "ਉਹ ਵਿਕਲਪ ਚੁਣੋ ਜੋ ਮੌਜੂਦਾ ਸਥਿਤੀ ਨੂੰ ਸਭ ਤੋਂ ਸਹੀ ਦੱਸਦਾ ਹੈ:",
        ],
        options: [
          {
            id: "notice",
            icon: "📄",
            title: [
              "Police gave me a written notice to visit the station",
              "पुलिस ने थाने आने के लिए लिखित नोटिस दिया है",
              "ਪੁਲਿਸ ਨੇ ਥਾਣੇ ਆਉਣ ਲਈ ਲਿਖਤੀ ਨੋਟਿਸ ਦਿੱਤਾ ਹੈ",
            ],
            detail: [
              "The officer handed a formal paper asking me to appear for questioning/investigation.",
              "अधिकारी ने पूछताछ या जांच में उपस्थित होने के लिए लिखित पत्र दिया है।",
              "ਅਧਿਕਾਰੀ ਨੇ ਪੁੱਛਗਿੱਛ ਜਾਂ ਜਾਂਚ ਲਈ ਹਾਜ਼ਰ ਹੋਣ ਵਾਸਤੇ ਲਿਖਤੀ ਕਾਗਜ਼ ਦਿੱਤਾ ਹੈ।",
            ],
            next: "step2_notice",
          },
          {
            id: "threat_arrest",
            icon: "🚨",
            title: [
              "Police are threatening to arrest me right now",
              "पुलिस अभी तुरंत गिरफ्तार करने की धमकी दे रही है",
              "ਪੁਲਿਸ ਹੁਣੇ ਗ੍ਰਿਫ਼ਤਾਰ ਕਰਨ ਦੀ ਧਮਕੀ ਦੇ ਰਹੀ ਹੈ",
            ],
            detail: [
              "Officers want to take me into custody immediately without showing a warrant.",
              "अधिकारी बिना वारंट दिखाए तुरंत हिरासत में लेना चाहते हैं।",
              "ਅਧਿਕਾਰੀ ਬਿਨਾਂ ਵਾਰੰਟ ਦਿਖਾਏ ਤੁਰੰਤ ਹਿਰਾਸਤ ਵਿੱਚ ਲੈਣਾ ਚਾਹੁੰਦੇ ਹਨ।",
            ],
            next: "step2_arrest",
          },
          {
            id: "stopped_search",
            icon: "🛑",
            title: [
              "Police stopped me on the road or want to search me",
              "पुलिस ने सड़क पर रोका है या तलाशी लेना चाहती है",
              "ਪੁਲਿਸ ਨੇ ਸੜਕ 'ਤੇ ਰੋਕਿਆ ਹੈ ਜਾਂ ਤਲਾਸ਼ੀ ਲੈਣਾ ਚਾਹੁੰਦੀ ਹੈ",
            ],
            detail: [
              "Routine check, vehicle search, or questioning on the street.",
              "सामान्य जांच, वाहन तलाशी या सड़क पर पूछताछ।",
              "ਆਮ ਜਾਂਚ, ਗੱਡੀ ਦੀ ਤਲਾਸ਼ੀ ਜਾਂ ਸੜਕ 'ਤੇ ਪੁੱਛਗਿੱਛ।",
            ],
            next: "res_search",
          },
        ],
      },
      step2_notice: {
        question: [
          "What is the nature of the allegation or dispute?",
          "आरोप या विवाद की गंभीरता क्या है?",
          "ਦੋਸ਼ ਜਾਂ ਵਿਵਾਦ ਦੀ ਗੰਭੀਰਤਾ ਕੀ ਹੈ?",
        ],
        subtitle: [
          "Understanding the severity of the matter:",
          "मामले की प्रकृति समझना ज़रूरी है:",
          "ਮਾਮਲੇ ਦੀ ਗੰਭੀਰਤਾ ਸਮਝਣਾ ਜ਼ਰੂਰੀ ਹੈ:",
        ],
        options: [
          {
            id: "minor",
            icon: "🔹",
            title: [
              "Minor dispute, argument, or complaint (Punishment up to 7 years)",
              "छोटा विवाद या शिकायत (सज़ा 7 साल तक)",
              "ਛੋਟਾ ਵਿਵਾਦ ਜਾਂ ਸ਼ਿਕਾਇਤ (ਸਜ਼ਾ 7 ਸਾਲ ਤੱਕ)",
            ],
            detail: [
              "Simple theft, property argument, family dispute, or verbal altercation.",
              "साधारण चोरी, संपत्ति विवाद, पारिवारिक मतभेद या कहासुनी।",
              "ਸਾਧਾਰਨ ਚੋਰੀ, ਜਾਇਦਾਦ ਵਿਵਾਦ, ਪਰਿਵਾਰਕ ਝਗੜਾ ਜਾਂ ਬਹਿਸ।",
            ],
            next: "res_notice_minor",
          },
          {
            id: "serious",
            icon: "🔻",
            title: [
              "Severe or major crime allegation (Punishment over 7 years)",
              "गंभीर अपराध का आरोप (सज़ा 7 साल से अधिक)",
              "ਗੰਭੀਰ ਅਪਰਾਧ ਦਾ ਦੋਸ਼ (ਸਜ਼ਾ 7 ਸਾਲ ਤੋਂ ਵੱਧ)",
            ],
            detail: [
              "Major violence, large commercial fraud, or severe bodily harm.",
              "गंभीर हिंसा, बड़ी वित्तीय धोखाधड़ी या गंभीर शारीरिक चोट।",
              "ਗੰਭੀਰ ਹਿੰਸਾ, ਵੱਡੀ ਵਿੱਤੀ ਧੋਖਾਧੜੀ ਜਾਂ ਗੰਭੀਰ ਸੱਟ।",
            ],
            next: "res_notice_serious",
          },
        ],
      },
      step2_arrest: {
        question: [
          "Did the police officer follow standard legal arrest safeguards?",
          "क्या पुलिस अधिकारी ने गिरफ्तारी के कानूनी नियमों का पालन किया?",
          "ਕੀ ਪੁਲਿਸ ਅਧਿਕਾਰੀ ਨੇ ਗ੍ਰਿਫ਼ਤਾਰੀ ਦੇ ਕਾਨੂੰਨੀ ਨਿਯਮਾਂ ਦੀ ਪਾਲਣਾ ਕੀਤੀ?",
        ],
        subtitle: [
          "Check what the officer did at the time of detention:",
          "जांचें कि हिरासत के समय अधिकारी ने क्या किया:",
          "ਜਾਂਚੋ ਕਿ ਹਿਰਾਸਤ ਦੇ ਸਮੇਂ ਅਧਿਕਾਰੀ ਨੇ ਕੀ ਕੀਤਾ:",
        ],
        options: [
          {
            id: "no_memo",
            icon: "❌",
            title: [
              "Officer refused to show identity badge or prepare an Arrest Memo",
              "अधिकारी ने पहचान बैज दिखाने या अरेस्ट मेमो बनाने से मना कर दिया",
              "ਅਧਿਕਾਰੀ ਨੇ ਪਛਾਣ ਬੈਜ ਦਿਖਾਉਣ ਜਾਂ ਅਰੈਸਟ ਮੈਮੋ ਬਣਾਉਣ ਤੋਂ ਇਨਕਾਰ ਕਰ ਦਿੱਤਾ",
            ],
            detail: [
              "They did not explain the grounds of arrest or allow me to call my family.",
              "गिरफ्तारी का कारण नहीं बताया या परिवार को कॉल नहीं करने दिया।",
              "ਗ੍ਰਿਫ਼ਤਾਰੀ ਦਾ ਕਾਰਨ ਨਹੀਂ ਦੱਸਿਆ ਜਾਂ ਪਰਿਵਾਰ ਨੂੰ ਕਾਲ ਨਹੀਂ ਕਰਨ ਦਿੱਤੀ।",
            ],
            next: "res_unlawful_arrest",
          },
          {
            id: "over_24h",
            icon: "⏳",
            title: [
              "Person has been in custody for MORE than 24 hours without seeing a Judge",
              "व्यक्ति को मजिस्ट्रेट के सामने पेश किए बिना 24 घंटे से अधिक हिरासत में रखा गया है",
              "ਵਿਅਕਤੀ ਨੂੰ ਜੱਜ ਸਾਹਮਣੇ ਪੇਸ਼ ਕੀਤੇ ਬਿਨਾਂ 24 ਘੰਟਿਆਂ ਤੋਂ ਵੱਧ ਹਿਰਾਸਤ ਵਿੱਚ ਰੱਖਿਆ ਗਿਆ ਹੈ",
            ],
            detail: [
              "The police have detained them overnight or for multiple days without court production.",
              "पुलिस ने बिना अदालती पेशी के रात भर या कई दिनों से रोक रखा है।",
              "ਪੁਲਿਸ ਨੇ ਅਦਾਲਤ ਵਿੱਚ ਪੇਸ਼ ਕੀਤੇ ਬਿਨਾਂ ਰਾਤ ਭਰ ਜਾਂ ਕਈ ਦਿਨਾਂ ਤੋਂ ਰੋਕ ਰੱਖਿਆ ਹੈ।",
            ],
            next: "res_over_24h",
          },
        ],
      },
    },
    results: {
      res_notice_minor: {
        type: "safe",
        badge: ["PROTECTED BY LAW", "कानून द्वारा सुरक्षित", "ਕਾਨੂੰਨ ਦੁਆਰਾ ਸੁਰੱਖਿਅਤ"],
        title: [
          "YOU CANNOT BE ARRESTED ROUTINELY AS LONG AS YOU COMPLY",
          "यदि आप नोटिस का पालन करते हैं तो पुलिस आपको सामान्य रूप से गिरफ्तार नहीं कर सकती",
          "ਜੇ ਤੁਸੀਂ ਨੋਟਿਸ ਦੀ ਪਾਲਣਾ ਕਰਦੇ ਹੋ ਤਾਂ ਪੁਲਿਸ ਤੁਹਾਨੂੰ ਆਮ ਤੌਰ 'ਤੇ ਗ੍ਰਿਫ਼ਤਾਰ ਨਹੀਂ ਕਰ ਸਕਦੀ",
        ],
        summary: [
          "Under Section 35(3) of the Bharatiya Nagarik Suraksha Sanhita, 2023 (BNSS), police cannot mechanically arrest you for offences punishable up to 7 years as long as you attend the inquiry. Stay calm and cooperate.",
          "भारतीय नागरिक सुरक्षा संहिता, 2023 (BNSS) की धारा 35(3) के अनुसार 7 वर्ष तक की सज़ा वाले अपराधों में यदि आप जांच में सहयोग करते हैं, तो पुलिस बिना लिखित कारण के गिरफ्तारी नहीं कर सकती।",
          "ਬੀਐਨਐਸਐਸ, 2023 ਦੀ ਧਾਰਾ 35(3) ਅਨੁਸਾਰ 7 ਸਾਲ ਤੱਕ ਦੀ ਸਜ਼ਾ ਵਾਲੇ ਮਾਮਲਿਆਂ ਵਿੱਚ ਜੇ ਤੁਸੀਂ ਜਾਂਚ ਵਿੱਚ ਸਹਿਯੋਗ ਕਰਦੇ ਹੋ ਤਾਂ ਪੁਲਿਸ ਬਿਨਾਂ ਲਿਖਤੀ ਕਾਰਨ ਗ੍ਰਿਫ਼ਤਾਰ ਨਹੀਂ ਕਰ ਸਕਦੀ।",
        ],
        statute: "Section 35(3) & 35(4) BNSS, 2023 (Arnesh Kumar Guidelines)",
        steps: [
          [
            "Note the date, time, and police station mentioned in the notice.",
            "नोटिस में लिखी तारीख, समय और थाने का नाम नोट करें।",
            "ਨੋਟਿਸ ਵਿੱਚ ਲਿਖੀ ਮਿਤੀ, ਸਮਾਂ ਅਤੇ ਥਾਣੇ ਦਾ ਨਾਮ ਨੋਟ ਕਰੋ।",
          ],
          [
            "You have the right to consult an advocate under Article 22(1).",
            "अनुच्छेद 22(1) के तहत आपको वकील से परामर्श लेने का अधिकार है।",
            "ਅਨੁਛੇਦ 22(1) ਤਹਿਤ ਤੁਹਾਨੂੰ ਵਕੀਲ ਨਾਲ ਸਲਾਹ ਕਰਨ ਦਾ ਅਧਿਕਾਰ ਹੈ।",
          ],
          [
            "When you appear, ensure the investigating officer signs your copy of the notice acknowledging your presence.",
            "उपस्थित होने पर अपनी नोटिस कॉपी पर जांच अधिकारी के हस्ताक्षर/मुहर अवश्य लें।",
            "ਹਾਜ਼ਰ ਹੋਣ 'ਤੇ ਆਪਣੀ ਨੋਟਿਸ ਕਾਪੀ ਉੱਤੇ ਜਾਂਚ ਅਧਿਕਾਰੀ ਦੇ ਦਸਤਖ਼ਤ ਜ਼ਰੂਰ ਲਓ।",
          ],
          [
            "Police cannot arrest you without prior written reasons recorded and approved per law.",
            "पुलिस बिना लिखित कारण दर्ज किए और कानूनन अनुमति के बिना गिरफ्तार नहीं कर सकती।",
            "ਪੁਲਿਸ ਬਿਨਾਂ ਲਿਖਤੀ ਕਾਰਨ ਦਰਜ ਕੀਤੇ ਗ੍ਰਿਫ਼ਤਾਰ ਨਹੀਂ ਕਰ ਸਕਦੀ।",
          ],
        ],
        helpline: ["Dial 15100 for Free Legal Aid (NALSA)", "मुफ्त विधिक सहायता: 15100 (नालसा)", "ਮੁਫ਼ਤ ਕਾਨੂੰਨੀ ਸਹਾਇਤਾ: 15100 (ਨਾਲਸਾ)"],
        dial: "15100",
      },
      res_notice_serious: {
        type: "warning",
        badge: ["LEGAL COUNSEL REQUIRED", "वकील से तुरंत परामर्श लें", "ਵਕੀਲ ਨਾਲ ਤੁਰੰਤ ਸਲਾਹ ਕਰੋ"],
        title: [
          "APPEAR WITH AN ADVOCATE OR SEEK ANTICIPATORY BAIL",
          "वकील के साथ उपस्थित हों या अग्रिम जमानत का आवेदन करें",
          "ਵਕੀਲ ਨਾਲ ਹਾਜ਼ਰ ਹੋਵੋ ਜਾਂ ਅਗਾਊਂ ਜ਼ਮਾਨਤ ਦੀ ਅਰਜ਼ੀ ਦਿਓ",
        ],
        summary: [
          "For serious allegations where punishment exceeds 7 years, police have wider powers under Section 35(1) BNSS. Do not ignore the notice — take immediate legal precautions before appearing.",
          "7 वर्ष से अधिक की सज़ा वाले गंभीर आरोपों में धारा 35(1) BNSS के तहत पुलिस के अधिकार व्यापक होते हैं। नोटिस को नज़रअंदाज़ न करें, पहले कानूनी सलाह लें।",
          "7 ਸਾਲ ਤੋਂ ਵੱਧ ਸਜ਼ਾ ਵਾਲੇ ਗੰਭੀਰ ਦੋਸ਼ਾਂ ਵਿੱਚ ਧਾਰਾ 35(1) BNSS ਅਧੀਨ ਪੁਲਿਸ ਦੇ ਅਧਿਕਾਰ ਵੱਧ ਹੁੰਦੇ ਹਨ। ਨੋਟਿਸ ਨੂੰ ਅਣਦੇਖਾ ਨਾ ਕਰੋ।",
        ],
        statute: "Section 35(1) BNSS & Section 482 BNSS (Anticipatory Bail)",
        steps: [
          [
            "Consult an advocate immediately to file an Anticipatory Bail application under Section 482 BNSS if you fear arrest.",
            "गिरफ्तारी की आशंका होने पर धारा 482 BNSS के तहत अग्रिम जमानत हेतु तुरंत वकील से संपर्क करें।",
            "ਗ੍ਰਿਫ਼ਤਾਰੀ ਦੇ ਡਰ 'ਤੇ ਧਾਰਾ 482 BNSS ਤਹਿਤ ਅਗਾਊਂ ਜ਼ਮਾਨਤ ਲਈ ਵਕੀਲ ਨਾਲ ਗੱਲ ਕਰੋ।",
          ],
          [
            "Inform two family members before visiting the police station.",
            "थाने जाने से पहले परिवार के कम से कम दो सदस्यों को सूचित करें।",
            "ਥਾਣੇ ਜਾਣ ਤੋਂ ਪਹਿਲਾਂ ਪਰਿਵਾਰ ਦੇ ਦੋ ਮੈਂਬਰਾਂ ਨੂੰ ਦੱਸੋ।",
          ],
          [
            "Do not sign blank papers or confess under pressure; confessions to police are inadmissible under Section 23 BSA, 2023.",
            "खाली कागज़ पर हस्ताक्षर न करें; धारा 23 BSA, 2023 के तहत पुलिस के सामने दिया गया इकबालिया बयान अदालत में मान्य नहीं है।",
            "ਖਾਲੀ ਕਾਗਜ਼ 'ਤੇ ਦਸਤਖ਼ਤ ਨਾ ਕਰੋ; ਧਾਰਾ 23 BSA, 2023 ਅਨੁਸਾਰ ਪੁਲਿਸ ਅੱਗੇ ਦਿੱਤਾ ਬਿਆਨ ਅਦਾਲਤ ਵਿੱਚ ਮੰਨਣਯੋਗ ਨਹੀਂ।",
          ],
        ],
        helpline: ["Contact your local DLSA or dial 15100", "ज़िला विधिक सेवा (DLSA) / 15100", "ਜ਼ਿਲ੍ਹਾ ਕਾਨੂੰਨੀ ਸੇਵਾ (DLSA) / 15100"],
        dial: "15100",
      },
      res_unlawful_arrest: {
        type: "danger",
        badge: ["UNLAWFUL ACTION", "गैरकानूनी कार्रवाई", "ਗੈਰ-ਕਾਨੂੰਨੀ ਕਾਰਵਾਈ"],
        title: [
          "ARREST MEMO & FAMILY INTIMATION ARE MANDATORY CONSTITUTIONAL RIGHTS",
          "अरेस्ट मेमो और परिवार को सूचना देना अनिवार्य संवैधानिक अधिकार है",
          "ਅਰੈਸਟ ਮੈਮੋ ਅਤੇ ਪਰਿਵਾਰ ਨੂੰ ਸੂਚਨਾ ਦੇਣਾ ਲਾਜ਼ਮੀ ਸੰਵਿਧਾਨਕ ਅਧਿਕਾਰ ਹੈ",
        ],
        summary: [
          "An arrest without informing grounds or without a witness-signed memo is unconstitutional under Article 22(1) and Section 47 BNSS.",
          "कारण बताए बिना या गवाह-हस्ताक्षरित मेमो के बिना गिरफ्तारी अनुच्छेद 22(1) और धारा 47 BNSS का उल्लंघन है।",
          "ਕਾਰਨ ਦੱਸੇ ਬਿਨਾਂ ਜਾਂ ਗਵਾਹ ਦੇ ਦਸਤਖ਼ਤ ਵਾਲੇ ਮੈਮੋ ਤੋਂ ਬਿਨਾਂ ਗ੍ਰਿਫ਼ਤਾਰੀ ਅਨੁਛੇਦ 22(1) ਅਤੇ ਧਾਰਾ 47 BNSS ਦੀ ਉਲੰਘਣਾ ਹੈ।",
        ],
        statute: "Sections 47, 48 BNSS & Supreme Court D.K. Basu Guidelines",
        steps: [
          [
            "Politely demand: 'Officer, please record my arrest memo and allow me to inform my family under Section 48 BNSS.'",
            "विनम्रता से कहें: 'कृपया मेरा अरेस्ट मेमो तैयार करें और धारा 48 BNSS के तहत परिवार को सूचित करने दें।'",
            "ਨਿਮਰਤਾ ਨਾਲ ਕਹੋ: 'ਕਿਰਪਾ ਕਰਕੇ ਅਰੈਸਟ ਮੈਮੋ ਬਣਾਓ ਅਤੇ ਧਾਰਾ 48 BNSS ਤਹਿਤ ਪਰਿਵਾਰ ਨੂੰ ਸੂਚਨਾ ਦੇਣ ਦਿਓ।'",
          ],
          [
            "Police must immediately inform a designated family member or friend of the arrest and place of detention.",
            "पुलिस को तुरंत परिवार या मित्र को गिरफ्तारी और हिरासत स्थान की सूचना देनी होती है।",
            "ਪੁਲਿਸ ਨੂੰ ਤੁਰੰਤ ਪਰਿਵਾਰ ਜਾਂ ਦੋਸਤ ਨੂੰ ਗ੍ਰਿਫ਼ਤਾਰੀ ਅਤੇ ਥਾਂ ਦੀ ਸੂਚਨਾ ਦੇਣੀ ਹੁੰਦੀ ਹੈ।",
          ],
          [
            "The officer must display a clear name tag and badge number.",
            "अधिकारी की वर्दी पर स्पष्ट नाम पट्टिका और बैज नंबर होना अनिवार्य है।",
            "ਅਧਿਕਾਰੀ ਦੀ ਵਰਦੀ 'ਤੇ ਸਪਸ਼ਟ ਨੇਮ ਟੈਗ ਅਤੇ ਬੈਜ ਨੰਬਰ ਹੋਣਾ ਜ਼ਰੂਰੀ ਹੈ।",
          ],
          [
            "If physically abused or illegally detained, family should call 112 and email the District Sessions Judge.",
            "मारपीट या अवैध हिरासत की स्थिति में परिवार तुरंत 112 पर कॉल करे और ज़िला सत्र न्यायाधीश को सूचित करे।",
            "ਕੁੱਟਮਾਰ ਜਾਂ ਗੈਰ-ਕਾਨੂੰਨੀ ਹਿਰਾਸਤ ਵਿੱਚ ਪਰਿਵਾਰ ਤੁਰੰਤ 112 'ਤੇ ਕਾਲ ਕਰੇ ਅਤੇ ਜ਼ਿਲ੍ਹਾ ਜੱਜ ਨੂੰ ਸੂਚਿਤ ਕਰੇ।",
          ],
        ],
        helpline: ["Police Emergency: 112 | Free Legal Aid: 15100", "आपातकाल: 112 | मुफ्त सहायता: 15100", "ਐਮਰਜੈਂਸੀ: 112 | ਮੁਫ਼ਤ ਸਹਾਇਤਾ: 15100"],
        dial: "112",
      },
      res_over_24h: {
        type: "danger",
        badge: ["ILLEGAL CONFINEMENT", "अवैध हिरासत", "ਗੈਰ-ਕਾਨੂੰਨੀ ਹਿਰਾਸਤ"],
        title: [
          "DETENTION BEYOND 24 HOURS IS WRONGFUL CONFINEMENT",
          "24 घंटे से अधिक मजिस्ट्रेट के बिना हिरासत अवैध है",
          "24 ਘੰਟਿਆਂ ਤੋਂ ਵੱਧ ਬਿਨਾਂ ਜੱਜ ਪੇਸ਼ੀ ਹਿਰਾਸਤ ਗੈਰ-ਕਾਨੂੰਨੀ ਹੈ",
        ],
        summary: [
          "Every arrested person must be produced before the nearest Judicial Magistrate within 24 hours (excluding travel time). Keeping anyone beyond 24 hours violates the Constitution.",
          "गिरफ्तार व्यक्ति को 24 घंटे (यात्रा समय छोड़कर) के भीतर निकटतम न्यायिक मजिस्ट्रेट के समक्ष पेश करना अनिवार्य है।",
          "ਗ੍ਰਿਫ਼ਤਾਰ ਵਿਅਕਤੀ ਨੂੰ 24 ਘੰਟਿਆਂ (ਸਫ਼ਰ ਸਮੇਂ ਤੋਂ ਇਲਾਵਾ) ਵਿੱਚ ਨਜ਼ਦੀਕੀ ਮੈਜਿਸਟ੍ਰੇਟ ਅੱਗੇ ਪੇਸ਼ ਕਰਨਾ ਲਾਜ਼ਮੀ ਹੈ।",
        ],
        statute: "Section 58 BNSS & Constitution Article 22(2)",
        steps: [
          [
            "Family members must immediately reach the Court of the Chief Judicial Magistrate (CJM) with an advocate.",
            "परिजन तुरंत एक वकील के साथ मुख्य न्यायिक मजिस्ट्रेट (CJM) न्यायालय पहुँचें।",
            "ਪਰਿਵਾਰਕ ਮੈਂਬਰ ਤੁਰੰਤ ਵਕੀਲ ਨਾਲ ਚੀਫ਼ ਜੁਡੀਸ਼ੀਅਲ ਮੈਜਿਸਟ੍ਰੇਟ (CJM) ਅਦਾਲਤ ਪਹੁੰਚਣ।",
          ],
          [
            "File an immediate application for production of the accused or a Habeas Corpus petition in the High Court.",
            "बंदी की पेशी हेतु तुरंत अर्जी दें या उच्च न्यायालय में बंदी प्रत्यक्षीकरण (Habeas Corpus) याचिका दायर करें।",
            "ਵਿਅਕਤੀ ਨੂੰ ਪੇਸ਼ ਕਰਨ ਲਈ ਤੁਰੰਤ ਅਰਜ਼ੀ ਜਾਂ ਹਾਈ ਕੋਰਟ ਵਿੱਚ Habeas Corpus ਪਟੀਸ਼ਨ ਦਾਇਰ ਕਰੋ।",
          ],
          [
            "Demand medical examination under Section 53 BNSS to safeguard against custodial torture.",
            "हिरासत यातना से बचाव के लिए धारा 53 BNSS के तहत चिकित्सा जांच की मांग करें।",
            "ਹਿਰਾਸਤ ਤਸ਼ੱਦਦ ਤੋਂ ਬਚਾਅ ਲਈ ਧਾਰਾ 53 BNSS ਤਹਿਤ ਮੈਡੀਕਲ ਜਾਂਚ ਦੀ ਮੰਗ ਕਰੋ।",
          ],
        ],
        helpline: ["Emergency: 112 | Contact CJM Court / 15100", "आपातकाल: 112 | सीजेएम कोर्ट / 15100", "ਐਮਰਜੈਂਸੀ: 112 | CJM ਕੋਰਟ / 15100"],
        dial: "112",
      },
      res_search: {
        type: "safe",
        badge: ["CITIZEN RIGHTS", "नागरिक अधिकार", "ਨਾਗਰਿਕ ਅਧਿਕਾਰ"],
        title: [
          "KNOW YOUR RIGHTS DURING POLICE SEARCHES",
          "पुलिस तलाशी के दौरान अपने अधिकार जानें",
          "ਪੁਲਿਸ ਤਲਾਸ਼ੀ ਦੌਰਾਨ ਆਪਣੇ ਅਧਿਕਾਰ ਜਾਣੋ",
        ],
        summary: [
          "Police cannot conduct arbitrary body or phone searches without reasonable suspicion. Female citizens can ONLY be searched by a female police officer with strict decency.",
          "पुलिस बिना उचित संदेह के मनमानी तलाशी नहीं ले सकती। महिला की तलाशी केवल महिला पुलिस अधिकारी द्वारा ही शालीनता से ली जा सकती है।",
          "ਪੁਲਿਸ ਬਿਨਾਂ ਵਾਜਬ ਸ਼ੱਕ ਦੇ ਮਨਮਰਜ਼ੀ ਦੀ ਤਲਾਸ਼ੀ ਨਹੀਂ ਲੈ ਸਕਦੀ। ਔਰਤ ਦੀ ਤਲਾਸ਼ੀ ਸਿਰਫ਼ ਮਹਿਲਾ ਪੁਲਿਸ ਅਧਿਕਾਰੀ ਹੀ ਲੈ ਸਕਦੀ ਹੈ।",
        ],
        statute: "Section 47(2) BNSS & Section 51 BNSS",
        steps: [
          [
            "Stay calm and polite. Ask: 'Officer, may I know the reason for this check?'",
            "शांत और विनम्र रहें। पूछें: 'कृपया बताएं कि यह जांच किस कारण से हो रही है?'",
            "ਸ਼ਾਂਤ ਅਤੇ ਨਿਮਰ ਰਹੋ। ਪੁੱਛੋ: 'ਕਿਰਪਾ ਕਰਕੇ ਦੱਸੋ ਇਸ ਜਾਂਚ ਦਾ ਕਾਰਨ ਕੀ ਹੈ?'",
          ],
          [
            "Officers do NOT have a routine right to browse private WhatsApp chats or photos during traffic checks without lawful authority.",
            "सामान्य ट्रैफिक चेकिंग में पुलिस को आपके निजी व्हाट्सऐप चैट या फोटो देखने का अधिकार नहीं है।",
            "ਆਮ ਟ੍ਰੈਫਿਕ ਚੈਕਿੰਗ ਦੌਰਾਨ ਪੁਲਿਸ ਨੂੰ ਤੁਹਾਡੀਆਂ ਨਿੱਜੀ ਚੈਟਾਂ ਜਾਂ ਫੋਟੋਆਂ ਵੇਖਣ ਦਾ ਅਧਿਕਾਰ ਨਹੀਂ ਹੈ।",
          ],
          [
            "Female search rule: A woman can only be searched by a female officer under Section 47(2) BNSS.",
            "महिला तलाशी नियम: धारा 47(2) BNSS के तहत महिला की तलाशी केवल महिला अधिकारी द्वारा ही होगी।",
            "ਔਰਤ ਤਲਾਸ਼ੀ ਨਿਯਮ: ਧਾਰਾ 47(2) BNSS ਅਧੀਨ ਔਰਤ ਦੀ ਤਲਾਸ਼ੀ ਸਿਰਫ਼ ਮਹਿਲਾ ਅਧਿਕਾਰੀ ਹੀ ਕਰ ਸਕਦੀ ਹੈ।",
          ],
        ],
        helpline: ["Women Helpline: 1091 | Emergency: 112", "महिला हेल्पलाइन: 1091 | आपातकाल: 112", "ਮਹਿਲਾ ਹੈਲਪਲਾਈਨ: 1091 | ਐਮਰਜੈਂਸੀ: 112"],
        dial: "1091",
      },
    },
  },
  {
    id: "bail",
    icon: "⚖️",
    title: ["Someone Close Arrested — Bail Rights", "गिरफ्तारी के बाद जमानत अधिकार", "ਗ੍ਰਿਫ਼ਤਾਰੀ ਤੋਂ ਬਾਅਦ ਜ਼ਮਾਨਤ ਅਧਿਕਾਰ"],
    subtitle: ["Find out if they can get bail at the police station today or need a court lawyer", "क्या थाने से ही जमानत मिलेगी या अदालत में वकील चाहिए", "ਕੀ ਥਾਣੇ ਤੋਂ ਜ਼ਮਾਨਤ ਮਿਲੇਗੀ ਜਾਂ ਅਦਾਲਤ ਵਿੱਚ ਵਕੀਲ ਚਾਹੀਦਾ ਹੈ"],
    questions: {
      step1: {
        question: [
          "What type of crime is alleged against the person?",
          "व्यक्ति पर किस प्रकार के अपराध का आरोप है?",
          "ਵਿਅਕਤੀ 'ਤੇ ਕਿਸ ਕਿਸਮ ਦੇ ਅਪਰਾਧ ਦਾ ਦੋਸ਼ ਹੈ?",
        ],
        subtitle: [
          "Distinguish between bailable and non-bailable offences in simple terms:",
          "सरल भाषा में जमानती और गैर-जमानती अपराध में अंतर समझें:",
          "ਆਸਾਨ ਭਾਸ਼ਾ ਵਿੱਚ ਜ਼ਮਾਨਤੀ ਅਤੇ ਗੈਰ-ਜ਼ਮਾਨਤੀ ਅਪਰਾਧ ਵਿੱਚ ਫ਼ਰਕ ਸਮਝੋ:",
        ],
        options: [
          {
            id: "minor_crime",
            icon: "🟢",
            title: [
              "Minor Offence (Simple fight, defamation, petty theft, cheque bounce, traffic accident)",
              "छोटा अपराध (साधारण झगड़ा, मानहानि, चेक बाउंस, मामूली दुर्घटना)",
              "ਛੋਟਾ ਅਪਰਾਧ (ਸਾਧਾਰਨ ਲੜਾਈ, ਮਾਣਹਾਨੀ, ਚੈੱਕ ਬਾਊਂਸ, ਟ੍ਰੈਫਿਕ ਹਾਦਸਾ)",
            ],
            detail: [
              "These are generally categorized as Bailable offences under law.",
              "ये आमतौर पर कानून के तहत जमानती अपराध होते हैं।",
              "ਇਹ ਆਮ ਤੌਰ 'ਤੇ ਕਾਨੂੰਨ ਤਹਿਤ ਜ਼ਮਾਨਤੀ ਅਪਰਾਧ ਹੁੰਦੇ ਹਨ।",
            ],
            next: "res_bailable",
          },
          {
            id: "serious_crime",
            icon: "🔴",
            title: [
              "Serious Offence (Major fraud, robbery, severe physical violence, drugs)",
              "गंभीर अपराध (बड़ी ठगी, लूट, गंभीर हिंसा, नशीले पदार्थ)",
              "ਗੰਭੀਰ ਅਪਰਾਧ (ਵੱਡੀ ਠੱਗੀ, ਲੁੱਟ, ਗੰਭੀਰ ਹਿੰਸਾ, ਨਸ਼ੇ)",
            ],
            detail: [
              "These are Non-Bailable offences requiring judicial court orders.",
              "ये गैर-जमानती अपराध हैं जिनके लिए अदालत का आदेश चाहिए।",
              "ਇਹ ਗੈਰ-ਜ਼ਮਾਨਤੀ ਅਪਰਾਧ ਹਨ ਜਿਨ੍ਹਾਂ ਲਈ ਅਦਾਲਤ ਦਾ ਹੁਕਮ ਚਾਹੀਦਾ ਹੈ।",
            ],
            next: "res_non_bailable",
          },
        ],
      },
    },
    results: {
      res_bailable: {
        type: "safe",
        badge: ["BAIL IS AN ABSOLUTE RIGHT", "जमानत आपका पूर्ण अधिकार है", "ਜ਼ਮਾਨਤ ਤੁਹਾਡਾ ਪੂਰਾ ਅਧਿਕਾਰ ਹੈ"],
        title: [
          "POLICE CANNOT KEEP THEM IN JAIL IF YOU PROVIDE A BOND",
          "मुचलका देने पर पुलिस उन्हें थाने में नहीं रोक सकती",
          "ਮੁਚਲਕਾ ਦੇਣ 'ਤੇ ਪੁਲਿਸ ਉਨ੍ਹਾਂ ਨੂੰ ਜੇਲ੍ਹ ਵਿੱਚ ਨਹੀਂ ਰੱਖ ਸਕਦੀ",
        ],
        summary: [
          "For bailable offences, bail is not a favour — it is an absolute legal right. The SHO is legally required to release the person at the station upon submitting a simple bond.",
          "जमानती अपराधों में जमानत कोई अहसान नहीं बल्कि कानूनी अधिकार है। मुचलका देने पर थाना प्रभारी को व्यक्ति को रिहा करना ही होगा।",
          "ਜ਼ਮਾਨਤੀ ਅਪਰਾਧਾਂ ਵਿੱਚ ਜ਼ਮਾਨਤ ਕਾਨੂੰਨੀ ਅਧਿਕਾਰ ਹੈ। ਮੁਚਲਕਾ ਦੇਣ 'ਤੇ ਥਾਣਾ ਮੁਖੀ ਨੂੰ ਵਿਅਕਤੀ ਨੂੰ ਰਿਹਾਅ ਕਰਨਾ ਲਾਜ਼ਮੀ ਹੈ।",
        ],
        statute: "Section 478 Bharatiya Nagarik Suraksha Sanhita, 2023",
        steps: [
          [
            "Go to the police station with an ID proof (Aadhaar/Voter ID) and address proof.",
            "पहचान पत्र (आधार/वोटर आईडी) और पते के प्रमाण के साथ थाने जाएं।",
            "ਪਛਾਣ ਪੱਤਰ (ਆਧਾਰ/ਵੋਟਰ ਆਈਡੀ) ਅਤੇ ਪਤੇ ਦੇ ਸਬੂਤ ਨਾਲ ਥਾਣੇ ਜਾਓ।",
          ],
          [
            "State clearly: 'This is a bailable offence under Section 478 BNSS; we are ready to furnish a bail bond.'",
            "स्पष्ट कहें: 'यह धारा 478 BNSS के तहत जमानती अपराध है; हम जमानत मुचलका देने को तैयार हैं।'",
            "ਸਪਸ਼ਟ ਕਹੋ: 'ਇਹ ਧਾਰਾ 478 BNSS ਤਹਿਤ ਜ਼ਮਾਨਤੀ ਅਪਰਾਧ ਹੈ; ਅਸੀਂ ਜ਼ਮਾਨਤ ਮੁਚਲਕਾ ਦੇਣ ਲਈ ਤਿਆਰ ਹਾਂ।'",
          ],
          [
            "Police have zero discretion to refuse bail if bond conditions are fulfilled.",
            "शर्तें पूरी होने पर पुलिस जमानत देने से मना नहीं कर सकती।",
            "ਸ਼ਰਤਾਂ ਪੂਰੀਆਂ ਹੋਣ 'ਤੇ ਪੁਲਿਸ ਜ਼ਮਾਨਤ ਤੋਂ ਇਨਕਾਰ ਨਹੀਂ ਕਰ ਸਕਦੀ।",
          ],
          [
            "If they demand a bribe or refuse, call 112 or complain to the senior officer (ACP/DSP/SP).",
            "यदि रिश्वत मांगी जाए या मना किया जाए, तो तुरंत 112 पर कॉल करें या वरिष्ठ अधिकारी (SP/ACP) से शिकायत करें।",
            "ਜੇ ਰਿਸ਼ਵਤ ਮੰਗੀ ਜਾਵੇ ਜਾਂ ਮਨ੍ਹਾ ਕੀਤਾ ਜਾਵੇ ਤਾਂ 112 'ਤੇ ਕਾਲ ਕਰੋ ਜਾਂ SP/ACP ਨੂੰ ਸ਼ਿਕਾਇਤ ਕਰੋ।",
          ],
        ],
        helpline: ["Legal Aid Helpline: 15100", "विधिक सहायता हेल्पलाइन: 15100", "ਕਾਨੂੰਨੀ ਸਹਾਇਤਾ ਹੈਲਪਲਾਈਨ: 15100"],
        dial: "15100",
      },
      res_non_bailable: {
        type: "warning",
        badge: ["COURT APPLICATION NEEDED", "अदालत में आवेदन ज़रूरी", "ਅਦਾਲਤ ਵਿੱਚ ਅਰਜ਼ੀ ਜ਼ਰੂਰੀ"],
        title: [
          "BAIL MUST BE APPLIED BEFORE THE MAGISTRATE",
          "मजिस्ट्रेट / अदालत में जमानत की अर्जी लगानी होगी",
          "ਮੈਜਿਸਟ੍ਰੇਟ / ਅਦਾਲਤ ਵਿੱਚ ਜ਼ਮਾਨਤ ਦੀ ਅਰਜ਼ੀ ਲਾਉਣੀ ਹੋਵੇਗੀ",
        ],
        summary: [
          "'Non-bailable' does NOT mean bail is impossible; it means police cannot grant it at the station. Only a Judge can grant bail after hearing both sides.",
          "'गैर-जमानती' का मतलब यह नहीं कि जमानत नहीं मिल सकती — इसका अर्थ है कि थाने के बजाय न्यायाधीश दोनों पक्षों को सुनकर जमानत देंगे।",
          "'ਗੈਰ-ਜ਼ਮਾਨਤੀ' ਦਾ ਮਤਲਬ ਇਹ ਨਹੀਂ ਕਿ ਜ਼ਮਾਨਤ ਅਸੰਭਵ ਹੈ — ਸਿਰਫ਼ ਜੱਜ ਹੀ ਦੋਵਾਂ ਪੱਖਾਂ ਨੂੰ ਸੁਣ ਕੇ ਜ਼ਮਾਨਤ ਦੇ ਸਕਦੇ ਹਨ।",
        ],
        statute: "Section 480 (Magistrate) & Section 483 (Sessions Court) BNSS",
        steps: [
          [
            "Hire an advocate or request free Legal Aid counsel appointed at every Magistrate Court (Section 341 BNSS).",
            "वकील नियुक्त करें या हर मजिस्ट्रेट अदालत में उपलब्ध मुफ्त विधिक सहायता वकील (धारा 341 BNSS) मांगें।",
            "ਵਕੀਲ ਕਰੋ ਜਾਂ ਅਦਾਲਤ ਵਿੱਚ ਮੌਜੂਦ ਮੁਫ਼ਤ ਕਾਨੂੰਨੀ ਸਹਾਇਤਾ ਵਕੀਲ (ਧਾਰਾ 341 BNSS) ਦੀ ਮੰਗ ਕਰੋ।",
          ],
          [
            "File a bail application under Section 480 BNSS when produced before the Magistrate within 24 hours.",
            "24 घंटे के भीतर मजिस्ट्रेट पेशी के समय धारा 480 BNSS के तहत जमानत अर्जी दायर करें।",
            "24 ਘੰਟਿਆਂ ਵਿੱਚ ਪੇਸ਼ੀ ਸਮੇਂ ਧਾਰਾ 480 BNSS ਅਧੀਨ ਜ਼ਮਾਨਤ ਅਰਜ਼ੀ ਦਾਇਰ ਕਰੋ।",
          ],
          [
            "If detained long-term, check our 'Section 479 Bail Calculator' — first-time undertrials qualify after 1/3rd max sentence.",
            "लंबी हिरासत होने पर हमारा 'धारा 479 जमानत कैलकुलेटर' जांचें — पहली बार के कैदी 1/3 सज़ा पूरी होने पर पात्र होते हैं।",
            "ਲੰਬੀ ਹਿਰਾਸਤ ਵਿੱਚ ਸਾਡਾ 'ਧਾਰਾ 479 ਜ਼ਮਾਨਤ ਕੈਲਕੁਲੇਟਰ' ਵਰਤੋ — ਪਹਿਲੀ ਵਾਰ ਦੇ ਅੰਡਰਟਰਾਇਲ 1/3 ਸਜ਼ਾ 'ਤੇ ਯੋਗ ਹੁੰਦੇ ਹਨ।",
          ],
        ],
        helpline: ["Free Legal Aid: 15100", "मुफ्त विधिक सहायता: 15100", "ਮੁਫ਼ਤ ਕਾਨੂੰਨੀ ਸਹਾਇਤਾ: 15100"],
        dial: "15100",
      },
    },
  },
  {
    id: "cyber",
    icon: "💸",
    title: ["Lost Money to an Online Scam / UPI Fraud", "ऑनलाइन वित्तीय धोखाधड़ी / यूपीआई फ्रॉड", "ਸਾਈਬਰ ਠੱਗੀ / ਯੂਪੀਆਈ ਫਰਾਡ"],
    subtitle: ["Emergency steps to freeze fraudulent bank transfers and recover your money", "धोखाधड़ी वाली राशि को तुरंत बैंक में फ्रीज कराने के उपाय", "ਪੈਸੇ ਵਾਪਸ ਲੈਣ ਅਤੇ ਬੈਂਕ ਖਾਤਾ ਫਰੀਜ਼ ਕਰਵਾਉਣ ਦੇ ਕਦਮ"],
    questions: {
      step1: {
        question: [
          "When did the fraudulent transaction take place?",
          "धोखाधड़ी वाला लेन-देन कब हुआ था?",
          "ਧੋਖਾਧੜੀ ਵਾਲਾ ਲੈਣ-ਦੇਣ ਕਦੋਂ ਹੋਇਆ ਸੀ?",
        ],
        subtitle: [
          "Time is the most critical factor in recovering scammed money:",
          "ठगी के पैसे वापस पाने में समय सबसे महत्वपूर्ण होता है:",
          "ਠੱਗੀ ਦੇ ਪੈਸੇ ਵਾਪਸ ਲੈਣ ਵਿੱਚ ਸਮਾਂ ਸਭ ਤੋਂ ਮਹੱਤਵਪੂਰਨ ਹੈ:",
        ],
        options: [
          {
            id: "golden_hour",
            icon: "⚡",
            title: [
              "Happened right now or within the last 2–3 hours (Golden Hour)!",
              "अभी हुआ है या पिछले 2–3 घंटों के भीतर (गोल्डन ऑवर)!",
              "ਹੁਣੇ ਹੋਇਆ ਹੈ ਜਾਂ ਪਿਛਲੇ 2–3 ਘੰਟਿਆਂ ਵਿੱਚ (ਗੋਲਡਨ ਆਵਰ)!",
            ],
            detail: [
              "The money is likely still sitting in the scammer's bank account or wallet.",
              "संभावना है कि रकम अभी भी ठग के बैंक खाते या वॉलेट में मौजूद हो।",
              "ਸੰਭਾਵਨਾ ਹੈ ਕਿ ਰਕਮ ਅਜੇ ਵੀ ਠੱਗ ਦੇ ਬੈਂਕ ਖਾਤੇ ਜਾਂ ਵਾਲਿਟ ਵਿੱਚ ਹੋਵੇ।",
            ],
            next: "res_golden_hour",
          },
          {
            id: "past_24h",
            icon: "⏳",
            title: [
              "Happened more than 24 hours ago",
              "24 घंटे से अधिक समय हो चुका है",
              "24 ਘੰਟਿਆਂ ਤੋਂ ਵੱਧ ਸਮਾਂ ਹੋ ਗਿਆ ਹੈ",
            ],
            detail: [
              "The transaction took place yesterday or earlier.",
              "लेन-देन कल या उससे पहले हुआ था।",
              "ਲੈਣ-ਦੇਣ ਕੱਲ੍ਹ ਜਾਂ ਉਸ ਤੋਂ ਪਹਿਲਾਂ ਹੋਇਆ ਸੀ।",
            ],
            next: "res_past_24h",
          },
        ],
      },
    },
    results: {
      res_golden_hour: {
        type: "danger",
        badge: ["CRITICAL ACTION NOW", "तुरंत कार्रवाई करें", "ਤੁਰੰਤ ਕਾਰਵਾਈ ਕਰੋ"],
        title: [
          "CALL 1930 IMMEDIATELY TO FREEZE THE MONEY BEFORE WITHDRAWAL",
          "पैसा निकलने से पहले फ्रीज कराने हेतु तुरंत 1930 पर कॉल करें",
          "ਪੈਸਾ ਨਿਕਲਣ ਤੋਂ ਪਹਿਲਾਂ ਫਰੀਜ਼ ਕਰਵਾਉਣ ਲਈ ਤੁਰੰਤ 1930 'ਤੇ ਕਾਲ ਕਰੋ",
        ],
        summary: [
          "You are inside the 'Golden Hour'. The National Cyber Crime Reporting Portal (I4C) connects directly with Indian banks to freeze the fraudulent recipient account.",
          "आप 'गोल्डन ऑवर' में हैं। राष्ट्रीय साइबर अपराध पोर्टल (I4C) सीधे भारतीय बैंकों से जुड़कर ठग के खाते में रकम को रोक सकता है।",
          "ਤੁਸੀਂ 'ਗੋਲਡਨ ਆਵਰ' ਵਿੱਚ ਹੋ। ਰਾਸ਼ਟਰੀ ਸਾਈਬਰ ਪੋਰਟਲ (I4C) ਸਿੱਧਾ ਬੈਂਕਾਂ ਨਾਲ ਜੁੜ ਕੇ ਠੱਗ ਦਾ ਖਾਤਾ ਫਰੀਜ਼ ਕਰ ਸਕਦਾ ਹੈ।",
        ],
        statute: "MHA Cyber Crime Coordination Centre (I4C) & IT Act Sec 66D",
        steps: [
          [
            "Dial 1930 immediately.",
            "तुरंत अपने फोन से 1930 डायल करें।",
            "ਤੁਰੰਤ ਆਪਣੇ ਫ਼ੋਨ ਤੋਂ 1930 ਡਾਇਲ ਕਰੋ।",
          ],
          [
            "Keep ready: Bank name, account number, 12-digit UPI UTR reference, and debit SMS.",
            "तैयार रखें: बैंक का नाम, खाता नंबर, 12 अंकों का UPI UTR नंबर और डेबिट SMS।",
            "ਤਿਆਰ ਰੱਖੋ: ਬੈਂਕ ਦਾ ਨਾਮ, ਖਾਤਾ ਨੰਬਰ, 12 ਅੰਕਾਂ ਦਾ UPI UTR ਨੰਬਰ ਅਤੇ ਡੈਬਿਟ SMS।",
          ],
          [
            "The 1930 desk sends a real-time freeze ticket to the beneficiary bank.",
            "1930 अधिकारी प्राप्तकर्ता बैंक को तुरंत फ्रीज टिकट जारी करता है।",
            "1930 ਅਧਿਕਾਰੀ ਤੁਰੰਤ ਬੈਂਕ ਨੂੰ ਫਰੀਜ਼ ਟਿਕਟ ਭੇਜਦਾ ਹੈ।",
          ],
          [
            "After the call, submit the formal complaint on cybercrime.gov.in within 24 hours.",
            "कॉल के बाद 24 घंटों में cybercrime.gov.in पर औपचारिक शिकायत दर्ज करें।",
            "ਕਾਲ ਤੋਂ ਬਾਅਦ 24 ਘੰਟਿਆਂ ਵਿੱਚ cybercrime.gov.in 'ਤੇ ਸ਼ਿਕਾਇਤ ਦਰਜ ਕਰੋ।",
          ],
        ],
        helpline: ["National Cyber Helpline: 1930 (24×7 Toll-Free)", "राष्ट्रीय साइबर हेल्पलाइन: 1930 (24×7)", "ਰਾਸ਼ਟਰੀ ਸਾਈਬਰ ਹੈਲਪਲਾਈਨ: 1930 (24×7)"],
        dial: "1930",
      },
      res_past_24h: {
        type: "warning",
        badge: ["REPORT & ZERO-LIABILITY CLAIM", "शिकायत और बैंक विवाद दर्ज करें", "ਸ਼ਿਕਾਇਤ ਅਤੇ ਬੈਂਕ ਦਾਅਵਾ ਦਰਜ ਕਰੋ"],
        title: [
          "FILE COMPLAINT & LODGE ZERO-LIABILITY DISPUTE WITH BANK",
          "साइबर पोर्टल पर शिकायत और बैंक में अनधिकृत लेन-देन विवाद दर्ज करें",
          "ਸਾਈਬਰ ਪੋਰਟਲ 'ਤੇ ਸ਼ਿਕਾਇਤ ਅਤੇ ਬੈਂਕ ਵਿੱਚ ਵਿਵਾਦ ਦਰਜ ਕਰੋ",
        ],
        summary: [
          "Even if 24 hours have passed, prompt reporting to cybercrime.gov.in and your bank helps preserve chargeback inquiries and RBI customer protection.",
          "24 घंटे बीत जाने पर भी cybercrime.gov.in और अपने बैंक में तुरंत लिखित शिकायत करने से RBI नियमों के तहत सुरक्षा मिलती है।",
          "24 ਘੰਟੇ ਲੰਘਣ 'ਤੇ ਵੀ cybercrime.gov.in ਅਤੇ ਆਪਣੇ ਬੈਂਕ ਵਿੱਚ ਲਿਖਤੀ ਸ਼ਿਕਾਇਤ ਨਾਲ RBI ਨਿਯਮਾਂ ਤਹਿਤ ਸੁਰੱਖਿਆ ਮਿਲਦੀ ਹੈ।",
        ],
        statute: "RBI Circular on Customer Liability & Section 66D IT Act",
        steps: [
          [
            "Lodge a formal cyber complaint on cybercrime.gov.in and save the PDF acknowledgment.",
            "cybercrime.gov.in पर औपचारिक शिकायत दर्ज करके PDF रसीद सुरक्षित रखें।",
            "cybercrime.gov.in 'ਤੇ ਸ਼ਿਕਾਇਤ ਦਰਜ ਕਰਕੇ PDF ਰਸੀਦ ਸੁਰੱਖਿਅਤ ਰੱਖੋ।",
          ],
          [
            "Submit a written dispute with that acknowledgment to your home bank branch within 3 days.",
            "3 दिनों के भीतर अपनी बैंक शाखा में उस रसीद के साथ लिखित विवाद जमा करें।",
            "3 ਦਿਨਾਂ ਅੰਦਰ ਆਪਣੀ ਬੈਂਕ ਸ਼ਾਖਾ ਵਿੱਚ ਰਸੀਦ ਸਮੇਤ ਲਿਖਤੀ ਵਿਵਾਦ ਦਿਓ।",
          ],
          [
            "Promptly reported unauthorized electronic transactions qualify for limited or zero customer liability under RBI rules.",
            "समय पर रिपोर्ट किए गए अनधिकृत ऑनलाइन लेन-देन पर RBI नियमों के तहत ग्राहक देयता शून्य या सीमित हो सकती है।",
            "ਸਮੇਂ ਸਿਰ ਰਿਪੋਰਟ ਕੀਤੇ ਅਣਅਧਿਕਾਰਤ ਲੈਣ-ਦੇਣ 'ਤੇ RBI ਨਿਯਮਾਂ ਤਹਿਤ ਗਾਹਕ ਜ਼ਿੰਮੇਵਾਰੀ ਘੱਟ ਜਾਂ ਜ਼ੀਰੋ ਹੋ ਸਕਦੀ ਹੈ।",
          ],
        ],
        helpline: ["Cyber Helpline: 1930 | cybercrime.gov.in", "साइबर हेल्पलाइन: 1930 | cybercrime.gov.in", "ਸਾਈਬਰ ਹੈਲਪਲਾਈਨ: 1930 | cybercrime.gov.in"],
        dial: "1930",
      },
    },
  },
  {
    id: "consumer",
    icon: "🛍️",
    title: ["Seller / Company Cheated Me & Won't Refund", "कंपनी ने ठगा या रिफंड देने से मना किया", "ਕੰਪਨੀ ਨੇ ਠੱਗੀ ਕੀਤੀ ਜਾਂ ਰਿਫੰਡ ਨਹੀਂ ਦਿੱਤਾ"],
    subtitle: ["Consumer rights for defective products, flight/hotel cancellations, or service delays", "खराब सामान या सेवा में कमी पर बिना वकील अदालत जाने का तरीका", "ਬਿਨਾਂ ਵਕੀਲ ਖਪਤਕਾਰ ਅਦਾਲਤ ਵਿੱਚ ਸ਼ਿਕਾਇਤ ਦਰਜ ਕਰਨ ਦਾ ਤਰੀਕਾ"],
    questions: {
      step1: {
        question: [
          "What is the total value of the goods/services paid as consideration?",
          "आपके द्वारा भुगतान की गई वस्तु/सेवा का कुल मूल्य कितना है?",
          "ਤੁਹਾਡੇ ਵੱਲੋਂ ਭੁਗਤਾਨ ਕੀਤੀ ਵਸਤੂ/ਸੇਵਾ ਦੀ ਕੁੱਲ ਕੀਮਤ ਕਿੰਨੀ ਹੈ?",
        ],
        subtitle: [
          "Indian Consumer Commissions are divided by monetary value paid:",
          "भारतीय उपभोक्ता आयोग भुगतान राशि के आधार पर निर्धारित होते हैं:",
          "ਭਾਰਤੀ ਖਪਤਕਾਰ ਕਮਿਸ਼ਨ ਅਦਾ ਕੀਤੀ ਰਕਮ ਦੇ ਆਧਾਰ 'ਤੇ ਵੰਡੇ ਗਏ ਹਨ:",
        ],
        options: [
          {
            id: "district",
            icon: "🏷️",
            title: [
              "Up to ₹50 Lakhs (Phones, laptops, appliances, travel, fees)",
              "₹50 लाख तक (फोन, लैपटॉप, उपकरण, यात्रा, फीस)",
              "₹50 ਲੱਖ ਤੱਕ (ਫ਼ੋਨ, ਲੈਪਟਾਪ, ਯਾਤਰਾ, ਫੀਸ)",
            ],
            detail: [
              "Most everyday citizen consumer disputes fall into this bracket.",
              "अधिकांश आम उपभोक्ता विवाद इसी श्रेणी में आते हैं।",
              "ਜ਼ਿਆਦਾਤਰ ਆਮ ਖਪਤਕਾਰ ਵਿਵਾਦ ਇਸ ਸ਼੍ਰੇਣੀ ਵਿੱਚ ਆਉਂਦੇ ਹਨ।",
            ],
            next: "res_district",
          },
          {
            id: "state",
            icon: "🏢",
            title: [
              "₹50 Lakhs to ₹2 Crores (Real estate flats, luxury vehicles)",
              "₹50 लाख से ₹2 करोड़ (फ्लैट, महंगे वाहन)",
              "₹50 ਲੱਖ ਤੋਂ ₹2 ਕਰੋੜ (ਫਲੈਟ, ਮਹਿੰਗੀਆਂ ਗੱਡੀਆਂ)",
            ],
            detail: [
              "Medium to high-value consumer disputes.",
              "मध्यम से उच्च मूल्य के उपभोक्ता विवाद।",
              "ਦਰਮਿਆਨੇ ਤੋਂ ਉੱਚ ਮੁੱਲ ਦੇ ਵਿਵਾਦ।",
            ],
            next: "res_state",
          },
          {
            id: "national",
            icon: "🏛️",
            title: [
              "Above ₹2 Crores (Major commercial/builder disputes)",
              "₹2 करोड़ से अधिक (बड़े बिल्डर/वाणिज्यिक विवाद)",
              "₹2 ਕਰੋੜ ਤੋਂ ਵੱਧ (ਵੱਡੇ ਬਿਲਡਰ/ਵਪਾਰਕ ਵਿਵਾਦ)",
            ],
            detail: [
              "Handled directly by the National Commission (NCDRC) in New Delhi.",
              "नई दिल्ली स्थित राष्ट्रीय उपभोक्ता आयोग (NCDRC) द्वारा देखा जाता है।",
              "ਨਵੀਂ ਦਿੱਲੀ ਸਥਿਤ ਕੌਮੀ ਖਪਤਕਾਰ ਕਮਿਸ਼ਨ (NCDRC) ਵੱਲੋਂ ਸੁਣਿਆ ਜਾਂਦਾ ਹੈ।",
            ],
            next: "res_national",
          },
        ],
      },
    },
    results: {
      res_district: {
        type: "safe",
        badge: ["NO LAWYER REQUIRED", "वकील अनिवार्य नहीं", "ਵਕੀਲ ਜ਼ਰੂਰੀ ਨਹੀਂ"],
        title: [
          "FILE AT YOUR LOCAL DISTRICT CONSUMER COMMISSION OR ONLINE",
          "अपने ज़िले के उपभोक्ता आयोग में या ऑनलाइन शिकायत दर्ज करें",
          "ਆਪਣੇ ਜ਼ਿਲ੍ਹੇ ਦੇ ਖਪਤਕਾਰ ਕਮਿਸ਼ਨ ਜਾਂ ਆਨਲਾਈਨ ਸ਼ਿਕਾਇਤ ਦਰਜ ਕਰੋ",
        ],
        summary: [
          "You can file a consumer complaint online (e-Jagriti / e-Daakhil) without hiring a private lawyer, in the district where YOU live.",
          "आप बिना निजी वकील के अपने निवास ज़िले में ही ऑनलाइन (e-Jagriti / e-Daakhil) शिकायत दर्ज कर सकते हैं।",
          "ਤੁਸੀਂ ਬਿਨਾਂ ਨਿੱਜੀ ਵਕੀਲ ਦੇ ਆਪਣੇ ਜ਼ਿਲ੍ਹੇ ਵਿੱਚ ਹੀ ਆਨਲਾਈਨ (e-Jagriti / e-Daakhil) ਸ਼ਿਕਾਇਤ ਦਰਜ ਕਰ ਸਕਦੇ ਹੋ।",
        ],
        statute: "Section 34 Consumer Protection Act, 2019",
        steps: [
          [
            "Send a formal 15-day Legal Notice using our 'AI Legal Drafting Studio'.",
            "हमारे 'AI Legal Drafting Studio' से 15-दिवसीय कानूनी नोटिस भेजें।",
            "ਸਾਡੇ 'AI Legal Drafting Studio' ਰਾਹੀਂ 15-ਦਿਨਾਂ ਦਾ ਕਾਨੂੰਨੀ ਨੋਟਿਸ ਭੇਜੋ।",
          ],
          [
            "If they refuse to refund, file online via the official Consumer Commission e-filing portal (e-Jagriti / edaakhil.nic.in).",
            "रिफंड न मिलने पर आधिकारिक उपभोक्ता ई-फाइलिंग पोर्टल (e-Jagriti / edaakhil.nic.in) पर शिकायत दर्ज करें।",
            "ਰਿਫੰਡ ਨਾ ਮਿਲਣ 'ਤੇ ਅਧਿਕਾਰਤ ਪੋਰਟਲ (e-Jagriti / edaakhil.nic.in) 'ਤੇ ਸ਼ਿਕਾਇਤ ਦਰਜ ਕਰੋ।",
          ],
          [
            "Attach invoice, payment proof, and email/WhatsApp chat records.",
            "बिल, भुगतान प्रमाण और ईमेल/व्हाट्सऐप चैट संलग्न करें।",
            "ਬਿੱਲ, ਭੁਗਤਾਨ ਸਬੂਤ ਅਤੇ ਈਮੇਲ/ਵਟਸਐਪ ਚੈਟ ਨਾਲ ਲਾਓ।",
          ],
          [
            "You can file where YOU reside, not just where the company is headquartered.",
            "आप अपने निवास स्थान के ज़िले में केस दायर कर सकते हैं, कंपनी के मुख्यालय जाना ज़रूरी नहीं।",
            "ਤੁਸੀਂ ਆਪਣੇ ਰਹਿਣ ਵਾਲੇ ਜ਼ਿਲ੍ਹੇ ਵਿੱਚ ਕੇਸ ਦਰਜ ਕਰ ਸਕਦੇ ਹੋ।",
          ],
        ],
        helpline: ["National Consumer Helpline: 1915", "राष्ट्रीय उपभोक्ता हेल्पलाइन: 1915", "ਰਾਸ਼ਟਰੀ ਖਪਤਕਾਰ ਹੈਲਪਲਾਈਨ: 1915"],
        dial: "1915",
      },
      res_state: {
        type: "warning",
        badge: ["STATE COMMISSION", "राज्य आयोग", "ਰਾਜ ਕਮਿਸ਼ਨ"],
        title: [
          "STATE CONSUMER COMMISSION (SCDRC)",
          "राज्य उपभोक्ता विवाद प्रतितोष आयोग (SCDRC)",
          "ਰਾਜ ਖਪਤਕਾਰ ਵਿਵਾਦ ਨਿਵਾਰਨ ਕਮਿਸ਼ਨ (SCDRC)",
        ],
        summary: [
          "Claims where paid consideration is between ₹50 Lakhs and ₹2 Crores lie before the State Consumer Commission.",
          "₹50 लाख से ₹2 करोड़ तक के मामले राज्य उपभोक्ता आयोग में दर्ज होते हैं।",
          "₹50 ਲੱਖ ਤੋਂ ₹2 ਕਰੋੜ ਤੱਕ ਦੇ ਮਾਮਲੇ ਰਾਜ ਖਪਤਕਾਰ ਕਮਿਸ਼ਨ ਵਿੱਚ ਦਰਜ ਹੁੰਦੇ ਹਨ।",
        ],
        statute: "Section 47 Consumer Protection Act, 2019",
        steps: [
          [
            "Serve a formal notice with itemized loss computation.",
            "नुकसान के विस्तृत विवरण के साथ औपचारिक नोटिस भेजें।",
            "ਨੁਕਸਾਨ ਦੇ ਵੇਰਵੇ ਨਾਲ ਲਿਖਤੀ ਨੋਟਿਸ ਭੇਜੋ।",
          ],
          [
            "File complaint before the State Commission Bench in your state capital.",
            "अपनी राज्य राजधानी स्थित राज्य आयोग में शिकायत दर्ज करें।",
            "ਆਪਣੀ ਰਾਜਧਾਨੀ ਸਥਿਤ ਰਾਜ ਕਮਿਸ਼ਨ ਅੱਗੇ ਸ਼ਿਕਾਇਤ ਦਰਜ ਕਰੋ।",
          ],
          [
            "Court fee is nominal compared to regular civil suits.",
            "सामान्य दीवानी मुकदमों की तुलना में यहां शुल्क बहुत कम होता है।",
            "ਆਮ ਦੀਵਾਨੀ ਕੇਸਾਂ ਦੇ ਮੁਕਾਬਲੇ ਫੀਸ ਬਹੁਤ ਘੱਟ ਹੁੰਦੀ ਹੈ।",
          ],
        ],
        helpline: ["National Consumer Helpline: 1915", "राष्ट्रीय उपभोक्ता हेल्पलाइन: 1915", "ਰਾਸ਼ਟਰੀ ਖਪਤਕਾਰ ਹੈਲਪਲਾਈਨ: 1915"],
        dial: "1915",
      },
      res_national: {
        type: "warning",
        badge: ["APEX CONSUMER COURT", "शीर्ष उपभोक्ता आयोग", "ਸਿਖਰਲਾ ਖਪਤਕਾਰ ਕਮਿਸ਼ਨ"],
        title: [
          "NATIONAL CONSUMER COMMISSION (NCDRC, NEW DELHI)",
          "राष्ट्रीय उपभोक्ता आयोग (NCDRC, नई दिल्ली)",
          "ਕੌਮੀ ਖਪਤਕਾਰ ਕਮਿਸ਼ਨ (NCDRC, ਨਵੀਂ ਦਿੱਲੀ)",
        ],
        summary: [
          "Claims where paid consideration exceeds ₹2 Crores have original jurisdiction before the NCDRC in New Delhi.",
          "₹2 करोड़ से अधिक भुगतान वाले मामलों की मूल सुनवाई NCDRC, नई दिल्ली में होती है।",
          "₹2 ਕਰੋੜ ਤੋਂ ਵੱਧ ਦੇ ਮਾਮਲਿਆਂ ਦੀ ਸਿੱਧੀ ਸੁਣਵਾਈ NCDRC, ਨਵੀਂ ਦਿੱਲੀ ਵਿੱਚ ਹੁੰਦੀ ਹੈ।",
        ],
        statute: "Section 58 Consumer Protection Act, 2019",
        steps: [
          [
            "High-value disputes generally benefit from structured legal documentation and representation.",
            "उच्च मूल्य वाले विवादों में व्यवस्थित दस्तावेज़ीकरण और वकील की सलाह उपयोगी होती है।",
            "ਵੱਡੇ ਵਿਵਾਦਾਂ ਵਿੱਚ ਪੂਰੇ ਦਸਤਾਵੇਜ਼ ਅਤੇ ਵਕੀਲ ਦੀ ਸਲਾਹ ਲਾਭਦਾਇਕ ਹੁੰਦੀ ਹੈ।",
          ],
          [
            "Appeal from NCDRC lies before the Supreme Court of India.",
            "NCDRC के आदेश के विरुद्ध अपील भारत के सर्वोच्च न्यायालय में होती है।",
            "NCDRC ਦੇ ਫ਼ੈਸਲੇ ਖ਼ਿਲਾਫ਼ ਅਪੀਲ ਸੁਪਰੀਮ ਕੋਰਟ ਵਿੱਚ ਹੁੰਦੀ ਹੈ।",
          ],
        ],
        helpline: ["National Consumer Helpline: 1915 | ncdrc.nic.in", "उपभोक्ता हेल्पलाइन: 1915 | ncdrc.nic.in", "ਖਪਤਕਾਰ ਹੈਲਪਲਾਈਨ: 1915 | ncdrc.nic.in"],
        dial: "1915",
      },
    },
  },
];

export default function DecisionTrees() {
  const { tr } = useLang();
  const [selectedSituationId, setSelectedSituationId] = useState("police");
  const [currentNodeId, setCurrentNodeId] = useState("step1");
  const [history, setHistory] = useState([]);

  const activeSituation = SITUATIONS.find((s) => s.id === selectedSituationId) || SITUATIONS[0];
  const currentNode = activeSituation.questions[currentNodeId];
  const activeResult = activeSituation.results[currentNodeId];

  const handleSelectSituation = (id) => {
    setSelectedSituationId(id);
    setCurrentNodeId("step1");
    setHistory([]);
  };

  const handleSelectOption = (opt) => {
    setHistory((prev) => [...prev, { nodeId: currentNodeId, chosen: tr(...opt.title) }]);
    setCurrentNodeId(opt.next);
  };

  const handleReset = () => {
    setCurrentNodeId("step1");
    setHistory([]);
  };

  const handleGoBack = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setCurrentNodeId(prev.nodeId);
  };

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="card card-accent card-raised p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-line">
          <div className="flex items-center gap-2.5">
            <span className="tone-icon-sm" style={{ background: "rgba(16,185,129,0.12)", color: "#10b981" }}>
              <Shield size={18} />
            </span>
            <div>
              <h2 className="text-xl font-bold font-display text-ink">
                {tr(
                  "Interactive Legal Problem Solver",
                  "सरल कानूनी समस्या समाधान",
                  "ਸਰਲ ਕਾਨੂੰਨੀ ਸਮੱਸਿਆ ਹੱਲ"
                )}
              </h2>
              <p className="text-xs text-muted mt-0.5">
                {tr(
                  "Choose your real-world situation and answer 2 simple questions to find your exact legal rights and immediate next steps.",
                  "अपनी वास्तविक समस्या चुनें और 2 सरल प्रश्नों के उत्तर देकर अपने कानूनी अधिकार व तत्काल कदम जानें।",
                  "ਆਪਣੀ ਸਮੱਸਿਆ ਚੁਣੋ ਅਤੇ 2 ਸਰਲ ਸਵਾਲਾਂ ਦੇ ਜਵਾਬ ਦੇ ਕੇ ਆਪਣੇ ਕਾਨੂੰਨੀ ਅਧਿਕਾਰ ਜਾਣੋ।"
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="btn btn-sm btn-ghost text-xs flex items-center gap-1.5 border border-line"
          >
            <RotateCcw size={13} />
            <span>{tr("Start Over", "पुनः शुरू करें", "ਮੁੜ ਸ਼ੁਰੂ ਕਰੋ")}</span>
          </button>
        </div>

        {/* 4 Everyday Real-Life Situations */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
          {SITUATIONS.map((s) => {
            const isSelected = s.id === selectedSituationId;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => handleSelectSituation(s.id)}
                className={`p-4 text-left rounded-2xl border transition-all flex flex-col justify-between ${
                  isSelected
                    ? "border-accent bg-accent/10 shadow-sm ring-1 ring-accent"
                    : "border-line bg-surface/40 hover:bg-surface/80"
                }`}
              >
                <div>
                  <div className="text-2xl mb-2">{s.icon}</div>
                  <div className="text-xs font-bold text-ink leading-snug">{tr(...s.title)}</div>
                  <div className="text-[11px] text-muted mt-1 leading-snug">{tr(...s.subtitle)}</div>
                </div>
                <div className="text-[10px] text-accent font-semibold mt-3 flex items-center gap-1">
                  <span>{tr("Resolve Situation", "समाधान देखें", "ਹੱਲ ਦੇਖੋ")}</span> &rarr;
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* QUESTION OR RESULT DISPLAY */}
      {currentNode ? (
        <div className="card card-accent card-raised p-6 sm:p-8 bg-surface border-2 border-line space-y-6 rounded-3xl">
          {/* Breadcrumb / Step tracker */}
          <div className="flex items-center justify-between text-xs text-muted pb-3 border-b border-line">
            <span className="font-extrabold text-accent uppercase tracking-wider text-xs">
              {tr("Step", "कदम", "ਕਦਮ")} {history.length + 1}
            </span>
            {history.length > 0 && (
              <button
                type="button"
                onClick={handleGoBack}
                className="text-xs text-accent hover:underline flex items-center gap-1 font-bold"
              >
                &larr; {tr("Back to previous question", "पिछले प्रश्न पर लौटें", "ਪਿਛਲੇ ਸਵਾਲ 'ਤੇ ਵਾਪਸ")}
              </button>
            )}
          </div>

          <div>
            <h3 className="text-xl sm:text-2xl font-black text-ink tracking-tight">
              {tr(...currentNode.question)}
            </h3>
            <p className="text-xs sm:text-sm text-muted mt-1.5 font-semibold leading-relaxed">
              {tr(...currentNode.subtitle)}
            </p>
          </div>

          {/* Options */}
          <div className="space-y-3">
            {currentNode.options.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectOption(opt)}
                className="w-full text-left p-4 sm:p-5 rounded-2xl border-2 border-line hover:border-amber-500 bg-surface-2/60 hover:bg-surface transition-all group flex items-start gap-4 shadow-xs"
              >
                <div className="text-2xl shrink-0 mt-0.5">{opt.icon}</div>
                <div className="flex-1">
                  <div className="text-sm sm:text-base font-extrabold text-ink group-hover:text-amber-800 dark:group-hover:text-amber-300 transition-colors">
                    {tr(...opt.title)}
                  </div>
                  <div className="text-xs text-muted mt-1 leading-relaxed font-semibold">
                    {tr(...opt.detail)}
                  </div>
                </div>
                <div className="p-2.5 rounded-full bg-surface group-hover:bg-amber-500 group-hover:text-slate-950 transition-all shrink-0 mt-1 border border-line shadow-xs">
                  <ArrowRight size={16} className="text-ink group-hover:text-slate-950" />
                </div>
              </button>
            ))}
          </div>
        </div>
      ) : activeResult ? (
        <div className="space-y-4">
          {/* Visual Verdict Banner */}
          <div
            className={`card p-6 sm:p-8 rounded-2xl border-2 shadow-sm ${
              activeResult.type === "safe"
                ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-950 dark:text-emerald-100"
                : activeResult.type === "danger"
                ? "bg-red-500/10 border-red-500/40 text-red-950 dark:text-red-100"
                : "bg-amber-500/10 border-amber-500/40 text-amber-950 dark:text-amber-100"
            }`}
          >
            <div className="flex items-start gap-4">
              <div
                className={`p-3.5 rounded-full text-white shadow-md shrink-0 ${
                  activeResult.type === "safe"
                    ? "bg-emerald-600"
                    : activeResult.type === "danger"
                    ? "bg-red-600"
                    : "bg-amber-500"
                }`}
              >
                {activeResult.type === "safe" ? (
                  <CheckCircle2 size={30} />
                ) : activeResult.type === "danger" ? (
                  <AlertOctagon size={30} />
                ) : (
                  <AlertTriangle size={30} />
                )}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="badge font-bold text-xs uppercase px-2.5 py-0.5 bg-black/10 dark:bg-white/10">
                    {tr(...activeResult.badge)}
                  </span>
                  <span className="text-xs font-semibold opacity-75">
                    {activeResult.statute}
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-extrabold mt-1.5 leading-snug">
                  {tr(...activeResult.title)}
                </h3>
                <p className="text-xs sm:text-sm mt-2 leading-relaxed opacity-90">
                  {tr(...activeResult.summary)}
                </p>
              </div>
            </div>
          </div>

          {/* Action Checklist & Helpline */}
          <div className="card card-accent card-raised p-6 sm:p-8 bg-surface border border-line space-y-5">
            <div>
              <h4 className="text-sm font-bold text-ink uppercase tracking-wider flex items-center gap-2">
                <CheckCircle2 size={16} className="text-emerald-500" />
                {tr("What you must do right now (Action Checklist):", "आपको अभी क्या करना चाहिए (कार्रवाई सूची):", "ਤੁਹਾਨੂੰ ਹੁਣ ਕੀ ਕਰਨਾ ਚਾਹੀਦਾ ਹੈ:")}
              </h4>
              <ul className="mt-3 space-y-2.5">
                {activeResult.steps.map((st, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-xs sm:text-sm text-ink leading-relaxed">
                    <span className="w-5 h-5 rounded-full bg-accent/10 text-accent font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span>{tr(...st)}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Helpline Call Box */}
            <div className="p-4 rounded-xl bg-surface/70 border border-line flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2.5 text-xs text-muted">
                <PhoneCall size={16} className="text-accent shrink-0" />
                <span>
                  <strong>{tr("Official Helpline:", "आधिकारिक हेल्पलाइन:", "ਅਧਿਕਾਰਤ ਹੈਲਪਲਾਈਨ:")}</strong>{" "}
                  {tr(...activeResult.helpline)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {activeResult.dial && (
                  <a
                    href={`tel:${activeResult.dial}`}
                    className="btn btn-sm btn-primary text-xs font-bold flex items-center gap-1"
                  >
                    <PhoneCall size={13} />
                    <span>{tr(`Call ${activeResult.dial}`, `${activeResult.dial} पर कॉल करें`, `${activeResult.dial} 'ਤੇ ਕਾਲ ਕਰੋ`)}</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleReset}
                  className="btn btn-sm btn-ghost border border-line text-xs font-semibold"
                >
                  {tr("Test Another Situation", "दूसरी समस्या का समाधान देखें", "ਹੋਰ ਸਮੱਸਿਆ ਦਾ ਹੱਲ ਦੇਖੋ")}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
