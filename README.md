# Fleksnes-arkivet

An unofficial fan archive for *Fleksnes fataliteter* (NRK, 1972–2002).
Every episode plays in NRK's own embeddable player; the videos stay with NRK.

## Run locally

```
npm run fetch   # refresh site/data/episodes.js from NRK's catalog
npm run dev     # http://localhost:5180
```

No dependencies, just Node 18+. You can also just open `site/index.html` in a browser;
the site uses plain scripts, so it works straight from disk too.

## Deploy (GitHub Pages)

`.github/workflows/pages.yml` publishes the `site/` folder on every push to `main`.
One-time setup: repo → Settings → Pages → Source: **GitHub Actions**.

Custom domain:
1. At the registrar's DNS settings, add a CNAME record: `fleksnes` → `<github-user>.github.io`.
2. Repo → Settings → Pages → Custom domain: `fleksnes.retroarktivet.no`, then tick **Enforce HTTPS**.

## Layout

- `site/`: the whole website, plain HTML/CSS/JS. Upload this folder to any static host.
  - `index.html`: all episodes by season, with search
  - `episode.html?id=<NRK id>`: one episode with the NRK player
  - `om.html`: about the series and the archive
  - `data/episodes.js`: generated episode data (titles, synopses, cast, images, embed rights, NRK key art)
  - `js/archive.js`: shared helpers; `js/home.js` and `js/episode.js`: one script per page
  - `css/style.css`: all styling (1970s TV-magazine look)
- `scripts/fetch-episodes.mjs`: pulls the episode list from `psapi.nrk.no` and checks
  NRK's `externalEmbeddingAllowed` flag per episode. Episodes without it get a link to NRK TV instead of a player.
- `scripts/serve.mjs`: tiny local web server.

## Rules we follow

- Videos are only embedded through NRK's player, never downloaded or re-hosted.
- NRK branding stays visible, and every episode links back to NRK TV.
- The site says clearly that it is not affiliated with NRK.
- Re-run `npm run fetch` now and then, in case NRK changes what may be embedded.
