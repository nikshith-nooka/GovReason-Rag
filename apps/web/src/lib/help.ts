// The help assistant: answers questions about GovReason itself from this fixed text (taken from the README and /about),
// by keyword overlap. Runs in the browser, works offline, never makes anything up: no match means "I don't know".
import metrics from "../../../../eval/metrics.json";

export const REPORT_URL = "https://github.com/nikshith-nooka/GovReason-Rag/issues/new";
const pct = (x: number) => `${(x * 100).toFixed(1)}%`;
const shipped = (metrics.retrievers as Record<string, { hit_at_1: number; recall_at_4: number }>)[metrics.shipped_retriever];

export interface HelpEntry { id: string; keys: string; answer: string; link?: [string, string] }

export const HELP: HelpEntry[] = [
  { id: "what", keys: "what is govreason about purpose do does app site website project for who used",
    answer: "GovReason helps you find an Indian welfare scheme and checks the details you give against the rules stored for it. It is a final-year student project, not an official eligibility decision.", link: ["/about", "About"] },
  { id: "official", keys: "official decision final guarantee trust confirm government approved legal apply application",
    answer: "No. A verdict here only says whether your details meet the rules stored in this catalogue. The administering department decides; always confirm on the scheme's official portal before applying." },
  { id: "search", keys: "how find search retrieval bm25 keyword works match ranking pick choose schemes results",
    answer: `Your question is matched to scheme records with BM25 keyword search over each scheme's name, department, target group and summary. When your state is known, schemes of other states are dropped. Then written rules check your details.` },
  { id: "llm", keys: "ai llm language model gpt gemini chatgpt machine learning neural trained generate generated written wording",
    answer: "No language model (LLM) runs on this site. Search is BM25, verdicts come from written rules and the wording is fixed templates. One small model we trained guesses your life event on the Life events page; it runs in your browser and shows how sure it is. If you tap Speak, a pretrained speech model (Whisper tiny) turns your voice into text, also in your browser. Every answer shows these labels." },
  { id: "accuracy", keys: "accurate accuracy correct right wrong reliable measured evaluation eval score numbers precision recall often",
    answer: `On ${metrics.questions} test questions, the asked-about scheme came first ${pct(shipped.hit_at_1)} of the time and was in the top 4 ${pct(shipped.recall_at_4)} of the time; ${pct(metrics.pipeline.citation_correct ?? 0)} of citations were correct. The questions were written by an AI assistant and not yet reviewed by the owner. Whether verdicts are right is not measured.`, link: ["/about", "How it was measured"] },
  { id: "verdict", keys: "verdict meaning mean meets encoded rules may eligible not ineligible status badge label decision result",
    answer: "\"Meets encoded rules\": your details pass every rule stored for the scheme. \"May be eligible\": they pass, but some criteria are not stored. \"Not eligible\": a mandatory rule fails. \"More information needed\": a detail the rules need is missing." },
  { id: "missing", keys: "more information needed missing detail details why asking asks question keeps",
    answer: "A rule needs a detail you have not given (for example age, income or state). GovReason asks instead of guessing. Add the detail to your question or pick one of the suggested answers." },
  { id: "data", keys: "data privacy stored store save saved keep cookies track tracking personal information server delete export",
    answer: "Nothing you type is stored on a server, and there are no accounts. The browser keeps only your theme choice. You can see and delete it on Your data.", link: ["/your-data", "Your data"] },
  { id: "account", keys: "account login sign signup register password profile user",
    answer: "There are no accounts and no login. Everything works as a guest." },
  { id: "language", keys: "language hindi telugu tamil english translate translation regional",
    answer: "Pick English, हिन्दी or తెలుగు at the top. Life events, What if and Ask then show Hindi or Telugu text, written by machine and not yet reviewed. You can type in Hindi or Telugu: a word list turns key words into English before the search. This is experimental: in our test it found the right scheme far less often than in English (Ask shows the numbers). Life events work much better in Hindi and Telugu. Voice input is English only for now." },
  { id: "voice", keys: "voice speak speech mic microphone talk record audio dictate",
    answer: "Tap Speak on Life events or Ask, talk, then tap Stop. A speech model (Whisper tiny, about 41 MB) turns it into text on your device; your voice is not sent anywhere. It downloads on the first tap and is kept by the browser, so later it works offline. It works in English only for now: in our test on computer-made voices, Hindi and Telugu came out as nonsense, so the button is not shown in those languages. Check the text before you send it.", link: ["/life-events", "Life events"] },
  { id: "offline", keys: "offline internet connection network without wifi data works",
    answer: "Pages you have opened keep working offline, and this help works offline. Asking a question, checking eligibility and loading scheme data need the internet; you will see a Retry button." },
  { id: "sources", keys: "source sources citation citations cite where come from myscheme portal link links reference evidence",
    answer: "Scheme records come mostly from myScheme summary pages. Each answer cites the stored source. Some records only cite the National Portal home page, which is not a scheme document.", link: ["/evidence", "Sources"] },
  { id: "lifeevent", keys: "life event happened lost job baby pregnant farming farmer turned 60 old disability college student widow house business illness marriage what happened",
    answer: "Life events: say what happened (\"I lost my job\", \"we had a baby\") or pick one. A small model we trained guesses the event and shows how sure it is (it runs in your browser, offline after the first use). Written rules then pick the schemes that event opens, and the stored rules check your details. Finding schemes needs the internet. AI-written training examples, not yet reviewed by the owner.", link: ["/life-events", "Life events"] },
  { id: "whatif", keys: "what if change income age state turn 60 move later future open close different",
    answer: "What if: give your details, change one (for example income below ₹2.5 lakh, age 60, or another state) and see which schemes open or close. The same written rules decide. It needs the internet; nothing is saved.", link: ["/what-if", "What if"] },
  { id: "no", keys: "not eligible ineligible rejected no refused why failed rule grievance complaint rti appeal right to information cpgrams",
    answer: "When a scheme says \"Not eligible\", the failed rule is shown in plain words, with a grievance draft and an RTI draft you can copy (fixed templates, no AI writing). Grievances: CPGRAMS (pgportal.gov.in) reaches Central and State departments. RTI Online (rtionline.gov.in) is for Central bodies only; for a State scheme use that state's RTI portal or send it by post to the department's Public Information Officer." },
  { id: "eligibility", keys: "check eligibility form steps profile age income category wizard",
    answer: "Eligibility asks for your age, state, income and a few details in three steps, then lists up to 8 schemes whose stored rules your answers meet.", link: ["/eligibility", "Check eligibility"] },
  { id: "state", keys: "state district karnataka telangana location where live residence domicile",
    answer: "Say your state (\"I live in Karnataka\") or pick it on Eligibility. Schemes of other states are then left out; all-India schemes stay." },
  { id: "compare", keys: "compare comparison side two difference versus vs",
    answer: "Compare shows two or more schemes side by side: target group, benefits, current version, rules and documents.", link: ["/compare", "Compare"] },
  { id: "versions", keys: "version versions timeline history changed change dates date updated amendment",
    answer: "Versions shows the recorded versions of a scheme. Most versions in the catalogue carry a placeholder date, marked on the page, not a real one.", link: ["/timeline", "Versions"] },
  { id: "popular", keys: "popular schemes page list 23 hand written simplified browse catalogue",
    answer: "Popular schemes lists 23 well-known schemes with simplified, hand-written criteria, checked in your browser. It is separate from the 4,986-scheme catalogue the API uses.", link: ["/schemes", "Popular schemes"] },
  { id: "count", keys: "how many schemes number catalogue size total cover covered",
    answer: `The catalogue has ${metrics.catalogue.schemes.toLocaleString("en-IN")} Central and State scheme records, built by scripts mostly from myScheme summaries.` },
  { id: "conflict", keys: "conflict conflicts both two schemes together same time simultaneously combine",
    answer: "Under the results on Life events and Eligibility, a table says which schemes can be taken together. It only repeats what a source says: the scheme's own catalogue text, or one of four hand-written notes (not checked against source documents). Everything else is marked \"Not verified\".", link: ["/life-events", "Life events"] },
  { id: "documents", keys: "documents document papers certificate certificates required need proof checklist plan first order",
    answer: "Life events and Eligibility show one checklist for all the schemes found: certificates first (an office issues them), then the document needed by the most schemes. It merges the lists stored in the catalogue, which for most schemes are the same three documents, so check the official page too. Nothing is saved; it works on the results you already loaded, even offline." },
  { id: "report", keys: "report problem bug issue wrong error broken feedback contact help support",
    answer: "Please report it on GitHub with the question you asked and what you expected.", link: [REPORT_URL, "Report a problem"] },
  { id: "theme", keys: "dark mode light theme colour color night",
    answer: "Use the Auto / Light / Dark switch at the top. Auto follows your device." },
  { id: "author", keys: "who made built author creator developer student university malla reddy owner",
    answer: "Nikshith Nooka built it as a final-year project at Malla Reddy University. The code is open source under the MIT licence.", link: ["https://github.com/nikshith-nooka/GovReason-Rag", "Source code"] },
];

const STOP = new Set("a an the is are am do does did i me my we you your it this that of to in on for and or with can how what why which who where when be there here about any get have has will would should please tell".split(" "));
const words = (s: string) => (s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => !STOP.has(w));
// Light stemming so "schemes"/"scheme" and "stored"/"store" meet.
const stem = (w: string) => w.replace(/(ing|ed|es|s)$/, "") || w;
const index = HELP.map((e) => new Set(words(e.keys + " " + e.id).map(stem)));
const df = new Map<string, number>();
index.forEach((s) => s.forEach((w) => df.set(w, (df.get(w) ?? 0) + 1)));

/** The best entry for a question, or null when nothing matches. */
export function answerHelp(question: string): HelpEntry | null {
  const q = [...new Set(words(question).map(stem))];
  let best: HelpEntry | null = null, bestScore = 0;
  HELP.forEach((e, i) => {
    const score = q.reduce((a, w) => a + (index[i].has(w) ? Math.log(1 + HELP.length / df.get(w)!) : 0), 0);
    if (score > bestScore) [best, bestScore] = [e, score];
  });
  return bestScore >= 1 ? best : null;
}
