// node site/first-logic.test.mjs — the page's pure logic on a made-up pool, then the
// shipped pool against facts read straight out of data/*.raw.json by this file (not by
// build.py). Exit 1 on any failure.
//   test/plant.sh   # mutates a copy of the logic; each mutant must FAIL this suite
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
const L = await import(process.env.LOGIC ? pathToFileURL(process.env.LOGIC).href : './first-logic.js');
const here = (p) => fileURLToPath(new URL(p, import.meta.url));

let pass = 0, fail = 0;
const ok = (name, cond, extra = '') => { if (cond) pass++; else { fail++; console.log(`FAIL ${name} ${extra}`); } };
const eq = (name, a, b) => ok(name, JSON.stringify(a) === JSON.stringify(b), `got ${JSON.stringify(a)} want ${JSON.stringify(b)}`);

// --- small pieces ----------------------------------------------------------------------
eq('hash is FNV-1a', [L.hash(''), L.hash('a')], [0x811c9dc5, 0xe40c292c]);
const r1 = L.rng(1), r2 = L.rng(1);
eq('rng repeats for a seed', [r1(), r1(), r1()], [r2(), r2(), r2()]);
ok('rng in [0,1)', Array.from({ length: 1000 }, L.rng(7)).every((x) => x >= 0 && x < 1));
eq('years', [L.fmtYear(1876), L.fmtYear(-140), L.fmtYear(5)], ['1876', '140 BC', '5']);
const A = (name, year, kind = 'film') => ({ name, year, kind });
eq('gap', [L.gapWords(A('a', 1876), A('b', 1884)), L.gapWords(A('a', 2000), A('b', 2001))], ['8 years', '1 year']);
eq('no year zero across BC/AD', L.gapWords(A('a', -1), A('b', 1)), '1 year');
eq('big gaps get commas', L.gapWords(A('a', -3000), A('b', 1990)), '4,989 years');
eq('first index both ways', [L.firstIndex(A('a', 1900), A('b', 1950)), L.firstIndex(A('a', 1950), A('b', 1900))], [0, 1]);
eq('right and wrong picks', [L.isRight(A('a', 1900), A('b', 1950), 0), L.isRight(A('a', 1900), A('b', 1950), 1)], [true, false]);
eq('a tie is right either way', [L.isRight(A('a', 1900), A('b', 1900), 0), L.isRight(A('a', 1900), A('b', 1900), 1)], [true, true]);
eq('verdict names the earlier first', L.verdict(A('the car', 1884), A('the telephone', 1876)),
  'the telephone (1876) came 8 years before the car (1884).');
const TW = L.twins([A('Dune', 1965, 'book'), A('Dune', 1984), A('Dune', 2021), A('Jaws', 1975), A('Telephone', 1876, 'discovery'), A('Telephone', 2010, 'song')]);
eq('twins: names held more than once, once each', [...TW].sort(), ['Dune', 'Telephone']);
eq('tag: a twin gets its kind, others nothing', [L.tag(A('Dune', 1965, 'book'), TW), L.tag(A('Telephone', 1876, 'discovery'), TW), L.tag(A('Jaws', 1975), TW), L.tag(A('Dune', 1965, 'book'))], ['book', 'invention or discovery', '', '']);
const D = (name, year, desc) => ({ name, year, kind: 'album', desc });
const ST = L.twins([D('Queen', 1973, 'debut studio album by Queen'), D('The Beatles', 1968, 'studio album by the Beatles'), D('Thriller', 1982, 'studio album by Michael Jackson'), D('Abba', 1975, 'song by Abba fans'), D('Prince', 1979, 'album')]);
eq('twins: a self-titled album, any case, and nothing else', [...ST].sort(), ['Queen', 'The Beatles']);
eq('verdict says Queen is the album', L.verdict(D('Queen', 1973, 'debut studio album by Queen'), A('Jaws', 1975), ST), 'Queen (album, 1973) came 2 years before Jaws (1975).');
eq('verdict says which Dune', L.verdict(A('Dune', 1984), A('Dune', 1965, 'book'), TW), 'Dune (book, 1965) came 19 years before Dune (film, 1984).');
eq('verdict leaves a lone name alone', L.verdict(A('Jaws', 1975), A('Dune', 1965, 'book'), TW), 'Dune (book, 1965) came 10 years before Jaws (1975).');
eq('caption', L.caption(A('x', 1, 'company')), 'Company · founded');
eq('caption of a discovery says it once', L.caption(A('x', 1, 'discovery')), 'Invention or discovery');
eq('wiki link goes by the QID', [L.wikiUrl({ q: 'Q725' }), L.wikiUrl({ q: '' }), L.wikiUrl({}), L.wikiUrl({ q: 'Q7"><x' })],
  ['https://www.wikidata.org/wiki/Special:GoToLinkedPage/enwiki/Q725', null, null, null]);
// bin/regexwit's witnesses for L43: a QID with junk BEFORE it ('/Q0', the ^) and a bare 'Q'
// with no digits (the +) are not QIDs; the shipped pool holds neither, so nothing saw either mutant.
eq('wiki link: junk before a QID, or no digits, is no link', [L.wikiUrl({ q: '/Q0' }), L.wikiUrl({ q: 'Q' })], [null, null]);
eq('fits needs two kinds', [L.fits(A('a', 1900, 'film'), A('b', 1950, 'film'), [1, 100]), L.fits(A('a', 1900, 'film'), A('b', 1950, 'book'), [1, 100])], [false, true]);
eq('fits respects the band', [L.fits(A('a', 1900), A('b', 1950, 'book'), [60, 100]), L.fits(A('a', 1900), A('b', 1950, 'book'), [1, 49])], [false, false]);
eq('fits at both edges', [L.fits(A('a', 1900), A('b', 1950, 'book'), [50, 60]), L.fits(A('a', 1900), A('b', 1950, 'book'), [10, 50])], [true, true]);
eq('day key is local', L.dayKey(new Date(2026, 9, 26, 23, 30)), '2026-10-26');
eq('share', L.shareText('2026-10-26', [true, false, true]), 'Which Came First? 2026-10-26: 2/3\n🟩🟥🟩');
{ // the shared link deals the shared day: opened later it is that day's ten, opened the same day it is today's
  const link = L.shareLink('https://x.test/wf/', '2026-11-15'), q = new URL(link).searchParams.get('day');
  eq('share link carries its day', [link, L.pastDay(q, '2026-11-21'), L.pastDay(q, '2026-11-15')], ['https://x.test/wf/?day=2026-11-15', '2026-11-15', null]);
}
eq('streak', [L.streak(['2026-10-24', '2026-10-25', '2026-10-26'], '2026-10-26'), L.streak(['2026-10-24', '2026-10-25'], '2026-10-26'),
  L.streak(['2026-10-23', '2026-10-25'], '2026-10-26'), L.streak([], '2026-10-26')], [3, 2, 1, 0]);
const sp = L.span(A('a', 1900), A('b', 2000));
eq('timeline pads both ends', [sp.lo, sp.hi, sp.at(1900) > 0, sp.at(2000) < 1, sp.at(1950)], [1885, 2015, true, true, 0.5]);
// The pad is 15% of the gap ROUNDED: a ten-year gap pads 1.5 -> 2 each side, not 1.
eq('timeline pad rounds 15% of the gap', [L.span(A('a', 2000), A('b', 2010)).lo, L.span(A('a', 2000), A('b', 2010)).hi], [1998, 2012]);
eq('timeline of a one-year gap still has room', [L.span(A('a', 2000), A('b', 2001)).lo, L.span(A('a', 2000), A('b', 2001)).hi], [1999, 2002]);

// --- a made-up pool ---------------------------------------------------------------------
const kinds = ['film', 'book', 'discovery', 'game'];
const fake = [];
for (let i = 0; i < 400; i++) fake.push([`item${i}`, 1500 + ((i * 37) % 520), kinds[i % 4], 1000 - i, `Q${i}`, '']);
const day = L.pairsFor(fake, '2026-10-26');
eq('ten pairs', day.length, 10);
eq('the same day gives the same ten', L.pairsFor(fake, '2026-10-26'), day);
ok('another day gives another ten', JSON.stringify(L.pairsFor(fake, '2026-10-27')) !== JSON.stringify(day));
const flat = day.flat();
eq('nothing twice in a day', new Set(flat).size, 20);
const C = fake.map(L.item);
eq('every pair is two kinds', day.every(([i, j]) => C[i].kind !== C[j].kind), true);
eq('every pair is in its band', day.every(([i, j], k) => { const d = Math.abs(C[i].year - C[j].year); return d >= L.BANDS[k][0] && d <= L.BANDS[k][1]; }), true);
eq('no ties', day.every(([i, j]) => C[i].year !== C[j].year), true);
// --- the record (played, average, best streak, distribution) ---------------------------
eq('best streak is the longest run, not the current one',
  L.bestStreak(['2026-10-26', '2026-10-27', '2026-10-28', '2026-11-01', '2026-11-02']), 3);
