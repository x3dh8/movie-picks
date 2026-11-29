import { recommend, tasteSummary, availability, brandKey, eraProfile, allRecs } from './engine.js';

import { Tmdb, trimMovie } from './api.js';
import { TREE, treePath, treeConstraints } from './finder-tree.js';

/* ---------- helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const IMG = (p, size = 'w342') => (p ? `https://image.tmdb.org/t/p/${size}${p}` : '');
const load = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const today = () => new Date().toISOString().slice(0, 10);

const ICONS = {
  up: '<path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/>',
  down: '<path d="M17 14V2"/><path d="M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z"/>',
  bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
  heart: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
  x: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
  film: '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18"/><path d="M3 7.5h4"/><path d="M3 12h18"/><path d="M3 16.5h4"/><path d="M17 3v18"/><path d="M17 7.5h4"/><path d="M17 16.5h4"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  ext: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  play: '<polygon points="6 3 20 12 6 21 6 3"/>',
  back: '<path d="m15 18-6-6 6-6"/>',
  grid: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
  chev: '<path d="m6 9 6 6 6-6"/>',
  next: '<path d="m9 18 6-6-6-6"/>',
};
const ic = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;
const LOGO = '<svg class="logo" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a3 3 0 0 0 0 6v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a3 3 0 0 0 0-6Z"/><path d="M15 6v2M15 11v2M15 16v2" stroke="#0b0c0e" stroke-width="1.6" stroke-linecap="round"/></svg>';

const GENRES = [[28, 'Action'], [12, 'Adventure'], [16, 'Animation'], [35, 'Comedy'], [80, 'Crime'], [99, 'Documentary'], [18, 'Drama'], [10751, 'Family'], [14, 'Fantasy'], [36, 'History'], [27, 'Horror'], [10402, 'Music'], [9648, 'Mystery'], [10749, 'Romance'], [878, 'Sci-Fi'], [53, 'Thriller'], [10752, 'War'], [37, 'Western']];
const genreName = g => (GENRES.find(x => x[0] === g) || [0, 'Genre'])[1];

const REGIONS = [['US', 'United States'], ['CA', 'Canada'], ['GB', 'United Kingdom'], ['IE', 'Ireland'], ['AU', 'Australia'], ['NZ', 'New Zealand'], ['DE', 'Germany'], ['FR', 'France'], ['ES', 'Spain'], ['IT', 'Italy'], ['NL', 'Netherlands'], ['SE', 'Sweden'], ['NO', 'Norway'], ['DK', 'Denmark'], ['FI', 'Finland'], ['MX', 'Mexico'], ['BR', 'Brazil'], ['AR', 'Argentina'], ['IN', 'India'], ['JP', 'Japan'], ['KR', 'South Korea'], ['PH', 'Philippines'], ['ZA', 'South Africa']];

/* ---------- state ---------- */
const LS_STATE = 'mp.state.v1', LS_CACHE = 'mp.cache.v1';
const DEFAULTS = { key: '', region: 'US', services: [], ratings: {}, ratedAt: {}, hidden: [], watchlist: [], unseen: [], titles: {}, setup: 0, mode: 'mine', lastBuilt: 0 };
let S = { ...DEFAULTS, ...load(LS_STATE, {}) };
let saveWarned = false;
function persist() {
  // If another copy saved since we last loaded, start from its version and keep our new answers on top.
  const stored = load(LS_STATE, null);
  if (stored && (stored.rev || 0) > (S.rev || 0)) {
    const mine = S, base = { ...DEFAULTS, ...stored };
    for (const [id, r] of Object.entries(mine.ratings)) if (!(id in base.ratings)) { base.ratings[id] = r; base.ratedAt[id] = mine.ratedAt[id]; }
    base.unseen = [...new Set([...(base.unseen || []), ...(mine.unseen || [])])].slice(-500);
    base.watchlist = [...new Set([...base.watchlist, ...mine.watchlist])].filter(id => !(id in base.ratings));
    base.titles = { ...mine.titles, ...base.titles };
    Object.assign(base, { lastBuilt: mine.lastBuilt, genreBuilt: mine.genreBuilt, engineV: mine.engineV, mode: mine.mode, genre: mine.genre });
    S = base;
  }
  S.rev = (S.rev || 0) + 1;
  if (save(LS_STATE, S)) return true;
  // Storage full: drop the old local-storage movie cache (it lives in IndexedDB now) and retry.
  try { localStorage.removeItem(LS_CACHE); } catch { /* ignore */ }
  if (save(LS_STATE, S)) return true;
  if (!saveWarned) { saveWarned = true; setTimeout(() => toast('Couldn’t save on this device. Storage is full.'), 0); }
  return false;
}
let api = S.key ? new Tmdb(S.key) : null;

