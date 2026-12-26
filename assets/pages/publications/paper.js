// Publications ("Marginalia"): the page is a paper on a desk, and a reader's pencil and
// highlighter mark it up as you scroll. Content comes from build-data.js (which reads the site's YAML, handed over by the page file).
// Plain script, no libraries. One requestAnimationFrame loop follows scrollY.
'use strict';
(() => {
const D = window.PAPER;
const SITE = (window.PAGE && window.PAGE.site) || '';   // the site's baseurl, set in the page file
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const NS = 'http://www.w3.org/2000/svg';
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const sstep = t => t * t * (3 - 2 * t);
const RM = matchMedia('(prefers-reduced-motion: reduce)');
let reduced = RM.matches;
const COARSE = matchMedia('(pointer: coarse)').matches;
// The viewport is read once and kept. On iOS the toolbar collapses mid-scroll and fires `resize`;
// nothing here follows that. VW/VH change only on a width or orientation change (or a desktop window resize).
let VW = innerWidth, VH = innerHeight, LVH = VH;
function readViewport() {
  VW = innerWidth; VH = innerHeight;
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:100vh;height:100lvh;visibility:hidden;pointer-events:none';
  document.body.append(probe); LVH = Math.max(VH, probe.offsetHeight || 0); probe.remove();
}
readViewport();
const wide = () => VW >= 1100;
// frame-rate independent easing: the share of the gap closed in dt ms for a time constant tau
const ease = (dt, tau) => 1 - Math.exp(-dt / tau);

function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const k in attrs) { const v = attrs[k]; if (v == null || v === false) continue; if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else e.setAttribute(k, v); }
  for (const k of kids.flat()) if (k != null) e.append(k);
  return e;
}
const ext = (href, text, cls) => h('a', { href, target: '_blank', rel: 'noopener', class: cls }, text);
function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

/* ------------------------------------------------------------------ data */
const pubs = D.pubs, N = pubs.length;
const years = pubs.map(p => p.year), maxY = Math.max(...years), minY = Math.min(...years);
pubs.forEach((p, i) => { p.n = N - i; p.i = i; });
const kwCount = new Map();
pubs.forEach(p => p.keywords.forEach(k => { const key = k.toLowerCase(); if (!kwCount.has(key)) kwCount.set(key, { label: k, pubs: [] }); kwCount.get(key).pubs.push(p); }));
const threads = [...kwCount.entries()].filter(([, v]) => v.pubs.length > 1).sort((a, b) => b[1].pubs.length - a[1].pubs.length || a[0].localeCompare(b[0]));
const shared = new Map(threads);
const revYears = D.reviews.map(r => +(String(r.date).match(/\d{4}/) || [0])[0]).filter(Boolean);

/* ----------------------------------------------------------- build: p. 1 */
const desk = $('#desk');
$('#span').textContent = `${minY}\u2013${maxY}`;
$('#subspan').textContent = `, ${minY} to ${maxY}`;
const e0 = D.edu[0], affs = [];
if (e0) affs.push([` ${e0.degree}, `, e0.link ? ext(e0.link, e0.dept || e0.school) : (e0.dept || e0.school), e0.dept && e0.school ? `, ${e0.school}` : '']);
if (D.post && D.post.org) affs.push([D.post.job ? ` ${D.post.job}, ` : ' ', D.post.link ? ext(D.post.link, D.post.org) : D.post.org]);
affs.forEach((kids, i) => $('#affil').append(h('li', null, h('sup', { text: String(i + 1) }), kids)));
$('#affsup').textContent = affs.map((_, i) => i + 1).join(', ');
if (D.orcid) { $('#orcid').href = 'https://orcid.org/' + D.orcid; $('#orcidno').textContent = D.orcid; }
if (D.scholar && D.scholar.url) $('#gscholar').href = D.scholar.url;

function kwButton(key, label, withCount) {
  const b = h('button', { type: 'button', class: 'kw', 'data-k': key, 'aria-pressed': 'false' }, h('span', { class: 'hl' }), label);
  if (withCount) b.append(h('sup', { text: '\u00d7' + shared.get(key).pubs.length, title: shared.get(key).pubs.length + ' papers' }));
  return b;
}
$('#threads').append(
  h('span', { class: 'lab' }, h('span', { class: 'sc' }, 'Recurring keywords'), '. Tap one to follow it through the papers.'),
  h('ul', null, threads.map(([key, v]) => h('li', null, kwButton(key, v.label, true)))));

$('#tab').append(h('table', null,
  h('caption', null, h('b', { text: 'Table 1. ' }), 'This page in numbers.'),
  h('thead', null, h('tr', null, h('th', { text: 'Publications' }), h('th', { text: 'Citations' }), h('th', { text: 'Peer reviews' }))),
  h('tbody', null, h('tr', null,
    h('td', null, String(N), h('small', { text: `${minY} to ${maxY}` })),
    h('td', null, h('span', { class: 'mk', id: 'citemk' }, D.scholar.citations.toLocaleString('en-US')), h('small', null, 'as counted by ', ext(D.scholar.url, D.scholar.source))),
    h('td', null, String(D.reviews.length), h('small', { text: revYears.length ? `since ${Math.min(...revYears)}` : '' }))))));

// 1 Academic journey
const journey = $('#journey');
journey.classList.add('holder');
journey.append(h('div', { class: 'row' }, h('h2', { 'data-sec': '\u00a71 Academic journey', id: 'academic-journey' }, h('span', { class: 'n', text: '1' }), 'Academic journey')));
const titleKey = s => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
D.edu.forEach((e, i) => {
  const thesisPub = pubs.find(p => titleKey(p.title) === titleKey(e.descr));
  const row = h('div', { class: 'row edu' },
    h('div', { class: 'gut' }, h('span', { class: 'when mono', text: e.date }), h('span', { class: 'dot' })),
    h('div', { class: 'body' },
      h('h3', { text: e.degree }),
      h('p', null, e.link ? ext(e.link, e.school) : e.school, h('span', { class: 'dept' }, ` \u00b7 ${e.dept}`)),
      h('p', { class: 'th' }, e.descr_link ? ext(e.descr_link, e.descr) : e.descr)),
    h('div', { class: 'mar' }));
  row._edu = e; row._thesis = thesisPub;
  journey.append(row);
});

