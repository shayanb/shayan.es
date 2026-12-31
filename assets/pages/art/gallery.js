// Art, "Walkthrough": hangs the works that build-data.js read from _data/index/art.yml on a gallery wall and walks you along it.
// Vertical scroll is native; one requestAnimationFrame loop reads scrollY and slides the track sideways.
// Nothing here invents content: titles, years, media, sizes, events and descriptions come from window.ART.
(() => {
'use strict';
const D = window.ART || { rooms: [] };
D.rooms = (D.rooms || []).filter(r => r && r.works && r.works.length);   // an empty list in the YAML is no room
const SITE = (window.PAGE && window.PAGE.site) || '';   // the site's base address (empty at the root)
const $ = (s, r = document) => r.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const flat = matchMedia('(prefers-reduced-motion: reduce)').matches || /[?&]flat\b/.test(location.search);
if (flat) document.documentElement.classList.add('flat');

// ---- small DOM helper: h('p', {class:'x'}, 'text', node) ----
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  if (props) for (const k in props) { const v = props[k]; if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'style') e.style.cssText = v; else e.setAttribute(k, v === true ? '' : v); }
  for (const k of kids.flat(Infinity)) if (k != null && k !== false) e.append(k);
  return e;
}
// seeded random, so one "hang" is consistent from top to bottom
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const pick = (r, a) => a[Math.floor(r() * a.length)];
const shuffle = (r, a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const between = (r, a, b) => a + r() * (b - a);

// ---- what a hang can choose from ----
const LIGHT_FLOOR = { f1: '#c3bdb0', f2: '#958f83', skirt: '#dedad0' };
const PAINT = {
  entrance: [
    { wall: '#efece4', ink: '#17171a', dim: '#5a5852', rule: 'rgba(0,0,0,.2)', accent: '#d8402c', ...LIGHT_FLOOR },
    { wall: '#eceef0', ink: '#15171a', dim: '#565b61', rule: 'rgba(0,0,0,.2)', accent: '#2f55d4', ...LIGHT_FLOOR },
    { wall: '#f3eee2', ink: '#1a1714', dim: '#5e574c', rule: 'rgba(0,0,0,.2)', accent: '#b5541f', ...LIGHT_FLOOR },
  ],
  projection: [
    { wall: '#121318', ink: '#f1efe8', dim: '#aeb0b8', rule: 'rgba(255,255,255,.22)', accent: '#8fb4ff', f1: '#23242a', f2: '#0b0b0e', skirt: '#2c2d33' },
    { wall: '#191313', ink: '#f3eee8', dim: '#b9aeab', rule: 'rgba(255,255,255,.22)', accent: '#ff9a7b', f1: '#2a2222', f2: '#0e0a0a', skirt: '#342a2a' },
    { wall: '#0f1918', ink: '#eef2ef', dim: '#a6b5b1', rule: 'rgba(255,255,255,.22)', accent: '#7be0c3', f1: '#1f2a29', f2: '#080d0c', skirt: '#283533' },
  ],
  'white-room': [
    { wall: '#f1efe9', ink: '#17171a', dim: '#5a5852', rule: 'rgba(0,0,0,.2)', accent: '#d8402c', ...LIGHT_FLOOR },
    { wall: '#e9ecec', ink: '#15171a', dim: '#555a5c', rule: 'rgba(0,0,0,.2)', accent: '#1f6f8f', ...LIGHT_FLOOR },
    { wall: '#f4eee2', ink: '#1a1714', dim: '#5e574c', rule: 'rgba(0,0,0,.2)', accent: '#a8511f', ...LIGHT_FLOOR },
  ],
  vitrine: [
    { wall: '#2e4a40', ink: '#f2f1ea', dim: '#c3cfc8', rule: 'rgba(255,255,255,.25)', accent: '#f0c25a', f1: '#aaa598', f2: '#7b766b', skirt: '#1d3029' },
    { wall: '#5b2c2a', ink: '#f6efe9', dim: '#e0c9c4', rule: 'rgba(255,255,255,.25)', accent: '#f3c98a', f1: '#aaa598', f2: '#7b766b', skirt: '#3d1c1b' },
    { wall: '#28395a', ink: '#f0f2f6', dim: '#c3cbdb', rule: 'rgba(255,255,255,.25)', accent: '#ffd27a', f1: '#aaa598', f2: '#7b766b', skirt: '#1a2640' },
    { wall: '#5f5133', ink: '#f6f2e6', dim: '#e2d8be', rule: 'rgba(255,255,255,.25)', accent: '#ffe08a', f1: '#aaa598', f2: '#7b766b', skirt: '#40361f' },
  ],
  'print-room': [
    { wall: '#dde4dd', ink: '#161a17', dim: '#4f5650', rule: 'rgba(0,0,0,.2)', accent: '#1f7a55', ...LIGHT_FLOOR },
    { wall: '#e5ddcf', ink: '#1a1714', dim: '#585145', rule: 'rgba(0,0,0,.2)', accent: '#b5541f', ...LIGHT_FLOOR },
    { wall: '#d8e0e7', ink: '#14181c', dim: '#4c555d', rule: 'rgba(0,0,0,.2)', accent: '#2f55d4', ...LIGHT_FLOOR },
    { wall: '#e8d8d4', ink: '#1c1514', dim: '#5c4d4a', rule: 'rgba(0,0,0,.2)', accent: '#b23a48', ...LIGHT_FLOOR },
  ],
};
const PLINTH = [
  { pl0: '#ffffff', pl1: '#eceae3', pl2: '#cdc9bf', plink: '#17171a', pldim: '#55534d' },
  { pl0: '#3b3b3f', pl1: '#242427', pl2: '#141416', plink: '#f1efe8', pldim: '#b5b2a9' },
];
const FRAMES = ['black', 'oak', 'white', 'steel'];
const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
// One plain line per room, in Shayan's voice. The counts and kinds in it are read from the data, so it stays true when the YAML grows.
function note(room) {
  const n = room.works.length, N = cap(n < WORDS.length ? WORDS[n] : String(n)), one = n === 1;
  if (room.kind === 'projection') return N + ' video ' + (one ? 'piece' : 'pieces') + ', shown here as ' + (one ? 'a still' : 'stills') + '.' + (room.works.every(w => w.watch) ? (one ? ' Its label has a link to watch.' : ' Each label has a link to watch.') : '');
  if (room.kind === 'vitrine') return N + (one ? ' object' : ' objects') + ', kept under glass.';
  if (room.kind === 'print-room') {
    const tat = w => w.type === 'temp-tattoo' || /tattoo/i.test(w.category || ''), t = room.works.some(tat), st = room.works.some(w => !tat(w));
    return (t && st ? 'Sticker and temporary tattoo designs' : t ? 'Temporary tattoo designs' : 'Sticker designs') + ', clipped to a rail as sheets.';
  }
  const mixed = room.works.every(w => /^mixed media/i.test(w.medium || ''));
  return N + (mixed ? ' mixed media' : '') + (one ? ' piece, in its frame.' : ' pieces, in their frames.');
}
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

// ---- counts, straight from the data ----
const allWorks = D.rooms.flatMap(r => r.works);
const letter = i => i < 26 ? String.fromCharCode(65 + i) : 'R' + (i + 1);
// a work with no photograph still hangs: it gets a title card in place of the picture
D.rooms.forEach((r, ri) => r.works.forEach((w, wi) => { w.cat = letter(ri) + '.' + (wi + 1); w.room = r; w.photos = w.photos || []; w.descr = w.descr || []; w.shots = w.photos.length ? w.photos : [{ card: 1, w: 4, h: 3 }]; }));
const asp = p => p && p.w && p.h ? p.w / p.h : 4 / 3;
const nPhotos = allWorks.reduce((n, w) => n + w.photos.length, 0);
const years = allWorks.map(w => w.year).filter(Boolean);
const yearSpan = years.length ? (Math.min(...years) === Math.max(...years) ? String(years[0]) : Math.min(...years) + ' to ' + Math.max(...years)) : '';

const stage = $('#stage'), walk = $('#walk'), track = $('#track'), mtrack = $('#mtrack');
const plan = $('#plan'), planbox = $('#planbox'), you = $('#you');
let seed = (Math.random() * 1e9) | 0;
let bays = [], mbays = [], roomEls = [], dust = [], planLinks = [], scatters = [], msheets = [];

// ---------- building blocks ----------
// A photo is shown from its WebP copy in img/. If build-data.js found no copy (a new image in the YAML), or the copy
// fails to load, the repo image itself is used: the site's address plus the path from the YAML.
function img(p, alt, big) {
  const own = /^https?:/.test(p.o || '') ? p.o : SITE + '/' + String(p.o || '').replace(/^\/+/, '');
  const e = h('img', { src: p.u || (big ? p.l : p.s), alt, width: p.w, height: p.h, loading: 'lazy', decoding: 'async', draggable: 'false', class: p.w && p.h ? null : 'nosize' });
  if (!p.u && p.o) e.addEventListener('error', () => { if (!e.dataset.fb) { e.dataset.fb = '1'; e.src = own; } });
  return e;
}
function shot(w, i, alt, big) {
  const p = w.shots[i];
  return p.card ? h('span', { class: 'tcard' }, h('span', { class: 'tc-in' }, h('em', null, w.title), w.year ? h('small', null, String(w.year)) : null)) : img(p, alt, big);
}
function plainText(para) { return (para || []).map(s => s.br ? ' ' : s.t).join('').replace(/\s+/g, ' ').trim(); }
function title(w, tag) { return h(tag, null, h('em', null, w.title), w.year ? [', ', h('span', null, String(w.year))] : null); }
function metaLine(w) {
  const bits = [];
  if (w.room.kind === 'vitrine' || w.room.kind === 'print-room') { if (w.category) bits.push(w.category); if (w.event) bits.push(w.event); }
  else { if (w.medium) bits.push(w.medium); if (w.dimensions) bits.push(w.dimensions); if (w.duration) bits.push(w.duration); }
  return bits.join(' · ');
}
function label(w) {
  const acts = h('div', { class: 'acts' },
    h('button', { type: 'button', class: 'more', 'data-open': w.id }, h('span', null, 'Closer look')),
    w.watch ? h('a', { class: 'watch', href: w.watch, target: '_blank', rel: 'noopener' }, h('span', null, 'Watch'), w.duration ? h('b', null, w.duration) : null, h('i', { 'aria-hidden': 'true', style: 'font-style:normal' }, '↗')) : null);
  const m = metaLine(w);
  return h('div', { class: 'label' }, h('p', { class: 'cat' }, w.cat + (w.photos.length > 1 ? ' · ' + w.photos.length + ' photos' : '')), title(w, 'h3'), m ? h('p', { class: 'meta' }, m) : null,
    w.descr[0] ? h('p', { class: 'ex' }, plainText(w.descr[0])) : null, acts);
}
function opener(w, cls, i, kids, extra) {
  const p = w.shots[i || 0];
  const b = h('button', { type: 'button', class: cls, 'data-open': w.id, 'data-i': i || 0, 'aria-label': 'Closer look: ' + w.title + (w.photos.length > 1 ? ', photograph ' + ((i || 0) + 1) + ' of ' + w.photos.length : ''), ...(extra || {}) }, kids);
  b.style.setProperty('--a', asp(p).toFixed(4));
  return b;
}
function framed(w, i, r, small) {
  const style = pick(r, FRAMES), bw = Math.round(between(r, 5, 10)), mw = small ? Math.round(between(r, 6, 12)) : Math.round(between(r, 10, 24));
  const b = opener(w, 'pic' + (small ? ' small' : ''), i, [
    h('span', { class: 'frame ' + style }, h('span', { class: 'mat', style: `--mw:${mw}px` }, shot(w, i, w.title + (i ? ', detail' : '')))),
    h('span', { class: 'glass' })]);
  b.style.setProperty('--bw', bw + 'px');
  return b;
}
function roomShell(id, cls, paint, extra) {
  const s = h('section', { class: 'room ' + cls, id, 'data-room': id });
  const set = { '--wallc': paint.wall, '--ink': paint.ink, '--dim': paint.dim, '--rule': paint.rule, '--accent': paint.accent, '--floor1': paint.f1, '--floor2': paint.f2, '--skirt': paint.skirt, ...(extra || {}) };
  for (const k in set) s.style.setProperty(k, set[k]);
  const wall = h('div', { class: 'wall' });
  s.append(wall, h('div', { class: 'floorstrip' }));
  return [s, wall];
}
function roomTitle(room, n) {
  const words = room.name.split(' ');
  return h('header', { class: 'bay roomtitle' },
    h('p', { class: 'rt-no' }, 'Room ' + n + ' of ' + D.rooms.length),
    h('h2', null, words[0], words.length > 1 ? [' ', h('em', null, words.slice(1).join(' '))] : null),
    h('p', { class: 'rt-note' }, note(room), h('small', null, plural(room.works.length, 'work', 'works') + ' · ' + plural(room.works.reduce((a, w) => a + w.photos.length, 0), room.kind === 'projection' ? 'still' : 'photo', room.kind === 'projection' ? 'stills' : 'photos'))));
}

// ---------- the rooms ----------
function entrance(r) {
  const [s, wall] = roomShell('entrance', 'entry', pick(r, PAINT.entrance));
  s.removeAttribute('data-room');
  wall.append(h('header', { class: 'bay entrance' },
    h('p', { class: 'kicker' }, 'A small gallery · ' + plural(D.rooms.length, 'room', 'rooms')),
    h('h1', null, h('b', null, 'Artistic'), ' works'),
    h('p', { class: 'lede' }, 'The part of my work that hangs on a wall or sticks to a laptop: videos, framed pieces, swag and sticker designs. Scroll, and you walk along the wall.'),
    h('p', { class: 'count' }, [plural(allWorks.length, 'work', 'works'), plural(nPhotos, 'photo', 'photos'), yearSpan].filter(Boolean).join(' · ')),
    h('ul', { class: 'roomlist' }, D.rooms.map((room, i) => h('li', null, h('a', { href: '#' + room.id, 'data-jump': room.id },
      h('span', { class: 'n' }, String(i + 1)), h('span', null, room.name), h('span', { class: 'q' }, plural(room.works.length, 'work', 'works'), h('i', { 'aria-hidden': 'true' }, '→'))))))));
  return s;
}
function projection(room, n, r) {
  const [s, wall] = roomShell(room.id, 'dark', pick(r, PAINT.projection));
  wall.append(roomTitle(room, n));
  for (const w of shuffle(r, room.works)) {
    const b = opener(w, 'pic', 0, [h('span', { class: 'beam' }, h('canvas', { 'aria-hidden': 'true' })), shot(w, 0, 'Still from ' + w.title)]);
    wall.append(h('article', { class: 'bay work proj', 'data-id': w.id }, h('div', { class: 'hang' }, b), label(w)));
  }
  return s;
}
function whiteRoom(room, n, r) {
  const [s, wall] = roomShell(room.id, 'white', pick(r, PAINT['white-room']));
  wall.append(roomTitle(room, n));
  for (const w of shuffle(r, room.works)) {
    const dy = Math.round(between(r, -8, 8));
    wall.append(h('article', { class: 'bay work', 'data-id': w.id, style: `--dy:${dy}px` }, h('div', { class: 'hang' }, h('i', { class: 'spot' }), framed(w, 0, r)), label(w)));
    w.photos.slice(1).forEach((p, k) => wall.append(h('div', { class: 'bay detail', 'data-id': w.id, style: `--dy:${Math.round(between(r, -14, 14))}px` },
      h('div', { class: 'hang' }, h('i', { class: 'spot', style: '--lux:.3' }), h('div', { style: 'position:relative' }, framed(w, k + 1, r, true), h('p', { class: 'cap' }, 'Detail'))))));
  }
  return s;
}
function vitrine(room, n, r) {
  const pl = pick(r, PLINTH);
  const [s, wall] = roomShell(room.id, 'case', pick(r, PAINT.vitrine), { '--pl0': pl.pl0, '--pl1': pl.pl1, '--pl2': pl.pl2, '--plink': pl.plink, '--pldim': pl.pldim });
  wall.append(roomTitle(room, n));
  for (const w of shuffle(r, room.works)) {
    const top = Math.floor(r() * w.shots.length);   // which photograph stands in the case this time
    const o = opener(w, 'pic obj', top, [h('span', { class: 'card' }, shot(w, top, w.title))]);
    o.style.setProperty('--r', between(r, -2.2, 2.2).toFixed(2) + 'deg');
    wall.append(h('article', { class: 'bay work casebay', 'data-id': w.id }, h('div', { class: 'cell' }, o, h('span', { class: 'glass' })), h('div', { class: 'plinth' }, label(w))));
  }
  return s;
}
// Room 4. Every photo of every group is its own print, scattered on the group's sheet. Nothing here is placed by hand:
// build() only decides the order, the tilt, the nudge and what lies on top (all from the visit's seed);
// layStickers() turns that into positions for whatever number of photos a group has, at whatever size the screen gives.
function printRoom(room, n, r) {
  const [s, wall] = roomShell(room.id, 'print', pick(r, PAINT['print-room']));
  wall.append(roomTitle(room, n));
  for (const w of shuffle(r, room.works)) {
    const sheet = h('div', { class: 'sheet' }, h('i', { class: 'clip l' }), h('i', { class: 'clip r' }));
    const order = shuffle(r, w.shots.map((_, i) => i)), zs = shuffle(r, order.map((_, i) => i));
    const items = order.map((i, k) => {
      const b = opener(w, 'stk', i, [shot(w, i, w.title + (w.shots.length > 1 ? ', ' + (i + 1) + ' of ' + w.shots.length : ''))]);
      b.style.setProperty('--or', ((r() < .5 ? -1 : 1) * between(r, 1.2, 5.2)).toFixed(1) + 'deg'); b.style.zIndex = String(1 + zs[k]);
      sheet.append(b);
      return { a: asp(w.shots[i]), jx: between(r, -1, 1), jy: between(r, -1, 1) };
    });
    const board = h('div', { class: 'board' }, sheet);
    board.style.setProperty('--k', between(r, .6, 1.3).toFixed(2));
    const bay = h('article', { class: 'bay work stkbay', 'data-id': w.id, style: `--dy:0px` }, h('div', { class: 'hang' }, board), label(w));
    scatters.push({ sheet, bay, items, flip: r() < .5 ? 1 : -1 });
    wall.append(bay);
  }
  return s;
}
// Places n prints in loose rows: neighbours overlap by about a fifth, rows are offset like bricks, so no print is ever covered.
// o.H: the height to fill (rows fixed, the sheet grows sideways). o.aw: the width a phone gives (up to two columns fit in it).
// o.cols + o.cw: the calm page instead fixes the columns and grows downward.
function scatter(items, o, flip) {
  const n = items.length, A = 4 / 3, SX = .82, SY = o.cols ? .9 : .76;
  let R, per, cw, ch;
  if (o.cols) { per = Math.min(o.cols, n); R = Math.ceil(n / per); cw = n === 1 ? o.cw * 1.4 : o.cw; ch = cw / A; }
  else {
    R = n <= o.row1 ? 1 : 2; per = Math.ceil(n / R);
    ch = o.H * (n === 1 ? .96 : R === 1 ? .78 : .97 / (1 + SY)); cw = ch * A;
    if (o.aw) { const lim = o.aw * .97 / (1 + SX * (Math.min(per, 2) - 1) + (R > 1 && n % 2 === 0 ? SX * .5 : 0)); if (cw > lim) { cw = lim; ch = cw / A; } }
  }
  const brick = R > 1 && (n % per === 0 || R > 2), box = [];
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  items.forEach((it, i) => {
    const k = Math.floor(i / per), j = i % per, m = Math.min(per, n - k * per);
    const row = (m - 1) * SX * cw, shift = brick && m === per ? (k % 2 ? 1 : -1) * flip * SX * cw / 4 : 0;
    const cx = -row / 2 + shift + j * SX * cw + it.jx * cw * .045;
    const cy = k * SY * ch + (R === 1 && n > 1 && (j + (flip > 0 ? 1 : 0)) % 2 ? ch * .2 : 0) + it.jy * ch * .05;
    const w = Math.min(cw, ch * it.a * (it.a < 1 ? 1.16 : 1)), hh = w / it.a;
    const q = { x: cx - w / 2, y: cy - hh / 2, w, h: hh }; box.push(q);
    x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x + q.w); y1 = Math.max(y1, q.y + q.h);
  });
  const k = Math.min(1, o.H ? o.H / (y1 - y0) : 1, o.aw && (per <= 2 || o.cols) ? o.aw / (x1 - x0) : 1);
  for (const q of box) { q.x = (q.x - x0) * k; q.y = (q.y - y0) * k; q.w *= k; q.h *= k; }
  return { W: (x1 - x0) * k, H: (y1 - y0) * k, box };
}
const deskQ = matchMedia('(min-width:900px)');
function layStickers() {
  if (!scatters.length) return;
  const desk = deskQ.matches, pad = desk ? 20 : 14;
  let o;
  if (flat) { const aw = Math.min(vw - 48, 560) - pad * 2; o = { cols: desk ? 3 : 2, cw: desk ? 190 : Math.min(190, aw / 1.86), aw }; }
  else if (desk) o = { H: scatters[0].bay.parentNode.offsetHeight * .52 - pad * 2, row1: 2 };
  else o = { H: scatters[0].sheet.closest('.hang').clientHeight - 44 - 14 - pad * 2, aw: vw - 48 - pad * 2, row1: 1 };
  scatters.forEach((sc, gi) => {
    const L = scatter(sc.items, o, sc.flip), W = Math.round(L.W + pad * 2), H = Math.round(L.H + pad * 2);
    for (const sheet of [sc.sheet, msheets[gi]]) {
      if (!sheet) continue;
      sheet.style.width = W + 'px'; sheet.style.height = H + 'px';
      const kids = sheet.querySelectorAll('.stk');
      L.box.forEach((q, i) => { const st = kids[i].style; st.left = (pad + q.x).toFixed(1) + 'px'; st.top = (pad + q.y).toFixed(1) + 'px'; st.width = q.w.toFixed(1) + 'px'; st.height = q.h.toFixed(1) + 'px'; });
    }
    // a group with more prints than a phone is wide makes its bay wider; its label then walks along with you (see frame)
    const wide = !flat && !desk && W > vw - 47;
    sc.bay.classList.toggle('wide', wide); if (msheets[gi]) msheets[gi].closest('.bay').classList.toggle('wide', wide);
    if (!wide) { const lab = sc.bay.querySelector('.label'); if (lab) lab.style.transform = ''; }
  });
}
const BUILD = { projection, 'white-room': whiteRoom, vitrine, 'print-room': printRoom };
const rgb = hex => { const v = parseInt(hex.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };

function build() {
  const r = rng(seed);
  track.textContent = ''; mtrack.textContent = ''; scatters = []; msheets = [];
  const parts = [entrance(r)];
  D.rooms.forEach((room, i) => { parts.push(h('i', { class: 'jamb', 'aria-hidden': 'true' }), (BUILD[room.kind] || whiteRoom)(room, i + 1, r)); });
  track.append(...parts);
  // one work gets the brightest lamp this time
  const cands = [...track.querySelectorAll('.bay.work:not(.casebay)')]; if (cands.length) pick(r, cands).classList.add('star');
  // the floor's copy: walls only, nothing in it can be focused or clicked. Each copy ends in a strip of floor colour
  // that thickens with distance, so the reflection fades without a mask over a moving layer.
  if (!flat) for (const p of parts) {
    if (p.classList.contains('jamb')) { mtrack.append(p.cloneNode()); continue; }
    const c = h('div', { class: p.className, style: p.style.cssText }), wall = p.querySelector('.wall').cloneNode(true); c.append(wall);
    c.querySelectorAll('[id]').forEach(e => e.removeAttribute('id'));
    c.querySelectorAll('button,a').forEach(e => { e.tabIndex = -1; e.removeAttribute('data-open'); e.removeAttribute('data-jump'); e.removeAttribute('href'); e.removeAttribute('target'); e.removeAttribute('rel'); e.removeAttribute('aria-label'); });
    c.querySelectorAll('img').forEach(e => { e.alt = ''; });
    const a = rgb(p.style.getPropertyValue('--floor1')), b = rgb(p.style.getPropertyValue('--floor2')), mix = (t, al) => 'rgba(' + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',') + ',' + al + ')';
    wall.append(h('i', { class: 'mfade', style: 'background:linear-gradient(0deg,' + mix(0, 0) + ',' + mix(.35, .5) + ' 35%,' + mix(.92, 1) + ' 92%,' + mix(1, 1) + ')' }));
    mtrack.append(c);
  }
  msheets = [...mtrack.querySelectorAll('.sheet')];
  mbays = [...mtrack.querySelectorAll('.bay')];
  bays = [...track.querySelectorAll('.bay')].map((el, i) => ({ el, m: mbays[i] || null, l: 0, r: 0, on: null, fed: false, fx: !!el.querySelector('.spot,.glass,.board'), lab: null }));
  roomEls = D.rooms.map(room => ({ id: room.id, el: document.getElementById(room.id), l: 0, w: 0, dark: room.kind === 'projection' || room.kind === 'vitrine' }));
  dust = flat ? [] : [...track.querySelectorAll('.beam canvas')].map(c => ({ c, b: bays.find(q => q.el.contains(c)), ctx: c.getContext('2d'), w: 0, h: 0, motes: Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), z: .4 + Math.random() * .6, p: Math.random() * 6.28 })) }));
  // floor plan
  planbox.querySelectorAll('a').forEach(a => a.remove());
  planLinks = D.rooms.map((room, i) => { const a = h('a', { href: '#' + room.id, 'data-jump': room.id, title: room.name }, String(i + 1), h('span', null, room.name)); planbox.insertBefore(a, you); return a; });
  $('#hangno').textContent = 'no. ' + (seed % 9000 + 1000); plan.classList.toggle('many', D.rooms.length > 4);
}

