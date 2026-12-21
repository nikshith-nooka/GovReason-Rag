// Voice typing in the browser: the microphone records, then multilingual Whisper tiny (onnx-community/whisper-tiny,
// 8-bit, about 41 MB) turns it into text on this device. The audio is never sent anywhere. The model downloads from
// huggingface.co and the ONNX runtime from cdn.jsdelivr.net the first time the mic is used; the browser keeps both
// (transformers.js cache) so later use works offline. Measured on synthetic clips (eval/speech_eval.mjs): usable in
// English, poor in Hindi and Telugu, and the UI says so. The text goes into the box for the person to check; it is
// never sent on its own.
export type SpeechLang = "en" | "hi" | "te";
const WHISPER_LANG: Record<SpeechLang, string> = { en: "english", hi: "hindi", te: "telugu" };
export const MAX_SECONDS = 30;
export const MODEL = "onnx-community/whisper-tiny";

type Asr = (audio: Float32Array, opts: object) => Promise<{ text: string } | { text: string }[]>;
let asr: Promise<Asr> | null = null;

export function loadSpeechModel(onProgress?: (pct: number) => void): Promise<Asr> {
  return (asr ??= (async () => {
    const { pipeline } = await import("@huggingface/transformers");
    const p = await pipeline("automatic-speech-recognition", MODEL, {
      dtype: { encoder_model: "q8", decoder_model_merged: "q8" }, device: "wasm",
      progress_callback: (e: { status: string; progress?: number }) => { if (e.status === "progress" && e.progress != null) onProgress?.(e.progress); },
    });
    return p as unknown as Asr;
  })().catch((e) => { asr = null; throw e; }));
}

async function toSamples(blob: Blob): Promise<Float32Array> {
  const ctx = new AudioContext({ sampleRate: 16000 });
  try {
    const audio = await ctx.decodeAudioData(await blob.arrayBuffer());
    if (audio.numberOfChannels === 1) return audio.getChannelData(0);
    const [a, b] = [audio.getChannelData(0), audio.getChannelData(1)];
    return a.map((x, i) => (x + b[i]) / 2);
  } finally {
    ctx.close();
  }
}

export const voiceSupported = () =>
  typeof window !== "undefined" && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined" && typeof AudioContext !== "undefined";

/** Starts recording; call the returned function to stop. It resolves to the text heard. */
export async function startRecording(lang: SpeechLang, onProgress?: (pct: number) => void): Promise<() => Promise<string>> {
  loadSpeechModel(onProgress).catch(() => {}); // start downloading while the person speaks
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const rec = new MediaRecorder(stream);
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const stopped = new Promise<void>((resolve) => { rec.onstop = () => resolve(); });
  rec.start();
  const timer = setTimeout(() => rec.state === "recording" && rec.stop(), MAX_SECONDS * 1000);
  return async () => {
    clearTimeout(timer);
    if (rec.state === "recording") rec.stop();
    await stopped;
    stream.getTracks().forEach((t) => t.stop());
    const samples = await toSamples(new Blob(chunks, { type: rec.mimeType }));
    const out = await (await loadSpeechModel(onProgress))(samples, { language: WHISPER_LANG[lang], task: "transcribe", max_new_tokens: 128 });
    return (Array.isArray(out) ? out.map((o) => o.text).join(" ") : out.text).trim();
  };
}