/* ---------------------------------------------------- build: publications */
function venueNodes(p) {
  const out = [];
  out.push(p.venue.url ? ext(p.venue.url, p.venue.name) : p.venue.name);
  if (p.venue.tail) out.push(h('span', { class: 'tail', text: ', ' + p.venue.tail }));
  return out;
}
function pubRow(p, firstOfYear) {
  const id = 'pub-' + p.n;
  const tt = h('span', { class: 'tt', text: p.title });
  const tbtn = h('button', { type: 'button', 'aria-expanded': 'false', 'aria-controls': id + '-abs', title: 'Unfold the abstract' }, tt);
  const kws = h('p', { class: 'kws' }, h('span', { class: 'lab', text: 'Keywords' }));
  p.keywords.forEach((k, j) => { const key = k.toLowerCase(), comma = j < p.keywords.length - 1 ? ',' : ''; kws.append(shared.has(key) ? h('span', { class: 'k1' }, kwButton(key, k), comma) : h('i', { text: k + comma }), ' '); });
  const absbtn = h('button', { type: 'button', class: 'absbtn', 'aria-expanded': 'false', 'aria-controls': id + '-abs' }, 'Abstract', h('span', { class: 'c', 'aria-hidden': 'true' }));
  const links = h('p', { class: 'links' }, p.links.map(([l, u]) => ext(u, l)), absbtn);
  const abs = h('div', { class: 'abs', id: id + '-abs' }, h('div', null, h('div', { class: 'fold' }, h('p', null, h('b', { text: 'Abstract. ' }), p.abstract))));
  // authors as printed on the paper, the site's owner set a little heavier
  const by = p.authors.length ? h('p', { class: 'by' }, p.authors.flatMap((a, j) => [a === D.me ? h('b', { text: a }) : a, j < p.authors.length - 1 ? ', ' : ''])) : null;
  const body = h('div', { class: 'body' }, h('h3', { id: p.kind === 'PhD dissertation' ? 'dissertation' : null }, tbtn), by, h('p', { class: 'venue' }, venueNodes(p)), kws, links, abs);
  if (p.media.length) {
    const m = h('p', { class: 'media' }, h('span', { class: 'lab', text: 'In the media' }));
    p.media.forEach(([n, u], j) => m.append(ext(u, n), j < p.media.length - 1 ? ', ' : ''));
    body.append(m);
  }
  const y = h('span', { class: 'y mono' + (firstOfYear ? '' : ' rep'), id: firstOfYear ? 'y' + p.year : null, text: String(p.year) });
  const row = h('article', { class: 'row pub', id, 'data-year': p.year },
    h('div', { class: 'gut' }, y, h('span', { class: 'num', text: `[${p.n}]` })), body, h('div', { class: 'mar' }));
  const toggle = () => {
    const open = !abs.classList.contains('open');
    abs.classList.toggle('open', open);
    tbtn.setAttribute('aria-expanded', open); absbtn.setAttribute('aria-expanded', open);
    setTimeout(relayout, reduced ? 30 : 760);
  };
  tbtn.addEventListener('click', toggle); absbtn.addEventListener('click', toggle);
  row._pub = p; p.row = row;
  return row;
}
function sheet(sec) {
  const inner = h('div', { class: 'inner' });
  const s = h('section', { class: 'sheet', 'data-sec': sec }, h('div', { class: 'stains' }), inner, h('div', { class: 'folio' }));
  desk.append(s); s._inner = inner; return s;
}
// Three or four papers to a sheet, and a year is never split across two sheets.
const groups = []; let g = [];
pubs.forEach((p, i) => { if (g.length >= 3 && p.year !== pubs[i - 1].year) { groups.push(g); g = []; } g.push(p); });
if (g.length) groups.push(g);
groups.forEach((grp, gi) => {
  const s = sheet('\u00a72 Publications');
  if (gi === 0) s._inner.append(h('div', { class: 'row', id: 'pubhead' },
    h('h2', { 'data-sec': '\u00a72 Publications', id: 'publications' }, h('span', { class: 'n', text: '2' }), 'Publications'),
    h('div', { class: 'mar' })));
  grp.forEach(p => s._inner.append(pubRow(p, p.i === 0 || pubs[p.i - 1].year !== p.year)));
});

/* ------------------------------------- build: awards, reviews, see also */
const last = sheet('\u00a73 Scholarships and awards');
last._inner.append(h('div', { class: 'row' }, h('h2', { 'data-sec': '\u00a73 Scholarships and awards', id: 'scholarships-awards' }, h('span', { class: 'n', text: '3' }), 'Scholarships and awards')));
D.awards.forEach(a => {
  const iss = a.link ? ext(a.link, a.issuer) : a.issuer;
  last._inner.append(h('div', { class: 'row award' },
    h('div', { class: 'gut' }, h('span', { class: 'when mono', text: a.date })),
    h('div', { class: 'body' }, h('h3', null, h('span', { class: 'tt', text: a.name })), h('p', { class: 'iss' }, iss),
      a.institution && !a.issuer.includes(a.institution) ? h('p', { class: 'd', text: 'Associated with ' + a.institution }) : null,
      h('p', { class: 'd', text: a.descr })),
    h('div', { class: 'mar' })));
});
last._inner.append(h('div', { class: 'row', id: 'revhead' },
  h('h2', { 'data-sec': '\u00a74 Peer review', id: 'academic-reviews' }, h('span', { class: 'n', text: '4' }), 'Peer review'), h('div', { class: 'mar' })));