// ---------- measuring ----------
// Everything the walk needs is measured here, once, and again only when the width changes (or the fonts arrive).
// The frame loop reads none of it from the page. The small viewport height is read from a 100svh probe, so the
// "short screen" type sizes are chosen once and do not flip when a phone's toolbar slides away mid-scroll.
const cueEl = $('.cue');
const probe = h('i', { style: 'position:fixed;left:0;top:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none', 'aria-hidden': 'true' });
document.body.append(probe);
let vw = innerWidth, W = 0, range = 0, top0 = 0, stageH = innerHeight, lastX = -1, lastRoom = -2, planL = [], planW = [];
function measure() {
  vw = document.documentElement.clientWidth;
  const sv = probe.offsetHeight || innerHeight;
  document.documentElement.classList.toggle('short', vw < 900 && sv <= 740);
  document.documentElement.classList.toggle('low', vw >= 900 && sv <= 790);   // a laptop-height window: the entrance sets a little tighter
  layStickers();
  if (flat) { walk.style.height = ''; return; }
  const t0 = track.getBoundingClientRect().left;
  W = track.scrollWidth; range = Math.max(0, W - vw); stageH = stage.offsetHeight;
  walk.style.height = (range + stageH) + 'px';
  top0 = walk.getBoundingClientRect().top + scrollY;
  for (const b of bays) { const q = b.el.getBoundingClientRect(); b.l = q.left - t0; b.r = q.right - t0; b.on = null; b.lab = b.el.classList.contains('wide') ? b.el.querySelector('.label') : null; }
  for (const m of roomEls) { const q = m.el.getBoundingClientRect(); m.l = q.left - t0; m.w = q.width; }
  for (const d of dust) { const q = d.c.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 1.5); d.w = q.width; d.h = q.height; d.c.width = Math.max(2, Math.round(q.width * dpr)); d.c.height = Math.max(2, Math.round(q.height * dpr)); d.ctx.setTransform(dpr, 0, 0, dpr, 0, 0); d.cone = null; }
  planL = planLinks.map(a => a.offsetLeft); planW = planLinks.map(a => a.offsetWidth);
  // the scroll cue sits at the bottom centre of the first screen: white tape if a dark room is behind it there
  let ci = -1; for (let i = 0; i < roomEls.length; i++) if (vw / 2 + 60 >= roomEls[i].l) ci = i;
  if (cueEl) cueEl.classList.toggle('on-dark', ci >= 0 && roomEls[ci].dark);
  lastX = -1; lastRoom = -2;
}

