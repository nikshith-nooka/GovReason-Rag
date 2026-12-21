// Hindi and Telugu questions (script, romanised or mixed with English) turned into the English words the rest of the
// API understands: detail extraction (age, income, state, category, land, house) and BM25 retrieval over the English
// catalogue. A written glossary, no model. Written by the AI coding assistant on 21 Dec 2026, not reviewed by
// Nikshith; committed before the Hindi/Telugu question set (eval/indic_questions.json) was written.
// Words not in the glossary are kept as they are. English text without a romanised glossary word is not changed.

const HI_DIGITS = '०१२३४५६७८९', TE_DIGITS = '౦౧౨౩౪౫౬౭౮౯';
const INDIC = /[ऀ-ॿఀ-౿]/;

// Number words. Hindi 1-99 are separate words; Telugu tens and units combine ("అరవై ఐదు" = 65).
const HI_NUMS = `एक दो तीन चार पांच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस
पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस
चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ इकसठ बासठ तिरसठ
चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्यासी अस्सी इक्यासी बयासी
तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे`.split(/\s+/);
const NUM = new Map(HI_NUMS.map((w, i) => [w, i + 1]));
for (const [w, n] of Object.entries({
  'पाँच': 5, 'छः': 6, 'छै': 6, 'पन्द्रह': 15,
  'ఒకటి': 1, 'ఒక': 1, 'రెండు': 2, 'మూడు': 3, 'నాలుగు': 4, 'ఐదు': 5, 'అయిదు': 5, 'ఆరు': 6, 'ఏడు': 7, 'ఎనిమిది': 8, 'తొమ్మిది': 9, 'పది': 10,
  'పదకొండు': 11, 'పన్నెండు': 12, 'పదమూడు': 13, 'పద్నాలుగు': 14, 'పదిహేను': 15, 'పదహారు': 16, 'పదిహేడు': 17, 'పద్దెనిమిది': 18, 'పందొమ్మిది': 19,
  'ఇరవై': 20, 'ముప్పై': 30, 'నలభై': 40, 'యాభై': 50, 'అరవై': 60, 'డెబ్బై': 70, 'ఎనభై': 80, 'తొంభై': 90,
  'ఒకటిన్నర': 1.5, 'రెండున్నర': 2.5, 'మూడున్నర': 3.5, 'నాలుగున్నర': 4.5, 'ఐదున్నర': 5.5, 'ढाई': 2.5, 'डेढ़': 1.5, 'डेढ': 1.5,
})) NUM.set(w, n);
// Romanised number words count only before a multiplier or a "years" word ("do lakh", "60 saal"): "do", "das",
// "aaru" are also ordinary words.
const ROMAN_NUM = new Map(Object.entries({
  ek: 1, do: 2, teen: 3, char: 4, paanch: 5, panch: 5, chhe: 6, saat: 7, aath: 8, nau: 9, das: 10, bees: 20, tees: 30, chalis: 40, pachas: 50,
  saath: 60, sattar: 70, assi: 80, nabbe: 90, dhai: 2.5, dedh: 1.5,
  okati: 1, rendu: 2, moodu: 3, mudu: 3, naalugu: 4, aidu: 5, padi: 10, iravai: 20, muppai: 30, nalabhai: 40, yabhai: 50, aravai: 60, debbai: 70, enabhai: 80,
}));
const MULT = new Map(Object.entries({
  'सौ': 100, 'हज़ार': 1e3, 'हजार': 1e3, 'लाख': 1e5, 'करोड़': 1e7, 'करोड': 1e7,
  'వంద': 100, 'వందల': 100, 'నూరు': 100, 'వెయ్యి': 1e3, 'వేలు': 1e3, 'వేల': 1e3, 'లక్ష': 1e5, 'లక్షలు': 1e5, 'లక్షల': 1e5, 'కోటి': 1e7, 'కోట్లు': 1e7,
  hazaar: 1e3, hazar: 1e3, hajar: 1e3, lakh: 1e5, lac: 1e5, lakhs: 1e5, laksha: 1e5, lakshalu: 1e5, crore: 1e7, karod: 1e7, veyyi: 1e3, velu: 1e3,
  thousand: 1e3,
}));
const HALF_UP = new Map([['साढ़े', 0.5], ['साढे', 0.5], ['सवा', 0.25], ['पौने', -0.25]]);

