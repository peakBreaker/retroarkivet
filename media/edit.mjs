// Makes a new image from reference images + a prompt file (GPT Image 2.6 Sunburst edit, fal).
// Good for keeping the same character in new scenes.
// Usage: node media/edit.mjs <prompt.md> <out-name> <size: square|portrait> <ref1.png> [ref2.png …]
//   -> media/out/<out-name>.png
import { readFile } from "node:fs/promises";
import { runModel, uploadFile, download } from "./fal.mjs";

const [promptPath, name, size, ...refs] = process.argv.slice(2);
if (!promptPath || !name || !size || !refs.length) {
  console.error("Usage: node media/edit.mjs <prompt.md> <out-name> <square|portrait> <ref1.png> [ref2.png …]");
  process.exit(1);
}

const prompt = (await readFile(promptPath, "utf8")).replace(/\s+/g, " ").trim();
const image_urls = await Promise.all(refs.map((p) => uploadFile(p, "image/png")));
const out = await runModel("openai/gpt-image-2.6/sunburst/edit", {
  prompt,
  image_urls,
  image_size: size === "square" ? { width: 1024, height: 1024 } : { width: 1088, height: 1920 },
  quality: "high",
  output_format: "png",
});
await download(out.images[0].url, new URL(`out/${name}.png`, import.meta.url));
console.log(`media/out/${name}.png`);