// ---------- the walk ----------
// On a touch screen the wall follows this frame's scrollY exactly (the phone already gives the scroll its momentum;
// easing on top of it would drift and catch up). With a mouse wheel the walk is eased, by time and not by frame.
const coarse = matchMedia('(pointer: coarse)').matches;
const topBar = $('#top'), menuEl = $('#menu');
let darkL = null, darkR = null, wasOut = false, wasAway = null;
function darkAt(x) {   // which wall is behind the tapes: left pair and Menu are judged separately; the way out is dark too
  let l = -1, r = -1; for (let i = 0; i < roomEls.length; i++) { if (x + 70 >= roomEls[i].l) l = i; if (x + vw - 50 >= roomEls[i].l) r = i; }
  const dl = wasOut || (l >= 0 && roomEls[l].dark), dr = wasOut || (r >= 0 && roomEls[r].dark);
  if (dl !== darkL) { darkL = dl; topBar.classList.toggle('dark-l', dl); } if (dr !== darkR) { darkR = dr; topBar.classList.toggle('dark-r', dr); menuEl.classList.toggle('dark-r', dr); }
}
const STEP = 1000 / 60;
let cur = scrollY, prev = cur, sway = 0, swayV = 0, g = 0, gPtr = 0, lastG = 9, lastSway = 9, running = false, lookOpen = false, lastT = 0, acc = 0, lit = [], relit = false;
function frame(now) {
  const dt = lastT ? clamp(now - lastT, 1, 80) : STEP; lastT = now;
  const target = window.scrollY;
  if (coarse) cur = target; else { cur += (target - cur) * (1 - Math.exp(-dt / 75)); if (Math.abs(target - cur) < .4) cur = target; }
  const x = clamp(cur - top0, 0, range);   // clamped: a phone's rubber band goes below 0 and past the end
  if (x !== lastX) {
    const tr = 'translate3d(' + (-x).toFixed(2) + 'px,0,0)';
    track.style.transform = tr; mtrack.style.transform = tr;
    // only the bays near the window are painted; their pictures start loading a screen ahead
    const lo = x - vw * .9, hi = x + vw * 1.9; let nl = 0;
    for (let i = 0; i < bays.length; i++) {
      const b = bays[i], on = b.r > lo && b.l < hi;
      if (on !== b.on) { b.on = on; b.el.style.visibility = on ? '' : 'hidden'; if (b.m) b.m.style.visibility = on ? '' : 'hidden'; if (on && !b.fed) { b.fed = true; for (const e of b.el.querySelectorAll('img[loading]')) e.loading = 'eager'; } }
      if (b.fx && b.r > x && b.l < x + vw) { if (lit[nl] !== b) { lit[nl] = b; relit = true; } nl++; }
      // on a phone, a sheet wider than the screen keeps its label beside you until the sheet ends
      if (b.lab && on) b.lab.style.transform = 'translate3d(' + clamp(x - b.l, 0, b.r - b.l - vw).toFixed(1) + 'px,0,0)';
    }
    if (lit.length !== nl) { lit.length = nl; relit = true; }
    // where you are on the floor plan
    const c = x + vw / 2; let ri = -1; for (let i = 0; i < roomEls.length; i++) if (c >= roomEls[i].l) ri = i;
    if (ri !== lastRoom) { lastRoom = ri; planLinks.forEach((a, i) => i === ri ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); }
    // the name tapes turn white while a dark wall is behind them
    darkAt(x);
    const k = Math.max(0, ri), m = roomEls[k]; if (m) { const f = ri < 0 ? 0 : clamp((c - m.l) / m.w, 0, 1); you.style.transform = 'translate3d(' + (planL[k] - 4 + f * planW[k]).toFixed(1) + 'px,0,0)'; }
    lastX = x;
  }
  // the floor plan steps aside at the way out, under the closer look, and at the very start, while the scroll cue has the floor
  const away = target > top0 + range + stageH * .35 || lookOpen || target <= 24;
  if (away !== wasAway) { wasAway = away; plan.classList.toggle('away', away); }
  const out = target > top0 + range + stageH - 40; if (out !== wasOut) { wasOut = out; darkAt(x); }
  // walking speed sways what hangs; the glints follow the pointer and the walk. A small flourish, stepped at a fixed
  // rate so it behaves the same at 60 and 120 frames a second, and written only to the bays in the window
  // (their lamp, glass glint and sheet are layers of their own, so this costs no repaint).
  const v = (cur - prev) * (STEP / dt); prev = cur;
  const gT = (range ? x / range : 0) * .55 + gPtr * .45;
  acc += dt; let n = 0;
  while (acc >= STEP && n < 5) { acc -= STEP; n++; swayV += (clamp(v * .11, -3.2, 3.2) - sway) * .1; swayV *= .86; sway += swayV; g += (gT - g) * .12; }
  if (n === 5) acc = 0;
  const gv = (g * 6) % 1.6;   // the glint crosses each pane several times along the walk
  const sw = relit || Math.abs(sway - lastSway) > .01, gl = relit || Math.abs(gv - lastG) > .002;
  if (sw || gl) {
    const s1 = sway.toFixed(3), g1 = gv.toFixed(4);
    for (const b of lit) { if (sw) b.el.style.setProperty('--sway', s1); if (gl) b.el.style.setProperty('--g', g1); }   // the floor's copy stays still
    if (sw) lastSway = sway; if (gl) lastG = gv; relit = false;
  }
  // the projector's cone and the dust in it, drawn only while that bay is in the window
  let dusty = false;
  for (const d of dust) {
    if (!d.b || d.b.r < x || d.b.l > x + vw || lookOpen || document.hidden) continue; dusty = true;
    const k = d.ctx; k.clearRect(0, 0, d.w, d.h);
    if (!d.cone) { d.cone = k.createLinearGradient(0, 0, 0, d.h); d.cone.addColorStop(0, 'rgba(255,255,255,.2)'); d.cone.addColorStop(1, 'rgba(255,255,255,.035)'); }
    k.globalAlpha = 1; k.fillStyle = d.cone; k.beginPath(); k.moveTo(d.w * .47, 0); k.lineTo(d.w * .53, 0); k.lineTo(d.w * .96, d.h); k.lineTo(d.w * .04, d.h); k.closePath(); k.fill();
    k.fillStyle = '#fff';
    for (const m of d.motes) {
      m.y += (.0006 * m.z + Math.abs(v) * .00002) * (dt / STEP); m.x += (Math.sin(now * .0004 + m.p) * .0004 - v * .00006 * m.z) * (dt / STEP); if (m.y > 1) { m.y = 0; m.x = Math.random(); } if (m.x < 0) m.x += 1; if (m.x > 1) m.x -= 1;
      const half = .03 + m.y * .46, px = (.5 + (m.x - .5) * 2 * half) * d.w, py = m.y * d.h;   // stay inside the cone
      k.globalAlpha = (.25 + .5 * Math.sin(now * .002 + m.p * 3) ** 2) * m.z * .8; k.beginPath(); k.arc(px, py, .7 + m.z * .9, 0, 6.283); k.fill();
    }
  }
  if (cur !== target || Math.abs(swayV) > .002 || Math.abs(sway) > .01 || Math.abs(gT - g) > .002 || dusty) requestAnimationFrame(frame);
  else { running = false; lastT = 0; acc = 0; }
}
function kick() { if (!running && !flat && !document.hidden) { running = true; requestAnimationFrame(frame); } }

