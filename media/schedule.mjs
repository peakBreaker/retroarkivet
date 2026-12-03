// Builds a posting schedule for the finished reels, ready for a scheduling tool (Metricool, Buffer…).
// Each reel spec in media/reels/*.json with a "caption" becomes one post per time slot.
// Usage: node media/schedule.mjs [start-date YYYY-MM-DD] [posts-per-day]
//   -> media/out/schedule.csv and media/out/schedule.md
import { readdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const [startArg, perDayArg] = process.argv.slice(2);
const start = new Date(`${startArg ?? new Date().toISOString().slice(0, 10)}T00:00:00`);
const perDay = Number(perDayArg ?? 2);

// Best guesses for Norwegian audiences 35–70: lunch and evening. Adjust once PostHog shows real patterns.
const SLOTS = ["11:30", "19:30", "21:00"].slice(0, perDay);
const PLATFORMS = "TikTok, Instagram Reels, Facebook Reels, YouTube Shorts";

const specs = [];
for (const file of (await readdir(here("reels/"))).filter((f) => f.endsWith(".json"))) {
  const spec = JSON.parse(await readFile(here(`reels/${file}`), "utf8"));
  if (spec.caption) specs.push({ name: file.replace(".json", ""), ...spec, video: resolve(here("reels/"), spec.out) });
}
if (!specs.length) throw new Error("No reel specs with a caption in media/reels/.");

// A spec with "date": "YYYY-MM-DD" is pinned to that day (e.g. a calendar door); the rest fill free slots in order.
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
  throw new Error(`No free slot for ${spec.name} (date ${spec.date} before the start date?)`);
}
const ordered = [...specs.filter((s) => s.date), ...specs.filter((s) => !s.date)];
const rows = ordered
  .map((s) => {
    const text = `${s.caption}\n\n${s.link}\n\n${s.hashtags.map((t) => `#${t}`).join(" ")}`;
    return { ...place(s), name: s.name, video: s.video, text };
  })
  .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

const csvCell = (v) => `"${String(v).replace(/"/g, '""')}"`;
await writeFile(
  here("out/schedule.csv"),
  ["date,time,platforms,video,text", ...rows.map((r) => [r.date, r.time, PLATFORMS, r.video, r.text].map(csvCell).join(","))].join("\n") + "\n"
);
await writeFile(
  here("out/schedule.md"),
  `# Posting schedule\n\n${rows.map((r) => `## ${r.date} ${r.time} · ${r.name}\n\nVideo: \`${r.video}\`\n\n${r.text}\n`).join("\n")}`
);
console.log(`${rows.length} posts → media/out/schedule.csv and schedule.md (${perDay} per day from ${rows[0].date})`);