last._inner.append(h('p', { class: 'lede', text: 'Reviewing for journals, conferences and workshops.' }));
last._inner.append(h('ul', { class: 'revs' }, D.reviews.map(r => h('li', { class: 'rev' },
  (() => { const s = document.createElementNS(NS, 'svg'); s.setAttribute('class', 'tick'); s.setAttribute('viewBox', '0 0 20 20'); s.setAttribute('aria-hidden', 'true'); return s; })(),
  h('span', { class: 'v' }, r.link ? ext(r.link, r.name) : r.name),
  h('span', { class: 'm' }, h('span', { class: 'mono', text: r.date }), r.role)))));
last._inner.append(h('h2', { 'data-sec': 'See also' }, 'See also'));
last._inner.append(h('ul', { class: 'also' },
  h('li', null, h('a', { href: SITE + '/teaching/' }, h('b', { text: 'Teaching' }), h('span', { text: 'University courses, academies and teaching assistantships' }))),
  h('li', null, h('a', { href: SITE + '/talks/' }, h('b', { text: 'Talks' }), h('span', { text: 'Conference talks, workshops and panels' }))),
  h('li', null, h('a', { href: SITE + '/audits/' }, h('b', { text: 'Security audits' }), h('span', { text: 'A selected list of security reviews and public audits' }))),
  h('li', null, h('a', { href: SITE + '/career/' }, h('b', { text: 'Experience' }), h('span', { text: 'The industry side of the same years' })))));
last._inner.append(h('div', { class: 'foot' },
  h('p', { text: 'If you are reading one of these papers and want to argue with it, cite it, or work on the next one together, write to me.' }),
  h('a', { class: 'mail', href: 'mailto:me@shayan.es', text: 'me@shayan.es' })));

const sheets = $$('.sheet');
sheets.forEach((s, i) => { s._i = i; const f = $('.folio', s); if (f) f.textContent = String(i + 1); });
$('#rhof').textContent = ' of ' + sheets.length;

/* ------------------------------------------------------------- year rail */
const rail = $('#rail');
const uniqYears = [...new Set(years)];
const railPos = y => maxY === minY ? 0 : (maxY - y) / (maxY - minY);
rail.append(h('span', { class: 'line' }));
uniqYears.forEach(y => rail.append(h('a', { href: '#y' + y, tabindex: '-1', style: `top:${(railPos(y) * 100).toFixed(2)}%`, 'data-y': y, text: String(y) })));
const railAt = document.createElementNS(NS, 'svg'); railAt.setAttribute('class', 'at'); railAt.setAttribute('viewBox', '0 0 18 18');
railAt.innerHTML = '<path d="M1 9 L12 3.5 L12 14.5 Z"/>'; rail.append(railAt);

/* --------------------------------------------------------- pencil shapes */
const f1 = v => (Math.round(v * 10) / 10);
function smooth(p) {
  let d = `M${f1(p[0][0])} ${f1(p[0][1])}`;
  if (p.length === 2) return d + `L${f1(p[1][0])} ${f1(p[1][1])}`;
  for (let i = 0; i < p.length - 1; i++) {
    const p0 = p[i - 1] || p[i], p1 = p[i], p2 = p[i + 1], p3 = p[i + 2] || p2;
    d += `C${f1(p1[0] + (p2[0] - p0[0]) / 6)} ${f1(p1[1] + (p2[1] - p0[1]) / 6)} ${f1(p2[0] - (p3[0] - p1[0]) / 6)} ${f1(p2[1] - (p3[1] - p1[1]) / 6)} ${f1(p2[0])} ${f1(p2[1])}`;
  }
  return d;
}
function wobble(r, x0, y0, x1, y1, amp) {
  const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(len / 70)), nx = -(y1 - y0) / (len || 1), ny = (x1 - x0) / (len || 1), pts = [];
  for (let i = 0; i <= n; i++) { const t = i / n, j = (r() - .5) * 2 * amp * (i && i < n ? 1 : .4); pts.push([x0 + (x1 - x0) * t + nx * j, y0 + (y1 - y0) * t + ny * j]); }
  return smooth(pts);
}
const S = {
  underline(r, b) { const y = b.y + b.h + 1 + r() * 1.5, s = (r() - .5) * 3; return wobble(r, b.x - 2 - r() * 4, y - s / 2, b.x + b.w + 2 + r() * 6, y + s / 2, 1.3); },
  loop(r, b, pad) {
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2, rx = b.w / 2 + pad, ry = b.h / 2 + pad * .62, a0 = -2.5 + r() * .9, turns = 1.09 + r() * .08, n = 15, pts = [];
    for (let i = 0; i <= n; i++) { const t = i / n, a = a0 + t * Math.PI * 2 * turns, k = 1 + (t - .5) * .1 + (r() - .5) * .05; pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]); }
    return smooth(pts);
  },
  bracket(r, x, y0, y1) { const w = 7 + r() * 3; return smooth([[x + w, y0 - 1 + r() * 2], [x + 1, y0 + 1], [x - .5 + r() * 1.5, y0 + (y1 - y0) * .33], [x + r() * 1.5, y0 + (y1 - y0) * .7], [x + 1, y1 - 1], [x + w, y1 + r() * 2]]); },
  star(r, cx, cy, s) { let d = ''; const a0 = r() * 1; for (let i = 0; i < 3; i++) { const a = a0 + i * Math.PI / 3 + (r() - .5) * .2; d += `M${f1(cx - Math.cos(a) * s)} ${f1(cy - Math.sin(a) * s)}L${f1(cx + Math.cos(a) * s)} ${f1(cy + Math.sin(a) * s)}`; } return d; },
  arrow(r, x0, y0, x1, y1) {
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, len = Math.hypot(x1 - x0, y1 - y0), bend = (r() - .5) * len * .5, nx = -(y1 - y0) / len, ny = (x1 - x0) / len;
    const c = [mx + nx * bend, my + ny * bend], a = Math.atan2(y1 - c[1], x1 - c[0]), hl = 9;
    return smooth([[x0, y0], c, [x1, y1]]) + `M${f1(x1)} ${f1(y1)}L${f1(x1 - Math.cos(a - .5) * hl)} ${f1(y1 - Math.sin(a - .5) * hl)}M${f1(x1)} ${f1(y1)}L${f1(x1 - Math.cos(a + .5) * hl)} ${f1(y1 - Math.sin(a + .5) * hl)}`;
  },
  tick(r) { return `M${f1(2 + r() * 2)} ${f1(10 + r() * 2)}L${f1(7 + r())} ${f1(16 + r())}L${f1(16 + r() * 3)} ${f1(2 + r() * 3)}`; },
};
function host(row) {
  let s = row.querySelector(':scope > svg.pencil');
  if (!s) { s = document.createElementNS(NS, 'svg'); s.setAttribute('class', 'pencil'); s.setAttribute('aria-hidden', 'true'); row.prepend(s); }
  return s;
}
function mkPath(svg, d, cls) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); p.setAttribute('pathLength', '1'); if (cls) p.setAttribute('class', cls); svg.append(p); return p; }
function rects(node, hostEl) {
  const hb = hostEl.getBoundingClientRect();
  const raw = [...node.getClientRects()].filter(r => r.width > 3).map(r => ({ x: r.left - hb.left, y: r.top - hb.top, w: r.width, h: r.height }));
  const lines = [];      // merge fragments that sit on one line
  raw.forEach(r => { const l = lines.find(l => Math.abs(l.y - r.y) < r.h * .5); if (l) { const x1 = Math.max(l.x + l.w, r.x + r.w); l.x = Math.min(l.x, r.x); l.w = x1 - l.x; } else lines.push({ ...r }); });
  return lines;
}
function docTop(el) { let y = 0; while (el) { y += el.offsetTop; el = el.offsetParent; } return y; }

