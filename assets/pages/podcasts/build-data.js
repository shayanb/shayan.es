// Podcasts: turns the site's YAML into what tuner.js reads. Runs in the browser, before tuner.js.
//
// podcasts.html hands over the raw data with Liquid:
//   window.SITE_DATA = { podcasts: _data/index/podcasts.yml, nonprofit: _data/index/nonprofit.yml }
// and this file makes from it:
//   window.PODCASTS       one object per episode: id, station, title, Persian title, season, links, picture
//   window.PODCAST_LINKS  the two station links, read from nonprofit.yml
//
// Adding an episode to podcasts.yml is all it takes: the page builds its stations, seasons, counts, presets
// and the dial from this. Only title is needed; every other field may be missing.
// A picture is looked up in img-manifest.js (YAML path -> small WebP copy in img/). A picture that is not
// there is not an error: the page then loads the YAML path itself from the site, and shows a drawn tile if
// there is no picture at all. Run _tools/make-thumbnails.py now and then to give new pictures a small copy.
(() => {
'use strict';
const DATA = window.SITE_DATA || {};
const MANIFEST = window.PODCAST_IMG || {};

const ARABIC = /[\u0600-\u06FF]/;
const text = v => (v == null ? '' : String(v).trim());
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const remote = s => /^https?:\/\//.test(s);
const isItem = p => !!p && typeof p === 'object' && !Array.isArray(p);
const pad = (n, len) => String(n).padStart(len, '0');

// '2025-05-20', a YAML date as Jekyll writes it, or anything else (then the item has no date)
function isoDate(v) {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(text(v));
  if (!m) return null;
  const y = +m[1], mo = +m[2], d = +m[3];
  return mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? `${pad(y, 4)}-${pad(mo, 2)}-${pad(d, 2)}` : null;
}

// the file name of a path, without its extension ("/img/episodes/S07E06.jpg" -> "S07E06")
function baseName(path) {
  const file = path.slice(path.lastIndexOf('/') + 1), dot = file.lastIndexOf('.');
  return dot > 0 && /[^.]/.test(file.slice(0, dot)) ? file.slice(0, dot) : file;
}

const items = Array.isArray(DATA.podcasts) ? DATA.podcasts : [];
const eps = [], seen = new Set();
items.forEach((p, n) => {
  if (!isItem(p) || !text(p.title)) { console.warn('podcasts.yml: item', n + 1, 'has no title, left out'); return; }
  const ch = text(p.channel);
  const code = text(p.episode_number);
  const m = /^S(\d+)E(\d+)$/i.exec(code);
  const station = ch === 'Shir Ya Khat Podcast' ? 'syk' : ch === 'C4 LIVE' ? 'c4' : 'guest';
  let title = text(p.title), fa = null;
  const parts = title.split(' | ').map(s => s.trim());
  if (parts.length > 1 && ARABIC.test(parts[parts.length - 1])) {        // "English | فارسی"
    title = parts.slice(0, -1).join(' | '); fa = parts[parts.length - 1];
  }
  const thumb = text(p.thumbnail);
  // the id comes from the picture's file name when there is one, else from the code and the title
  const base = thumb ? slug(baseName(thumb)) : '';
  let eid = 'ep-' + (base || slug(code + ' ' + title) || 'item');
  if (seen.has(eid)) eid += '-' + (n + 1);
  seen.add(eid);
  const e = { id: eid, st: station, t: title };
  if (ch) e.ch = ch;
  if (text(p.channel_url)) e.chUrl = text(p.channel_url);
  if (code) e.code = code;
  if (text(p.description)) e.d = text(p.description);
  const date = isoDate(p.date);
  if (date) e.date = date;
  if (thumb) {
    e.thumb = thumb.startsWith('/') || remote(thumb) ? thumb : '/' + thumb;
    const made = remote(thumb) ? null : MANIFEST[e.thumb];               // [file in img/, width, height]
    if (Array.isArray(made) && made[0]) { e.img = 'img/' + made[0]; e.w = made[1]; e.h = made[2]; }
  }
  if (fa) e.fa = fa;
  if (m) { e.season = parseInt(m[1], 10); e.ep = parseInt(m[2], 10); }
  [['youtube_link', 'yt'], ['spotify_link', 'sp'], ['apple_podcast', 'ap'], ['soundcloud', 'sc']].forEach(([k, short]) => {
    if (text(p[k])) e[short] = text(p[k]);
  });
  eps.push(e);
});

// the two station links come from nonprofit.yml when it is there (tuner.js has the same two as a fallback)
const links = {};
try {
  (Array.isArray(DATA.nonprofit) ? DATA.nonprofit : []).forEach(o => {
    const name = text(o.name), link = text(o.link);
    if (!link) return;
    if (name === 'Shir Ya Khat') links.syk = link;
    else if (name.includes('Certified Ethereum Professional')) links.cep = link;
  });
} catch (_) {}

window.PODCASTS = eps;
window.PODCAST_LINKS = links;
})();
