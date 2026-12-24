// Talks ("On tour"): turns the site's YAML into the shape tour.js draws.
// The page file (talks.html) hands the raw YAML over as window.SITE_DATA:
//   lectures, hackathons, conferences   (the files in _data/index/)
//   counts { podcasts }                 (how many entries podcasts.yml has)
// Add a talk to lectures.yml (or a hackathon, or a conference) and the page lists it, counts it,
// gives it a filter key and lights it. Only the fields the page shows are kept.
// Defines window.TOUR = { talks, jams, crowd, podcasts }.
'use strict';
(() => {
const RAW = window.SITE_DATA || {};
const PAGE = window.PAGE || {};
const SITE = PAGE.site || '';                       // the site's baseurl
const ASSETS = PAGE.assets || '';                   // this page's folder, assets/pages/talks/
const MANIFEST = window.IMG_MANIFEST || {};         // site image path -> optimised copy in img/ (img-manifest.js)
const MONTHS = 'january february march april may june july august september october november december'.split(' ');

const isMap = v => v !== null && typeof v === 'object' && !Array.isArray(v);
// "has a value" the way the YAML reads: empty text, 0, an empty list and a missing key all count as no
const has = v => !(v == null || v === false || v === 0 || v === '' || (Array.isArray(v) && !v.length) || (isMap(v) && !Object.keys(v).length));
const load = v => Array.isArray(v) ? v.filter(isMap) : [];
const items = v => load(v).filter(x => has(x.name));
const clean = v => (v == null ? '' : String(v)).replace(/\s+/g, ' ').trim();
const year = v => { const m = /\d{4}/.exec(clean(v)); return m ? parseInt(m[0], 10) : 0; };
const strs = v => Array.isArray(v) ? v.map(clean).filter(Boolean) : (clean(v) ? [clean(v)] : []);

function flag(v) {
  // The flag is looked up by the code in the YAML (the site keeps /img/flags/<CODE>.png). An optimised copy
  // listed in img-manifest.js is used when there is one, otherwise the page loads the site's image itself.
  // Returns [code, src]; an empty src means the optimised copy at its usual name, img/flags/<CODE>.webp.
  const code = clean(v).toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return ['', ''];
  const path = '/img/flags/' + code + '.png';
  if (!Object.prototype.hasOwnProperty.call(MANIFEST, path)) return [code, SITE + path];
  return [code, MANIFEST[path] === 'flags/' + code + '.webp' ? '' : ASSETS + 'img/' + MANIFEST[path]];
}

let talks = [];
for (const l of items(RAW.lectures)) {
  const [code, src] = flag(l.flag);
  const t = { name: clean(l.name), place: clean(l.location).replace(/\.+$/, ''), flag: code, type: clean(l.type).toLowerCase() || 'talk', year: year(l.year) };
  if (src) t.flagSrc = src;
  if (has(l.descr)) t.descr = clean(l.descr);
  for (const k of ['website', 'youtube', 'slides', 'github', 'paper']) if (has(l[k])) t[k] = clean(l[k]);
  if (has(l.local_video)) t.video = (clean(l.local_video).startsWith('/') ? SITE : '') + clean(l.local_video);
  if (!t.year) continue;                            // a talk without a year is left out
  talks.push(t);
}
talks.sort((a, b) => b.year - a.year);              // stable: keeps the data's order inside a year

const jams = [], seen = new Set();
for (const h of items(RAW.hackathons)) {
  const date = clean(h.date);
  const key = JSON.stringify([clean(h.name), date]);
  if (seen.has(key)) continue;                      // the data lists one hackathon twice
  seen.add(key);
  const low = date.toLowerCase(), mon = Math.max(0, MONTHS.findIndex(m => low.includes(m)));
  const j = { name: clean(h.name), date, sort: year(date) * 12 + mon, place: clean(h.location), role: clean(h.role).toLowerCase() || 'hacker' };
  if (has(h.project_name)) j.project = clean(h.project_name);
  if (has(h.project_link)) j.link = clean(h.project_link);
  if (strs(h.tech_stack).length) j.stack = strs(h.tech_stack);
  if (strs(h.awards).length) j.awards = strs(h.awards);
  if (has(h.description)) j.descr = clean(h.description);
  jams.push(j);
}
jams.sort((a, b) => b.sort - a.sort);

const crowd = [];
for (const c of items(RAW.conferences)) {
  if (!year(c.date)) continue;                      // a conference without a year is left out
  crowd.push({ name: clean(c.name), year: year(c.date), place: clean(c.location), link: clean(c.link) });
}
crowd.sort((a, b) => b.year - a.year);

const counts = isMap(RAW.counts) ? RAW.counts : {};
window.TOUR = { talks, jams, crowd, podcasts: parseInt(counts.podcasts, 10) || 0 };
})();
