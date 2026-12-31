// Podcasts: "Tuner". Builds the page from the site's YAML and runs the receiver.
// Everything shown comes from window.PODCASTS (made in the browser from _data/index/podcasts.yml by build-data.js):
// stations, seasons, counts, presets, the years on the dial and one tick per episode.
// One requestAnimationFrame loop reads scrollY; it stops when nothing is moving. On touch screens the
// dial follows the raw scroll position (iOS already scrolls with momentum); with a mouse wheel it is eased.
(() => {
'use strict';
const EPS = (window.PODCASTS || []).filter(e => e && e.t);
if (!EPS.length) return;
const LINKS = window.PODCAST_LINKS || {};
const PAGE = window.PAGE || {}, ASSETS = PAGE.assets || '', SITE = PAGE.site || '';   // this page's assets folder and the site's base, set in podcasts.html

const doc = document.documentElement;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = t => t * t * (3 - 2 * t);
const mq = matchMedia('(prefers-reduced-motion: reduce)');
let reduced = mq.matches;
const coarse = matchMedia('(pointer: coarse)').matches;

function h(tag, attrs, ...kids) {
  const n = document.createElement(tag);
  if (attrs) for (const k in attrs) { if (attrs[k] != null) n.setAttribute(k, attrs[k]); }
  for (const k of kids) if (k != null) n.append(k);
  return n;
}
function hashStr(s) { let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); } return x >>> 0; }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const hasDate = e => /^\d{4}-\d{2}-\d{2}$/.test(e.date || '');
const fmtDate = iso => { if (!iso) return ''; const [y, m, d] = iso.split('-').map(Number); return `${d} ${MONTHS[m - 1]} ${y}`; };
const yearOf = e => (hasDate(e) ? +e.date.slice(0, 4) : null);
const dateNum = iso => { const [y, m, d] = iso.split('-').map(Number); return y + ((m - 1) + (d - 1) / 31) / 12; };
const span = list => { const ys = list.map(yearOf).filter(Boolean); if (!ys.length) return ''; const a = Math.min(...ys), b = Math.max(...ys); return a === b ? String(a) : `${a} to ${b}`; };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const isFa = s => /[\u0600-\u06FF]/.test((s || '').slice(0, 40));
const pad2 = n => String(n).padStart(2, '0');

// ---------- the data, as stations ----------
const byNewest = (a, b) => ((a.date || '') < (b.date || '') ? 1 : (a.date || '') > (b.date || '') ? -1 : 0);
const syk = EPS.filter(e => e.st === 'syk').sort((a, b) => ((b.season || 0) - (a.season || 0)) || ((b.ep || 0) - (a.ep || 0)) || byNewest(a, b));
const c4 = EPS.filter(e => e.st === 'c4').sort(byNewest);
const guest = EPS.filter(e => e.st !== 'syk' && e.st !== 'c4').sort(byNewest);
const years = EPS.map(yearOf).filter(Boolean);
const minY = years.length ? Math.min(...years) : new Date().getFullYear(), maxY = years.length ? Math.max(...years) : minY;
const fracOf = e => (hasDate(e) ? (dateNum(e.date) - minY) / (maxY + 1 - minY) : null);
const shows = new Set(EPS.map(e => e.ch || e.st)).size;

// The station texts are the page's own; the two site links are read from the repo's nonprofit data by build-data.js.
const STATIONS = [
  { key: 'syk', id: 'shir-ya-khat', band: 'SYK', name: 'Shir Ya Khat', fa: 'شیر یا خط', eps: syk,
    blurb: 'A Persian-language podcast on blockchain and cryptocurrency. I started it, and I host it. Newest season first.',
    links: [['shiryakhat.net', LINKS.syk || 'https://shiryakhat.net/']] },
  { key: 'c4', id: 'c4-live', band: 'C4', name: 'C4 LIVE', eps: c4,
    blurb: 'Livestreams from the CryptoCurrency Certification Consortium (C4), where I chair the Certified Ethereum Professional (CEP) committee.',
    links: [c4[0] && c4[0].chUrl ? ['C4 on YouTube', c4[0].chUrl] : null, ['The CEP certification', LINKS.cep || 'https://cryptoconsortium.org/certifications/cep/']].filter(Boolean) },
  { key: 'guest', id: 'guests', band: 'GST', name: 'Guest appearances', eps: guest,
    blurb: 'Conversations on other people\'s shows.', links: [] },
].filter(s => s.eps.length);

// ---------- build ----------
const band = $('#band'), tuner = $('#tuner'), glass = $('#glass'), scale = $('#scale'), needle = $('#needle'), aimer = $('#aimer');
const glow = $('.glow', glass), pulseEl = $('.pulse', glass), glare = $('.glare', glass);
const yearsEl = $('#years'), bandsEl = $('#bands'), stName = $('#stName'), tRead = $('#tRead'), tLed = $('.t-name .led');
const consoleEl = $('.console'), leds = $$('.t-leds i');
const rows = [];       // every episode row, in page order
const gaps = [];
const presets = [];    // [label, hash, key]
const jumpIds = {};    // id of a row, a season or a station -> the row to land on

$('#kicker').textContent = [plural(EPS.length, 'episode'), plural(shows, 'show'), years.length ? (minY === maxY ? String(minY) : `${minY} to ${maxY}`) : null].filter(Boolean).join(' · ');
$('#h1').replaceChildren(`${plural(EPS.length, 'episode')}, `, h('em', null, 'one dial.'));
$('#firstYear').textContent = years.length ? minY : '';

