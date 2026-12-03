// Builds the share images (Open Graph, 1200x630) for the site from our own artwork.
// Usage: node media/og.mjs   -> site/og/retroarkivet.jpg, site/og/julekalender.jpg
import { writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const SERIF = "C\\:/Windows/Fonts/georgiab.ttf";
const SERIF_IT = "C\\:/Windows/Fonts/georgiaz.ttf";
const SANS = "C\\:/Windows/Fonts/arialbd.ttf";
const text = (t) => t.replace(/\\/g, "\\\\").replace(/'/g, "\u2019").replace(/:/g, "\\:").replace(/,/g, "\\,");
const draw = (font, size, color, x, y, t) =>
  `drawtext=fontfile='${font}':fontsize=${size}:fontcolor=${color}:x=${x}:y=${y}:text='${text(t)}'`;
const stripes =
  "drawbox=y=0:w=iw:h=12:color=0xd9a441:t=fill,drawbox=y=12:w=iw:h=12:color=0xb3432c:t=fill," +
  "drawbox=y=ih-24:w=iw:h=12:color=0xb3432c:t=fill,drawbox=y=ih-12:w=iw:h=12:color=0xd9a441:t=fill";

async function build(name, filter, inputs) {
  const script = here(`out/og-${name}.txt`);
  await writeFile(script, filter);
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...inputs, "-filter_complex_script", script,
    "-map", "[out]", "-frames:v", "1", "-q:v", "3", here(`../site/og/${name}.jpg`)], { stdio: "inherit" });
  console.log(`site/og/${name}.jpg`);
}

// Front page: our host character on the right, wordmark and pitch on the left.
await build("retroarkivet", [
  `color=c=0x1f2436:s=1200x630[bg]`,
  `[0:v]crop=1088:1150:0:120,scale=-1:630,crop=520:630[pic]`,
  `[bg][pic]overlay=x=680:y=0,` +
    `${draw(SERIF, 86, "0xf6ecd6", 70, 150, "Retro")},${draw(SERIF_IT, 86, "0xd9a441", 318, 150, "arkivet")},` +
    `${draw(SANS, 38, "0xf6ecd6", 72, 290, "Norske TV-klassikere fra NRK")},` +
    `${draw(SANS, 38, "0xf6ecd6", 72, 342, "samlet på ett sted")},` +
    `${draw(SANS, 28, "0xd9a441", 72, 450, "Fleksnes · Brødrene Dal · Portveien 2")},` +
    `${draw(SANS, 28, "0xd9a441", 72, 492, "Lille Lørdag · Julekalendere")},${stripes}[out]`,
].join(";"), ["-i", here("out/donor-2.png")]);

// Christmas calendar: dark night card with a big door number style.
await build("julekalender", [
  `color=c=0x141a33:s=1200x630,` +
    `drawbox=x=820:y=150:w=300:h=300:color=0xb3432c:t=fill,drawbox=x=832:y=162:w=276:h=276:color=0xd9a441@0.9:t=4,` +
    `${draw(SERIF, 190, "0xf6ecd6", 885, 205, "24")},` +
    `${draw(SANS, 30, "0xd9a441", 80, 160, "RETROARKIVET")},` +
    `${draw(SERIF, 88, "0xf6ecd6", 76, 220, "Julekalenderen")},` +
    `${draw(SANS, 36, "0xf6ecd6", 80, 350, "Jul i Skomakergata · Jul i Blåfjell")},` +
    `${draw(SANS, 36, "0xf6ecd6", 80, 400, "Amalies jul · Teodor og flere")},` +
    `${draw(SANS, 32, "0xd9a441", 80, 480, "Åpne en ny luke hver dag")},${stripes}[out]`,
].join(";"), []);