/* ------------------------------------------------------- the annotations */
// Every mark is one entry here: a pencil stroke, a highlighter sweep, a handwritten note.
// Its progress follows where its anchor sits in the viewport.
let anns = [], seed = 1, readerNo = 0, picked = null;
let introAt = -1e9, introLen = 4200;
const HL = ['#ffe45c', '#ffb0d8', '#a9efa3', '#a8dcff', '#ffc884'];
const DESK = ['#cfc3ab', '#c2c8b6', '#bbc4ca', '#d3beae'];

function annotate() {
  const old = new Map(anns.map(a => [a.key, a.cur]));
  anns = [];
  sheets.forEach(s => { s.style.transform = 'none'; s._tf = null; });
  $$('svg.pencil').forEach(s => s.replaceChildren());
  $$('.mar').forEach(m => m.replaceChildren());
  $$('.flag').forEach(f => f.remove());
  $$('.pub.pick').forEach(p => p.classList.remove('pick'));
  const W = wide();
  const add = (key, kind, node, anchor, o = {}) => {
    const a = { key, kind, node, anchor, fit: o.fit || null, f: o.f ?? (kind === 'hl' ? .64 : kind === 'note' ? .76 : .8), span: o.span ?? (kind === 'hl' ? .1 : .2), delay: o.delay || 0, rot: o.rot || 0, cur: old.get(key) || 0, y: 0, last: -1, intro: -1 };
    anns.push(a); return a;
  };
  const note = (mar, key, kids, r, anchor) => {
    const n = h('span', { class: 'note', style: `--tilt:${(-2.6 + r() * 3.4).toFixed(2)}deg` }, kids);
    mar.append(n); add(key, 'note', n, anchor || n, {}); return n;
  };
  const hlAll = (root, keyBase, r) => $$('.hl', root).forEach((el, j) => add(`${keyBase}:hl${j}`, 'hl', el, el.parentNode, { delay: Math.min(j, 6) * .12, rot: (r() - .5) * 2.2 }));

  const rP = rng(seed * 101 + 3);
  picked = pubs[Math.floor(rP() * N)];
  pubs.forEach(p => { p.row.classList.toggle('pick', p === picked); if (p === picked) p.row.append(h('span', { class: 'flag', text: 'today\u2019s pick' })); });

  // p. 1
  const rH = rng(seed * 31 + 7), p1 = $('#title-page .inner'); p1.classList.add('holder');
  const sv1 = host(p1);
  const hr = rects($('#h1t'), p1);
  hr.forEach((b, j) => add('h1:u' + j, 'stroke', mkPath(sv1, S.underline(rH, { ...b, h: b.h * .9 })), $('#h1t'), { f: .9, delay: j * .4 }));
  if (hr.length) add('h1:u2', 'stroke', mkPath(sv1, S.underline(rH, { ...hr[hr.length - 1], h: hr[hr.length - 1].h * .9 + 5, w: hr[hr.length - 1].w * (.55 + rH() * .3) }), 'thin'), $('#h1t'), { f: .9, delay: .9 });
  add('hint', 'note', $('#hint'), $('#hint'), { f: .95 });
  $('#hint').style.setProperty('--tilt', '-1.6deg');
  hlAll($('.abstract'), 'abs', rH);
  hlAll($('#threads'), 'thr', rH);
  const tr = $('#tabrow'), svT = host(tr), cm = rects($('#citemk'), tr)[0];
  if (cm) add('cite', 'stroke', mkPath(svT, S.loop(rH, cm, 9)), $('#citemk'), {});
  if (W) note($('#tabmar'), 'tabnote', [`${N} papers, ${minY} to ${maxY}`], rH, tr);

  // 1 Academic journey: a pencil line through the four dots, and a pointer from each thesis to its entry below
  const svJ = host(journey), jb = journey.getBoundingClientRect();
  const dots = $$('.dot', journey).map(d => { const b = d.getBoundingClientRect(); return [b.left - jb.left + b.width / 2, b.top - jb.top + b.height / 2]; });
  if (dots.length > 1) {
    const pts = []; dots.forEach((d, i) => { pts.push([d[0] + (rH() - .5) * 1.2, d[1]]); if (i < dots.length - 1) pts.push([d[0] + (rH() - .5) * 2.4, (d[1] + dots[i + 1][1]) / 2]); });
    add('j:line', 'stroke', mkPath(svJ, smooth(pts)), journey, { f: .72, fit: journey });
    dots.forEach((d, i) => add('j:dot' + i, 'stroke', mkPath(svJ, S.loop(rH, { x: d[0] - 3.2, y: d[1] - 3.2, w: 6.4, h: 6.4 }, .6)), $$('.edu', journey)[i], { f: .78, span: .08 }));
  }
  $$('.edu', journey).forEach((row, i) => { if (row._thesis) note($('.mar', row), 'j:n' + i, [h('a', { href: '#pub-' + row._thesis.n }, `\u2192 it is [${row._thesis.n}] below`)], rH); });

  // 2 Publications

  note($('#pubhead .mar'), 'pubhint', ['tap a title to unfold its abstract'], rP, $('#pubhead'));
  pubs.forEach(p => {
    const r = rng(seed * 7919 + p.i * 104729 + 13), row = p.row, sv = host(row), body = $('.body', row), mar = $('.mar', row);
    const k = 'p' + p.n, tt = $('.tt', row), tl = rects(tt, row), bb = rects(body, row)[0] || { x: 0, y: 0, w: 0, h: 0 };
    const isPick = p === picked;
    const shape = isPick ? 0 : Math.floor(r() * 5);
    if (shape === 0 || shape === 1) {
      // a long title on a narrow screen gets its last line only, unless it is today's pick
      const ul = isPick || tl.length <= 2 ? tl : tl.slice(-1);
      ul.forEach((b, j) => add(`${k}:u${j}`, 'stroke', mkPath(sv, S.underline(r, b)), tt, { delay: j * .35 }));
      if (shape === 1 && tl.length) { const b = tl[tl.length - 1]; add(`${k}:uu`, 'stroke', mkPath(sv, S.underline(r, { ...b, h: b.h + 4.5, x: b.x + b.w * r() * .2, w: b.w * (.6 + r() * .3) }), 'thin'), tt, { delay: tl.length * .35 }); }
    } else if (shape === 2) {
      const nb = rects($('.num', row), row)[0]; if (nb) add(`${k}:c`, 'stroke', mkPath(sv, S.loop(r, nb, 6)), tt, {});
      if (tl.length) add(`${k}:u`, 'stroke', mkPath(sv, S.underline(r, tl[tl.length - 1])), tt, { delay: .5 });
    } else if (shape === 3) {
      add(`${k}:b`, 'stroke', mkPath(sv, S.bracket(r, bb.x - (W ? 16 : 13), bb.y + 3, bb.y + Math.max(40, bb.h - 6))), tt, { span: .34 });
    } else {
      const t0 = tl[0]; if (t0) add(`${k}:s`, 'stroke', mkPath(sv, S.star(r, W ? bb.x - 13 : bb.x - 10.5, t0.y + t0.h / 2, W ? 6.5 : 5.5)), tt, { span: .1 });
      const vl = rects($('.venue', row).firstChild.nodeType === 1 ? $('.venue', row).firstChild : $('.venue', row), row)[0];
      if (vl) add(`${k}:v`, 'stroke', mkPath(sv, S.underline(r, vl), 'thin'), $('.venue', row), { delay: .3 });
    }
    hlAll($('.kws', row), k, r);

    // margin notes: only things the data says
    const cand = [];
    if (p.media.length) { const m = pick(r, p.media); cand.push(p.media.length > 1 ? [`${p.media.length} mentions in the media, `, ext(m[1], m[0]), ' for one'] : ['written up by ', ext(m[1], m[0])]); }
    const L = new Map(p.links);
    if (L.has('Slides') && L.has('Video')) cand.push(['slides and video are linked']);
    else if (L.has('Video')) cand.push([ext(L.get('Video'), 'there is a video of the talk')]);
    else if (L.has('Slides')) cand.push([ext(L.get('Slides'), 'the slides are linked')]);
    if (L.has('Code')) cand.push([ext(L.get('Code'), 'the code is on GitHub')]);
    if (p.place) cand.push([p.place]);
    if (p.kind) cand.push([p.kind === 'PhD dissertation' ? 'the PhD dissertation' : 'the master\u2019s thesis']);
    const sk = p.keywords.map(x => x.toLowerCase()).filter(x => shared.has(x));
    if (sk.length) { const key = pick(r, sk), others = shared.get(key).pubs.filter(q => q !== p); const kids = [`${shared.get(key).label}: see also `]; others.forEach((q, j) => kids.push(h('a', { href: '#pub-' + q.n }, `[${q.n}]`), j < others.length - 1 ? ', ' : '')); cand.push(kids); }
    for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
    cand.slice(0, 2).forEach((kids, j) => {
      const n = note(mar, `${k}:n${j}`, kids, r);
      if (W && j === 0 && tl.length && r() < .6) {
        const nb = n.getBoundingClientRect(), hb = row.getBoundingClientRect(), t = tl[tl.length - 1];
        const x0 = nb.left - hb.left - 6, y0 = nb.top - hb.top + 13, x1 = Math.max(t.x + t.w + 10, x0 - 52 - r() * 16), y1 = y0 + 6 + r() * 14;
        if (x0 - x1 > 24) add(`${k}:a`, 'stroke', mkPath(sv, S.arrow(r, x0, y0, x1, y1), 'thin'), n, { f: .76, delay: .4 });
      }
    });
  });

  // 3 awards, 4 reviews
  const rA = rng(seed * 53 + 11);
  $$('.award').forEach((row, i) => { const tt = $('.tt', row); rects(tt, row).forEach((b, j) => add(`aw${i}:u${j}`, 'stroke', mkPath(host(row), S.underline(rA, b)), tt, { delay: j * .35 })); });
  if (revYears.length) note($('#revhead .mar'), 'revnote', [`${D.reviews.length} reviews since ${Math.min(...revYears)}`], rA, $('#revhead'));
  $$('.rev').forEach((li, i) => { const sv = $('.tick', li); sv.replaceChildren(); add('rev' + i, 'stroke', mkPath(sv, S.tick(rA)), li, { f: .84, span: .07 }); });

  measure();
  anns.forEach(a => { a.last = -1; });
  kick();
}

