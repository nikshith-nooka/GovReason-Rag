// Word and character error rates of multilingual Whisper (transformers.js, 8-bit ONNX, the same files the browser
// downloads) on eval/speech: synthetic clips (macOS voices), 5 per language. Writes the "speech" section of
// eval/metrics.json. Usage: node eval/speech_eval.mjs [onnx-community/whisper-tiny onnx-community/whisper-base]
import { readFileSync, writeFileSync } from 'node:fs';
import { pipeline } from '../apps/web/node_modules/@huggingface/transformers/dist/transformers.node.mjs';

const root = new URL('../', import.meta.url);
const set = JSON.parse(readFileSync(new URL('eval/speech/refs.json', root), 'utf8'));
const LANG = { en: 'english', hi: 'hindi', te: 'telugu' };

function wav(file) {
  const b = readFileSync(new URL(`eval/speech/${file}`, root));
  let i = 12;
  while (b.toString('ascii', i, i + 4) !== 'data') i += 8 + b.readUInt32LE(i + 4);
  const pcm = new Int16Array(b.buffer.slice(b.byteOffset + i + 8, b.byteOffset + i + 8 + b.readUInt32LE(i + 4)));
  return Float32Array.from(pcm, x => x / 32768);
}
const norm = t => t.toLowerCase().normalize('NFC').replace(/[‌‍]/g, '').replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ').trim();
const words = t => norm(t).split(/\s+/).filter(Boolean);
const chars = t => [...norm(t).replace(/\s+/g, '')];
function edits(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

const models = process.argv.slice(2).length ? process.argv.slice(2) : ['onnx-community/whisper-tiny', 'onnx-community/whisper-base'];
const metrics = JSON.parse(readFileSync(new URL('eval/metrics.json', root), 'utf8'));
const speech = { set: 'eval/speech (synthetic: macOS voices Rishi en_IN, Lekha hi_IN, Geeta te_IN; 5 clips per language)', measured_on: new Date().toISOString().slice(0, 10), models: {} };
const details = {};
for (const name of models) {
  const asr = await pipeline('automatic-speech-recognition', name, { dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' } });
  const by = {};
  details[name] = [];
  for (const it of set.items) {
    const out = await asr(wav(it.file), { language: LANG[it.lang], task: 'transcribe' });
    const heard = out.text.trim();
    const s = (by[it.lang] ??= { we: 0, wn: 0, ce: 0, cn: 0 });
    s.we += edits(words(it.text), words(heard)); s.wn += words(it.text).length;
    s.ce += edits(chars(it.text), chars(heard)); s.cn += chars(it.text).length;
    details[name].push({ file: it.file, ref: it.text, heard });
  }
  speech.models[name] = Object.fromEntries(Object.entries(by).map(([l, s]) => [l, { wer: +(s.we / s.wn).toFixed(3), cer: +(s.ce / s.cn).toFixed(3) }]));
  console.log(name, JSON.stringify(speech.models[name]));
}
metrics.speech = { ...(metrics.speech || {}), ...speech, models: { ...(metrics.speech?.models || {}), ...speech.models } };
writeFileSync(new URL('eval/metrics.json', root), JSON.stringify(metrics, null, 1));
writeFileSync(new URL('eval/speech/heard.json', root), JSON.stringify(details, null, 1) + '\n');
