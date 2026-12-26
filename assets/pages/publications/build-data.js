// Publications ("Marginalia"): turns the site's YAML into the shape paper.js draws.
// The page file (publications.html) hands the raw YAML over as window.SITE_DATA:
//   publications, education, awards, reviews, careers  (the files in _data/index/)
//   owner      { orcid, google_scholar } from _config.yml
//   scholar    _data/scholar.yml: the citation count, typed in by hand
// Add an item to the YAML and the page shows it; nothing here needs to change.
// Defines window.PAPER = { pubs, edu, awards, reviews, post, scholar, me, orcid }.
'use strict';
(() => {
const RAW = window.SITE_DATA || {};
const SITE = (window.PAGE && window.PAGE.site) || '';   // the site's baseurl

const list = v => Array.isArray(v) ? v : [];
const isMap = v => v !== null && typeof v === 'object' && !Array.isArray(v);
// "has a value" the way the YAML reads: empty text, 0, an empty list and a missing key all count as no
const has = v => !(v == null || v === false || v === 0 || v === '' || (Array.isArray(v) && !v.length) || (isMap(v) && !Object.keys(v).length));
const s = v => v == null ? '' : String(v);

// HTML entities are decoded by the browser's own parser (a textarea never runs or loads anything)
const box = document.createElement('textarea');
const unescape = t => { if (t.indexOf('&') < 0) return t; box.innerHTML = t; return box.value; };
const strip = v => unescape(s(v).replace(/<[^>]+>/g, '')).trim();
const dates = v => s(v).replace(/\s+/g, ' ').trim().split(' - ').join('\u2013');

function venue(v) {
  // "<a href='url'>Name</a> tail"  ->  name, url, tail
  const m = /^\s*<a href=['"]([^'"]+)['"][^>]*>([\s\S]*?)<\/a>([\s\S]*)$/.exec(s(v));
  if (m) return { name: strip(m[2]), url: m[1], tail: strip(m[3]).replace(/^[,\-. ]+/, '').replace(/[. ]+$/, '') };
  return { name: strip(v).replace(/[. ]+$/, ''), url: '', tail: '' };
}
const year = v => { const m = /\d{4}/.exec(s(v)); return m ? parseInt(m[0], 10) : 0; };

// A place is noted only when the item says it: an optional `place:` field wins,
// otherwise one of these known places has to appear in the venue string itself.
const PLACES = ['St. Kitts', 'Malta', 'London, UK', 'San Diego, USA', 'Toulouse, France'];

// `authors:` is a list in the order printed on the paper; one comma-separated line works too
const names = v => (Array.isArray(v) ? v : s(v).split(',')).map(strip).filter(Boolean);

const pubs = [];
for (const p of list(RAW.publications)) {
  if (!isMap(p) || !has(p.name)) continue;
  const v = venue(p.published);
  const raw = strip(p.published);
  const place = s(p.place).trim() || PLACES.find(x => raw.includes(x)) || '';
  const kind = raw.includes('PhD Dissertation') ? 'PhD dissertation' : (raw.startsWith('Thesis') ? 'Master\'s thesis' : '');
  const links = [];
  if (has(p.local_pdf)) links.push(['PDF', s(p.local_pdf).startsWith('/') ? SITE + s(p.local_pdf) : s(p.local_pdf)]);
  if (has(p.paper)) links.push(['Paper', s(p.paper)]);
  if (has(p.slides)) links.push(['Slides', s(p.slides)]);
  if (has(p.youtube)) links.push(['Video', s(p.youtube)]);
  if (has(p.github)) links.push(['Code', s(p.github)]);
  pubs.push({
    title: strip(p.name).replace(/\.+$/, ''), year: year(p.year), venue: v, place, kind, authors: names(p.authors),
    abstract: strip(p.descr), keywords: s(p.keywords).split(',').map(k => k.trim()).filter(Boolean),
    links, media: list(p.media).filter(m => isMap(m) && has(m.name) && has(m.link)).map(m => [s(m.name), s(m.link)]),
  });
}
pubs.sort((a, b) => b.year - a.year);   // stable: keeps the file's order inside a year

const edu = list(RAW.education).filter(e => isMap(e) && has(e.name)).map(e => ({
  degree: s(e.name), school: s(has(e.University) ? e.University : e.university), dept: s(e.department), link: s(e.link),
  date: dates(e.date), descr: s(e.descr), descr_link: s(e.descr_link) }));

const awards = list(RAW.awards).filter(a => isMap(a) && has(a.name)).map(a => ({
  name: s(a.name), issuer: s(a.issuer), date: dates(a.date), institution: s(a.institution),
  descr: s(a.description).split('`').join('"'), link: s(a.link) }));

const reviews = list(RAW.reviews).filter(r => isMap(r) && has(r.name)).map(r => ({
  name: s(r.name), link: s(r.link), date: dates(r.date), role: s(r.job).trim() }));

const careers = list(RAW.careers).filter(c => isMap(c) && has(c.name));
const c0 = careers.length ? careers[0] : null;   // the first entry of careers.yml is the current post

// The citation figure is `citations:` in _data/scholar.yml. It reads as Google Scholar's count and links to the
// Google Scholar profile unless that file also gives a `source` and a `source_url`.
// The ORCID and Google Scholar ids are under `owner:` in _config.yml.
const owner = isMap(RAW.owner) ? RAW.owner : {};
const sch = isMap(RAW.scholar) ? RAW.scholar : {};
const cites = parseInt(s(sch.citations).replace(/,/g, ''), 10) || 0;
const citeUrl = /^https?:\/\//.test(s(sch.source_url).trim()) ? s(sch.source_url).trim() : 'https://scholar.google.com/citations?user=' + s(owner.google_scholar);

window.PAPER = {
  pubs, edu, awards, reviews,
  post: c0 ? { job: s(c0.job), org: s(c0.name), link: s(c0.link), date: s(c0.date) } : null,
  scholar: { citations: cites, url: citeUrl, source: strip(sch.source) || 'Google Scholar' },
  me: 'Shayan Eskandari',
  orcid: s(owner.orcid),
};
})();
