// Recommendation engine: pure functions, no DOM or network.

// Feature-type weights: how much sharing each kind of trait says about taste.
export const TYPE_W = { g: 0.6, k: 1.2, d: 2.2, w: 1.3, c: 0.5, col: 2.5, l: 0.5, dec: 0.35 };

// Groups provider variants ("Netflix Standard with Ads", "Paramount+ Amazon Channel")
// under one brand so a subscription matches every tier of it.
export function brandKey(name) {
  let s = String(name || '').toLowerCase()
    .replace(/\+/g, ' plus ')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  s = s.replace(/ (amazon|apple tv|roku premium|youtube|prime video) channel$/, '');
  const drop = new Set(['with', 'ads', 'ad', 'standard', 'basic', 'premium', 'essential', 'plus', 'free', 'tier']);
  const parts = s.split(' ');
  while (parts.length > 1 && drop.has(parts[parts.length - 1])) parts.pop();
  return parts.join(' ');
}

export function rawFeatures(m) {
  const f = new Map();
  const add = (k, w) => f.set(k, Math.max(f.get(k) || 0, w));
  (m.genres || []).forEach(g => add('g:' + g.id, 1));
  (m.keywords || []).forEach(k => add('k:' + k.id, 1));
  (m.directors || []).forEach(d => add('d:' + d.id, 1));
  (m.writers || []).forEach(d => add('w:' + d.id, 1));
  (m.cast || []).slice(0, 6).forEach((c, i) => add('c:' + c.id, 1 - i * 0.1));
  if (m.collection) add('col:' + m.collection.id, 1);
  if (m.lang) add('l:' + m.lang, 1);
  if (m.year) add('dec:' + Math.floor(m.year / 10) * 10, 1);
  return f;
}

// Rare traits (a specific keyword, a niche director) say more than common ones (Drama).
export function buildIdf(movies) {
  const df = new Map();
  let n = 0;
  for (const m of movies) {
    n++;
    for (const k of rawFeatures(m).keys()) df.set(k, (df.get(k) || 0) + 1);
  }
  return k => Math.log(1 + (n + 1) / ((df.get(k) || 0) + 1));
}

export function vectorize(m, idf) {
  const v = new Map();
  let norm = 0;
  for (const [k, x] of rawFeatures(m)) {
    const t = k.slice(0, k.indexOf(':'));
    const w = x * (TYPE_W[t] ?? 0.5) * (t === 'l' || t === 'dec' ? 1 : idf(k));
    v.set(k, w);
    norm += w * w;
  }
  norm = Math.sqrt(norm) || 1;
  for (const [k, w] of v) v.set(k, w / norm);
  return v;
}

export function cosine(a, b) {
  const [x, y] = a.size < b.size ? [a, b] : [b, a];
  let s = 0;
  for (const [k, w] of x) {
    const o = y.get(k);
    if (o) s += w * o;
  }
  return s;
}

// 0..1, Bayesian-averaged so a 9.0 from 12 votes doesn't beat an 8.2 from 20k.
export function quality(m) {
  const v = m.votes || 0, R = m.rating || 0, M = 400, C = 6.4;
  const b = (v * R + M * C) / (v + M);
  return Math.max(0, Math.min(1, (b - 5.6) / 2.6));
}

// 0..1: how known a movie is. ~300 votes is a deep cut, 30k+ is something everyone's heard of.
export function familiarity(m) {
  const v = m.votes || 0;
  return Math.max(0, Math.min(1, (Math.log10(v + 1) - 2.5) / 2));
}

// Which years the user's loved movies come from.
export function eraProfile(liked) {
  const ys = liked.map(m => m.year).filter(Boolean).sort((a, b) => a - b);
  if (!ys.length) return null;
  const mean = ys.reduce((a, b) => a + b, 0) / ys.length;
  const sd = Math.sqrt(ys.reduce((s, y) => s + (y - mean) ** 2, 0) / ys.length);
  return { center: ys[Math.floor(ys.length / 2)], spread: Math.max(7, sd) };
}

// 0..1. Older than their usual era costs a lot more than newer.
export function eraFit(year, era) {
  if (!era || !year) return 0.5;
  const d = year - era.center;
  const z = d < 0 ? -d / (era.spread + 3) : d / ((era.spread + 3) * 2.5);
  return Math.exp(-0.5 * z * z);
}

export const allRecs = m => (m.recs || []).concat(m.recs2 || []);

