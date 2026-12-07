# Social media profiles

Same name and handle everywhere: **Retroarkivet**, **@retroarkivet**.
Profile picture: `media/character/gunnar-profile.png` (Gunnar, our AI host).

## The host: Gunnar

Gunnar is our recurring AI character: a slightly odd, very sympathetic man stuck happily in 1974,
in an orange big-collar shirt, wide brown tie and knitted vest. He talks about old NRK shows as if
they were yesterday, with dry, warm humour. He is always labelled as AI-generated.

## Bio texts

**TikTok** (max 80 characters)
> Gunnar mimrer om norsk TV 📺 Hele episodene gratis 👇 (KI-vert)

**Instagram** (max 150 characters)
> Gunnar mimrer om Fleksnes, Brødrene Dal og julekalenderne 📺
> Hele episodene gratis på nettsiden 👇
> Gunnar er KI-generert.

**Facebook page** (short description)
> Retroarkivet samler gamle norske TV-klassikere fra NRK på ett sted: Fleksnes, Brødrene Dal,
> Portveien 2, Lille Lørdag og julekalenderne. Gunnar, vår KI-vert, mimrer om dem her. Alt er gratis å se.

**YouTube channel** (description)
> Gunnar mimrer om norsk TV fra 60-, 70- og 80-tallet. Korte filmer om episodene du husker,
> og lenke til hele episoden gratis på retroarkivet.no. Gunnar er en KI-generert vert.
> Retroarkivet er et uoffisielt fanprosjekt uten tilknytning til NRK.

## Links (tracked)

Links in reel captions can't be clicked on any of the four platforms, so tracking works in two layers:

1. **Profile link = which platform.** Each profile has its own tracked link:

| Platform | Profile link |
|---|---|
| TikTok | https://retroarkivet.no/go/tiktok/ |
| Instagram | https://retroarkivet.no/go/insta/ |
| Facebook | https://retroarkivet.no/go/fb/ |
| YouTube | https://retroarkivet.no/go/yt/ |

2. **End-card address = which reel.** Every reel gets its own short word, e.g. `retroarkivet.no/go/elvegris`,
   shown on the end card and in the caption ("eller skriv …"). It is listed in `go-links.json` with
   `"source": "reel"` and `"campaign": "<reel name>"` and goes straight to the episode or show.
   Someone who types it shows up in PostHog as `utm_source=reel`, `utm_campaign=<reel name>`.

New go-links only work after the site is rebuilt and deployed (a push to `main`).

## Account setup (the owner signs up and does every code; Claude fills in the profiles)

Same name everywhere: Retroarkivet, @retroarkivet. Turn on two-factor login on every account, using the
owner's own phone number (it is never shown publicly; platforms often refuse online numbers).

| Platform | How | Notes |
|---|---|---|
| Facebook | A Page "Retroarkivet" created from the owner's personal profile, username @retroarkivet | Visitors don't see who runs the Page |
| Instagram | New account @retroarkivet → professional account → linked to the Page in Accounts Center | Then Meta Business Suite shows both |
| YouTube | youtube.com → Create a channel → use a custom name "Retroarkivet", handle @retroarkivet | This makes a brand channel, so the owner's own name isn't on it |
| TikTok | Sign up as @retroarkivet → Settings → switch to Business account | Needed to schedule on the web. Its music limits don't matter (we use our own voice). The profile link may only appear after 1,000 followers or business verification |

Start with Facebook + Instagram (one upload covers both, and our 35–70 audience is there), then YouTube, then TikTok.

## Posting

- 1–2 reels a day, at 11:30 and 19:30.
- Each week: `node media/schedule.mjs <start-date> 2` makes
  - `media/out/schedule.md`: a checklist per scheduler, in posting order, plus warnings (missing go-link, old end card, missing YouTube title);
  - `media/out/schedule/<date>_<time>_<name>/`: the video, `cover.jpg` and `post.md` with the text to paste for each platform.
- Reels with `"retired"` in their spec, or pinned to a date before the start date, are left out.
- Free schedulers, built into each platform:

| Scheduler | How far ahead | AI label |
|---|---|---|
| Meta Business Suite → Planner (Facebook + Instagram in one post) | 20 minutes to ~29 days | "AI info" switch if the composer has one; the burned-in "AI-generert vert" covers our own rule either way |
| YouTube Studio (desktop) → Upload → Visibility → Schedule | Any date | "AI use / altered or synthetic content": **Yes**. Audience: not made for kids |
| TikTok Studio (tiktok.com/tiktokstudio/upload) → Schedule | 15 minutes to 10 days | "Show more" → "AI-generated content" on |

- A week at two reels a day is about 20 minutes per scheduler. TikTok's 10-day limit means scheduling it at most a week at a time.
- No browser bots or scripts post or schedule; the owner does the uploads.
