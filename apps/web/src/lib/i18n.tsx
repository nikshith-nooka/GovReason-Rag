"use client";

// Interface language for the main flows (Life events, What if, Ask): English, Hindi, Telugu. The Hindi and Telugu text
// is a machine-written translation (by the AI coding assistant, 21 Dec 2026), not reviewed by Nikshith or a native
// speaker, and the page says so. The choice is kept in this browser only (Your data shows and deletes it).
import { useEffect, useSyncExternalStore } from "react";
import metrics from "../../../../eval/metrics.json";

export const LANG_KEY = "govreasonrag_lang";
export type Lang = "en" | "hi" | "te";
export const LANGS: { id: Lang; name: string }[] = [{ id: "en", name: "English" }, { id: "hi", name: "हिन्दी" }, { id: "te", name: "తెలుగు" }];

const listeners = new Set<() => void>();
const read = (): Lang => {
  const v = typeof localStorage === "undefined" ? null : localStorage.getItem(LANG_KEY);
  return v === "hi" || v === "te" ? v : "en";
};
export function setLang(l: Lang) {
  if (l === "en") localStorage.removeItem(LANG_KEY); else localStorage.setItem(LANG_KEY, l);
  document.documentElement.lang = l;
  listeners.forEach((f) => f());
}
const subscribe = (f: () => void) => { listeners.add(f); return () => listeners.delete(f); };
export const useLang = () => useSyncExternalStore(subscribe, read, () => "en" as Lang);

const EN = {
  notice: "",
  langLabel: "Language",
  // Life events
  leTitle: "What happened in your life?",
  leIntro: "Tell us in your own words, or pick one below. We show the schemes that can help, and check your details against their rules.",
  leSay: "Say it in your words",
  lePlaceholder: "For example: I lost my job last month",
  leFind: "Find my event",
  leLocal: "English, Hindi or Telugu. This runs on your phone or computer; the words are not sent anywhere.",
  leThink: "We think this is about:",
  leNotRight: "Not right? Pick another one below.",
  leUnsure: "We are not sure what this is about. Please pick one below.",
  lePick: "Or pick one",
  leDetails: "A few details (you can skip any)",
  leDetailsWhy: "Each detail you give lets the rules decide more schemes. Nothing is saved.",
  leShow: "Show schemes for:",
  leMatch: "schemes match:",
  state: "State", age: "Age (years)", income: "Family income in a year (₹)", gender: "Gender", citizen: "Indian citizen?",
  notSaying: "Not saying", woman: "Woman", man: "Man", other: "Other", yes: "Yes", no: "No",
  disclaimer: "Not an official eligibility decision. Rules in this catalogue were mostly extracted by scripts; confirm on the official portal.",
  ev_job_loss: "I lost my job", ev_new_baby: "We are having a baby", ev_farming: "I started farming", ev_senior: "I or my parent turned 60",
  ev_disability: "I have a disability", ev_student: "I am going to college", ev_widow: "My husband died", ev_housing: "We need a house",
  ev_business: "I want to start a business", ev_illness: "Someone is very ill", ev_marriage: "A marriage in the family",
  // What if
  wiTitle: "What if something changes?",
  wiIntro: "Give your details as they are now. Then change one thing, and see which schemes open or close. The same rules as the rest of the site decide.",
  wiNow: "1. You now (skip what you like)", wiChange: "2. Change one thing", wiWhat: "What changes", wiNew: "New value", wiSee: "See what changes",
  // Ask
  askTitle: "Ask about a scheme",
  askIntro: "Name a scheme and give your state, age, annual family income and any other detail that matters. Nothing is assumed: if a detail is missing, the assistant asks for it.",
  askPlaceholder: "Ask about eligibility, compare schemes, income thresholds, or required documents...",
  understood: "We read your question as:",
  indicWeak: (n: number, en: number) => `Search in Hindi and Telugu is experimental: in our test it found the right scheme for ${n} in 10 questions (English: ${en} in 10). Life events work much better in Hindi and Telugu.`,
  // Voice
  mic: "Speak", micStop: "Stop and use the text", micLoading: "Downloading the voice model (about 41 MB, once)", micWorking: "Turning speech into text on this device",
  micNote: "Your voice stays on this device. Check the text before you send it.",
  micEnglishOnly: "Voice input works in English only for now. Please type in Hindi or Telugu.",
  micError: "The microphone could not be used. Allow it in the browser, or type instead.",
  // Navigation (pill nav and Features menu)
  navFeatures: "Features", navExplore: "Explore schemes", navHow: "How it works", navAbout: "About", navAsk: "Ask GovReason",
  navItems: {
    "/assistant": ["Ask a question", "Verdict, each rule checked, and its source"],
    "/life-events": ["Life events", "Schemes a change in your life can open"],
    "/what-if": ["What if", "Change one detail, see what opens or closes"],
    "/eligibility": ["Eligibility check", "A short form, checked by the written rules"],
    "/schemes": ["Popular schemes", "23 well-known schemes, filtered in your browser"],
    "/timeline": ["Versions", "Recorded versions of a scheme and their dates"],
    "/compare": ["Compare", "An older and the current version side by side"],
    "/evidence": ["Sources", "Stored citations, with a live link check"],
    "/dashboard": ["Catalogue", "Counts for the catalogue and the API status"],
    "/your-data": ["Your data", "What this browser keeps, and a delete button"],
  } as Record<string, [string, string]>,
  // Ask
  askSuggest: "Try one of these",
  askLoading: "Searching the catalogue and checking the written rules…",
  askLoadingNote: "Nothing is generated: keyword search finds the scheme, then its written rules are checked.",
  askCopy: "Copy answer", askCopied: "Copied",
  askShowEvidence: "Show evidence and sources", askHideEvidence: "Hide evidence and sources",
  askRules: "Rules checked", askMet: "Met", askNotMet: "Not met", askNeeded: "Still needed",
  askWhy: "Why this verdict", askSources: "Sources", askDocs: "Documents usually asked for", askPortal: "Open the official portal",
  askAddDetail: "Add a detail", askNew: "New question", askMeantFor: "Meant for", askNoRule: "No rule was checked.", askNoCitation: "No citation recorded.",
  askSystem: "System details",
  notOfficial: "Not an official eligibility decision. Confirm on the official portal.",
};
type Strings = typeof EN;

