// Which Came First? — the page. Pure logic lives in first-logic.js.
import * as L from './first-logic.js';

const $ = (id) => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: play on, unsaved */ } },
};

const POOLS = {}; // file -> promise of { items, C }
const loadPool = (f) => (POOLS[f] ||= fetch(f).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
  .then((p) => ({ items: p.items, C: p.items.map(L.item) })));
let game = null; // { key, day, practice, pairs, picks }

// `linked` is a ?day= ten (linkDay): an earlier day's is saved and shareable but outside the
// streak; tomorrow's (a sharer ahead in time zone) joins wf:days, so it counts once it is today.
function start(practice, linked = null) {
  const today = L.dayKey(), day = linked || today;
  const key = practice ? `practice-${Date.now().toString(36)}` : day;
  return loadPool(L.poolFile(key)).then(({ items, C }) => {
    game = { key, day, practice, past: !practice && day < today, ahead: !practice && day > today, C, tw: L.twins(C), pairs: L.pairsFor(items, key), picks: practice ? [] : store.get('wf:' + day, []) };
    $('daily').hidden = !practice && !game.past && !game.ahead;
    render();
  }).catch(failed);
}
function failed(e) {
  $('round').textContent = '';
  $('out').textContent = `Could not load the list (${e.message}). Reload to try again.`;
}

function save() {
  if (game.practice) return;
  store.set('wf:' + game.day, game.picks);
  if (game.picks.length === game.pairs.length && !game.past) {
    const days = store.get('wf:days', []);
    if (!days.includes(game.day)) { days.push(game.day); store.set('wf:days', days.slice(-400)); }
  }
}

const pairAt = (k) => game.pairs[k].map((i) => game.C[i]);
const marks = () => game.picks.map((p, k) => { const [a, b] = pairAt(k); return L.isRight(a, b, p); });

function render() {
  const k = game.picks.length, done = k >= game.pairs.length;
  // A finished round stays on screen until Next; `showing` is the round whose answer is up.
  const showing = game.showing ?? null;
  $('play').hidden = done && showing == null;
  $('end').hidden = !($('play').hidden);
  drawMarks(showing ?? k);
  if (!$('play').hidden) drawRound(showing ?? k, showing != null);
  if (!$('end').hidden) drawEnd();
}

function drawMarks(now) {
  const m = marks();
  $('marks').replaceChildren(...game.pairs.map((_, k) => {
    const li = document.createElement('li');
    if (k < m.length) { li.className = m[k] ? 'y' : 'n'; li.title = m[k] ? 'right' : 'wrong'; }
    if (k === now) li.classList.add('now');
    return li;
  }));
  $('marks').setAttribute('aria-label', `${m.filter(Boolean).length} right of ${m.length} so far`);
}

function drawRound(k, answered) {
  const [a, b] = pairAt(k);
  $('round').textContent = `${game.practice ? 'Practice · ' : game.past || game.ahead ? `${game.day} · ` : ''}Round ${k + 1} of ${game.pairs.length}`;
  const btns = [...$('pick').querySelectorAll('button')];
  [a, b].forEach((c, i) => {
    const el = btns[i];
    el.querySelector('b').textContent = c.name;
    el.querySelector('small').textContent = L.caption(c);
    el.querySelector('.desc').textContent = c.desc;
    el.querySelector('.lat').textContent = answered ? L.fmtYear(c.year) : '';
    el.disabled = answered;
    el.classList.toggle('right', answered && L.firstIndex(a, b) === i);
    el.classList.toggle('wrong', answered && game.picks[k] === i && !L.isRight(a, b, i));
    el.setAttribute('aria-label', answered ? `${c.name}, ${L.caption(c)}: ${L.fmtYear(c.year)}` : `${c.name}, ${L.caption(c)}`);
  });
  if (answered) {
    const right = L.isRight(a, b, game.picks[k]);
    $('out').replaceChildren();
    const tag = document.createElement('b');
    tag.className = right ? 'y' : 'n';
    tag.textContent = right ? 'Right. ' : 'Not quite. ';
    $('out').append(tag, L.verdict(a, b, game.tw));
    $('map').hidden = false;
    drawLine(a, b);
    $('next').hidden = false;
    $('next').textContent = k + 1 >= game.pairs.length ? 'See your score' : 'Next';
  } else {
    $('out').textContent = '';
    $('map').hidden = true;
    $('next').hidden = true;
  }
}

function pick(i) {
  if (!game || game.showing != null || game.picks.length >= game.pairs.length) return;
  game.showing = game.picks.length;
  game.picks.push(i);
  save();
  render();
  $('next').focus({ preventScroll: true });
}

