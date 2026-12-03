// Speak a line in the Retroarkivet host voice (Seed Audio 1.5 on fal).
// Voice = reference clip (host/voice-reference.mp3, max 30 s) + style (host/voice-style.md, plain text).
//
// Usage: node media/say.mjs <out-name> "Line to say"
//   -> media/out/<out-name>.mp3
// Tip: write lines the way people talk. Use "..." for pauses, and fillers like "altså", "liksom".

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { runModel, uploadFile, download } from "./fal.mjs";

const [name, line] = process.argv.slice(2);
if (!name || !line) {
  console.error('Usage: node media/say.mjs <out-name> "Line to say"');
  process.exit(1);
}

const here = (p) => new URL(p, import.meta.url);

// Upload the reference voice once and remember its URL.
const urlFile = here("host/voice-reference.url");
if (!existsSync(urlFile)) {
  await writeFile(urlFile, await uploadFile(here("host/voice-reference.mp3").pathname.replace(/^\/(\w:)/, "$1"), "audio/mpeg"));
}
const refUrl = (await readFile(urlFile, "utf8")).trim();
const style = (await readFile(here("host/voice-style.md"), "utf8")).replace(/\s+/g, " ").trim();

const out = await runModel(
  "bytedance/seed-audio-1.5/text-to-audio",
  { prompt: `${style} Han sier: "${line}"`, audio_urls: [refUrl], output_format: "mp3" },
  { pollMs: 2000 }
);
await mkdir(here("out/"), { recursive: true });
await download(out.audio.url, here(`out/${name}.mp3`));
console.log(`media/out/${name}.mp3 (${out.audio.duration.toFixed(1)}s)`);