// Phrases first (longest wins), then single words. Values are English words the extractor and BM25 know.
const STATES = {
  'आंध्र प्रदेश': 'andhra pradesh', 'ఆంధ్రప్రదేశ్': 'andhra pradesh', 'ఆంధ్ర ప్రదేశ్': 'andhra pradesh', 'ఆంధ్ర': 'andhra pradesh',
  'अरुणाचल प्रदेश': 'arunachal pradesh', 'అరుణాచల్ ప్రదేశ్': 'arunachal pradesh', 'असम': 'assam', 'అస్సాం': 'assam',
  'बिहार': 'bihar', 'బీహార్': 'bihar', 'छत्तीसगढ़': 'chhattisgarh', 'ఛత్తీస్‌గఢ్': 'chhattisgarh', 'गोवा': 'goa', 'గోవా': 'goa',
  'गुजरात': 'gujarat', 'గుజరాత్': 'gujarat', 'हरियाणा': 'haryana', 'హర్యానా': 'haryana', 'हिमाचल प्रदेश': 'himachal pradesh', 'హిమాచల్ ప్రదేశ్': 'himachal pradesh',
  'झारखंड': 'jharkhand', 'జార్ఖండ్': 'jharkhand', 'कर्नाटक': 'karnataka', 'కర్ణాటక': 'karnataka', 'केरल': 'kerala', 'కేరళ': 'kerala',
  'मध्य प्रदेश': 'madhya pradesh', 'మధ్యప్రదేశ్': 'madhya pradesh', 'మధ్య ప్రదేశ్': 'madhya pradesh', 'महाराष्ट्र': 'maharashtra', 'మహారాష్ట్ర': 'maharashtra',
  'मणिपुर': 'manipur', 'మణిపూర్': 'manipur', 'मेघालय': 'meghalaya', 'మేఘాలయ': 'meghalaya', 'मिजोरम': 'mizoram', 'మిజోరాం': 'mizoram',
  'नागालैंड': 'nagaland', 'నాగాలాండ్': 'nagaland', 'ओडिशा': 'odisha', 'उड़ीसा': 'odisha', 'ఒడిశా': 'odisha', 'पंजाब': 'punjab', 'పంజాబ్': 'punjab',
  'राजस्थान': 'rajasthan', 'రాజస్థాన్': 'rajasthan', 'सिक्किम': 'sikkim', 'సిక్కిం': 'sikkim', 'तमिलनाडु': 'tamil nadu', 'తమిళనాడు': 'tamil nadu',
  'तेलंगाना': 'telangana', 'తెలంగాణ': 'telangana', 'त्रिपुरा': 'tripura', 'త్రిపుర': 'tripura', 'उत्तर प्रदेश': 'uttar pradesh', 'ఉత్తరప్రదేశ్': 'uttar pradesh', 'ఉత్తర ప్రదేశ్': 'uttar pradesh',
  'उत्तराखंड': 'uttarakhand', 'ఉత్తరాఖండ్': 'uttarakhand', 'पश्चिम बंगाल': 'west bengal', 'పశ్చిమ బెంగాల్': 'west bengal', 'दिल्ली': 'delhi', 'ఢిల్లీ': 'delhi',
  'जम्मू कश्मीर': 'jammu and kashmir', 'जम्मू और कश्मीर': 'jammu and kashmir', 'జమ్మూ కాశ్మీర్': 'jammu and kashmir', 'लद्दाख': 'ladakh', 'లడఖ్': 'ladakh',
  'पुडुचेरी': 'puducherry', 'పుదుచ్చేరి': 'puducherry', 'चंडीगढ़': 'chandigarh', 'చండీగఢ్': 'chandigarh', 'लक्षद्वीप': 'lakshadweep', 'లక్షద్వీప్': 'lakshadweep',
  'अंडमान': 'andaman and nicobar islands', 'అండమాన్': 'andaman and nicobar islands',
};
const WORDS = {
  // details
  'उम्र': 'age', 'उमर': 'age', 'आयु': 'age', 'వయసు': 'age', 'వయస్సు': 'age', umar: 'age', umr: 'age', umra: 'age', vayasu: 'age', vayassu: 'age',
  'साल': 'years old', 'वर्ष': 'years old', 'बरस': 'years old', 'సంవత్సరాలు': 'years old', 'సంవత్సరాల': 'years old', 'సంవత్సరం': 'years old', 'ఏళ్లు': 'years old', 'ఏళ్ళు': 'years old', 'ఏళ్ల': 'years old',
  saal: 'years old', sal: 'years old', varsh: 'years old', ellu: 'years old', samvatsaralu: 'years old',
  'आय': 'income', 'आमदनी': 'income', 'कमाई': 'income', 'इनकम': 'income', 'ఆదాయం': 'income', 'ఆదాయము': 'income', 'సంపాదన': 'income', 'ఇన్కమ్': 'income',
  aay: 'income', aamdani: 'income', kamai: 'income', aadayam: 'income', sampadana: 'income',
  'सालाना': 'annual', 'वार्षिक': 'annual', 'ఏడాదికి': 'annual', 'సంవత్సరానికి': 'annual', salana: 'annual',
  'महीने': 'per month', 'महीना': 'per month', 'मासिक': 'per month', 'నెలకు': 'per month', 'నెల': 'per month', mahina: 'per month', mahine: 'per month', nelaku: 'per month',
  'रुपये': 'rupees', 'रुपए': 'rupees', 'रुपया': 'rupees', 'రూపాయలు': 'rupees', 'రూపాయల': 'rupees', rupaye: 'rupees', rupayalu: 'rupees',
  'एकड़': 'acre', 'एकड': 'acre', 'हेक्टेयर': 'hectare', 'ఎకరం': 'acre', 'ఎకరాలు': 'acre', 'ఎకరాల': 'acre', 'ఎకరా': 'acre', 'హెక్టారు': 'hectare', ekad: 'acre', ekaram: 'acre', ekaralu: 'acre',
  'गांव': 'village', 'गाँव': 'village', 'ग्रामीण': 'rural', 'शहर': 'city', 'शहरी': 'urban', 'గ్రామం': 'village', 'పల్లె': 'village', 'పట్టణం': 'town', 'నగరం': 'city', gaon: 'village', gaav: 'village', shahar: 'city', ooru: 'village',
  'जमीन': 'land', 'ज़मीन': 'land', 'खेत': 'farm land', 'భూమి': 'land', 'పొలం': 'farm land', zameen: 'land', polam: 'farm land',
  'हैदराबाद': 'hyderabad', 'హైదరాబాద్': 'hyderabad',
  'एससी': 'sc', 'एसटी': 'st', 'ओबीसी': 'obc', 'ईडब्ल्यूएस': 'ews', 'ఎస్సీ': 'sc', 'ఎస్టీ': 'st', 'ఓబీసీ': 'obc', 'బీసీ': 'obc', 'దళిత': 'sc',
  'अनुसूचित जाति': 'sc', 'अनुसूचित जनजाति': 'st', 'पिछड़ा वर्ग': 'obc', 'షెడ్యూల్డ్ కులం': 'sc', 'షెడ్యూల్డ్ తెగ': 'st', 'గిరిజన': 'tribal st',
  'पक्का घर नहीं': 'no pucca house', 'पक्का मकान नहीं': 'no pucca house', 'अपना घर नहीं': 'no pucca house', 'घर नहीं': 'no pucca house',
  'సొంత ఇల్లు లేదు': 'no pucca house', 'ఇల్లు లేదు': 'no pucca house', 'పక్కా ఇల్లు లేదు': 'no pucca house', 'पक्का घर है': 'own a pucca house', 'సొంత ఇల్లు ఉంది': 'own a pucca house',
  'आयकर नहीं': 'do not pay income tax', 'ఆదాయపు పన్ను కట్టను': 'do not pay income tax', 'आयकर': 'income tax', 'ఆదాయపు పన్ను': 'income tax',
  'मैं': 'i', 'मेरी': 'my', 'मेरा': 'my', 'मेरे': 'my', 'నేను': 'i', 'నా': 'my', 'నాకు': 'i',
  // topics (for retrieval)
  'पेंशन': 'pension', 'పింఛను': 'pension', 'పింఛన్': 'pension', 'పెన్షన్': 'pension', 'పించను': 'pension', pinchanu: 'pension',
  'विधवा': 'widow', 'వితంతు': 'widow', 'వితంతువు': 'widow', 'వితంతువులకు': 'widow', vidhwa: 'widow', vidhava: 'widow', vitantu: 'widow',
  'किसान': 'farmer', 'కిసాన్': 'kisan', 'రైతు': 'farmer', 'రైతులకు': 'farmer', 'రైతుని': 'farmer', 'రైతును': 'farmer', kisan: 'kisan farmer', raitu: 'farmer', rythu: 'farmer',
  'खेती': 'agriculture farming', 'कृषि': 'agriculture', 'వ్యవసాయం': 'agriculture farming', 'వ్యవసాయ': 'agriculture', kheti: 'agriculture farming', vyavasayam: 'agriculture farming',
  'फसल': 'crop', 'పంట': 'crop', 'सिंचाई': 'irrigation', 'నీటిపారుదల': 'irrigation', 'बीज': 'seeds', 'విత్తనాలు': 'seeds', 'ट्रैक्टर': 'tractor', 'ట్రాక్టర్': 'tractor',
  'पशु': 'livestock animal', 'పశువులు': 'livestock animal', 'डेयरी': 'dairy', 'పాడి': 'dairy', 'मछुआरा': 'fishermen', 'मछुआरे': 'fishermen', 'మత్స్యకారులు': 'fishermen', 'మత్స్యకార': 'fishermen',
  'छात्र': 'student', 'छात्रा': 'student girl', 'విద్యార్థి': 'student', 'విద్యార్థులకు': 'student', chhatra: 'student',
  'छात्रवृत्ति': 'scholarship', 'स्कॉलरशिप': 'scholarship', 'స్కాలర్‌షిప్': 'scholarship', 'స్కాలర్షిప్': 'scholarship', 'ఉపకార వేతనం': 'scholarship', 'ఉపకారవేతనం': 'scholarship',
  'शिक्षा': 'education', 'पढ़ाई': 'education study', 'చదువు': 'education study', 'విద్య': 'education', 'फीस': 'fee', 'ఫీజు': 'fee', 'कॉलेज': 'college', 'కాలేజీ': 'college',
  'घर': 'house housing', 'मकान': 'house housing', 'आवास': 'housing awas', 'ఇల్లు': 'house housing', 'ఇంటి': 'house housing', 'గృహ': 'housing', ghar: 'house housing', illu: 'house housing',
  'विकलांग': 'disability disabled', 'दिव्यांग': 'disability disabled divyang', 'వికలాంగ': 'disability disabled', 'వికలాంగులకు': 'disability disabled', 'దివ్యాంగ': 'disability disabled divyang', 'దివ్యాంగులకు': 'disability disabled',
  'बुजुर्ग': 'old age senior citizen', 'वृद्ध': 'old age', 'वृद्धावस्था': 'old age', 'बुढ़ापा': 'old age', 'వృద్ధులకు': 'old age', 'వృద్ధాప్య': 'old age', 'వృద్ధ': 'old age',
  'गर्भवती': 'pregnant maternity', 'గర్భిణీ': 'pregnant maternity', 'గర్భిణి': 'pregnant maternity', 'प्रसव': 'delivery maternity', 'కాన్పు': 'delivery maternity',
  'बेटी': 'girl daughter', 'लड़की': 'girl', 'बालिका': 'girl child', 'అమ్మాయి': 'girl', 'ఆడపిల్ల': 'girl child', 'కూతురు': 'daughter',
  'शादी': 'marriage', 'विवाह': 'marriage', 'పెళ్లి': 'marriage', 'పెళ్ళి': 'marriage', 'వివాహం': 'marriage', 'వివాహ': 'marriage', shaadi: 'marriage', shadi: 'marriage', pelli: 'marriage',
  'ऋण': 'loan', 'लोन': 'loan', 'రుణం': 'loan', 'రుణాలు': 'loan', 'లోన్': 'loan',
  'व्यापार': 'business', 'व्यवसाय': 'business', 'వ్యాపారం': 'business', 'स्वरोजगार': 'self employment', 'స్వయం ఉపాధి': 'self employment',
  'उद्यमी': 'entrepreneur', 'పారిశ్రామికవేత్త': 'entrepreneur', 'रोजगार': 'employment', 'ఉపాధి': 'employment', 'बेरोजगार': 'unemployed', 'నిరుద్యోగ': 'unemployed', 'నిరుద్యోగులకు': 'unemployed',
  'स्वास्थ्य': 'health', 'ఆరోగ్య': 'health', 'ఆరోగ్యం': 'health', 'इलाज': 'treatment', 'చికిత్స': 'treatment', 'వైద్యం': 'treatment medical',
  'अस्पताल': 'hospital', 'ఆసుపత్రి': 'hospital', 'बीमा': 'insurance', 'బీమా': 'insurance', 'बीमारी': 'disease', 'జబ్బు': 'disease', 'कैंसर': 'cancer', 'క్యాన్సర్': 'cancer',
  'महिला': 'women', 'महिलाओं': 'women', 'स्त्री': 'women', 'మహిళ': 'women', 'మహిళలకు': 'women', 'స్త్రీ': 'women',
  'बच्चा': 'child', 'बच्चे': 'children child', 'बच्चों': 'children child', 'పిల్లలు': 'children child', 'పిల్లల': 'children child',
  'बुनकर': 'weaver handloom', 'చేనేత': 'handloom weaver', 'मजदूर': 'labour worker', 'श्रमिक': 'labour worker', 'కూలీ': 'labour worker', 'కార్మిక': 'labour worker', 'కార్మికులకు': 'labour worker',
  'निर्माण': 'construction', 'భవన నిర్మాణ': 'building construction', 'कारीगर': 'artisan', 'చేతివృత్తి': 'artisan',
  'मुफ्त': 'free', 'मुफ़्त': 'free', 'ఉచిత': 'free', 'बिजली': 'electricity power', 'విద్యుత్': 'electricity power', 'కరెంటు': 'electricity power', 'सौर': 'solar', 'సోలార్': 'solar',
  'राशन': 'ration', 'రేషన్': 'ration', 'आदिवासी': 'tribal', 'अल्पसंख्यक': 'minority', 'మైనారిటీ': 'minority', 'సైనికులు': 'ex-servicemen', 'पूर्व सैनिक': 'ex-servicemen',
  'रेहड़ी': 'street vendor', 'ठेला': 'street vendor', 'వీధి వ్యాపారి': 'street vendor',
  'आयुष्मान भारत': 'ayushman bharat', 'ఆయుష్మాన్ భారత్': 'ayushman bharat', 'प्रधानमंत्री आवास': 'pmay awas yojana', 'పీఎం కిసాన్': 'pm kisan', 'पीएम किसान': 'pm kisan',
  'కళ్యాణ లక్ష్మి': 'kalyana lakshmi', 'రైతు బంధు': 'rythu bandhu', 'ఆసరా': 'aasara', 'షాదీ ముబారక్': 'shaadi mubarak',
};
for (const [k, v] of Object.entries(STATES)) WORDS[k] = `in ${v}`;
// Hindi postpositions and helper verbs carry no meaning for the rules or BM25: dropped.
for (const w of 'में से का की के है हैं हूँ हूं था थी थे और को पर लिए भी तो हो क्या कोई चाहिए मिलेगा मिलेगी मिल सकता सकती'.split(' ')) WORDS[w] = '';
// Zero-width joiners (common in Telugu typing, e.g. "ప్రదేశ్‌లో") are ignored in the glossary and in the text.
for (const k of Object.keys(WORDS)) if (/[\u200c\u200d]/.test(k)) { WORDS[k.replace(/[\u200c\u200d]/g, '')] = WORDS[k]; delete WORDS[k]; }

