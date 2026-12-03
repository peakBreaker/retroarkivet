---
name: make-reel
description: Make a short vertical reel (TikTok/Instagram/YouTube Shorts) for Retroarkivet - an original AI character in a period scene tells a "Husker du…?" story about a classic NRK episode in the host voice, with captions, title and an end card linking to the site. Use when asked to make, redo or batch reels.
---

# Make a Retroarkivet reel

A reel = one original character, one period scene, one short spoken line (max 15 s),
captions, a title, an "AI-generert vert" label and an end card with the link.
All tools are in `media/`. The fal key is in `.env` (`FAL_KEY=...`, never commit it).

## Hard rules
- No clips, screenshots, audio or stills from NRK episodes. Not even as image references.
- No look-alikes of real actors (e.g. Rolv Wesenlund) or of NRK's own characters (e.g. Marve's
  checked hat + trench coat). Our characters are original; "inspired by the vibe" only.
- The voice reference must be a real person who agreed to it.
- Every reel shows "AI-generert vert". The episode itself is watched on the site, in NRK's player.

## Steps (run from the project root)

1. **Write the line** (Norwegian, sounds like talking, 12–14 s when spoken):
   hook question → one funny detail → punchline → "Se hele episoden på retroarkivet punktum no."
   Use "..." for pauses. Example:
   `Husker du da Marve Fleksnes skulle gi blod? Han var sikker på at han hadde en ekstremt sjelden blodtype. ... Det hadde han ikke. Se hele episoden på retroarkivet punktum no.`

2. **Voice** (Seed Audio 1.5 + our reference voice, style in `media/host/voice-style.md`):
   `node media/say.mjs <name> "<line>"` → `media/out/<name>.mp3`
   Over 15 s? Shorten the line, or speed up a little:
   `ffmpeg -i in.mp3 -filter:a atempo=1.07 out.mp3`

3. **Scene with the character** (GPT Image 2.6 Sunburst, 9:16). Write a prompt file in
   `media/scenes/<name>.md` (see `blodgiveren-donor.md`): realistic but slightly odd 1970s man,
   retro sympathetic clothes (orange big-collar shirt, wide brown tie, knitted vest),
   *doing the thing the episode is about*, in a period-correct Norwegian setting, looking into
   the camera, mouth closed, face in the upper part of the frame. No text or logos.
   `node media/image.mjs media/scenes/<name>.md <name> 2` → pick the best of `media/out/<name>-1/2.png`

4. **Talking clip** (MiniMax H3 Max Turbo reference-to-video, 480P, locked to the voice).
   Write `media/scenes/<name>-talk.md`: "The man from Image 1 … talks straight into the camera,
   lips in sync with the soundtrack …, static camera".
   `node media/h3.mjs media/scenes/<name>-talk.md media/out/<name>.mp3 <name>-clip media/out/<name>-2.png`

5. **Captions**: `node media/words.mjs media/out/<name>-clip.mp4 media/out/<name>-words.json`

6. **Compose** – copy a spec in `media/reels/` (e.g. `donor-blodgiveren.json`), set video, words,
   eyebrow ("HUSKER DU?"), title ("Fleksnes · Blodgiveren (1972)"), endUrl (the show page), then:
   `node media/reel.mjs media/reels/<name>.json` → 1080×1920 mp4 in `media/out/`

7. **Check** a few frames (`ffmpeg -ss 7 -i reel.mp4 -frames:v 1 f.png`): face not covered by the
   title, captions readable, end card correct. Then share or schedule it.

## Costs and limits
- H3 clips max 15 s; 480P is cheap, 768P sharper. Images ~ a few kroner each.
- If fal says "Exhausted balance", the account needs topping up.
- To keep the same character across reels, pass his earlier image as an extra reference image.
