# Retroarkivet – handoff

Status as of 7 December 2026. Read this first when continuing the work somewhere else.

## Where everything is

| What | Where |
|---|---|
| Live site | https://retroarkivet.no (HTTPS enforced) |
| Code (public repo) | https://github.com/peakBreaker/retroarkivet — branch `main` |
| Local working copy | `E:\projects\fleksnes` |
| Hosting | GitHub Pages, deployed by `.github/workflows/pages.yml` on every push and daily at 04:15 UTC |
| Domain + DNS | Gigahost Flux, zone 10146: https://flux.gigahost.no/dns/zone/10146 |
| Analytics | PostHog EU, project 380198 (key in `site/js/config.js`) |
| AI media | fal.ai (key in `.env`, not in git) |

Clone and run:
```
git clone https://github.com/peakBreaker/retroarkivet.git
cd retroarkivet
npm run build   # fetch all shows from NRK + generate pages
npm run dev     # http://localhost:5180
```
Node 18+, no dependencies. ffmpeg is needed only for the reel tools.

## What the project is

A free archive of classic Norwegian TV from NRK (Fleksnes, Brødrene Dal, Portveien 2, Lille Lørdag,
six Christmas calendars and more – 24 shows, about 650 episodes). Episodes play in **NRK's own
embeddable player**; NRK marks each programme with `externalEmbeddingAllowed`, and we only show those.
Goal: get visitors, then paying members for features we build ourselves.

## Hard rules (agreed, keep them)

- No clips, screenshots, audio or stills from NRK episodes anywhere, not even as AI image references.
- No paywall in front of NRK episodes. Members pay for our own features (see `docs/premium-plan.md`).
- No look-alikes or sound-alikes of real actors or of NRK's characters. Our host Gunnar is original.
- AI content is always labelled ("AI-generert vert").
- The owner does passwords, BankID, verification codes, bank and card details himself.
- Keep the owner's personal details (address, phone) off the site.
- No browser bots posting to social media (breaks platform rules). Use the platforms' free schedulers.
- The domain is spelled **retroarkivet** (no t).

## How the site is built

- `shows.json` – the list of shows (slug, NRK id, category). The only file you normally edit to add a show.
- `scripts/nrk.mjs` – reads NRK's public catalog API (psapi.nrk.no) and embed rights per episode.
- `scripts/fetch-data.mjs` – writes `site/data/shows.js` and `site/data/shows/<slug>.js`.
- `scripts/build-pages.mjs` – show pages, one static page per episode (`/<show>/<episode-path>/`),
  `sitemap.xml`, `robots.txt`, and short tracking links `/go/<name>/` from `go-links.json`.
- `templates/` – show page template and the episode page renderer (with structured data).
- `site/` – the published website (plain HTML/CSS/JS):
  - `index.html` front page, `julekalender/` Christmas calendar (one door per day in December),
    `stott/` supporter page, `om.html`, `personvern/`, `vilkar/`, `404.html`
  - `business/` (business plan) and `business/reels/` (test reels for feedback) – both noindex
  - `js/core.js` shared helpers, `js/layout.js` header/footer/analytics/share buttons,
    `js/consent.js` cookie banner (only active when an ad pixel ID is set), one script per page type
  - `js/config.js` – PostHog key, payment links (empty = "kommer snart"), Meta/TikTok pixel IDs (empty)
  - `og/` share images, `favicon.svg` the TV-set logo

## Reels (short videos for TikTok / Instagram / Facebook / YouTube)

Method: `.claude/skills/make-reel/SKILL.md`. Tools in `media/`:
`say.mjs` (host voice, Seed Audio 1.5) → `image.mjs` / `edit.mjs` (scene with Gunnar, GPT Image 2.6 Sunburst)
→ `h3.mjs` (talking clip, MiniMax H3 Max Turbo 480P, max 15 s) → `words.mjs` (caption timing, Whisper)
→ `reel.mjs` (1080×1920 with title, captions, AI label, end card) → `schedule.mjs` (posting list).