// A picture comes from the page's own img/ when it has a small copy (img-manifest.js), else from the site by its YAML path;
// with no picture at all (or one that will not load) the box becomes a small drawn dial tile.
function tileNode(e) {
  const rnd = rng(hashStr(e.t)), bars = h('span', { class: 'tile-bars' });
  for (let i = 0; i < 13; i++) { const b = h('i'); b.style.height = (16 + rnd() * 80).toFixed(0) + '%'; bars.append(b); }
  return h('span', { class: 'tile-in', 'aria-hidden': 'true' }, h('b', null, e.code || (yearOf(e) ? String(yearOf(e)) : '')), bars);
}
function thumbNode(e, alt) {
  const w = e.w || 320, hh = e.h || (e.st === 'syk' ? 320 : 180);     // no known size: square for the podcast, 16:9 elsewhere, like their neighbours
  const box = h('div', { class: 'thumb' });
  box.style.aspectRatio = `${w} / ${hh}`;
  const tile = () => { box.classList.add('tile'); box.replaceChildren(tileNode(e)); };
  const far = e.thumb ? (/^https?:\/\//.test(e.thumb) ? e.thumb : SITE + e.thumb) : null;
  const first = e.img ? ASSETS + e.img : far;
  if (!first) { tile(); return box; }
  const img = h('img', { src: first, width: w, height: hh, loading: 'lazy', decoding: 'async', alt });
  let triedFar = first === far;
  img.addEventListener('error', () => { if (!triedFar && far) { triedFar = true; img.src = far; } else tile(); });
  box.append(img);
  return box;
}

function epNode(e, si, level) {
  const st = STATIONS[si];
  const art = h('article', { class: 'ep', id: e.id });
  const cv = h('canvas', { class: 'wave', 'aria-hidden': 'true' });
  const tag = h('p', { class: 'ep-tag' });
  const grid = h('div', { class: 'ep-grid' });
  const meta = h('p', { class: 'ep-meta' }, h('i', { class: 'led', 'aria-hidden': 'true' }));
  if (e.code) meta.append(h('span', { class: 'code' }, e.code));
  if (hasDate(e)) meta.append(h('time', { datetime: e.date }, fmtDate(e.date)));
  if (st.key === 'guest' && e.ch) meta.append(h('span', { class: 'show' }, `on ${e.ch}`));
  const main = h('div', { class: 'ep-main' }, meta, h(level, { class: 'ep-t' }, e.t));
  if (e.fa) main.append(h('p', { class: 'ep-fa', lang: 'fa', dir: 'rtl' }, e.fa));
  grid.append(thumbNode(e, `Cover image for “${e.t}”`), main);
  if (e.d) {
    const d = h('p', { class: 'ep-d' + (isFa(e.d) ? ' fa' : ''), dir: 'auto' }, e.d);
    if (isFa(e.d)) d.setAttribute('lang', 'fa');
    grid.append(d);
  }
  const links = h('div', { class: 'ep-links' });
  const add = (label, url) => { if (url) links.append(h('a', { class: 'key', href: url, target: '_blank', rel: 'noopener', 'aria-label': `${label}: ${e.t}` }, label)); };
  add('YouTube', e.yt); add('Spotify', e.sp); add('SoundCloud', e.sc); add('Apple Podcasts', e.ap);
  add(st.key === 'syk' ? 'Episode page' : st.key === 'c4' ? 'Channel' : 'Show page', e.chUrl);
  if (links.firstChild) grid.append(links);
  art.append(cv, tag, grid);
  const row = { e, el: art, cv, ctx: cv.getContext('2d'), tagEl: tag, si, i: rows.length, frac: fracOf(e), year: yearOf(e), top: 0, bottom: 0, headTop: null, stFirst: false,
    energy: 0, hover: 0, phase: (hashStr(e.t) % 628) / 100, base: null, w: 0, hh: 0, lit: false, tick: null,
    name: st.key === 'guest' ? (e.ch || st.name) : st.name,
    read: [e.code, fmtDate(e.date)].filter(Boolean).join(' · '),
    key: st.key === 'syk' && e.season ? 's' + pad2(e.season) : st.id };
  art.addEventListener('pointerenter', () => { row.hover = 1; active.add(row); kick(); });
  art.addEventListener('pointerleave', () => { row.hover = 0; });
  rows.push(row);
  jumpIds[e.id] = row;
  return art;
}

function gapNode(first, text) {
  const g = h('div', { class: 'gap' + (first ? ' first' : ''), 'aria-hidden': 'true' }, h('p', null, text));
  gaps.push({ el: g, top: 0, bottom: 0, first });
  return g;
}

const pickEl = h('a', { class: 'pick', href: '#' });
band.append(pickEl, gapNode(true, 'Warming up'));

const heads = [];      // [element, first row under it]: season boxes, measured so a jump can show the heading
STATIONS.forEach((st, si) => {
  if (si) band.append(gapNode(false, 'Between stations'));
  const sec = h('section', { class: 'station', id: st.id });
  const h2 = h('h2', null, st.name);
  if (st.fa) h2.append(h('span', { lang: 'fa', dir: 'rtl' }, st.fa));
  const no = h('p', { class: 'st-no' }, h('i', { class: 'led', 'aria-hidden': 'true' }), h('span', null, `Station ${si + 1}`), h('span', null, plural(st.eps.length, 'episode')));
  if (span(st.eps)) no.append(h('span', null, span(st.eps)));
  const head = h('header', { class: 'st-head' }, no, h2, h('p', { class: 'st-blurb' }, st.blurb));
  if (st.links.length) {
    const ul = h('ul', { class: 'st-links' });
    st.links.forEach(([t, u]) => ul.append(h('li', null, h('a', { href: u, target: '_blank', rel: 'noopener' }, t))));
    head.append(ul);
  }
  sec.append(head);
  st.el = sec; st.first = rows.length;
  if (st.key === 'syk') {
    const seasons = [...new Set(st.eps.map(e => e.season || 0))];
    seasons.forEach(n => {
      const list = st.eps.filter(e => (e.season || 0) === n), code = n ? 'S' + pad2(n) : 'More', id = n ? code.toLowerCase() : 'more';
      const sub = [plural(list.length, 'episode'), span(list)].filter(Boolean).join(' · ');
      const box = h('div', { class: 'season', id },
        h('div', { class: 'season-h' }, h('span', { class: 'cap', 'aria-hidden': 'true' }, code), h('h3', null, n ? `Season ${n}` : 'More episodes'), h('small', null, sub)));
      const firstRow = rows.length;
      list.forEach(e => box.append(epNode(e, si, 'h4')));
      sec.append(box);
      heads.push([box, rows[firstRow]]);
      jumpIds[id] = rows[firstRow];
      presets.push([code, '#' + id, id]);
    });
  } else {
    st.eps.forEach(e => sec.append(epNode(e, si, 'h3')));
    presets.push([st.key === 'c4' ? 'C4' : 'Guests', '#' + st.id, st.id]);
  }
  st.last = rows.length - 1;
  rows[st.first].stFirst = true;
  jumpIds[st.id] = rows[st.first];
  band.append(sec);
});
// an episode with no date still needs a place for the needle: it borrows its neighbour's
rows.forEach((r, i) => { if (r.frac == null) { const n = rows.slice(0, i).reverse().find(x => x.frac != null) || rows.slice(i).find(x => x.frac != null); r.frac = n ? n.frac : 0.5; r.loose = true; } });

// presets (console, and the phone drawer under the tuner)
$$('[data-presets]').forEach(box => presets.forEach(([label, href, key]) => {
  box.append(h('a', { class: 'key', href, 'data-k': key }, h('i', { class: 'dot', 'aria-hidden': 'true' }), label));
}));
const presetKeys = $$('[data-presets] .key');

// dial: one button per year, one band per station, one link per episode. Each row of the dial is one tab stop;
// the arrow keys move along it. With a pointer, the nearest year or tick to the tap is taken (see "the dial as a control").
const dial = [[]];     // rows of the dial: [years], [ticks of station 1], ...
const itemOf = new Map();
for (let y = minY; y <= maxY && years.length; y++) {
  const n = rows.filter(r => r.year === y).length;
  const el = h('button', { type: 'button', class: 'yr', tabindex: '-1', 'aria-label': n ? `Jump to ${y}` : `Jump to ${y}, nearest episode` }, String(y));
  const it = { kind: 'y', y, el, r: 0, cx: (y - minY + 0.5) / (maxY + 1 - minY), any: n > 0 };
  dial[0].push(it); itemOf.set(el, it); yearsEl.append(el);
}
STATIONS.forEach((st, si) => {
  const b = h('div', { class: 'band', role: 'group', 'aria-label': `${st.name} on the dial` }, h('b', { 'aria-hidden': 'true' }, st.band));
  const list = [];
  rows.slice(st.first, st.last + 1).filter(r => !r.loose).sort((a, b2) => a.frac - b2.frac).forEach(r => {
    const el = h('a', { class: 'tk', href: '#' + r.e.id, tabindex: '-1', 'aria-label': `Jump to ${[r.e.code, r.e.t, fmtDate(r.e.date)].filter(Boolean).join(', ')}` });
    el.style.left = (r.frac * 100).toFixed(2) + '%';
    const it = { kind: 't', row: r, el, r: si + 1, cx: r.frac };
    r.tick = el; list.push(it); itemOf.set(el, it); b.append(el);
  });
  st.bandEl = b; dial.push(list); bandsEl.append(b);
});
dial.forEach(list => { if (list.length) list[list.length - 1].el.tabIndex = 0; });

// VU meters
function vuSVG(ch) {
  const arc = (r, a0, a1) => { const p = a => { const x = 100 + r * Math.sin(a * Math.PI / 180), y = 118 - r * Math.cos(a * Math.PI / 180); return `${x.toFixed(1)},${y.toFixed(1)}`; }; return `M${p(a0)} A${r},${r} 0 0 1 ${p(a1)}`; };
  let ticks = '';
  for (let i = 0; i <= 10; i++) { const a = -42 + i * 8.4, s = Math.sin(a * Math.PI / 180), c = Math.cos(a * Math.PI / 180), r1 = 80, r2 = i % 5 === 0 ? 92 : 87; ticks += `<line x1="${(100 + r1 * s).toFixed(1)}" y1="${(118 - r1 * c).toFixed(1)}" x2="${(100 + r2 * s).toFixed(1)}" y2="${(118 - r2 * c).toFixed(1)}" stroke="${i > 7 ? '#c4291a' : '#2a1c12'}" stroke-width="${i % 5 === 0 ? 2 : 1.2}"/>`; }
  return `<svg viewBox="0 0 200 124" role="presentation"><defs><radialGradient id="vg-${ch}" cx="50%" cy="100%" r="100%"><stop offset="0" stop-color="#fff3cf"/><stop offset=".7" stop-color="#f1d998"/><stop offset="1" stop-color="#c9a865"/></radialGradient></defs>
<rect width="200" height="124" fill="#6b5630"/><rect class="vu-lamp" width="200" height="124" fill="url(#vg-${ch})"/>
<path d="${arc(80, -42, 24)}" fill="none" stroke="#2a1c12" stroke-width="2"/><path d="${arc(80, 24, 42)}" fill="none" stroke="#c4291a" stroke-width="4"/>${ticks}
<text x="100" y="74" text-anchor="middle" style="font:400 15px Plate,sans-serif;letter-spacing:.1em" fill="#2a1c12">VU</text>
<text x="14" y="113" style="font:500 10px TapeMono,monospace;letter-spacing:.14em;text-transform:uppercase" fill="#5a4838">${ch}</text>
<g class="vu-n"><line x1="100" y1="118" x2="100" y2="30" stroke="#16100b" stroke-width="1.8"/></g>
<path d="M78,124 a22,22 0 0 1 44,0z" fill="#16100b"/></svg>`;
}
const vus = $$('.vu').map((box, i) => { box.innerHTML = vuSVG(box.dataset.ch); return { g: $('.vu-n', box), lamp: $('.vu-lamp', box), pos: 0, vel: 0, k: i ? 0.83 : 1, ph: i * 1.7, last: '' }; });

// the coin: the two faces of the Shir ya Khat coin, a stack of dark discs for the edge, a drawn shadow under it.
// Only transforms and opacities change while it turns.
function buildCoin(box) {
  const face = (cls, file) => {
    const hi = h('i', { class: 'hi' }), lo = h('i', { class: 'lo' });
    return { el: h('div', { class: 'f ' + cls }, h('img', { src: file, width: 560, height: 560, alt: '', decoding: 'async' }), lo, hi), hi, lo };
  };
  const a = face('a', ASSETS + 'img/coin-heads.webp'), b = face('b', ASSETS + 'img/coin-tails.webp');
  const d3 = h('div', { class: 'coin3d' }), sh = h('div', { class: 'coin-sh' });
  d3.append(b.el);
  for (let i = -2; i <= 2; i++) { const e = h('div', { class: 'e' + (i === 0 ? ' mid' : '') }); e.style.transform = `translateZ(calc(var(--s) * ${(i * 0.009).toFixed(3)}))`; d3.append(e); }
  d3.append(a.el);
  box.append(sh, d3);
  return { box, d3, sh, a, b, vis: true, last: '', lastL: '' };
}
const coinMain = buildCoin($('#coin')), coinFab = buildCoin($('#coinFab'));
const fab = $('#fab'), toast = $('#toast'), coinSay = $('#coinSay');

// ---------- sets (finishes), and what else is random per visit ----------
const SETS = [['walnut', 'Walnut and cream'], ['black', 'Black and amber'], ['steel', 'Brushed steel and green']];
let setI = Math.max(0, SETS.findIndex(s => s[0] === doc.dataset.set));
const colors = { idle: '#555', lit: '#c30', dark: false };
function readColors() {
  const cs = getComputedStyle(doc);
  colors.idle = cs.getPropertyValue('--ink2').trim() || '#555';
  colors.lit = cs.getPropertyValue('--accent').trim() || '#c30';
  colors.dark = doc.dataset.set === 'black';
}
let picked = null;
function featurePick() {
  let r; do { r = rows[Math.floor(Math.random() * rows.length)]; } while (rows.length > 1 && r === picked);
  picked = r;
  pickEl.href = '#' + r.e.id;
  pickEl.replaceChildren(thumbNode(r.e, ''),
    h('div', null, h('p', { class: 'lab' }, 'Picked for this visit'), h('strong', null, r.e.t), h('span', { class: 'm' }, [r.name, r.e.code, fmtDate(r.e.date)].filter(Boolean).join(' · '))));
}
let dipUntil = 0, dipK = 1, statKick = 0;
function applySet(i, withDip) {
  setI = i; doc.dataset.set = SETS[i][0];
  $('#setName').textContent = SETS[i][1];
  readColors(); rows.forEach(r => drawWave(r, 0));
  if (withDip && !reduced) { dipUntil = performance.now() + 240; statKick = 1; }
  kick();
}
$('#setBtn').addEventListener('click', () => { applySet((setI + 1 + Math.floor(Math.random() * (SETS.length - 1))) % SETS.length, true); featurePick(); });

// ---------- measuring: once, again when the width changes or the fonts arrive, never in the frame loop ----------
// The viewport height is read here and kept: on a phone the browser bar sliding away fires "resize" in the
// middle of a scroll, and nothing may move because of it.
let vw = innerWidth, vh = innerHeight, th = 150, readY = 300, maxScroll = 0, dpr = 1, phone = innerWidth < 900;
let dialX0 = 0, dialW = 100, glassW = 100, glassL = 0, glassT = 0, yearsCY = 12, yearsHH = 8;
const stat = $('#static'), sctx = stat.getContext('2d');
let sImg = null, s32 = null;
function measure() {
  vw = innerWidth; vh = innerHeight; phone = vw < 900; th = tuner.offsetHeight; dpr = Math.min(2, devicePixelRatio || 1);
  doc.style.setProperty('--th', th + 'px');
  readY = th + (vh - th) * 0.34;
  const sy = scrollY;
  rows.forEach(r => { const b = r.el.getBoundingClientRect(); r.top = b.top + sy; r.bottom = b.bottom + sy; r.headTop = null; });
  gaps.forEach(g => { const b = g.el.getBoundingClientRect(); g.top = b.top + sy; g.bottom = b.bottom + sy; });
  STATIONS.forEach(s => { const b = s.el.getBoundingClientRect(); s.top = b.top + sy; s.bottom = b.bottom + sy; });
  heads.forEach(([el, r]) => { r.headTop = el.getBoundingClientRect().top + sy; });
  STATIONS.forEach(s => { rows[s.first].headTop = s.top; });
  maxScroll = Math.max(0, doc.scrollHeight - vh);
  const gr = glass.getBoundingClientRect(), yr = yearsEl.getBoundingClientRect();
  glassL = gr.left; glassT = gr.top; glassW = gr.width;        // the tuner is pinned to the top, so this holds at any scroll
  dialX0 = yr.left - gr.left; dialW = yr.width; yearsCY = yr.top - gr.top + yr.height / 2; yearsHH = yr.height / 2;
  STATIONS.forEach(s => { const b = s.bandEl.getBoundingClientRect(); s.bandCY = b.top - gr.top + b.height / 2; });
  // waves
  rows.forEach(r => {
    const w = Math.round(r.cv.clientWidth * dpr), hh = Math.round(r.cv.clientHeight * dpr);
    if (w && (w !== r.w || hh !== r.hh)) {
      r.w = r.cv.width = w; r.hh = r.cv.height = hh;
      const n = Math.max(24, Math.floor(r.cv.clientWidth / 5)), rnd = rng(hashStr(r.e.t)), base = new Float32Array(n);
      const p1 = rnd() * 6, p2 = rnd() * 6, f1 = 2 + rnd() * 3, f2 = 7 + rnd() * 9;
      for (let i = 0; i < n; i++) { const x = i / n, env = 0.35 + 0.65 * Math.abs(Math.sin(x * f1 * Math.PI + p1)) * (0.6 + 0.4 * Math.sin(x * f2 + p2)); base[i] = clamp(0.1 + env * (0.35 + 0.65 * rnd()), 0.08, 1); }
      r.base = base; drawWave(r, 0);
    }
  });
  // static: a small canvas stretched over the screen, so the noise comes out soft
  const sw = Math.min(420, Math.round(vw / 3.2)), sh = Math.max(2, Math.round(sw * vh / vw));
  if (stat.width !== sw || stat.height !== sh) { stat.width = sw; stat.height = sh; sImg = sctx.createImageData(sw, sh); s32 = new Uint32Array(sImg.data.buffer); }
  lastNx = -1; lastWarm = -1; lastLock = -1; lastGx = -1;
}

function drawWave(r, t) {
  if (!r.base) return;
  const { ctx, w, hh, base } = r, n = base.length, bw = w / n, E = Math.max(r.energy, r.hover * 0.7);
  ctx.clearRect(0, 0, w, hh);
  const lit = E > 0.02 || r.lit;
  ctx.fillStyle = lit ? colors.lit : colors.idle;
  ctx.globalAlpha = lit ? 0.5 + 0.5 * Math.min(1, E + (r.lit ? 0.5 : 0)) : 0.42;
  const bar = Math.max(1, Math.round(bw * 0.5));
  for (let i = 0; i < n; i++) {
    let a = base[i];
    if (E > 0.02) a *= 1 + E * 0.85 * Math.sin(t * 0.011 + i * 0.6 + r.phase) * (0.55 + 0.45 * Math.sin(i * 0.23 - t * 0.0045));
    const bh = Math.max(dpr, clamp(a, 0.05, 1) * hh);
    ctx.fillRect(Math.round(i * bw), (hh - bh) / 2, bar, bh);
  }
}

function drawStatic() {
  if (!s32) return;
  const n = s32.length, w = stat.width, rgb = colors.dark ? 0x00d2e6ff : 0x00081018;   // ABGR: warm white on the black set, near-black elsewhere
  const gain = colors.dark ? 250 : 210;
  let streak = 0;
  for (let i = 0; i < n; i++) {
    if (i % w === 0) streak = Math.random() < 0.08 ? 60 + Math.random() * 90 : 0;
    const r = Math.random();
    s32[i] = ((Math.min(255, r * r * gain + streak) & 255) << 24) | rgb;
  }
  sctx.putImageData(sImg, 0, 0);
}

// ---------- where the dial is, for a given place on the page: a continuous function of the scroll ----------
function rowAt(p, a, b) {           // last row in [a,b] whose top is at or above p
  let lo = a, hi = b;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (rows[m].top <= p) lo = m; else hi = m - 1; }
  return rows[lo];
}
const DOTS = '· · · · ·';
function stateAt(p, t) {
  const g0 = gaps[0], r0 = rows[0];
  if (p < g0.bottom) {
    // from the first pixel of scroll the needle leaves its rest at the far end and sweeps to the first station
    const f = clamp((p - readY) / Math.max(1, g0.bottom - readY)), g = clamp((p - g0.top) / Math.max(1, g0.bottom - g0.top)), s = Math.sin(Math.PI * g);
    const rest = r0.frac > 0.5 ? 0 : 1;
    return { frac: lerp(rest, r0.frac, f) - 0.03 * s, si: 0, lock: 0.55 + 0.45 * f - 0.42 * s, stat: 0.7 * Math.pow(s, 1.3), row: null,
      name: f < 0.015 ? 'Standby' : g > 0.6 ? STATIONS[0].name : DOTS, read: f < 0.015 ? 'Scroll to tune' : 'Tuning' };
  }
  for (let i = 1; i < gaps.length; i++) {
    const g = gaps[i];
    if (p >= g.top && p < g.bottom) {
      const f = (p - g.top) / (g.bottom - g.top), s = Math.sin(Math.PI * f), st = Math.pow(Math.min(1, s * 1.7), 1.6);
      const A = STATIONS[i - 1], B = STATIONS[i];
      return { frac: lerp(rows[A.last].frac, rows[B.first].frac, smooth(f)), si: f < 0.5 ? i - 1 : i, lock: 1 - 0.95 * st, stat: st, row: null, name: st > 0.45 ? DOTS : (f < 0.5 ? A : B).name, read: st > 0.45 ? 'No signal' : 'Tuning' };
    }
  }
  let si = STATIONS.length - 1;
  for (let i = 0; i < STATIONS.length; i++) { if (p < STATIONS[i].bottom) { si = i; break; } }
  const S = STATIONS[si], r = rowAt(p, S.first, S.last);
  // the needle rests on this episode's tick, then glides to the next one over the last stretch of the row
  let frac = r.frac;
  if (r.i < S.last) { const nx = rows[r.i + 1], u = clamp((p - r.top) / Math.max(1, nx.top - r.top)); frac = lerp(r.frac, nx.frac, smooth(clamp((u - 0.62) / 0.38))); }
  return { frac, si, lock: 1, stat: 0, row: r, name: r.name, read: r.read };
}

