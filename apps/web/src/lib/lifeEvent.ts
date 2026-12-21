// The life-event classifier, run in the browser: TF-IDF of character n-grams + logistic regression, trained by
// ml/life_events/train.py (public/models/life-event.json, about 0.6 MB). Same maths as scikit-learn's
// TfidfVectorizer(analyzer="char_wb", sublinear_tf=True) and LogisticRegression.predict_proba;
// tests/life-event.test.ts checks it against Python's probabilities on all 132 held-out sentences.

export interface LifeEventModel {
  labels: string[];
  ngram_range: [number, number];
  vocab: string[];
  idf: number[];
  coef: number[][];
  intercept: number[];
}

export const EVENT_IDS = ["job_loss", "new_baby", "farming", "senior", "disability", "student", "widow", "housing", "business", "illness", "marriage"] as const;
export type EventId = (typeof EVENT_IDS)[number];

/** Below this the app does not pick for you; it asks you to choose. */
export const MIN_CONFIDENCE = 0.4;

/** scikit-learn's char_wb analyzer: each whitespace-separated word, padded with spaces, cut into n-grams. */
export function charWbNgrams(text: string, [lo, hi]: [number, number]): string[] {
  const out: string[] = [];
  for (const word of text.toLowerCase().replace(/\s\s+/g, " ").split(/\s+/).filter(Boolean)) {
    const w = ` ${word} `;
    for (let n = lo; n <= hi; n++) {
      let offset = 0;
      out.push(w.slice(offset, offset + n));
      while (offset + n < w.length) {
        offset += 1;
        out.push(w.slice(offset, offset + n));
      }
      if (offset === 0) break; // a word shorter than n counts once
    }
  }
  return out;
}

const index = new WeakMap<LifeEventModel, Map<string, number>>();

/** Probability of each label, in model.labels order. */
export function predictProba(model: LifeEventModel, text: string): number[] {
  let cols = index.get(model);
  if (!cols) index.set(model, (cols = new Map(model.vocab.map((g, i) => [g, i]))));
  const tf = new Map<number, number>();
  for (const g of charWbNgrams(text, model.ngram_range)) {
    const c = cols.get(g);
    if (c !== undefined) tf.set(c, (tf.get(c) ?? 0) + 1);
  }
  const x = [...tf].map(([c, n]) => [c, (1 + Math.log(n)) * model.idf[c]] as const);
  const norm = Math.hypot(...x.map(([, v]) => v)) || 1;
  const logits = model.coef.map((row, k) => x.reduce((a, [c, v]) => a + row[c] * (v / norm), model.intercept[k]));
  const max = Math.max(...logits);
  const e = logits.map((z) => Math.exp(z - max));
  const sum = e.reduce((a, b) => a + b, 0);
  return e.map((v) => v / sum);
}

export function classify(model: LifeEventModel, text: string): { event: EventId; confidence: number } {
  const p = predictProba(model, text);
  const k = p.indexOf(Math.max(...p));
  return { event: model.labels[k] as EventId, confidence: p[k] };
}

let loading: Promise<LifeEventModel> | null = null;
/** Downloads the model once (the service worker keeps it for offline use). */
export function loadLifeEventModel(): Promise<LifeEventModel> {
  return (loading ??= fetch("/models/life-event.json").then((r) => {
    if (!r.ok) throw new Error(`The event model could not be loaded (status ${r.status}).`);
    return r.json();
  }).catch((e) => {
    loading = null;
    throw e;
  }));
}
