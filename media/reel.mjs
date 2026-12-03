// Composes a vertical reel (1080x1920) from a talking-host video:
// title at the top, word-timed captions, an "AI-generated host" label, and an end card with the link.
// Usage: node media/reel.mjs media/reels/<name>.json
import { readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { dirname, resolve } from "node:path";

const specPath = resolve(process.argv[2] ?? "");
const spec = JSON.parse(await readFile(specPath, "utf8"));
const at = (p) => resolve(dirname(specPath), p);
const outDir = dirname(at(spec.out));

const END_SECONDS = 3.5;
const FADE = 0.4;

// ---- timing helpers ----
const duration = Number(
  execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", at(spec.video)]).toString().trim()
);
const assTime = (s) => {
  const cs = Math.max(0, Math.round(s * 100));
  const h = Math.floor(cs / 360000), m = Math.floor((cs % 360000) / 6000), sec = Math.floor((cs % 6000) / 100);
  return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}.${String(cs % 100).padStart(2, "0")}`;
};
const assText = (t) => t.replace(/[{}]/g, "").replace(/\n/g, "\\N");

// ---- captions: group words into short chunks, break after punctuation ----
const words = JSON.parse(await readFile(at(spec.words), "utf8")).chunks
  .map((c) => ({ text: c.text.trim().replace(/^\.no\.?$/, ".no"), start: c.timestamp[0], end: c.timestamp[1] }))
  .filter((w) => w.text);
// glue ".no" and "-tallet" pieces onto the previous word (whisper splits them)
for (let i = words.length - 1; i > 0; i--) {
  if (words[i].text.startsWith(".") || words[i].text.startsWith("-")) { words[i - 1].text += words[i].text; words[i - 1].end = words[i].end; words.splice(i, 1); }
}
// Fix words the speech recognition got wrong: "captionFixes": { "Dahl": "Dal", "kanonen": "kanoen" }
// (matched without punctuation; the word's punctuation is kept).
for (const w of words) {
  const [, core, tail] = w.text.match(/^(.*?)([.,?!…]*)$/);
  if (spec.captionFixes?.[core]) w.text = spec.captionFixes[core] + tail;
}
const groups = [];
let cur = [];
const endsPhrase = (w) => /[.,?!…]$/.test(w?.text ?? "");
for (const [i, w] of words.entries()) {
  cur.push(w);
  // Break after punctuation, or after 3 words, but keep a short phrase together
  // when its last word comes next (so "Det hadde han ikke." isn't split).
  const keepGoing = cur.length === 3 && endsPhrase(words[i + 1]);
  if (endsPhrase(w) || (cur.length >= 3 && !keepGoing)) { groups.push(cur); cur = []; }
}
if (cur.length) groups.push(cur);
const captions = groups.map((g, i) => {
  const start = g[0].start;
  const end = Math.min(groups[i + 1]?.[0].start ?? g.at(-1).end + 0.4, g.at(-1).end + 0.6);
  return `Dialogue: 2,${assTime(start)},${assTime(end)},Caption,,0,0,0,,${assText(g.map((w) => w.text).join(" "))}`;
});

// ---- ASS styles (colours are &HAABBGGRR) ----
const header = `[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Eyebrow,Arial,44,&H0041A4D9,&H0041A4D9,&H0036241F,&H0036241F,1,0,0,0,100,100,6,0,3,14,0,8,60,60,150,1
Style: Title,Georgia,62,&H00E2EBF6,&H00E2EBF6,&H0036241F,&H0036241F,1,0,0,0,100,100,0,0,3,18,0,8,60,60,232,1
Style: Caption,Arial,80,&H00FFFFFF,&H00FFFFFF,&H00000000,&H64000000,1,0,0,0,100,100,0,0,1,7,3,2,70,70,430,1
Style: Label,Arial,30,&H30FFFFFF,&H30FFFFFF,&H64000000,&H64000000,0,0,0,0,100,100,1,0,1,2,0,8,40,40,345,1
Style: EndBig,Georgia,84,&H00E2EBF6,&H00E2EBF6,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,0,0,5,80,80,0,1
Style: EndUrl,Arial,62,&H0041A4D9,&H0041A4D9,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,0,0,5,80,80,0,1
Style: EndSmall,Arial,36,&H00B6C9D8,&H00B6C9D8,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,5,80,80,0,1
Style: Logo,Georgia,58,&H00E2EBF6,&H00E2EBF6,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,0,0,5,80,80,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

const all = `0:00:00.00,${assTime(duration)}`;
const mainAss = header + [
  `Dialogue: 1,${all},Eyebrow,,0,0,0,,${assText(spec.eyebrow)}`,
  `Dialogue: 1,${all},Title,,0,0,0,,${spec.title.length > 28 ? "{\\fs48}" : ""}${assText(spec.title)}`, // smaller font so long titles stay on one line
  `Dialogue: 1,${all},Label,,0,0,0,,AI-generert vert`,
  ...captions,
].join("\n") + "\n";

const endAll = `0:00:00.00,${assTime(END_SECONDS)}`;
const endAss = header + [
  `Dialogue: 1,${endAll},Logo,,0,0,0,,{\\pos(540,560)}Retro{\\c&H0041A4D9&\\i1}arkivet`,
  `Dialogue: 1,${endAll},EndBig,,0,0,0,,{\\pos(540,880)}${assText(spec.endLine)}`,
  `Dialogue: 1,${endAll},EndUrl,,0,0,0,,{\\pos(540,1010)}${assText(spec.endUrl)}`,
  `Dialogue: 1,${endAll},EndSmall,,0,0,0,,{\\pos(540,1130)}${assText(spec.endSmall)}`,
  `Dialogue: 1,${endAll},Label,,0,0,0,,AI-generert vert`,
].join("\n") + "\n";

await writeFile(resolve(outDir, "reel-main.ass"), mainAss);
await writeFile(resolve(outDir, "reel-end.ass"), endAss);

// ---- compose with ffmpeg (run inside outDir so the .ass paths need no escaping) ----
const total = duration + END_SECONDS - FADE;
const filter = [
  `[0:v]scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,setsar=1,fps=30,format=yuv420p,ass=reel-main.ass[main]`,
  `color=c=0x1f2436:s=1080x1920:d=${END_SECONDS}:r=30,format=yuv420p,` +
    `drawbox=y=0:w=1080:h=16:color=0xd9a441:t=fill,drawbox=y=16:w=1080:h=16:color=0xb3432c:t=fill,` +
    `drawbox=y=1888:w=1080:h=16:color=0xb3432c:t=fill,drawbox=y=1904:w=1080:h=16:color=0xd9a441:t=fill,ass=reel-end.ass[end]`,
  `[main][end]xfade=transition=fade:duration=${FADE}:offset=${(duration - FADE).toFixed(2)}[v]`,
  `[0:a]apad,atrim=0:${total.toFixed(2)},afade=t=out:st=${(total - 1).toFixed(2)}:d=1[a]`,
].join(";");

execFileSync("ffmpeg", [
  "-hide_banner", "-loglevel", "error", "-y",
  "-i", at(spec.video),
  "-filter_complex", filter,
  "-map", "[v]", "-map", "[a]",
  "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
  "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart",
  at(spec.out),
], { cwd: outDir, stdio: "inherit" });

console.log(`${spec.out} (${total.toFixed(1)}s, ${captions.length} captions)`);