// ---------- the loop ----------
const cur = { frac: 0, lock: 0.55, stat: 0, si: -1, row: null, name: '', read: '', key: '' };
let ys = Math.max(0, scrollY), lastY = ys, vel = 0, scrollE = 0, running = false, lastT = 0, frameN = 0;
let px = 0.5, py = 0.5, pxe = 0.5;
const active = new Set();           // rows whose waveform is moving
const coin = { rx: Math.random() < 0.5 ? 0 : 180, anim: null, who: coinMain };
const knobRots = $$('.knob-rot');
let lastLed = -1, lastWarm = -1, lastLock = -1, lastNx = -1, lastGx = -1, lastKa = '', lastDip = -1;
let wasLock = 1, pulse = 0, consoleVis = true;
let aim = null;                     // what the pointer or the keyboard is about to jump to on the dial
let jump = null, jumpK = 1;         // a jump in flight: the dial sweeps there without static or lamp dips on the way

function kick() { if (!running && !document.hidden) { running = true; lastT = performance.now(); requestAnimationFrame(frame); } }
const ease = (dt, rate) => 1 - Math.exp(-dt * rate);

function frame(t) {
  const dtR = clamp((t - lastT) / 1000, 0.001, 0.3), dt = Math.min(0.05, dtR); lastT = t; frameN++;   // dtR: real time for the eases; dt: capped, for the meter springs
  const y = clamp(window.scrollY, 0, maxScroll), inst = (y - lastY) / dtR; lastY = y;   // clamped: iOS rubber-bands past both ends
  vel += (inst - vel) * ease(dtR, 12);
  const direct = reduced || coarse;          // touch: follow the finger exactly, no chasing
  if (direct) ys = y;
  else {
    const far = vh * 2.5;                     // after a long jump, only the last stretch is eased
    if (Math.abs(y - ys) > far) ys = y - Math.sign(y - ys) * far;
    ys += (y - ys) * ease(dtR, 14); if (Math.abs(y - ys) < 0.25) ys = y;
  }
  scrollE = reduced ? 0 : Math.max(scrollE * Math.exp(-dtR * 1.5), Math.min(1, Math.abs(vel) / 900));
  if (scrollE < 0.012) scrollE = 0;

  const st = stateAt(ys + readY, t);
  if (direct) { cur.frac = st.frac; cur.lock = st.lock; cur.stat = st.stat; }
  else {
    cur.frac += (st.frac - cur.frac) * ease(dtR, 9); cur.lock += (st.lock - cur.lock) * ease(dtR, 7); cur.stat += (st.stat - cur.stat) * ease(dtR, 7);
    if (Math.abs(st.frac - cur.frac) < 0.0004) cur.frac = st.frac;
    if (Math.abs(st.lock - cur.lock) < 0.004) cur.lock = st.lock;
    if (Math.abs(st.stat - cur.stat) < 0.004) cur.stat = st.stat;
  }
  statKick = statKick > 0.02 ? statKick * Math.exp(-dtR * 5) : 0;
  let moving = false;
  if (jump) { if (y !== jump.y) { jump.y = y; jump.at = t; } if (Math.abs(y - jump.top) < 2 || t - jump.at > 300) jump = null; }
  const jT = jump ? 0 : 1;
  if (jumpK !== jT) { jumpK = reduced ? jT : jumpK + (jT - jumpK) * ease(dtR, 12); if (Math.abs(jT - jumpK) < 0.01) jumpK = jT; moving = true; }
  const lockD = 1 - (1 - cur.lock) * jumpK, statD = cur.stat * jumpK;     // what is shown: damped while a jump is in flight

  // needle, with a little nerves when the signal is weak; the lamp's glow rides with it
  const jit = reduced ? 0 : (1 - lockD) * (0.016 * Math.sin(t * 0.013) + 0.011 * Math.sin(t * 0.031 + 1)) + (direct ? 0 : clamp(vel / 60000, -0.008, 0.008));
  const nx = dialX0 + dialW * clamp(cur.frac + jit, -0.01, 1.01);
  if (Math.abs(nx - lastNx) > 0.04) {
    const tr = `translate3d(${nx.toFixed(2)}px,0,0)`;
    needle.style.transform = tr; glow.style.transform = tr; pulseEl.style.transform = tr; lastNx = nx;
  }

  // station, band, tuned row
  if (st.si !== cur.si) { STATIONS.forEach((s, i) => s.bandEl.classList.toggle('on', i === st.si)); cur.si = st.si; }
  if (!aim) {
    if (st.name !== cur.name) { stName.textContent = st.name; cur.name = st.name; }
    if (st.read !== cur.read) { tRead.textContent = st.read || '\u00a0'; cur.read = st.read; }
  }
  // a station locking in gives the lamp a short pulse
  if (st.lock === 1 && wasLock < 1 && !reduced && !jump) pulse = 0.75;
  wasLock = st.lock;
  if (pulse > 0) { pulse = pulse > 0.01 ? pulse * Math.exp(-dtR * 5.5) : 0; pulseEl.style.opacity = pulse.toFixed(3); if (pulse) moving = true; }
  if (st.row !== cur.row) {
    if (cur.row) { cur.row.el.classList.remove('tuned'); if (cur.row.tick) cur.row.tick.classList.remove('on'); cur.row.lit = false; active.add(cur.row); }
    if (st.row) { st.row.el.classList.add('tuned'); if (st.row.tick) st.row.tick.classList.add('on'); st.row.lit = true; active.add(st.row); }
    cur.row = st.row;
    const key = st.row ? st.row.key : '';
    if (key !== cur.key) { presetKeys.forEach(a => { if (a.dataset.k === key) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }); cur.key = key; }
  }

  // lamp and lock: written straight onto the few elements that show them
  const dipT = dipUntil && t < dipUntil ? 0.06 : 1;
  if (dipUntil && t >= dipUntil) dipUntil = 0;
  dipK += (dipT - dipK) * ease(dtR, 22); if (Math.abs(dipT - dipK) < 0.01) dipK = dipT;
  const warm = clamp(0.2 + 0.8 * lockD + scrollE * 0.12);
  if (Math.abs(warm - lastWarm) > 0.006 || dipK !== lastDip) {
    scale.style.opacity = ((0.3 + 0.7 * warm) * dipK).toFixed(3); glow.style.opacity = ((0.05 + 0.2 * warm) * dipK).toFixed(3);
    if (dipK !== lastDip) needle.style.opacity = dipK.toFixed(3);
    if (consoleVis) vus.forEach(m => { m.lamp.style.opacity = (0.5 + 0.5 * warm).toFixed(3); });
    lastWarm = warm; lastDip = dipK;
  }
  if (Math.abs(lockD - lastLock) > 0.006) { stName.style.opacity = (0.35 + 0.65 * lockD).toFixed(3); tLed.style.opacity = (0.2 + 0.8 * lockD).toFixed(3); lastLock = lockD; }

  // meters, knob
  let top = 0;
  const drive = reduced ? 0 : Math.pow(Math.min(1, Math.abs(vel) / 2400), 0.75) * (0.75 + 0.25 * lockD) + statD * 0.12 * (0.5 + 0.5 * Math.sin(t * 0.04));
  vus.forEach(m => {
    const target = clamp(drive * m.k * (0.85 + 0.15 * Math.sin(t * 0.021 + m.ph)));
    m.vel += (target - m.pos) * 110 * dt; m.vel *= Math.exp(-dt * 9); m.pos = clamp(m.pos + m.vel * dt, 0, 1.04);
    if (reduced) { m.pos = 0; m.vel = 0; }
    if (consoleVis) { const a = `rotate(${(-42 + 84 * m.pos).toFixed(2)}deg)`; if (a !== m.last) { m.g.style.transform = a; m.last = a; } }
    if (Math.abs(m.vel) > 0.004 || m.pos > 0.004) moving = true;
    top = Math.max(top, m.pos);
  });
  const led = Math.round(clamp(top) * leds.length);
  if (led !== lastLed) { leds.forEach((n, i) => n.classList.toggle('on', i < led)); lastLed = led; }
  const ka = `rotate(${(ys * 0.3 % 360).toFixed(1)}deg)`;
  if (ka !== lastKa) { knobRots.forEach(n => { n.style.transform = ka; }); lastKa = ka; }

  // glare on the glass and the coin answer the pointer
  pxe += (px - pxe) * (reduced ? 1 : ease(dtR, 6));
  if (Math.abs(px - pxe) > 0.002) moving = true;
  const gx = 0.2 + pxe * 0.55 + Math.abs(((ys * 0.02) % 40) - 20) / 100;      // a triangle wave of the scroll: no wrap, no jump
  if (Math.abs(gx - lastGx) > 0.0015) { glare.style.transform = `translate3d(${(-1.2 * glassW * gx).toFixed(1)}px,0,0)`; lastGx = gx; }

  // the coin
  const tiltY = reduced ? 0 : Math.sin(ys / 380) * 22 + (pxe - 0.5) * 26, tiltZ = reduced ? 0 : Math.sin(ys / 700) * 5;
  let cy = 0, cs = 1;
  if (coin.anim) {
    const u = clamp((t - coin.anim.t0) / coin.anim.dur), e = 1 - Math.pow(1 - u, 3), lift = Math.sin(Math.PI * u);
    coin.rx = lerp(coin.anim.from, coin.anim.to, e); cy = -lift * coin.anim.h; cs = 1 + lift * coin.anim.s; moving = true;
    if (u >= 1) { const a = coin.anim; coin.anim = null; coin.rx = a.to; land(a.face); }
  }
  const ca = coin.rx * Math.PI / 180, cosA = Math.cos(ca), sinA = Math.sin(ca), phi = tiltY * Math.PI / 180;
  const front = cosA >= 0, light = (front ? sinA : -sinA) * 0.9 - Math.abs(cosA) * Math.sin(phi) * 0.6;
  const hiO = (clamp(light) * 0.5).toFixed(2), loO = (clamp(-light) * 0.5 + (1 - Math.abs(cosA) * Math.cos(phi)) * 0.3).toFixed(2), lightKey = (front ? 'a' : 'b') + hiO + loO;
  [coinMain, coinFab].forEach(c => {
    const mine = c === coin.who;
    if (!c.vis && !(mine && coin.anim)) return;
    const tr = `translate3d(0,${(mine ? cy : 0).toFixed(1)}px,0) scale(${(mine ? cs : 1).toFixed(3)}) rotateZ(${tiltZ.toFixed(1)}deg) rotateY(${tiltY.toFixed(1)}deg) rotateX(${coin.rx.toFixed(1)}deg)`;
    if (tr !== c.last) {
      c.d3.style.transform = tr; c.last = tr;
      const lift = mine ? cs - 1 : 0, far = mine && cy ? Math.min(1, -cy / 60) : 0;
      c.sh.style.transform = `scale(${(1 - 0.3 * far + 0.5 * lift).toFixed(3)})`; c.sh.style.opacity = (1 - 0.6 * far).toFixed(2);
    }
    if (lightKey !== c.lastL) { const f = front ? c.a : c.b; f.hi.style.opacity = hiO; f.lo.style.opacity = loO; c.lastL = lightKey; }
  });

  // waveforms: the tuned row ripples with the scroll, a hovered row ripples on its own
  active.forEach(r => {
    const target = r === cur.row ? scrollE : 0;
    r.energy += (target - r.energy) * ease(dtR, 8); if (r.energy < 0.02 && target === 0) r.energy = 0;
    if (r.hover && !reduced) moving = true;
    drawWave(r, t);
    if (r.energy === 0 && !r.hover && !(r === cur.row && scrollE)) active.delete(r);
  });

  // static between stations
  const sa = reduced ? statD * 0.45 : clamp(statD * 0.9 + statKick * 0.6);
  if (sa > 0.012) {
    if (stat.style.display !== 'block') { stat.style.display = 'block'; drawStatic(); }
    if (!reduced && frameN % 2 === 0) drawStatic();
    stat.style.opacity = sa.toFixed(3);
    if (!reduced) moving = true;
  } else if (stat.style.display === 'block') stat.style.display = 'none';

  const settling = Math.abs(y - ys) > 0.25 || Math.abs(vel) > 3 || scrollE > 0 || cur.frac !== st.frac || cur.lock !== st.lock || cur.stat !== st.stat || statKick > 0 || dipUntil || dipK !== 1;
  if ((moving || settling || active.size) && !document.hidden) requestAnimationFrame(frame); else running = false;
}

