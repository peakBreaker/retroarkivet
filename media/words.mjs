// Word-level timestamps for captions (Whisper on fal).
// Usage: node media/words.mjs <audio-or-video> <out.json>
// Whisper often drops the closing sentence ("Se hele episoden gratis på retroarkivet.no."). If the words
// stop more than 1.5 s before the audio ends, the rest is transcribed on its own and appended.
import { writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runModel, uploadFile } from "./fal.mjs";

const [input, outPath] = process.argv.slice(2);
if (!input || !outPath) {
  console.error("Usage: node media/words.mjs <audio-or-video> <out.json>");
  process.exit(1);
}
const transcribe = async (file, type) =>
  runModel("fal-ai/whisper", { audio_url: await uploadFile(file, type), language: "no", task: "transcribe", chunk_level: "word" }, { pollMs: 2000 });

const out = await transcribe(input, input.endsWith(".mp4") ? "video/mp4" : "audio/mpeg");
const duration = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", input]).toString().trim());
const lastEnd = out.chunks.at(-1)?.timestamp[1] ?? 0;
if (duration - lastEnd > 1.5) {
  const start = Math.max(0, lastEnd - 0.1);
  const rest = join(tmpdir(), `words-rest-${process.pid}.mp3`);
  execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", String(start), "-i", input, "-vn", "-ac", "1", "-q:a", "2", rest]);
  const tail = await transcribe(rest, "audio/mpeg");
  const extra = tail.chunks.map((c) => ({ ...c, timestamp: c.timestamp.map((t) => (t == null ? t : +(t + start).toFixed(2))) }));
  if (extra.length) {
    out.chunks.push(...extra);
    out.text = `${out.text.trimEnd()} ${tail.text.trim()}`;
    console.log(`(Whisper skipped the end; transcribed the last ${(duration - start).toFixed(1)} s separately)`);
  }
}
await writeFile(outPath, JSON.stringify(out, null, 1));
console.log(`${outPath}: ${out.chunks.length} words — "${out.text.trim()}"`);
