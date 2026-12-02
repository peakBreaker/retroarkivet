// Writes site/<slug>/index.html and site/<slug>/episode.html for every show,
// from templates/show.html and templates/episode.html. Run after fetch-data.
// Run: npm run pages

import { readFile, writeFile, mkdir } from "node:fs/promises";
import vm from "node:vm";

const root = new URL("../", import.meta.url);
const site = new URL("site/", root);

// Read the generated show list (a plain script that sets window.RETRO_SHOWS).
const ctx = { window: {} };
vm.runInNewContext(await readFile(new URL("data/shows.js", site), "utf8"), ctx);
const shows = ctx.window.RETRO_SHOWS.shows;

const templates = {
  "index.html": await readFile(new URL("templates/show.html", root), "utf8"),
  "episode.html": await readFile(new URL("templates/episode.html", root), "utf8"),
};

const attr = (text) =>
  String(text ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

for (const show of shows) {
  const values = { slug: show.slug, title: show.title, description: show.description, image: show.image ?? "" };
  const dir = new URL(`${show.slug}/`, site);
  await mkdir(dir, { recursive: true });
  for (const [file, template] of Object.entries(templates)) {
    const html = template.replace(/\{\{(\w+)\}\}/g, (_, key) => attr(values[key]));
    await writeFile(new URL(file, dir), html);
  }
}
console.log(`Pages written for ${shows.length} shows.`);