// ---------- jumping: the dial, the presets, the pick and the coin all land the same way ----------
function topFor(r) {
  const a = r.top - readY, hgt = r.bottom - r.top;
  let top = a + Math.min(70, hgt * 0.25);                      // the episode sits on the reading line
  if (r.headTop != null) {                                     // first of a season or a station: show its heading too, when it fits
    const tt = r.headTop - th - 10;
    if (r.stFirst) top = tt; else if (tt >= a + 2) top = Math.min(tt, a + hgt * 0.5);
  }
  return clamp(Math.round(top), 0, maxScroll);
}
function jumpTo(r, id, byKeyboard) {
  const top = topFor(r);
  jump = { top, y: -1, at: performance.now() };
  window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
  try { history.replaceState(null, '', '#' + (id || r.e.id)); } catch (_) {}
  if (byKeyboard) { r.el.setAttribute('tabindex', '-1'); r.el.focus({ preventScroll: true }); }
  kick();
}
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('a[href^="#"]');
  if (!a || glass.contains(a)) return;
  const id = a.getAttribute('href').slice(1), r = jumpIds[id];
  if (!r) return;
  e.preventDefault();
  jumpTo(r, id, e.detail === 0);
});

// ---------- the dial as a control ----------
// A year lands on that year's first episode on the page (in the station that is tuned, if it has one that year);
// a tick lands on its episode. A tap takes the nearest year or tick, so nothing on the dial is a tiny target.
function landing(it) {
  if (it.kind === 't') return { row: it.row, name: it.row.name, read: 'Jump to ' + (it.row.read || it.row.e.t), x: it.row.frac };
  const list = rows.filter(r => r.year === it.y);
  if (list.length) {
    const here = list.filter(r => r.si === cur.si), r = (here.length ? here : list)[0];
    return { row: r, name: `${it.y} · ${r.name}`, read: 'Jump to ' + (r.read || r.e.t), x: r.frac };
  }
  let best = null, bd = 1e9;
  rows.forEach(r => { if (r.loose) return; const d = Math.abs(r.frac - it.cx); if (d < bd) { bd = d; best = r; } });
  best = best || rows[0];
  return { row: best, name: `${it.y} · no episodes`, read: 'Nearest: ' + (best.read || best.e.t), x: best.frac };
}
let aimT = 0;
function setAim(it, src) {
  clearTimeout(aimT);
  if (aim && aim.it === it) { aim.src = src; return; }
  if (aim) aim.it.el.classList.remove('aim');
  const L = landing(it);
  aim = { it, src, L };
  it.el.classList.add('aim');
  stName.textContent = L.name; tRead.textContent = L.read; cur.name = cur.read = null;
  tuner.classList.add('aiming');
  aimer.style.transform = `translate3d(${(dialX0 + dialW * clamp(L.x)).toFixed(1)}px,0,0)`;
}
function clearAim(src) {
  if (!aim || (src && aim.src !== src)) return;
  aim.it.el.classList.remove('aim'); aim = null;
  tuner.classList.remove('aiming');
  kick();                                           // the loop puts the station's own name back
}
function nearest(x, y) {                            // x, y inside the glass
  const ky = phone ? 2 : 1.6;
  let best = null, bd = 1e9;
  const ys0 = dial[0];
  if (ys0.length) {
    const i = clamp(Math.floor((x - dialX0) / dialW * ys0.length), 0, ys0.length - 1);
    best = ys0[i]; bd = ky * Math.max(0, Math.abs(y - yearsCY) - yearsHH);
  }
  for (let r = 1; r < dial.length; r++) {
    const cy = STATIONS[r - 1].bandCY;
    for (const it of dial[r]) { const d = Math.hypot(x - (dialX0 + dialW * it.cx), ky * (y - cy)); if (d < bd) { bd = d; best = it; } }
  }
  return best;
}
const atPointer = e => nearest(e.clientX - glassL, e.clientY - glassT);
let press = null, pointerJumpAt = -1e4;
function goDial(it, byKeyboard) {
  const L = aim && aim.it === it ? aim.L : landing(it);
  jumpTo(L.row, null, byKeyboard);
}
glass.addEventListener('pointerdown', e => {
  if (e.button > 0) return;
  press = e.pointerId;
  const it = atPointer(e); if (it) setAim(it, e.pointerType === 'mouse' ? 'hover' : 'press');
});
glass.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' && press !== e.pointerId) return;
  const it = atPointer(e); if (it) setAim(it, e.pointerType === 'mouse' ? 'hover' : 'press');
});
glass.addEventListener('pointerup', e => {
  if (press !== e.pointerId) return;
  press = null;
  const it = atPointer(e);
  if (!it) return;
  setAim(it, e.pointerType === 'mouse' ? 'hover' : 'press');
  pointerJumpAt = performance.now();
  goDial(it, false);
  if (e.pointerType !== 'mouse') aimT = setTimeout(() => clearAim('press'), 1100);
  if (scale.contains(document.activeElement)) document.activeElement.blur();
});
glass.addEventListener('pointercancel', () => { press = null; clearAim('press'); });     // the page took the touch to scroll
glass.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { press = null; clearAim('hover'); } });
glass.addEventListener('click', e => {
  const el = e.target.closest && e.target.closest('.yr,.tk');
  if (el) e.preventDefault();
  if (performance.now() - pointerJumpAt < 700) return;           // the pointer handlers above already jumped
  const it = el && itemOf.get(el);
  if (it) goDial(it, true);                                      // keyboard, switch or screen reader
});
function rove(it) { dial[it.r].forEach(o => { o.el.tabIndex = o === it ? 0 : -1; }); }
scale.addEventListener('focusin', e => { const it = itemOf.get(e.target); if (it) { rove(it); setAim(it, 'focus'); } });
scale.addEventListener('focusout', () => clearAim('focus'));
scale.addEventListener('keydown', e => {
  const it = itemOf.get(e.target); if (!it) return;
  const list = dial[it.r], i = list.indexOf(it);
  let n = null;
  if (e.key === 'ArrowRight') n = list[i + 1]; else if (e.key === 'ArrowLeft') n = list[i - 1];
  else if (e.key === 'Home') n = list[0]; else if (e.key === 'End') n = list[list.length - 1];
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    const step = e.key === 'ArrowDown' ? 1 : -1;
    for (let r = it.r + step; r >= 0 && r < dial.length && !n; r += step) {
      let bd = 1e9; dial[r].forEach(o => { const d = Math.abs(o.cx - it.cx); if (d < bd) { bd = d; n = o; } });
    }
  } else if (e.key === ' ' && it.kind === 't') { e.preventDefault(); goDial(it, true); return; }
  else return;
  e.preventDefault();
  if (n) { rove(n); n.el.focus(); }
});

