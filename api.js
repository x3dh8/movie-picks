// TMDB client: auth, a small concurrency limit, retries on rate limits.

export class ApiError extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

export class Tmdb {
  constructor(key, { concurrency = 8, fetchImpl } = {}) {
    this.key = String(key || '').trim();
    this.max = concurrency;
    this.active = 0;
    this.waiting = [];
    this.fetch = fetchImpl || ((...a) => fetch(...a));
  }

  async slot(fn) {
    while (this.active >= this.max) await new Promise(r => this.waiting.push(r));
    this.active++;
    try { return await fn(); }
    finally {
      this.active--;
      const next = this.waiting.shift();
      if (next) next();
    }
  }

  async get(path, params = {}) {
    const u = new URL('https://api.themoviedb.org/3' + path);
    // The long "API Read Access Token" is a JWT; the short "API Key" goes in the query.
    const bearer = this.key.length > 40 && this.key.includes('.');
    if (!bearer) u.searchParams.set('api_key', this.key);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') u.searchParams.set(k, String(v));
    }
    const headers = { accept: 'application/json' };
    if (bearer) headers.Authorization = 'Bearer ' + this.key;

    for (let attempt = 0; attempt < 4; attempt++) {
      let r;
      try {
        r = await this.slot(async () => {
          // Never let one stuck request freeze the whole page.
          const ctl = new AbortController();
          const t = setTimeout(() => ctl.abort(), 15000);
          try { return await this.fetch(u.toString(), { headers, signal: ctl.signal }); } finally { clearTimeout(t); }
        });
      } catch {
        if (attempt === 3) throw new ApiError('network', "Couldn't reach TMDB. Check your connection and try again.");
        await sleep(500 * (attempt + 1));
        continue;
      }
      if (r.status === 429 || r.status >= 500) { await sleep(700 * (attempt + 1)); continue; }
      if (r.status === 401) throw new ApiError('bad-key', 'TMDB rejected that key. Double-check you copied all of it.');
      if (r.status === 404) throw new ApiError('not-found', 'Not found');
      if (!r.ok) throw new ApiError('http', 'TMDB error ' + r.status);
      return r.json();
    }
    throw new ApiError('busy', 'TMDB is busy right now. Try again in a moment.');
  }
}

const NOISE = /stinger$|^woman director$|^3d$|^imax$/i;

const uniqBy = (arr, key) => {
  const seen = new Set();
  return arr.filter(x => (seen.has(key(x)) ? false : (seen.add(key(x)), true)));
};

// Keep only what the app uses so hundreds of movies fit in local storage.
export function trimMovie(d, region) {
  const crew = d.credits?.crew || [];
  const wp = d['watch/providers']?.results?.[region] || {};
  const prov = list => [...(list || [])]
    .sort((a, b) => (a.display_priority ?? 99) - (b.display_priority ?? 99))
    .map(p => ({ id: p.provider_id, name: p.provider_name, logo: p.logo_path }));
  const vids = (d.videos?.results || []).filter(v => v.site === 'YouTube');
  const trailer = vids.find(v => v.type === 'Trailer' && v.official) || vids.find(v => v.type === 'Trailer') || vids.find(v => v.type === 'Teaser');
  const person = p => ({ id: p.id, name: p.name });
  return {
    id: d.id,
    title: d.title || d.original_title || 'Untitled',
    year: d.release_date ? +d.release_date.slice(0, 4) : null,
    release: d.release_date || '',
    poster: d.poster_path || '',
    backdrop: d.backdrop_path || '',
    overview: (d.overview || '').slice(0, 700),
    runtime: d.runtime || 0,
    rating: d.vote_average || 0,
    votes: d.vote_count || 0,
    adult: !!d.adult,
    lang: d.original_language || '',
    genres: (d.genres || []).map(g => ({ id: g.id, name: g.name })),
    keywords: (d.keywords?.keywords || []).filter(k => !NOISE.test(k.name)).slice(0, 25).map(k => ({ id: k.id, name: k.name })),
    directors: uniqBy(crew.filter(c => c.job === 'Director'), p => p.id).slice(0, 2).map(person),
    writers: uniqBy(crew.filter(c => c.department === 'Writing'), p => p.id).slice(0, 3).map(person),
    cast: (d.credits?.cast || []).slice(0, 6).map(person),
    collection: d.belongs_to_collection ? { id: d.belongs_to_collection.id, name: d.belongs_to_collection.name } : null,
    providers: { flatrate: prov(wp.flatrate), free: prov(wp.free), ads: prov(wp.ads), rent: prov(wp.rent), buy: prov(wp.buy), link: wp.link || '' },
    recs: (d.recommendations?.results || []).map(r => r.id),
    trailer: trailer ? trailer.key : '',
    region,
    at: Date.now(),
  };
}
