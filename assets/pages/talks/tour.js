// On tour: builds the page from the data build-data.js makes of the site's YAML, and runs the show.
// The page scrolls natively. One requestAnimationFrame loop reads scrollY, finds the date nearest
// the middle of the screen, lights it, aims the key light at it and rolls the year numeral.
'use strict';
(function () {
  const ASSETS = (window.PAGE && window.PAGE.assets) || '';   // this page's folder, set in the page file
  const T = window.TOUR, $ = (s, r) => (r || document).querySelector(s), root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COARSE = matchMedia('(pointer: coarse)').matches;      // a finger: everything tied to the scroll follows it exactly
  const ease = (f, dt) => 1 - Math.pow(1 - f, dt * 60);        // a per-frame factor at 60 Hz, made frame-rate independent
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const link = (href, text, cls) => { const a = el('a', cls, text); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a; };
  const lerp = (a, b, f) => a + (b - a) * f;
  const smooth = v => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
  const two = n => String(n).padStart(2, '0');
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

  // ---------- randomness: one seed per visit, a new one each time the lights are changed ----------
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  let seed = (Math.random() * 4294967296) >>> 0, rng = mulberry(seed);
  const GELS = [   // three gels per show
    ['#ffb21a', '#ff2e7e', '#19c8ff'],   // amber, magenta, cyan
    ['#ff3a2e', '#3f78ff', '#ffe07a'],   // red, blue, straw
    ['#b9ff3d', '#ff5fb2', '#8fe6ff'],   // lime, pink, ice
    ['#ff7a1a', '#17e0b5', '#fff0c9'],   // orange, teal, warm white
    ['#ff4b3a', '#ffd21f', '#21d4a8'],   // red, yellow, green
  ];
  const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  let pal = GELS[0], palIndex = -1;

  // Data fields may hold a little HTML. Keep line breaks and links, drop every other tag.
  function rich(target, html) {
    const tpl = document.createElement('template'); tpl.innerHTML = String(html).replace(/\s--\s/g, ' \u2013 ');
    (function walk(from, to) {
      from.childNodes.forEach(n => {
        if (n.nodeType === 3) to.appendChild(document.createTextNode(n.nodeValue));
        else if (n.nodeType === 1) {
          if (n.tagName === 'BR') to.appendChild(el('br'));
          else if (n.tagName === 'A' && /^https?:/i.test(n.getAttribute('href') || '')) { const a = link(n.getAttribute('href'), null); walk(n, a); to.appendChild(a); }
          else if (n.tagName === 'I' && n.getAttribute('title')) to.appendChild(document.createTextNode(n.getAttribute('title')));
          else walk(n, to);
        }
      });
    })(tpl.content, target);
    return target;
  }
  const plain = s => String(s).replace(/\s--\s/g, ' \u2013 ');

  // ---------- counts, straight from the data ----------
  const talks = T.talks, years = [...new Set(talks.map(t => t.year))];           // newest first
  const first = Math.min(...talks.map(t => t.year)), countries = new Set(talks.map(t => t.flag).filter(Boolean)).size;
  // the kinds of date come from the data: a new `type` in the YAML gets its own label and its own key on the desk
  const KNOWN = { talk: ['Talk', 'Talks'], workshop: ['Workshop', 'Workshops'], panel: ['Panel', 'Panels'] };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const typeOf = t => t.type || 'talk';
  const TYPES = {}; talks.forEach(t => { const k = typeOf(t); TYPES[k] = KNOWN[k] || [cap(k), cap(k) + 's']; });
  const typeKeys = [...Object.keys(KNOWN).filter(k => TYPES[k]), ...Object.keys(TYPES).filter(k => !KNOWN[k])];
  $('#since').textContent = 'Since ' + first; $('#since2').textContent = first;
  [[talks.length, 'dates'], [countries, 'countries'], [T.jams.length, 'hackathons'], [T.crowd.length, 'conferences']].forEach(([n, label]) => {
    const li = el('li'); li.appendChild(el('b', null, n)); li.appendChild(el('span', null, label)); $('#stats').appendChild(li);
  });
  $('#dates-intro').textContent = `${talks.length} dates in ${countries} countries. The one under the spotlight is the one you are reading. Tap a title to tear off its stub.`;

  // ---------- the dates ----------
  const rowEls = [], yearEls = [];
  years.forEach(y => {
    const list = talks.filter(t => t.year === y);
    const sec = el('section', 'yr'); sec.id = 'y' + y; sec.dataset.year = y;
    const h = el('h3'); h.appendChild(el('b', null, y)); const cnt = el('small', null, plural(list.length, 'date', 'dates')); h.appendChild(cnt); sec.appendChild(h);
    const ol = el('ol');
    list.forEach(t => {
      const n = talks.indexOf(t) + 1, type = typeOf(t);
      const li = el('li', 'date'); li.id = 'd' + n; li.dataset.type = type; li.style.setProperty('--r', ((rng() - 0.5) * 2.2).toFixed(2) + 'deg');
      const meta = el('div', 'meta'); meta.appendChild(el('span', 'type', TYPES[type][0]));
      if (t.flag) {
        // the flag is found by its code; a code with no optimised copy here loads the site's own image, and a missing one leaves just the code
        const cc = el('span', 'cc'), img = el('img'); img.src = t.flagSrc || `${ASSETS}img/flags/${t.flag}.webp`; img.alt = ''; img.width = 18; img.height = 18; img.loading = 'lazy'; img.decoding = 'async';
        img.addEventListener('error', () => img.remove());
        cc.appendChild(img); cc.appendChild(document.createTextNode(t.flag)); meta.appendChild(cc);
      }
      li.appendChild(meta);
      const body = el('div', 'body'), h4 = el('h4');
      if (t.descr) {
        const b = el('button'); b.type = 'button'; b.setAttribute('aria-expanded', 'false'); b.setAttribute('aria-controls', 'stub' + n);
        b.appendChild(document.createTextNode(plain(t.name))); const plus = el('span', 'plus', '+'); plus.setAttribute('aria-hidden', 'true'); b.appendChild(plus);
        b.addEventListener('click', () => toggle(li)); h4.appendChild(b);
      } else h4.textContent = plain(t.name);
      body.appendChild(h4); body.appendChild(el('p', 'place', t.place)); li.appendChild(body);
      const links = el('p', 'links');
      if (t.youtube) links.appendChild(link(t.youtube, 'Watch', 'watch'));
      if (t.slides) links.appendChild(link(t.slides, 'Slides'));
      if (t.github) links.appendChild(link(t.github, 'Code'));
      if (t.paper) links.appendChild(link(t.paper, 'Paper'));
      if (t.video) links.appendChild(link(t.video, 'Video file'));
      if (t.website) links.appendChild(link(t.website, 'Event'));
      if (links.children.length) li.appendChild(links);
      if (t.descr) {
        const wrap = el('div', 'stubwrap'); wrap.id = 'stub' + n; const inner = el('div'), stub = el('div', 'stub');
        const no = el('p', 'no'); no.appendChild(el('span', null, `No. ${two(n)} of ${talks.length}`)); no.appendChild(el('span', null, `${TYPES[type][0]} \u00b7 ${t.year}`)); stub.appendChild(no);
        stub.appendChild(rich(el('p'), t.descr)); inner.appendChild(stub); wrap.appendChild(inner); li.appendChild(wrap);
      }
      ol.appendChild(li); rowEls.push(li);
    });
    sec.appendChild(ol); $('#years').appendChild(sec); yearEls.push({ year: y, el: sec, cnt });
  });
  function toggle(li, force) {
    const open = force != null ? force : !li.classList.contains('open');
    li.classList.toggle('open', open); const b = $('h4 button', li); if (b) b.setAttribute('aria-expanded', open);
  }

  // filter keys on the lighting desk
  const chips = $('#chips'); let filter = 'all';
  [['all', 'All'], ...typeKeys.map(k => [k, TYPES[k][1]])].forEach(([k, label]) => {
    const n = k === 'all' ? talks.length : talks.filter(t => typeOf(t) === k).length;
    const b = el('button', 'key'); b.type = 'button'; b.dataset.f = k; b.setAttribute('aria-pressed', k === 'all');
    b.appendChild(document.createTextNode(label + ' ')); b.appendChild(el('small', null, n));
    b.addEventListener('click', () => setFilter(k)); chips.appendChild(b);
  });
  function setFilter(k) {
    filter = k; chips.querySelectorAll('.key').forEach(b => b.setAttribute('aria-pressed', b.dataset.f === k));
    rowEls.forEach(r => { r.hidden = k !== 'all' && r.dataset.type !== k; });
    yearEls.forEach(g => { const n = g.el.querySelectorAll('.date:not([hidden])').length; g.el.hidden = !n; g.cnt.textContent = plural(n, 'date', 'dates'); });
    yearEaseUntil = performance.now() + 700;      // the numeral may jump several years here, so it rolls instead of snapping
    measure(); wake();
  }

  // ---------- jam sessions ----------
  const roles = { hacker: 0, mentor: 0, judge: 0 }; T.jams.forEach(j => { roles[j.role] = (roles[j.role] || 0) + 1; });
  const roleBits = Object.keys(roles).filter(r => roles[r]).map(r => `${/^[aeiou]/.test(r) ? 'an' : 'a'} ${r} at ${roles[r]}`);
  $('#jams-intro').textContent = 'Hackathons, where the talking stops and the building starts.' + (roleBits.length ? ` I have been ${roleBits.length > 1 ? roleBits.slice(0, -1).join(', ') + ' and ' : ''}${roleBits[roleBits.length - 1]}.` : '');
  T.jams.forEach(j => {
    const d = el('article', 'jam');
    const when = el('p', 'when'); when.appendChild(el('span', null, j.date)); when.appendChild(el('span', null, j.place)); d.appendChild(when); d.appendChild(el('h3', null, j.name));
    const r = el('span', 'role ' + j.role, j.role); r.style.setProperty('--r', ((rng() - 0.5) * 7).toFixed(1) + 'deg'); d.appendChild(r);
    if (j.project) {
      const b = el('div', 'built'), p = el('p');
      p.appendChild(document.createTextNode('Built ')); p.appendChild(j.link ? link(j.link, j.project) : el('b', null, j.project));
      if (j.descr) { p.appendChild(document.createTextNode('. ')); rich(p, j.descr); }
      b.appendChild(p); const dl = el('dl');
      if (j.awards) { dl.appendChild(el('dt', null, j.awards.length > 1 ? 'Awards' : 'Award')); dl.appendChild(el('dd', null, j.awards.join(', '))); }
      if (j.stack) { dl.appendChild(el('dt', null, 'Stack')); dl.appendChild(el('dd', null, j.stack.join(', '))); }
      b.appendChild(dl); d.appendChild(b);
    }
    $('#jamlist').appendChild(d);
  });

  // ---------- in the crowd ----------
  const cyears = [...new Set(T.crowd.map(c => c.year))];
  $('#crowd-intro').textContent = T.crowd.length ? `${T.crowd.length} conferences I have been to since ${Math.min(...cyears)}, on the bill or not. Every light down there is one of them.` : '';
  cyears.forEach((y, i) => {
    const list = T.crowd.filter(c => c.year === y), row = el('div', 'row'); row.style.setProperty('--c', `var(--g${i % 3 + 1})`);
    const h = el('h3'); h.appendChild(document.createTextNode(y)); h.appendChild(el('small', null, String(list.length))); row.appendChild(h);
    const ul = el('ul');
    list.forEach(c => { const li = el('li'), a = c.link ? link(c.link, null) : el('a'); a.appendChild(el('b', null, c.name)); if (c.place) a.appendChild(el('i', null, c.place)); li.appendChild(a); ul.appendChild(li); });
    row.appendChild(ul); $('#lineup').appendChild(row);
  });
  $('#air-intro').textContent = `The talking continues off stage. ${T.podcasts} podcast episodes have a page of their own.`;

  // ---------- the big year: four odometer columns ----------
  const big = $('#bigyear'), strips = [];
  for (let c = 0; c < 4; c++) { const col = el('div', 'col'), s = el('div', 'strip'); for (let d = 0; d <= 10; d++) s.appendChild(el('span', null, d % 10)); col.appendChild(s); big.appendChild(col); strips.push(s); }
  let shownYear = years[0], yearTarget = years[0];
  function drawYear(v) {
    // each wheel turns only while the wheel to its right passes from 9 to 0
    let carry = v % 1;
    for (let c = 3; c >= 0; c--) {
      const digit = Math.floor(v / Math.pow(10, 3 - c)) % 10;
      strips[c].style.transform = `translateY(${(-(digit + carry) * 0.86).toFixed(4)}em)`;
      if (digit !== 9) carry = 0;
    }
  }

  // ---------- the show ----------
  // The viewport is read once and kept. On iOS the toolbar collapses mid-scroll and fires `resize`; nothing here follows
  // that. W and H change only on a width or orientation change (or a desktop window resize).
  let W = innerWidth, H = innerHeight, rows = [], groups = [], heroBox = null, setBox = null, crowdBox = null, yearsBox = null;
  const sheet = $('#setlist'), sheen = $('#sheen'); let sheenW = 0, sheenH = 0, sheenFx = 0.3, sheenAt = '';
  function placeSheen(px, py) { const s = `translate3d(${(px - sheenW / 2).toFixed(1)}px,${(py - sheenH / 2).toFixed(1)}px,0)`; if (s !== sheenAt) { sheenAt = s; sheen.style.transform = s; } }
  function box(e) { const r = e.getBoundingClientRect(); return { top: r.top + scrollY, bottom: r.bottom + scrollY, left: r.left, width: r.width, h: r.height }; }
  function measure() {
    // every layout read lives here, never in the frame loop
    sheenW = sheen.offsetWidth; sheenH = sheen.offsetHeight; if (still) placeSheen(sheet.offsetWidth * 0.3, 0);
    rows = rowEls.filter(r => !r.hidden).map(r => Object.assign(box(r), { el: r, year: +r.parentNode.parentNode.dataset.year }));
    groups = yearEls.filter(g => !g.el.hidden).map(g => Object.assign(box(g.el), { year: g.year }));
    heroBox = box($('#hero h1')); setBox = box($('#setlist')); crowdBox = box($('#crowd')); yearsBox = box($('#years'));
  }
  let lit = null, curYear = null, inDates = false;
  function gelsFor(year) { const i = Math.max(0, years.indexOf(year)); return [pal[i % 3], pal[(i + 2) % 3]]; }
  function setYearGels(year) {
    if (year === curYear) return; curYear = year;
    const [k, w] = year == null ? [pal[0], pal[2]] : gelsFor(year);
    root.style.setProperty('--key', k); root.style.setProperty('--wash', w); Lights.setKeyGel(hex(k), hex(w));
  }
  function update(y) {
    const mid = y + H * (W < 900 ? 0.46 : 0.5);
    const dates = rows.length > 0 && y + H * 0.6 > yearsBox.top && y + H * 0.35 < yearsBox.bottom;
    if (dates !== inDates) { inDates = dates; document.body.classList.toggle('in-dates', dates); big.classList.toggle('on', dates && !still); }
    let pick = null;
    if (dates && !still) { let best = 1e9; for (const r of rows) { const d = Math.abs(r.top + r.h / 2 - mid); if (d < best) { best = d; pick = r; } } }
    if ((pick && pick.el) !== lit) { if (lit) lit.classList.remove('lit'); lit = pick ? pick.el : null; if (lit) lit.classList.add('lit'); }
    if (still) return;
    // where the key light lands
    // (a light aimed at something on the page is glued to the page: it moves with this frame's scroll exactly,
    //  and only the hop from one date to the next is sprung)
    if (pick) {
      const x = W < 900 ? W / 2 : pick.left + Math.min(pick.width * 0.4, 460);
      Lights.aim(x, pick.top + pick.h / 2 - y, Math.min(W * 0.62, 560), Math.max(74, Math.min(190, pick.h * 0.72)), 1, true, y);
      setYearGels(pick.year);
    } else if (y < heroBox.bottom - H * 0.2) {
      Lights.aim(heroBox.left + heroBox.width * 0.5, heroBox.top + heroBox.h * 0.5 - y, Math.max(190, heroBox.width * 0.62), Math.max(120, heroBox.h * 0.62), 0.85, true, y); setYearGels(null);
    } else if (mid > setBox.top - H * 0.2 && mid < setBox.bottom + H * 0.2) {
      const cy = Math.max(setBox.top + 80, Math.min(setBox.bottom - 80, mid));
      Lights.aim(setBox.left + setBox.width * 0.5, cy - y, Math.max(210, setBox.width * 0.6), 180, 0.9, cy !== mid, y); setYearGels(null);
    } else { Lights.aim(W / 2, H * 0.6, 240, 90, 0, false, y); if (!dates) setYearGels(null); }
    const inCrowd = y + H > crowdBox.top + H * 0.3 && y < crowdBox.bottom - H * 0.25;
    Lights.crowd(inCrowd ? 1 : 0); Lights.level(inCrowd ? 0.7 : 1);
    // the year numeral: holds on a year, rolls to the next one just before its rows arrive
    if (groups.length) {
      let i = 0; while (i < groups.length - 1 && mid >= groups[i + 1].top) i++;
      let v = groups[i].year;
      if (i < groups.length - 1) { const Tn = Math.min(170, groups[i].h * 0.45), f = smooth((mid - (groups[i + 1].top - Tn)) / Tn); v = lerp(v, groups[i + 1].year, f); }
      yearTarget = v;
    }
    // the setlist's paper catches the light as it passes
    // (one pre-drawn highlight, moved by transform: the sheet itself is never repainted)
    if (y + H * 1.3 > setBox.top && y < setBox.bottom) placeSheen(sheenFx * setBox.width, y + H * 0.5 - setBox.top);
  }

  let raf = 0, last = 0, lastY = scrollY, vel = 0, quietAt = 0, yearEaseUntil = 0, drawnYear = null;
  function tick(now) {
    raf = 0; const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now;
    const y = Math.max(0, scrollY);                 // iOS rubber band: never above the top
    vel = lerp(vel, (y - lastY) / dt, ease(0.3, dt)); lastY = y; if (Math.abs(vel) < 1) vel = 0;
    update(y);
    let moving = Lights.frame(dt, y, vel);
    // the numeral is already a smooth function of the scroll position: under a finger it is shown as it is, with a wheel it is eased
    if (COARSE && now > yearEaseUntil) shownYear = yearTarget;
    else if (Math.abs(shownYear - yearTarget) > 0.002) { shownYear = lerp(shownYear, yearTarget, ease(0.22, dt)); moving = true; } else shownYear = yearTarget;
    if (shownYear !== drawnYear) { drawnYear = shownYear; drawYear(shownYear); }
    if (moving) quietAt = now + 700;
    if (now < quietAt && !document.hidden) raf = requestAnimationFrame(tick);
  }
  function wake() { quietAt = performance.now() + 700; if (!raf && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick); } }

  // ---------- per-visit dressing ----------
  function tonight() {
    const t = talks[Math.floor(rng() * talks.length)], n = talks.indexOf(t) + 1, box = $('#tonight'); box.textContent = '';
    box.appendChild(el('p', 'mono', 'In the spotlight tonight')); box.appendChild(el('strong', null, plain(t.name)));
    box.appendChild(el('p', null, `${t.year} \u00b7 ${t.place}`));
    const a = el('a', null, 'Take me to it \u2193'); a.href = '#d' + n;
    a.addEventListener('click', e => {
      e.preventDefault(); if (filter !== 'all') setFilter('all');
      const li = document.getElementById('d' + n); if ($('h4 button', li)) toggle(li, true);
      const r = li.getBoundingClientRect(); scrollTo({ top: Math.max(0, Math.round(r.top + scrollY + r.height / 2 - H / 2)), behavior: still ? 'auto' : 'smooth' });
    });
    box.appendChild(a);
  }
  function dress(firstTime) {
    let i; do { i = Math.floor(rng() * GELS.length); } while (i === palIndex); palIndex = i;
    pal = GELS[i].slice(); if (rng() < 0.5) pal.push(pal.shift());          // any of the three gels may lead
    root.style.setProperty('--g1', pal[0]); root.style.setProperty('--g2', pal[1]); root.style.setProperty('--g3', pal[2]);
    const sx = rng() < 0.5 ? -1 : 1;
    root.style.setProperty('--mx', (sx * (2 + rng() * 3)).toFixed(1) + 'px'); root.style.setProperty('--my', (1 + rng() * 3).toFixed(1) + 'px');
    Lights.setGels(pal.map(hex), hex(pal[0]), hex(pal[2]));
    const y = curYear; curYear = undefined; setYearGels(y === undefined ? null : y);
    tonight();
    if (!firstTime) Lights.reshuffle(rng);
  }

  Lights.init($('#stage'), { rng, still, coarse: COARSE });
  dress(true); measure(); drawYear(shownYear);
  if (still) { Lights.aim(W / 2, H * 0.5, 240, 120, 0); Lights.frame(0.016, 0, 0); }
  else wake();

  $('#lights').addEventListener('click', () => { seed = (seed + 0x9E3779B9) >>> 0; rng = mulberry(seed); dress(false); if (still) Lights.frame(0.016, scrollY, 0); else wake(); });
  addEventListener('scroll', () => { if (!still) wake(); else update(scrollY); }, { passive: true });
  let lastW = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth !== lastW) { lastW = W = innerWidth; H = innerHeight; }            // a new width or a turned phone
    else if (!COARSE && innerHeight !== H) H = innerHeight;                           // a desktop window made taller or shorter
    else return;                                                                      // a phone's toolbar moving: nothing follows it
    Lights.resize(); measure(); if (still) Lights.frame(0.016, scrollY, 0); else wake();
  });
  if (window.ResizeObserver) new ResizeObserver(() => { measure(); if (!still) wake(); }).observe($('main'));
  // the canvas follows its own box (the full width by the large viewport height), which a phone's toolbar does not change
  if (window.ResizeObserver) new ResizeObserver(() => { Lights.resize(); measure(); if (still) Lights.frame(0.016, scrollY, 0); else wake(); }).observe($('#stage'));
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measure(); if (!still) wake(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !still) wake(); });
  addEventListener('hashchange', () => { measure(); if (!still) wake(); });

  // the follow spot: the mouse, or a finger while it is down
  if (!still) {
    let off = 0;
    const seen = (x, y, ms) => { Lights.follow(x, y, true); clearTimeout(off); off = setTimeout(() => { Lights.follow(0, 0, false); wake(); }, ms); wake(); };
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return; seen(e.clientX, e.clientY, 2600);
      if (setBox && setBox.width) sheenFx = (e.clientX - setBox.left) / setBox.width;
    }, { passive: true });
    const touch = e => { const t = e.touches[0]; if (t) seen(t.clientX, t.clientY, 900); };
    addEventListener('touchstart', touch, { passive: true }); addEventListener('touchmove', touch, { passive: true });
  }

  // the tape menu
  const mb = $('#top .menu'), menu = $('#menu');
  mb.addEventListener('click', () => { const o = menu.hidden; menu.hidden = !o; mb.setAttribute('aria-expanded', o); mb.textContent = o ? 'Close' : 'Menu'; });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) mb.click(); });
})();