eq('best streak in any order, across a month end', L.bestStreak(['2026-11-01', '2026-10-30', '2026-10-31', '2026-10-05']), 3);
eq('best streak of nothing', L.bestStreak([]), 0);
eq('best streak counts a day once', L.bestStreak(['2026-10-26', '2026-10-26']), 1);
eq('next day crosses a month and a year', [L.nextDay('2026-10-31'), L.nextDay('2026-12-31')], ['2026-11-01', '2027-01-01']);
eq('record: played, average to one place, distribution', L.record([9, 7, 9], 10),
  { played: 3, avg: 8.3, dist: [0, 0, 0, 0, 0, 0, 0, 1, 0, 2, 0] });
// The average ROUNDS to one place, never truncates: 26/3 = 8.667 is 8.7, not 8.6
// (land-review 2026-12-15: Math.round -> Math.floor here survived the suite).
eq('record: the average rounds up at .x5 and above', L.record([9, 9, 8], 10).avg, 8.7);
eq('record of nothing', L.record([], 3), { played: 0, avg: 0, dist: [0, 0, 0, 0] });
{
  const right = day.map(([i, j]) => L.firstIndex(C[i], C[j]));
  eq('day score: all right', L.dayScore(fake, '2026-10-26', right.slice()), 10);
  eq('day score: one wrong', L.dayScore(fake, '2026-10-26', right.map((r, k) => (k ? r : 1 - r))), 9);
  eq('day score: all wrong', L.dayScore(fake, '2026-10-26', right.map((r) => 1 - r)), 0);
  eq('day score: unfinished is null', [L.dayScore(fake, '2026-10-26', right.slice(0, -1)), L.dayScore(fake, '2026-10-26', null)], [null, null]);
  eq('day score is marked against that day\'s deal', L.dayScore(fake, '2026-10-27', right) === 10, false);
}
const sides = Array.from({ length: 30 }, (_, k) => L.pairsFor(fake, `s${k}`)).flat().map(([i, j]) => L.firstIndex(C[i], C[j]));
ok('the earlier one is on either side', sides.filter((s) => s === 0).length > 90 && sides.filter((s) => s === 1).length > 90, sides.filter((s) => s === 0).length);
const fdays = Array.from({ length: 40 }, (_, k) => L.pairsFor(fake, `f${k}`));
eq('nothing twice in forty days', fdays.filter((d) => new Set(d.flat()).size !== 20).length, 0);
const picks = fdays.flat(2);
const median = picks.slice().sort((a, b) => a - b)[picks.length >> 1];
ok('picks lean famous (median in the top 40%)', median < 160, median);
ok('but reach the tail', Math.max(...picks) > 300, Math.max(...picks));
eq('a long day keeps the last band', L.pairsFor(fake, '2026-10-26', 12).length, 12);
eq('item reads every field', L.item(['n', -5, 'book', 7, 'Q9', 'a novel']), { name: 'n', year: -5, kind: 'book', fame: 7, q: 'Q9', desc: 'a novel' });
eq('item with no description', L.item(['n', 1, 'book', 7, 'Q9']).desc, '');
const tiny = [['a', 1900, 'film', 9, 'Q1', ''], ['b', 1990, 'book', 8, 'Q2', '']];
eq('a pool too small for ten gives what it can', L.pairsFor(tiny, 'x').length, 1);

// --- earlier days (?day=) ----------------------------------------------------------------
eq('prevDay crosses a month', [L.prevDay('2026-11-01'), L.prevDay('2027-01-01')], ['2026-10-31', '2026-12-31']);
eq('pastDay takes an earlier real day', L.pastDay('2026-10-27', '2026-10-30'), '2026-10-27');
eq('pastDay takes the first day', L.pastDay(L.FIRST_DAY, '2026-10-30'), L.FIRST_DAY);
eq('pastDay refuses before the first day', L.pastDay('2026-10-25', '2026-10-30'), null);
eq('pastDay refuses today and later', [L.pastDay('2026-10-30', '2026-10-30'), L.pastDay('2026-10-31', '2026-10-30')], [null, null]);
eq('pastDay refuses non-dates', ['2026-11-31', '2027-02-29', '2026-13-01', '26-10-27', '', null, '2026-10-27x'].map((p) => L.pastDay(p, '2027-06-01')), [null, null, null, null, null, null, null]);
// a sharer ahead in time zone: Tokyo's 23rd reaches California on its 22nd
eq('linkDay takes tomorrow, earlier days, not today or later', ['2026-11-23', '2026-11-21', L.FIRST_DAY, '2026-11-22', '2026-11-24', '2026-12-01'].map((p) => L.linkDay(p, '2026-11-22')),
  ['2026-11-23', '2026-11-21', L.FIRST_DAY, null, null, null]);
eq('linkDay crosses a month and a year end', [L.linkDay('2026-12-01', '2026-11-30'), L.linkDay('2027-01-01', '2026-12-31'), L.linkDay('2026-11-31', '2026-11-30')], ['2026-12-01', '2027-01-01', null]);
eq('linkDay refuses non-dates and before the first day', ['', null, '2026-11-23x', '2026-10-25'].map((p) => L.linkDay(p, '2026-11-22')), [null, null, null, null]);
eq('linkDay takes the first day as tomorrow, not the day before it', [L.linkDay(L.FIRST_DAY, L.prevDay(L.FIRST_DAY)), L.linkDay(L.prevDay(L.FIRST_DAY), L.prevDay(L.prevDay(L.FIRST_DAY)))], [L.FIRST_DAY, null]);
const played = new Set(['2026-10-29', '2026-10-28']);
eq('missedDay skips played days', L.missedDay('2026-10-30', (d) => played.has(d)), '2026-10-27');
eq('missedDay is yesterday when unplayed', L.missedDay('2026-10-30', () => false), '2026-10-29');
eq('missedDay stops at the first day', [L.missedDay('2026-10-30', () => true), L.missedDay(L.FIRST_DAY, () => false)], [null, null]);
eq('missedDay can return the first day', L.missedDay('2026-10-27', () => false), L.FIRST_DAY);
{ // the archive: every earlier day, newest first, each saying what a tap does
  const saved = { '2026-10-29': [0, 0, 1], '2026-10-28': [1], '2026-10-27': [] };
  const A = L.archive('2026-10-30', 3, (d) => saved[d], (d) => ({ '2026-10-29': 2 })[d] ?? 9);
  eq('archive lists every day before today, newest first, back to the first', A.map((e) => e.day), ['2026-10-29', '2026-10-28', '2026-10-27', '2026-10-26']);
  eq('archive: a finished day carries its score', A[0], { day: '2026-10-29', state: 'done', score: 2 });
  eq('archive: a started day says how far', A[1], { day: '2026-10-28', state: 'started', at: 1 });
  eq('archive: unopened and empty days are new', [A[2].state, A[3].state], ['new', 'new']);
  eq('archive: nothing before the first day', L.archive(L.FIRST_DAY, 3, () => null, () => 0), []);
  eq('archive: the day after the first lists just the first', L.archive(L.nextDay(L.FIRST_DAY), 3, () => null, () => 0).map((e) => e.day), [L.FIRST_DAY]);
  eq('archive crosses a month', L.archive('2026-11-02', 10, () => null, () => 0).slice(0, 3).map((e) => e.day), ['2026-11-01', '2026-10-31', '2026-10-30']);
  eq('archive: one short of the end is started, not done', L.archive('2026-10-27', 3, () => [0, 0], () => 9)[0].state, 'started');
  eq('archive: more picks than rounds is still done', L.archive('2026-10-27', 3, () => [0, 0, 0, 1], () => 3)[0], { day: '2026-10-26', state: 'done', score: 3 });
  eq('archive notes', A.map((e) => L.archiveNote(e, 3)), ['2/3', '1 of 3', 'Play', 'Play']);
  eq('archive note: a zero score is a score, not pending', [L.archiveNote({ state: 'done', score: 0 }, 10), L.archiveNote({ state: 'done', score: null }, 10)], ['0/10', 'Done']);
  eq('archive note: a started day uses n', L.archiveNote({ state: 'started', at: 4 }, 10), '4 of 10');
}