- Host: **Gunnar**, a slightly odd, sympathetic 1970s man (orange big-collar shirt, wide brown tie,
  knitted vest). Reference images: `media/character/gunnar-profile.png`, `gunnar-scene-blodbank.png`.
- Voice: Seed Audio with Gunnar's own clips (`media/host/voice-reference.mp3`, `voice-example.mp3`,
  `voice-ref-*.mp3`, not in git) plus a Norwegian pronunciation guide, style text
  `media/host/voice-style.md` ("coffee chat", calm pace), and automatic checks of words, sounds, voice
  and length. Method and line-writing rules: `docs/voice-lines.md`.
- Reel specs: `media/reels/*.json` (title, captions fixes, caption text, tracking link, optional pinned date).
- Made so far: Blodgiveren (realistic + puppet), Jul i Skomakergata door 4, Brødrene Dal canoe, Lille Lørdag.
  Copies on https://retroarkivet.no/business/reels/

## Files that are NOT in git (copy them manually to a new machine)

- `.env` – `FAL_KEY=...`
- `media/host/*.mp3` (+ `*.url`) – Gunnar's voice clips (`voice-reference.mp3`, `voice-example.mp3`, `voice-ref-*.mp3`)
- The Python environment for the voice checks (setup at the top of `media/audio_check.py`)
- `media/out/`, `media/tests/` – generated audio, images and finished reels
- `docs/private/setup-info.md` – the owner's answers; `docs/private/human-todo.md` – his to-do list

## Status

Done:
- Site live with 24 shows, 647 episode pages, Christmas calendar, SEO (sitemap, structured data),
  share images and buttons, supporter page measuring interest, privacy and terms pages, cookie banner.
- Tracking: PostHog cookieless; `/go/tiktok`, `/go/insta`, `/go/fb`, `/go/yt`, `/go/annonse-meta` … add UTM tags.
- Reel pipeline, 5 reels, host character, social profile texts (`docs/social-profiles.md`).

Waiting on the owner (details and links in `docs/private/human-todo.md`):
1. Feedback on the reels from friends.
2. OK to use Forward Email (free) for hei@retroarkivet.no → his Gmail (needs MX + encrypted TXT records).
3. Create social accounts with @retroarkivet (Facebook Page, Instagram, Meta Business Suite, YouTube, TikTok).
4. Google Search Console: he starts domain verification, then we add the TXT record and submit the sitemap.
5. Stripe account (business type "Individual"); later ENK + Vipps.
6. Meta ads card + Meta Pixel ID (budget 1 000 kr; audience Norway 35–70, Facebook first).

Next for the developer:
- When PostHog has data: build a dashboard for `$pageview` by UTM source, `share`, `door_opened`,
  `support_interest`, `consent`.
- When Stripe exists: create products, put payment links in `site/js/config.js`.
- Build member features from `docs/premium-plan.md` (Supabase Auth + Stripe webhook), episodes stay free.
- Keep making 1–2 reels a day with the skill; post via each platform's free scheduler.
- Set pixel IDs in `config.js` once created; the consent banner then appears by itself.

## Useful references

- NRK catalog API: `https://psapi.nrk.no/tv/catalog/series/<id>`, embed check
  `https://psapi.nrk.no/playback/metadata/program/<prfId>` → `availability.externalEmbeddingAllowed`
- NRK embed player: `https://static.nrk.no/ludo/latest/video-embed.html#id=<prfId>`
- GitHub Pages IPs (A records for @): 185.199.108.153, .109.153, .110.153, .111.153
- fal models used: `bytedance/seed-audio-1.5/text-to-audio`, `openai/gpt-image-2.6/sunburst/text-to-image`
  and `/edit`, `minimax/h3-max-turbo/reference-to-video`, `fal-ai/whisper`
