// Generates images from a prompt file with GPT Image 2.6 Sunburst (fal).
// Usage: node media/image.mjs <prompt.md> <out-name> [count]
//   -> media/out/<out-name>-1.png, -2.png …   (vertical 9:16)
import { readFile } from "node:fs/promises";
import { runModel, download } from "./fal.mjs";

const [promptPath, name, count = "2"] = process.argv.slice(2);
if (!promptPath || !name) {
  console.error("Usage: node media/image.mjs <prompt.md> <out-name> [count]");
  process.exit(1);
}

const prompt = (await readFile(promptPath, "utf8")).replace(/\s+/g, " ").trim();
const out = await runModel("openai/gpt-image-2.6/sunburst/text-to-image", {
  prompt,
  image_size: { width: 1088, height: 1920 },
  num_images: Number(count),
  quality: "high",
  output_format: "png",
});
for (const [i, img] of out.images.entries()) {
  await download(img.url, new URL(`out/${name}-${i + 1}.png`, import.meta.url));
  console.log(`media/out/${name}-${i + 1}.png`);
}