// ---------- the coin flip ----------
let lastPickRow = null, toastT = 0;
function flip(who) {
  if (coin.anim) return;
  coin.who = who;
  const face = Math.random() < 0.5 ? 0 : 1, base = Math.floor(coin.rx / 360) * 360, to = base + (4 + Math.floor(Math.random() * 2)) * 360 + (face ? 180 : 0);
  if (reduced) { coin.rx = to; land(face); kick(); return; }
  const small = who === coinFab;
  coin.anim = { t0: performance.now(), dur: 1450, from: coin.rx, to, face, h: small ? 150 : 46, s: small ? 0.9 : 0.22 };
  kick();
}
function land(face) {
  let r; do { r = rows[Math.floor(Math.random() * rows.length)]; } while (rows.length > 1 && (r === cur.row || r === lastPickRow));
  if (lastPickRow) lastPickRow.el.classList.remove('picked');
  lastPickRow = r; r.el.classList.add('picked');
  const word = face ? 'خط' : 'شیر', en = face ? 'line' : 'lion';
  r.tagEl.replaceChildren('The coin says ', h('span', { lang: 'fa', dir: 'rtl' }, word));
  const what = [r.e.code, r.e.t].filter(Boolean).join(', ');
  coinSay.replaceChildren(h('span', { lang: 'fa', dir: 'rtl' }, word), ` (${en}). Tuning to ${what}.`);
  toast.replaceChildren(h('span', { lang: 'fa', dir: 'rtl' }, word), ` · ${r.e.code || r.e.ch || r.e.t}`); toast.hidden = false;
  clearTimeout(toastT); toastT = setTimeout(() => { toast.hidden = true; }, 4200);
  jumpTo(r, null, false);
}
$('#flipBtn').addEventListener('click', () => flip(coinMain));
fab.addEventListener('click', () => flip(coinFab));

