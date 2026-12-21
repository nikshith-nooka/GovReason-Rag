"""Life-event classifier: event text (English, Hindi, Telugu) -> one of 11 event labels.

Trains on train.json only (hyper-parameters picked by 5-fold cross-validation on train.json), then scores once on
the held-out test.json, written and committed before training. Compares with the majority class and a written
keyword baseline, and (optional, --encoders) with pretrained sentence encoders + the same logistic head.

Writes:
  apps/web/public/models/life-event.json   the shipped model (TF-IDF vocabulary, idf, logistic weights), run in JS
  eval/life_event_metrics.json             the numbers (merged into eval/metrics.json by this script)
  ml/life_events/test_predictions.json     Python probabilities on the test set, so a JS test can check parity

Usage: python3 ml/life_events/train.py [--encoders]
"""
import json
import sys
import time
from collections import Counter
from pathlib import Path

import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedKFold, cross_val_score
from sklearn.pipeline import make_pipeline

HERE = Path(__file__).parent
ROOT = HERE.parent.parent
SEED = 20261221

train = json.loads((HERE / "train.json").read_text())["items"]
test_doc = json.loads((HERE / "test.json").read_text())
test, LABELS = test_doc["items"], test_doc["labels"]
Xtr, ytr = [i["text"] for i in train], [i["label"] for i in train]
Xte, yte = [i["text"] for i in test], [i["label"] for i in test]
langs = [i["lang"] for i in test]

# Keyword baseline: words taken from the training examples (any match counts once; most matches wins; none -> the
# training set's most common label, which is a tie, so the first label in LABELS).
KEYWORDS = {
    "job_loss": "job jobless unemployed unemployment fired laid retrench work naukri kaam berozgar नौकरी काम बेरोजगार बेरोजगारी निकाल ఉద్యోగం పని నిరుద్యోగ udyogam pani",
    "new_baby": "baby born birth pregnant pregnancy maternity delivery newborn expecting mother बच्चा गर्भवती जन्म प्रसव शिशु baccha బిడ్డ గర్భిణీ కాన్పు పుట్టింది bidda",
    "farming": "farm farmer farming crop crops agriculture irrigation seeds fertiliser cultivating dairy kisan fasal खेती किसान फसल सिंचाई बीज రైతు పంట వ్యవసాయ విత్తనాలు vyavasayam panta",
    "senior": "old age elderly senior retirement 60 65 70 80 aged budhape वरिष्ठ बुजुर्ग बुढ़ापा बुढ़ापे सీనియర్ వృద్ధ ముసలి సంవత్సరాలు ఏళ్లు",
    "disability": "disability disabled blind deaf handicapped divyang wheelchair polio autism amputated viklang दिव्यांग विकलांग अंधे దివ్యాంగ వికలాంగ కనపడవు vikalangula",
    "student": "student college scholarship school study studies degree fees tuition education padhai छात्र पढ़ाई स्कॉलरशिप कॉलेज फीस शिक्षा విద్యార్థి చదువు స్కాలర్‌షిప్ కాలేజీ ఫీజు chaduvu",
    "widow": "widow widows husband died death passed spouse vidhwa pati विधवा पति मृत्यु వితంతు భర్త మరణించారు bhartha vitantu",
    "housing": "house home homeless hut roof rent flat slum awas ghar makan घर मकान आवास झोपड़ी ఇల్లు ఇంటి గుడిసె illu adde",
    "business": "business shop loan vendor self employment startup msme entrepreneur weaver mudra dukan व्यापार दुकान स्वरोजगार उद्यमी వ్యాపారం దుకాణం స్వయం ఉపాధి vyaparam",
    "illness": "sick ill illness treatment cancer hospital disease surgery operation insurance medical heart kidney bimari ilaj बीमार इलाज अस्पताल बीमारी కేన్సర్ క్యాన్సర్ చికిత్స జబ్బు వైద్యం ఆరోగ్య",
    "marriage": "marriage married wedding marrying bride shaadi shadi शादी विवाह कन्या పెళ్లి వివాహ కళ్యాణ pelli",
}


def keyword_predict(text):
    low = text.lower()
    scores = {lab: sum(1 for w in words.split() if w.lower() in low) for lab, words in KEYWORDS.items()}
    best = max(scores.values())
    return next(lab for lab in LABELS if scores[lab] == best) if best else LABELS[0]


def report(pred):
    pred = list(pred)
    acc = float(np.mean([p == y for p, y in zip(pred, yte)]))
    by_lang = {lg: round(float(np.mean([p == y for p, y, l in zip(pred, yte, langs) if l == lg])), 3) for lg in ("en", "hi", "te")}
    per_label = {}
    for lab in LABELS:
        tp = sum(p == lab and y == lab for p, y in zip(pred, yte))
        fp = sum(p == lab and y != lab for p, y in zip(pred, yte))
        fn = sum(p != lab and y == lab for p, y in zip(pred, yte))
        prec = tp / (tp + fp) if tp + fp else 0.0
        rec = tp / (tp + fn) if tp + fn else 0.0
        per_label[lab] = round(2 * prec * rec / (prec + rec), 3) if prec + rec else 0.0
    return {"accuracy": round(acc, 3), "macro_f1": round(float(np.mean(list(per_label.values()))), 3), "accuracy_by_language": by_lang, "f1_by_label": per_label}


results = {}
majority = Counter(ytr).most_common(1)[0][0]
results["majority"] = {"what": f"Always the most common training label ({majority}; all labels tie at 28)", **report([majority] * len(yte))}
results["keyword"] = {"what": "Written keyword list per label (from the training examples); most matches wins", **report(map(keyword_predict, Xte))}

