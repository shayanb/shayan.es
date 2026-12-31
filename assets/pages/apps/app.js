// Inside: the apps page. Scroll opens the laptop, falls into its screen, and launches the apps one by one.
// Everything follows window.scrollY; the page itself scrolls natively and nothing is ever prevented.
// Every app comes from window.APPS, which build-data.js makes from apps.yml. Nothing below names an app.
'use strict';
(function () {
  const APPS = window.APPS || [], N = APPS.length;
  const $ = (s, r) => (r || document).querySelector(s);
  const root = document.documentElement, body = document.body;
  const clamp = (v, a, b) => Math.min(b === undefined ? 1 : b, Math.max(a === undefined ? 0 : a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const E = {
    io: t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
    out: t => 1 - Math.pow(1 - t, 3),
    // a damped spring written as a curve, so it can be driven by scroll in both directions
    spring: t => t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.exp(-6.4 * t) * Math.cos(9.2 * t) * (1 - t * t * t),
  };
  const rng = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  // write a style only when it changes, so a still frame costs nothing
  const touched = new Set();
  const st = (e, k, v) => { const c = e._s || (e._s = {}, touched.add(e), e._s); if (c[k] !== v) { c[k] = v; e.style[k] = v; } };
  const forget = () => { touched.forEach(e => { e._s = null; }); touched.clear(); };
  const SVG = {
    out: '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9l6-6M4.2 3H9v4.8"/></svg>',
    prev: '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.5 2.5L4 6l3.5 3.5"/></svg>',
    next: '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 2.5L8 6 4.5 9.5"/></svg>',
    grid: '<svg viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><rect x="1" y="1" width="4.2" height="4.2" rx="1"/><rect x="6.8" y="1" width="4.2" height="4.2" rx="1"/><rect x="1" y="6.8" width="4.2" height="4.2" rx="1"/><rect x="6.8" y="6.8" width="4.2" height="4.2" rx="1"/></svg>',
    x: '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7"/></svg>',
  };

  // ---------- the looks a visit can get: wallpaper, accent and the desk outside ----------
  const THEMES = [
    { wall: '#1d4470', grout: '#143253', c: ['#f3ead7', '#f1b93b', '#6fa3d6'], accent: '#f1b93b', ink: '#17140f', desk: '#d9c4a1' },
    { wall: '#b24a30', grout: '#8c3823', c: ['#f5e9d4', '#1f2a44', '#efb54a'], accent: '#efb54a', ink: '#17140f', desk: '#c5cdb8' },
    { wall: '#1f4d3c', grout: '#16392c', c: ['#efe6cf', '#e07a4d', '#9cc2a6'], accent: '#ff9466', ink: '#17140f', desk: '#e2b78d' },
    { wall: '#40224f', grout: '#2e173a', c: ['#f3e6d8', '#f27a98', '#f4bd52'], accent: '#f6c15a', ink: '#17140f', desk: '#d8c9a6' },
    { wall: '#1c1e23', grout: '#101114', c: ['#ebe6db', '#f0392b', '#77808c'], accent: '#f0392b', ink: '#ffffff', desk: '#c9c4b8' },
    { wall: '#0f5b63', grout: '#0a4349', c: ['#f4ecd9', '#f29f3d', '#12303a'], accent: '#f29f3d', ink: '#17140f', desk: '#e4cfc0' },
  ];
  // What the YAML calls a platform, as words. Any new platform gets a sensible name without being listed here.
  const isWeb = p => /^web\s*app$/i.test(p);
  const kindWord = (p, n) => (isWeb(p) ? 'web app' : /site$/i.test(p) ? p.toLowerCase() : /app$/i.test(p) || !p ? (p || 'app') : p + ' app') + (n === 1 ? '' : 's');
  const platformName = p => isWeb(p) ? 'Web app' : !p ? 'App' : /^[A-Za-z0-9]+$/.test(p) && !/(site|app)$/i.test(p) ? p + ' app' : p;
  const norm = s => s.toLowerCase().replace(/[^a-z0-9]+/g, '');
  // two apps that share a name (a website and its phone app, say) are told apart by their platform wherever only the name shows
  const sameName = {}; APPS.forEach(a => { const k = norm(a.name); sameName[k] = (sameName[k] || 0) + 1; });
  const twin = a => sameName[norm(a.name)] > 1 && a.platform ? a.platform : '';
  const label = a => a.name + (twin(a) ? ' (' + twin(a) + ')' : '');
  const metaText = a => [platformName(a.platform), a.year].filter(Boolean).join(' · ');

  // ---------- elements ----------
  const track = $('#track'), stage = $('#stage'), desk = $('#desk'), hello = $('#hello'), scene = $('#scene'), rig = $('#rig'), lid = $('#lid');
  const lidSheen = $('#lid .outer i'), miniOff = $('#mini .off'), mini = $('#mini'), miniWall = $('#miniwall'), probe = $('#svh');
  const os = $('#os'), screen = $('#screen'), wallEl = $('#wall'), glare = $('#glare'), boot = $('#boot');
  const launch = $('#launch'), grid = $('#grid'), winsEl = $('#wins'), over = $('#over'), tilesEl = $('#tiles'), veil = $('#veil');
  const note = $('#note'), homeHd = $('#homehd'), menuBtn = $('#top .menu'), menu = $('#menu');
  const wp = window.Wallpaper(wallEl);

  let seed = (Math.random() * 4294967296) >>> 0, theme = THEMES[0];
  const reduceQ = matchMedia('(prefers-reduced-motion: reduce)');
  const coarse = matchMedia('(pointer: coarse)').matches;      // a finger: the scene follows scrollY exactly, with no easing
  let calm = reduceQ.matches;

  // ---------- words that are counted from the data ----------
  (function tally() {
    const by = {}; APPS.forEach(a => { by[a.platform] = (by[a.platform] || 0) + 1; });
    const parts = Object.keys(by).sort((a, b) => by[b] - by[a]).map(p => by[p] + ' ' + kindWord(p, by[p]));
    const list = parts.length > 1 ? parts.slice(0, -1).join(', ') + ' and ' + parts[parts.length - 1] : parts[0] || '';
    const feat = APPS.filter(a => a.featured).length;
    $('#tally').textContent = N + ' apps';
    $('#installed').textContent = N + ' apps installed';
    $('#notetxt').textContent = N + ' things I built live here: ' + list + '.' + (feat > 0 && feat < N ? ' The ' + feat + ' I would show you first open first, then the rest by year.' : '');
    $('#overh').textContent = 'All ' + N + ' windows';
  })();

  // ---------- build: icons, launcher, home grid, windows, overview tiles ----------
  // A picture is tried at its small copy, then at the site's own file, and if neither comes the fallback is drawn.
  function picture(im, src, src0, dead) {
    im.decoding = 'async';
    im.onerror = () => { if (src0 && !im._alt && im.getAttribute('src') !== src0) { im._alt = 1; im.src = src0; } else { im.onerror = null; dead(); } };
  }
  // An app without a logo gets a tile of its own: its first letter, with one quarter arc from the wallpaper's
  // vocabulary. Which corner and which glaze come from the app's name, so two such apps never look the same.
  function letter(i, a) {
    const h = hash(a.name); i.textContent = '';
    i.className = 'ico letter k' + (h % 4) + ' g' + ((h >>> 3) % 3);
    i.appendChild(el('b', null, (a.name.match(/[A-Za-z0-9\u0600-\u06FF]/) || ['?'])[0].toUpperCase()));
  }
  function icon(a) {
    const s = el('span', 'ic'), i = el('span');
    if (a.logo) {
      i.className = 'ico' + (a.solid ? ' solid' : ''); const im = new Image(); im.alt = ''; im.width = im.height = 64;
      picture(im, a.logo, a.logo0, () => letter(i, a)); im.src = a.logo; i.appendChild(im);
    } else letter(i, a);
    s.appendChild(i); return s;
  }
  function link(cls, href, text) { const a = el('a', cls); a.href = href; a.target = '_blank'; a.rel = 'noopener'; a.innerHTML = '<span></span>' + SVG.out; a.firstChild.textContent = text; return a; }
  // The panel an app gets when it has no screenshot: glazed tiles laid from its own name, with its icon on top.
  const covers = [];
  function cover(a, cls) {
    const box = el('div', cls), cv = el('canvas'); cv.width = 480; cv.height = 360; cv.setAttribute('aria-hidden', 'true');
    box.appendChild(cv); box.appendChild(icon(a)); covers.push([cv, hash(a.name)]); return box;
  }
  function paintCovers() { covers.forEach(c => wp.cover(c[0], c[1], 120)); }

  const wins = [], lbtn = [], gbtn = [], tbtn = [], segs = {};
  APPS.forEach((a, i) => {
    // launcher (desktop strip)
    let li = el('li'), b = el('button'); b.type = 'button'; b.title = label(a); b.setAttribute('aria-label', 'Jump to ' + label(a)); b.appendChild(icon(a));
    b.addEventListener('click', () => { if (closed[i] && cur.p > i + 0.5 && cur.v < 0.3 && !focus) reopen(i); else jump(i); }); li.appendChild(b); launch.appendChild(li); lbtn.push(b);
    // home grid (phone)
    li = el('li'); b = el('button'); b.type = 'button'; b.appendChild(icon(a));
    const nm = b.appendChild(el('span', 'nm' + (twin(a) ? ' twin' : ''))); nm.appendChild(el('span', null, a.name)); if (twin(a)) nm.appendChild(el('small', null, twin(a)));
    b.addEventListener('click', () => { if (cur.v > 0.5) openFocus(i); else if (closed[i] && cur.p > i + 0.5 && cur.p < i + 1) reopen(i); else jump(i); }); li.appendChild(b); grid.appendChild(li); gbtn.push(b);

    // the window
    const w = el('article', 'win'); w.id = 'app-' + a.slug; w.dataset.i = i;
    if (/^ios$/i.test(a.platform) && a.year && a.year <= 2013) w.classList.add('skin-2010');
    if (/retro/i.test(a.short)) w.classList.add('skin-retro');
    const tab = el('div', 'tab'); tab.appendChild(icon(a)); const h = el('h2', null, a.name); h.id = 'h-' + a.slug; tab.appendChild(h); w.setAttribute('aria-labelledby', h.id);
    const card = el('div', 'card'), bar = el('div', 'bar'), meta = el('span', 'meta', metaText(a));
    if (a.featured) meta.appendChild(el('em', null, 'Featured'));
    const acts = el('span', 'acts'); acts.appendChild(el('span', 'n', String(i + 1).padStart(2, '0') + ' / ' + N));
    const all = el('button', 'all'); all.type = 'button'; all.innerHTML = SVG.grid + '<span>All</span>'; all.setAttribute('aria-label', 'Show all apps');
    all.addEventListener('click', () => { if (focus) closeFocus(); else toOverview(); }); acts.appendChild(all);
    const x = el('button', 'x'); x.type = 'button'; x.innerHTML = '<span>' + SVG.x + '</span>'; x.setAttribute('aria-label', 'Close ' + a.name); x.title = 'Close';
    x.addEventListener('click', () => closeWin(i, true)); acts.appendChild(x);
    bar.appendChild(meta); bar.appendChild(acts);

    const bodyEl = el('div', 'body'), left = el('div', 'left'), right = el('div', 'right');
    left.appendChild(shots(a, w));
    if (a.tags && a.tags.length) { const tags = el('ul', 'tags'); tags.setAttribute('aria-label', 'Tags'); a.tags.forEach(t => tags.appendChild(el('li', null, t))); left.appendChild(tags); }
    if (a.short) { const lead = el('p', 'lead', a.short); if (a.short.length > 64) lead.style.fontSize = '17px'; right.appendChild(lead); }
    if (a.long) right.appendChild(el('p', 'long', a.long));
    const go = el('div', 'go');
    if (a.website) go.appendChild(link('btn', a.website, 'Open'));
    if (a.github) go.appendChild(link('btn quiet', a.github, 'Code'));
    (a.links || []).forEach(l => go.appendChild(link('btn quiet store', l.link, l.name)));
    if (go.childNodes.length) right.appendChild(go);
    bodyEl.appendChild(left); bodyEl.appendChild(right); card.appendChild(bar); card.appendChild(bodyEl); w.appendChild(tab); w.appendChild(card);
    winsEl.appendChild(w); wins.push(w);

    // overview tile (desktop)
    li = el('li'); b = el('button'); b.type = 'button'; b.setAttribute('aria-label', 'Bring ' + label(a) + ' to the front');
    const t = el('span', 't'); t.appendChild(icon(a)); t.appendChild(el('span', null, a.name));
    let p;
    if (a.shots.length) {
      p = el('span', 'p'); const im = new Image(); im.alt = ''; im.width = 320; im.height = 240;
      picture(im, a.shots[0].src, a.shots[0].src0, () => { const c = cover(a, 'p none'); p.replaceWith(c); c.appendChild(p.querySelector('small') || el('i')); paintCovers(); });
      im.dataset.src = a.shots[0].src; p.appendChild(im);
    } else p = cover(a, 'p none');
    const tag = [twin(a), a.year].filter(Boolean).join(' · '); if (tag) p.appendChild(el('small', null, tag));
    b.appendChild(t); b.appendChild(p); b.addEventListener('click', () => openFocus(i)); li.appendChild(b); tilesEl.appendChild(li); tbtn.push(b);
  });

  // screenshots: a native sideways scroller with previous and next, and the arrow keys when it has focus.
  // Wide screenshots show one at a time. Tall ones (a phone app's) stand side by side like prints on a shelf.
  function shots(a, w) {
    if (!a.shots.length) return cover(a, 'shots none');
    const n = a.shots.length, tall = !w.classList.contains('skin-2010') && a.shots.every(s => s.w && s.h && s.h > s.w * 1.25);
    const box = el('div', 'shots' + (tall ? ' tall' : '')), rail = el('div', 'rail'); rail.tabIndex = 0; rail.setAttribute('role', 'group'); rail.setAttribute('aria-label', a.name + ' screenshots');
    const figs = a.shots.map((s, k) => {
      const f = el('figure'), im = new Image(); im.alt = a.name + ', screenshot ' + (k + 1) + ' of ' + n;
      if (s.w && s.h) { im.width = s.w; im.height = s.h; if (tall) f.style.aspectRatio = s.w + ' / ' + s.h; }
      picture(im, s.src, s.src0, () => { f.classList.add('gone'); if (!rail.querySelector('figure:not(.gone)')) { box.replaceWith(cover(a, 'shots none')); paintCovers(); } });
      im.dataset.src = s.src; f.appendChild(im); rail.appendChild(f); return f;
    });
    box.appendChild(rail);
    if (n > 1) {
      const nav = el('div', 'nav'), prev = el('button'), next = el('button'), of = el('span', 'of', '1 / ' + n);
      prev.type = next.type = 'button'; prev.innerHTML = '<span>' + SVG.prev + '</span>'; next.innerHTML = '<span>' + SVG.next + '</span>';
      prev.setAttribute('aria-label', 'Previous screenshot'); next.setAttribute('aria-label', 'Next screenshot');
      const pos = k => tall ? figs[k].offsetLeft - figs[0].offsetLeft : k * rail.clientWidth;
      const at = () => { const x = rail.scrollLeft; let best = 0; for (let k = 1; k < n; k++) if (Math.abs(pos(k) - x) < Math.abs(pos(best) - x)) best = k; return best; };
      const to = k => rail.scrollTo({ left: pos(clamp(k, 0, n - 1)), behavior: calm ? 'auto' : 'smooth' });
      const sync = () => { const k = at(), end = rail.scrollLeft >= rail.scrollWidth - rail.clientWidth - 2; of.textContent = (k + 1) + ' / ' + n; prev.disabled = rail.scrollLeft < 2; next.disabled = end; box.classList.toggle('fits', rail.scrollWidth <= rail.clientWidth + 2); };
      prev.addEventListener('click', () => to(at() - 1)); next.addEventListener('click', () => to(at() + 1));
      rail.addEventListener('scroll', sync, { passive: true });
      rail.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') to(at() - 1); else if (e.key === 'ArrowRight') to(at() + 1); });
      nav.appendChild(prev); nav.appendChild(of); nav.appendChild(next); box.appendChild(nav); w._sync = sync;
    }
    return box;
  }
  // pictures are fetched only when their window is about to open
  const loaded = new Uint8Array(N);
  function loadShots(i, every) {
    const want = every ? 2 : 1; if (i < 0 || i >= N || loaded[i] >= want) return; loaded[i] = want;
    wins[i].querySelectorAll('img[data-src]').forEach((im, k) => { if (every || k === 0) { im.src = im.dataset.src; im.removeAttribute('data-src'); } });
  }
  let tilesLoaded = false;
  function loadTiles() { if (tilesLoaded) return; tilesLoaded = true; tilesEl.querySelectorAll('img[data-src]').forEach(im => { im.src = im.dataset.src; im.removeAttribute('data-src'); }); }

  // the scroll segments: the opening, a pause on the empty desktop, one per app, the overview
  ['intro', 'home'].forEach(k => { segs[k] = el('div', 'seg ' + k); track.appendChild(segs[k]); });
  segs.app = APPS.map(() => { const s = el('div', 'seg app'); track.appendChild(s); return s; });
  segs.over = el('div', 'seg over'); track.appendChild(segs.over);

  // ---------- state ----------
  // H is the pinned stage (the large viewport, which never changes while the page scrolls); Hs is the small viewport,
  // the part that is always in view on a phone whatever its toolbar does. Things to read or press stay inside Hs.
  let W = 0, H = 0, Hs = 0, SW = 0, SH = 0, SHs = 0, sx = 0, sy = 0, osTop = 0, mobile = false, strip = 50;
  let fin = { cx: 0, cy: 0, w: 1, h: 1 }, zoomS = 3;
  const geo = APPS.map(() => ({ w: 0, h: 0, x: 0, y: 0, tilt: 0, r0: 0, fit: 1, ix: 0, iy: 0, is: .1, tx: 0, ty: 0, ts: .3, dx: 0, dy: 0, a: 0 }));
  let shove = [];
  const cur = { q: 0, h: 0, p: 0, v: 0 }, tar = { q: 0, h: 0, p: 0, v: 0 };
  const closed = new Uint8Array(N), shut = new Float32Array(N);       // windows the visitor closed, and how far each has gone
  let vel = 0, lastY = 0, raised = -1, lastIdx = -1, focus = null, drag = null, ptr = { x: .5, y: .5 };
  let travel = null, hush = 0, spare = -1;                               // a jump in flight (phone: sheets on the way stay down)
  let running = false, lastT = 0, wallBusy = false, inside = null, fitPen = null;

  // ---------- a new look ----------
  const lum = hex => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) / 255; };
  function applyTheme() {
    const r = rng(seed);
    theme = THEMES[Math.floor(r() * THEMES.length)];
    root.style.setProperty('--wall', theme.wall); root.style.setProperty('--accent', theme.accent); root.style.setProperty('--accent-ink', theme.ink); root.style.setProperty('--desk', theme.desk);
    // glazes for the quarter arc on a letter icon: the wallpaper's colours that are not the accent itself
    const far = (a, b) => { const x = parseInt(a.slice(1), 16), y = parseInt(b.slice(1), 16); return Math.abs((x >> 16 & 255) - (y >> 16 & 255)) + Math.abs((x >> 8 & 255) - (y >> 8 & 255)) + Math.abs((x & 255) - (y & 255)) > 90; };
    const glaze = theme.c.filter(c => far(c, theme.accent)).concat([theme.wall]);
    for (let k = 0; k < 3; k++) root.style.setProperty('--g' + k, glaze[k % glaze.length]);
    return r;
  }

  // ---------- measure and place (only at load, when the width changes, and on Restart) ----------
  function layout() {
    calm = reduceQ.matches; root.classList.toggle('calm', calm);
    forget();
    wins.forEach(w => { w.style.display = ''; w.style.width = ''; w.style.height = ''; w.style.transform = ''; w.style.willChange = ''; w.classList.remove('tight', 'tight2'); });
    os.style.transform = 'none'; scene.style.transform = 'none';      // measure everything at rest
    W = root.clientWidth; mobile = W < 900;
    H = calm ? window.innerHeight : stage.clientHeight; Hs = Math.min(H, probe.offsetHeight || H);
    const low = calm ? 0 : H - Hs;
    root.style.setProperty('--low', low + 'px');
    root.classList.toggle('short', mobile && Hs <= 720); root.classList.toggle('lowrise', !mobile && Hs <= 760);
    const r = applyTheme();

    // the laptop outside
    let lw = Math.round(mobile ? Math.min(W * 0.9, Hs * 0.43 * 1.434, 560) : Math.min(W * 0.8, Hs * 0.535 * 1.434, 800));
    // the calm page is not pinned: its laptop is sized so the words, the laptop and the scroll cue share the first screen
    if (calm) lw = Math.round(clamp((Hs - hello.offsetTop - hello.offsetHeight - (mobile ? 132 : 138)) / 0.92, 220, lw));
    const lh = lw / 1.434;
    root.style.setProperty('--lw', lw + 'px');
    root.style.setProperty('--ly', (calm ? lw * 0.9 - lh : Hs * (mobile ? 0.8 : 0.82) - lh) + 'px');

    // the home grid and the overview lay out any number of apps
    const cs = getComputedStyle(root); strip = parseFloat(cs.getPropertyValue('--strip')) || 50;
    if (mobile) {
      const room = Hs - parseFloat(cs.getPropertyValue('--bzt')) - parseFloat(cs.getPropertyValue('--bzb')) - strip - 84;
      let cols = 3; while (cols < 5 && Math.ceil(N / cols) * 102 > room) cols++;
      const bz = parseFloat(cs.getPropertyValue('--bz')) || 6;
      const rowH = room / Math.ceil(N / cols) - 6, colW = cols > 3 ? (W - bz * 2 - 16 - 2 * (cols - 1)) / cols : (W - bz * 2 - 36) / 3;
      grid.style.gridTemplateColumns = 'repeat(' + cols + ',minmax(0,1fr))';
      grid.style.setProperty('--gi', Math.round(clamp(Math.min(colW * 0.74, rowH - 50), 40, 68)) + 'px');
      grid.classList.toggle('c4', cols > 3); grid.classList.toggle('dense', rowH < 92);
      // a name whose longest word is a little too wide for its column is set a little smaller, never broken
      const pen = fitPen || (fitPen = document.createElement('canvas').getContext('2d')), room2 = colW - (cols > 3 ? 11 : 15);
      APPS.forEach((a, i) => {
        const nm = gbtn[i].querySelector('.nm'), name = nm.firstChild, q = nm.querySelector('small');
        pen.font = '600 15px Fig'; const wide = Math.max.apply(null, (q ? [a.name] : a.name.split(/\s+/).slice(0, 3)).map(t => pen.measureText(t).width));
        name.style.fontSize = wide > room2 ? Math.max(13, Math.floor(150 * room2 / wide) / 10) + 'px' : '';
        if (q) { pen.font = '500 12.5px Fig'; const wq = pen.measureText(q.textContent).width; q.style.fontSize = wq > room2 ? Math.max(10.5, Math.floor(125 * room2 / wq) / 10) + 'px' : ''; }
      });
    } else {
      const tw = W - 72, th = Hs - 190; let best = 5, err = 9;
      for (let c = 3; c <= 9; c++) { const rows = Math.ceil(N / c), e = Math.abs(Math.log((tw / c) / (th / rows) / 1.45)); if (e < err) { err = e; best = c; } }
      tilesEl.style.gridTemplateColumns = 'repeat(' + best + ',minmax(0,1fr))';
    }

    // the screen inside
    if (calm) { os.style.opacity = ''; os.style.visibility = ''; os.style.transform = ''; desk.style.visibility = ''; hello.style.cssText = ''; scene.style.transform = ''; pose(0.5, 0); miniOff.style.opacity = 0; }
    const sb = screen.getBoundingClientRect(); SW = sb.width; SH = sb.height; SHs = SH - low;
    if (calm) {
      // the calm page can be many screens tall, so its wall is one small still patch, repeated
      const patch = document.createElement('canvas'), tile = mobile ? 116 : 144; patch.width = patch.height = tile * 8;
      wp.set({ seed, palette: theme, tile: tile });      // sprites only; the big canvas is hidden on this page
      wp.still(patch, tile, true); wp.still(miniWall, 90); paintCovers();
      screen.style.backgroundImage = 'url(' + patch.toDataURL('image/png') + ')'; screen.style.backgroundSize = (tile * 4) + 'px';
      wins.forEach((w, i) => { loadShots(i, true); if (w._sync) w._sync(); });
      osTop = os.getBoundingClientRect().top + window.scrollY; setInside(window.scrollY > osTop - 30); return;
    }
    screen.style.backgroundImage = '';
    wp.set({ seed, palette: theme, tile: mobile ? 58 : 72 });
    wp.still(miniWall, 90); paintCovers();

    // where the falling-in ends: put the laptop in its last pose, measure its screen, put it back
    scene.style.transform = 'none'; pose(1, 0);
    const sr = stage.getBoundingClientRect(), mr = mini.getBoundingClientRect();
    fin = { cx: mr.left + mr.width / 2 - sr.left, cy: mr.top + mr.height / 2 - sr.top, w: mr.width, h: mr.height };
    zoomS = Math.max(W / fin.w, H / fin.h) * 1.08;
    scene.style.transformOrigin = fin.cx + 'px ' + fin.cy + 'px';

    // scroll positions of the segments
    const t0 = track.getBoundingClientRect().top + window.scrollY; let acc = t0;
    [segs.intro, segs.home].concat(segs.app, [segs.over]).forEach(s => { s._y = acc; s._h = s.offsetHeight; acc += s._h; });

    // windows
    sx = sb.left - sr.left; sy = sb.top - sr.top;                 // the screen's corner inside the pinned stage
    if (mobile) {
      // a sheet fills a phone's screen; on a tablet held upright it stays a comfortable card in the middle
      const sw = Math.min(SW - 14, 620), sh2 = Math.min(SHs - strip - 14, 880);
      const sheet = { x: (SW - sw) / 2, y: strip + 7 + (SHs - strip - 14 - sh2) / 2, w: sw, h: sh2 };
      wins.forEach((w, i) => {
        const g = geo[i], ic = gbtn[i].querySelector('.ic').getBoundingClientRect();
        w.style.width = sheet.w + 'px'; w.style.height = sheet.h + 'px';
        g.w = sheet.w; g.h = sheet.h; g.x = sheet.x + sheet.w / 2; g.y = sheet.y + sheet.h / 2; g.tilt = 0; g.fit = 1; g.r0 = (r() - .5) * 16;
        g.ix = ic.left - sb.left + ic.width / 2; g.iy = ic.top - sb.top + ic.height / 2; g.is = ic.width / sheet.w;
        g.tx = g.ix; g.ty = g.iy; g.ts = g.is; g.dx = g.dy = 0;
        // the title band keeps the platform and the buttons; the counter, then the Featured mark, give way on a narrow phone
        const m = w.querySelector('.meta');
        if (m.scrollWidth > m.clientWidth + 1) { w.classList.add('tight'); if (m.scrollWidth > m.clientWidth + 1) w.classList.add('tight2'); }
        const lg = w.querySelector('.long'); if (lg) lg.classList.toggle('more', lg.scrollHeight > lg.clientHeight + 6);   // a long description scrolls inside its sheet
        if (w._sync) w._sync();
      });
    } else {
      const ww = Math.round(clamp(W * 0.5, 620, 800)); winsEl.style.setProperty('--ww', ww + 'px');
      const u0 = r(), v0 = r(), room = SHs - strip - 30;
      wins.forEach((w, i) => {
        const g = geo[i], ic = lbtn[i].getBoundingClientRect(), tb = tbtn[i].getBoundingClientRect();
        g.w = ww; g.h = w.offsetHeight; g.fit = Math.min(1, room / g.h);
        const w2 = g.w * g.fit, h2 = g.h * g.fit;
        // a low-discrepancy walk, so no two neighbours land on the same spot, with the first few nearer the middle
        const u = (u0 + i * 0.6180339887) % 1, v = (v0 + i * 0.4142135623) % 1, spread = i < 4 ? 0.7 : 1;
        const x0 = 22, x1 = Math.max(x0, SW - w2 - 22), y0 = strip + 14, y1 = Math.max(y0, SHs - h2 - 14);
        g.x = lerp((x0 + x1) / 2, lerp(x0, x1, u), spread) + w2 / 2; g.y = lerp(y0, y1, v) + h2 / 2;
        g.tilt = (r() - .5) * 3.6; g.r0 = (r() < .5 ? -1 : 1) * (10 + r() * 22);
        g.ix = ic.left - sb.left + ic.width / 2; g.iy = ic.top - sb.top + ic.height / 2; g.is = 0.05;
        g.tx = tb.left - sb.left + tb.width / 2; g.ty = tb.top - sb.top + tb.height / 2; g.ts = Math.min(tb.width / g.w, tb.height / g.h);
        g.dx = g.dy = 0;
        if (w._sync) w._sync();
      });
      // each landing nudges the windows already there
      shove = wins.map((_, k) => wins.map((_, j) => { if (j <= k) return null; let dx = geo[k].x - geo[j].x, dy = geo[k].y - geo[j].y; const d = Math.hypot(dx, dy) || 1, m = 6 + r() * 16; return [dx / d * m, dy / d * m * .6, (r() - .5) * 1.6]; }));
    }
    raised = -1; lastIdx = -1;
  }

  // the laptop: t is how far the lid has come (0 shut, 1 open and faced), z how far we have fallen in
  function pose(t, z) {
    const open = E.io(clamp(t / 0.62)), theta = 100 * open, alpha = 52 + 28 * E.io(clamp((t - 0.06) / 0.66));
    rig.style.transform = 'rotateX(' + alpha.toFixed(2) + 'deg)';
    lid.style.transform = 'translateZ(.16em) rotateX(' + theta.toFixed(2) + 'deg)';
    miniOff.style.opacity = (1 - clamp((theta - 24) / 44)).toFixed(3);
    return theta;
  }
  // the header tapes turn white once they sit on the black bezel
  function setInside(on) { if (inside !== on) { inside = on; body.classList.toggle('inside', on); } }

  // ---------- drawing a frame ----------
  // scrollY can run past both ends on a phone (the rubber band), so every progress is clamped to 0..1
  function read(now) {
    const y = window.scrollY, f = s => clamp((y - s._y) / s._h);
    tar.q = f(segs.intro); tar.h = f(segs.home); tar.v = f(segs.over);
    let p = 0; for (let i = 0; i < N; i++) p += f(segs.app[i]); tar.p = p;
    if (focus && Math.abs(y - focus.y) > 70) closeFocus();
    if (travel && (Math.abs(y - travel.y) < 3 || now - travel.t > 2600)) travel = null;
  }

  function render() {
    // the opening
    const q = cur.q;
    if (q < 1) {
      const z = clamp((q - 0.5) / 0.5), ze = E.io(z);
      pose(clamp(q / 0.66), z);
      scene.style.transform = 'translate3d(' + ((W / 2 - fin.cx) * ze).toFixed(1) + 'px,' + ((H / 2 - fin.cy) * ze).toFixed(1) + 'px,0) scale(' + Math.pow(zoomS, ze).toFixed(4) + ')';
      const ho = 1 - clamp(q / 0.16); st(hello, 'opacity', ho.toFixed(3)); st(hello, 'transform', 'translate3d(0,' + (-q * 260).toFixed(1) + 'px,0)'); st(hello, 'visibility', ho > 0 ? '' : 'hidden');
      // the sheen on the lid is its own layer and only ever moves, so the lid is never repainted
      if (q < 0.5) st(lidSheen, 'transform', 'translate3d(' + (-28 + q * 160 + (ptr.x - .5) * 40).toFixed(1) + '%,' + (-40 + (ptr.y - .5) * 40).toFixed(1) + '%,0)');
    }
    const o = clamp((q - 0.86) / 0.14);
    st(desk, 'visibility', o >= 1 ? 'hidden' : '');
    st(os, 'visibility', o > 0 ? 'visible' : 'hidden'); st(os, 'opacity', o.toFixed(3));
    st(os, 'transform', o < 1 ? 'scale(' + (1 + (1 - E.out(o)) * 0.2).toFixed(4) + ')' : '');
    setInside(q > 0.93);
    if (o <= 0) return;

    const p = cur.p, v = cur.v, idx = p <= 0 ? -1 : Math.min(N - 1, Math.floor(p));
    if (idx !== lastIdx) {
      const g = idx >= 0 ? geo[idx] : null;
      if (idx > lastIdx && g && !travel) wp.ripple(mobile ? g.ix : g.x, mobile ? g.iy : g.y, mobile ? 260 : 460);
      lastIdx = idx; raised = -1;
      // while a jump is in flight only the window it is going to is worth fetching in full
      for (let k = mobile ? Math.max(0, idx - 1) : 0; k <= idx + 2; k++) if (!travel || !mobile || k === travel.i) loadShots(k, k === idx && (!travel || travel.i === k));
    }
    if (v > 0.2) loadTiles();
    let topI = focus ? focus.i : raised >= 0 && !closed[raised] ? raised : idx;
    if (!focus) while (topI >= 0 && closed[topI]) topI--;
    const fg = focus ? E.spring(clamp(focus.g)) : 0;
    const sway = clamp(vel * 26, -3.2, 3.2);
    let maxA = 0;

    for (let i = 0; i < N; i++) {
      const g = geo[i], w = wins[i], mine = focus && focus.i === i;
      // a window closed with its X stays closed until the scroll takes it away anyway, or its icon is pressed
      if (closed[i] && !mine && (mobile ? p < i || p > i + 1.25 || (i === N - 1 && v > 0.3) : p <= i)) { closed[i] = 0; shut[i] = 0; }
      const c = shut[i] > 0 ? E.io(shut[i]) : 0;
      let a, x, y, s, rot, op, zi = i + 1;
      if (mobile) {
        const open = E.out(clamp((p - i - 0.08) / 0.42)), away = i < N - 1 ? E.io(clamp((p - (i + 1)) / 0.2)) : E.io(clamp(v / 0.25));
        a = open * (1 - away) * (1 - c);
        if (hush > 0 && i !== spare) a *= 1 - hush;
        if (mine) a = Math.max(a, fg);
        x = lerp(g.ix, g.x, a); y = lerp(g.iy, g.y, a); s = Math.pow(g.is, 1 - a); rot = g.r0 * (1 - a) * (1 - a);
        op = clamp(a * 5); if (away > 0) zi = 0; if (a > maxA) maxA = a;
        if (a > 0.5) y += -sway * 3;
      } else {
        a = p > i ? E.spring(clamp((p - i) / 0.52)) * (1 - c) : 0;
        let ox = g.x + g.dx, oy = g.y + g.dy, orot = g.tilt;
        for (let j = i + 1; j < N && p > j; j++) { const sh = shove[i][j], aj = E.out(clamp((p - j) / 0.4)); ox += sh[0] * aj; oy += sh[1] * aj; orot += sh[2] * aj; }
        const w2 = g.w * g.fit, h2 = g.h * g.fit;                // nudged, but never pushed far off the screen
        ox = clamp(ox, w2 * .22, SW - w2 * .22); oy = clamp(oy, strip + h2 / 2 - 6, SHs - h2 * .2);
        const depth = Math.max(0, Math.min(6, p - i - 1));
        x = lerp(g.ix, ox, a); y = lerp(g.iy, oy, a) + sway * (2 + depth * 1.6); s = lerp(g.is, g.fit, a); rot = lerp(g.r0, orot, a) + sway * 0.14 * (i % 2 ? -1 : 1) * (1 + depth * .25);
        op = clamp(a * 7);
        if (v > 0) {                                  // the overview: every window flies to its tile and hands over to it
          const t = E.io(clamp(v / 0.45));
          x = lerp(x, g.tx, t); y = lerp(y, g.ty, t); s = lerp(s, g.ts, t); rot = lerp(rot, 0, t); op *= 1 - clamp((t - 0.72) / 0.28);
        }
        if (mine) {                                   // one tile asked to come to the front
          const fs = Math.min(1, (SHs - strip - 40) / g.h);
          x = lerp(g.tx, SW / 2, fg); y = lerp(g.ty, strip + (SHs - strip) / 2, fg); s = lerp(g.ts, fs, fg); rot = (1 - fg) * 3; op = clamp(focus.g * 5);
        }
        if (i === raised || mine) zi = N + 2;
      }
      g.a = mine ? Math.max(a, fg) : a;
      if (op < 0.01) { if (w._on !== 0) { w.style.visibility = 'hidden'; w.style.opacity = 0; w.style.willChange = 'auto'; w._on = 0; w._s = null; } continue; }
      if (w._on !== 1) { w.style.willChange = 'transform,opacity'; w.style.visibility = 'visible'; w._on = 1; }
      st(w, 'opacity', op.toFixed(3)); st(w, 'zIndex', String(zi));
      st(w, 'transform', 'translate3d(' + (x - g.w / 2).toFixed(1) + 'px,' + (y - g.h / 2).toFixed(1) + 'px,0) rotate(' + rot.toFixed(2) + 'deg) scale(' + s.toFixed(4) + ')');
      const isTop = mobile ? true : i === topI; if (w._top !== isTop) { w.classList.toggle('top', isTop); w._top = isTop; }
    }

    // launcher, home grid, overview, the note
    for (let i = 0; i < N; i++) {
      const run = p > i + 0.2 && v < (mobile ? 0.15 : 0.6) && !closed[i], now = i === idx && v < 0.5 && !closed[i], s = (run ? 1 : 0) + (now ? 2 : 0);
      if (lbtn[i]._r !== s) { lbtn[i]._r = s; lbtn[i].classList.toggle('run', run); lbtn[i].classList.toggle('now', now); gbtn[i].classList.toggle('run', run); }
    }
    if (!mobile) {
      const t = clamp((v - 0.3) / 0.2), on = t > 0.01;
      st(over, 'visibility', on ? 'visible' : 'hidden'); st(over, 'opacity', t.toFixed(3)); st(over, 'pointerEvents', t > 0.8 ? 'auto' : 'none');
      st(note, 'opacity', (1 - clamp(v / 0.25)).toFixed(3));
    } else {
      // the line above the grid changes its words while the last sheet covers it, and its box never changes height
      const txt = p > N - 0.5 ? 'All ' + N + '. Tap one to open it again.' : 'Scroll to launch them one by one, or tap one.';
      if (homeHd._t !== txt) { homeHd._t = txt; homeHd.firstChild.textContent = txt; }
      st(homeHd, 'opacity', (1 - clamp(maxA * 2)).toFixed(2));
    }
    st(winsEl, 'zIndex', focus ? '10' : '5');
    const vo = focus ? clamp(focus.g) : 0; st(veil, 'visibility', vo > 0 ? 'visible' : 'hidden'); st(veil, 'opacity', vo.toFixed(3));
    st(glare, 'transform', 'translate3d(' + ((ptr.x - .5) * -9 + (1 - Math.cos(p * Math.PI * 2))).toFixed(2) + '%,' + ((ptr.y - .5) * -5).toFixed(2) + '%,0)');
  }

  function frame(now) {
    const dt = Math.min(64, Math.max(1, now - lastT || 16)); lastT = now;
    read(now);
    // On a touch screen the browser's own momentum is the easing: the scene takes this frame's scrollY as it is.
    // With a mouse wheel the scene eases toward it, by time and not by frame, so 60 and 120 Hz look the same.
    const k = coarse ? 1 : 1 - Math.exp(-dt / 95); let moving = false;
    for (const key of ['q', 'h', 'p', 'v']) { const d = tar[key] - cur[key]; if (Math.abs(d) > 0.0004) { cur[key] += d * k; moving = true; } else cur[key] = tar[key]; }
    const y = window.scrollY, raw = (y - lastY) / dt; lastY = y; vel += (raw - vel) * (1 - Math.exp(-dt / 85)); if (Math.abs(vel) > 0.002) moving = true; else vel = 0;
    if (focus) { focus.g += focus.dir * dt / 420; if (focus.g >= 1.0) focus.g = 1; else moving = true; if (focus.g <= 0 && focus.dir < 0) { wins[focus.i].classList.remove('focus'); focus = null; } else if (focus.dir < 0) moving = true; }
    for (let i = 0; i < N; i++) { const d = closed[i] - shut[i]; if (d) { shut[i] = clamp(shut[i] + Math.sign(d) * dt / 260); moving = true; } }
    const hw = travel && mobile ? 1 : 0; if (hush !== hw) { hush = clamp(hush + Math.sign(hw - hush) * dt / 170); moving = true; }
    if (travel) moving = true;
    render();
    wallBusy = cur.q > 0.8 ? wp.tick(now) : false;
    if ((moving || wallBusy || drag) && !document.hidden) requestAnimationFrame(frame); else running = false;
  }
  function kick() { if (calm || running) return; running = true; lastT = performance.now(); requestAnimationFrame(frame); }

  // ---------- moving around ----------
  // A jump is a smooth native scroll. The scene simply follows it; on a phone the sheets on the way stay down.
  function go(y, i) {
    y = Math.round(y); if (Math.abs(window.scrollY - y) < 3) { kick(); return; }
    travel = { y, i, t: performance.now() }; spare = i;
    window.scrollTo({ top: y, behavior: calm ? 'auto' : 'smooth' }); kick();
  }
  ['wheel', 'touchstart', 'keydown'].forEach(t => addEventListener(t, () => { travel = null; }, { passive: true }));
  function jump(i) {
    if (calm) { wins[i].scrollIntoView({ block: 'start' }); return; }
    closeFocus(true); closed[i] = 0;
    const s = segs.app[i]; go(s._y + s._h * 0.66, i);
  }
  function toOverview() { if (!calm) go(segs.over._y + segs.over._h * 0.8, -1); }
  function openFocus(i) {
    if (calm) return; loadShots(i, true);
    focus = { i, g: 0, dir: 1, y: window.scrollY }; wins[i].classList.add('focus');
    const b = wins[i].querySelector('.all span'); if (b) b.textContent = 'Back';
    kick();
  }
  function closeFocus(now) {
    if (!focus) return; const b = wins[focus.i].querySelector('.all span'); if (b) b.textContent = 'All';
    if (now) { wins[focus.i].classList.remove('focus'); focus = null; } else focus.dir = -1; kick();
  }
  // closing: the window goes back into its icon. Its icon (launcher, grid or overview tile) opens it again.
  function closeWin(i, handBack) {
    if (calm || i < 0) return;
    if (focus && focus.i === i) closeFocus(); else { closed[i] = 1; if (raised === i) raised = -1; }
    if (handBack && wins[i].contains(document.activeElement)) { const b = (cur.v > 0.5 && !mobile ? tbtn : mobile ? gbtn : lbtn)[i]; try { b.focus({ preventScroll: true }); } catch (err) { /* older browsers */ } }
    kick();
  }
  function reopen(i) { closed[i] = 0; if (!mobile) raised = i; kick(); }
  // the window in front: the one a tile brought forward, else the one raised by a press, else the newest still open
  function front() {
    if (focus) return focus.dir > 0 ? focus.i : -1;
    if (cur.q < 1 || cur.v > 0.3) return -1;
    if (raised >= 0 && !closed[raised] && geo[raised].a > 0.5) return raised;
    for (let k = Math.min(N - 1, Math.floor(cur.p)); k >= 0; k--) if (!closed[k] && geo[k].a > 0.5) return k;
    return -1;
  }
  veil.addEventListener('click', () => closeFocus());
  // on a phone, a tap on the wallpaper beside or below a sheet closes it too
  screen.addEventListener('click', e => { if (!mobile || calm || focus || e.target.closest('.win,#strip,button,a')) return; closeWin(front()); });

  // dragging a window by its tab or its top band (wide layout only), and raising it on any press
  winsEl.addEventListener('pointerdown', e => {
    const w = e.target.closest('.win'); if (!w || calm) return; const i = +w.dataset.i;
    if (!mobile && !focus && !e.target.closest('.x')) { raised = i; kick(); }
    const h = e.target.closest('.tab,.bar'); if (mobile || focus || !h || e.target.closest('button,a')) return;
    drag = { i, id: e.pointerId, x: e.clientX, y: e.clientY, ox: geo[i].dx, oy: geo[i].dy, h }; try { h.setPointerCapture(e.pointerId); } catch (err) { /* older browsers */ }
    w.classList.add('dragging'); e.preventDefault(); kick();
  });
  winsEl.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return; const g = geo[drag.i];
    g.dx = drag.ox + e.clientX - drag.x; g.dy = drag.oy + e.clientY - drag.y;
    // keep a good part of the window on the screen
    g.dx = clamp(g.dx, 90 - g.x - g.w / 2, SW - 90 - g.x + g.w / 2); g.dy = clamp(g.dy, strip + 30 - g.y + g.h / 2 - 20, SHs - 60 - g.y + g.h / 2);
  });
  const drop = e => { if (!drag || (e && e.pointerId !== drag.id)) return; wins[drag.i].classList.remove('dragging'); drag = null; };
  winsEl.addEventListener('pointerup', drop); winsEl.addEventListener('pointercancel', drop);

  // the wallpaper answers the pointer; the glare and the lid's sheen follow it too.
  // The wall only takes the pointer while the stage is pinned, so its corner is the one measured at layout.
  let lastPX = 0;
  function wallPoint(e, press) {
    const x = e.clientX - sx, y = e.clientY - sy;
    wp.shine(x, y); if (press) wp.ripple(x, y, 170); else wp.poke(x, y, e.clientX - lastPX); lastPX = e.clientX; kick();
  }
  [wallEl, $('#home')].forEach(t => {
    t.addEventListener('pointermove', e => wallPoint(e, false));
    t.addEventListener('pointerdown', e => { if (!e.target.closest('button')) wallPoint(e, true); });
    t.addEventListener('pointerleave', () => { wp.leave(); kick(); });
  });
  addEventListener('pointermove', e => { ptr.x = e.clientX / W; ptr.y = e.clientY / H; kick(); }, { passive: true });

  // restart: a short black screen, then a new wallpaper, new colours and new landings
  $('#restart').addEventListener('click', () => {
    seed = (Math.random() * 4294967296) >>> 0;
    if (calm) { layout(); return; }
    boot.classList.add('on');
    setTimeout(() => { const keep = { q: cur.q, h: cur.h, p: cur.p, v: cur.v }; layout(); Object.assign(cur, keep); lastIdx = -2; wins.forEach(w => { w._on = -1; w._top = -1; }); kick(); boot.classList.remove('on'); }, 240);
  });

  // the clock in the strip: the visitor's own local time
  const clock = $('#clock'), fmt = new Intl.DateTimeFormat(undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit' });
  const tickClock = () => { clock.textContent = fmt.format(new Date()); };
  tickClock(); setInterval(tickClock, 15000);

  // the tape menu, as on every page. Escape closes the menu if it is open, and otherwise the window in front.
  menuBtn.addEventListener('click', () => { const o = menu.hidden; menu.hidden = !o; menuBtn.setAttribute('aria-expanded', o); menuBtn.textContent = o ? 'Close' : 'Menu'; });
  addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!menu.hidden) menuBtn.click(); else closeWin(front(), true); });

  // ---------- go ----------
  function start() {
    layout(); if (calm) return;
    read(performance.now()); Object.assign(cur, tar); lastY = window.scrollY; wins.forEach(w => { w._on = -1; w._top = -1; });
    running = false; kick();
  }
  // A phone's toolbar slides away while you scroll, which changes the window's height and fires resize in the
  // middle of a scroll. Nothing here depends on that height, so on a touch device only a change of width
  // (which a turn of the phone also is) lays the page out again. With a mouse, a new height is honoured too.
  let rz = 0, lastW = root.clientWidth, lastH = window.innerHeight;
  addEventListener('resize', () => {
    const w = root.clientWidth, h = window.innerHeight;
    if (w === lastW && (coarse || h === lastH)) return;
    lastW = w; lastH = h; clearTimeout(rz); rz = setTimeout(start, 120);
  });
  addEventListener('scroll', () => { if (calm) setInside(window.scrollY > osTop - 30); else kick(); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
  reduceQ.addEventListener && reduceQ.addEventListener('change', start);
  start();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(start);   // text has its real width now: measure again
})();
