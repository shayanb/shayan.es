// Lines: the Experience page of shayan.es as a transit network map.
// Three lines (work, academia, community) share one time axis. The page scrolls natively;
// one requestAnimationFrame loop reads the scroll position and moves the drawing head,
// the trains, the split-flap year and the station plates. Content comes from build-data.js,
// which reads the site's YAML handed over by the page file.
'use strict';
(() => {
const D = window.EXP;
const $ = (s, r = document) => r.querySelector(s);
const NS = 'http://www.w3.org/2000/svg';
const svgEl = (t, a = {}, cls) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (cls) e.setAttribute('class', cls); return e; };
const h = (t, cls, html) => { const e = document.createElement(t); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const DESK = matchMedia('(min-width: 900px)');
const NB = '\u00a0';
// The viewport is read once and kept: on iOS the toolbar collapses mid-scroll and fires `resize`, and nothing here
// may move when it does. VW/VH change only on a width or orientation change (or a desktop window resize).
const COARSE = matchMedia('(pointer: coarse)').matches;
let VW = innerWidth, VH = innerHeight;
if (COARSE) document.documentElement.classList.add('touch');
const ease = (dt, tau) => 1 - Math.exp(-dt / tau);          // frame-rate independent easing
const backOut = p => { const q = p - 1; return 1 + 2.2 * q * q * q + 1.2 * q * q; };   // a flap that lands with a small overshoot

// ---------------------------------------------------------------- the network, from the data
const LINES = [
  { id: 'work', L: 'A', name: 'Work' },
  { id: 'academia', L: 'B', name: 'Academia' },
  { id: 'community', L: 'C', name: 'Community' },
];
const LINE = Object.fromEntries(LINES.map(l => [l.id, l]));
const ST = D.stations;
const FIRST = Math.min(...ST.map(s => s.frm));
// the axis ends at the end of the current year, which the map calls "Now"
const NOW = Math.max(new Date().getFullYear(), ...ST.map(s => Math.max(s.frm, s.to || 0))) + 1;
for (const l of LINES) {
  // parallel roles on one line get parallel tracks: each role takes the first track that is free at its start
  const list = ST.filter(s => s.line === l.id).sort((a, b) => a.frm - b.frm);
  const free = [];
  for (const s of list) {
    s.end = s.to == null ? NOW : s.to;
    let t = free.findIndex(e => e <= s.frm); if (t < 0) t = free.length;
    free[t] = s.end; s.track = t;
    // a branch leaves the track of a role that is running when this one starts
    // (the nearest one, so the bend never has to cross a neighbour)
    s.root = t > 0 ? list.filter(o => o !== s && o.track < t && o.frm < s.frm && o.end > s.frm).sort((a, b) => b.track - a.track)[0] || null : null;
  }
  l.tracks = free.length; l.stations = list;
}
const ORDER = { work: 0, academia: 1, community: 2 };
// a very long name is shortened to the abbreviations it carries in brackets, e.g. "... (C4) - ... (CEP)" -> "C4 CEP"
const short = t => { const m = t.length > 34 && t.match(/\(([^)]+)\)/g); return m ? m.map(x => x.slice(1, -1)).join(' ') : t; };

// ---------------------------------------------------------------- editions (the randomness)
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const PALETTES = [
  { name: 'Harbour', paper: '#f3efe4', ink: '#16181d', enamel: '#14233f', lines: ['#e2231a', '#0b63c5', '#0a8f4f'] },
  { name: 'Ember',   paper: '#f5f0e6', ink: '#1a1714', enamel: '#1e1c1b', lines: ['#f26a1b', '#5a31a8', '#00959b'] },
  { name: 'Orchard', paper: '#efe9dc', ink: '#141a16', enamel: '#0f3a2e', lines: ['#d81e5b', '#1c6fb7', '#e39b00'] },
  { name: 'Signal',  paper: '#f2efe9', ink: '#15141a', enamel: '#5a1524', lines: ['#00a0b0', '#e8452c', '#7a5cc7'] },
  { name: 'Tramway', paper: '#f4f1e8', ink: '#17171a', enamel: '#16324f', lines: ['#f2b705', '#d7263d', '#1b998b'] },
];
const LIVERIES = ['plain', 'band', 'nose', 'split'];
const FLAPSETS = ['0123456789', 'ABCDEFGHJKLMNPRSTUVWXYZ', '#%&*+=/<>?!', '0123456789ABCDEF'];
const lum = hex => { const n = parseInt(hex.slice(1), 16); const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(n >> 16) + .7152 * f(n >> 8 & 255) + .0722 * f(n & 255); };
let ED;
function newEdition(seed) {
  const r = rng(seed), pick = a => a[Math.floor(r() * a.length)];
  const pal = pick(PALETTES), rot = Math.floor(r() * 3);
  ED = {
    seed, no: String(seed % 10000).padStart(4, '0'), pal,
    cols: LINES.map((_, i) => pal.lines[(i + rot) % 3]),
    bend: pick(['round', 'round', 'chamfer']), bendK: .85 + r() * .75,
    jit: ST.map(() => .85 + r() * .3),
    livery: LINES.map(() => pick(LIVERIES)),
    flap: pick(FLAPSETS),
  };
  const st = document.documentElement.style;
  st.setProperty('--paper', pal.paper); st.setProperty('--ink', pal.ink); st.setProperty('--enamel', pal.enamel);
  ['A', 'B', 'C'].forEach((k, i) => { st.setProperty('--' + k, ED.cols[i]); st.setProperty('--on' + k, lum(ED.cols[i]) > .36 ? pal.ink : '#fff'); });
  $('#edno').textContent = `Edition ${ED.no} · ${pal.name}`;
}

// ---------------------------------------------------------------- split-flap cells
function makeFlaps(el, n) {
  el.textContent = ''; el._cells = [];
  for (let i = 0; i < n; i++) {
    const c = h('span', 'fc', '<b class="u"><i></i></b><b class="l"><i></i></b><b class="f"><i></i></b>');
    c._c = NB; c._target = NB; c._q = []; c.children[0].firstChild.textContent = NB; c.children[1].firstChild.textContent = NB;
    el.appendChild(c); el._cells.push(c);
  }
}
function setFlaps(el, str, speed = 0, force = false) {
  const n = el._cells.length; str = String(str).padEnd(n).slice(0, n).replace(/ /g, NB);
  el._cells.forEach((c, i) => {
    const ch = str[i];
    if (!force && c._target === ch) return;
    c._target = ch;
    if (RM.matches || !c.animate) { c._q = []; c._c = ch; c.children[0].firstChild.textContent = ch; c.children[1].firstChild.textContent = ch; return; }
    // a few wrong cards rattle past before the right one; faster and fewer when the page moves fast
    const k = speed > .45 ? Math.floor(Math.random() * 2) : 1 + Math.floor(Math.random() * 3) + (i % 2);
    c._q = Array.from({ length: k }, () => ED.flap[Math.floor(Math.random() * ED.flap.length)]).concat(ch);
    c._dur = speed > .45 ? 58 : 96 + i * 8;
    if (!c._busy) stepFlap(c);
  });
}
function stepFlap(c) {
  const ch = c._q.shift();
  if (ch === undefined) { c._busy = false; return; }
  c._busy = true;
  const u = c.children[0].firstChild, l = c.children[1].firstChild, f = c.children[2], fi = f.firstChild;
  fi.textContent = c._c; f.className = 'f top'; u.textContent = ch;
  f.animate([{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(-90deg)' }], { duration: c._dur * .5, easing: 'ease-in' }).onfinish = () => {
    l.textContent = ch; fi.textContent = ch; f.className = 'f bot';
    f.animate([{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(0deg)' }], { duration: c._dur * .5, easing: 'ease-out' }).onfinish = () => { f.className = 'f'; c._c = ch; stepFlap(c); };
  };
}

// ---------------------------------------------------------------- static parts: legend, interchange, service board, station board
const yearsText = s => `${s.frm} \u2013 ${s.toLabel}`;
function buildStatic() {
  $('#legend').innerHTML = LINES.map(l => `<li class="ln-${l.id}"><span class="rd">${l.L}</span><b>${l.name}</b><span>${l.stations.length} stations</span></li>`).join('')
    + (ST.some(s => s.toLabel === 'paused') ? '<li class="dash"><i></i>A dashed track is a paused service.</li>' : '');
  $('#chglist').innerHTML = D.change.map(c => `<li><a href="${esc(c.href)}" target="_blank" rel="noopener"><span class="n">${c.count}</span><span class="t">${esc(c.label)}</span><svg class="ar" viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 17h23M19 8l9 9-9 9"/></svg></a></li>`).join('');
  const status = n => n >= 85 ? 'Good service' : n >= 60 ? 'Regular service' : n >= 20 ? 'Reduced service' : 'Almost no service';
  $('#svc').innerHTML = [...D.skills].sort((a, b) => b.score - a.score).map((k, i) =>
    `<div class="row ${'ln-' + LINES[i % 3].id}"><span class="nm">${esc(k.name)}</span><span class="bar" role="img" aria-label="${k.score} out of 100"><i style="width:${k.score}%"><b></b></i></span><span class="sc">${k.score}</span><span class="st">${status(k.score)}</span></div>`).join('');
  const b = $('#board');
  b.innerHTML = '<div class="bd-head"><div class="g"><span class="cap">Line</span><span class="flaps" id="fLine"></span></div><div class="g"><span class="cap">From</span><span class="flaps" id="fFrom"></span></div><div class="g"><span class="cap">To</span><span class="flaps" id="fTo"></span></div><button class="bd-close" type="button" aria-label="Close station board">\u00d7</button></div><div class="bd-body" id="bdBody"></div>';
  // the enamel gloss is one pre-drawn highlight per sign, moved by transform only
  for (const e of document.querySelectorAll('.enamel')) { const g = h('i', 'gloss'); g.setAttribute('aria-hidden', 'true'); e.insertBefore(g, e.firstChild); }
  makeFlaps($('#fLine'), 1); makeFlaps($('#fFrom'), 4); makeFlaps($('#fTo'), 6); makeFlaps($('#yearflaps'), 4);
  $('.bd-close').addEventListener('click', closeSheet);
  $('#scrim').addEventListener('click', closeSheet);
}
let shown;                       // the station on the board; null is the opening card
function showBoard(s, speed = 0) {
  if (s === shown) return;
  shown = s;
  const b = $('#board'), body = $('#bdBody');
  b.classList.remove('ln-work', 'ln-academia', 'ln-community');
  if (!s) {
    setFlaps($('#fLine'), ' ', speed); setFlaps($('#fFrom'), '', speed); setFlaps($('#fTo'), '', speed);
    body.innerHTML = '<h2>Station board</h2><p class="bd-hint">Stations show up here as the trains reach them. Click a station on the map to jump straight to it.</p>';
  } else {
    const l = LINE[s.line]; b.classList.add('ln-' + s.line);
    setFlaps($('#fLine'), l.L, speed); setFlaps($('#fFrom'), String(s.frm), speed); setFlaps($('#fTo'), s.toLabel.toUpperCase(), speed);
    let host = ''; try { host = new URL(s.link).hostname.replace(/^www\./, ''); } catch (e) { /* no link */ }
    body.innerHTML =
      `<p class="bd-line"><span class="rd">${l.L}</span><span>${l.name} line \u00b7 ${yearsText(s)}</span></p>` +
      `<h2>${esc(s.title)}</h2><p class="bd-sub">${esc(s.sub)}</p>` +
      (s.dept ? `<p class="bd-dept">${esc(s.dept)}</p>` : '') +
      (s.logo ? `<img class="bd-logo" src="${esc(s.logo)}" alt="${esc(s.org)} logo" height="44" decoding="async">` : '') +
      (s.desc ? `<p class="bd-desc">${s.desc}</p>` : '') +
      (s.thesis ? `<p class="bd-desc">${s.thesisLink ? `<a class="lnk" href="${esc(s.thesisLink)}" target="_blank" rel="noopener">${s.thesis}</a>` : s.thesis}</p>` : '') +
      (s.tech && s.tech.length ? `<h3>Technologies</h3><ul class="chips">${s.tech.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '') +
      (s.ach && s.ach.length ? `<h3>Key achievements</h3><ul class="ach">${s.ach.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '') +
      (host ? `<p class="bd-go"><a class="btn" href="${esc(s.link)}" target="_blank" rel="noopener">${esc(host)} \u2197</a></p>` : '');
  }
  const logo = body.querySelector('.bd-logo'); if (logo) logo.addEventListener('error', () => logo.remove());   // a logo that cannot load leaves no gap
  body.classList.remove('swap'); void body.offsetWidth; body.classList.add('swap');
  b.scrollTop = 0;
}
let opener;
function openSheet(from) { opener = from; document.body.classList.add('sheet'); setTimeout(() => $('#board').focus({ preventScroll: true }), 60); }
function closeSheet() { if (!document.body.classList.contains('sheet')) return; document.body.classList.remove('sheet'); if (opener) opener.focus({ preventScroll: true }); opener = null; }

// ---------------------------------------------------------------- the map
let dir = -1;                    // -1: newest at the top, travelling back in time; 1: oldest at the top
let G = null;                    // geometry of the current build
let pinned = null, pinTime = 0, pinArmed = false, pinSnap = -1;

function build() {
  const map = $('#map'), ride = $('#ride');
  const desk = DESK.matches, W = map.clientWidth;
  map.textContent = '';
  [...ride.querySelectorAll('.train')].forEach(t => t.remove());

  // lanes, left to right: year labels, then each line's tracks
  const yl = desk ? 58 : 40, sp = desk ? 17 : 9, gg = desk ? 34 : 20, lw = desk ? 8 : 5.5;
  let cur = yl + (desk ? 18 : 12);
  for (const l of LINES) { l.x0 = cur; cur += (l.tracks - 1) * sp + gg; }
  const laneX = s => LINE[s.line].x0 + s.track * sp;
  const railsEnd = cur - gg + (desk ? 16 : 10);
  const plateX = railsEnd + (desk ? 34 : 14);
  const plateW = Math.min(W - plateX - (desk ? 6 : 14), desk ? 370 : 330);

  // plates first: their heights decide how much room each year needs
  const sorted = [...ST].sort((a, b) => (b.frm - a.frm) * -dir || ORDER[a.line] - ORDER[b.line] || a.track - b.track);
  for (const s of sorted) {
    const p = h('button', `plate ln-${s.line}`, `${desk ? `<span class="rd">${LINE[s.line].L}</span>` : ''}<span><b>${esc(s.title)}</b><span class="s">${esc(s.sub)}</span><em>${yearsText(s)}</em></span>`);
    p.type = 'button'; p.style.width = plateW + 'px'; p.style.left = plateX + 'px';
    if (!desk) p.style.borderLeft = '9px solid var(--c)';
    p.setAttribute('aria-label', `${s.title}, ${s.sub}, ${s.frm} to ${s.toLabel}. Open station board`);
    p.addEventListener('click', () => choose(s, p));
    map.appendChild(p); s.plate = p; s.ph = p.offsetHeight; s.isIn = false; s.pp = -1; s.isHit = false; s.isCur = false;
  }
  const gap = 10, groups = {};
  for (const s of sorted) (groups[s.frm] = groups[s.frm] || []).push(s);
  const gh = y => groups[y] ? groups[y].reduce((a, s) => a + s.ph, 0) + gap * (groups[y].length - 1) : 0;

  // one band per year; a band grows where the plates around it need room, so the axis is shared but not to scale
  const base = desk ? 84 : 88, B = {};
  const band = y => Math.max(base, gh(y) / 2 + gh(y + 1) / 2 + 18);
  const padTop = Math.max(desk ? 70 : 62, (dir < 0 ? 0 : gh(FIRST)) / 2 + 34);
  const padBot = Math.max(84, (dir < 0 ? gh(FIRST) : 0) / 2 + 44);
  if (dir < 0) { B[NOW] = padTop; for (let y = NOW - 1; y >= FIRST; y--) B[y] = B[y + 1] + band(y); }
  else { B[FIRST] = padTop; for (let y = FIRST; y < NOW; y++) B[y + 1] = B[y] + band(y); }
  const H = Math.max(B[FIRST], B[NOW]) + padBot;
  const yOf = t => { const y = clamp(Math.floor(t), FIRST, NOW - 1); return B[y] + (B[y + 1] - B[y]) * (t - y); };
  const yearAt = py => {
    if (dir < 0) { if (py <= B[NOW]) return NOW; for (let y = NOW - 1; y >= FIRST; y--) if (py <= B[y]) return y + (B[y] - py) / (B[y] - B[y + 1]); return FIRST; }
    if (py <= B[FIRST]) return FIRST; for (let y = FIRST; y < NOW; y++) if (py <= B[y + 1]) return y + (py - B[y]) / (B[y + 1] - B[y]); return NOW;
  };
  map.style.height = H + 'px';

  // layers: base (grid, ghost tracks, leaders), colour (clipped to the drawing head), dots
  const SW = Math.ceil(plateX) + 2;     // the drawing only needs the rails, so the layers stay narrow and cheap to repaint
  const mk = id => { const s = svgEl('svg', { width: SW, height: H, viewBox: `0 0 ${SW} ${H}`, 'aria-hidden': 'true' }); s.id = id; map.insertBefore(s, map.firstChild); return s; };
  const gDots = mk('gDots'), gColour = mk('gColour'), gBase = mk('gBase');
  // the coloured tracks are revealed down to the drawing head by two opposite transforms (a box that slides up,
  // its content that slides back down), so nothing is repainted or re-clipped while the page scrolls
  const clipBox = h('div'); clipBox.id = 'colourClip'; clipBox.style.width = SW + 'px'; clipBox.style.height = H + 'px';
  map.insertBefore(clipBox, gColour); clipBox.appendChild(gColour);
  for (let y = FIRST; y <= NOW; y++) {
    gBase.appendChild(svgEl('line', { x1: yl, x2: railsEnd, y1: B[y], y2: B[y] }, 'grid'));
    const t = svgEl('text', { x: desk ? 10 : 8, y: B[y] + 4 }, y === NOW ? 'yr now' : 'yr'); t.textContent = y === NOW ? 'Now' : y; gBase.appendChild(t);
  }
  const r = rng(ED.seed ^ 0x9e3779b9);
  ST.forEach((s, i) => {
    const x = laneX(s); s.x = x; s.y = yOf(s.frm); s.ye = yOf(s.end);
    const sg = Math.sign(s.ye - s.y) || 1;
    let d = `M${x},${s.y}`;
    if (s.root) {
      // the branch leaves the running track a little before the station, with this edition's bend
      const xm = laneX(s.root), len = (desk ? 30 : 24) * ED.bendK * ED.jit[i], yr = s.y - sg * len;
      d = ED.bend === 'round' ? `M${xm},${yr} C${xm},${s.y - sg * len * .42} ${x},${s.y - sg * len * .58} ${x},${s.y}` : `M${xm},${yr} L${x},${s.y - sg * len * .12} L${x},${s.y}`;
    }
    d += ` L${x},${s.ye}`;
    const dash = s.toLabel === 'paused' ? `${lw * 1.7} ${lw * 1.15}` : null;
    for (const [g, cls] of [[gBase, 'trk ghost'], [gColour, `trk ln-${s.line}`]]) {
      const p = svgEl('path', { d, 'stroke-width': lw }, cls); if (dash) p.setAttribute('stroke-dasharray', dash);
      if (g === gColour) p.style.stroke = 'var(--c)';
      g.appendChild(p);
    }
    // how the track ends: an arrow into "Now", a pause mark, or a terminus bar where nothing follows on this track
    if (s.toLabel === 'now') {
      const a = `M${x - lw * 1.05},${s.ye} L${x},${s.ye + sg * lw * 1.7} L${x + lw * 1.05},${s.ye} Z`;
      gBase.appendChild(svgEl('path', { d: a, fill: 'var(--ghost)' }));
      const c = svgEl('path', { d: a }, `ln-${s.line}`); c.style.fill = 'var(--c)'; gColour.appendChild(c);
    } else if (s.toLabel === 'paused') {
      const cy = s.ye + sg * (lw + 6);
      gDots.appendChild(svgEl('circle', { cx: x, cy, r: lw * .5 + 4.5, fill: 'var(--paper)', stroke: 'var(--ink)', 'stroke-width': 1.75 }));
      gDots.appendChild(svgEl('path', { d: `M${x - 2.2},${cy - 3}v6M${x + 2.2},${cy - 3}v6`, stroke: 'var(--ink)', 'stroke-width': 1.9, 'stroke-linecap': 'round' }));
    } else if (!ST.some(o => o !== s && o.line === s.line && o.track === s.track && o.frm === s.end)) {
      gDots.appendChild(svgEl('line', { x1: x - lw - 2, x2: x + lw + 2, y1: s.ye, y2: s.ye }, 'term'));
    }
    r();
  });
  // plates sit beside their stations; a year with several stations stacks them around the year line
  for (const y in groups) {
    let top = B[y] - gh(+y) / 2;
    groups[y].forEach((s, i) => {
      s.py = top; s.plate.style.top = top + 'px'; top += s.ph + gap;
      const pc = s.py + s.ph / 2, xe = railsEnd + (desk ? 8 : 3) + i * (desk ? 7 : 4), rr = lw * .5 + 3;
      const d = Math.abs(pc - s.y) < 2 ? `M${s.x + rr},${s.y} H${plateX}` : `M${s.x + rr},${s.y} H${xe} V${pc} H${plateX}`;
      gBase.insertBefore(svgEl('path', { d }, 'leader'), gBase.querySelector('.trk'));
      const dot = svgEl('circle', { cx: s.x, cy: s.y, r: rr }, `dot ln-${s.line}`), ring = svgEl('circle', { cx: s.x, cy: s.y, r: rr }, `ring ln-${s.line}`);
      gDots.appendChild(dot); gDots.appendChild(ring); s.dot = dot;
    });
  }
  // trains, one per line, in the fixed layer
  ride.style.setProperty('--tw', (desk ? 16 : 13.5) + 'px'); ride.style.setProperty('--th', (desk ? 40 : 33) + 'px');
  LINES.forEach((l, i) => { const t = h('div', `train ln-${l.id} l-${ED.livery[i]}`, '<i class="trail"></i><i class="car"></i>'); t.style.opacity = 0; ride.appendChild(t); l.train = t; l.trainX = null; l.trainOn = false; l.carTf = ''; l.trailTf = ''; });
  const rl = $('#readline'); rl.style.left = (yl + 4) + 'px'; rl.style.width = (railsEnd - yl + 2) + 'px';

  G = { H, yOf, yearAt, desk, gColour, clipBox, head: -1, byY: [...ST].sort((a, b) => a.y - b.y), lastYear: null, reached: -1, runKey: null };
  if (RM.matches) { for (const s of ST) { s.plate.classList.add('in'); s.isIn = true; } }
  $('#dirlab').textContent = (desk ? 'Year, heading to ' : 'To ') + (dir < 0 ? FIRST : 'now');
  $('#ledeDir').textContent = dir < 0 ? `from now back to ${FIRST}` : `from ${FIRST} forward to now`;
  $('[data-act="reverse"]').setAttribute('aria-pressed', dir > 0);
  measure();
  frame(true);
}

// every layout read the loop needs, taken once here: after a build, a width resize, fonts, or a change in page height
const M = { mapTop: 0, mapLeft: 0, chgTop: 0, svcTop: 0, svcBot: 0, rows: [] };
function els() {
  if (!E.map) Object.assign(E, { map: $('#map'), chg: $('#chglist'), svc: $('#svc'), ride: $('#ride'), year: $('#yearflaps'), run: $('#running'),
    gloss: [...document.querySelectorAll('.gloss')], rows: [...$('#svc').children], arrows: [...document.querySelectorAll('#chglist .ar')] });
  if (!E.bars) E.bars = E.rows.map(r => { const i = r.querySelector('.bar i'); return [i, i.firstChild]; });
}
function measure() {
  if (!G) return; els();
  const sy = scrollY, mr = E.map.getBoundingClientRect(), svc = E.svc.getBoundingClientRect();
  M.mapTop = mr.top + sy; M.mapLeft = mr.left;
  M.chgTop = E.chg.getBoundingClientRect().top + sy;
  M.svcTop = svc.top + sy; M.svcBot = svc.bottom + sy;
  M.rows = E.rows.map(e => e.getBoundingClientRect().top + sy);
  E.ride.style.transform = `translate3d(${M.mapLeft.toFixed(1)}px,${(VH * (G.desk ? .5 : .46)).toFixed(1)}px,0)`;
}

function choose(s, btn) {
  if (DESK.matches) {
    pinned = s; pinTime = performance.now(); pinArmed = false;
    showBoard(s);
    scrollTo({ top: Math.max(0, Math.round(M.mapTop + s.y - VH * .5)), behavior: RM.matches ? 'auto' : 'smooth' });
  } else { showBoard(s); openSheet(btn); }
  kick();
}

// ---------------------------------------------------------------- the loop
// One loop. It reads scrollY and nothing else from layout (see measure). Everything tied to the scroll uses this
// frame's raw scrollY, with no easing; only the speed value that feeds the small flourishes is eased.
let lastY = scrollY, lastT = performance.now(), lastMove = 0, sv = 0, travel = 1, raf = 0, px = null, py = null, lastPtr = -1e9, riding = null;
const E = {};                    // elements the loop touches every frame, looked up once
function frame(force) {
  if (!G) return;
  els();
  const now = performance.now(), sy = Math.max(0, scrollY), vh = VH;      // iOS rubber band: never above the top
  const mrTop = M.mapTop - sy, mrBot = mrTop + G.H;
  const dt = Math.min(64, Math.max(1, now - lastT)), dy = sy - lastY;
  if (dy) { lastMove = now; travel = dy > 0 ? 1 : -1; }
  sv += (Math.min(1, Math.abs(dy / dt) / 2.4) - sv) * ease(dt, 96); if (sv < .004) sv = 0;
  lastY = sy; lastT = now;

  const readV = vh * (G.desk ? .5 : .46), readY = readV - mrTop, head = clamp(readY, 0, G.H);
  if (!RM.matches && (head !== G.head || force)) {
    G.head = head; const off = (G.H - head).toFixed(2);
    G.clipBox.style.transform = `translate3d(0,-${off}px,0)`; G.gColour.style.transform = `translate3d(0,${off}px,0)`;
  }
  const rd = mrTop < vh * .72 && mrBot > vh * .42;
  if (rd !== riding) { riding = rd; document.body.classList.toggle('riding', rd); }

  // the year on the flaps
  const t = G.yearAt(readY), year = clamp(Math.floor(t + (dir < 0 ? 0 : 1e-6)), FIRST, NOW - 1);
  if (year !== G.lastYear || force) { G.lastYear = year; setFlaps(E.year, String(year), sv, force === 'rattle'); }

  // what is running on each line at this point of the axis (shown in the desktop dashboard)
  if (G.desk) {
    const tt = clamp(t, FIRST, NOW - .001), run = LINES.map(l => l.stations.filter(s => s.frm <= tt && tt < s.end));
    const key = run.map(a => a.map(s => s.id).join('+')).join('|');
    if (key !== G.runKey) {
      G.runKey = key;
      E.run.innerHTML = LINES.map((l, i) => `<li class="ln-${l.id}${run[i].length ? '' : ' off'}"><span class="rd">${l.L}</span><span>${run[i].length ? run[i].map(s => esc(short(s.title))).join(', ') : 'Nothing listed'}</span></li>`).join('');
    }
  }

  // stations reached, and the group the trains are standing at
  let n = 0; while (n < G.byY.length && G.byY[n].y <= readY + 2) n++;
  if (n !== G.reached || force) {
    G.reached = n; const curY = n ? G.byY[n - 1].y : -1;
    G.byY.forEach((s, i) => {
      const hit = i < n, cur = hit && Math.abs(s.y - curY) < 1 && readY < G.H;
      if (hit !== s.isHit) { s.isHit = hit; s.dot.classList.toggle('hit', hit); }
      if (cur !== s.isCur) { s.isCur = cur; s.dot.classList.toggle('cur', cur); s.plate.classList.toggle('cur', cur); }
    });
  }
  const curKey = G.reached ? G.byY[G.reached - 1].y : -1;
  if (pinned && !pinArmed && now - pinTime > 260 && now - lastMove > 170) { pinArmed = true; pinSnap = curKey; }
  if (pinned && pinArmed && curKey !== pinSnap) pinned = null;
  if (G.desk && !pinned) showBoard(G.reached && readY < G.H + vh * .2 ? G.byY.filter(s => s.isCur)[0] || G.byY[G.reached - 1] : null, sv);

  // plates flip in as they come up from the bottom edge
  if (!RM.matches) {
    const edge = readY + (vh - readV) - vh * .07;
    if (COARSE) {
      // under a finger the flap angle is a function of where the plate is, so it follows the scroll both ways
      const span = vh * .15;
      for (const s of ST) {
        const p = clamp((edge - s.py) / span, 0, 1);
        if (p === s.pp) continue; s.pp = p;
        if (p >= 1) { s.isIn = true; s.plate.classList.add('in'); s.plate.style.transform = ''; s.plate.style.opacity = ''; }
        else {
          if (s.isIn) { s.isIn = false; s.plate.classList.remove('in'); }
          s.plate.style.transform = `perspective(700px) rotateX(${(-92 * (1 - backOut(p))).toFixed(2)}deg)`; s.plate.style.opacity = Math.min(1, p * 4).toFixed(3);
        }
      }
    } else for (const s of ST) { const on = s.py < edge; if (on !== s.isIn) { s.isIn = on; s.plate.classList.toggle('in', on); } }
  }

  // trains stand on whichever track of their line is running at the year under the reading line
  const onMap = readY >= -4 && readY <= G.H - 30;
  if (onMap !== G.onMap) { G.onMap = onMap; E.ride.classList.toggle('on', onMap); }
  const carTf = `scaleY(${(travel * (1 + sv * .45)).toFixed(3)})`, trailTf = `scaleY(${travel})`, trailOp = (sv * .9).toFixed(3);
  for (const l of LINES) {
    let on = null;
    if (onMap) for (const s of l.stations) if (s.frm <= t + .001 && t <= s.end + .001 && (!on || s.track < on.track)) on = s;
    if (on && on.x !== l.trainX) { l.trainX = on.x; l.train.style.transform = `translate3d(${on.x}px,0,0)`; }
    if (!!on !== l.trainOn) { l.trainOn = !!on; l.train.style.opacity = on ? 1 : 0; }
    if (!onMap) continue;
    if (carTf !== l.carTf) { l.carTf = carTf; l.train.lastChild.style.transform = carTf; }
    if (trailTf !== l.trailTf) { l.trailTf = trailTf; l.train.firstChild.style.transform = trailTf; }
    if (trailOp !== l.trailOp) { l.trailOp = trailOp; l.train.firstChild.style.opacity = trailOp; }
  }

  // enamel gloss: follows the pointer where there is one, otherwise slides with the scroll
  const gx = now - lastPtr < 2500 && px != null ? px : 50 + 34 * Math.sin(sy / 420), gy = now - lastPtr < 2500 && py != null ? py : 34 + 30 * Math.cos(sy / 360);
  if (Math.abs(gx - (E.gx || 0)) + Math.abs(gy - (E.gy || 0)) > .6 || force) { E.gx = gx; E.gy = gy; const tf = `translate3d(${((gx - 50) / 2).toFixed(2)}%,${((gy - 50) / 2).toFixed(2)}%,0)`; for (const e of E.gloss) e.style.transform = tf; }

  // interchange arrows lean in, service bars fill, as their boards rise into view
  if (!RM.matches) {
    const p = clamp((vh * .95 - (M.chgTop - sy)) / (vh * .5), 0, 1);
    if (p !== E.chgP) {
      E.chgP = p; E.chg.classList.toggle('rest', p >= 1);
      const tf = p >= 1 ? '' : `translate3d(${((1 - p) * -22).toFixed(1)}px,0,0)`; for (const a of E.arrows) a.style.transform = tf;
    }
    if (force || (M.svcTop - sy < vh * 1.5 && M.svcBot - sy > -vh * .5)) E.bars.forEach((b, i) => {
      const q = clamp((vh * .94 - (M.rows[i] - sy)) / (vh * .3), 0, 1), e = (1 - Math.pow(1 - q, 3)).toFixed(3);
      if (e === b.e) return; b.e = e;
      const off = ((1 - e) * 100).toFixed(1);
      b[0].style.transform = +e >= 1 ? '' : `translate3d(-${off}%,0,0)`; b[1].style.transform = +e >= 1 ? '' : `translate3d(${off}%,0,0)`;
    });
  }
}
function loop() {
  raf = 0; frame();
  if (performance.now() - lastMove < 500 || sv > 0 || (pinned && !pinArmed)) raf = requestAnimationFrame(loop);
}
function kick() { lastMove = performance.now(); if (!raf && !document.hidden) raf = requestAnimationFrame(loop); }

// ---------------------------------------------------------------- start
newEdition((Math.random() * 2 ** 31) | 0);
buildStatic();
shown = undefined; showBoard(null);
build();
addEventListener('scroll', kick, { passive: true });
let rw = innerWidth, rt = 0;
addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => {
  if (innerWidth !== rw) { rw = VW = innerWidth; VH = innerHeight; build(); }                       // a new width or a turned phone: lay the map out again
  else if (!COARSE && innerHeight !== VH) { VH = innerHeight; measure(); }                          // a desktop window made taller or shorter
  // a height-only change on a touch screen is the browser toolbar moving: ignored
  kick();
}, 140); });
if ('ResizeObserver' in window) { let ro = 0; new ResizeObserver(() => { clearTimeout(ro); ro = setTimeout(() => { measure(); kick(); }, 140); }).observe($('main')); }
DESK.addEventListener('change', () => { closeSheet(); pinned = null; });
addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; px = e.clientX / VW * 100; py = e.clientY / VH * 100; lastPtr = performance.now(); if (!raf) raf = requestAnimationFrame(loop); }, { passive: true });
addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { build(); });
addEventListener('load', () => { build(); });

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  if (b.dataset.act === 'edition') {
    newEdition((Math.random() * 2 ** 31) | 0); build(); frame('rattle');
    const s = shown; shown = undefined; showBoard(s === undefined ? null : s);
  } else if (b.dataset.act === 'reverse') {
    // keep the same year under the reading line while the map turns over
    const map = $('#map'), vh = VH, readV = vh * (G.desk ? .5 : .46), mr = map.getBoundingClientRect();
    const inView = mr.top < readV && mr.bottom > readV, yr = G.yearAt(readV - mr.top);
    dir = -dir; pinned = null; build();
    if (inView) scrollTo(0, map.getBoundingClientRect().top + scrollY + G.yOf(clamp(yr, FIRST, NOW)) - readV);
    frame('rattle');
  }
  kick();
});
})();
