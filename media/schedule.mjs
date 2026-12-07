// Builds the posting schedule and one upload pack per reel, for the platforms' own free schedulers
// (Meta Business Suite for Facebook + Instagram, YouTube Studio, TikTok Studio).
// Every reel spec in media/reels/*.json with a "caption" and no "retired" becomes one post.
// Usage: node media/schedule.mjs [start-date YYYY-MM-DD] [posts-per-day]
//   -> media/out/schedule.md   checklist per scheduler, in posting order
//   -> media/out/schedule.csv  the same as a table
//   -> media/out/schedule/<date>_<time>_<name>/  video, cover.jpg and post.md (text per platform)
import { copyFile, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const [startArg, perDayArg] = process.argv.slice(2);
const todayStr = new Date().toLocaleDateString("sv-SE");
const start = new Date(`${startArg ?? todayStr}T00:00:00`);
const perDay = Number(perDayArg ?? 2);

// Best guesses for Norwegian audiences 35–70: lunch and evening. Adjust once PostHog shows real patterns.
const SLOTS = ["11:30", "19:30", "21:00"].slice(0, perDay);
const TIKTOK_MAX_DAYS = 10; // TikTok Studio schedules at most 10 days ahead
const META_MAX_DAYS = 29; // Meta Business Suite schedules reels at most ~29 days ahead
const AI_LINE = "Gunnar er en KI-generert vert. Retroarkivet er et uoffisielt fanprosjekt uten tilknytning til NRK.";

// ---- read the specs and check their links ----
const goLinks = new Set(JSON.parse(await readFile(here("../go-links.json"), "utf8")).map((l) => l.path));
const warnings = [];
const specs = [];
for (const file of (await readdir(here("reels/"))).filter((f) => f.endsWith(".json")).sort()) {
  const name = file.replace(".json", "");
  const spec = JSON.parse(await readFile(here(`reels/${file}`), "utf8"));
  if (spec.retired || !spec.caption) continue;
  if (!spec.go) { warnings.push(`${name}: no "go" short link – skipped`); continue; }
  if (!goLinks.has(spec.go)) warnings.push(`${name}: /go/${spec.go}/ is not in go-links.json – the end card points to a page that does not exist`);
  if (spec.endUrl !== `retroarkivet.no/go/${spec.go}`) warnings.push(`${name}: end card says "${spec.endUrl}", expected "retroarkivet.no/go/${spec.go}" – re-render with node media/reel.mjs`);
  if (!spec.ytTitle) warnings.push(`${name}: no "ytTitle" – YouTube needs a title`);
  else if ([...spec.ytTitle].length > 100) warnings.push(`${name}: ytTitle is over 100 characters`);
  specs.push({ name, ...spec, video: resolve(here("reels/"), spec.out) });
}
if (!specs.length) throw new Error("No active reel specs (with caption and go link) in media/reels/.");

// ---- place them: pinned dates first ("date": "YYYY-MM-DD", e.g. a calendar door), then the rest in order ----
const slotAt = (n) => {
  const day = new Date(start);
  day.setDate(day.getDate() + Math.floor(n / SLOTS.length));
  return { date: day.toLocaleDateString("sv-SE"), time: SLOTS[n % SLOTS.length] };
};
const taken = new Set();
function place(spec) {
  for (let n = 0; n < 1000; n++) {
    const slot = slotAt(n);
    if (taken.has(slot.date + slot.time) || (spec.date && slot.date !== spec.date)) continue;
    taken.add(slot.date + slot.time);
    return slot;
  }
}
const startStr = start.toLocaleDateString("sv-SE");
const ordered = [];
for (const s of [...specs.filter((s) => s.date), ...specs.filter((s) => !s.date)]) {
  if (s.date && s.date < startStr) { warnings.push(`${s.name}: pinned to ${s.date}, before ${startStr} – skipped`); continue; }
  ordered.push({ ...s, ...place(s) });
}
ordered.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

// ---- text per platform ----
const tags = (s, n) => s.hashtags.slice(0, n).map((t) => `#${t}`).join(" ");
const texts = (s) => ({
  meta: `${s.caption}\n\n👉 Lenke i profilen, eller skriv ${s.endUrl}\n\n(KI-generert vert)\n\n${tags(s, 6)}`,
  tiktok: `${s.caption} 👉 Lenke i profilen (KI-generert vert)\n\n${tags(s, 5)}`,
  ytTitle: s.ytTitle ?? s.title,
  ytDescription: `${s.caption}\n\nSe hele episoden gratis: ${s.endUrl}\nLenken ligger også på kanalsiden.\n\n${AI_LINE}\n\n${tags(s, 5)} #shorts`,
});
const daysAhead = (date) => Math.round((new Date(`${date}T12:00:00`) - new Date(`${todayStr}T12:00:00`)) / 86400000);

// ---- upload packs ----
const packRoot = here("out/schedule/");
await rm(packRoot, { recursive: true, force: true });
for (const r of ordered) {
  const t = texts(r);
  r.folder = resolve(packRoot, `${r.date}_${r.time.replace(":", "")}_${r.name}`);
  await mkdir(r.folder, { recursive: true });
  await copyFile(r.video, resolve(r.folder, `${r.name}.mp4`));
  try {
    execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-ss", "2", "-i", r.video, "-frames:v", "1", "-q:v", "3", resolve(r.folder, "cover.jpg")]);
  } catch { warnings.push(`${r.name}: could not make cover.jpg (is ffmpeg installed?)`); }
  await writeFile(resolve(r.folder, "post.md"), `# ${r.date} ${r.time} · ${r.name}

Video: \`${r.name}.mp4\` · Cover: \`cover.jpg\` · Link on the end card: https://${r.endUrl}/

## Meta Business Suite → Facebook + Instagram (one post, both boxes ticked)

\`\`\`
${t.meta}
\`\`\`
Turn on the "AI info" / AI label if the composer offers it.

## YouTube Studio

Title:
\`\`\`
${t.ytTitle}
\`\`\`
Description:
\`\`\`
${t.ytDescription}
\`\`\`
Audience: No, it's not made for kids · AI use (altered or synthetic content): Yes · Visibility: Schedule ${r.date} ${r.time}

## TikTok Studio

\`\`\`
${t.tiktok}
\`\`\`
"Show more" → turn on "AI-generated content" · Schedule ${r.date} ${r.time}
`);
}

// ---- overview: one checklist per scheduler ----
const line = (r, extra = "") => `- [ ] ${r.date} ${r.time} · ${r.name}${extra} — \`${r.folder}\``;
const tiktokNow = ordered.filter((r) => daysAhead(r.date) <= TIKTOK_MAX_DAYS);
const tiktokLater = ordered.filter((r) => daysAhead(r.date) > TIKTOK_MAX_DAYS);
const metaLater = ordered.filter((r) => daysAhead(r.date) > META_MAX_DAYS);
await writeFile(here("out/schedule.md"), `# Posting schedule from ${startStr} (${perDay} a day)

Each folder holds the video, a cover image and \`post.md\` with the text to paste for each platform.
Made ${todayStr}. Tick a box when the post is scheduled.
${warnings.length ? `\n## Warnings\n\n${warnings.map((w) => `- ${w}`).join("\n")}\n` : ""}
## 1. Meta Business Suite → Planner (Facebook + Instagram in one go, up to ${META_MAX_DAYS} days ahead)

${ordered.filter((r) => !metaLater.includes(r)).map((r) => line(r)).join("\n")}
${metaLater.length ? `\nLater (more than ${META_MAX_DAYS} days ahead):\n${metaLater.map((r) => line(r)).join("\n")}\n` : ""}
## 2. YouTube Studio → Upload → Schedule

${ordered.map((r) => line(r)).join("\n")}

## 3. TikTok Studio → Upload → Schedule (up to ${TIKTOK_MAX_DAYS} days ahead)

${tiktokNow.map((r) => line(r)).join("\n") || "(none yet)"}
${tiktokLater.length ? `\nLater (more than ${TIKTOK_MAX_DAYS} days ahead, schedule these next time):\n${tiktokLater.map((r) => line(r)).join("\n")}\n` : ""}`);

const csvCell = (v) => `"${String(v).replace(/"/g, '""')}"`;
await writeFile(
  here("out/schedule.csv"),
  ["date,time,name,video,link,meta_text,youtube_title,youtube_description,tiktok_text", ...ordered.map((r) => {
    const t = texts(r);
    return [r.date, r.time, r.name, resolve(r.folder, `${r.name}.mp4`), `https://${r.endUrl}/`, t.meta, t.ytTitle, t.ytDescription, t.tiktok].map(csvCell).join(",");
  })].join("\n") + "\n"
);

for (const w of warnings) console.warn(`! ${w}`);
console.log(`${ordered.length} posts from ${startStr} → media/out/schedule.md, schedule.csv and media/out/schedule/`);
