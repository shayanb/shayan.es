// Projects: turns the site's own YAML (_data/index/projects.yml, handed over by projects.html as
// window.SITE_DATA.projects) into window.PROJECTS, the list the rest of the page draws from.
//
// Add a project to projects.yml and it is on the page: in the register (file order), as a sheet, and in every count.
// Every field but `name` is optional.
//   priority   a number; the sheets come out lowest first. Projects without one come last, in file order.
//   schematic  pins the sheet's drawing (mesh, layers, pipeline, chain, device, grid, chart, module)
//              instead of the keyword guess.
// Pictures: logo and screenshots are looked up in img-manifest.js (small WebP copies in img/, made by
// _tools/make-images.py). A picture that is not listed there is loaded from its YAML path on the site.
'use strict';
(function () {
  const PAGE = window.PAGE || { assets: '', site: '' };
  const projects = (window.SITE_DATA && window.SITE_DATA.projects) || [];
  const M = window.PROJECTS_IMG || {};
  const LOGOS = M.logos || {}, SHOTS = M.shots || {};
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const IMG = PAGE.assets + 'img/';

  // a YAML value as text: '' for nothing
  const str = v => (v === null || v === undefined || v === false || v === '' || v === 0) ? '' : String(v);

  // "MoaV (Mother of All VPNs)" -> moav ; "Legions - Ethereum/EVM ..." -> legions
  function slug(name) {
    const head = name.split(/\s+-\s+|\s*\(/)[0];
    const s = head.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return s.split('-').slice(0, 4).join('-') || 'project';
  }

  // "MoaV (Mother of All VPNs)" -> ["MoaV", "Mother of All VPNs"] ; "Legions - Ethereum ..." -> ["Legions", "Ethereum ..."]
  function splitName(name) {
    const m = name.match(/^(.*?)\s*\((.*)\)\s*$/);
    if (m) return [m[1], m[2]];
    const i = name.indexOf(' - ');
    if (i >= 0) return [name.slice(0, i), name.slice(i + 3)];
    return [name, ''];
  }

  // a whole number, or null
  function num(v) {
    if (typeof v === 'number' && isFinite(v)) return Math.trunc(v);
    if (typeof v === 'string' && /^\s*[+-]?\d+\s*$/.test(v)) return parseInt(v, 10);
    return null;
  }

  // the place in the scroll: any number, or null
  function rankOf(v) {
    if (typeof v === 'number' && isFinite(v)) return v;
    if (typeof v === 'string' && v.trim() !== '' && isFinite(Number(v))) return Number(v);
    return null;
  }

  const out = [], ranks = [], seen = {};
  projects.forEach(function (p) {
    if (!p || typeof p !== 'object' || Array.isArray(p) || !str(p.name).trim()) return;       // an entry without a name is skipped
    const name = String(p.name).trim();
    let sid = slug(name);
    while (seen[sid]) sid += '-2';
    seen[sid] = true;
    const tn = splitName(name);
    const item = {
      id: sid, no: out.length + 1, sheet: 0, name: name, title: tn[0], sub: tn[1],
      descr: str(p.descr), status: str(p.status),
      year: num(p.year), start: num(p.start_year), end: num(p.end_year),
      github: str(p.github), website: str(p.website),
      media: (Array.isArray(p.media) ? p.media : []).filter(m => m && typeof m === 'object' && str(m.link))
        .map(m => ({ name: str(m.name) || str(m.link), link: str(m.link) })),
      logo: null, shots: [],
    };
    if (str(p.schematic)) item.schematic = str(p.schematic);
    // images: `src` is always the path as the YAML has it; `img`/`full`/`thumb` are the optimised copies, when listed
    if (str(p.logo)) {
      const src = str(p.logo);
      item.logo = { src: src };
      if (has(LOGOS, src)) { item.logo.img = IMG + LOGOS[src].img; if (LOGOS[src].dark) item.logo.dark = true; }
    }
    (Array.isArray(p.screenshots) ? p.screenshots : []).forEach(function (s) {
      s = str(s);
      if (!s || /\.(webm|mp4|mov)$/i.test(s)) return;                 // the sheet shows stills only
      const shot = { src: s };
      if (has(SHOTS, s)) { const c = SHOTS[s]; shot.full = IMG + c.full; shot.thumb = IMG + c.thumb; shot.w = c.w; shot.h = c.h; }
      item.shots.push(shot);
    });
    ranks.push(rankOf(p.priority));
    out.push(item);
  });

  // sheet numbers: by priority, projects without one after, file order inside ties
  const order = out.map((_, j) => j).sort((a, b) =>
    ((ranks[a] === null) - (ranks[b] === null)) || ((ranks[a] || 0) - (ranks[b] || 0)) || (a - b));
  order.forEach((j, n) => { out[j].sheet = n + 1; });

  // Listed in YAML order (the register). "sheet" is the place in the scroll, by importance.
  window.PROJECTS = out;
})();