/* --------------------------------------------------------------- measure */
let vh = VH, maxScroll = 0, docEnd = 0, railH = 0, secMarks = [], lastW = 0;
function measure() {
  // all layout reads live here, never in the frame loop
  vh = VH; const docH = document.documentElement.scrollHeight;
  maxScroll = Math.max(1, docH - LVH);          // the end the page can always reach, toolbar or not
  docEnd = Math.max(1, docH - VH);              // the furthest scrollY can go; used to clamp the rubber band
  railH = rail.offsetHeight;
  lampW = VW * 1.04; lampH = LVH + 120; lampEl.style.width = lampW + 'px'; lampEl.style.height = lampH + 'px'; lampDrawn = ''; placeLamp();
  anns.forEach(a => { if (a.fit) { a.y = docTop(a.fit) + 30; a.span = Math.max(.2, (a.fit.offsetHeight - 60) / vh); } else a.y = docTop(a.anchor) + (a.anchor.offsetHeight || 0) * .5; });
  sheets.forEach(s => { s._top = docTop(s); s._h = s.offsetHeight; });
  pubs.forEach(p => { p._y = docTop(p.row); p._h = p.row.offsetHeight; });
  secMarks = $$('[data-sec]').filter(e => !e.classList.contains('sheet')).map(e => ({ y: docTop(e), label: e.dataset.sec }));
  secMarks.unshift({ y: -1, label: 'Title page' });
  const first = sheets[0].getBoundingClientRect();
  rail.style.left = Math.max(4, first.left - 86) + 'px';
}
function relayout() { lastW = VW; annotate(); }

