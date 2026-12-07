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
   Categories: `julekalender`, `humor`, `barn`, `drama`.
3. `npm run build`, check it locally, commit and push.

Optional fields: `seasonLabels` (own names per season number), `about` (an extra page in the show's folder).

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

PostHog (EU), page views only, no cookies or local storage, off on localhost.
Set `posthogKey` in `site/js/config.js`.

## Rules we follow

- Videos are only embedded through NRK's player, never downloaded or re-hosted.
- NRK branding stays visible, and every episode links back to NRK TV.
- The site says clearly that it is not affiliated with NRK. Episodes are always free; the optional
  membership pays for Retroarkivet's own catalogue and features, never for access to episodes
  (see docs/payments.md).