function next() {
  if (game.showing == null) return;
  game.showing = null;
  render();
  const first = $('pick').querySelector('button');
  if (!$('play').hidden) first.focus({ preventScroll: true }); else $('share').focus({ preventScroll: true });
}

// The answer on a timeline: both years as ticks on one line, so the gap is something seen.
// The viewBox is as wide as the box it is drawn in, so one unit is one CSS pixel and the
// years render at their stylesheet's 15px. A fixed 600 shrank them to 8px on a phone.
let line = null;
function drawLine(a, b) {
  line = [a, b];
  const W = Math.max(200, Math.round($('map').clientWidth - 16)), H = 64, x0 = 16, x1 = W - 16, y = 30;
  const sp = L.span(a, b);
  const X = (yr) => x0 + sp.at(yr) * (x1 - x0);
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `Timeline: ${a.name} ${L.fmtYear(a.year)}, ${b.name} ${L.fmtYear(b.year)}`);
  const el = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); svg.append(e); return e; };
  el('line', { class: 'axis', x1: x0, x2: x1, y1: y, y2: y });
  const f = L.firstIndex(a, b);
  el('line', { class: 'gap', x1: X(Math.min(a.year, b.year)), x2: X(Math.max(a.year, b.year)), y1: y, y2: y });
  [a, b].forEach((c, i) => {
    const cls = i ? 'b' : 'a', cx = X(c.year);
    el('circle', { class: cls, cx, cy: y, r: 7 });
    const t = el('text', { class: cls, x: cx, y: i === f ? y - 14 : y + 26,
      'text-anchor': cx < W * 0.2 ? 'start' : cx > W * 0.8 ? 'end' : 'middle' });
    t.textContent = `${L.fmtYear(c.year)}`;
  });
  $('map').replaceChildren(svg);
}

function drawEnd() {
  const m = marks(), score = m.filter(Boolean).length;
  $('endday').textContent = game.practice ? 'Practice ten' : `${game.past ? 'Earlier' : game.ahead ? 'Tomorrow\'s' : 'Today\'s'} ten · ${game.day}`;
  $('score').textContent = `${score} / ${m.length}`;
  const s = L.streak(store.get('wf:days', []), game.day);
  $('streak').textContent = game.practice ? 'Practice rounds do not count toward your streak.'
    : game.past ? 'Earlier days do not count toward your streak.'
    : game.ahead ? 'Already today where the link came from. It joins your streak tomorrow.'
    : `${s === 1 ? 'First day of a streak' : `${s}-day streak`}. A new ten tomorrow.`;
  $('share').hidden = game.practice;
  drawRecord(score);
  drawArchive();
  const miss = game.practice ? null : L.missedDay(game.day, (k) => store.get('wf:' + k, []).length >= game.pairs.length);
  $('earlier').hidden = !miss;
  if (miss) { $('earlier').href = `?day=${miss}`; $('earlier').textContent = miss === L.dayKey() ? "Play today's ten" : miss === L.prevDay(L.dayKey()) ? "Missed yesterday? Play yesterday's ten" : `Play the ten from ${miss}`; }
  $('copied').textContent = '';
  $('recap').replaceChildren(...game.pairs.map((_, k) => {
    const [a, b] = pairAt(k);
    const li = document.createElement('li');
    const mk = document.createElement('span'); mk.className = 'm ' + (m[k] ? 'y' : 'n'); mk.textContent = m[k] ? '✓' : '✗';
    mk.setAttribute('aria-label', m[k] ? 'right' : 'wrong');
    const [n, so] = L.firstIndex(a, b) === 0 ? [a, b] : [b, a];
    const t = document.createElement('span'); t.className = 't';
    t.append(...named(n), ' before ', ...named(so));
    const d = document.createElement('span'); d.className = 'd'; d.textContent = `${L.fmtYear(n.year)} vs ${L.fmtYear(so.year)}`;
    li.append(mk, t, d);
    return li;
  }));
}

// A name in the recap, and its kind when the list holds another thing of that name.
function named(c) {
  const k = L.tag(c, game.tw);
  if (!k) return [wikiLink(c)];
  const s = document.createElement('span'); s.className = 'k'; s.textContent = ` (${k})`;
  return [wikiLink(c), s];
}

// A name in the recap, linked to its article so a pair you got wrong can be read about.
function wikiLink(c) {
  const href = L.wikiUrl(c);
  if (!href) return c.name;
  const a = document.createElement('a');
  a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.textContent = c.name;
  a.dataset.q = c.q;
  return a;
}