export function availability(m, myBrands = new Set()) {
  const p = m.providers || {};
  const seen = new Set();
  const stream = [...(p.flatrate || []), ...(p.free || []), ...(p.ads || [])].filter(x => {
    const k = brandKey(x.name);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const mine = stream.filter(x => myBrands.has(brandKey(x.name)));
  return { mine, stream, rent: p.rent || [], buy: p.buy || [], link: p.link || '' };
}

const NOISE_KW = /^based on|^sequel$|^remake$|^woman director$/;

const hasGenre = (m, gs) => (m.genres || []).some(x => gs.includes(x.id));

// soft: extra weak signals, id -> weight (e.g. watchlist saves = 0.5, a half-like).
// focusGenre / focusGenres: only rank movies in these genres, leaning on the user's likes inside them.
// filter: extra yes/no test per movie (runtime, year...). tune: { explore, famBoost } for the finder.
export function recommend({ movies, ratings, hidden = new Set(), myBrands = new Set(), mode = 'mine', today = '9999-12-31', limit = 400, soft = {}, focusGenre = null, focusGenres = null, filter = null, boost = null, tune = {} }) {
  const fg = focusGenres && focusGenres.length ? focusGenres : focusGenre ? [focusGenre] : null;
  const all = [...movies.values()];
  const liked = [], disliked = [];
  for (const m of all) {
    const r = ratings[m.id];
    if (r > 0) liked.push({ m, w: 1 });
    else if (r < 0) disliked.push(m);
    else if (soft[m.id] > 0) liked.push({ m, w: soft[m.id] });
  }
  if (!liked.some(x => x.w >= 1)) return [];

  const idf = buildIdf(all);
  const vecs = new Map();
  const V = m => {
    let v = vecs.get(m.id);
    if (!v) { v = vectorize(m, idf); vecs.set(m.id, v); }
    return v;
  };

  // In a genre, the favorites from that genre are the ones that matter for similarity.
  let simBase = liked;
  if (fg) {
    const inG = liked.filter(x => hasGenre(x.m, fg));
    if (inG.filter(x => x.w >= 1).length >= 2) simBase = inG;
  }

  // TMDB's own "people who liked X also liked" lists act as a collaborative signal.
  const collab = new Map(), ncollab = new Map(), recBy = new Map();
  for (const { m: L, w } of liked) {
    const gw = fg && !hasGenre(L, fg) ? 0.5 : 1;
    allRecs(L).forEach((id, i) => {
      collab.set(id, (collab.get(id) || 0) + (w * gw) / (1 + i / 10));
      if (w >= 1) {
        if (!recBy.has(id)) recBy.set(id, []);
        recBy.get(id).push(L);
      }
    });
  }
  for (const D of disliked) allRecs(D).forEach((id, i) => {
    ncollab.set(id, (ncollab.get(id) || 0) + 1 / (1 + i / 10));
  });
  const era = eraProfile(liked.filter(x => x.w >= 1).map(x => x.m));

  const W = [0.55, 0.28, 0.17];
  const rows = [];
  for (const m of all) {
    if (ratings[m.id] != null || hidden.has(m.id) || m.adult) continue;
    if (!m.release || m.release > today) continue;
    if (fg && !hasGenre(m, fg)) continue;
    if (filter && !filter(m)) continue;
    // Deep cuts only get in when several of your favorites point at them.
    const co = collab.get(m.id) || 0;
    if ((m.votes || 0) < 30 || ((m.votes || 0) < 250 && co < 1.2)) continue;
    const v = V(m);
    // Nearest liked movies, not the average: someone can love both horror and rom-coms.
    const sims = simBase.map(({ m: L, w }) => ({ s: cosine(v, V(L)) * (w >= 1 ? 1 : 0.6 * w), L, w })).sort((a, b) => b.s - a.s);
    let num = 0, den = 0;
    sims.slice(0, 3).forEach((x, i) => { num += W[i] * x.s; den += W[i]; });
    const content = den ? num / den : 0;
    const neg = disliked.reduce((mx, D) => Math.max(mx, cosine(v, V(D))), 0);
    const avail = availability(m, myBrands);
    rows.push({
      m, v, sims, content, neg, avail,
      onMine: avail.mine.length > 0,
      collab: 1 - Math.exp(-0.8 * co),
      ncollab: 1 - Math.exp(-0.8 * (ncollab.get(m.id) || 0)),
      q: quality(m),
      fam: familiarity(m),
      era: eraFit(m.year, era),
    });
  }

  // TMDB's "people who liked this also liked" lists come from real viewers, so they
  // lead; trait overlap refines; era and familiarity keep picks in your lane.
  const maxC = Math.max(0.0001, ...rows.map(r => r.content));
  for (const r of rows) {
    const c = r.content / maxC, n = r.neg / maxC;
    const fb = tune.famBoost || 0;
    r.score = tune.explore
      // "Surprise me": less weight on look-alikes, more on acclaim and variety.
      ? 0.16 * c + 0.26 * r.collab + 0.30 * r.q + (0.08 + fb) * r.fam + 0.08 * r.era
      : 0.30 * c + 0.36 * r.collab + 0.10 * r.q + (0.12 + fb) * r.fam + 0.12 * r.era
      - 0.6 * Math.max(0, n - 0.5 * c)
      - 0.25 * r.ncollab
      + (r.onMine ? 0.04 : 0)
      + (boost ? boost(r.m) : 0);
  }

  let pool = rows;
  if (mode === 'mine' && myBrands.size) pool = rows.filter(r => r.onMine);
  pool.sort((a, b) => b.score - a.score);

  // Re-rank the top so five movies from one franchise don't stack up.
  const head = pool.slice(0, 90), tail = pool.slice(90), picked = [];
  while (head.length) {
    let bi = 0, bv = -Infinity;
    const recent = picked.slice(-12);
    head.forEach((r, i) => {
      let red = 0;
      for (const p of recent) red = Math.max(red, cosine(r.v, p.v));
      const val = r.score - (tune.explore ? 0.3 : 0.15) * red;
      if (val > bv) { bv = val; bi = i; }
    });
    picked.push(head.splice(bi, 1)[0]);
  }

  return picked.concat(tail).slice(0, limit).map(r => ({
    movie: r.m,
    score: r.score,
    fam: r.fam,
    avail: r.avail,
    onMine: r.onMine,
    why: explain(r, recBy, idf),
  }));
}

function explain(r, recBy, idf) {
  const m = r.m;
  const simOf = new Map(r.sims.map(x => [x.L.id, x.s]));
  const fromRecs = [...(recBy.get(m.id) || [])].sort((a, b) => (simOf.get(b.id) || 0) - (simOf.get(a.id) || 0));
  const top = r.sims.filter(x => x.s > 0.02 && x.w >= 1).slice(0, 3).map(x => x.L);
  const because = [];
  for (const L of [...fromRecs, ...top]) if (!because.includes(L) && because.length < 2) because.push(L);

  let trait = '';
  const B = because[0];
  if (B) {
    const shared = (a, b) => (a || []).filter(x => (b || []).some(y => y.id === x.id));
    const dir = shared(m.directors, B.directors);
    const wri = shared(m.writers, B.writers);
    if (m.collection && B.collection && m.collection.id === B.collection.id) trait = `Same series as ${B.title}`;
    else if (dir.length) trait = `Also directed by ${dir[0].name}`;
    else if (wri.length) trait = `Same writer, ${wri[0].name}`;
    else {
      const kws = shared(m.keywords, B.keywords)
        .filter(k => !NOISE_KW.test(k.name))
        .sort((a, b) => idf('k:' + b.id) - idf('k:' + a.id))
        .slice(0, 2);
      if (kws.length) trait = kws.map(k => k.name).join(' · ');
      else {
        const cast = shared(m.cast, B.cast);
        if (cast.length) trait = `With ${cast[0].name}`;
      }
    }
  }
  return { because: because.map(L => ({ id: L.id, title: L.title })), trait };
}

// What the user's ratings say, in words, for the profile page and for discovery queries.
export function tasteSummary(movies, ratings) {
  const acc = { g: new Map(), k: new Map(), d: new Map() };
  const names = new Map();
  const bump = (t, x, w) => { names.set(t + x.id, x.name); acc[t].set(x.id, (acc[t].get(x.id) || 0) + w); };
  for (const m of movies) {
    const r = ratings[m.id];
    if (!r) continue;
    const w = r > 0 ? 1 : -0.8;
    (m.genres || []).forEach(x => bump('g', x, w));
    (m.keywords || []).filter(x => !NOISE_KW.test(x.name)).forEach(x => bump('k', x, w));
    (m.directors || []).forEach(x => bump('d', x, w));
  }
  const top = (t, min) => [...acc[t].entries()].filter(([, v]) => v >= min).sort((a, b) => b[1] - a[1]);
  const g = top('g', 1), k = top('k', 2), d = top('d', 2);
  return {
    genreIds: g.map(x => x[0]),
    keywordIds: k.map(x => x[0]),
    genres: g.slice(0, 5).map(x => names.get('g' + x[0])),
    themes: k.slice(0, 8).map(x => names.get('k' + x[0])),
    directors: d.slice(0, 4).map(x => names.get('d' + x[0])),
  };
}
