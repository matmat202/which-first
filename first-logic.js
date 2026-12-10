// Which Came First? — the page's pure logic. No DOM; imported by app.js and the test.
//
// pool.json items are [label, year, kind, sitelinks, qid, description], most famous first.
// A year below zero is BC, counted the way historians do: -140 is 140 BC.

export const ROUNDS = 10;
// Year gap for each round of a day: centuries apart first, a year or two last.
export const BANDS = [
  [150, 3000], [60, 300], [30, 120], [15, 60], [8, 30], [5, 18], [3, 10], [2, 6], [1, 4], [1, 2],
];
export const VERB = {
  discovery: 'discovered or invented', film: 'released', book: 'published', game: 'released',
  album: 'released', song: 'released', painting: 'painted', tv: 'first aired', company: 'founded',
  landmark: 'built',
};
export const KIND = {
  discovery: 'Invention or discovery', film: 'Film', book: 'Book', game: 'Video game', album: 'Album',
  song: 'Song', painting: 'Painting', tv: 'TV series', company: 'Company', landmark: 'Landmark',
};

// FNV-1a: a date string to a 32-bit seed.
export function hash(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

// mulberry32: small, fast, and the same sequence in every browser.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const item = (r) => ({ name: r[0], year: r[1], kind: r[2], fame: r[3], q: r[4], desc: r[5] || '' });
// Where to read about a card: its English Wikipedia article, by way of Wikidata, which
// redirects on the QID (and stays on the item page if there is no English article).
export const wikiUrl = (c) => (/^Q\d+$/.test(c.q || '') ? `https://www.wikidata.org/wiki/Special:GoToLinkedPage/enwiki/${c.q}` : null);

// Two of a kind is a trivia question about that kind; two kinds is the game.
export function fits(a, b, [lo, hi]) {
  const d = Math.abs(a.year - b.year);
  return a.kind !== b.kind && d >= lo && d <= hi;
}

// The pool is most famous first. Squaring a uniform draw leans every pick toward the top
// without ruling out the long tail: the median pick sits a quarter of the way down.
const draw = (r, n) => Math.floor(r() * r() * n);

// The day's pairs. Each pair is [i, j] into `items`, in the order shown (left, right).
// Nothing appears twice in a day. A band nothing fits (a tiny pool) widens until one does.
export function pairsFor(items, seedStr, n = ROUNDS) {
  const r = rng(hash(seedStr));
  const C = items.map(item);
  const used = new Set();
  const out = [];
  for (let k = 0; k < n; k++) {
    let [lo, hi] = BANDS[Math.min(k, BANDS.length - 1)];
    let pair = null;
    for (let widen = 0; !pair && widen < 6; widen++) {
      for (let t = 0; t < 4000 && !pair; t++) {
        const i = draw(r, C.length), j = draw(r, C.length);
        if (i === j || used.has(i) || used.has(j)) continue;
        if (fits(C[i], C[j], [lo, hi])) pair = r() < 0.5 ? [i, j] : [j, i];
      }
      lo = Math.max(1, Math.floor(lo / 2)); hi *= 2;
    }
    if (!pair) break;
    used.add(pair[0]); used.add(pair[1]);
    out.push(pair);
  }
  return out;
}

// Which side came first: 0 (left) or 1 (right). Ties never get picked (every band starts
// at a gap of at least a year), but count a tie as either side right.
export function firstIndex(a, b) { return a.year <= b.year ? 0 : 1; }
export function isRight(a, b, pick) { return a.year === b.year || firstIndex(a, b) === pick; }

export function fmtYear(y) {
  return y < 0 ? `${-y} BC` : String(y);
}

export function gapWords(a, b) {
  // Across the BC/AD line there is no year 0: 1 BC to AD 1 is one year.
  let d = Math.abs(a.year - b.year);
  if ((a.year < 0) !== (b.year < 0)) d -= 1;
  return d === 1 ? '1 year' : `${d.toLocaleString('en-US')} years`;
}

// A name the list holds more than once reads the same wherever no card caption is left
// to say which: 27 do (Dune is a book and two films, Telephone an invention and a song),
// and one turns up in about two days of three. Those carry their kind; the year is there.
export const TAG = {
  discovery: 'invention or discovery', film: 'film', book: 'book', game: 'video game', album: 'album',
  song: 'song', painting: 'painting', tv: 'TV series', company: 'company', landmark: 'landmark',
};
// A self-titled album is a twin of something the list does not hold: "Taylor Swift ...
// 2006" and "Metallica ... 1991" read as the singer and the band, wrongly dated. Eight
// albums' descriptions end "by <their own name>"; they carry "album" too.
export function selfTitled(c) { return (c.desc || '').toLowerCase().endsWith(' by ' + c.name.toLowerCase()); }
export function twins(C) {
  const n = new Map();
  for (const c of C) n.set(c.name, (n.get(c.name) || 0) + (selfTitled(c) ? 2 : 1));
  return new Set([...n].filter(([, k]) => k > 1).map(([name]) => name));
}
export function tag(c, tw) { return tw && tw.has(c.name) ? TAG[c.kind] || c.kind : ''; }

export function verdict(a, b, tw) {
  const [f, s] = firstIndex(a, b) === 0 ? [a, b] : [b, a];
  const said = (c) => `${c.name} (${tag(c, tw) ? tag(c, tw) + ', ' : ''}${fmtYear(c.year)})`;
  return `${said(f)} came ${gapWords(a, b)} before ${said(s)}.`;
}

// "Invention or discovery · discovered or invented" said it twice and took two lines on a
// phone card (~23 characters wide at 390px); the kind already says what its date means.
export function caption(c) {
  if (c.kind === 'discovery') return KIND.discovery;
  return `${KIND[c.kind] || c.kind} · ${VERB[c.kind] || 'dated'}`;
}

// Local calendar date, so "today's ten" turns over at the player's midnight.
export function dayKey(d = new Date()) {
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// The first day a daily ten was served. ?day= plays any day from here up to yesterday.
export const FIRST_DAY = '2026-10-26';

// Twenty cards had wrong years until 2026-10-28 (projects/first-years/). Days before that
// were dealt from the old list and stay as they were played: changing the list re-deals
// every day, and a saved pick is a side, so it would be marked against a different pair.
export const FIXED_FROM = '2026-10-28';
// 152 TV series joined on 2026-11-16 (there had been 2). Days up to then keep pool-2.json, the
// list they were dealt from; TV_FROM is a day no time zone had reached when it shipped.
export const TV_FROM = '2026-11-19';
// Six famous things had no English name on Wikidata (only "mul"), so they were dropped until
// 2026-11-19: Forrest Gump, La La Land, Avengers: Infinity War, Jane Eyre, ARPANET, Walmart.
// Days from TV_FROM up to NAMED_FROM keep pool-3.json; NAMED_FROM no time zone had reached.
export const NAMED_FROM = '2026-11-21';
// Five landmarks carried the year building began, on a card that says "built" (Burj Khalifa
// 2004, opened 2010). Days from NAMED_FROM up to BUILT_FROM keep pool-4.json; BUILT_FROM is
// two days past any time zone's today when it shipped (2026-11-23), since a link can deal tomorrow.
export const BUILT_FROM = '2026-11-26';
// HIV/AIDS carried 1959 (its earliest known sample, not when it was recognised, 1981) and WWE
// 1952 (founded 1953). Days from BUILT_FROM up to DATED_FROM keep pool-5.json; DATED_FROM is
// two days past any time zone's today when it shipped (2026-12-01).
export const DATED_FROM = '2026-12-03';
// Seventeen cards were a few years off the date their own Wikipedia article gives (Dynamite
// 1867, invented 1866; Fermat's Last Theorem 1638, stated 1637; Bob the Builder 1997, aired
// 1999). Days from DATED_FROM up to LEAD_FROM keep pool-6.json; LEAD_FROM is two days past
// any time zone's today when it shipped (2026-12-08).
export const LEAD_FROM = '2026-12-11';
// Three game cards carried the year of a public alpha or beta, not the release their caption
// names (Minecraft 2009, released 2011; Counter-Strike 1999, 2000; War Thunder 2012, 2013).
// Days from LEAD_FROM up to GAME_FROM keep pool-7.json; GAME_FROM is two days past any time
// zone's tomorrow when it shipped (2026-12-10).
export const GAME_FROM = '2026-12-13';
export const poolFile = (key) => (!/^\d{4}-\d{2}-\d{2}$/.test(key) ? 'data/pool.json'
  : key < FIXED_FROM ? 'data/pool-1.json' : key < TV_FROM ? 'data/pool-2.json'
  : key < NAMED_FROM ? 'data/pool-3.json' : key < BUILT_FROM ? 'data/pool-4.json'
  : key < DATED_FROM ? 'data/pool-5.json' : key < LEAD_FROM ? 'data/pool-6.json'
  : key < GAME_FROM ? 'data/pool-7.json' : 'data/pool.json');

export function prevDay(key) {
  const d = new Date(key + 'T12:00:00');
  d.setDate(d.getDate() - 1);
  return dayKey(d);
}

// A ?day= worth honouring: a real calendar date, FIRST_DAY or later and before `today`.
// Anything else is null, and the page plays today's ten.
export function pastDay(param, today) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(param || '')) return null;
  const d = new Date(param + 'T12:00:00');
  if (Number.isNaN(d.getTime()) || dayKey(d) !== param) return null;
  return param >= FIRST_DAY && param < today ? param : null;
}