// Telugu adds case endings to the word ("తెలంగాణలో" = in Telangana); these are tried off the end when a word is not found.
const TE_SUFFIXES = ['లోని', 'నుండి', 'లో', 'కు', 'కి', 'ని', 'ను', 'తో', 'గా', 'లు', 'ల'];
const PHRASES = Object.keys(WORDS).filter(k => k.includes(' ')).map(k => k.split(' ')).sort((a, b) => b.length - a.length);
const ROMAN = new Set(Object.keys(WORDS).filter(k => /^[a-z]/.test(k)));

function lookup(tok) {
  const low = tok.toLowerCase();
  if (WORDS[low] !== undefined) return WORDS[low];
  if (/[ఀ-౿]/.test(tok)) for (const suf of TE_SUFFIXES) if (tok.endsWith(suf) && tok.length > suf.length + 1 && WORDS[tok.slice(0, -suf.length)]) return WORDS[tok.slice(0, -suf.length)];
  return undefined;
}
function numberOf(tok, next) {
  if (/^\d[\d,]*(\.\d+)?$/.test(tok)) return Number(tok.replace(/,/g, ''));
  const low = tok.toLowerCase();
  if (NUM.has(tok)) return NUM.get(tok);
  if (ROMAN_NUM.has(low) && next && (MULT.has(next.toLowerCase()) || /^(saal|sal|years?|ellu|samvatsaralu)$/i.test(next))) return ROMAN_NUM.get(low);
  return undefined;
}
const multOf = tok => MULT.get(tok) ?? MULT.get(tok.toLowerCase());
const fmt = n => String(Math.round(n * 100) / 100);