const HI: Strings = {
  notice: "यह अनुवाद मशीन से लिखा गया है, अभी जाँचा नहीं गया।",
  langLabel: "भाषा",
  leTitle: "आपके जीवन में क्या हुआ?",
  leIntro: "अपने शब्दों में बताइए, या नीचे से एक चुनिए। हम वे योजनाएँ दिखाते हैं जो मदद कर सकती हैं, और आपकी जानकारी को उनके नियमों से जाँचते हैं।",
  leSay: "अपने शब्दों में बताइए",
  lePlaceholder: "जैसे: पिछले महीने मेरी नौकरी चली गई",
  leFind: "मेरी घटना खोजें",
  leLocal: "अंग्रेज़ी, हिन्दी या तेलुगु। यह आपके फ़ोन या कंप्यूटर पर ही चलता है; शब्द कहीं नहीं भेजे जाते।",
  leThink: "हमें लगता है यह इसके बारे में है:",
  leNotRight: "सही नहीं? नीचे से दूसरा चुनिए।",
  leUnsure: "हमें पक्का नहीं पता यह किस बारे में है। कृपया नीचे से एक चुनिए।",
  lePick: "या एक चुनिए",
  leDetails: "कुछ जानकारी (कोई भी छोड़ सकते हैं)",
  leDetailsWhy: "हर जानकारी से नियम ज़्यादा योजनाओं पर फ़ैसला कर पाते हैं। कुछ भी सेव नहीं होता।",
  leShow: "इसके लिए योजनाएँ दिखाएँ:",
  leMatch: "योजनाएँ मिलीं:",
  state: "राज्य", age: "उम्र (साल)", income: "परिवार की सालाना आय (₹)", gender: "लिंग", citizen: "भारतीय नागरिक?",
  notSaying: "नहीं बताना", woman: "महिला", man: "पुरुष", other: "अन्य", yes: "हाँ", no: "नहीं",
  disclaimer: "यह सरकारी पात्रता फ़ैसला नहीं है। इस सूची के ज़्यादातर नियम स्क्रिप्ट से निकाले गए हैं; आधिकारिक पोर्टल पर पक्का करें।",
  ev_job_loss: "मेरी नौकरी चली गई", ev_new_baby: "हमारे घर बच्चा आने वाला है / हुआ है", ev_farming: "मैंने खेती शुरू की", ev_senior: "मैं या मेरे माता-पिता 60 के हुए",
  ev_disability: "मुझे विकलांगता है", ev_student: "मैं कॉलेज जा रहा/रही हूँ", ev_widow: "मेरे पति नहीं रहे", ev_housing: "हमें घर चाहिए",
  ev_business: "मैं व्यापार शुरू करना चाहता/चाहती हूँ", ev_illness: "कोई बहुत बीमार है", ev_marriage: "परिवार में शादी",
  wiTitle: "अगर कुछ बदल जाए तो?",
  wiIntro: "अपनी अभी की जानकारी दीजिए। फिर एक चीज़ बदलिए, और देखिए कौन-सी योजनाएँ खुलती या बंद होती हैं। वही नियम फ़ैसला करते हैं।",
  wiNow: "1. आप अभी (जो चाहें छोड़ दें)", wiChange: "2. एक चीज़ बदलिए", wiWhat: "क्या बदलेगा", wiNew: "नया मान", wiSee: "देखिए क्या बदलता है",
  askTitle: "किसी योजना के बारे में पूछिए",
  askIntro: "योजना का नाम लिखिए और अपना राज्य, उम्र, परिवार की सालाना आय और ज़रूरी जानकारी दीजिए। कुछ भी मान नहीं लिया जाता: जानकारी कम हो तो हम पूछते हैं।",
  askPlaceholder: "पात्रता, आय सीमा या ज़रूरी कागज़ों के बारे में पूछिए...",
  understood: "हमने आपका सवाल ऐसे समझा:",
  indicWeak: (n: number, en: number) => `हिन्दी और तेलुगु में खोज अभी प्रयोग के तौर पर है: हमारी जाँच में इसने 10 में से ${n} सवालों के लिए सही योजना ढूँढी (अंग्रेज़ी: 10 में से ${en})। हिन्दी और तेलुगु में "जीवन की घटनाएँ" पेज बहुत बेहतर काम करता है।`,
  mic: "बोलिए", micStop: "रोकें और लिखा हुआ लें", micLoading: "आवाज़ का मॉडल डाउनलोड हो रहा है (लगभग 41 MB, एक बार)", micWorking: "इसी डिवाइस पर आवाज़ को लिखे शब्दों में बदल रहे हैं",
  micNote: "आपकी आवाज़ इसी डिवाइस पर रहती है। भेजने से पहले लिखा हुआ जाँच लें।",
  micEnglishOnly: "आवाज़ से लिखना अभी सिर्फ़ अंग्रेज़ी में काम करता है। कृपया हिन्दी या तेलुगु में टाइप करें।",
  micError: "माइक्रोफ़ोन इस्तेमाल नहीं हो सका। ब्राउज़र में अनुमति दें, या टाइप करें।",
  navFeatures: "सुविधाएँ", navExplore: "योजनाएँ देखें", navHow: "यह कैसे काम करता है", navAbout: "परिचय", navAsk: "GovReason से पूछें",
  navItems: {
    "/assistant": ["सवाल पूछें", "फ़ैसला, जाँचा गया हर नियम, और उसका स्रोत"],
    "/life-events": ["जीवन की घटनाएँ", "जीवन में बदलाव से खुलने वाली योजनाएँ"],
    "/what-if": ["अगर ऐसा हो तो", "एक जानकारी बदलें, देखें क्या खुलता या बंद होता है"],
    "/eligibility": ["पात्रता जाँच", "एक छोटा फ़ॉर्म, लिखे हुए नियमों से जाँचा गया"],
    "/schemes": ["लोकप्रिय योजनाएँ", "23 जानी-मानी योजनाएँ, आपके ब्राउज़र में छाँटी गईं"],
    "/timeline": ["संस्करण", "किसी योजना के दर्ज संस्करण और उनकी तारीखें"],
    "/compare": ["तुलना", "पुराना और मौजूदा संस्करण साथ-साथ"],
    "/evidence": ["स्रोत", "सहेजे गए हवाले, लिंक की लाइव जाँच के साथ"],
    "/dashboard": ["सूची", "योजना-सूची की गिनती और API की स्थिति"],
    "/your-data": ["आपका डेटा", "यह ब्राउज़र क्या रखता है, और मिटाने का बटन"],
  },
  askSuggest: "इनमें से कोई आज़माइए",
  askLoading: "सूची में खोज रहे हैं और लिखे हुए नियम जाँच रहे हैं…",
  askLoadingNote: "कुछ भी गढ़ा नहीं जाता: कीवर्ड खोज योजना ढूँढती है, फिर उसके लिखे हुए नियम जाँचे जाते हैं।",
  askCopy: "जवाब कॉपी करें", askCopied: "कॉपी हो गया",
  askShowEvidence: "सबूत और स्रोत दिखाएँ", askHideEvidence: "सबूत और स्रोत छिपाएँ",
  askRules: "जाँचे गए नियम", askMet: "पूरा हुआ", askNotMet: "पूरा नहीं हुआ", askNeeded: "अभी चाहिए",
  askWhy: "यह फ़ैसला क्यों", askSources: "स्रोत", askDocs: "आम तौर पर माँगे जाने वाले कागज़", askPortal: "आधिकारिक पोर्टल खोलें",
  askAddDetail: "एक जानकारी जोड़ें", askNew: "नया सवाल", askMeantFor: "किसके लिए", askNoRule: "कोई नियम नहीं जाँचा गया।", askNoCitation: "कोई हवाला दर्ज नहीं है।",
  askSystem: "सिस्टम की जानकारी",
  notOfficial: "यह सरकारी पात्रता फ़ैसला नहीं है। आधिकारिक पोर्टल पर पक्का करें।",
};