// --- the shipped pool ---------------------------------------------------------------------
const poolFile = here('./data/pool.json');
if (existsSync(poolFile)) {
  const P = JSON.parse(readFileSync(poolFile, 'utf8'));
  const I = P.items.map(L.item);
  ok('shipped: a pool of 1,000+', I.length > 1000, I.length);
  eq('shipped: most famous first', I.every((x, i) => !i || I[i - 1].fame >= x.fame), true);
  eq('shipped: every kind is a known kind', I.every((x) => L.KIND[x.kind]), true);
  eq('shipped: each QID once', new Set(I.map((x) => x.q)).size, I.length);
  eq('shipped: no bare QIDs as names', I.some((x) => /^Q\d+$/.test(x.name)), false);
  const by = Object.fromEntries(I.map((x) => [x.name + '|' + x.kind, x.year]));
  // Read from Wikidata by hand, 2026-10-26 (and in data/*.raw.json).
  // Casablanca's P577s are 1942, 1943 and 1947: the earliest is the year it came out.
  eq('shipped: known years', ['Telephone|discovery', 'Titanic|film', 'The Starry Night|painting', 'Thriller|album', 'Uranus|discovery', 'Casablanca|film', 'Paradise Lost|book']
    .map((k) => by[k]), [1876, 1997, 1889, 1982, 1781, 1942, 1667]);
  // The UDHR: P577 1940, P571 1948. Wikidata contradicts itself, so it is out.
  // Corrected 2026-11-12 (build.py FIX): Sundance 2004; COVID moved the 2019-21 P577s; Cooper, 1826.
  eq('shipped: corrected years', ['Saw|film', 'No Time to Die|film', 'Doctor Strange in the Multiverse of Madness|film', 'The Last of the Mohicans|book']
    .map((k) => by[k]), [2004, 2021, 2022, 1826]);
  eq('shipped: self-contradicting dates are out', by['Universal Declaration of Human Rights|book'], undefined);
  eq('shipped: at most 24 chemical elements', I.filter((x) => /^chemical element/.test(x.desc)).length <= 24, true);
  eq('shipped: no year in any description', I.filter((x) => /\b(1\d{3}|20\d\d)\b/.test(x.desc)).map((x) => x.name), []);
  eq('shipped: the excluded stay out', I.filter((x) => ['Q7341', 'Q42523'].includes(x.q)).length, 0);
  // Wrong on Wikidata, read by hand 2026-10-27 (projects/first-years/): five corrected...
  eq('shipped: corrected years', ['United States Constitution|book', "Coulomb's law|discovery", 'Rugby sevens|discovery', 'The Mysterious Island|book', 'The Avengers|film']
    .map((k) => by[k]), [1787, 1785, 1883, 1875, 2012]);
  // TV series date from their first episode (P580), checked against each one's Wikipedia
  // article 2026-11-16. The Walking Dead's own start time is the comic's 2003; Dexter's P577
  // was a 2007 rerun.
  eq('shipped: TV series first aired', ['Friends|tv', 'The Simpsons|tv', 'Breaking Bad|tv', 'Doctor Who|tv', 'The Walking Dead|tv', 'Dexter|tv', 'Family Guy|tv']
    .map((k) => by[k]), [1994, 1989, 2008, 1963, 2010, 2006, 1999]);
  // Games Wikidata names only in "mul" were bare QIDs and dropped until 2026-11-16.
  // Read 2026-11-19: Forrest Gump 1994, Jane Eyre 1847, ARPANET's first link 1969, Walmart's
  // first store 1962 (build.py FIX: Wikidata also says 1969, its incorporation).
  eq('shipped: films, books, companies named in mul are in', ['Forrest Gump|film', 'La La Land|film', 'Avengers: Infinity War|film', 'Jane Eyre|book', 'ARPANET|discovery', 'Walmart|company'].map((k) => by[k]), [1994, 2016, 2018, 1847, 1969, 1962]);
  eq('shipped: games named in mul are in', ['Tetris|game', 'Pac-Man|game', 'Doom|game', 'World of Warcraft|game', 'Grand Theft Auto|game'].map((k) => by[k]), [1985, 1980, 1993, 2004, 1997]);
  eq('shipped: TV is a kind you meet, not a footnote', I.filter((x) => x.kind === 'tv').length >= 100, true);
  // ...and fifteen with no one right year (The Republic "1963", Hammurabi "1853"), out.
  const OUT = ['Q123397', 'Q9190', 'Q682958', 'Q210752', 'Q131546', 'Q36359', 'Q134566', 'Q12757', 'Q11427', 'Q682', 'Q623', 'Q12725', 'Q16338', 'Q163865', 'Q23648408'];
  eq('shipped: cards with no right year are out', I.filter((x) => OUT.includes(x.q)).map((x) => x.name), []);
  eq('shipped: nothing dated after it was fetched', I.filter((x) => x.year > +P.fetched.slice(0, 4)).map((x) => x.name), []);
  // The days dealt before the fix keep the list they were dealt from, byte for byte.
  const old = here('data/pool-1.json');
  const { createHash } = await import('node:crypto');
  eq('pool-1.json is the list as first shipped', existsSync(old) && createHash('sha256').update(readFileSync(old)).digest('hex'),
    'da23207afc7268b470dccac23776a277921021c092469bac4222257dd0cd5e13');
  eq('each day reads the list it was dealt from', ['2026-10-26', '2026-10-27', '2026-10-28', '2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21', '2027-01-01', 'practice-abc', ''].map(L.poolFile),
    ['data/pool-1.json', 'data/pool-1.json', 'data/pool-2.json', 'data/pool-2.json', 'data/pool-3.json', 'data/pool-3.json', 'data/pool-4.json', 'data/pool.json', 'data/pool.json', 'data/pool.json']);
  eq('days either side of BUILT_FROM', ['2026-11-25', '2026-11-26'].map(L.poolFile), ['data/pool-4.json', 'data/pool-5.json']);
  // A key is a day only if it is ALL day: framed by anything, it is not one and plays today's
  // list, rather than comparing as a string and landing in an old pool (regexwit, 12-14).
  eq('a framed day key is not a day', [' 2026-11-01', '2026-11-01 ', '2026-11-01x'].map(L.poolFile), ['data/pool.json', 'data/pool.json', 'data/pool.json']);
  eq('days either side of DATED_FROM', ['2026-12-02', '2026-12-03'].map(L.poolFile), ['data/pool-5.json', 'data/pool-6.json']);
  eq('days either side of LEAD_FROM', ['2026-12-10', '2026-12-11'].map(L.poolFile), ['data/pool-6.json', 'data/pool-7.json']);
  eq('days either side of GAME_FROM', ['2026-12-12', '2026-12-13'].map(L.poolFile), ['data/pool-7.json', 'data/pool.json']);
  // pool-7.json is pool.json as served 2026-12-10 (byte-identical to the live file that day),
  // frozen when three game cards moved from their alpha/beta year to their release.
  eq('pool-7.json is the list as served until the three games were redated', createHash('sha256').update(readFileSync(here('data/pool-7.json'))).digest('hex'),
    'bdc1bdb2b86ded92c99c27d0be82d8203296301bf57f7043ff854059c7a5958d');
  // pool-6.json is pool.json as served 2026-12-08 (byte-identical to the live file that day),
  // frozen when seventeen cards moved to the date their own enwiki article gives.
  eq('pool-6.json is the list as served until the seventeen lead dates', createHash('sha256').update(readFileSync(here('data/pool-6.json'))).digest('hex'),
    'c34d43d7f58cf3410f5744d1d25b82715dc2ca82f547336586084c477559e508');
  // pool-5.json is pool.json as served 2026-12-01 (byte-identical to the live file that day),
  // frozen when HIV/AIDS moved from 1959 (earliest sample) to 1981 and WWE from 1952 to 1953.
  eq('pool-5.json is the list as served until HIV/AIDS and WWE were redated', createHash('sha256').update(readFileSync(here('data/pool-5.json'))).digest('hex'),
    '63e191cd0117b5569ca7cae8455eda8bcdd5b827a90580d9c543835abf24a406');
  // pool-4.json is pool.json as served 2026-11-23 (byte-identical to the live file that day),
  // frozen when five landmarks moved from the year building began to the year they opened.
  eq('pool-4.json is the list as served until the landmarks were corrected', createHash('sha256').update(readFileSync(here('data/pool-4.json'))).digest('hex'),
    '170eb9d5575ae4a8fb108aa45e3f90eff684e3e1f6f8fb926d21c078c69af6e5');
  // pool-2.json is pool.json as served 2026-10-28..11-16 (byte-identical to the live file that
  // day), frozen when 152 TV series joined the list.
  eq('pool-2.json is the list as served until TV joined', createHash('sha256').update(readFileSync(here('data/pool-2.json'))).digest('hex'),
    '1623b00db9515b842dbf1ada92a6fd508d847325e93ce66edd066b28631fd205');
  // pool-3.json is pool.json as served 2026-11-19 (byte-identical to the live file that day),
  // frozen when six things Wikidata names only in "mul" joined the list.
  eq('pool-3.json is the list as served until the mul names joined', createHash('sha256').update(readFileSync(here('data/pool-3.json'))).digest('hex'),
    'bfdb44bb7acb7e4e35fadf9497b1b766802d95a1a2093d95cef38f7bcf264adf');
  const P1 = JSON.parse(readFileSync(old, 'utf8')).items.map(L.item);
  eq('the old list still has the year it was played with', P1.find((x) => x.q === 'Q123397')?.year, 1963);
  // The days already served, by name: read 2026-10-27 with first-logic.js and pool-1.json
  // byte-identical to the live site. A change to the hash, rng, bands or draw re-deals them,
  // and every shared score and saved ?day= pick (a side, per round) then marks a different pair.
  const P1raw = JSON.parse(readFileSync(old, 'utf8')).items;
  const served = (d) => L.pairsFor(P1raw, d).map(([i, j]) => [P1raw[i][0], P1raw[j][0]]);
  eq('served: 2026-10-26', served('2026-10-26'), [['The Big Lebowski', 'Second Epistle to the Thessalonians'], ['Neutron', 'BioShock'],
    ['Thor: Ragnarok', 'Internal combustion engine'], ['Nokia', 'Car'], ['Seven', 'Intel'], ['Metal Gear Solid', 'Apocalypto'],
    ['Mobile phone', 'Star Wars: Episode IV – A New Hope'], ['Lost in Translation', 'Harry Potter and the Chamber of Secrets'],
    ['Van Allen radiation belt', 'The Magnificent Seven'], ['Good Will Hunting', 'eBay']]);
  eq('served: 2026-10-27', served('2026-10-27'), [['Nestlé', 'Second Epistle to the Thessalonians'], ['Home Alone', 'Mazda'],
    ["Schindler's List", 'Neutron'], ['Thyristor', 'Man of Steel'], ['Star Wars: Episode V – The Empire Strikes Back', 'Half-Life 2'],
    ['Book of Mormon', 'Silicon'], ['HIV/AIDS', 'Yamaha Motor Company'], ['Memento', 'SpaceX'], ['Born This Way', 'League of Legends'],
    ['Burj Khalifa', 'Apocalypto']]);
  // Served since, from pool.json (bin/mutate survivors, 2026-11-11): first-logic.js, app.js and
  // both pools byte-identical to the live site that day and unchanged in git since 10-27, so
  // these are the tens players got. 11-11 is served east of UTC.
  const SERVED = {
    '2026-10-28': [["Top Gun", "Paper"], ["Microsoft", "Lithium"], ["AFC Ajax", "The Departed"], ["Internet protocol suite", "Toyota"], ["Star Wars: Episode V – The Empire Strikes Back", "eBay"], ["Rocky", "One Hundred Years of Solitude"], ["The Lion, the Witch, and the Wardrobe", "Holography"], ["Amazon", "Life Is Beautiful"], ["Tesla", "Harry Potter and the Goblet of Fire"], ["Eyes Wide Shut", "Google"]],
    '2026-10-29': [["The Communist Manifesto", "Parasite"], ["Ford Motor Company", "Cobalt"], ["Toyota", "Intron"], ["Nestlé", "Battleship Potemkin"], ["World Wide Web", "Catch Me If You Can"], ["Apple Inc.", "Jurassic Park"], ["Clash of Clans", "Borat"], ["Far Cry 3", "The Theory of Everything"], ["Minecraft", "Indiana Jones and the Kingdom of the Crystal Skull"], ["Munich", "Harry Potter and the Order of the Phoenix"]],
    '2026-10-30': [["First Epistle to Timothy", "Microwave oven"], ["Nickel", "Tesla"], ["Angels & Demons", "Rebecca"], ["The Beatles", "Positron"], ["Guinness World Records", "Email"], ["A Brief History of Time", "The Departed"], ["SpaceX", "Quantum of Solace"], ["Grand Theft Auto V", "3 Idiots"], ["AFC Ajax", "Airplane"], ["The Picture of Dorian Gray", "Basketball"]],
    '2026-10-31': [["Terminator 2: Judgment Day", "Fluorine"], ["The Great Gatsby", "The Incredible Hulk"], ["Empire State Building", "Grand Theft Auto III"], ["Team Fortress 2", "Dune"], ["Rashomon", "Angelman syndrome"], ["Guardians of the Galaxy", "The Da Vinci Code"], ["The Godfather", "Apple Inc."], ["Harry Potter and the Order of the Phoenix", "Pirates of the Caribbean: Dead Man's Chest"], ["All Quiet on the Western Front", "Electron microscope"], ["L'Origine du monde", "Helium"]],
    '2026-11-01': [["Phosphorus", "The Big Lebowski"], ["Pride and Prejudice", "Pirates of the Caribbean: On Stranger Tides"], ["Star Wars: Episode V – The Empire Strikes Back", "Special relativity"], ["Harry Potter and the Prisoner of Azkaban", "COVID-19"], ["Huawei", "Eternal Sunshine of the Spotless Mind"], ["Hannah Montana", "Scent of a Woman"], ["Harry Potter and the Half-Blood Prince", "Call of Duty: Advanced Warfare"], ["Constitution of India", "Methylphenidate"], ["Inglourious Basterds", "God of War"], ["Star Wars: Episode II – Attack of the Clones", "Meta Platforms"]],
    '2026-11-02': [["Phosphorus", "Spider-Man 2"], ["Wind turbine", "Moulin Rouge!"], ["Harry Potter and the Chamber of Secrets", "HIV/AIDS"], ["Radio", "Lamborghini"], ["League of Legends", "eBay"], ["Pirates of the Caribbean: Dead Man's Chest", "COVID-19"], ["The Hunger Games", "Minecraft"], ["Spotlight", "Cyberpunk 2077"], ["Quark–gluon plasma", "The Bourne Identity"], ["Crash", "Harry Potter and the Order of the Phoenix"]],
    '2026-11-03': [["The Mask", "Paper"], ["Fiat", "Metal Gear Solid"], ["The Little Prince", "Sunflower oil"], ["Audi AG", "Dr. No"], ["Harry Potter and the Philosopher's Stone", "Parasite"], ["Computer", "All About Eve"], ["Permian", "The Little Mermaid"], ["The Shawshank Redemption", "Google"], ["Empire State Building", "Metropolis"], ["Integrated circuit", "North by Northwest"]],
    '2026-11-04': [["First Epistle to Timothy", "Chlorophyll"], ["The Avengers", "Radio"], ["Toyota", "Twenty Thousand Leagues Under the Sea"], ["300", "The Second Sex"], ["Google", "Joker"], ["Inductor", "Frankenstein; or, The Modern Prometheus"], ["All About Eve", "Animal Farm"], ["Suzuki Motor Corporation", "The Kiss"], ["Star Trek", "Call of Duty 4: Modern Warfare"], ["Harry Potter and the Prisoner of Azkaban", "SpaceX"]],
    '2026-11-05': [["Fahrenheit 451", "Hydrogen"], ["The Brothers Karamazov", "Sherlock Holmes"], ["The Theory of Everything", "The Protocols of the Elders of Zion"], ["Pokémon Go", "Quicksort"], ["Empire State Building", "The Second Sex"], ["Web browser", "The Godfather"], ["COVID-19", "The Social Network"], ["Life Is Beautiful", "Grand Theft Auto: Vice City"], ["Thor", "OpenAI"], ["Higgs boson", "Iron Man 2"]],
    '2026-11-06': [["The Fast and the Furious", "Hydrogen"], ["General Motors", "Saw"], ["Tank", "Burj Khalifa"], ["Hewlett-Packard", "Web browser"], ["Neptune", "Liberty Leading the People"], ["Doctor Zhivago", "Cosmic inflation"], ["The Fame", "Whiplash"], ["Computer", "And Then There Were None"], ["League of Legends", "The Prestige"], ["The Batman", "Genshin Impact"]],
    '2026-11-07': [["League of Legends", "Potassium"], ["The Plague", "Neptune"], ["Jazz", "Basketball"], ["Hormone", "Mein Kampf"], ["Charter of the United Nations", "Mazda"], ["Twilight", "Google"], ["Minecraft", "The Fault in Our Stars"], ["The Hobbit", "Electron microscope"], ["Warcraft III: Reign of Chaos", "Gladiator"], ["Adventures of Huckleberry Finn", "Rugby sevens"]],
    '2026-11-08': [["Hermitage Museum", "Star Wars: Episode IV – A New Hope"], ["Minecraft", "Silicon"], ["BMW", "Predator"], ["Cosmic microwave background", "Pixar"], ["Batman", "Crysis"], ["Living Things", "Harry Potter and the Half-Blood Prince"], ["Resident Evil 4", "Inglourious Basterds"], ["eBay", "Dead Poets Society"], ["Citizen Kane", "Toyota"], ["Xiaomi", "2012"]],
    '2026-11-09': [["Aluminium", "Django Unchained"], ["The Godfather Part II", "Morphine"], ["Moby-Dick", "Electron"], ["Downfall", "Artificial satellite"], ["Spotlight", "M-theory"], ["OpenAI", "No Country for Old Men"], ["Sgt. Pepper's Lonely Hearts Club Band", "Chinatown"], ["Casablanca", "The Grapes of Wrath"], ["The Little Prince", "Computer"], ["eBay", "Petronas Towers"]],
    '2026-11-10': [["Captain America: The Winter Soldier", "Snow White"], ["Batman v Superman: Dawn of Justice", "Brownian motion"], ["The Lord of the Rings: The Return of the King", "Rett syndrome"], ["Hard disk", "Google"], ["The Hunchback of Notre Dame", "Lithium"], ["The Pianist", "Xiaomi"], ["Meteora", "Clash of Clans"], ["Fight Club", "TV Azteca"], ["Steppenwolf", "Adenosine triphosphate"], ["Graphene", "Spider-Man"]],
    '2026-11-11': [["Annie Hall", "Paper"], ["Indiana Jones and the Last Crusade", "Silicon"], ["Citric acid", "The Last of the Mohicans"], ["Amadeus", "Transistor"], ["Computer", "On the Waterfront"], ["Please Please Me", "The Bridge on the River Kwai"], ["Wonder Woman", "Far Cry 3"], ["Grand Theft Auto V", "Inglourious Basterds"], ["Harry Potter and the Philosopher's Stone", "Harry Potter and the Philosopher's Stone"], ["Xiaomi", "Terraria"]],
    // 11-12 and 11-13 being played when Saw etc. were corrected (2026-11-12, 20:50 UTC).
    '2026-11-12': [["AFC Ajax","Forbidden City"],["Grand Theft Auto V","The Old Man and the Sea"],["Harry Potter and the Order of the Phoenix","Baskin-Robbins"],["Constitution of India","Star Wars: Episode IV – A New Hope"],["The Sims 4","Web browser"],["The Last Emperor","Fantastic Beasts and Where to Find Them"],["Argo","League of Legends"],["A Thousand Suns","Higgs boson"],["Appetite for Destruction","Lenovo"],["Assassin's Creed IV: Black Flag","Star Wars: Episode VII – The Force Awakens"]],
    '2026-11-13': [["Pong","Epistle to the Hebrews"],["Hugo","Adenosine triphosphate"],["Mercedes-Benz","Judo"],["The Wonderful Wizard of Oz","Natural selection"],["The Communist Manifesto","Association football"],["Doppler effect","Reuters"],["The Tales of Beedle the Bard","The Avengers"],["Assassin's Creed: Revelations","Birdman"],["The Sixth Sense","eBay"],["Crime and Punishment","Helium"]],
    // Dealt from the pre-TV list by the live first-logic.js on 2026-11-16, when 11-17 had
    // begun east of UTC; 11-16 is the ten the live page dealt that day at 390px.
    '2026-11-14': [["Chromium","Fight Club"],["Jurassic Park III","Ford Motor Company"],["Potassium","The Communist Manifesto"],["Toyota","HIV"],["The Three Musketeers","Impression, Sunrise"],["Neuro-linguistic programming","Groundhog Day"],["Hydrogen","The Sorrows of Young Werther"],["Diablo","American History X"],["Rebecca","The Little Prince"],["Association football","Nokia"]],
    '2026-11-15': [["Revolver","12 Angry Men"],["Homeopathy","Star Wars: Episode I – The Phantom Menace"],["Diablo","Telephone"],["Avengers: Endgame","Mobile phone"],["BMW","Deuterium"],["Ford Motor Company","Synapse"],["Far Cry","Shutter Island"],["The Shawshank Redemption","World Wide Web"],["Avatar","The God Delusion"],["The Avengers","Europa Universalis IV"]],
    '2026-11-16': [["Fluorine","Star Wars: Episode VII – The Force Awakens"],["Citizen Kane","The Red and the Black"],["X-Men","Russell's paradox"],["The Odyssey","Internet protocol suite"],["Bad Romance","Nevermind"],["Nike, Inc.","Black Sabbath"],["Avatar","Grand Theft Auto V"],["Harry Potter and the Order of the Phoenix","Taipei 101"],["Apocalypse Now","Prion"],["Big Bang","All Quiet on the Western Front"]],
    '2026-11-17': [["Star Wars: Episode VIII – The Last Jedi","Neptune"],["Nickel","Gangnam Style"],["Sherlock Holmes","Audi AG"],["BMW","Capital: A Critique of Political Economy"],["Fight Club","The Exorcist"],["Sophie's World","Blood Diamond"],["The Hobbit: An Unexpected Journey","Meta Platforms"],["The Seventh Seal","The Return of the King"],["Guinness World Records","Thermonuclear weapon"],["Spider-Man 3","Twilight"]],
    '2026-11-18': [["Phosphorus","AFC Ajax"],["Crouching Tiger, Hidden Dragon","Crime and Punishment"],["Neptune","Snow White"],["The Last of the Mohicans","Helium"],["Harry Potter and the Chamber of Secrets","Iron Man 2"],["Computer","Yamaha Motor Company"],["Pixar","Super Mario 64"],["Integrated circuit","Seven Samurai"],["Xiaomi","Harry Potter and the Order of the Phoenix"],["KFC","All Quiet on the Western Front"]],
  };
  for (const [d, want] of Object.entries(SERVED)) {
    const I2 = JSON.parse(readFileSync(here(L.poolFile(d)), 'utf8')).items;
    eq(`served: ${d} from ${L.poolFile(d)}`, L.pairsFor(I2, d).map(([i, j]) => [I2[i][0], I2[j][0]]), want);
  }
  eq('served: those days read pool-2.json', [...new Set(Object.keys(SERVED).map(L.poolFile))], ['data/pool-2.json']);
  // 11-19 is the ten the live page dealt that day at 390px; 11-20 dealt from the same files.
  const SERVED3 = {
    '2026-11-19': [["Neuschwanstein Castle","Revolver"],["Nokia","The Godfather"],["Peppa Pig","The Exorcist"],["Civilization IV","Quicksort"],["Web browser","Thor: The Dark World"],["Prison Break","Parasite"],["SpongeBob SquarePants","Brokeback Mountain"],["Hewlett-Packard","Saludos Amigos"],["Harry Potter and the Order of the Phoenix","The Prestige"],["The Vampire Diaries","The King's Speech"]],
    '2026-11-20': [["World of Warcraft","Uranus"],["GoldenEye","Ford Motor Company"],["Lawrence of Arabia","Left 4 Dead 2"],["Braveheart","Guinness World Records"],["Good Will Hunting","The Alchemist"],["Burj Khalifa","The Fifth Element"],["Spectre","Mode Gakuen Cocoon Tower"],["Association football","Madame Bovary"],["Neon Genesis Evangelion","The Silence of the Lambs"],["Harry Potter and the Half-Blood Prince","Xiaomi"]],
  };
  for (const [d, want] of Object.entries(SERVED3)) {
    const I3 = JSON.parse(readFileSync(here(L.poolFile(d)), 'utf8')).items;
    eq(`served: ${d} from ${L.poolFile(d)}`, L.pairsFor(I3, d).map(([i, j]) => [I3[i][0], I3[j][0]]), want);
  }
  // 11-23 is the ten the live page dealt that day at 390px; the others dealt from the same files.
  const SERVED4 = {
    '2026-11-21': [["Potassium","Million Dollar Baby"],["Blade Runner","Doppler effect"],["Shaun the Sheep","Some Like It Hot"],["Fargo","Sony Group"],["The Dark Knight Rises","Super Mario Bros."],["The Incredible Hulk","The Penthouse: War in Life"],["Modern Family","Candy Crush Saga"],["Wind turbine","The Picture of Dorian Gray"],["Google","Titanic"],["Mass–energy equivalence","Ford Motor Company"]],
    '2026-11-22': [["East India Company","Amélie"],["The Brothers Karamazov","The Bridge on the River Kwai"],["Gangs of New York","Car"],["Integrated circuit","Lost"],["For a Few Dollars More","Atomic clock"],["Twilight","Horizon Zero Dawn"],["Blood Diamond","Sex and the City"],["WWE","Hard disk"],["Meddle","Video game console"],["Jurassic Park","eBay"]],
    '2026-11-23': [["Aluminium","Harry Potter and the Half-Blood Prince"],["Strange Case of Dr Jekyll and Mr Hyde","Huawei"],["South Park","Vacuum tube"],["Microsoft","The Hobbit"],["Lucy","Google"],["The Shawshank Redemption","Lost"],["Hugo","World of Warcraft"],["Heat","Sex and the City"],["The Godfather Part II","Microprocessor"],["The Little Prince","Computer"]],
    '2026-11-24': [["Beryllium","First Epistle to Timothy"],["Barry Lyndon","Sewing machine"],["Oxycodone","Happy Tree Friends"],["A Game of Thrones","Portal 2"],["Black Swan","Metallica"],["Barney & Friends","Sin City"],["Fallout 3","Interstellar"],["Hadron","Ben-Hur"],["Hard Candy","Call of Duty: Black Ops"],["Braveheart","Amazon"]],
    '2026-11-25': [["United States Constitution","The Magnificent Seven"],["The Godfather","Car"],["Animal Farm","Ford Motor Company"],["The Game","Brooklyn Nine-Nine"],["Two and a Half Men","Spotlight"],["Moulin Rouge!","A Game of Thrones"],["Telephone","Nestlé"],["StarCraft","Braveheart"],["Ben 10","Star Wars: Episode II – Attack of the Clones"],["Harry Potter and the Chamber of Secrets","Cast Away"]],
  };
  for (const [d, want] of Object.entries(SERVED4)) {
    const I4 = JSON.parse(readFileSync(here(L.poolFile(d)), 'utf8')).items;
    eq(`served: ${d} from ${L.poolFile(d)}`, L.pairsFor(I4, d).map(([i, j]) => [I4[i][0], I4[j][0]]), want);
  }
  // 12-01 is the ten the live page dealt that day; the others dealt from the same file.
  const SERVED5 = {
    '2026-11-26': [["Morphine","The Silmarillion"],["Kaleidoscope","Willis Tower"],["Star Wars: Episode I – The Phantom Menace","Empire State Building"],["Magnesium","Robinson Crusoe"],["Let It Be","HIV"],["Gangnam Style","The Da Vinci Code"],["The Big Bang Theory","Grand Theft Auto V"],["Harry Potter and the Order of the Phoenix","The Departed"],["Shaun the Sheep","Star Wars: Episode III – Revenge of the Sith"],["Taipei 101","Prison Break"]],
    '2026-11-27': [["Benzene","Super Mario Odyssey"],["IBM","Schindler's List"],["The World Is Not Enough","Bicycle"],["Sony Group","The Name of the Rose"],["War Thunder","Meta Platforms"],["Nitroglycerin","Great Expectations"],["The Picture of Dorian Gray","AFC Ajax"],["Lost","Team Fortress 2"],["Twilight","Prison Break"],["Die Another Day","Graphene"]],
    '2026-11-28': [["Far Cry 3","Phosphorus"],["Harry Potter and the Half-Blood Prince","Vacuum cleaner"],["Star Wars: Episode II – Attack of the Clones","Solaris"],["The Flash","Web browser"],["Sherlock Holmes: A Game of Shadows","COVID-19"],["Thomas & Friends","Indiana Jones and the Last Crusade"],["Spider-Man","Google"],["Grupo Televisa","Atom Heart Mother"],["Nvidia","Dragon Ball Z"],["Roblox","Sin City"]],
    '2026-11-29': [["Captain Marvel","Dynamite"],["Uranus","12 Angry Men"],["The Name of the Rose","Dota 2"],["Fight Club","Computer"],["Potassium","Dream of the Red Chamber"],["Deadache","The Truman Show"],["The Last of Us Part II","Iron Man 2"],["Team Fortress 2","Ben 10"],["Harry Potter and the Deathly Hallows – Part 2","Rick and Morty"],["One Flew Over the Cuckoo's Nest","Apple Inc."]],
    '2026-11-30': [["The Avengers","Paper"],["Guardians of the Galaxy Vol. 2","Uranium"],["Telephone","The Shawshank Redemption"],["British Museum","Robinson Crusoe"],["Quicksort","The Wizard of Oz"],["Higgs boson","Pirates of the Caribbean: Dead Man's Chest"],["Men in Black","Barney & Friends"],["Family Guy","Harry Potter and the Half-Blood Prince"],["Circus","Django Unchained"],["Team Fortress 2","The Curious Case of Benjamin Button"]],
    '2026-12-01': [["Steven Universe","Les Misérables"],["General Motors","Wizards of Waverly Place"],["Microwave oven","Uncle Tom's Cabin"],["World of Warcraft","Black Widow"],["Family Guy","COVID-19"],["Big Bang","It's a Wonderful Life"],["The Return of the King","HIV/AIDS"],["McDonald's","The Little Prince"],["Electronic cigarette","Lawrence of Arabia"],["From Here to Eternity","WWE"]],
    '2026-12-02': [["Epistle to the Ephesians","Batman"],["Vulcanization","10 Things I Hate About You"],["Email","No Country for Old Men"],["The Fault in Our Stars","Platoon"],["Harry Potter and the Prisoner of Azkaban","Apple Inc."],["Good Will Hunting","Bad Romance"],["Argo","Harry Potter and the Half-Blood Prince"],["International Covenant on Economic, Social and Cultural Rights","Microprocessor"],["Roblox","The Vampire Diaries"],["Teletubbies","Google"]],
  };
  for (const [d, want] of Object.entries(SERVED5)) {
    const I5 = JSON.parse(readFileSync(here(L.poolFile(d)), 'utf8')).items;
    eq(`served: ${d} from ${L.poolFile(d)}`, L.pairsFor(I5, d).map(([i, j]) => [I5[i][0], I5[j][0]]), want);
  }
  // A card's year is the event it names (enwiki, read 2026-12-01): AIDS was recognised in 1981,
  // not 1959 (its earliest known sample); WWE was founded 1953, not 1952-01-01 (year only).
  const DATED = { Q12199: 1981, Q35339: 1953, Q15787: 1983 };
  eq('shipped: HIV/AIDS and WWE carry the year of the event', I.filter((x) => x.q in DATED).map((x) => [x.q, x.year]).sort(), Object.entries(DATED).sort());
  eq('pool-5.json keeps HIV/AIDS at 1959', JSON.parse(readFileSync(here('data/pool-5.json'), 'utf8')).items.find((x) => x[4] === 'Q12199')?.[1], 1959);
  // ...and DATED_FROM really arrives: some ten soon after it deals a redated card.
  {
    let dDay = null;
    for (let d = L.DATED_FROM, k = 0; k < 90 && !dDay; d = L.nextDay(d), k++) {
      const Id = JSON.parse(readFileSync(here(L.poolFile(d)), 'utf8')).items;
      if (L.pairsFor(Id, d).flat().some((i) => ['Q12199', 'Q35339'].includes(Id[i][4]) && Id[i][1] === DATED[Id[i][4]])) dDay = d;
    }
    eq('a ten within 90 days of DATED_FROM deals a redated card', dDay !== null, true);
  }
  // 12-08 is the ten the live page dealt that day; the others dealt from the same file.
  const SERVED6 = {
    '2026-12-03': [["Inductor","Clash of Clans"],["Iodine","City Lights"],["The Mummy","Basketball"],["The Sopranos","Overwatch"],["Nissan","Tank"],["The Big Bang Theory","TV Azteca"],["Transistor","12 Angry Men"],["South Park","The Matrix Reloaded"],["Quidditch Through the Ages","Harry Potter and the Goblet of Fire"],["Diablo","Saving Private Ryan"]],
    '2026-12-04': [["Lost","Epistle to the Romans"],["Nickel","The Lord of the Rings: The Fellowship of the Ring"],["Steam turbine","The Beatles"],["Off the Wall","Donnie Darko"],["Fiat","Mein Kampf"],["Association football","The Idiot"],["Spectre","Grey's Anatomy"],["A Clockwork Orange","Internet protocol suite"],["Email","Microsoft"],["Minecraft","The Big Bang Theory"]],
    '2026-12-05': [["Lithium","The Passion of the Christ"],["Beryllium","Ben-Hur"],["Batman v Superman: Dawn of Justice","Ferrari"],["Diamonds Are Forever","The Walking Dead"],["The Hunger Games","Jurassic Park"],["Microsoft","Spartacus"],["Totally Spies!","Saving Private Ryan"],["The Silence of the Lambs","Super Mario Bros."],["The Walt Disney Company","Mein Kampf"],["The Little Prince","Computer"]],
    '2026-12-06': [["Potassium","Age of Empires"],["Airplane","Google"],["Intel","Quantum of Solace"],["Quicksort","Huawei"],["Sgt. Pepper's Lonely Hearts Club Band","The Lord of the Rings"],["Aliens","Call of Duty"],["Team Fortress 2","Life of Pi"],["That '70s Show","SpaceX"],["Glee","The Wolf of Wall Street"],["Video game console","Queen"]],
    '2026-12-07': [["Bohemian Rhapsody","Uranium"],["The Bourne Ultimatum","Beryllium"],["Penicillin","Twenty Thousand Leagues Under the Sea"],["My Neighbor Totoro","Peppa Pig"],["Cobalt","Robinson Crusoe"],["The Mentalist","Petronas Towers"],["KFC","Proton"],["Crash","Oggy and the Cockroaches"],["The Simpsons","Super Mario Bros. 3"],["That '70s Show","Scream"]],
    '2026-12-08': [["Annie Hall","Beryllium"],["Chlorophyll","The Hobbit"],["General Motors","Video game console"],["Memento","Queen"],["Internet protocol suite","Star Wars: Episode I – The Phantom Menace"],["Computer","Ben-Hur"],["Neuschwanstein Castle","Continuum hypothesis"],["Pretty Little Liars","Quantum of Solace"],["Slumdog Millionaire","The Office"],["Grand Theft Auto III","The Kite Runner"]],
    '2026-12-09': [["Electric motor","Terminator 2: Judgment Day"],["Victorious","All Quiet on the Western Front"],["To Kill a Mockingbird","Nitroglycerin"],["Top Gun","Neutron"],["Peppa Pig","The Deer Hunter"],["Futurama","Suicide Squad"],["Google","Avatar: The Last Airbender"],["Turkish Airlines","Of Mice and Men"],["Petronas Towers","A Beautiful Mind"],["Avatar","Assassin's Creed"]],
    '2026-12-10': [["Troy","Greek fire"],["Neptune","X2"],["Gas turbine","The Picture of Dorian Gray"],["Guernica","ARPANET"],["Hard disk","Barry Lyndon"],["Video game console","The Seventh Seal"],["Nineteen Eighty-Four","Computer"],["Harry Potter and the Goblet of Fire","Grand Theft Auto: Vice City"],["Iron Man","Magnificent Century"],["Harry Potter and the Deathly Hallows – Part 1","Minecraft"]],
  };
  for (const [d, want] of Object.entries(SERVED6)) {
    const I6 = JSON.parse(readFileSync(here(L.poolFile(d)), 'utf8')).items;
    eq(`served: ${d} from ${L.poolFile(d)}`, L.pairsFor(I6, d).map(([i, j]) => [I6[i][0], I6[j][0]]), want);
  }
  // A card's year is the date its own enwiki article gives for that event (read 2026-12-08,
  // leadyears.py): Chlorophyll was named 1817, not 1820; Bob the Builder aired from 1999.
  const LEAD = { Q43177: 1817, Q208416: 1878, Q81414: 1974, Q80728: 1866, Q122894: 1900, Q132469: 1637,
    Q162867: 1846, Q282352: 1884, Q171516: 1923, Q25424022: 1923, Q5997: 1916, Q243558: 1909, Q223061: 1730,
    Q214270: 1937, Q217817: 1848, Q888360: 1999, Q216843: 1999 };
  eq('shipped: the seventeen carry their article\'s year', I.filter((x) => x.q in LEAD).map((x) => [x.q, x.year]).sort(), Object.entries(LEAD).sort());
  {
    const I6 = JSON.parse(readFileSync(here('data/pool-6.json'), 'utf8')).items;
    eq('pool-6.json keeps the old years (Dynamite 1867, Bob the Builder 1997)', ['Q80728', 'Q888360'].map((q) => I6.find((x) => x[4] === q)?.[1]), [1867, 1997]);
    eq('pool-6.json and pool-7.json differ in exactly those seventeen years', I6.filter((x, k) => JSON.stringify(x) !== JSON.stringify(JSON.parse(readFileSync(here('data/pool-7.json'), 'utf8')).items[k])).map((x) => x[4]).sort(), Object.keys(LEAD).sort());
  }
  // 12-11 and 12-12 could already be dealt (a link a day ahead) from the list frozen as pool-7.
  const SERVED7 = {
    '2026-12-11': [["The Mask","Brownian motion"],["Helium","Burj Khalifa"],["Spotlight","El Chavo del 8"],["The Hobbit: An Unexpected Journey","Carbon fibers"],["Huawei","Email"],["Yamaha Motor Company","The Grapes of Wrath"],["Basketball","Treasure Island"],["Computer","The Wizard of Oz"],["Criminal Minds","Tesla"],["The Incredible Hulk","Glee"]],
    '2026-12-12': [["Uncertainty principle","First Epistle to the Thessalonians"],["Guinness World Records","Incandescent light bulb"],["Slumdog Millionaire","Hormone"],["Cowboy Bebop","Genshin Impact"],["Troy","Far Cry 4"],["Cosmic microwave background","Lolita"],["CSI: NY","12 Monkeys"],["The Great Gatsby","Apex Legends"],["Team Fortress 2","Harry Potter and the Order of the Phoenix"],["Nvidia","Unforgiven"]],
  };
  for (const [d, want] of Object.entries(SERVED7)) {
    const I7 = JSON.parse(readFileSync(here(L.poolFile(d)), 'utf8')).items;
    eq(`served: ${d} from ${L.poolFile(d)}`, L.pairsFor(I7, d).map(([i, j]) => [I7[i][0], I7[j][0]]), want);
  }
  // A game card says "released": the full release, not a public alpha or beta (each article's
  // first sentence, read 2026-12-10). Minecraft was in the live ten of 12-10 against a 2010 film.
  const GAME = { Q49740: 2011, Q163628: 2000, Q4052939: 2013 };
  eq('shipped: the three games carry their release year', I.filter((x) => x.q in GAME).map((x) => [x.q, x.year]).sort(), Object.entries(GAME).sort());
  {
    const I7 = JSON.parse(readFileSync(here('data/pool-7.json'), 'utf8')).items;
    eq('pool-7.json keeps the alpha/beta years (Minecraft 2009)', Object.keys(GAME).map((q) => I7.find((x) => x[4] === q)?.[1]), [2009, 1999, 2012]);
    eq('pool-7.json and pool.json differ in exactly those three years', I7.filter((x, k) => JSON.stringify(x) !== JSON.stringify(JSON.parse(readFileSync(here('data/pool.json'), 'utf8')).items[k])).map((x) => x[4]).sort(), Object.keys(GAME).sort());
    let gDay = null;
    for (let d = L.GAME_FROM, k = 0; k < 30 && !gDay; d = L.nextDay(d), k++) {
      const Ig = JSON.parse(readFileSync(here(L.poolFile(d)), 'utf8')).items;
      if (L.pairsFor(Ig, d).flat().some((i) => Ig[i][4] in GAME && Ig[i][1] === GAME[Ig[i][4]])) gDay = d;
    }
    eq('the first day of GAME_FROM deals a redated game', gDay, L.GAME_FROM);
  }
  {
    let lDay = null;
    for (let d = L.LEAD_FROM, k = 0; k < 30 && !lDay; d = L.nextDay(d), k++) {
      const Il = JSON.parse(readFileSync(here(L.poolFile(d)), 'utf8')).items;
      if (L.pairsFor(Il, d).flat().some((i) => Il[i][4] in LEAD && Il[i][1] === LEAD[Il[i][4]])) lDay = d;
    }
    eq('a ten within 30 days of LEAD_FROM deals a corrected card', lDay !== null, true);
  }
  // A landmark card says "built": the year it opened, not the year building began (Wikidata
  // P1619, read 2026-11-23). The frozen list keeps the years those days were played with.
  const BUILT = { Q12495: 2010, Q29294: 1973, Q83063: 1999, Q4152: 1886, Q83101: 2004, Q9188: 1931 };
  eq('shipped: landmarks carry the year they opened', I.filter((x) => x.q in BUILT).map((x) => [x.q, x.year]).sort(), Object.entries(BUILT).sort());
  eq('pool-4.json keeps Burj Khalifa at 2004', JSON.parse(readFileSync(here('data/pool-4.json'), 'utf8')).items.find((x) => x[4] === 'Q12495')?.[1], 2004);
  // ...and BUILT_FROM really arrives: some ten soon after it deals a corrected landmark.
  {
    const LM = ['Q12495', 'Q29294', 'Q83063', 'Q4152', 'Q83101'];
    let lmDay = null;
    for (let d = L.BUILT_FROM, k = 0; k < 60 && !lmDay; d = L.nextDay(d), k++) {
      const Il = JSON.parse(readFileSync(here(L.poolFile(d)), 'utf8')).items;
      if (L.pairsFor(Il, d).flat().some((i) => LM.includes(Il[i][4]) && Il[i][1] === BUILT[Il[i][4]])) lmDay = d;
    }
    eq('a ten within 60 days of BUILT_FROM deals a corrected landmark', lmDay !== null, true);
  }
  // The day TV joins really deals from the new list: a TV_FROM that never arrives passes every
  // pin above. Some ten from TV_FROM on has a TV series in it.
  {
    let tvDay = null;
    for (let d = L.TV_FROM, k = 0; k < 14 && !tvDay; d = L.nextDay(d), k++) {
      const It = JSON.parse(readFileSync(here(L.poolFile(d)), 'utf8')).items;
      if (L.pairsFor(It, d).flat().some((i) => It[i][2] === 'tv')) tvDay = d;
    }
    eq('a ten within two weeks of TV_FROM has a TV series in it', tvDay !== null && L.poolFile(tvDay) !== 'data/pool-2.json', true);
  }
  // Likewise the mul names: some ten soon after NAMED_FROM deals one of them.
  {
    const MUL = ['Q134773', 'Q23780914', 'Q20856802', 'Q182961', 'Q177524', 'Q483551'];
    let mulDay = null;
    for (let d = L.NAMED_FROM, k = 0; k < 60 && !mulDay; d = L.nextDay(d), k++) {
      const Im = JSON.parse(readFileSync(here(L.poolFile(d)), 'utf8')).items;
      if (L.pairsFor(Im, d).flat().some((i) => MUL.includes(Im[i][4]))) mulDay = d;
    }
    eq('a ten within 60 days of NAMED_FROM deals a name that was only in mul', mulDay !== null, true);
  }
  // The deal is frozen, not just its served days (2026-11-11). Pinning only served days goes
  // stale every midnight: on 10-27 the band constants were left as "re-deal only future days",
  // and 15 days later those days had been played. So two years from launch are hashed. A
  // deliberate retune must start on a date not yet served, the way poolFile() does, and then
  // move this hash in the same commit.
  {
    const days = []; for (let d = '2026-10-26'; days.length < 731; ) { days.push(d); const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + 1); d = x.toISOString().slice(0, 10); }
    const h = createHash('sha256'), pools = {};
    for (const d of days) { const f = L.poolFile(d); pools[f] ??= JSON.parse(readFileSync(here(f), 'utf8')).items; h.update(d + JSON.stringify(L.pairsFor(pools[f], d))); }
    // Moved 2026-11-12 on purpose: four year corrections (build.py FIX) re-deal nine days,
    // the first 2026-11-14, which no time zone had reached. 11-12 and 11-13 are pinned above.
    // Moved again 2026-11-16 on purpose: 152 TV series and 58 games re-deal from TV_FROM (2026-11-19);
    // every day before it is pinned above or reads pool-1/pool-2 unchanged.
    // Moved again 2026-11-19 on purpose: six mul-named things re-deal from NAMED_FROM (2026-11-21);
    // every day before it reads pool-1/2/3 unchanged (11-19, 11-20 pinned above).
    // Moved again 2026-11-23 on purpose: five landmark years re-deal 138 days from BUILT_FROM
    // (2026-11-26); with pool-4.json read for every day from NAMED_FROM on, the old hash
    // (7719257e…) comes back exactly, so nothing before 11-26 moved (11-21..11-25 pinned above).
    // Moved again 2026-12-01 on purpose: HIV/AIDS and WWE re-deal 71 days, the first 2026-12-14;
    // with pool-5.json read for every day from BUILT_FROM on, the old hash (e60483af…) comes
    // back exactly, so nothing before DATED_FROM (2026-12-03) moved (11-26..12-02 pinned above).
    // Moved again 2026-12-08 on purpose: seventeen lead-date corrections re-deal 10 of the 365 days
    // from DATED_FROM, the first 2027-01-10; with pool-6.json read for every day from DATED_FROM on,
    // the old hash (c13b325d…) comes back exactly, so nothing before LEAD_FROM (2026-12-11) moved.
    // Moved again 2026-12-10 on purpose: three game release years re-deal 40 of the 731 days, the
    // first 2026-12-24; with pool-7.json read for every day from LEAD_FROM on, the old hash
    // (9bd3f630…) comes back exactly, so nothing before GAME_FROM (2026-12-13) moved.
    eq('two years of tens from launch, unchanged', h.digest('hex'), '4fe8036dae24eeb47cdecd5b1337cf4822f0b4d5c69dd8059969cba58b8668e1');
  }
  eq('shipped: names start with a capital, eBay excepted', I.filter((x) => /^[a-z]/.test(x.name) && !/^[a-z][A-Z]/.test(x.name)).map((x) => x.name), []);
  // A year taken out of a description must take its words with it: these read
  // "company established in", "published in Paris, France between and", "India -present)".
  eq('shipped: no description left mid-phrase', I.filter((x) => /\b(in|on|since|from|until|between|and|of|by|the|to|around|established|published|completed|developed|written)(…)?$|\(\s*\)|^[\s\/,;–-]|\s[,.;]|[(][^)]*$|^[^(]*[)]/i.test(x.desc)).map((x) => x.name), []);
  eq('shipped: descriptions fit a card', I.filter((x) => x.desc.length > 91).length, 0);
  eq('shipped: Europe is not a discovery', by['Europe|discovery'], undefined);
  eq('shipped: every thing links to its article', I.filter((x) => !L.wikiUrl(x)).map((x) => x.name), []);
  eq('shipped: Chromium links to Q725 (wikidata.org/wiki/Q725, read 2026-11-14)', L.wikiUrl(I.find((x) => x.name === 'Chromium' && x.kind === 'discovery')), 'https://www.wikidata.org/wiki/Special:GoToLinkedPage/enwiki/Q725');
  // TAG's comment counts these; a rebuild that changes it should say so there.
  const TWS = L.twins(I);
  eq('shipped: 27 names held more than once and 8 self-titled albums, the Godfather, Dune and Taylor Swift among them', [TWS.size, TWS.has('The Godfather'), TWS.has('Dune'), TWS.has('Taylor Swift')], [35, true, true, true]);
  eq('shipped: the self-titled albums', I.filter(L.selfTitled).map((x) => `${x.name}|${x.kind}`).sort(), ['Black Sabbath|album', 'Led Zeppelin|album', 'Madonna|album', 'Metallica|album', 'Queen|album', 'Taylor Swift|album', 'The Beatles|album', 'The Doors|album']);
  eq('shipped: the recap says Metallica is the album', L.verdict(I.find((x) => x.name === 'Metallica'), I.find((x) => x.name === 'Minecraft'), TWS), 'Metallica (album, 1991) came 20 years before Minecraft (2011).');
  eq('shipped: every kind has a tag', Object.keys(P.kinds || {}).filter((k) => !L.TAG[k]), []);
  eq('shipped: no asteroids', I.some((x) => /asteroid/i.test(x.desc)), false);
  const days = Array.from({ length: 60 }, (_, k) => L.pairsFor(P.items, `2026-11-${k}`));
  eq('shipped: sixty days of full tens', days.every((d) => d.length === 10), true);
  eq('shipped: nothing twice in any of sixty days', days.filter((d) => new Set(d.flat()).size !== 20).length, 0);
} else ok('shipped: data/pool.json exists (run build.py)', false);

console.log(`${fail ? 'FAILED' : 'ok'}: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
