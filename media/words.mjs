// Word-level timestamps for captions (Whisper on fal).
// Usage: node media/words.mjs <audio-or-video> <out.json>
import { writeFile } from "node:fs/promises";
import { runModel, uploadFile } from "./fal.mjs";

const [input, outPath] = process.argv.slice(2);
if (!input || !outPath) {
  console.error("Usage: node media/words.mjs <audio-or-video> <out.json>");
  process.exit(1);
}
const type = input.endsWith(".mp4") ? "video/mp4" : "audio/mpeg";
const audio_url = await uploadFile(input, type);
const out = await runModel("fal-ai/whisper", { audio_url, language: "no", task: "transcribe", chunk_level: "word" }, { pollMs: 2000 });
await writeFile(outPath, JSON.stringify(out, null, 1));
console.log(`${outPath}: ${out.chunks.length} words — "${out.text.trim()}"`);