/* ------------------------------------------------------------- per visit */
function grain() {
  const c = document.createElement('canvas'); c.width = c.height = 144; const x = c.getContext('2d'), im = x.createImageData(144, 144), r = rng(seed + 99);
  for (let i = 0; i < im.data.length; i += 4) { const v = r(); im.data[i] = 70; im.data[i + 1] = 50; im.data[i + 2] = 22; im.data[i + 3] = v > .93 ? 26 : v * 13; }
  x.putImageData(im, 0, 0);
  // a few paper fibres
  x.strokeStyle = 'rgba(70,50,22,.09)'; x.lineWidth = .6;
  for (let i = 0; i < 9; i++) { const a = r() * 144, b = r() * 144, t = r() * 6.3; x.beginPath(); x.moveTo(a, b); x.lineTo(a + Math.cos(t) * (5 + r() * 9), b + Math.sin(t) * (5 + r() * 9)); x.stroke(); }
  try { document.documentElement.style.setProperty('--grain', `url(${c.toDataURL('image/png')})`); } catch (e) { /* plain paper is fine */ }
}
let clip = null;
function dress() {
  const r = rng(seed * 17 + 5), root = document.documentElement.style;
  root.setProperty('--hl', pick(r, HL)); root.setProperty('--desk', pick(r, DESK));
  readerNo = 100 + Math.floor(r() * 900);
  $('#readertxt').textContent = wide() ? `reader no. ${readerNo}. Try another` : 'new reader';
  grain();
  $$('.stains').forEach(s => s.replaceChildren()); $$('.clip').forEach(c => c.remove());
  // a coffee ring, somewhere on one of the later sheets
  const si = 1 + Math.floor(r() * (sheets.length - 1)), st = $('.stains', sheets[si]), R = 44 + r() * 16;
  const ring = document.createElementNS(NS, 'svg'); ring.setAttribute('width', R * 2 + 20); ring.setAttribute('height', R * 2 + 20); ring.setAttribute('aria-hidden', 'true');
  ring.style.left = (wide() ? 66 + r() * 22 : 58 + r() * 30) + '%'; ring.style.top = (8 + r() * 70) + '%'; ring.style.transform = `rotate(${Math.floor(r() * 360)}deg)`;
  let inner = '';
  for (let k = 0; k < 3; k++) { const rr = R - k * 1.6 - r() * 1.5, o = (.2 - k * .05).toFixed(2), gap = 30 + r() * 80, len = rr * 6.283; inner += `<circle cx="${R + 10}" cy="${R + 10 + r() * 1.5}" r="${rr.toFixed(1)}" fill="none" stroke="rgba(126,78,24,${o})" stroke-width="${(2.6 - k * .8).toFixed(1)}" stroke-dasharray="${(len - gap).toFixed(0)} ${gap.toFixed(0)}" stroke-dashoffset="${(r() * len).toFixed(0)}"/>`; }
  inner += `<circle cx="${R + 10}" cy="${R + 10}" r="${(R - 3).toFixed(1)}" fill="rgba(126,78,24,.035)"/>`;
  ring.innerHTML = inner; st.append(ring);
  // a paper clip on the top edge of another sheet
  const ci = Math.floor(r() * sheets.length);
  clip = document.createElementNS(NS, 'svg'); clip.setAttribute('class', 'clip'); clip.setAttribute('viewBox', '0 0 26 62'); clip.setAttribute('aria-hidden', 'true');
  clip.innerHTML = '<path d="M8 20 V46 a5 5 0 0 0 10 0 V12 a8 8 0 0 0 -16 0 V48 a11 11 0 0 0 22 0 V20" fill="none" stroke="rgba(30,20,5,.22)" stroke-width="3.2" stroke-linecap="round" transform="translate(.5,1.7)"/><path d="M8 20 V46 a5 5 0 0 0 10 0 V12 a8 8 0 0 0 -16 0 V48 a11 11 0 0 0 22 0 V20" fill="none" stroke="#8b9199" stroke-width="2.4" stroke-linecap="round"/><path d="M8 20 V46 a5 5 0 0 0 10 0 V12 a8 8 0 0 0 -16 0 V48 a11 11 0 0 0 22 0 V20" fill="none" stroke="rgba(255,255,255,.55)" stroke-width=".8" stroke-linecap="round" transform="translate(-.6,-.4)"/>';
  clip.style.left = (ci === 0 ? 58 + r() * 14 : 12 + r() * 70) + '%'; clip._rot = -7 + r() * 14; clip.style.transform = `rotate(${clip._rot}deg)`;
  sheets[ci].append(clip);
}
function newReader(first) {
  seed = (Math.random() * 2 ** 31) >>> 0 || 1;
  dress(); annotate();
  if (!first) { anns.forEach(a => { a.cur = 0; a.last = -1; }); const b = $('#reader'); b.classList.remove('spin'); void b.offsetWidth; b.classList.add('spin'); }
  // marks already in view draw one after another, as if the reader had just sat down
  const sy = scrollY; let order = 0;
  anns.filter(a => a.y > sy - 40 && a.y < sy + vh).sort((a, b) => (a.key === 'hint' ? -1 : a.y) - (b.key === 'hint' ? -1 : b.y)).forEach(a => { a.intro = order++; });
  introAt = performance.now(); introLen = Math.max(1500, 350 + order * 150 + 650 + 120);
  kick();
}

