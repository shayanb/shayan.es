// Switchboard: the Connect page for shayan.es.
// Words and links come from build-data.js (it reads the owner block of _config.yml and this page's front matter).
// The board is a grid of real buttons; the patch cords are ropes of verlet points drawn on one canvas.
(() => {
'use strict';
const D = window.CONNECT;
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.documentElement;

/* ------------------------------------------------------------------ words and plain links
   Built first and on their own, so every link exists even if the board below fails. */
// A field the build could not find keeps the words that are already in the HTML, or hides its line.
if (D.title) $('#h-title').textContent = D.title;
if (D.subtitle) $('#h-sub').textContent = D.subtitle;
$('#h-intro').textContent = D.intro || ''; if (!D.intro) $('#h-intro').hidden = true;
$('#k-lines').textContent = D.channels.length + (D.channels.length === 1 ? ' line' : ' lines');
$('#note').textContent = D.note || '';
if (!D.note) $('#note').hidden = true;
const EMAIL = D.email || $('#a-big').textContent;   // the address in the HTML stands in if the config has none
document.querySelectorAll('#a-big, .foot .mail a').forEach(a => { a.textContent = EMAIL; });

let subject = '';
const mailHref = () => 'mailto:' + EMAIL + (subject ? '?subject=' + encodeURIComponent(subject) : '');
const hrefOf = ch => ch.id === 'email' ? mailHref() : ch.url;
function link(a, ch) {           // a real link: new tab for the web, plain for mail
  a.href = hrefOf(ch);
  if (ch.id === 'email') a.dataset.mail = '1'; else { a.target = '_blank'; a.rel = 'noopener'; }
  return a;
}
const dir = $('#dir');
D.channels.forEach(ch => {
  const li = el('li'), a = link(el('a'), ch);
  a.append(el('b', '', ch.label), el('i'), el('span', '', ch.handle));
  li.append(a); dir.append(li);
});

// "What is the call about?": the subject line keys
const keys = $('#keys'), subjLine = $('#a-subject');
const IDLE_SUBJECT = 'Press a key to set the subject line.';
function setSubject(label) {
  subject = label;
  [...keys.children].forEach(k => { const on = k.dataset.label === label; k.setAttribute('aria-pressed', on); k.firstChild.classList.toggle('on', on); });
  subjLine.textContent = label ? 'Subject: ' + label : IDLE_SUBJECT;
  document.querySelectorAll('a[data-mail], #a-big, #a-write, .foot .mail a').forEach(a => { a.href = mailHref(); });
}
(D.topics || []).forEach((t, i) => {
  const k = el('button', 'key'); k.type = 'button'; k.dataset.label = t.label; k.setAttribute('aria-pressed', 'false');
  const lamp = el('span', 'lamp'); lamp.style.setProperty('--lens', '#ffb21e'); lamp.style.setProperty('--glow', 'rgba(255,178,30,.5)');
  k.append(lamp, document.createTextNode(t.label));
  k.addEventListener('click', () => setSubject(subject === t.label ? '' : t.label));
  keys.append(k);
});
setSubject('');

// copy the address; the sandbox may refuse, so there is a visible way out
const said = $('#a-said'), big = $('#a-big');
if (!(D.topics || []).length) { $('#a-title').textContent = 'Write to me'; subjLine.hidden = true; }
async function copyAddress(btn) {
  const old = btn.dataset.label || (btn.dataset.label = btn.textContent);
  try {
    await navigator.clipboard.writeText(EMAIL);
    btn.textContent = 'Copied'; said.textContent = EMAIL + ' is on your clipboard.';
  } catch (e) {
    btn.textContent = 'Not allowed here';
    said.textContent = 'Copying is blocked in this window. The address on the brass plate is selected: copy it by hand.';
    try { const r = document.createRange(); r.selectNodeContents(big); const s = getSelection(); s.removeAllRanges(); s.addRange(r); } catch (e2) { /* nothing more to try */ }
  }
  clearTimeout(btn._t); btn._t = setTimeout(() => { btn.textContent = old; }, 2200);
}
$('#a-copy').addEventListener('click', e => copyAddress(e.currentTarget));

/* ------------------------------------------------------------------ the shift: what changes per visit */
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
let seed = 1000 + Math.floor(Math.random() * 9000), R = mulberry(seed);
const pick = a => a[Math.floor(R() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const grain = kind => `url(${window.PAGE.assets}img/grain-${kind}.png)`;   // set on <html> as a variable, so the path must be whole
const PALETTES = [
  { name: 'Night desk', bg: '#e4dac3', ink: '#1c1711', dim: '#5d5343', panel: '#1b1713', panel2: '#0f0c0a', panelInk: '#e9dfc6', frame: '#3a2617',
    plate: '#ece2c8', plateInk: '#1d1810', engrave: '0 1px 0 rgba(255,255,255,.55)', shelf1: '#2a221b', shelf2: '#15110d', grain: grain('light'),
    tape: '#101010', tapeInk: '#f4f1ea', tapeSh: '0 1.5px 0 rgba(0,0,0,.55)', hot: '#c8401c' },
  { name: 'Day desk', bg: '#1e1b17', ink: '#efe6d0', dim: '#a99e86', panel: '#e5dbc1', panel2: '#8f8367', panelInk: '#2a231a', frame: '#4a321f',
    plate: '#1c1915', plateInk: '#efe5cb', engrave: '0 -1px 0 rgba(0,0,0,.75)', shelf1: '#d6caab', shelf2: '#b3a583', grain: grain('dark'),
    tape: '#efe9da', tapeInk: '#16130f', tapeSh: '0 1px 0 rgba(255,255,255,.5)', hot: '#f2693e' },
  { name: 'Trunk room', bg: '#e9e2cf', ink: '#17201c', dim: '#55625a', panel: '#20413a', panel2: '#10241f', panelInk: '#e6e0cb', frame: '#33231a',
    plate: '#efe7d0', plateInk: '#16211d', engrave: '0 1px 0 rgba(255,255,255,.55)', shelf1: '#2a4c44', shelf2: '#16302a', grain: grain('light'),
    tape: '#101010', tapeInk: '#f4f1ea', tapeSh: '0 1.5px 0 rgba(0,0,0,.55)', hot: '#c8401c' },
  { name: 'Late desk', bg: '#ead9c4', ink: '#22110f', dim: '#70534a', panel: '#4d1d1a', panel2: '#2a0f0d', panelInk: '#f0e2cb', frame: '#2b1a12',
    plate: '#f0e4cb', plateInk: '#27120f', engrave: '0 1px 0 rgba(255,255,255,.55)', shelf1: '#5a2622', shelf2: '#341412', grain: grain('light'),
    tape: '#101010', tapeInk: '#f4f1ea', tapeSh: '0 1.5px 0 rgba(0,0,0,.55)', hot: '#b8371a' },
];
const CORD_COLOURS = ['#8e2a23', '#c8962b', '#2c6e6a', '#d5cab0', '#2a3b74', '#4d7a3f', '#b4532a'];
const LENSES = [
  { on: '#ffb21e', glow: 'rgba(255,178,30,.42)', off: '#4a3410' },
  { on: '#ff5a36', glow: 'rgba(255,90,54,.4)', off: '#4a1a10' },
  { on: '#7be36b', glow: 'rgba(123,227,107,.34)', off: '#1c3a17' },
  { on: '#fff1cf', glow: 'rgba(255,241,207,.4)', off: '#4a4334' },
];
let pal = PALETTES[0];
function paint() {
  pal = pick(PALETTES);
  const s = root.style, set = (k, v) => s.setProperty(k, v);
  set('--bg', pal.bg); set('--ink', pal.ink); set('--dim', pal.dim); set('--panel', pal.panel); set('--panel2', pal.panel2); set('--panel-ink', pal.panelInk);
  set('--frame', pal.frame); set('--plate', pal.plate); set('--plate-ink', pal.plateInk); set('--engrave', pal.engrave); set('--shelf1', pal.shelf1); set('--shelf2', pal.shelf2);
  set('--grain', pal.grain); set('--tape', pal.tape); set('--tape-ink', pal.tapeInk); set('--tape-sh', pal.tapeSh); set('--hot', pal.hot); set('--tape-hot', pal.hot);
  $('#b-shift').textContent = pal.name; $('#b-no').textContent = 'No. ' + seed;
}

/* ------------------------------------------------------------------ the board */
const board = $('#board'), stage = board.parentNode, jackList = $('#jacks'), shelf = $('#shelf'), well = $('#well'), out = $('#out'), canvas = $('#cords'), fctx = canvas.getContext('2d'), slackCv = $('#slack'), sctx = slackCv.getContext('2d');
let ctx = fctx;                 // the context being drawn on: the whole field, or the small strip over the shelf and the well
const jacks = D.channels.map(ch => {
  const li = el('li', 'jack'), btn = el('button'), lamp = el('span', 'lamp'), socket = el('span', 'socket'), plate = el('span', 'plate');
  btn.type = 'button'; btn.setAttribute('aria-pressed', 'false');
  socket.append(el('i'));
  plate.append(el('b', '', ch.label), el('small', ch.handle.length > 14 ? 'long' : '', ch.handle), el('i', 'scr a'), el('i', 'scr b'));
  if (ch.label.length > 16) plate.classList.add('long', 'xlong'); else if (ch.label.length > 11) plate.classList.add('long');
  btn.append(lamp, el('span', 'flag', 'Incoming'), plate, socket); li.append(btn); jackList.append(li);
  return { ch, li, btn, lamp, socket, plate, x: 0, y: 0, cord: null };
});
// blanking plates, so the field stays a full grid on every screen
for (let i = D.channels.length; i % 4; i++) {
  const li = el('li', 'jack spare'), cell = el('span', 'cell'), socket = el('span', 'socket'), plate = el('span', 'plate');
  li.setAttribute('aria-hidden', 'true'); socket.append(el('i')); plate.append(el('b', '', 'Spare'), el('small', '', 'not in use'), el('i', 'scr a'), el('i', 'scr b'));
  cell.append(el('span', 'lamp'), plate, socket); li.append(cell); jackList.append(li);
}
function wear() {               // tiny differences between plates, lamps and screws
  document.querySelectorAll('.jack').forEach(li => {
    const p = $('.plate', li), l = $('.lamp', li), lens = pick(LENSES);
    p.style.setProperty('--r', (R() * 1.6 - .8).toFixed(2) + 'deg'); p.style.setProperty('--wear', (.72 + R() * .28).toFixed(2));
    p.querySelectorAll('.scr').forEach(s => s.style.setProperty('--sa', Math.floor(R() * 180) + 'deg'));
    l.style.setProperty('--lens', lens.on); l.style.setProperty('--glow', lens.glow); l.style.setProperty('--off', lens.off);
  });
}

/* ---- cords ---- */
const NP = 15, NL = 9, G = .55, HANDLE = 27;
let cords = [], W = 0, H = 0, dpr = 1, wellTop = 0, wellH = 0, SL = 200, stripTop = 0, stripH = 0;
const mkPts = (n, x, y) => Array.from({ length: n }, () => ({ x, y, px: x, py: y }));
function buildCords() {
  const n = 3;                    // three cords, rising from the gaps between the columns so they cross as few labels as they can
  shelf.textContent = ''; board.querySelectorAll('.grip').forEach(g => g.remove());
  const colours = shuffle(CORD_COLOURS).slice(0, n);
  cords = colours.map((color, i) => {
    const hole = el('i', 'hole'); shelf.append(hole);
    const grip = el('div', 'grip'); grip.setAttribute('aria-hidden', 'true'); board.append(grip);
    const c = { i, color, hole, grip, state: 'rest', jack: null, pts: [], loop: [], L: 0, Lt: 0, slack: 0, slackT: 0, P: { x: 0, y: 0 }, ang: Math.PI / 2, fs: 0, lift: 0, hx: 0, hy: 0, since: 0, side: i % 2 ? 1 : -1 };
    grip.addEventListener('pointerdown', e => grab(e, c));
    return c;
  });
}
function recolour() { const colours = shuffle(CORD_COLOURS); cords.forEach((c, i) => { c.color = colours[i]; }); }
const offs = (e, k) => { let v = 0; while (e && e !== board) { v += e[k]; e = e.offsetParent; } return v; };
const restY = c => c.hy - 23;
function loopX(c) { return Math.max(40, Math.min(W - 40, c.hx)); }   // slack loops stay inside the well on narrow boards
// The shared scroll cue lies bottom centre, which on this page is over the top of the board. With the page at its top,
// it is nudged up to the first place where its label and its rail cover no words, no lamp, no socket and no button
// (the rail may run down the gutter between two name plates). Where no such place exists, on short screens, it drops
// its rail and keeps the label. Measured once per layout, never in the frame loop.
function placeCue() {
  if (!cue) return;
  cue.classList.remove('cue-short');
  const tape = cue.firstElementChild, ch = cue.offsetHeight, th = tape.offsetHeight, tw = tape.offsetWidth, cx = VW / 2;
  if (ch <= th + 20) { cue.style.removeProperty('--cue-bottom'); return; }        // the kit already shows the label alone here
  // the board is still swinging into place at the top of the page: its parts are drawn a little lower than they are laid out
  const pt = clamp((VH - stageTop) / (VH * .62), 0, 1), sink = reduce ? 0 : (1 - pt * pt * (3 - 2 * pt)) * 26;
  const hard = [];
  const add = (e, inX, onBoard) => {
    if (!e) return; let x = 0, y = 0, n = e; while (n) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
    hard.push([x + inX, y + (onBoard ? sink : 0), x + e.offsetWidth - inX, y + e.offsetHeight + (onBoard ? sink : 0)]);
  };
  add($('.hero .sub'), 0); add($('#h-intro'), 0); add($('.hint'), 0);
  add($('#new-shift'), 0, true); add($('#b-shift'), 0, true);
  board.querySelectorAll('.plate').forEach(e => add(e, 26, true));              // the words on a plate; its two ends hold only screws
  board.querySelectorAll('.lamp, .socket').forEach(e => add(e, 0, true));
  const edge = boardTop + sink - 10;                                           // the top of the board's frame, as drawn
  const hits = (x0, y0, x1, y1) => hard.some(r => r[0] < x1 && r[2] > x0 && r[1] < y1 && r[3] > y0);
  const fits = (bottom, h, rail) => {
    const top = VH - bottom - h, t0 = top + 8, t1 = t0 + th + 5;                 // the label bobs 5px
    if (top < 70) return false;
    if (hits(cx - tw / 2 - 4, t0 - 3, cx + tw / 2 + 4, t1 + 3)) return false;
    if (!rail) return true;
    if (t1 < edge && top + h - 8 > edge) return false;                           // the rail takes the panel's ink: it must not start out on the page behind
    return !hits(cx - 10, t1, cx + 10, top + h - 8);
  };
  let best = -1, short = false;
  for (let b = 18; b < VH * .42 && best < 0; b += 2) if (fits(b, ch, true)) best = b;
  if (best < 0) for (let b = 18; b < VH * .42 && best < 0; b += 2) if (fits(b, th + 16, false)) { best = b; short = true; }
  cue.classList.toggle('cue-short', short);
  if (best > 18) cue.style.setProperty('--cue-bottom', `calc(${best}px + env(safe-area-inset-bottom,0px))`); else cue.style.removeProperty('--cue-bottom');
}
const docTop = e => { let v = 0; while (e) { v += e.offsetTop; e = e.offsetParent; } return v; };
const docLeft = e => { let v = 0; while (e) { v += e.offsetLeft; e = e.offsetParent; } return v; };
// Everything the frame loop needs to know about the page is measured here, once, and kept: the loop itself never asks for layout.
let stageTop = 0, stageH = 1, boardTop = 0, boardLeft = 0, addrTop = 0, addrH = 1, addrW = 1, stripKey = '';
function measure() {
  if (innerWidth !== VW) { VW = innerWidth; VH = innerHeight; }      // the viewport is read again only when its width changed
  const w = board.clientWidth, h = board.clientHeight, d = Math.min(2, devicePixelRatio || 1);
  if (w !== W || h !== H || d !== dpr) {          // a canvas is resized only when the board itself changed size
    W = w; H = h; dpr = d;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); fieldUsed = true;
  }
  stageTop = docTop(stage); stageH = stage.offsetHeight || 1; boardTop = docTop(board); boardLeft = docLeft(board);
  addrTop = docTop(addr); addrH = addr.offsetHeight || 1; addrW = addr.offsetWidth || 1;
  if (sheenBand) sheenBand.parentNode.style.setProperty('--g', (addrW + .2495 * addrH).toFixed(1) + 'px');
  placeCue();
  jacks.forEach(j => { j.x = offs(j.socket, 'offsetLeft') + j.socket.offsetWidth / 2; j.y = offs(j.socket, 'offsetTop') + j.socket.offsetHeight / 2; });
  const xs = W < 560 ? [6.5, 50, 93.5] : [25, 50, 75]; cords.forEach((c, i) => c.hole.style.setProperty('--x', xs[i] + '%'));
  wellTop = well.offsetTop; wellH = well.offsetHeight; SL = (wellH - 36) * 2 + 14;
  stripTop = shelf.offsetTop - 30; stripH = wellTop + wellH - stripTop;
  const sk = W + 'x' + stripH + '@' + dpr + '+' + stripTop;
  if (sk !== stripKey) { stripKey = sk; slackCv.style.top = stripTop + 'px'; slackCv.style.height = stripH + 'px'; slackCv.width = Math.round(W * dpr); slackCv.height = Math.round(stripH * dpr); }
  cords.forEach(c => {
    c.hx = offs(c.hole, 'offsetLeft') + c.hole.offsetWidth / 2; c.hy = offs(c.hole, 'offsetTop') + c.hole.offsetHeight / 2;
    if (!c.loop.length) { c.loop = mkPts(NL, c.hx, wellTop); c.loop.forEach((p, k) => { const t = k / (NL - 1); p.x = p.px = loopX(c) - 11 + 22 * t; p.y = p.py = wellTop + Math.sin(Math.PI * t) * (SL / 2 - 10); }); c.slack = c.slackT = SL; }
    if (c.state === 'rest') { c.P.x = c.hx; c.P.y = restY(c); c.slackT = SL; }
    else if (c.state === 'fly' && c.jack) c.to = { x: c.jack.x, y: c.jack.y };
    else if (c.state === 'back') c.to = { x: c.hx, y: restY(c) };
    else if (c.state === 'drag') { /* in the hand: leave it */ }
    else if (c.jack) { c.P.x = c.jack.x; c.P.y = c.jack.y; c.state = 'plug'; c.fs = 1; c.lift = 0; lay(c); taut(c); }
    else { c.state = 'rest'; c.pts = []; c.P.x = c.hx; c.P.y = restY(c); c.fs = 0; c.ang = Math.PI / 2; }
  });
}
function lay(c) {               // lay the upper rope in a straight line from its hole to its plug
  if (c.pts.length !== NP) c.pts = mkPts(NP, c.hx, c.hy);
  c.pts.forEach((p, k) => { const t = k / (NP - 1); p.x = p.px = c.hx + (c.P.x - c.hx) * t; p.y = p.py = c.hy + (c.P.y - c.hy) * t; });
}
function taut(c) { const d = Math.hypot(c.P.x - c.hx, c.P.y - c.hy); const dx = Math.abs(c.P.x - c.hx), dy = Math.abs(c.P.y - c.hy); c.tk = clamp((dy - dx) / (dx * 2 + 1), 0, 1);   // short sideways hops are left alone
  c.Lt = d * 1.05 + dx * .42 * c.tk + 10; c.tidy = 0; c.slackT = Math.max(70, SL - Math.min(SL - 70, d * .22)); if (c.L < d) c.L = d * 1.02; }

function solve(a, seg) {        // rope: it resists stretching, hardly resists bunching
  const n = a.length, lo = seg * .45;
  for (let k = 0; k < 8; k++) for (let i = 0; i < n - 1; i++) {
    const p = a[i], q = a[i + 1], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1e-4;
    let f; if (d > seg) f = (d - seg) / d; else if (d < lo) f = (d - lo) / d; else continue;
    const pf = i === 0, qf = i + 1 === n - 1;
    if (pf) { q.x -= dx * f; q.y -= dy * f; } else if (qf) { p.x += dx * f; p.y += dy * f; }
    else { p.x += dx * f * .5; p.y += dy * f * .5; q.x -= dx * f * .5; q.y -= dy * f * .5; }
  }
}
function step(c, ix, iy) {      // one sixtieth of a second for one cord; returns how much it moved
  let e = 0;
  const lp = c.loop; c.slack += (c.slackT - c.slack) * .1;
  for (let i = 1; i < NL - 1; i++) {
    const p = lp[i], vx = (p.x - p.px) * .986, vy = (p.y - p.py) * .986, depth = Math.sin(Math.PI * i / (NL - 1));
    p.px = p.x; p.py = p.y; p.x += vx + ix * depth * c.side; p.y += vy + G + iy * depth; e += vx * vx + vy * vy;
  }
  lp[0].x = loopX(c) - 11; lp[0].y = wellTop - 2; lp[NL - 1].x = loopX(c) + 11; lp[NL - 1].y = wellTop - 2;
  solve(lp, c.slack / (NL - 1));
  const floor = wellTop + wellH - 9;
  for (let i = 1; i < NL - 1; i++) { if (lp[i].y > floor) lp[i].y = floor; if (lp[i].y < wellTop) lp[i].y = wellTop; }
  e += Math.abs(c.slackT - c.slack) * .02;
  if (c.state === 'rest') return e;
  const pts = c.pts; c.L += (c.Lt - c.L) * (c.state === 'plug' ? .05 : .3);
  // once a plug is home the cord tidies itself toward the gap it rose from, so it lies between the labels, not across them
  const tidy = c.state === 'plug' ? (c.tidy = Math.min(1, (c.tidy || 0) + .025)) : 0;
  for (let i = 1; i < NP - 1; i++) {
    const p = pts[i], vx = (p.x - p.px) * .982, vy = (p.y - p.py) * .982, u = i / (NP - 1);
    p.px = p.x; p.py = p.y; p.x += vx + ix * .5 * c.side + (c.hx - p.x) * .03 * tidy * (c.tk || 0) * (1 - u * u); p.y += vy + G * .9 + iy * .6; e += vx * vx + vy * vy;
  }
  pts[0].x = c.hx; pts[0].y = c.hy; pts[NP - 1].x = c.P.x; pts[NP - 1].y = c.P.y;
  solve(pts, c.L / (NP - 1));
  e += Math.abs(c.Lt - c.L) * .02;
  return e;
}

/* ---- plugging and unplugging ---- */
const now = () => performance.now();
function release(c) { const j = c.jack; if (!j) return; j.cord = null; c.jack = null; j.lamp.classList.remove('on'); j.btn.setAttribute('aria-pressed', 'false'); }
function fly(c, to, dur, kind) {
  if (c.state === 'rest' || c.pts.length !== NP) { lay(c); c.L = Math.hypot(c.P.x - c.hx, c.P.y - c.hy) + 4; }
  c.from = { x: c.P.x, y: c.P.y, fs: c.fs }; c.to = to; c.t0 = now(); c.dur = dur; c.state = kind;
  if (reduce) { c.t0 -= dur; flights(now()); settle(); } else wake();
}
function plugInto(j, c, dur) {
  if (j.cord && j.cord !== c) back(j.cord);
  release(c); j.cord = c; c.jack = j; j.btn.setAttribute('aria-pressed', 'true');
  const d = Math.hypot(j.x - c.P.x, j.y - c.P.y);
  fly(c, { x: j.x, y: j.y }, dur || clamp(340 + d * .55, 380, 820), 'fly');
}
function back(c) {
  release(c); if (c.state === 'rest') return;
  const d = Math.hypot(c.hx - c.P.x, restY(c) - c.P.y);
  fly(c, { x: c.hx, y: restY(c) }, clamp(300 + d * .5, 320, 760), 'back');
}
let focusPlate = false, used = false;
function arrive(c) {
  if (c.state === 'fly') {
    const j = c.jack; c.state = 'plug'; c.P.x = j.x; c.P.y = j.y; c.fs = 1; c.lift = 0; c.since = now(); taut(c);
    j.lamp.classList.add('on'); j.li.classList.remove('thunk'); void j.li.offsetWidth; j.li.classList.add('thunk');
    if (!reduce) for (let i = 2; i < NP - 2; i++) { c.pts[i].px -= (R() - .5) * 5; c.pts[i].py += 1.5; }   // the knock that makes it wobble
  } else { c.state = 'rest'; c.pts = []; c.P.x = c.hx; c.P.y = restY(c); c.fs = 0; c.lift = 0; c.ang = Math.PI / 2; c.slackT = SL; c.L = 0; }
  showLine();
}
function flights(t) {            // move every plug that is in the air; true while any still is
  let any = false;
  cords.forEach(c => {
    if (c.state !== 'fly' && c.state !== 'back') return;
    const u = clamp((t - c.t0) / c.dur, 0, 1), e = u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2, s = Math.sin(Math.PI * u);
    const dx = c.to.x - c.from.x, dy = c.to.y - c.from.y, d = Math.hypot(dx, dy) || 1;
    let nx = -dy / d, ny = dx / d; if (ny > 0) { nx = -nx; ny = -ny; }
    const b = Math.min(64, d * .17), ox = c.P.x, oy = c.P.y;
    c.P.x = c.from.x + dx * e + nx * b * s; c.P.y = c.from.y + dy * e + ny * b * s; c.lift = s;
    const reach = Math.hypot(c.P.x - c.hx, c.P.y - c.hy);
    if (c.state === 'fly') { c.Lt = reach * 1.14 + 26; c.fs = clamp((u - .7) / .3, 0, 1); }
    else { c.Lt = reach * 1.06 + 6; c.fs = Math.max(0, c.from.fs - u / .22); }
    if (c.L < reach) c.L = reach * 1.02;
    let a = Math.atan2(c.P.y - oy, c.P.x - ox); if (u === 0 || (c.P.x === ox && c.P.y === oy)) a = Math.atan2(dy, dx);
    if (c.state === 'back') { const k = clamp((u - .55) / .45, 0, 1); a = a + angDiff(Math.PI / 2, a) * k; }
    c.ang += angDiff(a, c.ang) * .35;
    if (u >= 1) arrive(c); else any = true;
  });
  return any;
}
const angDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

jacks.forEach(j => j.btn.addEventListener('click', e => {
  focusPlate = e.detail === 0;                       // activated from the keyboard: move focus to the link that appears
  if (!used) { used = true; jacks.forEach(k => k.li.classList.remove('ring')); }
  if (j.cord) { back(j.cord); showLine(); return; }
  let c = cords.filter(k => k.state === 'rest' || k.state === 'back').sort((a, b) => Math.abs(a.hx - j.x) - Math.abs(b.hx - j.x))[0];
  if (!c) c = cords.filter(k => k.state === 'plug').sort((a, b) => a.since - b.since)[0] || cords[0];
  plugInto(j, c);
}));

// the plate that names the line you just plugged in, with its real link
function showLine() {
  const c = cords.filter(k => k.state === 'plug').sort((a, b) => b.since - a.since)[0];
  const key = c ? c.jack.ch.id + c.i : '';
  if (out.dataset.key === key) return; out.dataset.key = key; out.textContent = '';
  out.classList.toggle('empty', !c);
  if (cue) cue.classList.toggle('cue-yield', !!c);   // the plate now holds a real link: the scroll cue must not sit on it
  plateShown(); wake();
  if (!c) { out.append(el('p', 'idle', 'No line plugged in. Tap a jack.')); return; }
  const ch = c.jack.ch, who = el('div', 'who'), line = el('span', 'line'), dot = el('i'), acts = el('div', 'acts');
  dot.style.setProperty('--c', c.color); line.append(dot, document.createTextNode('Line ' + (c.i + 1)));
  who.append(line, el('b', '', ch.label), el('small', '', ch.handle));
  const a = link(el('a', 'go'), ch); a.textContent = ch.id === 'email' ? 'Write to me' : 'Open ' + ch.label + ' ↗'; acts.append(a);
  if (ch.id === 'email') { const b = el('button', 'go quiet', 'Copy address'); b.type = 'button'; b.addEventListener('click', () => copyAddress(b)); acts.append(b); }
  out.append(who, acts);
  if (focusPlate) { focusPlate = false; a.focus({ preventScroll: false }); }
}

/* ---- dragging a plug (mouse and pen) ---- */
let drag = null;
const toBoard = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; };
function grab(e, c) {
  if (e.button || reduce) return;
  e.preventDefault(); c.grip.setPointerCapture(e.pointerId); c.grip.classList.add('live');
  drag = { c, moved: false, was: c.state, wasJack: c.jack, sx: e.clientX, sy: e.clientY, aim: null };
  const move = ev => {
    if (!drag.moved && Math.hypot(ev.clientX - drag.sx, ev.clientY - drag.sy) < 5) return;
    if (!drag.moved) { drag.moved = true; used = true; jacks.forEach(k => k.li.classList.remove('ring')); release(c); if (c.state === 'rest' || c.pts.length !== NP) lay(c); c.state = 'drag'; c.fs = 0; c.lift = .7; showLine(); }
    const p = toBoard(ev); c.P.x = clamp(p.x, 6, W - 6); c.P.y = clamp(p.y, 6, wellTop - 10);
    const reach = Math.hypot(c.P.x - c.hx, c.P.y - c.hy); c.Lt = reach * 1.2 + 30; if (c.L < reach) c.L = reach * 1.02;
    let best = null, bd = 46; jacks.forEach(j => { const d = Math.hypot(j.x - c.P.x, j.y - c.P.y); if (d < bd) { bd = d; best = j; } });
    if (best !== drag.aim) { if (drag.aim) drag.aim.li.classList.remove('aim'); if (best) best.li.classList.add('aim'); drag.aim = best; }
    wake();
  };
  const up = () => {
    c.grip.removeEventListener('pointermove', move); c.grip.removeEventListener('pointerup', up); c.grip.removeEventListener('pointercancel', up); c.grip.classList.remove('live');
    const d = drag; drag = null; if (d.aim) d.aim.li.classList.remove('aim');
    if (!d.moved) { if (d.wasJack) { back(c); showLine(); } return; }   // a plain click on a plugged cord pulls it out
    if (d.aim) plugInto(d.aim, c, 150); else { c.state = 'drag'; back(c); }
  };
  c.grip.addEventListener('pointermove', move); c.grip.addEventListener('pointerup', up); c.grip.addEventListener('pointercancel', up);
}

/* ---- drawing ---- */
function shade(hex, k) {         // k < 0 darker, k > 0 lighter
  const n = parseInt(hex.slice(1), 16), f = c => Math.round(k < 0 ? c * (1 + k) : c + (255 - c) * k);
  return `rgb(${f(n >> 16 & 255)},${f(n >> 8 & 255)},${f(n & 255)})`;
}
function trace(pts, ox, oy) {
  ctx.beginPath(); ctx.moveTo(pts[0].x + ox, pts[0].y + oy);
  for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(pts[i].x + ox, pts[i].y + oy, (pts[i].x + pts[i + 1].x) / 2 + ox, (pts[i].y + pts[i + 1].y) / 2 + oy);
  const l = pts[pts.length - 1]; ctx.lineTo(l.x + ox, l.y + oy);
}
function rope(pts, c, w) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  trace(pts, 0, 0); ctx.strokeStyle = shade(c.color, -.5); ctx.lineWidth = w + 2; ctx.stroke();
  ctx.strokeStyle = c.color; ctx.lineWidth = w; ctx.stroke();
  ctx.setLineDash([2.5, 3.5]); ctx.strokeStyle = shade(c.color, .3); ctx.globalAlpha = .5; ctx.lineWidth = w - .5; ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
  trace(pts, lightX * -1.3, lightY * -1.3); ctx.strokeStyle = 'rgba(255,255,255,.26)'; ctx.lineWidth = 1.3; ctx.stroke();
}
function plug(c) {
  const x = c.P.x, y = c.P.y, k = 1 + c.lift * .16, len = HANDLE * (1 - c.fs) * k;
  ctx.lineCap = 'round';
  if (len > 1.5) {
    const ax = Math.cos(c.ang), ay = Math.sin(c.ang), ex = x + ax * len, ey = y + ay * len;
    if (c.state !== 'rest') { ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + ax * 12 * (1 - c.fs), ey + ay * 12 * (1 - c.fs)); ctx.strokeStyle = '#d9b75c'; ctx.lineWidth = 5 * k; ctx.lineCap = 'butt'; ctx.stroke(); ctx.lineCap = 'round'; }
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex, ey); ctx.strokeStyle = shade(c.color, -.55); ctx.lineWidth = 16 * k; ctx.stroke();
    ctx.strokeStyle = c.color; ctx.lineWidth = 13 * k; ctx.stroke();
    const px = -ay, py = ax, s = (px * lightX + py * lightY) > 0 ? -1 : 1;
    ctx.beginPath(); ctx.moveTo(x + px * 3.4 * s, y + py * 3.4 * s); ctx.lineTo(ex + px * 3.4 * s, ey + py * 3.4 * s); ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ex - ax * 3, ey - ay * 3); ctx.lineTo(ex - ax * 2, ey - ay * 2); ctx.strokeStyle = '#d9b75c'; ctx.lineWidth = 13 * k; ctx.lineCap = 'butt'; ctx.stroke(); ctx.lineCap = 'round';
  }
  if (c.fs > 0) {                 // seen end-on, pushed home in a jack
    const r = 13.5 * k; ctx.globalAlpha = Math.min(1, c.fs * 1.6);
    const g = ctx.createRadialGradient(x - lightX * 5, y - lightY * 5, 1, x, y, r);
    g.addColorStop(0, shade(c.color, .45)); g.addColorStop(.5, c.color); g.addColorStop(1, shade(c.color, -.55));
    ctx.beginPath(); ctx.arc(x, y + 2.5, r + .5, 0, 7); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.stroke();
    ctx.globalAlpha = 1;
  }
}
let lightX = -.55, lightY = -.8;  // which way the light comes from, as a unit vector
let fieldUsed = true;
function draw() {
  // the strip over the shelf and the well: slack loops with their brass weights, and the plugs at rest
  ctx = sctx; ctx.setTransform(dpr, 0, 0, dpr, 0, -stripTop * dpr); ctx.clearRect(0, stripTop, W, stripH);
  ctx.save(); ctx.beginPath(); ctx.rect(0, wellTop, W, wellH); ctx.clip();
  cords.forEach(c => {
    trace(c.loop, 5, 7); ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 9; ctx.stroke();
    rope(c.loop, c, 5.5);
    let m = c.loop[0]; c.loop.forEach(p => { if (p.y > m.y) m = p; });
    const g = ctx.createLinearGradient(m.x - 8, 0, m.x + 8, 0); g.addColorStop(0, '#6b4d14'); g.addColorStop(.4, '#f0d68a'); g.addColorStop(1, '#7d5a18');
    ctx.fillStyle = g; ctx.beginPath(); ctx.roundRect(m.x - 7.5, m.y - 5, 15, 13, 3); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 1; ctx.stroke();
  });
  ctx.restore();
  cords.forEach(c => {
    if (c.state !== 'rest') return;
    ctx.beginPath(); ctx.ellipse(c.hx + 5, c.hy + 3, 12, 4.5, 0, 0, 7); ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fill(); plug(c);
  });
  // the field: only the cords that are out, so it is left alone while every plug is at rest
  const outCords = cords.filter(c => c.state !== 'rest').sort((a, b) => (a.state === 'plug' ? a.since : 1e15) - (b.state === 'plug' ? b.since : 1e15));
  if (outCords.length || fieldUsed) {
    ctx = fctx; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); fieldUsed = outCords.length > 0;
    // soft shadows first, so cords can cross each other
    outCords.forEach(c => {
      const o = 5 + c.lift * 9; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      trace(c.pts, o * .7, o * 1.3); ctx.strokeStyle = 'rgba(0,0,0,.13)'; ctx.lineWidth = 15; ctx.stroke(); ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.lineWidth = 8; ctx.stroke();
    });
    outCords.forEach(c => { plug(c); rope(c.pts, c, 6); ctx.beginPath(); ctx.arc(c.P.x, c.P.y, 4.6, 0, 7); ctx.fillStyle = shade(c.color, -.6); ctx.fill(); });
  }
  cords.forEach(c => { c.grip.style.transform = `translate(${c.P.x.toFixed(1)}px,${c.P.y.toFixed(1)}px)`; });
}
if (!fctx.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h) { this.rect(x, y, w, h); };

