// Turns the site's own YAML into the list the Apps page draws. Runs in the browser, before app.js.
//
// In:   window.SITE_DATA.apps   _data/index/apps.yml, handed over as it is by apps.html
//       window.APPS_IMG         img-manifest.js: YAML picture path -> its small WebP copy (optional per picture)
//       window.PAGE             { assets: this page's folder, site: the site's base address }
// Out:  window.APPS             one entry per app, in the order they launch
//
// Adding an app is adding an entry to apps.yml. Nothing on the page names an app.
// Order on the page: featured first, then by year, newest first. The file's own order breaks ties, and an entry
// without a year sorts as if it had the year of the entry before it in the file, so it stays where it was put.
// Pictures: /img/apps/foo-logo.png in the YAML is looked up in the manifest and loaded as img/foo-logo.webp from
// this page's folder. When it has no small copy the page loads the picture itself from the site, at the YAML path.
'use strict';
(function () {
  const PAGE = window.PAGE || {}, ASSETS = PAGE.assets || '', SITE = PAGE.site || '';
  const MANIFEST = window.APPS_IMG || {};
  const raw = (window.SITE_DATA || {}).apps;

  const isMap = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const isStr = v => typeof v === 'string';
  // what the YAML means by "set": empty text, an empty list, 0 and no value at all count as not set
  const set = v => !(v == null || v === false || v === 0 || v === '' || (Array.isArray(v) && !v.length) || (isMap(v) && !Object.keys(v).length));
  const text = v => v === true ? 'True' : v === false ? 'False' : v == null ? 'None' : String(v);
  const http = s => /^https?:\/\//.test(s);

  const apps = (Array.isArray(raw) ? raw : []).filter(isMap);

  const slug = s => text(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'app';

  // Some short descriptions end in emoji, and a field may hold HTML; the page shows plain words only.
  const EMOJI = /[\u{1F000}-\u{1FAFF}\u2190-\u21FF\u2600-\u27BF\uFE0F\u200D]+/gu;
  const TAG = /<[^>]+>/g;
  const clean = s => (set(s) ? text(s) : '').replace(TAG, ' ').replace(EMOJI, '').replace(/\s+/g, ' ').trim();

  function yearOf(a) {
    const m = /^[+-]?\d+$/.exec(text(a.year).trim().slice(0, 4).trim());
    return m ? parseInt(m[0], 10) : null;
  }

  // Returns { src, src0?, w?, h?, solid? } for one YAML picture path.
  function picture(path) {
    const remote = http(path) ? path : SITE + '/' + path.replace(/^\/+/, '');
    const small = Object.prototype.hasOwnProperty.call(MANIFEST, path) ? MANIFEST[path] : null;
    if (!small || !small.f) return { src: remote };                 // no small copy: the page asks the site for the picture
    const got = { src: ASSETS + 'img/' + small.f, src0: remote };
    if (small.w && small.h) { got.w = small.w; got.h = small.h; }
    if (typeof small.solid === 'boolean') got.solid = small.solid;
    return got;
  }

  // order: featured first, then newest; an entry without a year borrows its neighbour's for sorting only
  const years = apps.map(yearOf), sortYear = [];
  let last = null;
  years.forEach(y => { if (y !== null) last = y; sortYear.push(last); });
  let nxt = null;
  for (let i = apps.length - 1; i >= 0; i--) {                     // entries before the first dated one borrow the next
    if (sortYear[i] === null) sortYear[i] = nxt !== null ? nxt : 0;
    else nxt = sortYear[i];
  }
  const order = apps.map((_, i) => i).sort((i, j) =>
    (set(apps[i].featured) ? 0 : 1) - (set(apps[j].featured) ? 0 : 1) || sortYear[j] - sortYear[i] || i - j);

  const out = [], seen = {};
  order.forEach(i => {
    const a = apps[i], name = clean(a.name);
    if (!name) return;                                             // an entry without a name is skipped
    let s = slug(name); seen[s] = (seen[s] || 0) + 1;
    if (seen[s] > 1) s += '-' + seen[s];
    let tags = set(a.tags) ? a.tags : [];
    if (!Array.isArray(tags)) tags = [tags];
    const item = { slug: s, name: name, platform: clean(a.platform), featured: set(a.featured), tags: tags.map(clean).filter(Boolean) };
    if (years[i] !== null) item.year = years[i];
    const short = clean(a.short_description); let long = clean(a.description);
    if (short && long.startsWith(short)) long = long.slice(short.length).trim();   // one app repeats its short line at the start of the long one
    item.short = short; item.long = long;
    ['website', 'github'].forEach(k => { const v = a[k]; if (isStr(v) && http(v.trim())) item[k] = v.trim(); });
    const links = [];
    (Array.isArray(a.links) ? a.links : []).forEach(l => {
      if (!isMap(l)) return;
      const href = (set(l.link) ? text(l.link) : set(l.url) ? text(l.url) : '').trim(), label = clean(set(l.name) ? l.name : l.title);
      if (http(href) && label) links.push({ name: label, link: href });
    });
    if (links.length) item.links = links;
    const logo = a.logo;
    if (isStr(logo) && logo.trim() && logo.indexOf('placeholder') < 0) {
      const p = picture(logo.trim());
      item.logo = p.src;
      if ('src0' in p) item.logo0 = p.src0;
      if ('solid' in p) item.solid = p.solid;
    }
    const shots = [];
    (Array.isArray(a.screenshots) ? a.screenshots : []).forEach(sh => {
      if (!isStr(sh) || !sh.trim()) return;
      const p = picture(sh.trim()); delete p.solid;
      shots.push(p);
    });
    item.shots = shots;
    out.push(item);
  });

  window.APPS = out;
})();