/* --------------------------------------------------------- keyword thread */
let thread = null;
function setThread(key, fromLegend) {
  thread = thread === key ? null : key;
  $$('.kw').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === thread)));
  pubs.forEach(p => p.row.classList.toggle('dim', !!thread && !p.keywords.some(k => k.toLowerCase() === thread)));
  const bar = $('#thread');
  if (thread) {
    const v = shared.get(thread);
    $('#threadtxt').replaceChildren(h('b', { text: v.label }), ` runs through ${v.pubs.length} of ${N} papers`);
    bar.hidden = false;
    if (fromLegend) { const p0 = v.pubs[0]; scrollTo({ top: Math.max(0, Math.round(p0._y + Math.min(p0._h, vh * .8) / 2 - vh / 2)), behavior: reduced ? 'auto' : 'smooth' }); }
  } else bar.hidden = true;
}
document.addEventListener('click', e => { const b = e.target.closest('.kw'); if (b) setThread(b.dataset.k, !!b.closest('#threads')); });
$('#threadx').addEventListener('click', () => setThread(thread));
addEventListener('keydown', e => { if (e.key === 'Escape' && thread) setThread(thread); });
$('#reader').addEventListener('click', () => newReader(false));

/* ------------------------------------------------------------------ menu */
(() => { const b = $('#top .menu'), m = $('#menu');
  b.addEventListener('click', () => { const o = m.hidden; m.hidden = !o; b.setAttribute('aria-expanded', o); b.textContent = o ? 'Close' : 'Menu'; });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !m.hidden) b.click(); }); })();

