// Tiny helpers for calling fal.ai from the media scripts. Key comes from ../.env (not in git).
import { readFile, writeFile } from "node:fs/promises";

const env = Object.fromEntries(
  (await readFile(new URL("../.env", import.meta.url), "utf8")).split("\n").filter(Boolean).map((l) => l.split(/=(.*)/s).slice(0, 2))
);
const auth = { Authorization: `Key ${env.FAL_KEY}` };

/** Run a model through fal's queue and wait for the result (works for slow video models too). */
export async function runModel(model, input, { pollMs = 4000, label = model } = {}) {
  const submit = await fetch(`https://queue.fal.run/${model}`, {
    method: "POST",
    headers: { ...auth, "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const job = await submit.json();
  if (!submit.ok) throw new Error(`${label}: ${submit.status} ${JSON.stringify(job).slice(0, 300)}`);
  console.log(`${label}: queued (${job.request_id})`);
  for (;;) {
    await new Promise((r) => setTimeout(r, pollMs));
    let status;
    try {
      status = await (await fetch(job.status_url, { headers: auth })).json();
    } catch {
      continue; // brief network hiccup: keep waiting, the job keeps running on fal
    }
    if (status.status === "COMPLETED") break;
    if (status.status === "FAILED" || status.error) throw new Error(`${label}: ${JSON.stringify(status).slice(0, 300)}`);
  }
  const res = await fetch(job.response_url, { headers: auth });
  const out = await res.json();
  if (!res.ok) throw new Error(`${label}: ${res.status} ${JSON.stringify(out).slice(0, 300)}`);
  return out;
}

/** Upload a local file to fal storage and return its public URL. */
export async function uploadFile(path, contentType) {
  const init = await fetch("https://rest.alpha.fal.ai/storage/upload/initiate?storage_type=fal-cdn-v3", {
    method: "POST",
    headers: { ...auth, "Content-Type": "application/json" },
    body: JSON.stringify({ content_type: contentType, file_name: path.split(/[\\/]/).pop() }),
  });
  const { upload_url, file_url } = await init.json();
  const put = await fetch(upload_url, { method: "PUT", headers: { "Content-Type": contentType }, body: await readFile(path) });
  if (!put.ok) throw new Error(`upload failed: ${put.status}`);
  return file_url;
}

/** Download a URL to a local file. */
export async function download(url, path) {
  await writeFile(path, Buffer.from(await (await fetch(url)).arrayBuffer()));
  return path;
}