function jump(id, smooth) {
  const m = roomEls.find(q => q.id === id); if (!m) return;
  if (flat) { m.el.scrollIntoView(); return; }
  const y = top0 + clamp(m.l, 0, range);
  try { scrollTo({ top: y, behavior: smooth ? 'smooth' : 'auto' }); } catch (e) { scrollTo(0, y); }
  try { history.replaceState(null, '', '#' + id); } catch (e) {}
}

// ---------- the closer look ----------
const look = $('#look'), lkTrack = $('#lk-track'), lkLabel = $('#lk-label'), lkCount = $('#lk-count'), lkPrev = $('#lk-prev'), lkNext = $('#lk-next');
let lastFocus = null, lkN = 0;
function rich(para) { return h('p', null, para.map(s => s.br ? h('br') : s.a ? h('a', { href: s.a, target: '_blank', rel: 'noopener' }, s.t) : s.t)); }
function lkIndex() { return Math.round(lkTrack.scrollLeft / Math.max(1, lkTrack.clientWidth)); }
function lkSync() { const i = lkIndex(); lkCount.textContent = lkN > 1 ? (i + 1) + ' / ' + lkN : ''; lkCount.hidden = lkN < 2; lkPrev.hidden = lkNext.hidden = lkN < 2; lkPrev.disabled = i <= 0; lkNext.disabled = i >= lkN - 1; }
function lkGo(d) { const i = clamp(lkIndex() + d, 0, lkN - 1); try { lkTrack.scrollTo({ left: i * lkTrack.clientWidth, behavior: flat ? 'auto' : 'smooth' }); } catch (e) { lkTrack.scrollLeft = i * lkTrack.clientWidth; } }
// A video work shows its still with a play button. The player (YouTube's privacy-friendly embed) is only created by
// that press, so nothing is loaded from YouTube before it, and it is taken away again when the closer look closes.
function playable(w, pic, a) {
  const play = h('button', { type: 'button', class: 'lk-play', 'aria-label': 'Play the video: ' + w.title }, h('i', { 'aria-hidden': 'true' }));
  const still = h('div', { class: 'lk-still', style: '--a:' + a.toFixed(4) }, pic, play);
  play.addEventListener('click', () => {
    const f = h('iframe', { src: 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(w.yt) + '?autoplay=1&rel=0&playsinline=1', title: w.title + ', video player', loading: 'lazy',
      allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin' });
    still.replaceWith(h('div', { class: 'lk-player' }, f)); try { f.focus(); } catch (e) {}
  });
  return still;
}
function openLook(id, i, from) {
  const w = allWorks.find(q => q.id === id); if (!w) return;
  lastFocus = from || document.activeElement; lkN = w.shots.length;
  $('#lk-cat').textContent = w.cat + ' · ' + w.room.name;
  lkTrack.textContent = '';
  w.shots.forEach((p, k) => {
    const pic = shot(w, k, w.title + (lkN > 1 ? ', photograph ' + (k + 1) + ' of ' + lkN : ''), true), vid = w.watch && k === 0;
    // the way to the video that always works stays right under the picture or the player
    lkTrack.append(h('figure', { class: vid ? 'vid' : null }, w.yt && k === 0 ? playable(w, pic, asp(p)) : pic,
      vid ? h('a', { class: 'watch', href: w.watch, target: '_blank', rel: 'noopener' }, h('span', null, w.yt ? 'Watch on YouTube' : 'Watch the video'), w.duration ? h('b', null, w.duration) : null, h('i', { 'aria-hidden': 'true', style: 'font-style:normal' }, '↗')) : null));
  });
  lkTrack.querySelectorAll('img').forEach(e => e.removeAttribute('loading'));
  const rows = [['Medium', w.medium], ['Size', w.dimensions], ['Length', w.duration], ['Kind', w.category], ['Event', w.event], ['Tags', (w.tags || []).join(', ')]].filter(q => q[1]);
  const t = title(w, 'h2'); t.id = 'lk-title';
  lkLabel.textContent = '';
  lkLabel.append(h('div', { class: 'in' }, t, rows.length ? h('dl', null, rows.map(q => [h('dt', null, q[0]), h('dd', null, q[1])])) : null, w.descr.map(rich)));
  look.hidden = false; lookOpen = true; document.documentElement.style.overflow = 'hidden'; lkLabel.scrollTop = 0;
  lkTrack.scrollLeft = (i || 0) * lkTrack.clientWidth; lkSync(); $('#lk-x').focus(); kick();
}
function closeLook() { if (look.hidden) return; look.hidden = true; lookOpen = false; lkTrack.textContent = ''; document.documentElement.style.overflow = ''; if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true }); kick(); }
lkTrack.addEventListener('scroll', lkSync, { passive: true });
lkPrev.addEventListener('click', () => lkGo(-1)); lkNext.addEventListener('click', () => lkGo(1));
$('#lk-x').addEventListener('click', closeLook);
look.addEventListener('click', e => { if (e.target === look) closeLook(); });