// The day a shared ?day= link plays: an earlier day (pastDay), or tomorrow. Time zones
// put a sharer up to a day ahead: a link from Tokyo on its 23rd reaches California on the
// 22nd, and refusing it served the friend a different ten from the one being compared.
// Today, and anything later than tomorrow, is null.
export function linkDay(param, today) {
  return pastDay(param, today) ?? (param === nextDay(today) && param >= FIRST_DAY ? param : null);
}

// The latest day before `from` whose ten is unfinished, back to FIRST_DAY; null if none.
// `done(day)` says whether that day's ten was played to the end.
export function missedDay(from, done) {
  for (let d = prevDay(from); d >= FIRST_DAY; d = prevDay(d)) if (!done(d)) return d;
  return null;
}

// Every day before `today` back to FIRST_DAY, newest first, for the archive on the end
// screen: on a phone the address bar is no way to reach ?day=. `picksOf(day)` gives that
// day's saved picks (or [] / null); `scoreOf(day)` its score once finished (null while it
// is still being worked out). Each entry says what a tap means: replay a scored day,
// finish a started one, or play one never opened. Ported from further-north, 2026-12-07.
export function archive(today, n, picksOf, scoreOf) {
  const out = [];
  for (let d = prevDay(today); d >= FIRST_DAY; d = prevDay(d)) {
    const p = picksOf(d) || [];
    out.push(p.length >= n ? { day: d, state: 'done', score: scoreOf(d) }
      : p.length > 0 ? { day: d, state: 'started', at: p.length } : { day: d, state: 'new' });
  }
  return out;
}

