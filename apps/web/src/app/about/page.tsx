import metrics from "../../../../../eval/metrics.json";
import questions from "../../../../../eval/questions.json";
import lifeEvent from "../../../../../eval/life_event_metrics.json";

// Every number on this page is read from eval/metrics.json; tests/about.test.ts checks the README against it too.
const pct = (x: number | null) => (x === null ? "n/a" : `${(x * 100).toFixed(1)}%`);
const R = metrics.retrievers as Record<string, { hit_at_1: number; recall_at_4: number; hit_at_10: number; mrr_at_10: number; ms_per_query: number }>;
const NAMES: Record<string, string> = {
  keyword: "Keyword overlap (baseline)",
  bm25: "BM25 alone (shipped until 21 Dec 2026)",
  bm25_state: "BM25, other states' schemes dropped when your state is known (shipped)",
  dense: "BGE-small encoder only (pretrained, not shipped)",
  hybrid: "BM25 + BGE-small, rank fusion (not shipped)",
};

const LE = metrics.life_event;
const INDIC = metrics.indic as { questions: number; runs: Record<string, { hit_at_1: number; recall_at_4: number }> };
const INDIC_RUNS: Record<string, string> = { english: "English (original)", hindi_as_typed: "Hindi, no word list", hindi_glossary: "Hindi, with word list", telugu_as_typed: "Telugu, no word list", telugu_glossary: "Telugu, with word list" };
const SPEECH = metrics.speech as unknown as { shipped: string; download_bytes: Record<string, number>; models: Record<string, Record<"en" | "hi" | "te", { wer: number }>> };
const LE_DETAILS = lifeEvent as { train: { examples: number }; test: { note: string }; models: Record<string, { what: string; accuracy: number; accuracy_by_language: Record<"en" | "hi" | "te", number>; download_bytes?: number; download?: string }> };

const SOURCES = [
  ["Finding schemes for a question", "Retrieval", "BM25 keyword search over each scheme's name, department, target group and myScheme summary. When your state is known (from your details or a state named in the question), schemes of other states are dropped; all-India schemes stay. A scheme named in the question (PMAY, PM-KISAN, PM-JAY, TS ePASS) is put first by a written pattern."],
  ["Reading age, income, state and so on from your text", "Rules", "Written patterns (regular expressions). A detail they do not find stays unknown."],
  ["The verdict", "Rules", "Each stored rule compares one detail with one threshold. A missing detail gives \"More information needed\"."],
  ["The summary sentence", "Rules (templates)", "Fixed sentences filled in from the rule results. No language model is used on this site."],
  ["Notes about schemes that conflict", "Rules (hand-written)", "Five hand-written notes for named schemes (for example TS ePASS and NSP). Their clause numbers were not checked against the source documents."],
  ["Guessing the life event from your words (/life-events)", "Model (ours)", "TF-IDF of character n-grams + logistic regression, trained on 308 AI-written examples in English, Hindi and Telugu. Runs in your browser and shows how sure it is; below 40% it asks you to pick."],
  ["Schemes a life event opens", "Rules", "Written rules over catalogue fields: a rule on the event's detail (farming, student, disability, age 55+), then words in the name, target group and benefits."],
  ["Popular schemes page", "Rules in your browser", "23 well-known schemes with simplified, hand-written criteria. Not the API's catalogue."],
];

