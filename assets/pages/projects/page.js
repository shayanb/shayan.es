// Projects: builds everything from window.PROJECTS (which build-data.js makes from _data/index/projects.yml), then one
// requestAnimationFrame loop follows the scroll.
// Nothing here blocks or hijacks scrolling. The sheets are position:sticky, so the browser itself slides each one
// over the last; the loop only draws the firewall and writes a few transforms on the sheet that is coming in.
'use strict';
(function () {
  const D = (window.PROJECTS || []).filter(p => p && p.name);           // YAML order: the register
  D.forEach(p => { p.shots = p.shots || []; p.media = p.media || []; p.descr = p.descr || ''; p.status = p.status || ''; p.title = p.title || p.name; });
  const S = D.slice().sort((a, b) => ((a.sheet || 1e9) - (b.sheet || 1e9)) || (D.indexOf(a) - D.indexOf(b)));   // the sheets, by importance
  S.forEach((p, i) => { p._sheet = i + 1; });
  const $ = (s, el) => (el || document).querySelector(s), $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pad = (n, w) => String(n).padStart(w, '0');
  function rng(seed) { let a = seed | 0; return function () { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // ---- the papers: one is picked per visit, Reprint moves to another ----
  const PAPERS = [
    { name: 'classic blue', paper: '#1c4b9d', hi: '#2659b0', desk: '#0a1630', line: '#f3f7ff', dim: 'rgba(243,247,255,.72)', faint: 'rgba(243,247,255,.3)', grid: 'rgba(243,247,255,.07)', grid2: 'rgba(243,247,255,.13)', accent: '#ffd166', shade: 'rgba(3,10,30,.5)', photo: '#f6f3ea', scheme: 'dark' },
    { name: 'night navy', paper: '#0f2147', hi: '#172f61', desk: '#050b1b', line: '#e9f0ff', dim: 'rgba(233,240,255,.72)', faint: 'rgba(233,240,255,.28)', grid: 'rgba(233,240,255,.055)', grid2: 'rgba(233,240,255,.11)', accent: '#ffc857', shade: 'rgba(0,0,0,.5)', photo: '#f2efe6', scheme: 'dark' },
    { name: 'whiteprint', paper: '#e9eef0', hi: '#f7fafb', desk: '#b7c1c8', line: '#16388c', dim: 'rgba(22,56,140,.8)', faint: 'rgba(22,56,140,.32)', grid: 'rgba(22,56,140,.07)', grid2: 'rgba(22,56,140,.14)', accent: '#c9341a', shade: 'rgba(90,110,130,.3)', photo: '#ffffff', scheme: 'light' },
  ];
  let seed = (Math.random() * 0x7fffffff) | 0, paperIdx = seed % PAPERS.length;

  // ---- facts, all computed from the data ----
  const dateOf = p => (p.start && p.end && p.start !== p.end) ? p.start + '\u2013' + p.end : String(p.year || p.start || '');
  const allYears = D.flatMap(p => [p.year, p.start, p.end].filter(Boolean));
  const nShots = D.reduce((n, p) => n + p.shots.length, 0);
  const byStatus = {}; D.forEach(p => { if (p.status) byStatus[p.status] = (byStatus[p.status] || 0) + 1; });
  const stClass = s => /^[a-z][a-z-]*$/.test(s) ? s : '';
  const ghPath = u => { try { return new URL(u).pathname.replace(/^\/|\/$/g, ''); } catch (e) { return u; } };
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } };
  const siteLabel = u => { const h = host(u); return h === 'github.com' ? ['GitHub', ghPath(u)] : h === 'arxiv.org' ? ['Paper', h] : ['Website', h]; };

  // images: the optimised copy in img/ when img-manifest.js lists one, otherwise the image at its YAML path on the site.
  // If a copy is listed but missing, the <img> falls back to the site's own file once.
  const SITE = (window.PAGE && window.PAGE.site) || '';
  const remote = src => /^https?:/.test(src) ? src : SITE + (String(src).charAt(0) === '/' ? '' : '/') + src;
  const imgAttrs = (local, src) => local ? `src="${esc(local)}"${src ? ` data-remote="${esc(remote(src))}"` : ''}` : `src="${esc(remote(src))}" class="remote"`;
  document.addEventListener('error', e => { const t = e.target; if (t && t.tagName === 'IMG' && t.dataset.remote) { const r = t.dataset.remote; delete t.dataset.remote; t.classList.add('remote'); t.src = r; } }, true);

  // the descriptions may carry links and line breaks: keep those, drop every other tag
  function clean(html) {
    const t = document.createElement('template'); t.innerHTML = html;
    (function walk(n) { Array.from(n.childNodes).forEach(c => { if (c.nodeType !== 1) return; walk(c); if (c.tagName === 'A') { const h = c.getAttribute('href') || ''; Array.from(c.attributes).forEach(a => c.removeAttribute(a.name)); c.setAttribute('href', h.charAt(0) === '/' ? SITE + h : h); c.setAttribute('target', '_blank'); c.setAttribute('rel', 'noopener'); } else if (c.tagName !== 'BR') c.replaceWith(...c.childNodes); }); })(t.content);
    return t.innerHTML;
  }
  const paras = html => html.split(/(?:\s*<br\s*\/?>\s*){2,}/i).map(s => s.trim()).filter(Boolean).map(s => '<p>' + clean(s) + '</p>').join('');

  // ---- build ----
  const N = S.length;
  $('#k-count').textContent = N; $('#k-years').textContent = allYears.length ? Math.min(...allYears) + ' to ' + Math.max(...allYears) : '';
  $('#reg-hand').textContent = Object.keys(byStatus).map(s => byStatus[s] + ' ' + (s === 'active' ? 'still active' : s)).concat(nShots + ' photos attached').join(', ') + '.';

  const zones = '<div class="zones t" aria-hidden="true">' + [1, 2, 3, 4, 5, 6].map(n => '<span>' + n + '</span>').join('') + '</div><div class="zones l" aria-hidden="true">' + ['A', 'B', 'C', 'D'].map(n => '<span>' + n + '</span>').join('') + '</div>';

  function sheetHTML(p) {
    const no = pad(p._sheet, 2), date = dateOf(p), repo = p.github ? ghPath(p.github) : '', sc = stClass(p.status);
    const links = [];
    if (p.github) links.push(`<a class="btn" href="${esc(p.github)}" target="_blank" rel="noopener">GitHub <small>${esc(repo)}</small></a>`);
    if (p.website) { const l = siteLabel(p.website); links.push(`<a class="btn" href="${esc(p.website)}" target="_blank" rel="noopener">${l[0]} <small>${esc(l[1])}</small></a>`); }
    const photos = p.shots.length ? `<div class="photos" aria-label="Screenshots of ${esc(p.title)}">` + p.shots.map((s, k) =>
      `<button type="button" class="photo" data-k="${k}" aria-label="Open screenshot ${k + 1} of ${p.shots.length}"><img ${imgAttrs(s.thumb, s.src)}${s.w && s.h ? ` width="${s.w}" height="${s.h}"` : ''} loading="lazy" decoding="async" alt="${esc(p.title)}, screenshot ${k + 1} of ${p.shots.length}"></button>`).join('') + '</div>' : '';
    const reading = p.media.length ? `<div class="reading"><h3>Further reading (${p.media.length})</h3><ul>` + p.media.map(m => `<li><a href="${esc(m.link)}" target="_blank" rel="noopener"><span>${esc(m.name)}</span><b aria-hidden="true">↗</b></a></li>`).join('') + '</ul></div>' : '';
    const logo = p.logo && (p.logo.img || p.logo.src) ? `<div class="logo${p.logo.dark ? ' dark' : ''}"><img ${imgAttrs(p.logo.img, p.logo.src)} width="120" height="120" alt="${esc(p.title)} logo" loading="lazy" decoding="async"></div>` : '';
    return `<article class="sheet proj${p.shots.length ? '' : ' noshots'}" id="${esc(p.id)}" data-no="${no}" aria-labelledby="t-${esc(p.id)}">
      <i class="crease v" aria-hidden="true"></i><i class="crease h" aria-hidden="true"></i>
      <div class="frame">${zones}
        <div class="phead">
          <div><h2 id="t-${esc(p.id)}"${p.title.length > 20 ? ' class="long"' : ''}>${esc(p.title)}</h2>${p.sub ? `<p class="sub">${esc(p.sub)}</p>` : ''}</div>
          ${logo}
        </div>
        <div class="sch-wrap"><div class="sch-clip"><div class="sch-in"><svg class="sch" role="img" aria-label="A generated schematic, decoration only"></svg><span class="sch-note a" aria-hidden="true"></span><span class="sch-note b" aria-hidden="true"></span></div><i class="sch-plot" aria-hidden="true"></i></div></div>
        <div class="descr">${paras(p.descr)}</div>
        ${photos}
        ${links.length ? `<p class="links">${links.join('')}</p>` : ''}
        ${reading}
        <dl class="tblock">
          <div class="tb-project"><dt>Project</dt><dd>${esc(p.name)}</dd></div>
          <div class="tb-sheet"><dt>Sheet</dt><dd>${no} / ${pad(N, 2)}</dd></div>
          <div class="tb-date"><dt>Date</dt><dd>${esc(date)}</dd></div>
          <div class="tb-status"><dt>Status</dt><dd>${esc(p.status)}</dd>${p.status ? `<span class="stamp ${sc}" aria-hidden="true">${esc(p.status)}</span>` : ''}</div>
          <div class="tb-repo"><dt>Repo</dt><dd>${esc(repo)}</dd></div>
          <div class="tb-scale"><dt>Scale</dt><dd>NTS</dd></div>
        </dl>
      </div>
    </article>`;
  }
  const foot = $('#end');
  foot.insertAdjacentHTML('beforebegin', S.map(sheetHTML).join(''));
  $('#register .frame').insertAdjacentHTML('afterbegin', zones); $('#end .frame').insertAdjacentHTML('afterbegin', zones);
  $('#register').dataset.no = '00'; foot.dataset.no = 'END';
  // the register keeps the YAML order; its first column says which sheet in the scroll each project is
  $('#reg-rows').innerHTML = D.map(p => `<a class="rrow" role="row" href="#${esc(p.id)}"><span class="no" role="cell">${pad(p._sheet, 2)}</span><span class="ti" role="cell">${esc(p.title)}<small>${esc(dateOf(p))}</small></span><span class="da" role="cell">${esc(dateOf(p))}</span><span class="st ${stClass(p.status)}" role="cell">${esc(p.status)}</span></a>`).join('');

  const hero = $('#hero'), pin = $('#hero .pin'), hframe = $('.hframe'), strip = $('.hstrip'), canvas = $('#wall');
  const stack = $('#stack'), sheets = $$('.sheet', stack), projSheets = $$('.sheet.proj', stack);
  const wall = window.Wall(canvas);
  // the few things on each sheet that follow the scroll
  const revs = sheets.map(s => ({ clip: $('.sch-clip', s), inn: $('.sch-in', s), plot: $('.sch-plot', s), stamp: $('.stamp', s), photos: $('.photos', s), rot: -6, stOp: 1 }));

  // ---- per-visit randomness ----
  function gridTile(p) {
    try {
      const c = document.createElement('canvas'), k = 2; c.width = c.height = 100 * k; const x = c.getContext('2d'); x.scale(k, k);
      x.fillStyle = p.grid; for (let i = 0; i < 100; i += 20) { x.fillRect(i, 0, 1, 100); x.fillRect(0, i, 100, 1); }
      x.fillStyle = p.grid2; x.fillRect(0, 0, 1, 100); x.fillRect(0, 0, 100, 1);
      root.style.setProperty('--gridimg', 'url(' + c.toDataURL('image/png') + ')'); root.classList.add('tiled');
    } catch (e) { root.classList.remove('tiled'); }
  }
  function setPaper() {
    const p = PAPERS[paperIdx], s = root.style;
    s.setProperty('--paper', p.paper); s.setProperty('--paper-hi', p.hi); s.setProperty('--desk', p.desk); s.setProperty('--line', p.line); s.setProperty('--dim', p.dim); s.setProperty('--faint', p.faint);
    s.setProperty('--grid', p.grid); s.setProperty('--grid2', p.grid2); s.setProperty('--accent', p.accent); s.setProperty('--shade', p.shade); s.setProperty('--photo', p.photo); s.setProperty('color-scheme', p.scheme);
    gridTile(p);
    wall.setColors({ line: p.line, dim: p.dim, faint: p.faint, accent: p.accent, paper: p.paper });
    $('#print-info').textContent = 'Paper: ' + p.name + '. Print no. ' + (1000 + seed % 9000) + '.';
  }
  // rubber-stamp ink: a speckled mask, new on every print
  function inkMask() {
    const c = document.createElement('canvas'); c.width = 120; c.height = 60; const x = c.getContext('2d'), r = rng(seed ^ 0x5bd1e995);
    x.fillStyle = '#000'; x.fillRect(0, 0, 120, 60); x.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 520; i++) { x.globalAlpha = 0.25 + r() * 0.75; const s = r() < 0.86 ? 0.5 + r() * 1.1 : 1.5 + r() * 2.2; x.beginPath(); x.arc(r() * 120, r() * 60, s, 0, 6.3); x.fill(); }
    try { root.style.setProperty('--ink', 'url(' + c.toDataURL('image/png') + ')'); } catch (e) {}
  }
  function randomize() {
    inkMask();
    sheets.forEach((s, i) => {
      const r = rng(seed ^ (i + 1) * 2654435761), R = revs[i];
      s.style.setProperty('--cx', (28 + r() * 44).toFixed(1) + '%'); s.style.setProperty('--cy', (34 + r() * 32).toFixed(1) + '%');
      R.rot = +((r() < 0.5 ? -1 : 1) * (4 + r() * 9)).toFixed(1); R.stOp = R.stamp && R.stamp.classList.contains('completed') ? 0.86 : 1;
      const lg = $('.logo', s); if (lg) lg.style.setProperty('--lr', ((r() - 0.5) * 9).toFixed(1) + 'deg');
      const box = $('.photos', s);
      if (box) {
        const ph = $$('.photo', box); for (let k = ph.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [ph[k], ph[j]] = [ph[j], ph[k]]; }
        ph.forEach(b => { box.appendChild(b); b.style.setProperty('--r', ((r() - 0.5) * 5.4).toFixed(1) + 'deg'); b.style.setProperty('--tr', ((r() - 0.5) * 12).toFixed(1) + 'deg'); const n = $('.n', b); if (n) n.remove(); });
        if (ph.length > 1) ph[0].insertAdjacentHTML('beforeend', `<span class="n" aria-hidden="true">${ph.length} photos</span>`);
      }
      const p = S[projSheets.indexOf(s)];
      if (p) {
        const notes = []; if (p.status) notes.push(p.status === 'active' ? 'still active' : p.end ? p.status + ' ' + p.end : p.status);
        if (p.shots.length) notes.push(p.shots.length + (p.shots.length > 1 ? ' photos attached' : ' photo attached'));
        if (p.media.length) notes.push('further reading: ' + p.media.length);
        $('.sch-note.a', s).textContent = 'fig. ' + p._sheet; $('.sch-note.b', s).textContent = notes.length ? notes[Math.floor(r() * notes.length)] : '';
      }
    });
    lastE.length = 0;
  }
  function drawSchematics() {
    const sizes = projSheets.map(s => { const w = $('.sch-wrap', s); return [w.clientWidth, w.clientHeight]; });       // read first, then build
    projSheets.forEach((s, i) => { const W = sizes[i][0], H = sizes[i][1]; if (W > 40 && H > 40) window.Schematic.build($('.sch', s), S[i], W, H, seed); });
  }

  // ---- measuring, once: on load, when the fonts are in, and when the WIDTH changes ----
  // vh is the large viewport (100lvh, read from the pinned stage). It is never read again while scrolling, so a
  // phone toolbar that slides away mid-scroll changes nothing here.
  let vh = innerHeight, vw = innerWidth, heroH = 0, topH = 56, hfH = 0;
  const tops = [], hs = [], sticks = [];
  function measure() {
    vw = innerWidth;
    topH = $('#top').offsetHeight; root.style.setProperty('--top', topH + 'px');
    vh = reduced ? innerHeight : (pin.offsetHeight || innerHeight);
    heroH = hero.offsetHeight; hfH = hframe.offsetHeight;
    const stripH = strip.offsetHeight, base = stack.getBoundingClientRect().top + scrollY;
    const gap = sheets.length > 1 ? (parseFloat(getComputedStyle(sheets[0]).marginBottom) || 0) : 0;
    sheets.forEach((s, i) => { hs[i] = s.offsetHeight; });
    let y = base;
    sheets.forEach((s, i) => { tops[i] = y; sticks[i] = Math.min(0, vh - hs[i]); s.style.setProperty('--stick', sticks[i] + 'px'); y += hs[i] + (i < sheets.length - 1 ? gap : 0); });
    // the scroll cue sits at the foot of the drawing, just above the notes
    root.style.setProperty('--cue-bottom', (stripH + (vw >= 900 ? 26 : 8) + 10) + 'px');
    wall.setOptions({ fine, counts: vw < 900, hint: !reduced });
  }

  // ---- the loop ----
  let sy = Math.max(0, scrollY), last = 0, running = false, vel = 0, tCount = 0, pinOff = false;
  const lastE = [], hidden = [], lives = [];
  const cGaps = $('#c-gaps'), cDrop = $('#c-drop'), cThru = $('#c-thru');
  let mx = -1, my = -1, pointerMoved = false;

  // what follows the scroll on one sheet: the schematic is wiped on, the stamp lands, the photos rise.
  // Six style writes at most, transforms and opacity only, and only when the sheet's progress changed.
  function reveal(i, e) {
    const R = revs[i];
    if (R.clip) { const a = vw < 900 ? 0.16 : 0.06, w = clamp((e - a) / (0.94 - a), 0, 1), k = ((1 - w) * 100).toFixed(2); R.clip.style.transform = 'translate3d(-' + k + '%,0,0)'; R.inn.style.transform = 'translate3d(' + k + '%,0,0)'; R.plot.style.opacity = Math.min(1, w * 14, (1 - w) * 14).toFixed(2); }
    if (R.stamp) { const sp = clamp((e - 0.62) * 6, 0, 1); R.stamp.style.opacity = (sp * R.stOp).toFixed(3); R.stamp.style.transform = 'translateY(-50%) rotate(' + R.rot + 'deg) scale(' + (1 + (1 - sp) * 0.9).toFixed(3) + ')'; }
    if (R.photos) { const pp = clamp((e - 0.34) * 3, 0, 1); R.photos.style.opacity = pp.toFixed(3); R.photos.style.transform = 'translate3d(0,' + ((1 - pp) * 26).toFixed(1) + 'px,0)'; }
  }
  function showStats() { const st = wall.stats(); cGaps.textContent = st.gaps + '/' + st.total; cDrop.textContent = pad(st.dropped % 100000, 4); cThru.textContent = pad(st.through % 100000, 4); }
  function update(dt, real) {
    // the firewall: its progress is the scroll through the pinned first screen
    const heroOn = real < heroH - vh + 4;
    if (!reduced && heroOn === pinOff) { pinOff = !heroOn; pin.style.visibility = heroOn ? '' : 'hidden'; }
    if (heroOn && !reduced) {
      wall.setProgress(clamp(sy / Math.max(1, heroH - vh * 2), 0, 1)); wall.frame(dt, Math.min(1.6, Math.abs(vel) / 1400));
      if (vw >= 900) { tCount += dt; if (tCount > 0.14) { tCount = 0; showStats(); } }
    }
    // sheets: the browser moves them. Here: do not paint the covered ones, and reveal the one coming in.
    const n = sheets.length;
    for (let i = 0; i < n; i++) {
      const hide = !reduced && ((i + 1 < n && real >= tops[i + 1]) || tops[i] > real + vh * 1.3);
      if (hide !== !!hidden[i]) { hidden[i] = hide; sheets[i].style.visibility = hide ? 'hidden' : ''; }
      const e = reduced ? 1 : clamp((real + vh - tops[i]) / (vh * 0.85), 0, 1), live = !reduced && !hide && e > 0;
      if (live !== !!lives[i]) { lives[i] = live; sheets[i].classList.toggle('live', live); }
      if (!hide && lastE[i] !== e) { lastE[i] = e; reveal(i, e); }
    }
    if (pointerMoved) { pointerMoved = false; if (fine && mx >= 0) crosshair(real, heroOn); }
    return heroOn;
  }
  function tick(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    const t0 = performance.now(), real = Math.max(0, scrollY), prev = sy;      // rubber-band scrolling can go below zero
    // a finger is followed exactly; a mouse wheel moves in steps, so there the wall alone eases toward the scroll
    if (coarse) sy = real; else { sy += (real - sy) * (1 - Math.exp(-dt / 0.07)); if (Math.abs(real - sy) < 0.4) sy = real; }
    vel += ((sy - prev) / dt - vel) * (1 - Math.exp(-dt / 0.09));
    const heroOn = update(dt, real);
    window.__ms = performance.now() - t0;                    // script cost of this frame, for testing
    if (!document.hidden && (heroOn || sy !== real)) requestAnimationFrame(tick); else { running = false; vel = 0; }
  }
  function kick() { if (reduced) { update(0, Math.max(0, scrollY)); return; } if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); } }

  // ---- crosshair readout (desktop). Positions come from the cached measurements, nothing is read from the layout. ----
  const xh = $('#xh'), xr = $('#xr');
  function crosshair(real, heroOn) {
    xh.style.setProperty('--mx', mx + 'px'); xh.style.setProperty('--my', my + 'px');
    if (!lb.hidden) { xh.classList.remove('on'); return; }
    let name = 'DETAIL A', top = topH + 4, h = hfH;
    for (let i = sheets.length - 1; i >= 0; i--) { if (hidden[i]) continue; const st = Math.max(tops[i] - real, sticks[i]); if (st < vh && my >= st) { name = 'SHEET ' + sheets[i].dataset.no; top = st + topH + 4; h = hs[i] - topH - 30; break; } }
    const x = mx - 30, y = my - top, w = vw - 60, inside = x >= 0 && y >= 0 && x <= w && y <= h;
    xh.classList.add('on');
    xr.textContent = 'X ' + pad(Math.max(0, Math.round(x)), 4) + '  Y ' + pad(Math.max(0, Math.round(y)), 4) + (inside ? '  ZONE ' + 'ABCD'[Math.min(3, Math.floor(y / h * 4))] + Math.min(6, Math.floor(x / w * 6) + 1) : '') + '  ' + name;
  }

  // ---- lightbox: a native sideways scroller ----
  const lb = $('#lb'), track = $('#lb-track'), cap = $('#lb-cap'), prevB = $('.lb-prev'), nextB = $('.lb-next');
  let lbN = 0, lbTitle = '', opener = null, lbRaf = 0;
  const lbIndex = () => Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
  function lbCap() { const i = clamp(lbIndex(), 0, lbN - 1); cap.textContent = lbTitle + '  ' + (i + 1) + ' / ' + lbN; prevB.disabled = i === 0; nextB.disabled = i === lbN - 1; }
  function lbGo(i) { track.scrollTo({ left: clamp(i, 0, lbN - 1) * track.clientWidth, behavior: reduced ? 'auto' : 'smooth' }); }
  function openLB(p, order, k, from) {
    opener = from; lbN = order.length; lbTitle = p.title;
    track.innerHTML = order.map((si, i) => { const s = p.shots[si]; return `<figure><img ${imgAttrs(s.full, s.src)}${s.w && s.h ? ` width="${s.w}" height="${s.h}"` : ''} alt="${esc(p.title)}, screenshot ${i + 1} of ${order.length}" ${i === k ? '' : 'loading="lazy"'} decoding="async"></figure>`; }).join('');
    lb.hidden = false; root.style.overflow = 'hidden'; track.scrollLeft = k * track.clientWidth; lbCap(); $('.lb-x').focus({ preventScroll: true });
  }
  function closeLB() { if (lb.hidden) return; lb.hidden = true; root.style.overflow = ''; track.innerHTML = ''; if (opener) opener.focus({ preventScroll: true }); }
  track.addEventListener('scroll', () => { if (!lbRaf) lbRaf = requestAnimationFrame(() => { lbRaf = 0; lbCap(); }); }, { passive: true });
  track.addEventListener('click', e => { if (e.target.tagName !== 'IMG') closeLB(); });
  $('.lb-x').addEventListener('click', closeLB); prevB.addEventListener('click', () => lbGo(lbIndex() - 1)); nextB.addEventListener('click', () => lbGo(lbIndex() + 1));
  stack.addEventListener('click', e => {
    const b = e.target.closest('.photo'); if (b) { const s = b.closest('.sheet'), p = S[projSheets.indexOf(s)], all = $$('.photo', s); openLB(p, all.map(x => +x.dataset.k), all.indexOf(b), b); return; }
    const row = e.target.closest('a.rrow'); if (row) { e.preventDefault(); goTo(row.getAttribute('href').slice(1)); }
  });
  function goTo(id) { const i = sheets.findIndex(s => s.id === id); if (i < 0) return; scrollTo({ top: tops[i] + 1, behavior: reduced ? 'auto' : 'smooth' }); try { history.replaceState(null, '', '#' + id); } catch (e) {} }

  // ---- reprint ----
  const sweep = $('#sweep');
  const stillWall = () => { if (reduced) { wall.still(0.6); showStats(); } };
  function apply() { setPaper(); randomize(); drawSchematics(); wall.setSeed(seed); stillWall(); kick(); }
  function reprint() {
    seed = (Math.random() * 0x7fffffff) | 0; paperIdx = (paperIdx + 1 + seed % 2) % PAPERS.length;
    if (reduced) return apply();
    sweep.classList.remove('go'); void sweep.offsetWidth; sweep.classList.add('go'); setTimeout(apply, 340);
  }
  $$('.reprint').forEach(b => b.addEventListener('click', reprint));

  // ---- the tape menu (same behaviour on every page) ----
  (() => { const b = $('#top .menu'), m = $('#menu');
    b.addEventListener('click', () => { const o = m.hidden; m.hidden = !o; b.setAttribute('aria-expanded', o); b.textContent = o ? 'Close' : 'Menu'; });
    addEventListener('keydown', e => { if (e.key === 'Escape' && !m.hidden) b.click(); }); })();

  // ---- events ----
  addEventListener('scroll', kick, { passive: true });
  addEventListener('keydown', e => {
    if (!lb.hidden) { if (e.key === 'Escape') closeLB(); else if (e.key === 'ArrowLeft') { e.preventDefault(); lbGo(lbIndex() - 1); } else if (e.key === 'ArrowRight') { e.preventDefault(); lbGo(lbIndex() + 1); } return; }
    if ((e.key === 'r' || e.key === 'R') && !e.metaKey && !e.ctrlKey && !e.altKey && !/INPUT|TEXTAREA|SELECT/.test((e.target.tagName || ''))) reprint();
  });
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; mx = e.clientX; my = e.clientY; pointerMoved = true; if (!reduced) kick(); else if (fine) crosshair(Math.max(0, scrollY), scrollY < heroH - vh + 4); }, { passive: true });
  document.addEventListener('pointerleave', () => { xh.classList.remove('on'); });
  // the wall: the brick under the pointer is bracketed, a tap or click marks it and MoaV packets test it
  let downX = 0, downY = 0, downT = 0;
  canvas.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') wall.hover(e.offsetX, e.offsetY); }, { passive: true });
  canvas.addEventListener('pointerleave', () => wall.hover(-1, -1));
  canvas.addEventListener('pointerdown', e => { downX = e.clientX; downY = e.clientY; downT = performance.now(); }, { passive: true });
  canvas.addEventListener('pointerup', e => { if (reduced) return; if (Math.abs(e.clientX - downX) < 10 && Math.abs(e.clientY - downY) < 10 && performance.now() - downT < 500) { wall.tap(e.offsetX, e.offsetY); kick(); } }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });

  // Resizing. A phone toolbar sliding in or out changes only the height: that is ignored on touch devices, so nothing
  // is re-measured and no canvas is resized in the middle of a scroll. A new width (or a turned phone) is a real relayout.
  let rT = 0, lastW = innerWidth, lastH = innerHeight;
  function relayout() {
    const widthChanged = innerWidth !== lastW; lastW = innerWidth; lastH = innerHeight;
    measure(); if (wall.resize()) stillWall();
    if (widthChanged) { randomize(); drawSchematics(); }
    lastE.length = 0; kick();
  }
  addEventListener('resize', () => { if (innerWidth === lastW && (coarse || innerHeight === lastH)) return; clearTimeout(rT); rT = setTimeout(relayout, 140); });
  if (window.ResizeObserver) { let first = true, sw = 0, sh = 0; new ResizeObserver(en => { const r = en[0].contentRect; if (first) { first = false; sw = r.width; sh = r.height; return; } if (Math.abs(r.width - sw) < 1 && Math.abs(r.height - sh) < 1) return; sw = r.width; sh = r.height; clearTimeout(rT); rT = setTimeout(() => { measure(); lastE.length = 0; kick(); }, 140); }).observe(stack); }

  // ---- go ----
  measure(); setPaper(); wall.setSeed(seed); wall.resize(); randomize(); drawSchematics(); stillWall();
  const settle = () => {
    measure(); drawSchematics(); wall.resize(); wall.refresh(); stillWall(); lastE.length = 0;
    const id = location.hash.slice(1); if (id && sheets.some(s => s.id === id)) scrollTo(0, tops[sheets.findIndex(s => s.id === id)] + 1);
    kick();
  };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(settle); else addEventListener('load', settle);
  kick();
})();