// Every daily ten finished on this device (today's, or an earlier one via ?day=), with
// the score this ten got highlighted. Practice tens are not part of it. A day before
// FIXED_FROM was dealt from the old list, so it is scored against that list.
// The score of every daily ten finished on this device, day -> score, each against its own list.
function finishedScores() {
  const days = [];
  for (let d = L.nextDay(L.dayKey()); d >= L.FIRST_DAY; d = L.prevDay(d)) { // from tomorrow: a ten played ahead via ?day=
    const picks = store.get('wf:' + d, null);
    if (picks && picks.length >= L.ROUNDS) days.push([d, picks]);
  }
  return Promise.all(days.map(([d, picks]) => loadPool(L.poolFile(d)).then(({ items }) => [d, L.dayScore(items, d, picks)])))
    .then((all) => new Map(all.filter(([, s]) => s != null)));
}

function drawRecord(score) {
  $('rec').hidden = game.practice;
  if (game.practice) return;
  const g = game;
  finishedScores()
    .then((S) => {
      if (game !== g) return; // a practice ten started meanwhile
      const r = L.record([...S.values()], g.pairs.length);
      const best = L.bestStreak(store.get('wf:days', []));
      $('recline').textContent = `${r.played} played · average ${r.avg.toFixed(1)} · best streak ${best}`;
      const top = Math.max(1, ...r.dist);
      $('dist').replaceChildren(...r.dist.map((c, s) => {
        const li = document.createElement('li');
        if (s === score) li.className = 'me';
        li.title = `${c} ${c === 1 ? 'ten' : 'tens'} scored ${s}`;
        li.setAttribute('aria-label', li.title);
        const bar = document.createElement('i'); bar.style.height = `${(c / top) * 70}%`;
        const n = document.createElement('span'); n.textContent = String(s);
        li.append(bar, n);
        return li;
      }));
    })
    .catch(() => { if (game === g) $('rec').hidden = true; });
}

// Every earlier day as a link, with this device's score or how far it got: on a phone
// the address bar is no way to reach ?day=. Drawn at once, scores filled in when the
// lists they were dealt from have loaded.
function drawArchive() {
  const g = game, n = L.ROUNDS;
  const draw = (S) => {
    const A = L.archive(L.dayKey(), n, (d) => store.get('wf:' + d, null), (d) => S.get(d) ?? null);
    $('arch').hidden = !A.length;
    const left = A.filter((e) => e.state !== 'done').length;
    $('archsum').textContent = `Every earlier ten (${A.length}${left ? `, ${left} not finished` : ''})`;
    const fmt = (d) => new Date(d + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    $('archlist').replaceChildren(...A.map((e) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = `?day=${e.day}`;
      a.className = e.state;
      if (g.past && !g.practice && e.day === g.day) a.setAttribute('aria-current', 'page');
      const t = document.createElement('span'); t.textContent = fmt(e.day);
      const s = document.createElement('span'); s.className = 's'; s.textContent = L.archiveNote(e, n);
      a.title = e.day;
      a.append(t, s);
      li.append(a);
      return li;
    }));
  };
  draw(new Map());
  finishedScores().then((S) => { if (game === g) draw(S); }).catch(() => {});
}

async function share() {
  const text = L.shareText(game.day, marks()) + '\n' + L.shareLink('https://matmat202.github.io/which-first/', game.day);
  try { await navigator.clipboard.writeText(text); $('copied').textContent = 'Copied.'; }
  catch { $('copied').textContent = text; }
}

$('pick').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) pick(Number(b.dataset.i)); });
$('next').addEventListener('click', next);
window.addEventListener('resize', () => { if (line && !$('map').hidden) drawLine(...line); });
$('share').addEventListener('click', share);
$('practice').addEventListener('click', () => start(true));
$('daily').addEventListener('click', () => { if (location.search) history.replaceState(null, '', location.pathname); start(false); });
document.addEventListener('keydown', (e) => {
  if (!game || e.metaKey || e.ctrlKey || e.altKey) return;
  if (game.showing == null && !$('play').hidden) {
    if (e.key === 'ArrowLeft' || e.key === '1') { e.preventDefault(); pick(0); }
    else if (e.key === 'ArrowRight' || e.key === '2') { e.preventDefault(); pick(1); }
  } else if (game.showing != null && (e.key === 'Enter' || e.key === ' ')) {
    // handled here even when Next has focus, so Enter is one path, not a click that may or may not fire
    e.preventDefault(); next();
  }
});

loadPool('data/pool.json').then(({ C }) => {
  $('count').textContent = C.length.toLocaleString('en-US');
  // A shared link carries ?day=; opened on that day it is today's ten, so drop it from the
  // address, or the tab would replay this date tomorrow. A day ahead is kept (linkDay).
  const day0 = L.linkDay(new URLSearchParams(location.search).get('day'), L.dayKey());
  if (!day0 && location.search) history.replaceState(null, '', location.pathname);
  start(false, day0);
}).catch(failed);