const TE: Strings = {
  notice: "ఈ అనువాదం యంత్రం రాసింది, ఇంకా తనిఖీ చేయలేదు.",
  langLabel: "భాష",
  leTitle: "మీ జీవితంలో ఏం జరిగింది?",
  leIntro: "మీ మాటల్లో చెప్పండి, లేదా కింద ఒకటి ఎంచుకోండి. సహాయం చేసే పథకాలను చూపిస్తాం, మీ వివరాలను వాటి నియమాలతో సరిచూస్తాం.",
  leSay: "మీ మాటల్లో చెప్పండి",
  lePlaceholder: "ఉదాహరణ: గత నెల నా ఉద్యోగం పోయింది",
  leFind: "నా సంఘటనను కనుగొను",
  leLocal: "ఇంగ్లీష్, హిందీ లేదా తెలుగు. ఇది మీ ఫోన్ లేదా కంప్యూటర్‌లోనే నడుస్తుంది; మాటలు ఎక్కడికీ పంపబడవు.",
  leThink: "ఇది దీని గురించి అనుకుంటున్నాం:",
  leNotRight: "సరి కాదా? కింద మరొకటి ఎంచుకోండి.",
  leUnsure: "ఇది దేని గురించో మాకు ఖచ్చితంగా తెలియదు. దయచేసి కింద ఒకటి ఎంచుకోండి.",
  lePick: "లేదా ఒకటి ఎంచుకోండి",
  leDetails: "కొన్ని వివరాలు (ఏదైనా వదిలేయవచ్చు)",
  leDetailsWhy: "మీరు ఇచ్చే ప్రతి వివరంతో నియమాలు ఎక్కువ పథకాలపై నిర్ణయం చెప్పగలవు. ఏదీ సేవ్ కాదు.",
  leShow: "వీటికి పథకాలు చూపించు:",
  leMatch: "పథకాలు సరిపోయాయి:",
  state: "రాష్ట్రం", age: "వయసు (సంవత్సరాలు)", income: "కుటుంబ వార్షిక ఆదాయం (₹)", gender: "లింగం", citizen: "భారత పౌరులా?",
  notSaying: "చెప్పను", woman: "స్త్రీ", man: "పురుషుడు", other: "ఇతర", yes: "అవును", no: "కాదు",
  disclaimer: "ఇది అధికారిక అర్హత నిర్ణయం కాదు. ఈ జాబితాలోని చాలా నియమాలు స్క్రిప్ట్‌లతో తీసినవి; అధికారిక పోర్టల్‌లో నిర్ధారించుకోండి.",
  ev_job_loss: "నా ఉద్యోగం పోయింది", ev_new_baby: "మాకు బిడ్డ పుట్టబోతోంది / పుట్టింది", ev_farming: "నేను వ్యవసాయం మొదలుపెట్టాను", ev_senior: "నాకు లేదా తల్లిదండ్రులకు 60 నిండాయి",
  ev_disability: "నాకు వైకల్యం ఉంది", ev_student: "నేను కాలేజీకి వెళ్తున్నాను", ev_widow: "నా భర్త చనిపోయారు", ev_housing: "మాకు ఇల్లు కావాలి",
  ev_business: "నేను వ్యాపారం మొదలుపెట్టాలి", ev_illness: "ఎవరికో తీవ్ర అనారోగ్యం", ev_marriage: "కుటుంబంలో పెళ్లి",
  wiTitle: "ఏదైనా మారితే ఏమవుతుంది?",
  wiIntro: "మీ ప్రస్తుత వివరాలు ఇవ్వండి. తర్వాత ఒకటి మార్చి, ఏ పథకాలు తెరుచుకుంటాయో లేదా మూసుకుంటాయో చూడండి. అవే నియమాలు నిర్ణయిస్తాయి.",
  wiNow: "1. ఇప్పుడు మీరు (కావాలంటే వదిలేయండి)", wiChange: "2. ఒకటి మార్చండి", wiWhat: "ఏది మారుతుంది", wiNew: "కొత్త విలువ", wiSee: "ఏం మారుతుందో చూడండి",
  askTitle: "ఒక పథకం గురించి అడగండి",
  askIntro: "పథకం పేరు, మీ రాష్ట్రం, వయసు, కుటుంబ వార్షిక ఆదాయం, అవసరమైన ఇతర వివరాలు చెప్పండి. ఏదీ ఊహించం: వివరం లేకపోతే అడుగుతాం.",
  askPlaceholder: "అర్హత, ఆదాయ పరిమితి, లేదా కావలసిన పత్రాల గురించి అడగండి...",
  understood: "మీ ప్రశ్నను ఇలా అర్థం చేసుకున్నాం:",
  indicWeak: (n: number, en: number) => `హిందీ, తెలుగులో వెతకడం ఇంకా ప్రయోగ దశలో ఉంది: మా పరీక్షలో 10 ప్రశ్నల్లో ${n} ప్రశ్నలకు సరైన పథకం దొరికింది (ఇంగ్లీష్: 10లో ${en}). హిందీ, తెలుగులో "జీవిత సంఘటనలు" పేజీ చాలా బాగా పనిచేస్తుంది.`,
  mic: "మాట్లాడండి", micStop: "ఆపి, రాసినది తీసుకో", micLoading: "వాయిస్ మోడల్ డౌన్‌లోడ్ అవుతోంది (సుమారు 41 MB, ఒక్కసారే)", micWorking: "ఈ పరికరంలోనే మాటను అక్షరాలుగా మారుస్తున్నాం",
  micNote: "మీ గొంతు ఈ పరికరంలోనే ఉంటుంది. పంపే ముందు రాసినది చూసుకోండి.",
  micEnglishOnly: "వాయిస్ ఇన్‌పుట్ ప్రస్తుతం ఇంగ్లీష్‌లో మాత్రమే పనిచేస్తుంది. దయచేసి హిందీ లేదా తెలుగులో టైప్ చేయండి.",
  micError: "మైక్రోఫోన్ వాడలేకపోయాం. బ్రౌజర్‌లో అనుమతి ఇవ్వండి, లేదా టైప్ చేయండి.",
  navFeatures: "సౌకర్యాలు", navExplore: "పథకాలు చూడండి", navHow: "ఇది ఎలా పనిచేస్తుంది", navAbout: "పరిచయం", navAsk: "GovReasonని అడగండి",
  navItems: {
    "/assistant": ["ప్రశ్న అడగండి", "నిర్ణయం, సరిచూసిన ప్రతి నియమం, దాని మూలం"],
    "/life-events": ["జీవిత సంఘటనలు", "జీవితంలో మార్పుతో తెరుచుకునే పథకాలు"],
    "/what-if": ["ఒకవేళ ఇలా అయితే", "ఒక వివరం మార్చి, ఏం తెరుచుకుంటుందో చూడండి"],
    "/eligibility": ["అర్హత తనిఖీ", "చిన్న ఫారం, రాసిన నియమాలతో సరిచూసినది"],
    "/schemes": ["ప్రముఖ పథకాలు", "23 ప్రముఖ పథకాలు, మీ బ్రౌజర్‌లోనే వడపోత"],
    "/timeline": ["వెర్షన్లు", "ఒక పథకం నమోదైన వెర్షన్లు, వాటి తేదీలు"],
    "/compare": ["పోలిక", "పాత, ప్రస్తుత వెర్షన్ పక్కపక్కనే"],
    "/evidence": ["మూలాలు", "భద్రపరిచిన ఆధారాలు, లింక్ లైవ్ తనిఖీతో"],
    "/dashboard": ["జాబితా", "పథకాల జాబితా లెక్కలు, API స్థితి"],
    "/your-data": ["మీ డేటా", "ఈ బ్రౌజర్ ఏం ఉంచుతుంది, తొలగించే బటన్"],
  },
  askSuggest: "వీటిలో ఒకటి ప్రయత్నించండి",
  askLoading: "జాబితాలో వెతుకుతున్నాం, రాసిన నియమాలు సరిచూస్తున్నాం…",
  askLoadingNote: "ఏదీ కల్పించం: కీవర్డ్ శోధన పథకాన్ని కనుగొంటుంది, తర్వాత దాని రాసిన నియమాలు సరిచూస్తాం.",
  askCopy: "జవాబు కాపీ చేయండి", askCopied: "కాపీ అయింది",
  askShowEvidence: "ఆధారాలు, మూలాలు చూపించు", askHideEvidence: "ఆధారాలు, మూలాలు దాచు",
  askRules: "సరిచూసిన నియమాలు", askMet: "నెరవేరింది", askNotMet: "నెరవేరలేదు", askNeeded: "ఇంకా కావాలి",
  askWhy: "ఈ నిర్ణయం ఎందుకు", askSources: "మూలాలు", askDocs: "సాధారణంగా అడిగే పత్రాలు", askPortal: "అధికారిక పోర్టల్ తెరవండి",
  askAddDetail: "ఒక వివరం జోడించండి", askNew: "కొత్త ప్రశ్న", askMeantFor: "ఎవరి కోసం", askNoRule: "ఏ నియమమూ సరిచూడలేదు.", askNoCitation: "ఏ ఆధారమూ నమోదు కాలేదు.",
  askSystem: "సిస్టమ్ వివరాలు",
  notOfficial: "ఇది అధికారిక అర్హత నిర్ణయం కాదు. అధికారిక పోర్టల్‌లో నిర్ధారించుకోండి.",
};