/* ---- the one loop: scroll, light, ropes ----
   Scroll maths uses this frame's raw scrollY and positions cached by measure(). On touch screens the panel and the
   last plate follow the finger exactly (no easing: iOS already scrolls with momentum); with a mouse wheel they ease,
   by time and not by frame. The viewport height is read once and kept: iOS changes innerHeight in the middle of a
   scroll when its toolbar folds away, and nothing here may move because of that. */
const coarse = matchMedia('(pointer: coarse)').matches;
let VW = innerWidth, VH = innerHeight;
let raf = 0, last = 0, acc = 0, lastScroll = Math.max(0, scrollY), pend = 0, p = reduce ? 1 : -1, q = reduce ? 1 : -1, calm = 0, tested = false, wasOn = false;
let lx = .5, ly = .1, tx = .5, ty = .1, pointerAt = 0, sheen = 42, sheenAt = -1, hxs = '', hys = '', lightAt = '', outO = -1;
const addr = $('#addr'), light = $('#light'), cue = $('.cue'), sheenBand = $('#sheen-band');
const screws = [...addr.querySelectorAll('.screw')], SCREW_A = [20, 75, 130, -10];
const sockets = [...jackList.querySelectorAll('.socket')];
const ease = (dt, tau) => 1 - Math.exp(-dt / tau);
function plateShown() {          // the empty plate waits until the scroll cue has had its say; a patched line always shows
  const y = Math.max(0, scrollY);
  const o = out.dataset.key ? 1 : Math.max(clamp((y - 24) / 120, 0, 1), clamp((y + VH - (boardTop + H)) / 60 + 1, 0, 1));
  if (o !== outO) { outO = o; out.style.opacity = o.toFixed(3); }
}
function wake() { if (!raf && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } }
function frame() {
  raf = 0; const t = performance.now(); const dt = last ? Math.min(50, t - last) : 16.7; last = t;
  const y = Math.max(0, scrollY), top = stageTop - y, dv = clamp(y - lastScroll, -60, 60); lastScroll = y;
  let busy = dv !== 0;
  plateShown();
  if (!reduce) {
    // the panel swings down into place as it comes up the screen
    const pt = clamp((VH - top) / (VH * .62), 0, 1), pe = pt * pt * (3 - 2 * pt);
    if (p < 0 || coarse) p = pe;
    else if (Math.abs(pe - p) > .0015) { p += (pe - p) * ease(dt, 75); busy = true; } else p = pe;
    if (p !== board._p) { board._p = p; board.style.transform = p >= 1 ? 'none' : `rotateX(${((1 - p) * 15).toFixed(2)}deg) translateY(${((1 - p) * 26).toFixed(1)}px)`; }
    if (!tested && pt > .72) { tested = true; lampTest(); }
    // the last plate is screwed down as you reach it, and its brass catches the light
    const at = addrTop - y;
    if (at < VH + 40 && at + addrH > -40) {
      const qt = clamp((VH - at) / Math.min(VH * .7, addrH + VH * .2), 0, 1);
      if (q < 0 || coarse) q = qt;
      else if (Math.abs(qt - q) > .0015) { q += (qt - q) * ease(dt, 96); busy = true; } else q = qt;
      if (q !== addr._q) {
        addr._q = q; addr.style.transform = `scale(${(1.035 - q * .035).toFixed(4)})`;
        for (let i = 0; i < screws.length; i++) screws[i].style.transform = `rotate(${(q * 540 + (SCREW_A[i] || 0)).toFixed(1)}deg)`;
      }
      // the sheen is one pre-drawn band that slides: a transform, never a repaint of the plate
      const sh = 42 + (tx - .5) * 46 + Math.sin(y / 180) * 8;
      if (Math.abs(sh - sheen) > .3) { sheen += (sh - sheen) * ease(dt, 103); busy = true; }
      if (sheenBand && Math.abs(sheen - sheenAt) > .05) { sheenAt = sheen; sheenBand.style.transform = `translate3d(${((sheen - 42) / 100 * (addrW + .249 * addrH)).toFixed(1)}px,0,0)`; }
    }
  }
  const onScreen = top < VH + 80 && top + stageH > -80;
  if (onScreen) {
    // the light: follows the pointer or the finger, otherwise drifts with the scroll
    if (t - pointerAt > 2600) { tx = .5 + Math.sin(y / 260) * .28; ty = clamp((VH * .35 - top) / stageH, .02, .9); }
    if (Math.abs(tx - lx) + Math.abs(ty - ly) > .002) { const k = ease(dt, 130); lx += (tx - lx) * k; ly += (ty - ly) * k; busy = true; }
    const ddx = lx - .5, ddy = ly - .5, dl = Math.hypot(ddx, ddy) || 1; lightX = ddx / dl * Math.min(1, dl * 3); lightY = ddy / dl * Math.min(1, dl * 3) - .25;
    const la = (lx * W).toFixed(1) + 'px,' + (ly * H).toFixed(1) + 'px';
    if (la !== lightAt) { lightAt = la; light.style.transform = `translate3d(${la},0)`; }
    const hx = (lightX * 17).toFixed(0) + '%', hy = (lightY * 17).toFixed(0) + '%';
    if (hx !== hxs || hy !== hys) { hxs = hx; hys = hy; for (let i = 0; i < sockets.length; i++) { sockets[i].style.setProperty('--hx', hx); sockets[i].style.setProperty('--hy', hy); } }
  }
  // ropes: left alone while the board is off the screen
  const flying = flights(t); let energy = 0, n = 0; pend += dv;
  if (onScreen) {
    if (!wasOn) calm = 0;
    acc += dt;
    const ix = reduce ? 0 : clamp(pend, -60, 60) * .05, iy = reduce ? 0 : clamp(pend, -60, 60) * .07;
    while (acc >= 16.6 && n < 3) { cords.forEach(c => { energy += step(c, n ? 0 : ix, n ? 0 : iy); }); acc -= 16.6; n++; }
    if (n) pend = 0;
    if (n === 3) acc = 0;
    if (energy > .04 || flying || drag) calm = 0; else if (n) calm++;
    if (calm < 26) draw();
  } else { acc = 0; pend = 0; }
  wasOn = onScreen;
  if ((onScreen && calm < 26) || busy || flying) raf = requestAnimationFrame(frame);
}
function settle() {              // reduced motion: let the ropes come to rest unseen, then draw once
  for (let k = 0; k < 320; k++) cords.forEach(c => step(c, 0, 0));
  draw();
}