/* ------------------------------------------------------------- the frame */
// One loop. It reads scrollY and nothing else from layout. On touch screens everything tied to the scroll
// follows this frame's raw scrollY (iOS already gives momentum; chasing it with an eased value drifts and
// reads as jumpy). With a mouse wheel the position is eased, frame-rate independently.
let raf = 0, ey = scrollY, lastSy = scrollY, vel = 0, lastT = 0;
const lampEl = $('#lamp i'); let lampW = VW * 1.04, lampH = LVH + 120;
let lx = VW * .72, ly = VH * .2, ltx = lx, lty = ly, lampHeld = false, lampDrawn = '';
function placeLamp() {
  const s = `${lx.toFixed(1)},${ly.toFixed(1)}`;
  if (s === lampDrawn) return; lampDrawn = s;
  lampEl.style.transform = `translate3d(${(lx - lampW / 2).toFixed(1)}px,${(ly - lampH / 2).toFixed(1)}px,0) scale(2)`;
}
let page = -1, where = '', railY = 0, railCur = null, railOn = false;
function kick() { if (!raf) raf = requestAnimationFrame(frame); }
function write(a, v) {
  if (Math.abs(v - a.last) < .002 && !(v === 1 && a.last !== 1) && !(v === 0 && a.last !== 0)) return;
  a.last = v;
  if (a.kind === 'stroke') a.node.style.strokeDashoffset = (1 - sstep(v)).toFixed(4);
  else if (a.kind === 'hl') a.node.style.transform = `rotate(${a.rot.toFixed(2)}deg) scaleX(${v.toFixed(4)})`;
  else { a.node.style.clipPath = v >= 1 ? 'none' : `inset(-40% ${((1 - v) * 104).toFixed(2)}% -40% -8%)`; a.node.style.opacity = Math.min(1, v * 5).toFixed(3); }
}
function frame(t) {
  raf = 0;
  const dt = lastT ? Math.min(64, Math.max(1, t - lastT)) : 16.7; lastT = t;
  const sy = clamp(scrollY, 0, docEnd); let moving = false;      // iOS rubber band: never below 0 or past the end
  const direct = reduced || COARSE;
  vel += ((sy - lastSy) * (16.7 / dt) - vel) * ease(dt, 47); lastSy = sy;
  if (direct) ey = sy;
  else { ey += (sy - ey) * ease(dt, 61); if (Math.abs(sy - ey) < .4) ey = sy; else moving = true; }
  if (Math.abs(vel) > .05) moving = true; else vel = 0;

  // sheets slide onto the desk
  const W = wide();
  for (const s of sheets) {
    if (s._i === 0 || reduced) { if (s._tf !== '') { s.style.transform = ''; s._tf = ''; } continue; }
    const e = sstep(clamp((ey + vh - s._top) / (vh * .55)));
    const tf = e >= 1 ? '' : W ? `translate3d(0,${((1 - e) * 54).toFixed(1)}px,0) rotate(${((1 - e) * (s._i % 2 ? 1.5 : -1.5)).toFixed(3)}deg)` : `translate3d(0,${((1 - e) * 30).toFixed(1)}px,0)`;
    if (tf !== s._tf) { s.style.transform = tf; s._tf = tf; }
  }
  if (clip && !reduced) { const cr = clip._rot + clamp(vel * .12, -7, 7); if (Math.abs(cr - (clip._r || 0)) > .05) { clip.style.transform = `rotate(${cr.toFixed(2)}deg)`; clip._r = cr; } }

  // the marks
  const end = sstep(clamp((ey - (maxScroll - vh * .6)) / (vh * .6)));
  const since = t - introAt, intro = since < introLen;
  if (intro) moving = true;
  const k = ease(dt, 75);
  for (const a of anns) {
    let tgt;
    if (reduced) tgt = 1;
    else if (a.y < ey - vh * 1.2) tgt = 1;
    else if (a.y > ey + vh * 2.2) tgt = 0;
    else { const f = a.f + (1.5 - a.f) * end; tgt = clamp((ey + vh * f - a.y) / (vh * a.span) - a.delay); }
    if (intro && a.intro >= 0 && !reduced) tgt = Math.min(tgt, clamp((since - 350 - a.intro * 150) / 650));
    else if (!intro) a.intro = -1;
    if (a.cur !== tgt) {
      if (direct || Math.abs(a.y - ey) > vh * 2.4) a.cur = tgt;
      else { a.cur += (tgt - a.cur) * k; if (Math.abs(tgt - a.cur) < .004) a.cur = tgt; else moving = true; }
    }
    write(a, a.cur);
  }

  // running head, year rail
  const mid = ey + vh * .45;
  let pg = 0; for (const s of sheets) if (s._top <= mid) pg = s._i;
  let sec = secMarks[0]; for (const m of secMarks) if (m.y <= mid) sec = m;
  let yr = null;
  if (sec && sec.label.startsWith('\u00a72') && N) { yr = pubs[0].year; for (const p of pubs) if (p._y <= mid) yr = p.year; }
  if (pg !== page) { page = pg; $('#rhpage').textContent = String(pg + 1); }
  const w = sec ? sec.label + (yr ? ' \u00b7 ' + yr : '') : '';
  if (w !== where) { where = w; $('#rhwhere').textContent = w; }
  if ((yr != null) !== railOn) { railOn = yr != null; rail.classList.toggle('on', railOn); }
  if (yr != null && railH) {
    const ty = railPos(yr) * railH; railY += (ty - railY) * (reduced ? 1 : ease(dt, 75)); if (Math.abs(ty - railY) < .3) railY = ty; else moving = true;
    railAt.style.transform = `translate3d(0,${railY.toFixed(1)}px,0)`;
    if (railCur !== yr) { railCur = yr; $$('a', rail).forEach(a => a.classList.toggle('cur', +a.dataset.y === yr)); }
  }

  // the desk lamp: one pre-drawn gradient moved by transform (a small secondary glow, eased)
  if (!reduced) {
    if (!lampHeld) { const h = ease(dt, 825); ltx += (VW * .72 - ltx) * h; lty += (VH * .2 - lty) * h; }
    const tx = ltx, ty = lty - clamp(vel * 1.6, -90, 90), l = ease(dt, 177);
    lx += (tx - lx) * l; ly += (ty - ly) * l;
    if (Math.abs(tx - lx) > .6 || Math.abs(ty - ly) > .6) moving = true;
    placeLamp();
  }
  if (moving && !document.hidden) raf = requestAnimationFrame(frame); else lastT = 0;
}
addEventListener('scroll', kick, { passive: true });
addEventListener('pointermove', e => { ltx = e.clientX; lty = e.clientY; lampHeld = true; kick(); }, { passive: true });
addEventListener('pointerdown', e => { ltx = e.clientX; lty = e.clientY; lampHeld = true; kick(); }, { passive: true });
const letGo = e => { if (e.pointerType !== 'mouse') { lampHeld = false; kick(); } };
addEventListener('pointerup', letGo, { passive: true }); addEventListener('pointercancel', letGo, { passive: true });
document.addEventListener('pointerleave', () => { lampHeld = false; kick(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
RM.addEventListener && RM.addEventListener('change', () => { reduced = RM.matches; kick(); });

let rz = 0;
addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => {
  if (Math.abs(innerWidth - lastW) > 1) { readViewport(); lastW = VW; $('#readertxt').textContent = wide() ? `reader no. ${readerNo}. Try another` : 'new reader'; annotate(); }
  else if (!COARSE && Math.abs(innerHeight - VH) > 1) { readViewport(); measure(); kick(); }   // a desktop window made taller or shorter
  // a height-only change on a touch screen is the browser toolbar moving: ignored
}, 160); });
if ('ResizeObserver' in window) { let ro = 0; new ResizeObserver(() => { clearTimeout(ro); ro = setTimeout(() => { measure(); kick(); }, 140); }).observe(desk); }

/* ----------------------------------------------------------------- start */
lastW = VW;
const start = () => { newReader(true); if (location.hash.length > 1) { const t = document.getElementById(location.hash.slice(1)); if (t) t.scrollIntoView(); } };
if (document.fonts && document.fonts.ready) {
  // lay the marks out once the real fonts are in, or after a short wait
  let done = false, late = false; const go = () => { if (!done) { done = true; start(); } };
  Promise.all([document.fonts.load('600 20px Stix'), document.fonts.load('italic 400 16px Stix'), document.fonts.load('23px Hand'), document.fonts.ready]).then(() => { if (late) relayout(); else go(); }, go);
  setTimeout(() => { if (!done) { late = true; go(); } }, 1800);
} else start();
})();