// Hit@1 from eval/metrics.json (eval/indic_eval.mjs), as "n in 10", so the warning on Ask is never typed in by hand.
const RUNS = metrics.indic.runs;
const in10 = (x: number) => Math.round(x * 10);
export const searchOdds = (lang: Lang) => ({ n: in10(lang === "te" ? RUNS.telugu_glossary.hit_at_1 : RUNS.hindi_glossary.hit_at_1), en: in10(RUNS.english.hit_at_1) });

export const STRINGS: Record<Lang, Strings> = { en: EN, hi: HI, te: TE };
export const useT = () => STRINGS[useLang()];

/** The language menu for the header. */
export function LanguagePicker() {
  const lang = useLang();
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  return (
    <label className="flex items-center gap-1 text-xs text-slate-700">
      <span className="sr-only">Language / भाषा / భాష</span>
      <select value={lang} onChange={(e) => setLang(e.target.value as Lang)} className="min-h-9 max-w-[5.25rem] cursor-pointer rounded-full border border-slate-200 bg-white/80 px-2 py-1 text-xs sm:max-w-none sm:px-2.5 font-medium text-slate-900 hover:border-blue-300" data-testid="lang-picker">
        {LANGS.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
      </select>
    </label>
  );
}

/** Shown at the top of a translated page until Nikshith reviews the translation. */
export function TranslationNotice() {
  const t = useT();
  if (!t.notice) return null;
  return <p className="rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900" data-testid="translation-notice">{t.notice} (Machine-written translation, not reviewed.)</p>;
}
