// Small client for NRK's public TV catalog API (psapi.nrk.no).
// Turns one NRK series into plain data: title, description, art, seasons and episodes,
// including whether NRK allows each episode to be embedded on other sites.

const API = "https://psapi.nrk.no";

export async function getJson(path) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(API + path);
    if (res.ok) return res.json();
    if (attempt >= 3 || res.status === 404) throw new Error(`${res.status} ${path}`);
    await new Promise((r) => setTimeout(r, 500 * attempt));
  }
}

/** Pick the image closest to the wanted width (NRK lists several sizes). */
export function pickImage(images, width) {
  const list = Array.isArray(images) ? images : images?.webImages;
  if (!list?.length) return null;
  const size = (img) => img.width ?? img.pixelWidth ?? 0;
  const best = list.reduce((a, b) => (Math.abs(size(b) - width) < Math.abs(size(a) - width) ? b : a));
  return best.url ?? best.imageUrl ?? null;
}

/** Run async work over items, a few at a time. */
export async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

async function embedInfo(id) {
  try {
    const a = (await getJson(`/playback/metadata/program/${id}`)).availability ?? {};
    return { embeddable: a.externalEmbeddingAllowed === true, geoBlocked: a.isGeoBlocked === true };
  } catch {
    return { embeddable: false, geoBlocked: false };
  }
}

/** Episodes of one season, following NRK's paging links. */
async function seasonEpisodes(href) {
  const all = [];
  let url = href;
  while (url) {
    const page = await getJson(url);
    const list = page._embedded?.episodes ?? page._embedded?.instalments;
    all.push(...(list?._embedded ? list._embedded.episodes ?? list._embedded.instalments : list ?? []));
    const nextHref = page._links?.next?.href ?? list?._links?.next?.href;
    url = nextHref && nextHref !== url ? nextHref : null;
  }
  return all;
}

const cleanTitle = (title = "") => title.replace(/^\d+\.\s*/, "");

/**
 * @param {string} nrkId  NRK's series id, e.g. "fleksnes"
 * @param {string} slug   our own id, used in episode links
 */
export async function fetchSeries(nrkId, slug) {
  const series = await getJson(`/tv/catalog/series/${nrkId}`);
  const head = series[series.seriesType] ?? {};
  const rawSeasons = series._embedded?.seasons ?? [];

  const seasons = [];
  for (const [index, s] of rawSeasons.entries()) {
    const raw = await seasonEpisodes(s._links.self.href);
    const embeds = await mapLimit(raw, 8, (e) => embedInfo(e.prfId));
    seasons.push({
      number: index + 1,
      title: s.titles?.title ?? `Sesong ${index + 1}`,
      episodes: raw.map((e, i) => ({
        id: e.prfId,
        number: e.sequenceNumber ?? i + 1,
        title: cleanTitle(e.titles?.title) || `Episode ${i + 1}`,
        synopsis: e.titles?.subtitle ?? "",
        year: e.productionYear ?? null,
        firstAired: e.releaseDateOnDemand?.slice(0, 10) ?? null,
        durationMin: Math.round((e.durationInSeconds ?? 0) / 60),
        image: pickImage(e.image, 600),
        imageLarge: pickImage(e.image, 1280),
        cast: (e.contributors ?? []).map((c) => c.name),
        availableFrom: e.usageRights?.from?.date ?? null,
        availableTo: e.usageRights?.to?.date ?? null,
        nrkUrl: `https://tv.nrk.no/program/${e.prfId}`, // NRK redirects to the right episode page
        ...embeds[i],
      })),
    });
  }

  const years = seasons.flatMap((s) => s.episodes.map((e) => e.year)).filter(Boolean);
  return {
    slug,
    nrkId,
    title: head.titles?.title ?? nrkId,
    description: head.titles?.subtitle ?? "",
    image: pickImage(head.image, 1920) ?? seasons[0]?.episodes[0]?.imageLarge ?? null,
    backdrop: pickImage(rawSeasons[0]?.backdropImage, 1920),
    logo: pickImage(head.logoImage, 1200),
    years: years.length ? [Math.min(...years), Math.max(...years)] : null,
    nrkUrl: `https://tv.nrk.no/serie/${nrkId}`,
    seasons,
  };
}
