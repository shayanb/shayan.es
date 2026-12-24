// Audits, "Stamps": builds the booklet from window.AUDITS (build-data.js), prints a fresh run of security paper
// (guilloche.js) and lands each stamp as its place on the page is reached by the scroll.
'use strict';
(() => {
  const D = window.AUDITS, G = window.Guilloche;
  const SITE = (window.PAGE && window.PAGE.site) || '';   // the site's baseurl, set in audits.html
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.documentElement, body = document.body;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const coarse = matchMedia('(pointer: coarse)').matches;   // a finger: the scene follows scrollY exactly, with no easing
  if (fine) root.classList.add('torch');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
  const pad2 = n => String(n).padStart(2, '0');
  const ext = (href, html, cls = '') => `<a${cls ? ` class="${cls}"` : ''} href="${esc(href)}" target="_blank" rel="noopener">${html}</a>`;

  // ---------- what the data says ----------
  const A = D.audits || [];                             // newest first
  const CV = D.cves || [], REC = D.record || [], TOOLS = D.tools || [];
  const years = [...new Set(A.map(a => a.y))].sort((a, b) => b - a);
  const byYear = y => A.filter(a => a.y === y);
  const projects = [...new Set(A.map(a => a.project))];
  const linked = A.filter(a => a.report).length;
  const yMin = years.length ? Math.min(...years) : 0, yMax = years.length ? Math.max(...years) : 0;
  const when = a => `${a.mon ? a.mon + ' ' : ''}${a.y}`;   // an entry without a month shows its year alone
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

  // ---------- the fixed parts of the booklet ----------
  $('#f-n').textContent = A.length; $('#f-p').textContent = projects.length; $('#f-y').textContent = yMin === yMax ? `${yMin}` : `${yMin} to ${yMax}`;
  $('#f-r').textContent = `${linked} of ${A.length}`; $('#f-c').textContent = CV.length;
  $('#record').innerHTML = REC.length ? '<h3>From my record</h3>' + REC.map(r =>
    `<p>${[r.link ? ext(r.link, esc(r.org)) : esc(r.org), esc(r.role), esc(r.date.replace(/\s*-\s*/, ' to '))].filter(Boolean).join(', ')}<q>${esc(r.line)}</q></p>`).join('') +
    `<small>${REC.length === 1 ? 'This line is' : REC.length === 2 ? 'Both lines are' : 'These lines are'} from my <a href="${esc(SITE)}/career/">Experience</a> page.</small>` : '';
  // the endorsement: the security tools that projects.yml lists, each linked to the Projects page
  if (TOOLS.length) {
    const links = TOOLS.map(t => ext(SITE + '/projects/', esc(t.short || t.name)));
    $('#endo-list').innerHTML = links.length > 1 ? links.slice(0, -1).join(', ') + ' and ' + links[links.length - 1] : links[0];
    $('#endo').hidden = false;
  }
  if (!CV.length) $('#cve').remove();                   // no CVE in the data: no CVE page, no tab
  $('#tabs').innerHTML = years.map(y => `<a href="#y${y}">${y} <b>${byYear(y).length}</b></a>`).join('') +
    (CV.length ? `<a href="#cve">CVE <b>${CV.length}</b></a>` : '') + `<a href="#register">Register <b>${A.length}</b></a>`;

  // year pages: the frame of each one; the stamps themselves are printed per run
  $('#years').innerHTML = years.map((y, i) => {
    const n = byYear(y).length;
    return `<section class="leaf year" id="y${y}" data-name="${y}" aria-labelledby="t${y}">
      <div class="ptn" aria-hidden="true"></div><div class="band t" aria-hidden="true"></div><p class="micro t" aria-hidden="true"></p>
      <div class="holo" aria-hidden="true"></div>
      <div class="uvl" aria-hidden="true"><i class="uv-fib"></i><p class="uv-num">${pad2(n)}</p></div>
      <div class="in">
        <header class="lh">
          <p class="label">Page ${pad2(i + 2)} <span class="sep">/</span> Entries</p>
          <h2 class="num" id="t${y}">${y}</h2>
          <p class="count">${plural(n, 'review')}<span class="uvx" aria-hidden="true"> · <span class="serial"></span></span></p>
          <div class="kine" aria-hidden="true"><b></b><i></i></div>
        </header>
        <ol class="stamps" data-year="${y}"></ol>
      </div>
      <p class="pg" aria-hidden="true"><span class="perf serial"></span><b>${pad2(i + 2)}</b></p>
    </section>`;
  }).join('');

  if (CV.length) {
    const WORDS = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine'];
    $('#cve-note').textContent = `${WORDS[CV.length] || CV.length} ${CV.length === 1 ? 'entry' : 'entries'} in the public vulnerability record.`;
    $('#cve-list').innerHTML = CV.map(c => {
      const inner = `<span class="id">${esc(c.id)}</span><span class="meta">${[c.name, c.year].filter(Boolean).map(esc).join(' · ')}</span>`;
      return c.link ? `<a class="cve-item" href="${esc(c.link)}" target="_blank" rel="noopener">${inner}<span class="go">Open the record <span aria-hidden="true">↗</span></span></a>` : `<div class="cve-item">${inner}</div>`;
    }).join('');
  }
  if (D.hidden && D.hidden.text) $('#uv-hidden').innerHTML = `“${esc(D.hidden.text)}”` + (D.hidden.url ? `<a href="${esc(D.hidden.url)}" target="_blank" rel="noopener">${esc([D.hidden.title, D.hidden.year].filter(Boolean).join(', '))} ↗</a>` : '');
  else $('.obs').hidden = true;

  // the rainbow film of each holographic thread is its own layer, moved by transform only
  $$('.holo').forEach(h => h.appendChild(document.createElement('i')));
  const leaves = $$('.leaf').map(el => ({ el, name: el.dataset.name || '', film: $('.holo i', el), kb: $('.kine b', el), ki: $('.kine i', el), num: $('.num', el), uvl: $('.uvl', el), near: false, top: 0, h: 0, left: 0 }));
  leaves.forEach((l, i) => { const p = pad2(i + 1); $$('.pno', l.el).forEach(e => e.textContent = 'Page ' + p); $$('.pnum', l.el).forEach(e => e.textContent = p); });
  const micro = (projects.join(' · ') + ' · ').repeat(10);
  $$('.micro').forEach(m => m.textContent = micro);
  const fill = (s, n) => (s + '<'.repeat(n)).slice(0, n);
  $('#mrz').textContent = fill('SE<<ESKANDARI<<SHAYAN', 37) + '\n' + fill(`${A.length}REVIEWS<${projects.length}PROJECTS<${yMin}<${yMax}<CVE${CV.length}`, 37);

  // ---------- the register ----------
  const reg = $('#reg');
  const rowHtml = a => `<li data-y="${a.y}"><span class="d">${when(a)}</span><span class="p">${a.projectUrl ? ext(a.projectUrl, esc(a.project)) : esc(a.project)}</span><span class="t">${esc(a.title)}</span><span class="r">${a.report ? ext(a.report, 'Report <span aria-hidden="true">↗</span>') : '<span>No link</span>'}</span></li>`;
  let regYear = 0, regSort = 'date';
  function drawRegister() {
    const list = regSort === 'date' ? A : [...A].sort((a, b) => a.project.localeCompare(b.project) || b.y - a.y || b.m - a.m);
    reg.innerHTML = list.filter(a => !regYear || a.y === regYear).map(rowHtml).join('');
    const n = reg.children.length;
    $('#reg-count').textContent = regYear ? `${plural(n, 'review')} from ${regYear}` : `All ${plural(n, 'review')}`;
  }
  $('#chips').innerHTML = `<button type="button" class="chip on" data-y="0" aria-pressed="true">All <b>${A.length}</b></button>` + years.map(y => `<button type="button" class="chip" data-y="${y}" aria-pressed="false">${y} <b>${byYear(y).length}</b></button>`).join('');
  $('#chips').addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; regYear = +b.dataset.y; $$('#chips .chip').forEach(c => { const on = c === b; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); }); drawRegister(); measure(false); kick(); });
  $('.sort').addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; regSort = b.dataset.sort; $$('.sort .chip').forEach(c => { const on = c === b; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); }); drawRegister(); });
  drawRegister();

  // ---------- a print run ----------
  const PALETTES = [
    { name: 'mint', paper: '#eef4ea', g1: '#3a8a66', g2: '#bf6a86', cover: '#123d2f', cover2: '#0a261d', desk: '#0b1f18' },
    { name: 'rose', paper: '#f6ecec', g1: '#ae5670', g2: '#4b7db3', cover: '#5a1220', cover2: '#350a12', desk: '#220a0f' },
    { name: 'sky', paper: '#eaf1f6', g1: '#3d76ad', g2: '#b5853a', cover: '#14254d', cover2: '#0b1530', desk: '#0a1124' },
    { name: 'sand', paper: '#f5efe0', g1: '#a17429', g2: '#3d8c84', cover: '#2b2622', cover2: '#171412', desk: '#141110' },
  ];
  const INKS = ['#1c2f8f', '#b3202e', '#5b2a86', '#0f6b4b', '#22201d'];
  const SHAPES = ['box', 'round', 'dater', 'oval', 'plate'];
  let entries = [], oldUrls = [], serial = '';

  function printStamps(r) {
    let lastInk = '', lastShape = '';
    $$('.stamps').forEach(ol => {
      const list = byYear(+ol.dataset.year);
      ol.innerHTML = list.map((a, i) => {
        let shape; do { shape = G.pick(r, SHAPES); } while (shape === lastShape || (shape === 'oval' && a.project.length > 15) || (shape === 'plate' && r() < 0.45)); lastShape = shape;
        let ink; do { ink = G.pick(r, INKS); } while (ink === lastInk); lastInk = ink;
        const rot = (r() < 0.5 ? -1 : 1) * G.between(r, 1.8, 7.2);
        const L = a.project.length; let fs = L <= 7 ? 46 : L <= 11 ? 40 : L <= 16 ? 33 : L <= 22 ? 28 : 25; if (shape === 'oval') fs -= 5;
        const lab = G.pick(r, a.report ? ['Security review', 'Public report', 'Code review'] : ['Security review', 'Code review', 'Reviewed']);
        const time = `<time datetime="${a.y}${a.m ? '-' + pad2(a.m) : ''}">${when(a)}</time>`, name = `<h3>${a.projectUrl ? ext(a.projectUrl, esc(a.project)) : esc(a.project)}</h3>`, label = `<span class="lab" aria-hidden="true">${lab}</span>`;
        const inner = shape === 'dater' ? label + time + name : label + name + time;
        const ml = i % 2 ? G.between(r, 9, 16) : G.between(r, 0, 5);
        return `<li class="entry" style="--ink:${ink};--ml:${ml.toFixed(1)}%;--mld:${G.between(r, 0, 12).toFixed(1)}%;--mt:${Math.round(G.between(r, 0, 34))}px">
          <i class="splash" aria-hidden="true"></i>
          <div class="st ${shape}" data-r="${rot.toFixed(2)}" style="--r:${rot.toFixed(2)}deg;--mk:var(--mk${1 + Math.floor(r() * 3)});--mx:${-Math.round(r() * 250)}px;--my:${-Math.round(r() * 250)}px;--fs:${fs}px">${inner}</div>
          <p class="cap">${a.title ? `<b>${esc(a.title)}</b>` : ''}${a.report ? ext(a.report, 'Read the report <span aria-hidden="true">↗</span>') : '<span class="none">No report linked</span>'}</p>
        </li>`;
      }).join('');
    });
    entries = $$('.entry').map(el => ({ el, st: $('.st', el), cap: $('.cap', el), sp: $('.splash', el), r: +$('.st', el).dataset.r, leaf: leaves.find(l => l.el.contains(el)), top: 0, t: -1 }));
  }

  let runNo = 0;
  async function printRun(seed) {
    const mine = ++runNo, r = G.rng(seed), p = PALETTES[Math.floor(r() * PALETTES.length)];
    serial = 'SE ' + String(1000000 + Math.floor(r() * 8999999));
    const s = root.style;
    s.setProperty('--paper', p.paper); s.setProperty('--g1', p.g1); s.setProperty('--g2', p.g2); s.setProperty('--cover', p.cover); s.setProperty('--cover2', p.cover2); s.setProperty('--desk', p.desk);
    $$('.serial').forEach(e => e.textContent = e.closest('.cv-no') ? serial : 'No. ' + serial);
    $('#run-info').textContent = `This one is no. ${serial}, on ${p.name} paper.`;
    hue0 = r() * 360;
    // the foil's own angle for this run; a mouse moves it afterwards, a touch screen keeps it and gets the band of light instead
    cv.style.setProperty('--ga', ((r() - 0.5) * 44).toFixed(1)); cv.style.setProperty('--gp', (22 + r() * 46).toFixed(1));
    printStamps(r);
    const cans = [G.rosette(seed + 11, 900, p.g1, p.g2), G.rosette(seed + 23, 900, p.g1, p.g2), G.band(seed + 31, 520, 72, p.g1, p.g2), G.field(seed + 47, 460, p.g1), G.fibres(seed + 59, 600), G.inkMask(seed + 61, 500), G.inkMask(seed + 67, 500), G.inkMask(seed + 71, 500)];
    const urls = await Promise.all(cans.map(G.url));
    if (mine !== runNo) { urls.forEach(u => URL.revokeObjectURL(u)); return; }
    ['--ros1', '--ros2', '--bandimg', '--field', '--fib', '--mk1', '--mk2', '--mk3'].forEach((k, i) => s.setProperty(k, `url(${urls[i]})`));
    oldUrls.forEach(u => URL.revokeObjectURL(u)); oldUrls = urls;
    measure(false); kick();
  }

  // ---------- scroll: the cover opens, the stamps land ----------
  // One requestAnimationFrame loop. It reads scrollY and nothing else from the page: every position is measured
  // once (measure) and kept. The viewport height is read at load and again only when the width changes, so a
  // phone's toolbar sliding away in the middle of a scroll moves nothing. Under a finger the scene uses the raw
  // scrollY of the frame; with a mouse wheel it eases toward it, at the same pace on any refresh rate.
  const spacer = $('.hold .spacer'), cv = $('#cv'), sheen = $('.cv-sheen i'), barPg = $('#bar-pg'), beam = $('#beam');
  const raw = coarse || reduce;
  let vw = innerWidth, vh = innerHeight, vhNow = vh, docH = 0, maxY = 0, coverL = 1;
  let sy = Math.max(0, window.scrollY), lastY = sy, dir = 1, speed = 0, hue0 = 0, lastT = 0, running = false, need = true, drawn = -1;
  let cvHidden = false, cvOp = '', uvOn = false, curPage = '';
  const ptr = { x: vw / 2, y: vh * 0.4, nx: 0.5, has: false };

  // All layout reads live here. full: also take the viewport size again (first run, a width change, a turned phone,
  // a desktop window made taller). Otherwise only the places of things are measured again (fonts in, a new print run).
  function measure(full) {
    if (full) { vw = innerWidth; vh = innerHeight; }
    vhNow = innerHeight;
    const y0 = window.scrollY;
    docH = document.documentElement.scrollHeight; maxY = Math.max(0, docH - vhNow);
    coverL = Math.max(1, spacer.offsetHeight || vh * 0.8);
    leaves.forEach((l, i) => { const b = l.el.getBoundingClientRect(); l.top = (i || reduce) ? b.top + y0 : 0; l.h = b.height; l.left = b.left; });   // the first leaf is pinned under the cover, so its place is the top (with reduced motion it simply follows the cover)
    const wide = vw >= 760;
    entries.forEach(e => { const b = e.el.getBoundingClientRect(); e.top = b.top + y0 + (wide ? ((b.left - e.leaf.left) / Math.max(1, vw)) * 130 : 0); e.t = -1; });
    need = true;
  }

  const ease = t => 1 - Math.pow(1 - t, 3);
  function landAll() { entries.forEach(e => { e.st.style.transform = ''; e.st.style.opacity = ''; e.cap.style.opacity = ''; }); }
  // the ring of ink a stamp leaves when it lands: a one-off, transform and opacity only, started without touching layout
  function splash(e, force) {
    if (uvOn || !e.sp.animate) return;
    e.sp.animate([{ opacity: 0.5 + force * 0.5, transform: 'scale(.55)' }, { opacity: 0, transform: `scale(${(1 + force * 0.25).toFixed(3)})` }], { duration: 500, easing: 'ease-out' });
  }

  function frame(now) {
    running = false;
    const dt = lastT ? Math.min(64, Math.max(1, now - lastT)) : 16.7; lastT = now;
    const y = clamp(window.scrollY, 0, maxY);            // the rubber band at either end of the page changes nothing
    const dy = y - lastY; lastY = y; if (dy) dir = dy > 0 ? 1 : -1;
    speed += (dy / dt * 16.7 - speed) * (1 - Math.exp(-dt / 39));
    if (raw) sy = y; else { sy += (y - sy) * (1 - Math.exp(-dt / 67)); if (Math.abs(y - sy) < 0.4) sy = y; }

    if (sy !== drawn || need) {
      drawn = sy; need = false;
      // the cover swings up on its hinge and out of the way
      if (!reduce) {
        const c = clamp(sy / coverL);
        if (c >= 1) { if (!cvHidden) { cvHidden = true; cv.style.visibility = 'hidden'; } }      // it is fully faded by then
        else {
          if (cvHidden) { cvHidden = false; cv.style.visibility = ''; }
          cv.style.transform = `rotateX(${((c * c * (3 - 2 * c)) * 98).toFixed(2)}deg)`;
          const op = c > 0.78 ? (1 - (c - 0.78) / 0.22).toFixed(3) : '';
          if (op !== cvOp) { cvOp = op; cv.style.opacity = op; }
          if (coarse) sheen.style.transform = `translate3d(${(-140 + c * 400 + (ptr.nx - 0.5) * 50).toFixed(1)}%,0,0) skewX(-11deg)`;
          else { cv.style.setProperty('--ga', ((ptr.nx - 0.5) * 50 + c * 60).toFixed(1)); cv.style.setProperty('--gp', (30 + (ptr.nx - 0.5) * 60 + c * 80).toFixed(1)); }
        }
      }

      // foil, numerals and stamps on the pages near the screen
      const hh = (hue0 + sy * 0.32 + ptr.nx * 150) % 360;
      let cur = null;
      for (const l of leaves) {
        if (l.top <= sy + vh * 0.45) cur = l;
        if (!l.near) continue;
        l.film.style.transform = `translate3d(0,${(-((((sy - l.top) * 0.55 + ptr.nx * 190 + hue0) % 480) + 480) % 480).toFixed(1)}px,0)`;
        if (l.kb) { l.kb.style.transform = `rotate(${(hh * 2).toFixed(1)}deg)`; if (!reduce) l.ki.style.transform = `rotate(${((sy - l.top) * 0.06).toFixed(2)}deg)`; }
        if (l.num && !reduce) l.num.style.transform = `translate3d(0,${(clamp((l.top - sy) / vh, -1, 1) * 22).toFixed(1)}px,0)`;
        if (uvOn && fine) { l.uvl.style.setProperty('--bx', (ptr.x - l.left).toFixed(0) + 'px'); l.uvl.style.setProperty('--by', (ptr.y + y - l.top).toFixed(0) + 'px'); }
      }
      if (!reduce) for (const e of entries) {
        if (!e.leaf.near) continue;
        const t = clamp((sy + vh * 0.87 - e.top) / (vh * 0.19));
        if (t === e.t) continue;
        const was = e.t; e.t = t;
        if (t >= 1) {
          e.st.style.transform = ''; e.st.style.opacity = ''; e.cap.style.opacity = '';
          if (was >= 0 && was < 1 && dir > 0) splash(e, clamp(Math.abs(speed) / 46));
        } else {
          const k = ease(t);
          e.st.style.transform = `rotate(${(e.r + (1 - k) * (e.r > 0 ? 6 : -6)).toFixed(2)}deg) scale(${(1 + (1 - k) * 0.55).toFixed(3)})`;
          e.st.style.opacity = clamp(t * 3.4).toFixed(3);
          e.cap.style.opacity = clamp((t - 0.55) / 0.45).toFixed(3);
        }
      }

      // where we are in the booklet
      const page = (!cur || (!reduce && sy < coverL * 0.8)) ? 'Cover' : `Page ${pad2(leaves.indexOf(cur) + 1)} of ${pad2(leaves.length)} · ${cur.name}`;
      if (page !== curPage) { curPage = page; barPg.textContent = page; }

      if (uvOn) beam.style.transform = `translate3d(${ptr.x.toFixed(0)}px,${ptr.y.toFixed(0)}px,0)`;
    }
    if (Math.abs(y - sy) > 0.4 || Math.abs(speed) > 0.3) kick(); else { lastT = 0; speed = 0; }
  }
  function kick() { if (!running && !document.hidden) { running = true; requestAnimationFrame(frame); } }
  function redraw() { need = true; kick(); }

  const io = 'IntersectionObserver' in window ? new IntersectionObserver(list => { list.forEach(x => { const l = leaves.find(l => l.el === x.target); if (l) { l.near = x.isIntersecting; l.el.classList.toggle('near', l.near); } }); redraw(); }, { rootMargin: '70% 0px 70% 0px' }) : null;
  leaves.forEach(l => { if (io) io.observe(l.el); else { l.near = true; l.el.classList.add('near'); } });

  addEventListener('scroll', kick, { passive: true });
  // A resize that only changes the height on a touch screen is the browser's toolbar coming or going: nothing is
  // laid out again for it. A new width, a turned phone or a resized desktop window measures everything again.
  let rz;
  function relayout() { clearTimeout(rz); rz = setTimeout(() => { measure(true); kick(); }, 120); }
  addEventListener('resize', () => { vhNow = innerHeight; maxY = Math.max(0, docH - vhNow); if (coarse && innerWidth === vw) return; relayout(); });
  addEventListener('orientationchange', relayout);
  addEventListener('pointermove', e => { ptr.x = e.clientX; ptr.y = e.clientY; ptr.nx = e.clientX / Math.max(1, vw); ptr.has = true; redraw(); }, { passive: true });
  addEventListener('touchmove', e => { const t = e.touches[0]; if (!t) return; ptr.x = t.clientX; ptr.y = t.clientY; ptr.nx = t.clientX / Math.max(1, vw); redraw(); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { lastT = 0; redraw(); } });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measure(false); kick(); });
  addEventListener('load', () => { measure(false); kick(); });

  // the year tabs travel through the booklet instead of jumping
  $('#tabs').addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const l = leaves.find(l => '#' + l.el.id === a.getAttribute('href')); if (!l) return;
    e.preventDefault();
    scrollTo({ top: Math.max(0, Math.round(l.top - 78)), behavior: reduce ? 'auto' : 'smooth' });
    try { history.replaceState(null, '', a.getAttribute('href')); } catch (_) { /* a sandbox may refuse; the scroll is what matters */ }
    const h = $('h2', l.el); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  });

  // ---------- the lamp, a new run, the menu ----------
  $$('.uvbtn').forEach(b => b.addEventListener('click', () => {
    const on = !body.classList.contains('uv'); body.classList.toggle('uv', on); uvOn = on;
    $$('.uvbtn').forEach(x => x.setAttribute('aria-pressed', on));
    if (!ptr.has) { ptr.x = vw / 2; ptr.y = vh * 0.42; }
    redraw();
  }));
  $$('.reprint').forEach(b => b.addEventListener('click', () => {
    const p = $('#press'); if (!reduce) { p.classList.remove('go'); void p.offsetWidth; p.classList.add('go'); }
    printRun((Math.random() * 2 ** 31) >>> 0).then(() => { if (reduce) landAll(); });
  }));
  const mb = $('#top .menu'), menu = $('#menu');
  mb.addEventListener('click', () => { const o = menu.hidden; menu.hidden = !o; mb.setAttribute('aria-expanded', o); mb.textContent = o ? 'Close' : 'Menu'; });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !menu.hidden) mb.click(); });

  printRun((Math.random() * 2 ** 31) >>> 0);
  measure(true); kick();                                // the stamps are on the page by now; the patterns arrive a moment later
})();