/**
 * { text, changed }: text in English words for the extractor and BM25; changed is false (text untouched) for
 * English input with no Hindi or Telugu word.
 */
export function normalizeIndic(input) {
  let text = input.replace(/[\u200c\u200d]/g, '').replace(/[०-९]/g, d => HI_DIGITS.indexOf(d)).replace(/[౦-౯]/g, d => TE_DIGITS.indexOf(d));
  const toks = text.match(/\d[\d,]*(?:\.\d+)?|[^\s\d,.;:!?()"'“”‘’।॥|/]+/g) || [];
  if (!INDIC.test(text) && !toks.some(t => ROMAN.has(t.toLowerCase()) || (MULT.has(t.toLowerCase()) && /^[a-z]/.test(t) && !/^(lakh|lakhs|lac|crore|thousand)$/i.test(t)))) return { text: input, changed: false };
  const out = [];
  for (let i = 0; i < toks.length;) {
    // A run of numbers and multipliers: "दो लाख पचास हज़ार" -> 250000; "అరవై ఐదు" -> 65; "साढ़े तीन लाख" -> 350000.
    let total = 0, cur = null, j = i, used = false, add = 0;
    for (; j < toks.length; j++) {
      const t = toks[j];
      if (HALF_UP.has(t)) { add = HALF_UP.get(t); continue; }
      const n = numberOf(t, toks[j + 1]);
      if (n !== undefined) {
        if (cur !== null && !(cur % 10 === 0 && cur < 100 && n < 10 && Number.isInteger(n))) break;
        cur = (cur ?? 0) + n + add; add = 0; used = true; continue;
      }
      const m = multOf(t);
      if (m && used) { if (m === 100) cur = (cur ?? 1) * 100; else { total += (cur ?? 1) * m; cur = null; } continue; }
      break;
    }
    if (used) { out.push(fmt(total + (cur ?? 0))); i = j; continue; }
    // Phrases, then words (Telugu endings tried off), else the word itself.
    const ph = PHRASES.find(p => p.every((w, k) => {
      const t = toks[i + k];
      return t !== undefined && (t === w || (k === p.length - 1 && TE_SUFFIXES.some(suf => t === w + suf)));
    }));
    if (ph) { out.push(WORDS[ph.join(' ')]); i += ph.length; continue; }
    const w = lookup(toks[i]);
    out.push(w ?? toks[i]);
    i++;
  }
  return { text: out.filter(Boolean).join(' '), changed: true };
}