export default function AboutPage() {
  const p = metrics.pipeline;
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">About GovReason</h1>
        <p className="mt-1 text-sm text-slate-600">
          A final-year student project. It helps you find an Indian welfare scheme and checks the details you give against the rules stored for it.
          It is not an official eligibility decision: always confirm on the official portal.
        </p>
      </div>

      <section className="card p-5" aria-labelledby="src">
        <h2 id="src" className="text-base font-semibold">Where each answer comes from</h2>
        <p className="mt-1 text-sm text-slate-600">No language model (LLM) runs on this site. One small model we trained (the life-event classifier) runs in your browser, and a pretrained speech model (Whisper tiny) runs there too if you tap Speak. Every answer shows these labels.</p>
        <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label="Table, scrolls sideways">
          <table className="data-table">
            <thead><tr><th>Part</th><th>Source</th><th>How</th></tr></thead>
            <tbody>
              {SOURCES.map(([part, src, how]) => (
                <tr key={part}><td className="font-medium">{part}</td><td>{src}</td><td className="text-slate-700">{how}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card p-5" aria-labelledby="eval">
        <h2 id="eval" className="text-base font-semibold">Measured results</h2>
        <p className="mt-1 text-sm text-slate-600">
          <span className="num">{metrics.questions}</span> questions, each written from one randomly drawn scheme record. Written by: {questions.written_by} Written on{" "}
          <span className="num">{questions.written_on}</span>, before any retriever was scored. Scored on <span className="num">{metrics.generated}</span> by <code>eval/score.py</code>.
          A question is found at <span className="num">k</span> if its scheme is in the top <span className="num">k</span> results.
        </p>
        <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label="Table, scrolls sideways">
          <table className="data-table" data-testid="retrieval-table">
            <thead><tr><th>Retriever</th><th>Hit@1</th><th>Recall@4</th><th>Hit@10</th><th>MRR@10</th></tr></thead>
            <tbody>
              {Object.entries(R).map(([k, r]) => (
                <tr key={k}>
                  <td className="font-medium">{NAMES[k] ?? k}</td>
                  <td className="num">{pct(r.hit_at_1)}</td><td className="num">{pct(r.recall_at_4)}</td>
                  <td className="num">{pct(r.hit_at_10)}</td><td className="num">{r.mrr_at_10.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-slate-600">{metrics.shipped_reason}</p>

        <h3 className="mt-5 text-sm font-semibold">Full answers (the shipped pipeline)</h3>
        <table className="data-table mt-2" data-testid="answer-table">
          <tbody>
            <tr><td>The asked-about scheme is the first result</td><td className="num">{pct(p.answer_hit_at_1)}</td></tr>
            <tr><td>The asked-about scheme is among the answer&apos;s schemes</td><td className="num">{pct(p.answer_recall_at_4)}</td></tr>
            <tr><td>Citations that are correct (<span className="num">{p.citations_checked}</span> checked)</td><td className="num">{pct(p.citation_correct)}</td></tr>
            <tr><td>Summaries that pass the faithfulness check</td><td className="num">{pct(p.faithful_summaries)}</td></tr>
          </tbody>
        </table>
        <dl className="mt-3 space-y-2 text-xs text-slate-700">
          <div><dt className="inline font-semibold">Citation correct: </dt><dd className="inline">{metrics.how_judged.citation_correct}</dd></div>
          <div><dt className="inline font-semibold">Faithfulness: </dt><dd className="inline">{metrics.how_judged.faithfulness}</dd></div>
        </dl>
        <p className="mt-3 text-xs text-slate-600">
          The failing citations point to the National Portal home page (india.gov.in), not to a document about the scheme; <span className="num">{metrics.catalogue.records_citing_portal_home}</span> records in the catalogue do this.
          These numbers say nothing about whether a verdict is right: most schemes have one rule chosen by a script, and no rule has been checked by a government body.
        </p>
      </section>

      <section className="card p-5" aria-labelledby="le">
        <h2 id="le" className="text-base font-semibold">Life-event classifier (ours)</h2>
        <p className="mt-1 text-sm text-slate-600">
          Trained on <span className="num">{LE_DETAILS.train.examples}</span> examples, scored once on <span className="num">{LE.test_examples}</span> held-out sentences
          (English, Hindi and Telugu) written before training. Both sets were written by an AI assistant and are not yet reviewed by the owner.
        </p>
        <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label="Table, scrolls sideways">
          <table className="data-table" data-testid="life-event-table">
            <thead><tr><th>Method</th><th>Accuracy</th><th>English</th><th>Hindi</th><th>Telugu</th><th>Download</th></tr></thead>
            <tbody>
              {Object.entries(LE_DETAILS.models).map(([k, m]) => (
                <tr key={k}>
                  <td className="font-medium">{m.what}</td><td className="num">{pct(m.accuracy)}</td>
                  <td className="num">{pct(m.accuracy_by_language.en)}</td><td className="num">{pct(m.accuracy_by_language.hi)}</td><td className="num">{pct(m.accuracy_by_language.te)}</td>
                  <td>{m.download_bytes ? <span className="num">{(m.download_bytes / 1e6).toFixed(2)} MB</span> : m.download ?? "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-slate-600">{LE_DETAILS.test.note}</p>
      </section>

      <section className="card p-5" aria-labelledby="indic">
        <h2 id="indic" className="text-base font-semibold">Hindi and Telugu</h2>
        <p className="mt-1 text-sm text-slate-600">
          Typed questions: a written word list turns Hindi and Telugu key words into English before the keyword search. Measured on the first{" "}
          <span className="num">{INDIC.questions}</span> test questions translated by an AI assistant (not reviewed), with the same correct scheme.
        </p>
        <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-label="Table, scrolls sideways">
          <table className="data-table" data-testid="indic-table">
            <thead><tr><th>Questions</th><th>Right scheme first</th><th>Right scheme in first four</th></tr></thead>
            <tbody>
              {Object.entries(INDIC_RUNS).map(([k, label]) => (
                <tr key={k}><td className="font-medium">{label}</td><td className="num">{pct(INDIC.runs[k].hit_at_1)}</td><td className="num">{pct(INDIC.runs[k].recall_at_4)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-slate-600">
          Speaking: Whisper tiny (<span className="num">{(SPEECH.download_bytes[SPEECH.shipped] / 1e6).toFixed(0)} MB</span>, runs on your device). Word error rate on{" "}
          computer-made voices (5 clips each, not real speakers): English <span className="num">{pct(SPEECH.models[SPEECH.shipped].en.wer)}</span>, Hindi{" "}
          <span className="num">{pct(SPEECH.models[SPEECH.shipped].hi.wer)}</span>, Telugu <span className="num">{pct(SPEECH.models[SPEECH.shipped].te.wer)}</span>{" "}
          (over 100% means more wrong words than words said). Hindi and Telugu voice is not usable yet, so voice input is offered in English only.
        </p>
      </section>

      <section className="card p-5" aria-labelledby="data">
        <h2 id="data" className="text-base font-semibold">Data and limits</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
          <li>The catalogue has <span className="num">{metrics.catalogue.schemes.toLocaleString("en-IN")}</span> schemes, built by scripts mostly from myScheme summaries. Most records have one rule found by keywords; <span className="num">{metrics.catalogue.versions_with_placeholder_date.toLocaleString("en-IN")}</span> versions carry a placeholder date instead of a real one.</li>
          <li>Only schemes with two or more rules and a source other than a myScheme page can get &quot;Meets encoded rules&quot;; the rest can at best get &quot;May be eligible&quot;.</li>
          <li>Questions work best in English (see Hindi and Telugu above). Nothing you type is stored.</li>
          <li>The API runs in the same Cloudflare Worker as this site (a JavaScript port of the Python code in the repository, checked against it on <span className="num">{metrics.parity_cases}</span> fixed inputs).</li>
        </ul>
      </section>
    </div>
  );
}