# TF-IDF on character n-grams inside word boundaries (works for any script, tolerates spelling variants), then
# multinomial logistic regression. Choose n-gram range and C by 5-fold CV on the training set only.
cv = StratifiedKFold(5, shuffle=True, random_state=SEED)
best = None
for ngram in [(1, 3), (2, 4), (2, 5), (1, 5)]:
    for C in [1, 3, 10, 30]:
        pipe = make_pipeline(TfidfVectorizer(analyzer="char_wb", ngram_range=ngram, sublinear_tf=True, min_df=1),
                             LogisticRegression(C=C, max_iter=5000))
        score = cross_val_score(pipe, Xtr, ytr, cv=cv).mean()
        if best is None or score > best[0]:
            best = (score, ngram, C)
cv_acc, ngram, C = best
vec = TfidfVectorizer(analyzer="char_wb", ngram_range=ngram, sublinear_tf=True, min_df=1)
X = vec.fit_transform(Xtr)
clf = LogisticRegression(C=C, max_iter=5000).fit(X, ytr)
proba = clf.predict_proba(vec.transform(Xte))
pred = clf.classes_[proba.argmax(1)]
results["tfidf_logreg"] = {"what": f"Ours: TF-IDF of character {ngram[0]}-{ngram[1]}-grams + logistic regression (C={C}), shipped", "cv_accuracy_train": round(float(cv_acc), 3), **report(pred)}

# The model the browser runs: vocabulary -> (column), idf, weights rounded to 4 decimals (checked against Python in
# apps/web/tests/life-event.test.ts on every test sentence).
vocab = vec.vocabulary_
cols = sorted(vocab, key=vocab.get)
model = {
    "_notice": "Life-event classifier trained by ml/life_events/train.py on ml/life_events/train.json (308 AI-written examples, not reviewed by Nikshith). Character n-gram TF-IDF + logistic regression.",
    "labels": list(clf.classes_), "ngram_range": list(ngram), "sublinear_tf": True,
    "vocab": cols, "idf": [round(float(x), 5) for x in vec.idf_],
    "coef": [[round(float(w), 4) for w in row] for row in clf.coef_], "intercept": [round(float(b), 4) for b in clf.intercept_],
}
out = ROOT / "apps/web/public/models/life-event.json"
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(json.dumps(model, ensure_ascii=False, separators=(",", ":")))
results["tfidf_logreg"]["download_bytes"] = out.stat().st_size
(HERE / "test_predictions.json").write_text(json.dumps(
    {"labels": list(clf.classes_), "items": [{"text": t, "proba": [round(float(p), 4) for p in row]} for t, row in zip(Xte, proba)]},
    ensure_ascii=False, indent=0))

if "--encoders" in sys.argv:
    from sentence_transformers import SentenceTransformer
    for name, size in [("sentence-transformers/all-MiniLM-L6-v2", "about 23 MB as 8-bit ONNX"),
                       ("sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2", "about 118 MB as 8-bit ONNX")]:
        enc = SentenceTransformer(name)
        t = time.time()
        Etr, Ete = enc.encode(Xtr, normalize_embeddings=True), enc.encode(Xte, normalize_embeddings=True)
        bestC = max([0.3, 1, 3, 10, 30], key=lambda c: cross_val_score(LogisticRegression(C=c, max_iter=5000), Etr, ytr, cv=cv).mean())
        p = LogisticRegression(C=bestC, max_iter=5000).fit(Etr, ytr).predict(Ete)
        results[name.split("/")[1]] = {"what": f"Pretrained encoder {name} + logistic regression (C={bestC}), not shipped", "download": size, **report(p)}

metrics = {
    "task": "life-event classification (11 labels)",
    "train": {"file": "ml/life_events/train.json", "examples": len(train), "by_language": dict(Counter(i["lang"] for i in train))},
    "test": {"file": "ml/life_events/test.json", "examples": len(test), "by_language": dict(Counter(langs)),
             "note": "Held-out, written and committed (f4a80ab) before training. Train and test are AI-written and not reviewed by Nikshith; the same author wrote both, so phrasing overlaps more than real users' text would."},
    "seed": SEED, "models": results, "shipped": "tfidf_logreg",
}
prev = ROOT / "eval/life_event_metrics.json"
if prev.exists() and "--encoders" not in sys.argv:  # keep the encoder rows from an earlier --encoders run
    old = json.loads(prev.read_text())["models"]
    for k, v in old.items():
        metrics["models"].setdefault(k, v)
prev.write_text(json.dumps(metrics, ensure_ascii=False, indent=1) + "\n")
# A summary in eval/metrics.json (eval/score.py keeps this section when it rewrites the file).
main = ROOT / "eval/metrics.json"
m = json.loads(main.read_text())
m["life_event"] = {"details": "eval/life_event_metrics.json", "test_examples": len(test), "shipped": "tfidf_logreg",
                   **{k: {"accuracy": v["accuracy"], "macro_f1": v["macro_f1"], "accuracy_by_language": v["accuracy_by_language"]} for k, v in metrics["models"].items()}}
main.write_text(json.dumps(m, indent=1))
for k, v in metrics["models"].items():
    print(f"{k:45s} acc {v['accuracy']:.3f}  macro-F1 {v['macro_f1']:.3f}  {v['accuracy_by_language']}")
print("shipped model bytes", results["tfidf_logreg"]["download_bytes"], "cv", results["tfidf_logreg"]["cv_accuracy_train"], ngram, C)
