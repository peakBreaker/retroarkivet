// Speak a line in the Retroarkivet host voice (Gunnar), with Seed Audio 1.5 on fal.
//
// How (agreed with the owner, December 2026):
//   - Voice: Gunnar's own clips as references (host/voice-reference.mp3, host/voice-example.mp3 and
//     host/voice-ref-*.mp3, takes the owner approved). They set timbre, pitch, pace and personality.
//   - Pronunciation: one extra reference, a Norwegian reading of the same line by another voice
//     (ElevenLabs), used ONLY as a pronunciation guide. With only Gunnar's clips Seed says "sjo" for
//     "sko" and "kanon" for "kanoen"; with the guide alone as reference he became a different person.
//     Four of his clips + the guide keeps him (voice score 0.89-0.94) and gets the words right.
//   - Style: host/voice-style.md (coffee chat, smiling, calm pace: "too hurried" was a complaint).
//   - Normal spelling. Respelling ordinary words ("skoo", "kanoén") made him stress them oddly.
//     host/pronunciation.json "say" only rewrites "retroarkivet.no" -> "retroarkivet punktum enn o".
//   - Several takes, and the best one is kept, judged by:
//       Whisper: the words match the line, at most 2 wrong. More usually means he copied wording from
//         a reference clip (happens when the line is close to one of them);
//       media/audio_check.py: the sounds of tricky words (pronunciation.json "check"), and that the
//         voice is Gunnar's all the way to the end (the voice sometimes drifts in the last seconds);
//       length: it must fit H3's 15 s after trimming leading silence and at most 4% speed-up.
//     Among good takes the calmest (fewest sounds per second) wins.
//
// Usage: node media/say.mjs <out-name> "Line to say" [--takes=6]
//   -> media/out/<out-name>.mp3 (best take, fitted to 15 s), <out-name>-take<N>.mp3, <out-name>-guide.mp3
// Tips:
//   - Write lines the way people talk. Use "..." for pauses, and fillers like "altså", "liksom".
//   - About 20 words including the ending fits 15 s at his calm pace. Leave out years and extra detail.
//   - End with "Se hele episoden gratis på retroarkivet.no." (said as "punktum enn o").
//   - Write numbers as words.
//   - Listen to the result anyway. Whisper has its own habits ("Dahl", "kanonen"): trust the sound check.
//   - The checks need the Python setup at the top of media/audio_check.py. Without it only Whisper judges.

import { readFile, writeFile, mkdir, stat } from "node:fs/promises";
import { existsSync, readdirSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { runModel, uploadFile, download } from "./fal.mjs";

const MAX_SECONDS = 15; // H3 clip limit
const MAX_SPEEDUP = 1.04;
const VOICE_MIN = 0.9; // whole take vs Gunnar's references
const VOICE_END_MIN = 0.82; // last 5 s (catches the voice drifting at the end)

const args = process.argv.slice(2);
const takes = Number(args.find((a) => a.startsWith("--takes="))?.split("=")[1] ?? 6);
const [name, line] = args.filter((a) => !a.startsWith("--"));
if (!name || !line || !(takes >= 1)) {
  console.error('Usage: node media/say.mjs <out-name> "Line to say" [--takes=6]');
  process.exit(1);
}
if (/\d/.test(line)) console.warn("! The line has digits: write numbers as words.");

const here = (p) => new URL(p, import.meta.url);
const path = (p) => fileURLToPath(here(p));
const ffprobeDuration = (f) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString().trim());
await mkdir(here("out/"), { recursive: true });

// Gunnar's reference clips, uploaded once (re-uploaded when a file changes).
const refFiles = ["host/voice-reference.mp3", "host/voice-example.mp3", ...readdirSync(here("host/")).filter((f) => /^voice-ref-.*\.mp3$/.test(f)).sort().map((f) => `host/${f}`)].slice(0, 5);
const cacheFile = here("host/voice-refs.url");
const cache = existsSync(cacheFile) ? JSON.parse(await readFile(cacheFile, "utf8")) : {};
const refUrls = [];
for (const f of refFiles) {
  const { size, mtimeMs } = await stat(here(f));
  const key = `${size}-${Math.round(mtimeMs)}`;
  if (cache[f]?.key !== key) cache[f] = { key, url: await uploadFile(path(f), "audio/mpeg") };
  refUrls.push(cache[f].url);
}
await writeFile(cacheFile, JSON.stringify(cache, null, 2));