// What an archive entry says next to its date.
export const archiveNote = (e, n) => e.state === 'done' ? (e.score == null ? 'Done' : `${e.score}/${n}`) : e.state === 'started' ? `${e.at} of ${n}` : 'Play';

// The link a shared result carries: that day's ten, so a friend who opens it tomorrow, or
// a share of an earlier ten, plays the ten being compared. On the day itself the page
// drops ?day= (pastDay is null for today) and plays today's ten as usual.
export const shareLink = (base, day) => `${base}?day=${day}`;

export function shareText(day, marks) {
  const score = marks.filter(Boolean).length;
  return `Which Came First? ${day}: ${score}/${marks.length}\n${marks.map((m) => (m ? '🟩' : '🟥')).join('')}`;
}

// Consecutive days played, ending today or yesterday. `days` is a list of dayKeys.
export function streak(days, today) {
  const have = new Set(days);
  const d = new Date(today + 'T12:00:00');
  if (!have.has(today)) d.setDate(d.getDate() - 1);
  let n = 0;
  while (have.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

// The longest run of consecutive days in `days` (a list of dayKeys, any order).
export function bestStreak(days) {
  const have = new Set(days);
  let best = 0;
  for (const d of have) {
    if (have.has(prevDay(d))) continue; // not the start of a run
    let n = 0;
    for (let k = d; have.has(k); k = nextDay(k)) n++;
    best = Math.max(best, n);
  }
  return best;
}

export function nextDay(key) {
  const d = new Date(key + 'T12:00:00');
  d.setDate(d.getDate() + 1);
  return dayKey(d);
}

// A player's record over every daily ten they finished (today's or an earlier ?day=).
// `scores` is a list of right-answer counts; dist[s] is how many tens scored s of `n`.
export function record(scores, n = ROUNDS) {
  const dist = Array(n + 1).fill(0);
  for (const s of scores) dist[s]++;
  const played = scores.length;
  const avg = played ? scores.reduce((a, b) => a + b, 0) / played : 0;
  return { played, avg: Math.round(avg * 10) / 10, dist };
}

// How many of a finished day's picks were right; null if that day's ten is unfinished.
// `items` must be the list that day was dealt from (poolFile(day)).
export function dayScore(items, day, picks) {
  const P = pairsFor(items, day);
  if (!picks || picks.length < P.length) return null;
  return P.reduce((n, [i, j], k) => n + (isRight(item(items[i]), item(items[j]), picks[k]) ? 1 : 0), 0);
}

// Position of a year on the answer's timeline, 0..1 between two padded ends.
export function span(a, b) {
  const lo = Math.min(a.year, b.year), hi = Math.max(a.year, b.year);
  const pad = Math.max(1, Math.round((hi - lo) * 0.15));
  return { lo: lo - pad, hi: hi + pad, at: (y) => (y - (lo - pad)) / (hi - lo + 2 * pad) };
}
