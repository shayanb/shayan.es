// Builds window.ART for the Art page ("Walkthrough") in the browser, from the site's own YAML.
// The page file hands over _data/index/art.yml as window.SITE_DATA.art; add an item there and the page shows it.
//
// Every list in art.yml becomes a room, every item a work, every path under image/images a photo.
// A photo is looked up by its YAML path in img-manifest.js (the small WebP copies in img/, made by _tools/make-images.py).
// If it has no copy yet, the page uses the image itself from the site, at the path the YAML gives.
// Optional fields may be missing; an item with no image gets a title card on the page.
(() => {
'use strict';
const PAGE = window.PAGE || {}, SITE = PAGE.site || '', ASSETS = PAGE.assets || '';
const art = (window.SITE_DATA && window.SITE_DATA.art) || {};
const COPIES = window.ART_IMG || {};

const isList = Array.isArray;
const isMap = v => v !== null && typeof v === 'object' && !isList(v);
// empty in the YAML sense: nothing, false, 0, '', [] or {}
const has = v => !(v == null || v === false || v === 0 || v === '' || (isList(v) && !v.length) || (isMap(v) && !Object.keys(v).length));
const str = v => v === true ? 'True' : v === false ? 'False' : String(v);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined;

function slug(s) { return str(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }

// &amp; and friends -> the characters, by the browser's own reading of HTML text
const box = document.createElement('textarea');
function unescape(t) { if (t.indexOf('&') < 0) return t; box.innerHTML = t; return box.textContent; }
const untag = t => t.replace(/<[^>]+>/g, '');

// Description HTML -> paragraphs of segments. Only <br> and <a href> are understood;
// anything else is dropped as a tag and kept as text. Two <br> in a row start a new paragraph.
function rich(s) {
  s = str(has(s) ? s : '').replace(/\s+/g, ' ').trim();
  const paras = []; let cur = [], pos = 0, m;
  const tok = /<br\s*\/?>(?:\s*<br\s*\/?>)+|<br\s*\/?>|<a\s+[^>]*href=['"]([^'"]+)['"][^>]*>(.*?)<\/a>|<[^>]+>/gi;
  const text = t => { t = unescape(t); if (t) cur.push({ t }); };
  while ((m = tok.exec(s))) {
    text(s.slice(pos, m.index)); pos = m.index + m[0].length;
    const g = m[0].toLowerCase();
    if (g.startsWith('<br')) {
      if (g.split('<br').length - 1 > 1) { if (cur.length) paras.push(cur); cur = []; }
      else cur.push({ br: 1 });
    } else if (m[1]) {
      let href = m[1].trim();
      const local = href.startsWith('/');          // a link into this site: it gets the site's base address
      if (local) href = SITE + href;
      if (local || /^https?:\/\//.test(href)) cur.push({ a: href, t: unescape(untag(m[2])).trim() });
      else text(untag(m[2]));
    }
  }
  text(s.slice(pos));
  if (cur.length) paras.push(cur);
  const out = [];
  for (let p of paras) {
    while (p.length && 'br' in p[0]) p.shift();
    while (p.length && 'br' in p[p.length - 1]) p.pop();
    if (p.length && 't' in p[0] && !('a' in p[0])) p[0].t = p[0].t.trimStart();
    if (p.length && 't' in p[p.length - 1] && !('a' in p[p.length - 1])) p[p.length - 1].t = p[p.length - 1].t.trimEnd();
    p = p.filter(x => 'br' in x || x.t);
    if (p.length) out.push(p);
  }
  return out;
}

// video_url -> what the page needs: a link to watch, and for YouTube the id for the privacy-friendly player.
function video(url) {
  url = str(has(url) ? url : '').trim();
  if (!/^https?:\/\//.test(url)) return {};
  const m = /(?:youtube(?:-nocookie)?\.com\/(?:embed\/|shorts\/|watch\?(?:.*&)?v=)|youtu\.be\/)([\w-]{6,})/.exec(url);
  if (m) return { yt: m[1], watch: 'https://www.youtube.com/watch?v=' + m[1] };
  return { watch: url };
}

// One YAML image path -> {o, s, l, w, h} when the WebP copies are listed in img-manifest.js,
// else {o, u}: the image itself, from the site (its size is then unknown and the page uses a 4:3 box).
function photo(src) {
  src = str(src).trim();
  if (!src) return null;
  const out = { o: src }, c = own(COPIES, src);
  if (c && c.s && c.l) {
    out.s = ASSETS + 'img/' + c.s; out.l = ASSETS + 'img/' + c.l;
    if (c.w && c.h) { out.w = c.w; out.h = c.h; }
  } else out.u = /^https?:\/\//.test(src) ? src : SITE + '/' + src.replace(/^\/+/, '');
  return out;
}

// The four rooms the page was designed with. Any other list in art.yml still gets a room (framed pieces), named after its key.
const KNOWN = [['video', 'projection', 'Video art'], ['physical', 'white-room', 'Physical art'], ['swag', 'vitrine', 'Swag'], ['sticker', 'print-room', 'Stickers']];
const plan = KNOWN.filter(k => isList(own(art, k[0])));
for (const key of Object.keys(isMap(art) ? art : {})) {
  if (isList(art[key]) && !KNOWN.some(k => k[0] === key)) {
    const name = key.replace(/_/g, ' ').replace(/-/g, ' ');
    plan.push([key, 'white-room', name.charAt(0).toUpperCase() + name.slice(1).toLowerCase()]);
  }
}

const data = { rooms: [] }, seen = new Set(), usedIds = new Set();
for (const [key, kind, name] of plan) {
  const works = [];
  for (const it of art[key] || []) {
    if (!isMap(it) || !str(has(it.title) ? it.title : '').trim()) { console.warn('art.yml: skipped an item without a title in', key); continue; }
    const title = str(it.title).trim(), base = slug(title) || 'work';
    let wid = base, n = 2;
    while (usedIds.has(wid)) { wid = base + '-' + n; n += 1; }
    usedIds.add(wid);
    let srcs = has(it.images) ? it.images : has(it.image) ? it.image : [];
    if (typeof srcs === 'string') srcs = [srcs];
    if (!isList(srcs)) srcs = [];
    const w = { id: wid, title };
    if (has(it.year)) w.year = it.year;
    w.descr = rich(it.description);
    w.photos = srcs.filter(has).map(photo).filter(Boolean);
    for (const f of ['medium', 'dimensions', 'duration', 'event', 'category', 'type']) if (has(it[f])) w[f] = str(it[f]);
    let tags = has(it.tags) ? it.tags : [];
    if (typeof tags === 'string') tags = [tags];
    tags = isList(tags) ? tags.map(str) : [];
    if (has(it.tag) && !tags.includes(str(it.tag))) tags.unshift(str(it.tag));
    if (tags.length) w.tags = tags;
    Object.assign(w, video(it.video_url));
    works.push(w);
  }
  const rid = !seen.has(kind) ? kind : slug(key) || kind;
  seen.add(kind);
  data.rooms.push({ key, id: rid, kind, name, works });
}

window.ART = data;
})();