// ---------- controls ----------
// the big knob can be dragged to scroll; nothing else on the page touches scrolling
const knob = $('#knob');
let drag = null, knobC = null;
const angleOf = e => Math.atan2(e.clientY - knobC[1], e.clientX - knobC[0]) * 180 / Math.PI;
knob.addEventListener('pointerdown', e => { const b = knob.getBoundingClientRect(); knobC = [b.left + b.width / 2, b.top + b.height / 2]; drag = angleOf(e); try { knob.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault(); });
knob.addEventListener('pointermove', e => { if (drag == null) return; const a = angleOf(e); let d = a - drag; if (d > 180) d -= 360; if (d < -180) d += 360; drag = a; window.scrollBy({ top: d * 3.4, behavior: 'instant' }); });
const endDrag = () => { drag = null; };
knob.addEventListener('pointerup', endDrag); knob.addEventListener('pointercancel', endDrag);

// phone: the station name opens the presets
const tStation = $('#tStation'), drawer = $('#drawer');
const closeDrawer = () => { drawer.hidden = true; tStation.setAttribute('aria-expanded', 'false'); };
tStation.addEventListener('click', () => { if (!phone) return; const open = drawer.hidden; drawer.hidden = !open; tStation.setAttribute('aria-expanded', String(open)); });
drawer.addEventListener('click', e => { if (e.target.closest('a')) closeDrawer(); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !drawer.hidden) closeDrawer(); });