const style = (await readFile(here("host/voice-style.md"), "utf8")).replace(/\s+/g, " ").trim();
const rules = existsSync(here("host/pronunciation.json")) ? JSON.parse(await readFile(here("host/pronunciation.json"), "utf8")) : {};
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const rewrite = (text, map) => Object.entries(map ?? {}).reduce((t, [from, to]) => t.replace(new RegExp(escape(from), "gi"), to), text);

// Text Gunnar reads, and the text for the pronunciation guide.
const spoken = rewrite(line, rules.say);
if (spoken !== line) console.log(`Said as: "${spoken}"`);
const guideText = rewrite(spoken, rules.guide).replace(/\s*\.\.\.\s*/g, " ").trim();

let guideUrl = null;
try {
  const g = await runModel(
    "elevenlabs/tts/eleven-v4",
    { voice: "Bill", language_code: "no", stability: 0.5, text: guideText, output_format: "mp3_44100_128" },
    { pollMs: 2000, label: "pronunciation guide (ElevenLabs)" }
  );
  guideUrl = g.audio.url;
  await download(guideUrl, path(`out/${name}-guide.mp3`));
} catch (e) {
  console.warn(`! No pronunciation guide (${String(e).slice(0, 150)}). Using Gunnar's clips only: expect more misread words.`);
}
const n = refUrls.length;
const refList = n > 1 ? `${Array.from({ length: n - 1 }, (_, i) => i + 1).join(", ")} og ${n}` : "1";
const prompt =
  `Referanselyd ${refList} er stemmen hans: bruk BARE disse for klangfarge, stemmeleie, tempo og personlighet. ` +
  (guideUrl ? `Referanselyd ${n + 1} er en annen person og brukes BARE som fasit for norsk uttale av ordene i replikken, aldri for stemmen eller tempoet. ` : "") +
  `${style} Han sier: "${spoken}"`;

// Sound checks that apply to this line: each needs its pattern as many times as the word appears (whole words only).
const lower = line.toLowerCase();
const checks = Object.entries(rules.check ?? {})
  .map(([word, c]) => ({ word, ...c, need: lower.match(new RegExp(`(?<!\\p{L})${escape(word.toLowerCase())}(?!\\p{L})`, "gu"))?.length ?? 0, re: new RegExp(c.ipa, "g") }))
  .filter((c) => c.need > 0);
const py = process.env.RETRO_AUDIO_PY ?? `${process.env.LOCALAPPDATA}/retroarkivet/audio-venv/Scripts/python.exe`;
const canCheck = existsSync(py);
if (!canCheck) console.warn(`! No sound or voice check (Python setup missing: ${py}); only Whisper judges the takes.`);

