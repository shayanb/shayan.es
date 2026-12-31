// Experience ("Lines"): turns the site's YAML into the shape lines.js draws.
// The page file (career.html) hands the raw YAML over as window.SITE_DATA:
//   careers, education, nonprofit, skills   (the files in _data/index/)
//   counts { audits, publications, lectures, cve }   (how many entries each of those files has)
// Add a job to careers.yml (or a role to nonprofit.yml, a degree to education.yml) and the map
// gives it a station, a track and a plate. Only the fields the page shows are kept.
// Defines window.EXP = { stations, skills, change }.
'use strict';
(() => {
const RAW = window.SITE_DATA || {};
const PAGE = window.PAGE || {};
const SITE = PAGE.site || '';                       // the site's baseurl
const ASSETS = PAGE.assets || '';                   // this page's folder, assets/pages/experience/
const MANIFEST = window.IMG_MANIFEST || {};         // YAML image path -> optimised copy in img/ (img-manifest.js)

const isMap = v => v !== null && typeof v === 'object' && !Array.isArray(v);
// "has a value" the way the YAML reads: empty text, 0, an empty list and a missing key all count as no
const has = v => !(v == null || v === false || v === 0 || v === '' || (Array.isArray(v) && !v.length) || (isMap(v) && !Object.keys(v).length));
const items = v => Array.isArray(v) ? v.filter(isMap) : [];
const txt = v => v == null ? '' : String(v).trim();
const escAttr = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#x27;');

function clean(v) {
  // Keep links and line breaks, drop every other tag, tidy typewriter dashes.
  if (!has(v)) return '';
  let t = String(v);
  t = t.replace(/<a\s+[^>]*href=['"]([^'"]+)['"][^>]*>/g, (m, href) => `<a href="${escAttr(href)}" target="_blank" rel="noopener">`);
  t = t.replace(/<br\s*\/?>/g, '<br>');
  t = t.replace(/<(?!\/?a[ >]|br>)[^>]+>/g, '');
  t = t.split(' -- ').join(' \u2013 ');
  return t.trim();
}

function years(v) {
  // '2018 - 2021' -> [2018, 2021, '2021']; 'Present' or an 'Until Now' icon -> now; a 'Paused' icon -> paused.
  // A single year ('2019') is a one-year stop. No year at all -> null (the item is skipped).
  const d = txt(v), at = d.indexOf(' - ');
  const a = at < 0 ? d : d.slice(0, at), sep = at >= 0, b = at < 0 ? '' : d.slice(at + 3);
  const m0 = /\d{4}/.exec(a);
  if (!m0) return null;
  const start = parseInt(m0[0], 10);
  const m = /\d{4}/.exec(b);
  if (m) return [start, Math.max(start, parseInt(m[0], 10)), m[0]];
  if (/paused/i.test(b)) return [start, null, 'paused'];
  if (!sep) return [start, start + 1, String(start)];
  return [start, null, 'now'];          // "Present" or the "Until Now" clock icon
}

const slug = t => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

function logo(v) {
  // The logo is looked up by the path in the YAML. If an optimised copy is listed in img-manifest.js it is
  // used, otherwise the page loads the repo image itself, so a new logo works at once.
  const path = txt(v);
  if (!path) return null;
  if (Object.prototype.hasOwnProperty.call(MANIFEST, path)) return ASSETS + 'img/' + MANIFEST[path];
  return path.startsWith('/') ? SITE + path : path;
}

const strs = v => Array.isArray(v) ? v.map(txt).filter(Boolean) : [];

const LINES = ['work', 'academia', 'community'];
const ORDER = ['id', 'line', 'title', 'sub', 'org', 'role', 'link', 'frm', 'to', 'toLabel', 'dept', 'thesis', 'thesisLink', 'logo', 'desc', 'tech', 'ach'];
const stations = [];
function add(src, line, f) {
  const y = years(src.date);
  if (!y || !txt(src.name)) return;                 // no year or no name: skipped
  const want = txt(src.line).toLowerCase();         // optional `line:` field moves an entry to another line
  const all = Object.assign({ id: slug(txt(src.name) + '-' + y[0]), line: LINES.includes(want) ? want : line, frm: y[0], to: y[1], toLabel: y[2] }, f);
  const st = {};
  for (const k of ORDER) {
    if (!(k in all)) continue;
    const val = all[k];
    if (k === 'to' || !(val == null || val === '' || (Array.isArray(val) && !val.length))) st[k] = val;
  }
  stations.push(st);
}

for (const c of items(RAW.careers)) {
  const name = txt(c.name), job = txt(c.job);
  const academic = job.includes('Professor');       // a professorship rides the Academia line unless `line:` says otherwise
  add(c, academic ? 'academia' : 'work', {
    title: academic ? (job || name) : name, sub: academic ? name : job, org: name, role: job, link: txt(c.link),
    logo: logo(c.logo), desc: clean(c.description), tech: strs(c.technologies), ach: strs(c.achievements) });
}
for (const e of items(RAW.education)) {
  const uni = txt(has(e.University) ? e.University : e.university);
  add(e, 'academia', { title: txt(e.name), sub: uni, org: uni, role: txt(e.name), link: txt(e.link),
    dept: txt(e.department), thesis: clean(e.descr), thesisLink: txt(e.descr_link), tech: [], ach: [] });
}
for (const n of items(RAW.nonprofit)) {
  add(n, 'community', { title: txt(n.name), sub: txt(n.job), org: txt(n.name), role: txt(n.job), link: txt(n.link), tech: [], ach: [] });
}

function score(v) {
  const n = typeof v === 'number' ? v : typeof v === 'boolean' ? +v : (typeof v === 'string' && v.trim() !== '') ? Number(v.trim()) : NaN;
  return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.trunc(n))) : null;
}
const sk = isMap(RAW.skills) ? RAW.skills.skills : RAW.skills;
const counts = isMap(RAW.counts) ? RAW.counts : {};
const count = k => parseInt(counts[k], 10) || 0;

window.EXP = {
  stations,
  skills: items(sk).filter(x => txt(x.name) && score(x.score) !== null).map(x => ({ name: txt(x.name), score: score(x.score) })),
  change: [
    { label: 'Security audits', count: count('audits'), href: SITE + '/audits/' },
    { label: 'Publications', count: count('publications'), href: SITE + '/scholar/' },
    { label: 'Talks', count: count('lectures'), href: SITE + '/talks/' },
    { label: 'CVE', count: count('cve'), href: SITE + '/audits/#cve' },
  ],
};
})();