/* ---- lamps ---- */
let timers = [];
const later = (f, ms) => timers.push(setTimeout(f, ms));
function lampTest() {
  timers.forEach(clearTimeout); timers = [];
  const order = shuffle(jacks), incoming = pick(jacks.filter(j => !j.cord));
  if (reduce) { if (!used && incoming) incoming.li.classList.add('ring'); return; }
  order.forEach((j, i) => { later(() => j.lamp.classList.add('on'), 120 + i * 70); later(() => { if (!j.cord || j.cord.state !== 'plug') j.lamp.classList.remove('on'); }, 330 + i * 70); });
  const end = 420 + order.length * 70;
  later(() => jacks.forEach(j => j.lamp.classList.add('on')), end); later(() => jacks.forEach(j => { if (!j.cord || j.cord.state !== 'plug') j.lamp.classList.remove('on'); }), end + 260);
  later(() => { if (!used && incoming && !incoming.cord) incoming.li.classList.add('ring'); }, end + 520);
}

/* ---- new shift ---- */
$('#new-shift').addEventListener('click', () => {
  seed = 1000 + Math.floor(Math.random() * 9000); R = mulberry(seed); used = false;
  jacks.forEach(j => j.li.classList.remove('ring')); cords.forEach(back); showLine();
  const go = () => { paint(); wear(); recolour(); board.classList.remove('dip'); lampTest(); if (reduce) settle(); else wake(); };
  if (reduce) go(); else { board.classList.add('dip'); setTimeout(go, 300); }
});

/* ---- start ---- */
paint(); wear(); buildCords(); measure(); showLine();
function relayout() {
  measure(); showLine(); if (reduce) settle(); else { draw(); wake(); }
}
if ('ResizeObserver' in window) { const ro = new ResizeObserver(relayout); ro.observe(board); ro.observe($('main')); }   // text that reflows (a late font) moves the board
addEventListener('load', relayout);
addEventListener('resize', () => {
  const w = innerWidth, h = innerHeight;
  if (w === VW && (coarse || h === VH)) return;      // the iOS toolbar folding away lands here: nothing to do
  VW = w; VH = h; relayout();
});
if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
addEventListener('scroll', wake, { passive: true });
const aimLight = e => { tx = clamp((e.clientX - boardLeft) / (W || 1), -.2, 1.2); ty = clamp((e.clientY + Math.max(0, scrollY) - boardTop) / (H || 1), -.2, 1.2); pointerAt = performance.now(); wake(); };
addEventListener('pointermove', aimLight, { passive: true });
addEventListener('pointerdown', aimLight, { passive: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
if (reduce) { lampTest(); settle(); } else wake();
})();