// label-tape menu (shared kit)
(() => { const b = $('#top .menu'), m = $('#menu');
  b.addEventListener('click', () => { const o = m.hidden; m.hidden = !o; b.setAttribute('aria-expanded', o); b.textContent = o ? 'Close' : 'Menu'; });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !m.hidden) b.click(); }); })();

// what is on screen: the console's coin and meters only move while they can be seen;
// on a phone the floating coin shows once the console's coin has been scrolled past
const syncVis = () => { coinFab.vis = phone && !fab.hidden; };
if ('IntersectionObserver' in window) {
  new IntersectionObserver(es => { coinMain.vis = es[0].isIntersecting; fab.hidden = es[0].isIntersecting || es[0].boundingClientRect.top > 0; syncVis(); coinMain.last = coinFab.last = ''; kick(); }, { rootMargin: '-60px 0px 0px 0px' }).observe(coinMain.box);
  new IntersectionObserver(es => { consoleVis = es[0].isIntersecting; lastWarm = -1; vus.forEach(m => { m.last = ''; }); kick(); }).observe(consoleEl);
} else { fab.hidden = false; syncVis(); }

const syncStation = () => { tStation.tabIndex = phone ? 0 : -1; if (!phone) closeDrawer(); syncVis(); };
addEventListener('scroll', kick, { passive: true });
['wheel', 'touchstart', 'keydown'].forEach(n => addEventListener(n, () => { jump = null; }, { passive: true }));   // the visitor took over
addEventListener('pointermove', e => { px = e.clientX / vw; py = e.clientY / vh; kick(); }, { passive: true });
let rz = 0;
addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => {
  // a phone's browser bar sliding in or out changes only the height: nothing is re-measured for that
  if (innerWidth === vw && (coarse || innerHeight === vh)) return;
  measure(); syncStation(); kick();
}, 120); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
const onMq = e => { reduced = e.matches; measure(); kick(); };
if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq);

// ---------- go ----------
readColors(); $('#setName').textContent = SETS[setI][1];
featurePick();
measure(); syncStation();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measure(); kick(); });
addEventListener('load', () => { measure(); kick(); });
if (location.hash.length > 1) { const r = jumpIds[location.hash.slice(1)]; if (r) window.scrollTo(0, topFor(r)); }
cur.frac = stateAt(Math.max(0, scrollY) + readY, 0).frac;
kick();
})();
