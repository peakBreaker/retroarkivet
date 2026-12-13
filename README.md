# Retroarkivet

An unofficial fan archive for classic Norwegian TV from NRK: Fleksnes, Brødrene Dal,
Portveien 2, Lille Lørdag, the old Christmas calendars and more.
Every episode plays in NRK's own embeddable player; the videos stay with NRK.

Live: https://retroarkivet.no

## Run locally

```
npm run build   # fetch all shows from NRK, then generate the show pages
npm run dev     # http://localhost:5180
```

No dependencies, just Node 18+.

## Add a show

1. Find the show on tv.nrk.no. Its id is in the URL: `tv.nrk.no/serie/<nrk-id>`.
2. Add a line to `shows.json`:
   `{ "slug": "my-show", "nrk": "<nrk-id>", "category": "humor" }`
   Categories: `julekalender`, `humor`, `barn`, `drama`, `underholdning`, `natur`, `historie`.
3. `npm run build`, check it locally, commit and push.

Optional fields: `seasonLabels` (own names per season number), `about` (an extra page in the show's folder).

## Add a collection of single programmes

For programmes that aren't one NRK series (historic broadcasts, one-off specials), give the entry a
`title`, a `description` and a `collection` instead of `nrk`. Each group becomes a section of the page,
and the programme id (prfId) is in the NRK TV URL: `tv.nrk.no/program/<prfId>`.

```json
{ "slug": "historiske-sendinger", "category": "historie", "title": "Historiske sendinger", "description": "…",
  "collection": [{ "title": "1960-tallet", "programmes": [{ "id": "FNYH01000969", "title": "Apollo 11-astronautene i studio" }] }] }
```

`title` and `synopsis` per programme are optional and replace NRK's own (often just "Ekstrasending kl. 12.00").
Episode URLs start with the year, e.g. `/historiske-sendinger/1969-apollo-11-astronautene-i-studio/`.

## Layout

- `shows.json`: the list of shows (the only file you normally edit).
- `scripts/nrk.mjs`: reads NRK's public catalog API (psapi.nrk.no) and checks each episode's
  `externalEmbeddingAllowed` flag.
- `scripts/fetch-data.mjs`: writes `site/data/shows.js` and `site/data/shows/<slug>.js`.
- `scripts/build-pages.mjs`: writes `site/<slug>/index.html` and `episode.html` from `templates/`.
- `site/`: the website, plain HTML/CSS/JS.
  - `index.html` front page, `julekalender/` Christmas calendar, `om.html` about.
  - `js/core.js` shared helpers, `js/layout.js` header, footer and analytics, one script per page type.
  - `js/config.js` settings, including the PostHog key (empty = analytics off).

## Deploy

`.github/workflows/pages.yml` rebuilds and publishes on every push to `main`, and every morning
at 05:15, so new Christmas calendar doors and NRK rights changes show up by themselves.

DNS at Gigahost: `retroarkivet.no` A records → GitHub Pages
(185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153), `www` CNAME → `peakbreaker.github.io`.

## Analytics

PostHog (EU) in cookieless mode (`cookieless_mode: "always"`): nothing is stored in the visitor's
browser, and PostHog counts visitors and sessions with a daily anonymous hash on its servers.
The project setting **Enable cookieless tracking** (Settings > Project > Web analytics) must stay on,
or PostHog throws the events away. Set `posthogKey` in `site/js/config.js`.

Kept small on purpose, after a legal check (Dec 2026) and because half the catalogue is children's TV:
page views, page leaves and our own named events only. Autocapture, heatmaps, web vitals, session
recording and surveys are off, `person_profiles` is `"never"`, and nothing may call `identify()`.
If you change any of that, update `/personvern/` in the same push.

- Off on localhost. To test locally, add `?analytics=local` to each URL; those events carry
  `environment = local`, so filter them out of reports.
- `/ikke-spor/` turns tracking off in one browser (for the owner and testers). It stores one
  localStorage item, `retro-no-tracking`, only when someone presses the button there. The link
  `/ikke-spor/#av` does the same in one step; `#pa` turns it back on.
- Custom events: `episode_player_shown` (show, episode, playable, nrk_id), `episode_play_started`
  (signal `player_click` or `nrk_message`; on the calendar also calendar and door), `door_opened`,
  `door_closed` (calendar, door, seconds_open, closed_by, played), `share`, `support_checkout` (plan), `support_gift_click`, `support_gift_done`. Front page: `landing_cta_click` (cta: hero, decade, final or sticky), `landing_plan_click` (plan), `landing_decade` (decade). Members' catalogue: `catalogue_peek` (show), `catalogue_filter` (kind: genre, decade, sort or actor; value), `catalogue_search` (results, never the words typed), `catalogue_random` (show, from: bar or peek). NRK's player has no documented events: play is taken
  from a click into the player, or from the second `requestPageViewId` message NRK's player posts.

## Rules we follow

- Videos are only embedded through NRK's player, never downloaded or re-hosted.
- NRK branding stays visible: every episode credits "Video: NRK" and plays in NRK's own player. The site
  has no links into NRK TV (owner's decision 7 Dec 2026; the legal note says none are required).
- The site says clearly that it is not affiliated with NRK. Episodes are always free; the optional
  membership pays for Retroarkivet's own catalogue and features, never for access to episodes
  (see docs/payments.md).