// Another open copy of the app (a second tab, or the home-screen app) saved newer answers:
// take them, so this copy never writes stale ratings back over them.
function syncFromStorage() {
  const stored = load(LS_STATE, null);
  if (!stored) return;
  const next = { ...DEFAULTS, ...stored };
  if (JSON.stringify(next) === JSON.stringify(S)) return;
  const keyChanged = next.key !== S.key, setupChanged = next.setup !== S.setup;
  S = next;
  if (keyChanged) api = S.key ? new Tmdb(S.key) : null;
  if (S.setup >= 3) recompute();
  if (!sheetId || setupChanged) { if (setupChanged) closeSheet(); render(); }
}
window.addEventListener('storage', e => { if (e.key === LS_STATE) syncFromStorage(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') syncFromStorage(); });
window.addEventListener('pageshow', e => { if (e.persisted) syncFromStorage(); });

/* Movie details cache: IndexedDB (hundreds of MB) instead of local storage (~5 MB on iPhone). */
const TTL = 7 * 864e5;
const cache = new Map();
const idb = (() => {
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('movie-picks', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('movies', { keyPath: 'id' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }));
  const run = (mode, fn) => open().then(db => new Promise((res, rej) => {
    const tx = db.transaction('movies', mode);
    const out = fn(tx.objectStore('movies'));
    tx.oncomplete = () => res(out && 'result' in out ? out.result : undefined);
    tx.onerror = () => rej(tx.error);
    tx.onabort = () => rej(tx.error);
  }));
  return {
    all: () => run('readonly', st => st.getAll()),
    put: list => run('readwrite', st => { list.forEach(m => st.put(m)); }),
    del: ids => run('readwrite', st => { ids.forEach(id => st.delete(id)); }),
  };
})();
let idbOk = typeof indexedDB !== 'undefined';
const dirty = new Set();
let cacheTimer;
function persistCache(m) {
  if (m) dirty.add(m.id);
  clearTimeout(cacheTimer);
  cacheTimer = setTimeout(async () => {
    const list = [...dirty].map(id => cache.get(id)).filter(Boolean);
    dirty.clear();
    if (idbOk) {
      try {
        await idb.put(list);
        if (cache.size > 2500) {
          const keep = new Set([...Object.keys(S.ratings).map(Number), ...S.watchlist]);
          const old = [...cache.values()].filter(x => !keep.has(x.id)).sort((a, b) => a.at - b.at).slice(0, cache.size - 2000);
          old.forEach(x => cache.delete(x.id));
          await idb.del(old.map(x => x.id));
        }
        return;
      } catch { idbOk = false; }
    }
    // No IndexedDB (rare): keep a small slice in local storage, leaving room for your ratings.
    const keep = new Set([...Object.keys(S.ratings).map(Number), ...S.watchlist]);
    const must = [...cache.values()].filter(x => keep.has(x.id));
    const rest = [...cache.values()].filter(x => !keep.has(x.id)).sort((a, b) => b.at - a.at).slice(0, 200);
    save(LS_CACHE, Object.fromEntries(must.concat(rest).map(x => [x.id, x])));
  }, 400);
}
async function loadCache() {
  const legacy = load(LS_CACHE, null);
  if (idbOk) {
    try {
      for (const m of await idb.all()) cache.set(m.id, m);
      if (legacy) {
        const moved = Object.values(legacy).filter(m => !cache.has(m.id));
        moved.forEach(m => cache.set(m.id, m));
        await idb.put(moved);
        localStorage.removeItem(LS_CACHE);
      }
      return;
    } catch { idbOk = false; }
  }
  if (legacy) Object.values(legacy).forEach(m => cache.set(m.id, m));
}
const fresh = m => m && m.region === S.region && Date.now() - m.at < TTL;

let recs = [];
const pool = { building: false, done: 0, total: 0, error: null };
let shown = 24, sheetId = null, undoFn = null, toastTimer;
let svcSel = null, svcAll = false, keyEdit = false, confirmReset = false;
const providers = {};
let popular = null, searchSeq = 0, searchTimer;

const myBrands = () => new Set(S.services.map(s => s.key));
const svcName = p => S.services.find(s => s.key === brandKey(p.name))?.name || p.name;
const liteMap = new Map(); // light movie info from lists (title, year, poster) before full details load
const getMovie = id => cache.get(id) || S.titles[id] || liteMap.get(id) || null;

/* ---------- data ---------- */
const inflight = new Map();
function details(id) {
  const c = cache.get(id);
  if (fresh(c)) return Promise.resolve(c);
  if (inflight.has(id)) return inflight.get(id);
  const p = api.get(`/movie/${id}`, { append_to_response: 'keywords,credits,watch/providers,recommendations,videos', language: 'en-US' })
    .then(d => { const m = trimMovie(d, S.region); cache.set(id, m); persistCache(m); return m; })
    .catch(e => { if (c) return c; throw e; })
    .finally(() => inflight.delete(id));
  inflight.set(id, p);
  return p;
}

async function detailsMany(ids, onStep) {
  let done = 0;
  const out = await Promise.all(ids.map(id => details(id)
    .catch(e => { if (e.code === 'bad-key' || e.code === 'network') throw e; return null; })
    .finally(() => onStep && onStep(++done, ids.length))));
  return out.filter(Boolean);
}

// Second page of "people who liked this also liked" for movies you've rated.
async function moreRecs(m) {
  if (m.recs2) return m;
  try {
    const d = await api.get(`/movie/${m.id}/recommendations`, { page: 2, language: 'en-US' });
    m.recs2 = (d.results || []).map(r => r.id);
    persistCache(m);
  } catch (e) { if (e.code === 'bad-key') throw e; }
  return m;
}

async function discoverIds(rated) {
  const t = tasteSummary(rated, S.ratings);
  const era = eraProfile(rated.filter(m => S.ratings[m.id] > 0));
  const prov = S.services.flatMap(s => s.ids);
  const base = { watch_region: S.region, include_adult: false, language: 'en-US', 'vote_count.gte': 300 };
  if (era) base['primary_release_date.gte'] = `${Math.max(1940, Math.round(era.center - era.spread * 1.5))}-01-01`;
  if (prov.length) Object.assign(base, { with_watch_providers: prov.join('|'), with_watch_monetization_types: 'flatrate|free|ads' });
  const [g1, g2, g3] = t.genreIds;
  const qs = [];
  // Genre pairs (both genres at once) are much closer to a real taste than "any of these genres".
  if (g1 && g2) qs.push({ ...base, with_genres: `${g1},${g2}`, sort_by: 'popularity.desc', page: 1 }, { ...base, with_genres: `${g1},${g2}`, sort_by: 'popularity.desc', page: 2 });
  if (g1 && g3) qs.push({ ...base, with_genres: `${g1},${g3}`, sort_by: 'popularity.desc', page: 1 });
  if (g1) qs.push({ ...base, with_genres: [g1, g2, g3].filter(Boolean).join('|'), sort_by: 'vote_average.desc', 'vote_count.gte': 2000, page: 1 });
  if (t.keywordIds.length) qs.push({ ...base, with_keywords: t.keywordIds.slice(0, 6).join('|'), sort_by: 'popularity.desc', page: 1 });
  if (!qs.length) qs.push({ ...base, sort_by: 'popularity.desc', page: 1 });
  const res = await Promise.all(qs.map(q => api.get('/discover/movie', q).catch(() => ({ results: [] }))));
  return res.flatMap(r => (r.results || []).map(x => x.id));
}

// Candidates for one genre: popular and acclaimed, within your era, on your services and everywhere.
async function genreIds(g, liked) {
  const era = eraProfile(liked);
  const prov = S.services.flatMap(s => s.ids);
  const base = { watch_region: S.region, include_adult: false, language: 'en-US', with_genres: g, 'vote_count.gte': 300 };
  if (era) base['primary_release_date.gte'] = `${Math.max(1940, Math.round(era.center - era.spread * 2))}-01-01`;
  const qs = [
    { ...base, sort_by: 'popularity.desc', page: 1 }, { ...base, sort_by: 'popularity.desc', page: 2 },
    { ...base, sort_by: 'vote_average.desc', 'vote_count.gte': 1500, page: 1 },
  ];
  if (prov.length) {
    const pb = { ...base, with_watch_providers: prov.join('|'), with_watch_monetization_types: 'flatrate|free|ads' };
    qs.push({ ...pb, sort_by: 'popularity.desc', page: 1 }, { ...pb, sort_by: 'popularity.desc', page: 2 }, { ...pb, sort_by: 'vote_average.desc', 'vote_count.gte': 1000, page: 1 });
  }
  const res = await Promise.all(qs.map(q => api.get('/discover/movie', q).catch(() => ({ results: [] }))));
  return res.flatMap(r => (r.results || []).map(x => x.id));
}

async function buildPool() {
  if (pool.building || !api) return;
  pool.building = true; pool.error = null; pool.done = 0; pool.total = 0;
  render();
  try {
    const ratedIds = Object.keys(S.ratings).map(Number);
    const rated = await detailsMany(ratedIds);
    const liked = rated.filter(m => S.ratings[m.id] > 0);
    await Promise.all(liked.map(moreRecs));
    const exclude = new Set([...ratedIds, ...S.hidden]);
    const weight = new Map();
    const bump = (id, w) => { if (!exclude.has(id)) weight.set(id, (weight.get(id) || 0) + w); };
    liked.forEach(m => allRecs(m).forEach((id, i) => bump(id, 1 / (1 + i / 10))));
    (await discoverIds(rated)).forEach((id, i) => bump(id, 0.5 / (1 + i / 40)));
    const g = S.genre;
    if (g) (await genreIds(g, liked)).forEach((id, i) => bump(id, 0.9 / (1 + i / 60)));
    S.watchlist.forEach(id => weight.set(id, 99));
    const ids = [...weight.entries()].sort((a, b) => b[1] - a[1]).slice(0, g ? 420 : 320).map(x => x[0]);
    await detailsMany(ids, (d, t) => { pool.done = d; pool.total = t; tick(); });
    S.lastBuilt = Date.now();
    if (g) S.genreBuilt = { ...(S.genreBuilt || {}), [g]: Date.now() };
    persist();
  } catch (e) {
    pool.error = e;
  }
  pool.building = false;
  recompute();
  render();
}

let recsAll = [];
function recompute() {
  recsAll = recommend({
    movies: cache,
    ratings: S.ratings,
    hidden: new Set([...S.hidden, ...S.watchlist]),
    myBrands: myBrands(),
    mode: 'all',
    today: today(),
    soft: Object.fromEntries(S.watchlist.map(id => [id, 0.5])),
    focusGenre: S.genre || null,
  });
  recs = S.mode === 'mine' && S.services.length ? recsAll.filter(r => r.onMine) : recsAll;
}

async function expandFrom(id) {
  try {
    const m = await moreRecs(await details(id));
    const ids = allRecs(m).filter(x => !cache.has(x)).slice(0, 25);
    if (ids.length) { await detailsMany(ids); recompute(); }
  } catch { /* background only */ }
}

/* ---------- actions ---------- */
const snap = () => JSON.stringify({ r: S.ratings, a: S.ratedAt, w: S.watchlist, h: S.hidden });
const restore = s => { const o = JSON.parse(s); S.ratings = o.r; S.ratedAt = o.a; S.watchlist = o.w; S.hidden = o.h; };

function rememberTitle(id) {
  if (S.titles[id]) return;
  const m = cache.get(id) || liteMap.get(id);
  if (m) S.titles[id] = { id, title: m.title, year: m.year, poster: m.poster };
}

function act(id, kind) {
  const before = snap();
  const m = getMovie(id);
  const t = m?.title || 'that';
  const drop = arr => arr.filter(x => x !== id);
  if (kind === 'like' || kind === 'dislike') {
    S.ratings[id] = kind === 'like' ? 1 : -1;
    S.ratedAt[id] = Date.now();
    S.watchlist = drop(S.watchlist); S.hidden = drop(S.hidden);
    rememberTitle(id);
  } else if (kind === 'clear') {
    delete S.ratings[id]; delete S.ratedAt[id];
  } else if (kind === 'save') {
    if (!S.watchlist.includes(id)) S.watchlist.unshift(id);
    rememberTitle(id);
  } else if (kind === 'unsave') {
    S.watchlist = drop(S.watchlist);
  } else if (kind === 'hide') {
    if (!S.hidden.includes(id)) S.hidden.push(id);
  }
  persist(); recompute(); render();
  const msg = {
    like: `Got it. More like ${t}.`, dislike: `Got it. Less like ${t}.`, clear: 'Rating removed',
    save: 'Added to watchlist', unsave: 'Removed from watchlist', hide: `${t} hidden`,
  }[kind];
  toast(msg, () => { restore(before); persist(); recompute(); render(); if (typeof sheetId === 'number') refreshSheet(); });
  if (kind === 'like') expandFrom(id);
  else if (kind === 'dislike' && !cache.has(id)) details(id).then(() => { recompute(); if (!sheetId) render(); }).catch(() => {});
}

function leaveThen(id, fn) {
  const card = $(`[data-card="${id}"]`);
  if (card && !card.closest('.sheet')) { card.classList.add('leaving'); setTimeout(fn, 170); } else fn();
}

function toast(msg, undo) {
  const t = $('#toast');
  undoFn = undo || null;
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button data-act="undo">Undo</button>' : ''}`;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.classList.remove('show'); undoFn = null; }, 4500);
}

/* ---------- shared bits ---------- */
const posterImg = (m, size = 'w342') => m.poster
  ? `<img src="${esc(IMG(m.poster, size))}" alt="" loading="lazy" decoding="async">`
  : `<span class="noimg">${esc(m.title)}</span>`;
const runtime = r => (r ? `${Math.floor(r / 60)}h ${r % 60}m` : '');
function metaLine(m, withGenres = true) {
  const parts = [m.year, runtime(m.runtime), withGenres ? (m.genres || []).slice(0, 2).map(g => g.name).join(', ') : ''].filter(Boolean);
  if (m.rating && m.votes) parts.push(`<span class="star">★</span> ${m.rating.toFixed(1)}`);
  return parts.map(p => (String(p).startsWith('<span') ? p : esc(p))).join('<span class="sep">·</span>');
}
function whyHTML(w, short = false) {
  if (!w) return '';
  const b = (short ? w.because.slice(0, 1) : w.because).map(x => `<b>${esc(x.title)}</b>`);
  let s = b.length ? `Because you liked ${b.join(' and ')}` : '';
  if (w.trait && (!short || !s)) s += (s ? '<span class="sep">·</span>' : '') + esc(w.trait);
  return s || 'Highly rated pick';
}
function wherePill(r) {
  const a = r.avail, m = r.movie;
  const link = esc(a.link || `https://www.themoviedb.org/movie/${m.id}/watch?locale=${S.region}`);
  const logo = p => `<img src="${esc(IMG(p.logo, 'w92'))}" alt="">`;
  if (a.mine.length) return `<a class="where" href="${link}" target="_blank" rel="noopener">${logo(a.mine[0])}<span>Watch on ${esc(svcName(a.mine[0]))}</span></a>`;
  if (a.stream.length) return `<a class="where alt" href="${link}" target="_blank" rel="noopener">${logo(a.stream[0])}<span>On ${esc(a.stream[0].name)}</span></a>`;
  if (a.rent.length || a.buy.length) return `<a class="where alt" href="${link}" target="_blank" rel="noopener"><span class="pad">Rent or buy</span></a>`;
  return `<span class="where none">Not streaming in ${esc(S.region)}</span>`;
}
function actsHTML(id) {
  const saved = S.watchlist.includes(id);
  return `<div class="acts">
    <button class="act up" data-act="like" data-id="${id}" aria-label="Seen it, liked it" title="Seen it, liked it">${ic('up')}</button>
    <button class="act down" data-act="dislike" data-id="${id}" aria-label="Not for me" title="Not for me">${ic('down')}</button>
    <button class="act save ${saved ? 'on' : ''}" data-act="save" data-id="${id}" aria-pressed="${saved}" aria-label="Watchlist" title="Save to watchlist">${ic('bookmark')}</button>
  </div>`;
}

/* ---------- views ---------- */
const route = () => ({ '#watchlist': 'watch', '#you': 'you', '#services': 'services', '#add': 'add' }[location.hash] || 'home');
const TABS = [['home', '#', 'For you', 'film'], ['watch', '#watchlist', 'Watchlist', 'bookmark'], ['you', '#you', 'You', 'user']];

function shell(tab, body) {
  const nav = cls => `<nav class="${cls}" aria-label="Main">${TABS.map(([k, h, l, i]) =>
    `<a href="${h}" ${k === tab ? 'aria-current="page"' : ''}>${cls === 'tabbar' ? ic(i) : ''}<span>${l}</span></a>`).join('')}</nav>`;
  const refresh = tab === 'home' ? `<button class="icon-btn ${pool.building ? 'spin' : ''}" data-act="refresh" aria-label="Refresh picks" title="Refresh picks">${ic('refresh')}</button>` : '';
  return `<header class="top"><div class="top-in"><a class="brand" href="#">${LOGO}<span>Movie Picks</span></a>${nav('tabs-top')}${refresh}</div></header>
  <main class="wrap">${body}</main>${nav('tabbar')}`;
}

function progressHTML() {
  const pct = pool.total ? Math.round((pool.done / pool.total) * 100) : 4;
  const txt = pool.total ? `Finding movies for you… ${pool.done} of ${pool.total}` : 'Reading your taste…';
  return `<div class="loading"><div class="progress"><i style="width:${pct}%"></i></div><p id="progTxt">${txt}</p></div>`;
}
function tick() {
  const bar = $('.progress i'), txt = $('#progTxt');
  if (bar) bar.style.width = `${pool.total ? Math.round((pool.done / pool.total) * 100) : 4}%`;
  if (txt) txt.textContent = `Finding movies for you… ${pool.done} of ${pool.total}`;
}

function renderHome() {
  const hasSvc = S.services.length > 0;
  const gname = S.genre ? genreName(S.genre) : '';
  const cta = `<button class="finder-cta" data-act="finder"><span class="fc-ic">${ic('search')}</span><span class="fc-t"><b>Looking for a movie to watch?</b><span>Answer a few quick questions</span></span>${ic('next', 'fc-go')}</button>`;
  const seg = cta + `<div class="filters">${hasSvc ? `<div class="seg" role="group" aria-label="Show picks">${[['mine', 'On my services'], ['all', 'Everywhere']].map(([k, l]) =>
    `<button data-act="mode" data-v="${k}" aria-pressed="${S.mode === k}">${l}</button>`).join('')}</div>` : ''}
    <div class="genre-pick"><button class="genre-btn ${S.genre ? 'on' : ''}" data-act="genres" aria-haspopup="dialog">${ic('grid')}<span>${S.genre ? esc(gname) : 'Genre'}</span>${ic('chev', 'chev')}</button>${S.genre ? `<button class="genre-x" data-act="genre" data-g="0" aria-label="Show all genres">${ic('x')}</button>` : ''}</div></div>`;
  const loved = Object.values(S.ratings).filter(v => v > 0).length;
  if (!loved) return `${empty('heart', 'Love a few movies first', 'Your picks are built from movies you love.', '<a class="btn primary" href="#add">Add favorites</a>')}`;
  if (pool.error && !recs.length) return seg + errorHTML(pool.error);
  if (!recs.length) {
    if (pool.building) return seg + progressHTML() + skeleton(9);
    if (S.genre) return seg + empty('film', `No ${gname} picks${S.mode === 'mine' && hasSvc ? ' on your services' : ''} yet`, 'Try Everywhere, refresh, or love a few movies in this genre.', `<div class="empty-acts">${S.mode === 'mine' && hasSvc ? '<button class="btn ghost" data-act="mode" data-v="all">Show everywhere</button>' : '<button class="btn ghost" data-act="refresh">Refresh</button>'}<button class="btn ghost" data-act="genre" data-g="0">All genres</button></div>`);
    if (S.mode === 'mine' && hasSvc) return seg + empty('film', 'Nothing on your services yet', 'Try Everywhere, add more services, or love a few more movies.', '<button class="btn ghost" data-act="mode" data-v="all">Show everywhere</button>');
    return seg + empty('film', 'No picks yet', 'Tap refresh to look again.', '<button class="btn ghost" data-act="refresh">Refresh</button>');
  }
  const [h, ...more] = recs;
  const quick = quickPicks(h.movie.id);
  const qIds = new Set(quick.map(m => m.id));
  const rest = more.filter(r => !qIds.has(r.movie.id));
  return `${seg}${pool.building ? progressHTML() : ''}${pool.error ? `<p class="note">${esc(pool.error.message)} <button class="link-btn" data-act="refresh">Try again</button></p>` : ''}
  ${heroHTML(h)}
  ${quick.length >= 3 ? quickHTML(quick) : ''}
  <h2 class="sec-title">More ${S.genre ? esc(gname) + ' ' : ''}picks</h2>
  <div class="grid">${rest.slice(0, shown).map(cardHTML).join('')}</div>
  ${rest.length > shown ? '<div class="more"><button class="btn ghost" data-act="more">Show more</button></div>' : ''}
  <p class="attrib">Data from TMDB · Streaming info from JustWatch</p>`;
}

function heroHTML(r) {
  const m = r.movie;
  return `<section class="hero" data-card="${m.id}">
    <button class="hero-media" data-act="open" data-id="${m.id}" aria-label="${esc(m.title)} details">${m.backdrop ? `<img src="${esc(IMG(m.backdrop, 'w1280'))}" alt="">` : posterImg(m, 'w780')}</button>
    <div class="hero-body">
      <p class="eyebrow">Top ${S.genre ? esc(genreName(S.genre)) + ' ' : ''}pick for you</p>
      <h1><button data-act="open" data-id="${m.id}">${esc(m.title)}</button></h1>
      <p class="meta">${metaLine(m)}</p>
      <p class="why">${whyHTML(r.why)}</p>
      <div class="hero-actions">${wherePill(r)}${actsHTML(m.id)}</div>
    </div>
  </section>`;
}

// "Seen any of these?": the best-known movies near your taste. Half come from your picks,
// half from a feed of the most-watched movies in your era and genres that keeps paging as you rate.
const quickFeed = {};
const quickKey = () => (S.genre ? 'g' + S.genre : 'all');
const rateable = (m, skip) => !skip.has(m.id) && S.ratings[m.id] == null;
const quickSkip = extra => new Set([...(S.unseen || []), ...S.watchlist, ...S.hidden, ...extra]);

async function loadQuick() {
  const key = quickKey();
  const f = quickFeed[key] || (quickFeed[key] = { items: [], page: 0, loading: false, done: false });
  if (f.loading || f.done || !api) return;
  f.loading = true;
  try {
    const rated = Object.keys(S.ratings).map(id => cache.get(+id)).filter(Boolean);
    const era = eraProfile(rated.filter(m => S.ratings[m.id] > 0));
    const t = tasteSummary(rated, S.ratings);
    const skip = quickSkip([]);
    for (let tries = 0; tries < 3 && !f.done; tries++) {
      f.page++;
      const q = { sort_by: 'vote_count.desc', include_adult: false, language: 'en-US', page: f.page };
      if (era) q['primary_release_date.gte'] = `${Math.max(1940, Math.round(era.center - era.spread * 1.5))}-01-01`;
      if (S.genre) q.with_genres = S.genre;
      else if (t.genreIds.length) q.with_genres = t.genreIds.slice(0, 4).join('|');
      const d = await api.get('/discover/movie', q);
      for (const r of d.results || []) {
        if (r.adult) continue;
        const m = { ...fromResult(r), votes: r.vote_count };
        if (!liteMap.has(m.id)) liteMap.set(m.id, m);
        f.items.push(m);
      }
      if (f.page >= Math.min(d.total_pages || 1, 60)) f.done = true;
      if (f.items.filter(m => rateable(m, skip)).length >= 12) break;
    }
  } catch { f.done = true; }
  f.loading = false;
  if (S.setup >= 3 && route() === 'home' && !sheetId && quickKey() === key) render();
}

function quickPicks(heroId) {
  const skip = quickSkip([heroId]);
  const out = [], seen = new Set();
  const push = m => { if (out.length < 8 && rateable(m, skip) && !seen.has(m.id)) { seen.add(m.id); out.push(m); } };
  recsAll.slice(0, 150)
    .filter(r => (r.movie.votes || 0) >= 2500)
    .sort((a, b) => (b.score + 0.6 * b.fam) - (a.score + 0.6 * a.fam))
    .slice(0, 4).forEach(r => push(r.movie));
  const f = quickFeed[quickKey()];
  (f ? f.items : []).forEach(push);
  if (!f || (!f.done && f.items.filter(m => rateable(m, skip)).length < 12)) setTimeout(loadQuick, 0);
  return out;
}

function quickHTML(list) {
  return `<section class="quick" aria-labelledby="quickTitle">
    <div class="quick-head"><h2 class="sec-title" id="quickTitle">Seen any of these?</h2>
    <p class="muted small">Rating movies you’ve already watched is the fastest way to sharpen your picks.</p></div>
    <div class="quick-row">${list.map(m => `<article class="qr" data-card="${m.id}">
      <button class="qr-poster" data-act="open" data-id="${m.id}" aria-label="${esc(m.title)} details">${posterImg(m, 'w185')}</button>
      <p class="qr-t">${esc(m.title)}</p><p class="qr-y">${m.year || ''}</p>
      <div class="qr-acts">
        <button class="act up" data-act="like" data-id="${m.id}" aria-label="Liked ${esc(m.title)}" title="Liked it">${ic('up')}</button>
        <button class="act down" data-act="dislike" data-id="${m.id}" aria-label="Didn't like ${esc(m.title)}" title="Didn't like it">${ic('down')}</button>
      </div>
      <button class="qr-skip" data-act="unseen" data-id="${m.id}">Haven’t seen</button>
    </article>`).join('')}</div>
  </section>`;
}

function cardHTML(r) {
  const m = r.movie, mine = r.avail.mine[0];
  const badge = mine ? `<span class="badge" title="${esc(svcName(mine))}"><img src="${esc(IMG(mine.logo, 'w92'))}" alt="${esc(svcName(mine))}"></span>` : '';
  return `<article class="card" data-card="${m.id}">
    <button class="poster" data-act="open" data-id="${m.id}" aria-label="${esc(m.title)} details">${posterImg(m)}${badge}</button>
    <h3><button data-act="open" data-id="${m.id}">${esc(m.title)}</button></h3>
    <p class="meta">${metaLine(m, false)}</p>
    <p class="why">${whyHTML(r.why, true)}</p>
    ${actsHTML(m.id)}
  </article>`;
}

const skeleton = n => `<div class="sk-hero"></div><div class="grid">${Array.from({ length: n }, () => '<div class="card sk"><div class="poster"></div><i></i><i class="short"></i></div>').join('')}</div>`;
const empty = (icon, title, text, cta = '') => `<div class="empty">${ic(icon)}<h2>${esc(title)}</h2><p>${esc(text)}</p>${cta}</div>`;
function errorHTML(e) {
  if (e.code === 'bad-key') return empty('x', 'Your TMDB key stopped working', e.message, '<a class="btn primary" href="#you">Update key</a>');
  return empty('x', 'Couldn’t load picks', e.message || 'Something went wrong.', '<button class="btn primary" data-act="refresh">Try again</button>');
}

function renderWatch() {
  const items = S.watchlist.map(getMovie).filter(Boolean);
  if (!items.length) return `<h1 class="page-title">Watchlist</h1>${empty('bookmark', 'Nothing saved yet', 'Tap the bookmark on any pick to save it for later.', '<a class="btn ghost" href="#">Browse picks</a>')}`;
  const my = myBrands();
  const rows = items.map(m => ({ m, a: availability(m, my) })).sort((x, y) => (y.a.mine.length > 0) - (x.a.mine.length > 0));
  return `<h1 class="page-title">Watchlist <span class="count">${items.length}</span></h1>
  <div class="wl">${rows.map(({ m, a }) => `<article class="wl-row" data-card="${m.id}">
    <button class="wl-poster" data-act="open" data-id="${m.id}" aria-label="${esc(m.title)} details">${posterImg(m, 'w185')}</button>
    <div class="wl-main">
      <h3><button data-act="open" data-id="${m.id}">${esc(m.title)}</button></h3>
      <p class="meta">${metaLine(m)}</p>
      ${whereSmall(a)}
      <div class="wl-acts"><span class="small muted">Watched it?</span>
        <button class="act up" data-act="like" data-id="${m.id}" aria-label="Watched it, liked it" title="Liked it">${ic('up')}</button>
        <button class="act down" data-act="dislike" data-id="${m.id}" aria-label="Watched it, didn't like it" title="Didn't like it">${ic('down')}</button>
        <button class="act" data-act="unsave" data-id="${m.id}" aria-label="Remove from watchlist" title="Remove">${ic('x')}</button>
      </div>
    </div>
  </article>`).join('')}</div>`;
}
function whereSmall(a) {
  if (a.mine.length) return `<p class="where-sm mine">${a.mine.slice(0, 3).map(p => `<img src="${esc(IMG(p.logo, 'w92'))}" alt="">`).join('')}<span>On ${esc(a.mine.map(svcName).slice(0, 2).join(', '))}</span></p>`;
  if (a.stream.length) return `<p class="where-sm"><span>Streaming on ${esc(a.stream.slice(0, 2).map(p => p.name).join(', '))}</span></p>`;
  if (a.rent.length || a.buy.length) return '<p class="where-sm"><span>Rent or buy</span></p>';
  return '<p class="where-sm"><span>Not streaming right now</span></p>';
}

function renderYou() {
  const ids = Object.keys(S.ratings).map(Number).sort((a, b) => (S.ratedAt[b] || 0) - (S.ratedAt[a] || 0));
  const t = tasteSummary(ids.map(id => cache.get(id)).filter(Boolean), S.ratings);
  const loved = ids.filter(id => S.ratings[id] > 0), nah = ids.filter(id => S.ratings[id] < 0);
  const chips = (label, arr) => (arr.length ? `<div class="taste-row"><span class="taste-l">${label}</span><div class="chips">${arr.map(x => `<span class="chip">${esc(x)}</span>`).join('')}</div></div>` : '');
  const strip = list => (list.length
    ? `<div class="strip">${list.map(id => { const m = getMovie(id) || { id, title: 'Movie' };
      return `<button class="strip-item" data-act="open" data-id="${id}"><span class="strip-poster">${posterImg(m, 'w185')}</span><span class="strip-t">${esc(m.title)}</span></button>`; }).join('')}</div>`
    : '<p class="muted">Nothing yet.</p>');
  const tasteRows = chips('Genres', t.genres) + chips('Themes', t.themes) + chips('Directors', t.directors);
  return `<h1 class="page-title">Your taste</h1>
  ${tasteRows ? `<div class="taste">${tasteRows}</div>` : '<p class="muted">Rate a few more movies and this fills in.</p>'}
  <div class="sec-head"><h2 class="sec-title">Loved <span class="count">${loved.length}</span></h2><a class="btn ghost sm" href="#add">Add more</a></div>
  ${strip(loved)}
  <h2 class="sec-title">Not for me <span class="count">${nah.length}</span></h2>
  ${strip(nah)}
  <h2 class="sec-title">Settings</h2>
  <div class="settings">
    <div class="set-row"><div><p class="set-l">Streaming services</p><p class="set-v">${esc(S.services.map(s => s.name).join(', ') || 'None picked')}</p></div><a class="btn ghost sm" href="#services">Edit</a></div>
    <div class="set-row"><div><p class="set-l">Country</p><p class="set-v">Where-to-watch info is for this country.</p></div>
      <label class="sel sm"><span class="sr">Country</span><select id="region2">${REGIONS.map(([c, n]) => `<option value="${c}" ${c === S.region ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
    <div class="set-row ${keyEdit ? 'col' : ''}"><div><p class="set-l">TMDB key</p><p class="set-v">${keyEdit ? 'Paste a new key below.' : `Ends in ${esc(S.key.slice(-4))}`}</p></div>
      ${keyEdit ? keyForm('keyForm2', 'Save key') : '<button class="btn ghost sm" data-act="key-edit">Change</button>'}</div>
    <div class="set-row"><div><p class="set-l">${isInstalled() ? 'Back up' : 'Add to home screen'}</p><p class="set-v">${isInstalled() ? 'Save a code with your ratings, watchlist and settings.' : 'Keep all your ratings when you move the app to your home screen.'}</p></div>
      <button class="btn ghost sm" data-act="backup">${isInstalled() ? 'Back up' : 'Move it'}</button></div>
    <div class="set-row"><div><p class="set-l">Restore</p><p class="set-v">Bring in ratings from a backup code or file.</p></div>
      <button class="btn ghost sm" data-act="restore">Restore</button></div>
    <div class="set-row"><div><p class="set-l">Start over</p><p class="set-v">Erase your ratings, watchlist and key from this device.</p></div>
      <button class="btn ${confirmReset ? 'danger' : 'ghost'} sm" data-act="reset">${confirmReset ? 'Tap again to erase' : 'Start over'}</button></div>
  </div>
  <p class="attrib">Movie data from <a href="https://www.themoviedb.org" target="_blank" rel="noopener">TMDB</a>. Streaming availability from JustWatch. This app uses the TMDB API but is not endorsed or certified by TMDB.</p>`;
}

/* ---------- backup & restore ---------- */
// iPhone gives a home-screen app its own storage, separate from Safari, so data moves over with a code.
const BACKUP_KEYS = ['key', 'region', 'services', 'ratings', 'ratedAt', 'hidden', 'watchlist', 'unseen', 'titles', 'mode', 'kw'];
const isInstalled = () => window.navigator.standalone === true || !!window.matchMedia?.('(display-mode: standalone)').matches;

function backupJSON() {
  return JSON.stringify({ app: 'movie-picks', v: 1, at: new Date().toISOString(), state: Object.fromEntries(BACKUP_KEYS.map(k => [k, S[k]])) });
}
function backupCode() {
  let bin = '';
  new TextEncoder().encode(backupJSON()).forEach(b => { bin += String.fromCharCode(b); });
  return 'MOVIEPICKS1:' + btoa(bin);
}
function parseBackup(text) {
  const t = String(text || '').trim();
  if (!t) throw new Error('Paste your backup code first.');
  try {
    const m = t.match(/MOVIEPICKS1:([A-Za-z0-9+/=\s]+)/);
    const json = m ? new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/\s+/g, '')), c => c.charCodeAt(0))) : t;
    const d = JSON.parse(json);
    if (d.app !== 'movie-picks' || !d.state || typeof d.state.ratings !== 'object') throw new Error();
    return d;
  } catch {
    throw new Error('That doesn’t look like a Movie Picks backup. Make sure you copied the whole code.');
  }
}
function applyBackup(d) {
  const b = { ...DEFAULTS, ...d.state };
  const ratings = { ...S.ratings, ...b.ratings };
  S = {
    ...S,
    key: b.key || S.key,
    region: b.region || S.region,
    services: b.services && b.services.length ? b.services : S.services,
    ratings,
    ratedAt: { ...S.ratedAt, ...b.ratedAt },
    hidden: [...new Set([...S.hidden, ...(b.hidden || [])])],
    watchlist: [...new Set([...(b.watchlist || []), ...S.watchlist])].filter(id => !(id in ratings)),
    unseen: [...new Set([...(S.unseen || []), ...(b.unseen || [])])].slice(-500),
    titles: { ...S.titles, ...b.titles },
    kw: { ...(S.kw || {}), ...(b.kw || {}) },
    mode: b.mode || S.mode,
    genre: null,
    lastBuilt: 0,
  };
  const loved = Object.values(S.ratings).filter(v => v > 0).length;
  S.setup = !S.key ? 0 : loved ? 3 : Math.max(S.setup, 1);
  S.lastRegion = S.region;
  api = S.key ? new Tmdb(S.key) : null;
  persist();
  return { rated: Object.keys(b.ratings || {}).length, saved: (b.watchlist || []).length };
}

function openPanel(id, inner) {
  sheetId = id;
  const el = $('#sheet');
  el.innerHTML = `<div class="sheet-bg" data-act="close"></div>
  <div class="sheet-panel small-panel" role="dialog" aria-modal="true" aria-labelledby="pTitle">
    <button class="icon-btn sheet-x" data-act="close" aria-label="Close">${ic('x')}</button>
    <div class="panel-body">${inner}</div></div>`;
  el.classList.add('open');
  document.body.classList.add('lock');
}

function openBackup() {
  const n = Object.keys(S.ratings).length;
  openPanel('backup', `<h2 id="pTitle">${isInstalled() ? 'Back up your data' : 'Move to your home screen'}</h2>
    <p class="muted small">This code holds your ${n} ratings, your watchlist, your services and your TMDB key. Keep it to yourself, since it includes your key.</p>
    <textarea id="bkCode" class="field code" readonly rows="4" aria-label="Backup code">${esc(backupCode())}</textarea>
    <div class="btn-row"><button class="btn primary" data-act="bk-copy">Copy code</button><button class="btn ghost" data-act="bk-file">Save as file</button></div>
    ${isInstalled() ? '' : `<div class="howto"><h3>How to move it</h3><ol>
      <li>Tap <b>Copy code</b> above.</li>
      <li>In Safari, tap the Share button, then <b>Add to Home Screen</b>.</li>
      <li>Open Movie Picks from your home screen and tap <b>Restore from backup</b>.</li>
      <li>Paste the code and tap <b>Restore</b>. Everything’s back.</li></ol>
      <p class="muted small">After that, use the home-screen app. Safari and the home-screen app don’t share ratings.</p></div>`}`);
}

function openRestore() {
  openPanel('restore', `<h2 id="pTitle">Restore from backup</h2>
    <p class="muted small">Paste the code you copied, or choose a backup file. Anything already here is kept and your backup is added on top.</p>
    <textarea id="rsCode" class="field code" rows="4" placeholder="MOVIEPICKS1:…" aria-label="Backup code" autocapitalize="off" autocomplete="off" spellcheck="false"></textarea>
    <p class="err" id="rsErr" role="alert"></p>
    <div class="btn-row"><button class="btn primary" data-act="rs-go">Restore</button><button class="btn ghost" data-act="rs-paste">Paste</button>
      <label class="btn ghost file-btn">Choose file<input type="file" id="rsFile" accept=".json,application/json,text/plain"></label></div>`);
}

function doRestore(text) {
  const err = $('#rsErr');
  try {
    const d = parseBackup(text);
    const r = applyBackup(d);
    closeSheet();
    keyEdit = false;
    if (S.setup >= 3) { history.replaceState(null, '', location.pathname); recompute(); }
    render(); window.scrollTo(0, 0);
    toast(`Restored ${r.rated} ratings${r.saved ? ` and ${r.saved} saved movies` : ''}`);
    if (S.setup >= 3) buildPool();
  } catch (e) {
    if (err) err.textContent = e.message;
  }
}

/* ---------- setup ---------- */
function setupHead(step) {
  return `<div class="setup-top"><span class="brand">${LOGO}<span>Movie Picks</span></span><span class="steps" aria-label="Step ${step + 1} of 3">${[0, 1, 2].map(i => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</span></div>`;
}
const editHead = title => `<div class="setup-top"><a class="back-link" href="#you">${ic('back')}<span>${esc(title)}</span></a></div>`;
const keyForm = (id, label) => `<form id="${id}" class="keyform" novalidate>
  <label for="${id}-in" class="lbl">TMDB API key</label>
  <input id="${id}-in" class="field" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Paste your key">
  <p class="hint">On themoviedb.org, open Settings, then API. The "API Key" or the "API Read Access Token" both work.</p>
  <p class="err" role="alert"></p>
  <button class="btn primary" type="submit">${label}</button></form>`;

function renderSetup() {
  if (S.setup === 0) return `<div class="setup">${setupHead(0)}<h1>Connect to TMDB</h1>
    <p class="lead">This is where posters, movie info and streaming availability come from. Your key is only saved on this device.</p>${keyForm('keyForm', 'Continue')}
    <div class="restore-hint"><p><b>Already set it up somewhere else?</b><span>Bring your ratings, watchlist and key over with a backup code.</span></p><button class="btn ghost" data-act="restore">Restore from backup</button></div></div>`;
  if (S.setup === 1) return renderServicesPage(false);
  return renderTastePage(false);
}

function renderServicesPage(edit) {
  if (!svcSel) svcSel = new Set(S.services.map(s => s.key));
  return `<div class="setup">${edit ? editHead('Streaming services') : setupHead(1)}
  <h1>What do you subscribe to?</h1>
  <p class="lead">Picks on these show up first. You can change this any time.</p>
  <div class="svc-tools">
    <label class="sel"><span class="sr">Country</span><select id="region">${REGIONS.map(([c, n]) => `<option value="${c}" ${c === S.region ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
    <label class="search sm">${ic('search')}<span class="sr">Find a service</span><input id="svcFilter" type="search" placeholder="Find a service" autocomplete="off"></label>
  </div>
  <div id="svcGrid" class="svc-grid"><p class="muted">Loading services…</p></div>
  </div>
  <div class="setup-foot"><div class="foot-in">${edit ? '' : `<button class="btn ghost" data-act="back">${ic('back')}<span class="sr">Back</span></button>`}
    <span id="svcCount" class="count-l"></span>
    <button class="btn primary" data-act="${edit ? 'svc-done' : 'svc-next'}">${edit ? 'Save' : 'Continue'}</button></div></div>`;
}

async function loadProviders() {
  const region = S.region, grid = $('#svcGrid');
  if (!grid) return;
  if (!providers[region]) {
    try {
      const d = await api.get('/watch/providers/movie', { watch_region: region, language: 'en-US' });
      const list = (d.results || []).map(p => ({ id: p.provider_id, name: p.provider_name, logo: p.logo_path, pri: (p.display_priorities || {})[region] ?? p.display_priority ?? 999 }))
        .sort((a, b) => a.pri - b.pri);
      const groups = new Map();
      for (const p of list) {
        const k = brandKey(p.name);
        if (!groups.has(k)) groups.set(k, { key: k, name: p.name, logo: p.logo, ids: [] });
        groups.get(k).ids.push(p.id);
      }
      providers[region] = [...groups.values()];
    } catch (e) {
      if ($('#svcGrid')) $('#svcGrid').innerHTML = `<p class="err">${esc(e.message)}</p>`;
      return;
    }
  }
  if (S.region === region) renderSvcGrid();
}

function renderSvcGrid() {
  const grid = $('#svcGrid'), list = providers[S.region];
  if (!grid || !list) return;
  const f = ($('#svcFilter')?.value || '').trim().toLowerCase();
  let show = f ? list.filter(g => g.name.toLowerCase().includes(f)) : list;
  const cut = !f && !svcAll ? 30 : Infinity;
  const extra = !f && !svcAll ? show.slice(cut).filter(g => svcSel.has(g.key)) : [];
  const more = !f && !svcAll && show.length > cut;
  show = show.slice(0, cut).concat(extra);
  grid.innerHTML = show.map(g => { const on = svcSel.has(g.key);
    return `<button class="svc ${on ? 'on' : ''}" data-act="svc" data-key="${esc(g.key)}" aria-pressed="${on}">
      <span class="svc-logo"><img src="${esc(IMG(g.logo, 'w92'))}" alt=""><span class="check">${ic('check')}</span></span>
      <span class="svc-name">${esc(g.name)}</span></button>`; }).join('')
    + (show.length ? '' : '<p class="muted">No services match that.</p>')
    + (more ? `<button class="btn ghost show-all" data-act="svc-all">Show all ${list.length}</button>` : '');
  const c = $('#svcCount');
  if (c) c.textContent = svcSel.size ? `${svcSel.size} selected` : 'Pick at least one';
}

function commitServices() {
  const list = providers[S.region];
  if (list) S.services = list.filter(g => svcSel.has(g.key)).map(({ key, name, logo, ids }) => ({ key, name, logo, ids }));
  svcSel = null; svcAll = false;
  persist();
}

function renderTastePage(edit) {
  return `<div class="setup">${edit ? editHead('Add favorites') : setupHead(2)}
  <h1>${edit ? 'Add more movies' : 'Movies you love'}</h1>
  <p class="lead">Love at least 3. Marking a few you didn’t like helps a lot too.</p>
  <div id="chosen" class="chosen"></div>
  <label class="search">${ic('search')}<span class="sr">Search movies</span><input id="q" type="search" placeholder="Search for a movie" autocomplete="off" enterkeyhint="search"></label>
  <h2 class="sub" id="resTitle">Popular to get you started</h2>
  <div id="results" class="tile-grid">${Array.from({ length: 12 }, () => '<div class="tile sk"><div class="tile-poster"></div></div>').join('')}</div>
  </div>
  <div class="setup-foot"><div class="foot-in">${edit ? '' : `<button class="btn ghost" data-act="back">${ic('back')}<span class="sr">Back</span></button>`}
    <span id="count" class="count-l"></span>
    <button class="btn primary" id="finish" data-act="${edit ? 'add-done' : 'finish'}">${edit ? 'Done' : 'See my picks'}</button></div></div>`;
}

const fromResult = r => ({ id: r.id, title: r.title, year: r.release_date ? +r.release_date.slice(0, 4) : null, poster: r.poster_path || '' });

function tileHTML(m) {
  const r = S.ratings[m.id];
  const st = r > 0 ? 'love' : r < 0 ? 'nah' : '';
  return `<div class="tile ${st}" data-tile="${m.id}" data-title="${esc(m.title)}" data-year="${m.year || ''}" data-poster="${esc(m.poster || '')}">
    <button class="tile-poster" data-act="love" data-id="${m.id}" aria-label="Love ${esc(m.title)}">${posterImg(m, 'w185')}<span class="tile-mark">${ic('heart')}</span></button>
    <p class="tile-cap"><span class="t">${esc(m.title)}</span>${m.year ? `<span class="y">${m.year}</span>` : ''}</p>
    <div class="tile-acts">
      <button class="act love ${r > 0 ? 'on' : ''}" data-act="love" data-id="${m.id}" aria-pressed="${r > 0}" aria-label="Love it" title="Love it">${ic('heart')}</button>
      <button class="act nah ${r < 0 ? 'on' : ''}" data-act="nah" data-id="${m.id}" aria-pressed="${r < 0}" aria-label="Didn't like it" title="Didn't like it">${ic('down')}</button>
    </div></div>`;
}

async function loadPopular() {
  const box = $('#results');
  if (!box) return;
  if (!popular) {
    try {
      const [tr, t1, t2] = await Promise.all([
        api.get('/trending/movie/week', { language: 'en-US' }),
        api.get('/movie/top_rated', { language: 'en-US', page: 1 }),
        api.get('/movie/top_rated', { language: 'en-US', page: 2 }),
      ]);
      const seen = new Set();
      popular = [...(tr.results || []), ...(t1.results || []), ...(t2.results || [])]
        .filter(r => !r.adult && !seen.has(r.id) && seen.add(r.id)).slice(0, 48).map(fromResult);
    } catch (e) {
      box.innerHTML = `<p class="err">${esc(e.message)}</p>`;
      return;
    }
  }
  if ($('#q')?.value.trim()) return;
  $('#resTitle').textContent = 'Popular to get you started';
  box.innerHTML = popular.map(tileHTML).join('');
}

function doSearch(q) {
  clearTimeout(searchTimer);
  const seq = ++searchSeq;
  if (!q.trim()) { loadPopular(); return; }
  searchTimer = setTimeout(async () => {
    try {
      const d = await api.get('/search/movie', { query: q.trim(), include_adult: false, language: 'en-US' });
      if (seq !== searchSeq) return;
      const list = (d.results || []).filter(r => !r.adult).map(fromResult);
      $('#resTitle').textContent = list.length ? `Results for “${q.trim()}”` : `Nothing found for “${q.trim()}”`;
      $('#results').innerHTML = list.map(tileHTML).join('');
    } catch (e) {
      if (seq === searchSeq) $('#results').innerHTML = `<p class="err">${esc(e.message)}</p>`;
    }
  }, 280);
}

function setupRate(id, v) {
  const tile = $(`[data-tile="${id}"]`);
  if (tile) S.titles[id] = { id, title: tile.dataset.title, year: +tile.dataset.year || null, poster: tile.dataset.poster };
  if (!v || S.ratings[id] === v) { delete S.ratings[id]; delete S.ratedAt[id]; }
  else { S.ratings[id] = v; S.ratedAt[id] = Date.now(); details(id).catch(() => {}); }
  persist();
  $$(`[data-tile="${id}"]`).forEach(el => {
    const d = el.dataset;
    el.outerHTML = tileHTML({ id, title: d.title, year: +d.year || null, poster: d.poster });
  });
  renderChosen();
}

function renderChosen() {
  const box = $('#chosen');
  if (!box) return;
  const ids = Object.keys(S.ratings).map(Number).sort((a, b) => (S.ratedAt[a] || 0) - (S.ratedAt[b] || 0));
  box.innerHTML = ids.length ? `<div class="chips">${ids.map(id => { const m = getMovie(id) || { title: 'Movie' }; const nah = S.ratings[id] < 0;
    return `<span class="chip ${nah ? 'nah' : 'love'}">${ic(nah ? 'down' : 'heart')}<span>${esc(m.title)}</span><button data-act="unchoose" data-id="${id}" aria-label="Remove ${esc(m.title)}">${ic('x')}</button></span>`; }).join('')}</div>` : '';
  const loved = ids.filter(id => S.ratings[id] > 0).length, nah = ids.length - loved;
  const c = $('#count');
  if (c) c.textContent = loved < 3 ? `Love ${3 - loved} more` : `${loved} loved${nah ? ` · ${nah} not for me` : ''}`;
  const f = $('#finish');
  if (f) f.disabled = loved < 3;
}

/* ---------- sheet ---------- */
async function openSheet(id) {
  finder.returnTo = sheetId === 'finder';
  sheetId = id;
  const el = $('#sheet');
  const m = getMovie(id) || { id, title: '' };
  el.innerHTML = sheetHTML(m, !fresh(cache.get(id)));
  el.classList.add('open');
  document.body.classList.add('lock');
  $('.sheet-x', el)?.focus({ preventScroll: true });
  try { await details(id); if (sheetId === id) refreshSheet(); }
  catch (e) { if (sheetId === id) { const p = $('.sheet-loading', el); if (p) p.textContent = e.message; } }
}
function refreshSheet() {
  if (sheetId === 'finder') { renderFinder(); return; }
  if (typeof sheetId !== 'number') return;
  const m = getMovie(sheetId);
  if (!m) return;
  const panel = $('.sheet-panel'), top = panel ? panel.scrollTop : 0;
  $('#sheet').innerHTML = sheetHTML(m, false, true);
  const p2 = $('.sheet-panel');
  if (p2) p2.scrollTop = top;
}
/* ---------- finder: "Looking for a movie to watch?" ---------- */
const finder = { step: 0, answers: {}, results: null, loading: false, done: 0, total: 0, shown: 6, error: null, returnTo: false, opened: false };

function finderQuestions() {
  const year = new Date().getFullYear();
  const A = finder.answers;
  const qs = [{ k: 't0', q: 'What kind of movie?', opts: TREE, tree: true }];
  const path = treePath(A);
  path.forEach((o, i) => { if (o.sub) qs.push({ k: 't' + (i + 1), q: o.sub.q, opts: o.sub.opts, tree: true }); });
  if (!treeConstraints(path).noTone) qs.push({ k: 'tone', q: 'What’s the vibe?', opts: [
    { v: 'fun', l: 'Fun & over-the-top', s: 'Popcorn movie, don’t take it seriously' },
    { v: 'serious', l: 'Serious & intense', s: 'Grounded, high stakes' },
    { v: 'dark', l: 'Dark & gritty', s: 'Brutal, bleak, no happy ending needed' },
    { v: 'any', l: 'Doesn’t matter' },
  ] });
  qs.push(
    { k: 'who', q: 'Who’s watching?', opts: [
      { v: 'solo', l: 'Just me' }, { v: 'date', l: 'Date night' }, { v: 'friends', l: 'Friends' },
      { v: 'family', l: 'Family with kids', s: 'Rated PG or lower' },
    ] },
    { k: 'len', q: 'How much time do you have?', opts: [
      { v: 'short', l: 'Under 1h 45m', max: 105 }, { v: 'mid', l: 'Up to about 2 hours', max: 130 }, { v: 'any', l: 'Length doesn’t matter' },
    ] },
    { k: 'era', q: 'New or old?', opts: [
      { v: 'new', l: 'Recent', s: 'Last 10 years', from: year - 10 }, { v: 'modern', l: '2000s or newer', from: 2000 }, { v: 'any', l: 'Anything, classics too' },
    ] },
    { k: 'vibe', q: 'Play it safe or try something different?', opts: [
      { v: 'safe', l: 'Like what I usually love' }, { v: 'new', l: 'Surprise me a little', s: 'Still your taste, just less obvious' },
    ] },
  );
  if (S.services.length) qs.push({ k: 'where', q: 'Where should it be?', opts: [
    { v: 'mine', l: 'On my services', s: S.services.map(x => x.name).join(', ') }, { v: 'any', l: 'Anywhere', s: 'I don’t mind renting' },
  ] });
  return qs;
}
const fAnswer = k => finderQuestions().find(q => q.k === k)?.opts.find(o => o.v === finder.answers[k]) || {};

// Turn keyword names ("time travel") into TMDB keyword ids, remembered on this device.
async function keywordIds(names) {
  S.kw = S.kw || {};
  let changed = false;
  const ids = await Promise.all(names.map(async n => {
    if (n in S.kw) return S.kw[n];
    try {
      const d = await api.get('/search/keyword', { query: n });
      const list = d.results || [], low = n.toLowerCase();
      const hit = list.find(k => k.name.toLowerCase() === low) || list.find(k => k.name.toLowerCase().includes(low));
      S.kw[n] = hit ? hit.id : null;
      changed = true;
      return S.kw[n];
    } catch (e) { if (e.code === 'bad-key') throw e; return null; }
  }));
  if (changed) persist();
  return [...new Set(ids.filter(Boolean))];
}

function openFinder(fresh) {
  if (fresh) Object.assign(finder, { step: 0, answers: {}, results: null, loading: false, error: null, shown: 6, opened: false });
  sheetId = 'finder';
  renderFinder();
  $('#sheet').classList.add('open');
  document.body.classList.add('lock');
}

function renderFinder() {
  const el = $('#sheet');
  const still = finder.opened ? 'still' : '';
  finder.opened = true;
  let body;
  if (finder.loading) {
    const pct = finder.total ? Math.round((finder.done / finder.total) * 100) : 6;
    body = `<div class="f-loading"><h2 id="fTitle">Finding your movie…</h2><div class="progress"><i style="width:${pct}%"></i></div><p class="muted small" id="fProg">Checking what fits your answers and your taste</p></div>`;
  } else if (finder.results || finder.error) {
    body = finderResultsHTML();
  } else {
    const qs = finderQuestions(), i = finder.step, q = qs[i];
    body = `<div class="f-top">${i > 0 ? `<button class="f-back" data-act="f-back">${ic('back')}<span>Back</span></button>` : '<span></span>'}<span class="f-step">${i + 1} of ${qs.length}</span></div>
      <div class="f-bar"><i style="width:${(i / qs.length) * 100}%"></i></div>
      <h2 id="fTitle">${esc(q.q)}</h2>
      <div class="f-opts">${q.opts.map(o => `<button class="f-opt ${finder.answers[q.k] === o.v ? 'on' : ''}" data-act="f-opt" data-v="${o.v}"><span class="f-l">${esc(o.l)}${o.sub ? `<span class="f-more">${ic('next')}</span>` : ''}</span>${o.s ? `<span class="f-s">${esc(o.s)}</span>` : ''}</button>`).join('')}</div>
      ${finder.answers.t0 && i >= 1 ? '<button class="link-btn f-now" data-act="f-run">Skip the rest and show me picks</button>' : ''}`;
  }
  el.innerHTML = `<div class="sheet-bg" data-act="close"></div>
  <div class="sheet-panel finder-panel ${still}" role="dialog" aria-modal="true" aria-labelledby="fTitle">
    <button class="icon-btn sheet-x" data-act="close" aria-label="Close">${ic('x')}</button>
    <div class="finder-body">${body}</div>
  </div>`;
}

function finderResultsHTML() {
  const head = `<div class="f-top"><button class="f-back" data-act="f-restart">${ic('back')}<span>Change answers</span></button><span></span></div>`;
  if (finder.error) return `${head}<h2 id="fTitle">Couldn’t load movies</h2><p class="muted">${esc(finder.error.message)}</p><button class="btn primary" data-act="f-run">Try again</button>`;
  const path = treePath(finder.answers).filter(o => o.v !== 'any' || !o.sub);
  const summary = [...path.map(o => o.l), ...['tone', 'who', 'len', 'era'].map(k => finder.answers[k] && finder.answers[k] !== 'any' ? fAnswer(k).l : '')].filter(Boolean).join(' · ');
  const vis = finder.results.filter(r => S.ratings[r.movie.id] == null && !S.hidden.includes(r.movie.id));
  if (!vis.length) {
    return `${head}<h2 id="fTitle">Nothing matched all of that</h2><p class="muted">${esc(summary)}</p>
      <div class="empty-acts left">${finder.answers.where === 'mine' ? '<button class="btn primary" data-act="f-anywhere">Look everywhere</button>' : ''}<button class="btn ghost" data-act="f-restart">Change answers</button></div>`;
  }
  const [top, ...rest] = vis, m = top.movie;
  const firstClose = rest.findIndex(r => r.close);
  const row = (r, i) => { const x = r.movie; return `${i === firstClose ? `<h3 class="sheet-h close-h">Close matches<span class="muted small"> Not exactly what you picked, but near it</span></h3>` : ''}<article class="wl-row" data-card="${x.id}">
    <button class="wl-poster" data-act="open" data-id="${x.id}" aria-label="${esc(x.title)} details">${posterImg(x, 'w185')}</button>
    <div class="wl-main"><h3><button data-act="open" data-id="${x.id}">${esc(x.title)}</button></h3>
      <p class="meta">${metaLine(x)}</p><p class="why small">${whyHTML(r.why, true)}</p>${whereSmall(r.avail)}${actsHTML(x.id)}</div></article>`; };
  return `${head}<h2 id="fTitle">${top.close ? 'Closest match we found' : 'Watch this tonight'}</h2><p class="muted small f-sum">${esc(summary)}</p>
    <article class="f-pick" data-card="${m.id}">
      <button class="f-poster" data-act="open" data-id="${m.id}" aria-label="${esc(m.title)} details">${posterImg(m, 'w342')}</button>
      <div class="f-info"><h3><button data-act="open" data-id="${m.id}">${esc(m.title)}</button></h3>
        <p class="meta">${metaLine(m)}</p><p class="why">${whyHTML(top.why)}</p>
        <div class="f-acts">${wherePill(top)}${actsHTML(m.id)}</div></div>
    </article>
    ${rest.length && firstClose !== 0 ? `<h3 class="sheet-h">Also good picks</h3>` : ''}${rest.length ? `<div class="wl">${rest.slice(0, finder.shown).map(row).join('')}</div>` : ''}
    ${rest.length > finder.shown ? '<div class="more"><button class="btn ghost" data-act="f-more">Show more</button></div>' : ''}`;
}

const LIGHT_G = [35, 12, 10751, 16], NOT_SERIOUS_G = [35, 10751, 16];
const DARK_KW = /dark|gritty|brutal|violence|revenge|bleak|nihilis|neo-noir|grim|torture|disturbing/i;
const genreIdsOf = m => (m.genres || []).map(g => g.id);

async function runFinder() {
  const A = finder.answers, len = fAnswer('len'), era = fAnswer('era');
  const path = treePath(A), c = treeConstraints(path);
  const tone = c.tone || (A.tone && A.tone !== 'any' ? A.tone : null);
  const family = A.who === 'family';
  Object.assign(finder, { loading: true, done: 0, total: 0, error: null, results: null, shown: 6 });
  renderFinder();
  try {
    const kwIds = c.kw.length ? await keywordIds(c.kw) : [];
    const g = c.g.length ? c.g : c.topG;
    const base = { include_adult: false, language: 'en-US', watch_region: S.region, 'vote_count.gte': 100, 'with_runtime.gte': 70 };
    if (g.length) base.with_genres = g.join('|');
    if (c.lang) base.with_original_language = c.lang;
    if (len.max) base['with_runtime.lte'] = len.max;
    if (era.from) base['primary_release_date.gte'] = `${era.from}-01-01`;
    if (family) Object.assign(base, { certification_country: 'US', 'certification.lte': 'PG', without_genres: '27' });
    if (tone === 'serious' || tone === 'dark') base.without_genres = [base.without_genres, ...NOT_SERIOUS_G].filter(Boolean).join(',');
    if (A.where === 'mine') Object.assign(base, { with_watch_providers: S.services.flatMap(x => x.ids).join('|'), with_watch_monetization_types: 'flatrate|free|ads' });
    const pages = (q, n, sort, extra = {}) => Array.from({ length: n }, (_, i) => ({ ...q, ...extra, sort_by: sort, page: i + 1 }));
    // Specific matches (keywords) first, then the wider genre for "close matches".
    const strictQ = kwIds.length ? { ...base, with_keywords: kwIds.join('|') } : base;
    const qs = [...pages(strictQ, 3, 'popularity.desc'), ...pages(strictQ, 2, 'vote_average.desc', { 'vote_count.gte': 400 })];
    if (kwIds.length) qs.push(...pages(base, 2, 'popularity.desc'));
    const res = await Promise.all(qs.map(q => api.get('/discover/movie', q).catch(e => { if (e.code === 'bad-key') throw e; return { results: [] }; })));
    const found = [...new Set(res.flatMap(r => (r.results || []).map(x => x.id)))];
    await detailsMany(found.slice(0, 160), (d, t) => {
      finder.done = d; finder.total = t;
      const bar = $('.f-loading .progress i'); if (bar) bar.style.width = `${Math.round((d / t) * 100)}%`;
    });

    const allowed = family ? new Set(found) : null;
    const basics = m => (!len.max || !m.runtime || m.runtime <= len.max + 5)
      && (!era.from || (m.year || 0) >= era.from)
      && (!allowed || allowed.has(m.id))
      && (!c.lang || m.lang === c.lang)
      && (!(tone === 'serious' || tone === 'dark') || !genreIdsOf(m).some(x => NOT_SERIOUS_G.includes(x)));
    const kwSet = new Set(kwIds);
    const strictOk = m => basics(m) && (!kwSet.size || (m.keywords || []).some(k => kwSet.has(k.id)));
    const boost = m => {
      let b = 0;
      if (tone === 'fun' && genreIdsOf(m).some(x => LIGHT_G.includes(x))) b += 0.12;
      if (tone === 'dark' && (m.keywords || []).some(k => DARK_KW.test(k.name))) b += 0.1;
      if (kwSet.size) b += 0.04 * Math.min(3, (m.keywords || []).filter(k => kwSet.has(k.id)).length);
      return b;
    };
    const opts = {
      movies: cache, ratings: S.ratings, hidden: new Set(S.hidden), myBrands: myBrands(), mode: 'all', today: today(),
      soft: Object.fromEntries(S.watchlist.map(id => [id, 0.5])), focusGenres: g, boost,
      tune: { explore: A.vibe === 'new', famBoost: A.who === 'friends' || A.who === 'date' ? 0.06 : 0 },
    };
    const onWhere = list => (A.where === 'mine' ? list.filter(r => r.onMine) : list);
    let list = onWhere(recommend({ ...opts, filter: strictOk })).slice(0, 40);
    if (list.length < 8 && kwSet.size) {
      const have = new Set(list.map(r => r.movie.id));
      const close = onWhere(recommend({ ...opts, filter: basics })).filter(r => !have.has(r.movie.id)).slice(0, 30 - list.length);
      list = list.concat(close.map(r => ({ ...r, close: true })));
    }
    finder.results = list;
  } catch (e) {
    finder.error = e;
  }
  finder.loading = false;
  if (sheetId === 'finder') renderFinder();
}

function openGenres() {
  sheetId = 'genres';
  const counts = new Map();
  for (const [id, r] of Object.entries(S.ratings)) {
    const m = cache.get(+id);
    for (const g of m?.genres || []) {
      const c = counts.get(g.id) || { love: 0, nah: 0 };
      r > 0 ? c.love++ : c.nah++;
      counts.set(g.id, c);
    }
  }
  const list = [...GENRES].sort((a, b) => ((counts.get(b[0])?.love || 0) - (counts.get(a[0])?.love || 0)) || a[1].localeCompare(b[1]));
  const sub = g => { const c = counts.get(g); if (!c) return 'Nothing rated yet';
    return [c.love ? `${c.love} loved` : '', c.nah ? `${c.nah} not for me` : ''].filter(Boolean).join(' · '); };
  const el = $('#sheet');
  el.innerHTML = `<div class="sheet-bg" data-act="close"></div>
  <div class="sheet-panel genre-panel" role="dialog" aria-modal="true" aria-labelledby="gTitle">
    <button class="icon-btn sheet-x" data-act="close" aria-label="Close">${ic('x')}</button>
    <div class="genre-body">
      <h2 id="gTitle">Pick a genre</h2>
      <p class="muted small">Picks in that genre, using everything you’ve loved and passed on.</p>
      <div class="genre-grid">
        <button class="genre ${!S.genre ? 'on' : ''}" data-act="genre" data-g="0"><span class="g-name">All genres</span><span class="g-sub">Everything</span></button>
        ${list.map(([g, n]) => `<button class="genre ${S.genre === g ? 'on' : ''}" data-act="genre" data-g="${g}"><span class="g-name">${esc(n)}</span><span class="g-sub">${esc(sub(g))}</span></button>`).join('')}
      </div>
    </div>
  </div>`;
  el.classList.add('open');
  document.body.classList.add('lock');
}

function closeSheet() {
  if (typeof sheetId === 'number' && finder.returnTo) { finder.returnTo = false; openFinder(false); return; }
  finder.returnTo = false;
  sheetId = null;
  $('#sheet').classList.remove('open');
  $('#sheet').innerHTML = '';
  document.body.classList.remove('lock');
}
function sheetHTML(m, loading, still = false) {
  const a = m.providers ? availability(m, myBrands()) : null;
  const r = recs.find(x => x.movie.id === m.id);
  const rating = S.ratings[m.id], saved = S.watchlist.includes(m.id);
  const link = esc(a?.link || `https://www.themoviedb.org/movie/${m.id}/watch?locale=${S.region}`);
  const logos = arr => `<ul class="provs">${arr.map(p => `<li><img src="${esc(IMG(p.logo, 'w92'))}" alt=""><span>${esc(svcName(p))}</span></li>`).join('')}</ul>`;
  const other = a ? a.stream.filter(p => !a.mine.includes(p)) : [];
  const seen = new Set();
  const rentBuy = a ? [...a.rent, ...a.buy].filter(p => !seen.has(p.id) && seen.add(p.id)) : [];
  const pill = (act, icon, label, cls = '') => `<button class="pill ${cls}" data-act="${act}" data-id="${m.id}">${ic(icon)}<span>${label}</span></button>`;
  return `<div class="sheet-bg" data-act="close"></div>
  <div class="sheet-panel ${still ? 'still' : ''}" role="dialog" aria-modal="true" aria-labelledby="sheetTitle">
    <button class="icon-btn sheet-x" data-act="close" aria-label="Close">${ic('x')}</button>
    <div class="sheet-hero">${m.backdrop ? `<img src="${esc(IMG(m.backdrop, 'w780'))}" alt="">` : ''}</div>
    <div class="sheet-body">
      <div class="sheet-head"><div class="sheet-poster">${posterImg(m, 'w185')}</div>
        <div><h2 id="sheetTitle">${esc(m.title)}</h2><p class="meta">${metaLine(m)}</p>
        ${m.directors?.length ? `<p class="meta">Directed by ${esc(m.directors.map(d => d.name).join(', '))}</p>` : ''}</div></div>
      ${r ? `<p class="why">${whyHTML(r.why)}</p>` : ''}
      <div class="sheet-acts">
        ${pill(saved ? 'unsave' : 'save', saved ? 'check' : 'bookmark', saved ? 'On watchlist' : 'Watchlist', saved ? 'on' : '')}
        ${pill(rating > 0 ? 'clear' : 'like', 'up', 'Liked it', rating > 0 ? 'on good' : '')}
        ${pill(rating < 0 ? 'clear' : 'dislike', 'down', 'Not for me', rating < 0 ? 'on bad' : '')}
        ${m.trailer ? `<a class="pill" href="https://www.youtube.com/watch?v=${esc(m.trailer)}" target="_blank" rel="noopener">${ic('play')}<span>Trailer</span></a>` : ''}
      </div>
      ${loading ? '<p class="muted sheet-loading">Loading details…</p>' : ''}
      ${m.overview ? `<p class="overview">${esc(m.overview)}</p>` : ''}
      ${a ? `<h3 class="sheet-h">Where to watch</h3>
        ${a.mine.length ? `<p class="prov-l">On your services</p>${logos(a.mine)}` : ''}
        ${other.length ? `<p class="prov-l">${a.mine.length ? 'Also streaming on' : 'Streaming on'}</p>${logos(other)}` : ''}
        ${rentBuy.length ? `<p class="prov-l">Rent or buy</p>${logos(rentBuy.slice(0, 6))}` : ''}
        ${!a.stream.length && !rentBuy.length ? '<p class="muted">Not available to stream in your country right now.</p>' : ''}
        <a class="text-link" href="${link}" target="_blank" rel="noopener">See all options ${ic('ext')}</a>` : ''}
      ${m.cast?.length ? `<p class="meta cast">Starring ${esc(m.cast.slice(0, 4).map(c => c.name).join(', '))}</p>` : ''}
      ${!rating && !saved && !loading ? `<button class="link-btn hide-btn" data-act="hide" data-id="${m.id}">Hide this movie</button>` : ''}
    </div>
  </div>`;
}

/* ---------- render + events ---------- */
function render() {
  const r = route();
  let html;
  if (S.setup < 3) html = renderSetup();
  else if (r === 'services') html = renderServicesPage(true);
  else if (r === 'add') html = renderTastePage(true);
  else html = shell(r, r === 'watch' ? renderWatch() : r === 'you' ? renderYou() : renderHome());
  const qx = $('.quick-row')?.scrollLeft || 0;
  $('#app').innerHTML = html;
  const qr = $('.quick-row');
  if (qr && qx) qr.scrollLeft = qx;
  const services = S.setup === 1 || (S.setup >= 3 && r === 'services');
  const taste = S.setup === 2 || (S.setup >= 3 && r === 'add');
  if (services) loadProviders();
  if (taste) { renderChosen(); loadPopular(); }
}

async function checkKey(form) {
  const input = $('input', form), err = $('.err', form), btn = $('button[type=submit]', form);
  const val = input.value.trim();
  if (!val) { err.textContent = 'Paste your key first.'; input.focus(); return; }
  btn.disabled = true; btn.textContent = 'Checking…'; err.textContent = '';
  try {
    const t = new Tmdb(val);
    await t.get('/configuration');
    S.key = val; api = t; persist();
    if (S.setup === 0) { S.setup = 1; persist(); render(); window.scrollTo(0, 0); }
    else { keyEdit = false; render(); toast('Key saved'); if (pool.error) buildPool(); }
  } catch (e) {
    err.textContent = e.code === 'bad-key' ? 'TMDB didn’t accept that key. Make sure you copied the whole thing.' : e.message;
    btn.disabled = false; btn.textContent = form.id === 'keyForm' ? 'Continue' : 'Save key';
  }
}

function onClick(e) {
  const b = e.target.closest('[data-act]');
  if (!b) { if (confirmReset && route() === 'you') { confirmReset = false; render(); } return; }
  const a = b.dataset.act, id = +b.dataset.id || 0;
  const inSheet = !!b.closest('.sheet');
  if (a !== 'reset' && confirmReset) confirmReset = false;
  switch (a) {
    case 'open': openSheet(id); break;
    case 'close': closeSheet(); break;
    case 'like': case 'dislike': case 'save': case 'unsave': case 'clear':
      if (inSheet) { act(id, a === 'save' && S.watchlist.includes(id) ? 'unsave' : a); refreshSheet(); break; }
      if (a === 'save' && S.watchlist.includes(id)) { leaveThen(id, () => act(id, 'unsave')); break; }
      leaveThen(id, () => act(id, a)); break;
    case 'hide': closeSheet(); leaveThen(id, () => act(id, 'hide')); break;
    case 'genres': openGenres(); break;
    case 'finder': openFinder(true); break;
    case 'f-opt': {
      const q = finderQuestions()[finder.step];
      if (q.tree && finder.answers[q.k] !== b.dataset.v) {
        // A different branch: forget the follow-up answers that belonged to the old one.
        const d = +q.k.slice(1);
        Object.keys(finder.answers).forEach(k => { if ((k[0] === 't' && +k.slice(1) > d) || k === 'tone') delete finder.answers[k]; });
      }
      finder.answers[q.k] = b.dataset.v;
      const qs = finderQuestions();
      if (finder.step < qs.length - 1) { finder.step++; renderFinder(); $('.finder-panel')?.scrollTo(0, 0); } else runFinder();
      break;
    }
    case 'f-back': finder.step = Math.max(0, finder.step - 1); renderFinder(); break;
    case 'f-restart': Object.assign(finder, { step: 0, results: null, error: null }); renderFinder(); break;
    case 'f-run': runFinder(); break;
    case 'f-anywhere': finder.answers.where = 'any'; runFinder(); break;
    case 'f-more': finder.shown += 6; renderFinder(); break;
    case 'genre': {
      const g = +b.dataset.g || null;
      closeSheet();
      if (g === (S.genre || null)) break;
      S.genre = g; persist(); shown = 24;
      recompute(); render(); window.scrollTo(0, 0);
      if (g && Date.now() - ((S.genreBuilt || {})[g] || 0) > 3 * 864e5) buildPool();
      break;
    }
    case 'unseen': leaveThen(id, () => { S.unseen = [...(S.unseen || []), id].slice(-500); persist(); render(); }); break;
    case 'undo': if (undoFn) { const f = undoFn; undoFn = null; $('#toast').classList.remove('show'); f(); } break;
    case 'mode': S.mode = b.dataset.v; persist(); shown = 24; recompute(); render(); break;
    case 'more': shown += 24; render(); break;
    case 'refresh': buildPool(); break;
    case 'love': setupRate(id, 1); break;
    case 'nah': setupRate(id, -1); break;
    case 'unchoose': setupRate(id, 0); break;
    case 'svc': { const k = b.dataset.key; svcSel.has(k) ? svcSel.delete(k) : svcSel.add(k); renderSvcGrid(); break; }
    case 'svc-all': svcAll = true; renderSvcGrid(); break;
    case 'back': S.setup = Math.max(0, S.setup - 1); svcSel = null; persist(); render(); window.scrollTo(0, 0); break;
    case 'svc-next': commitServices(); S.setup = 2; persist(); render(); window.scrollTo(0, 0); break;
    case 'svc-done': { const changed = S.lastRegion !== S.region; commitServices(); S.lastRegion = S.region; persist(); location.hash = '#you'; recompute(); if (changed) buildPool(); break; }
    case 'finish': S.setup = 3; S.lastRegion = S.region; persist(); history.replaceState(null, '', location.pathname); render(); window.scrollTo(0, 0); buildPool(); break;
    case 'add-done': location.hash = ''; buildPool(); break;
    case 'backup': openBackup(); break;
    case 'restore': openRestore(); break;
    case 'bk-copy': {
      const code = $('#bkCode').value;
      const done = () => toast('Backup code copied');
      const fallback = () => { const t = $('#bkCode'); t.focus(); t.select(); t.setSelectionRange(0, code.length); try { document.execCommand('copy') ? done() : toast('Select the code and copy it'); } catch { toast('Select the code and copy it'); } };
      if (navigator.clipboard?.writeText) navigator.clipboard.writeText(code).then(done, fallback); else fallback();
      break;
    }
    case 'bk-file': {
      const url = URL.createObjectURL(new Blob([backupJSON()], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url; a.download = `movie-picks-backup-${today()}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      break;
    }
    case 'rs-go': doRestore($('#rsCode').value); break;
    case 'rs-paste':
      if (navigator.clipboard?.readText) navigator.clipboard.readText().then(t => { $('#rsCode').value = t; doRestore(t); }, () => $('#rsCode').focus());
      else $('#rsCode').focus();
      break;
    case 'key-edit': keyEdit = true; render(); $('#keyForm2-in')?.focus(); break;
    case 'reset':
      if (!confirmReset) { confirmReset = true; render(); break; }
      try { localStorage.removeItem(LS_STATE); localStorage.removeItem(LS_CACHE); } catch { /* ignore */ }
      location.hash = ''; location.reload(); break;
  }
}

function onInput(e) {
  if (e.target.id === 'q') doSearch(e.target.value);
  if (e.target.id === 'svcFilter') renderSvcGrid();
}
function onChange(e) {
  if (e.target.id === 'rsFile' && e.target.files?.[0]) {
    e.target.files[0].text().then(t => { $('#rsCode').value = t.length > 2000 ? '(backup file loaded)' : t; doRestore(t); });
  }
  if (e.target.id === 'region') { S.region = e.target.value; persist(); $('#svcGrid').innerHTML = '<p class="muted">Loading services…</p>'; loadProviders(); }
  if (e.target.id === 'region2') { S.region = e.target.value; S.lastRegion = S.region; persist(); toast('Updating where-to-watch…'); buildPool(); }
}
function onSubmit(e) {
  if (e.target.classList.contains('keyform')) { e.preventDefault(); checkKey(e.target); }
}

window.addEventListener('hashchange', () => { finder.returnTo = false; closeSheet(); confirmReset = false; render(); window.scrollTo(0, 0); });
document.addEventListener('click', onClick);
document.addEventListener('input', onInput);
document.addEventListener('change', onChange);
document.addEventListener('submit', onSubmit);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheetId) closeSheet(); });

(async () => {
  await loadCache();
  if (S.setup >= 3) {
    recompute();
    render();
    // Bump ENGINE_V when the picker changes so existing users get a fresh pool.
    const ENGINE_V = 2;
    const stale = !S.lastBuilt || Date.now() - S.lastBuilt > 2 * 864e5 || !recs.length || S.engineV !== ENGINE_V;
    S.engineV = ENGINE_V; persist();
    if (stale) buildPool();
  } else {
    if (!api && S.setup > 0) S.setup = 0;
    render();
  }
})();