// Whisper check: word errors against the line as written. Digits are skipped.
const words = (t) => t.toLowerCase().replace(/[.,!?…:;"«»()]/g, " ").split(/[\s-]+/).filter((w) => w && !/^\d+$/.test(w));
const levenshtein = (a, b) => {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
};
// Whisper often drops the closing "Se hele episoden ..." sentence even when it was said (the sound
// check covers that sentence), and has its own habits (pronunciation.json "whisper": "dahl" -> "dal").
const ENDING = /\s*Se (hele|alle) episode\p{L}*.*$/iu;
const heard = (w) => rules.whisper?.[w] ?? w;
async function whisper(url) {
  const { text } = await runModel("fal-ai/whisper", { audio_url: url, task: "transcribe", language: "no" }, { pollMs: 2000, label: "check (Whisper)" });
  const got = words(text).map(heard);
  const want = words(got.some((w) => w.startsWith("episode")) ? line : line.replace(ENDING, "")).map(heard);
  return { text: text.trim(), errors: levenshtein(want, got), missing: want.filter((w) => !got.includes(w)), extra: got.filter((w) => !want.includes(w)) };
}

// Fit to 15 s: cut silence (or a lone breath) before the first word, then speed up a little if needed.
function fitPlan(file, duration) {
  const log = spawnSync("ffmpeg", ["-v", "info", "-i", file, "-af", "silencedetect=noise=-40dB:d=0.2", "-f", "null", "-"], { encoding: "utf8" }).stderr;
  const start = Number(log.match(/silence_start: ([\d.]+)/)?.[1] ?? 99);
  const end = Number(log.match(/silence_end: ([\d.]+)/)?.[1] ?? 0);
  const cut = start < 0.3 ? Math.max(0, end - 0.05) : 0;
  const tempo = Math.max(1, (duration - cut) / (MAX_SECONDS - 0.1));
  return { cut, tempo, fitted: (duration - cut) / tempo, fits: tempo <= MAX_SPEEDUP };
}

const results = (
  await Promise.all(
    Array.from({ length: takes }, async (_, i) => {
      const t = i + 1;
      try {
        const out = await runModel(
          "bytedance/seed-audio-1.5/text-to-audio",
          { prompt, audio_urls: guideUrl ? [...refUrls, guideUrl] : refUrls, output_format: "mp3" },
          { pollMs: 2000, label: `take ${t} (Seed Audio 1.5)` }
        );
        const file = path(`out/${name}-take${t}.mp3`);
        await download(out.audio.url, file);
        const duration = ffprobeDuration(file);
        return { n: t, file, duration, ...fitPlan(file, duration), ...(await whisper(out.audio.url)) };
      } catch (e) {
        console.warn(`! take ${t} failed: ${String(e).slice(0, 200)}`);
        return null;
      }
    })
  )
).filter(Boolean);
if (!results.length) throw new Error("All takes failed.");

// Sound and voice check, all takes in one Python run.
if (canCheck) {
  const out = JSON.parse(execFileSync(py, [path("audio_check.py"), "--refs", refFiles.map(path).join(","), ...results.map((r) => r.file)], { encoding: "utf8", maxBuffer: 1 << 24 }));
  for (const r of results) {
    Object.assign(r, out[r.file]);
    r.soundFails = checks.filter((c) => (r.ipa.match(c.re)?.length ?? 0) < c.need).map((c) => c.word);
    r.voiceFails = [r.voice < VOICE_MIN && `voice ${r.voice}`, r.voiceEnd < VOICE_END_MIN && `voice at the end ${r.voiceEnd}`].filter(Boolean);
    r.rate = r.ipa.split(" ").filter((p) => p && p !== "|").length / r.duration;
  }
}

// Score: each failed check (sounds, voice, length, more than 2 wrong words) counts as 10 word errors.
// Ties: the calmest (or, if none fits 15 s, the shortest).
const WORD_ERRORS_MAX = 2; // more than this: wrong words, often wording copied from a reference clip
const score = (r) => r.errors + 10 * ((r.soundFails?.length ?? 0) + (r.voiceFails?.length ?? 0) + (r.fits ? 0 : 1) + (r.errors > WORD_ERRORS_MAX ? 1 : 0));
results.sort((a, b) => score(a) - score(b) || (a.fits ? (a.rate ?? 0) - (b.rate ?? 0) || b.duration - a.duration : a.duration - b.duration));
const best = results[0];
for (const r of [...results].sort((a, b) => a.n - b.n)) {
  const flags = [
    r.soundFails?.length && `sounds wrong: ${r.soundFails.join(", ")}`,
    r.voiceFails?.length && r.voiceFails.join(", "),
    !r.fits && "too long",
    r.errors > WORD_ERRORS_MAX && `${r.errors} wrong words`,
    r.missing.length && `Whisper missed: ${r.missing.join(" ")}`,
    r.extra.length && `heard: ${r.extra.join(" ")}`,
  ].filter(Boolean).join(" · ");
  const info = [`${r.duration.toFixed(1)}s`, r.rate && `${r.rate.toFixed(1)} sounds/s`, r.voice && `voice ${r.voice}/${r.voiceEnd}`].filter(Boolean).join(", ");
  console.log(`take ${r.n}: ${info}${flags ? ` (${flags})` : " (all checks passed)"}${r === best ? "  <- kept" : ""}`);
}

const final = path(`out/${name}.mp3`);
best.tempo = Math.min(best.tempo, MAX_SPEEDUP);
const filters = [best.tempo > 1 && `atempo=${best.tempo.toFixed(4)}`, best.cut > 0 && "afade=t=in:d=0.03"].filter(Boolean);
execFileSync("ffmpeg", ["-v", "error", "-y", "-ss", best.cut.toFixed(3), "-i", best.file, ...(filters.length ? ["-af", filters.join(",")] : []), "-q:a", "2", final]);
const fixes = [best.cut > 0 && `cut ${best.cut.toFixed(2)} s before the first word`, best.tempo > 1 && `sped up ${((best.tempo - 1) * 100).toFixed(1)}%`].filter(Boolean);
console.log(`media/out/${name}.mp3 = take ${best.n}${fixes.length ? ` (${fixes.join(", ")})` : ""}, ${ffprobeDuration(final).toFixed(1)} s. Whisper heard: "${best.text}"`);
if (score(best) >= 10) console.warn("! Even the best take fails a check (see above). Run again, or reword the line.");
if (!best.fits) console.warn(`! Over ${MAX_SECONDS} s even with ${Math.round((MAX_SPEEDUP - 1) * 100)}% speed-up: shorten the line.`);
console.log("Listen before using it.");