// ---------- wiring ----------
document.addEventListener('click', e => {
  const o = e.target.closest('[data-open]'); if (o) { e.preventDefault(); openLook(o.getAttribute('data-open'), +o.getAttribute('data-i') || 0, o); return; }
  const j = e.target.closest('[data-jump]'); if (j && !flat) { e.preventDefault(); jump(j.getAttribute('data-jump'), true); }
});
addEventListener('keydown', e => {
  if (!look.hidden) { if (e.key === 'Escape') closeLook(); else if (e.key === 'ArrowLeft') { e.preventDefault(); lkGo(-1); } else if (e.key === 'ArrowRight') { e.preventDefault(); lkGo(1); } }
});
// a focused work that is off to the side is walked into view (the stage itself never scrolls)
track.addEventListener('focusin', e => {
  if (flat) return; stage.scrollLeft = 0;
  const b = bays.find(q => q.el.contains(e.target)); if (!b) return;
  const x = clamp(scrollY - top0, 0, range);
  if (b.l < x + 8 || b.r > x + vw - 8) scrollTo(0, top0 + clamp(b.l - Math.max(0, (vw - (b.r - b.l)) / 2), 0, range));
});
stage.addEventListener('scroll', () => { stage.scrollLeft = 0; });
addEventListener('scroll', kick, { passive: true });
addEventListener('pointermove', e => { gPtr = e.clientX / Math.max(1, vw); kick(); }, { passive: true });
// A phone's toolbar sliding away changes the height and fires resize in the middle of a scroll: nothing here depends on
// that height, so on touch screens only a change of width (which a turn of the phone also is) re-measures.
let rz = 0, lastW = innerWidth, lastH = innerHeight;
function resized() {
  const w = innerWidth, hh = innerHeight; if (w === lastW && (coarse || hh === lastH)) return;
  lastW = w; lastH = hh; clearTimeout(rz); rz = setTimeout(() => { measure(); kick(); }, 120);
}
addEventListener('resize', resized); addEventListener('orientationchange', () => setTimeout(resized, 250));
document.addEventListener('visibilitychange', kick);
$('#rehang').addEventListener('click', () => {
  seed = (Math.random() * 1e9) | 0;
  if (flat) { build(); measure(); return; }
  stage.classList.add('dim');
  setTimeout(() => { build(); measure(); kick(); stage.classList.remove('dim'); }, 280);
});

build(); measure();
if (flat) {
  plan.classList.remove('away');
  // without the walk, the tapes still follow the wall behind them
  let q = 0; const look2 = () => { q = 0; let dk = false; for (const m of roomEls) { const t = m.el.getBoundingClientRect(); if (t.top <= 40 && t.bottom > 40) dk = m.dark; } const ex = $('#exit').getBoundingClientRect(); if (ex.top <= 40) dk = true;
    topBar.classList.toggle('dark-l', dk); topBar.classList.toggle('dark-r', dk); menuEl.classList.toggle('dark-r', dk); };
  addEventListener('scroll', () => { if (!q) q = requestAnimationFrame(look2); }, { passive: true }); look2();
}
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measure(); kick(); });
addEventListener('load', () => { measure(); const id = location.hash.slice(1); if (id && roomEls.some(q => q.id === id)) jump(id, false); kick(); });
kick();
})();
