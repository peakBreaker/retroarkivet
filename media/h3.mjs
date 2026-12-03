// Talking character clip with MiniMax H3 Max Turbo reference-to-video (fal), locked to a voice track.
// Usage: node media/h3.mjs <prompt.md> <audio.mp3> <out-name> <image1.png> [image2.png …]
//   -> media/out/<out-name>.mp4   (9:16, 480P; audio must be 2–15 s)
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { runModel, uploadFile, download } from "./fal.mjs";

const [promptPath, audioPath, name, ...images] = process.argv.slice(2);
if (!promptPath || !audioPath || !name || !images.length) {
  console.error("Usage: node media/h3.mjs <prompt.md> <audio.mp3> <out-name> <image1.png> [image2.png …]");
  process.exit(1);
}

const seconds = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", audioPath]).toString());
if (seconds > 15) throw new Error(`Audio is ${seconds.toFixed(1)} s; H3 allows at most 15 s.`);

const prompt = (await readFile(promptPath, "utf8")).replace(/\s+/g, " ").trim();
const [target_audio_url, ...reference_image_urls] = await Promise.all([
  uploadFile(audioPath, "audio/mpeg"),
  ...images.map((p) => uploadFile(p, "image/png")),
]);

const out = await runModel(
  "minimax/h3-max-turbo/reference-to-video",
  {
    prompt,
    prompt_expansion_mode: "balanced",
    reference_image_urls,
    target_audio_url,
    duration: Math.min(15, Math.ceil(seconds)),
    aspect_ratio: "9:16",
    resolution: "480P",
  },
  { pollMs: 8000 }
);
await download(out.video.url, new URL(`out/${name}.mp4`, import.meta.url));
console.log(`media/out/${name}.mp4`);
