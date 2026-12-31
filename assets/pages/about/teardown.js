// Teardown: the About page comes apart as you scroll.
// Everything the page says comes from window.ABOUT, which build-data.js makes in the browser from the site's YAML
// (_data/index/about.yml, skills.yml and the owner in _config.yml, handed over by about.html).
// One requestAnimationFrame loop follows scrollY and moves transforms and opacities only:
// on touch screens it uses this frame's scrollY as it is, so the scene never drifts against the finger;
// with a mouse wheel it eases toward it. The loop stops when nothing is moving.
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const D = window.ABOUT || {};
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = matchMedia('(pointer: coarse)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const RAD = Math.PI / 180;
  function rngFrom(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const shuffle = (arr, r) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const pad2 = n => String(n).padStart(2, '0');
  const WORDS_N = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

  // ---- what changes per visit ----
  const BENCHES = [
    { name: 'manual cream', paper: '#f2eee4', paper2: '#e7e0d0', ink: '#1c1a17', dim: '#5a5449', sig: '#c0390f', sec: '#1d4f91' },
    { name: 'bench grey', paper: '#e4e6e3', paper2: '#d5d8d4', ink: '#15181a', dim: '#4a5155', sig: '#b5301a', sec: '#0f6a66' },
    { name: 'shop green', paper: '#e7ecdd', paper2: '#d8dfca', ink: '#162019', dim: '#485446', sig: '#b23c10', sec: '#1e4f8f' },
    { name: 'blueline', paper: '#eceff3', paper2: '#dce1e9', ink: '#131d2b', dim: '#485364', sig: '#1b55c8', sec: '#b8431c' }
  ];
  const TREAT_ALL = [
    { k: 'tone', n: 'single-ink plate' }, { k: 'dots', n: 'halftone plate' },
    { k: 'lines', n: 'line-screen plate' }, { k: 'contour', n: 'contour plate' }
  ];
  const PIC = D.portrait || {};
  const TREAT = PIC.plates ? TREAT_ALL.filter(t => PIC.plates.includes(t.k)) : [];
  const PLATE_WORDS = D.plates || [];
  const AR = 787 / 720;
  // how far the stack leans with scroll speed: a small flourish, and smaller still under a finger
  const TILT = coarse ? .06 : .12, TILT_MAX = coarse ? 4 : 7;

  const stage = $('#stage'), stack = $('#stack'), hero = $('#hero'), pin = $('.pin'), rdP = $('#rd-p');
  const metersEl = $('#meters'), benchEl = $('#bench');
  let figs = [];
  let seed = 0, bench = null, plates = [], labs = [], meters = [], rows = [];
  let L = {};           // layout numbers for the stack
  // the viewport is read here and on a real resize only, never in the frame loop
  let vw = innerWidth, vh = innerHeight, heroH = 1, pinH = vh, maxY = 0;

  // ---- the page's words, from window.ABOUT ----
  function buildContent() {
    const o = D.owner || {};
    if (o.name) $('#h-name').textContent = o.name;
    if (o.job) $('#tag').textContent = o.job;
    if (D.lede) $('#lede').innerHTML = D.lede;

    // Who I Am: one step per item, any number of them
    const story = D.story || [], steps = $('#steps');
    story.forEach((s, i) => {
      const a = el('article', 'step');
      const fig = el('div', 'fig'); a.appendChild(fig);
      const txt = el('div', 'txt');
      const cap = el('p', 'cap', '<b></b><span></span>');
      $('b', cap).textContent = 'Fig. ' + (i + 2); $('span', cap).textContent = s.caption || '';
      txt.appendChild(cap);
      const no = el('span', 'no'); no.textContent = 'Step ' + pad2(i + 1); txt.appendChild(no);
      (s.text || []).forEach(p => txt.appendChild(el('p', '', p)));
      a.appendChild(txt); steps.appendChild(a);
      figs.push({ el: fig, name: s.figure || '', key: (s.caption || '') + '|' + (s.text || []).join(' ').slice(0, 160) });
    });
    const n = story.length;
    $('#st-count').textContent = 'Disassembly' + (n ? ', in ' + (WORDS_N[n] || n) + (n === 1 ? ' step' : ' steps') : '');

    // the code under the last step
    const code = D.code || [], last = steps.lastElementChild;
    if (code.length && last) {
      const names = { '↑': 'up', '↓': 'down', '←': 'left', '→': 'right' };
      const b = el('button', 'keys'); b.id = 'keys'; b.type = 'button';
      b.setAttribute('aria-label', 'Enter the code: ' + code.map(k => names[k] || k).join(', '));
      code.forEach(k => { const sp = el('span'); sp.textContent = k; b.appendChild(sp); });
      const note = el('p', 'keysnote'); note.id = 'keysnote'; note.setAttribute('role', 'status');
      $('.txt', last).append(b, note);
    }

    // what comes next, then the parts list
    if (D.next && D.next.text) {
      const nx = $('#nx'); $('b', nx).textContent = D.next.label || 'Next'; $('span', nx).innerHTML = D.next.text; nx.hidden = false;
    }
    const hl = D.highlights || [], bom = $('#bom');
    hl.forEach((h, i) => {
      const tr = el('tr', '', '<td><i class="mk" aria-hidden="true"></i></td><td></td><td><strong></strong></td><td></td>');
      const td = $$('td', tr);
      td[0].appendChild(document.createTextNode('JH-' + pad2(i + 1))); td[1].textContent = h.years || '';
      $('strong', tr).innerHTML = h.title || ''; td[3].innerHTML = h.text || '';
      bom.appendChild(tr);
    });
    $('#jh-count').textContent = hl.length + (hl.length === 1 ? ' item' : ' items');

    // component groups
    const groups = D.groups || [], gEl = $('#groups'), letter = i => String.fromCharCode(65 + i % 26);
    groups.forEach((g, gi) => {
      const d = el('div', 'grp', '<p class="kick"></p><h3></h3><ul class="comp"></ul>');
      $('.kick', d).textContent = 'Group ' + letter(gi); $('h3', d).innerHTML = g.title || '';
      (g.items || []).forEach((it, ii) => {
        const li = el('li', '', '<i class="bal" aria-hidden="true"><b></b></i><strong></strong><span></span>');
        const tag = letter(gi) + (ii + 1);
        $('.bal', li).insertBefore(document.createTextNode(tag), $('.bal b', li)); $('.bal b', li).textContent = tag;
        $('strong', li).innerHTML = it.title || ''; $('span', li).innerHTML = it.text || '';
        $('.comp', d).appendChild(li);
      });
      gEl.appendChild(d);
    });
    const gn = groups.length;
    $('#g-count').textContent = gn === 0 ? '' : gn === 1 ? 'A' : gn === 2 ? 'A and B' : 'A to ' + letter(gn - 1);
    if (gn) $('#parts').setAttribute('aria-label', groups.map(g => (g.title || '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&')).filter(Boolean).join(' and '));

    // the last sheet
    const c = D.contact || {};
    if (c.title) $('#h-close').textContent = c.title;
    if (c.text) $('#c-text').innerHTML = c.text;
    if (c.button) $('#c-btn-t').textContent = c.button;
    if (c.link) $('#c-btn').href = c.link;
  }

  // ---- build ----
  function setBench(r) {
    bench = BENCHES[Math.floor(r() * BENCHES.length)];
    const st = document.documentElement.style;
    for (const k of ['paper', 'paper2', 'ink', 'dim', 'sig', 'sec']) st.setProperty('--' + k, bench[k]);
    st.setProperty('--rule', bench.ink + '47');
  }

  // A plate is the portrait's alpha cut-out filled with one ink. It is painted once into a small canvas,
  // so the layer that moves is a plain picture (no CSS mask to redo while it turns).
  const plateImgs = {};
  function inkPlate(cv, k, colour) {
    const paint = im => { const c = cv.getContext('2d'); cv.width = im.naturalWidth; cv.height = im.naturalHeight; c.drawImage(im, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = colour; c.fillRect(0, 0, cv.width, cv.height); kick(300); };
    let im = plateImgs[k];
    if (im && im.complete && im.naturalWidth) return paint(im);
    if (!im) { im = plateImgs[k] = new Image(); im.decoding = 'async'; im.src = ((window.PAGE && window.PAGE.assets) || '') + 'img/plate-' + k + '.webp'; }
    im.addEventListener('load', () => { if (cv.isConnected) paint(im); });
  }

  function buildStack(r) {
    stack.textContent = ''; labs.forEach(l => l.el.remove()); labs = []; plates = [];
    // up to three ink plates: one per word, each a different treatment and ink; with more words, three are drawn per visit
    const n3 = Math.min(3, PLATE_WORDS.length, TREAT.length);
    let pick = PLATE_WORDS.map((w, i) => i);
    if (pick.length > n3) pick = shuffle(pick, r).slice(0, n3).sort((a, b) => a - b);
    const words = pick.map(i => PLATE_WORDS[i]);
    const tr = shuffle(TREAT, r).slice(0, n3), inks = shuffle(['ink', 'sig', 'sec'], r);
    const defs = [{ cls: 'grid', word: D.basePlate || '', sub: 'base plate' }];
    for (let i = n3 - 1; i >= 0; i--) defs.push({ cls: 'mask', k: tr[i].k, c: bench[inks[i]], word: words[i], sub: tr[i].n });
    defs.push({ cls: 'photo', word: (D.owner && D.owner.name) || '', sub: 'photograph' });
    const n = defs.length;
    defs.forEach((d, i) => {
      const p = el('div', 'plate ' + d.cls);
      const no = pad2(n - i);
      if (d.cls === 'photo') {
        const src = PIC.src || PIC.fallback;
        if (src) {
          const im = el('img'); im.alt = ''; im.width = 720; im.height = 787; im.decoding = 'async';
          if (PIC.fallback && src !== PIC.fallback) im.addEventListener('error', () => { im.src = PIC.fallback; }, { once: true });
          im.src = src; p.appendChild(im);
        }
      } else if (d.cls === 'mask') {
        const cv = el('canvas'); cv.width = 720; cv.height = 787; cv.setAttribute('aria-hidden', 'true'); p.appendChild(cv); inkPlate(cv, d.k, d.c);
      }
      const b = el('b'); b.textContent = no; p.appendChild(b);
      stack.appendChild(p);
      const side = (n - 1 - i) % 2 ? 'l' : 'r';
      const lab = el('div', 'lab ' + side, '<i class="ln"></i><i class="dot"></i><span class="tx"><strong></strong></span>'); lab.setAttribute('aria-hidden', 'true');
      $('strong', lab).textContent = d.word; $('.tx', lab).appendChild(document.createTextNode(no + ' · ' + d.sub));
      stage.appendChild(lab);
      plates.push({ el: p, no: b, d }); labs.push({ el: lab, side, ln: $('.ln', lab), tx: $('.tx', lab), tw: 0, o: -1 });
    });
    lastLo = -1;
    return defs;
  }

  function buildFig(f, r) {
    const o = window.OBJECT_FOR(f.name, f.key); if (!o) return;
    const right = r() < .5, ang = ((right ? 40 : 140) + (r() - .5) * 30) * RAD;
    f.ax = Math.cos(ang); f.ay = Math.sin(ang); f.S = 31 + r() * 7;
    const zs = o.layers.map(l => l.z); f.zmin = Math.min(...zs); f.zmax = Math.max(...zs); f.mid = (f.zmin + f.zmax) / 2;
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '-48 -43 336 336'); svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', o.alt);
    let h = '<line class="ax" x1="120" y1="125" x2="120" y2="125"/>';
    o.layers.forEach(l => { h += '<g class="p">' + l.svg + '</g>'; });
    o.screws.forEach(() => { h += '<line class="sl"/><g class="sc"><circle r="4.4"/><path d="M-2.700-2.700L2.700 2.700"/></g>'; });
    svg.innerHTML = h; f.el.textContent = ''; f.el.appendChild(svg);
    f.axis = $('.ax', svg); f.parts = $$('.p', svg).map((g, i) => ({ g, z: o.layers[i].z, k: .22 + .16 * i }));
    const px = -f.ay, py = f.ax;   // across the axis
    f.screws = $$('.sc', svg).map((g, i) => { const out = f.zmax - f.mid + 1 + r() * .7, side = (r() - .5) * 70; return { g, ln: $$('.sl', svg)[i], x: o.screws[i][0], y: o.screws[i][1], dx: f.ax * out * f.S + px * side, dy: f.ay * out * f.S + py * side, tw: 200 + r() * 320 }; });
    f.spin = 0; f.sv = 0; f.e = -1; f.lastSpin = 0;
  }

  function buildMeters() {
    const sk = (D.skills || []).slice().sort((a, b) => b.score - a.score);
    metersEl.textContent = '';
    meters = sk.map((s, i) => {
      const li = el('li', 'meter');
      let t = ''; for (let v = 0; v <= 100; v += 10) { const a = (-60 + v * 1.2) * RAD, r1 = v % 50 ? 37 : 34; t += '<line class="tk" x1="' + (50 + Math.sin(a) * r1).toFixed(1) + '" y1="' + (54 - Math.cos(a) * r1).toFixed(1) + '" x2="' + (50 + Math.sin(a) * 41).toFixed(1) + '" y2="' + (54 - Math.cos(a) * 41).toFixed(1) + '"/>'; }
      const pt = v => { const a = (-60 + v * 1.2) * RAD; return (50 + Math.sin(a) * 41).toFixed(1) + ' ' + (54 - Math.cos(a) * 41).toFixed(1); };
      li.innerHTML = '<svg viewBox="0 0 100 62" aria-hidden="true"><rect class="face" x="1" y="1" width="98" height="60" rx="3"/><path class="arc" d="M' + pt(0) + 'A41 41 0 0 1 ' + pt(100) + '"/><path class="red" d="M' + pt(88) + 'A41 41 0 0 1 ' + pt(100) + '"/>' + t + '<line class="nd" x1="50" y1="54" x2="50" y2="17"/><circle class="hub" cx="50" cy="54" r="3.600"/></svg><b></b><em></em>';
      const score = +s.score || 0;
      // the true reading is printed from the start (only the needle moves), so a number never changes a meter's height
      $('b', li).textContent = s.name; $('em', li).textContent = String(s.score); metersEl.appendChild(li);
      return { li, nd: $('.nd', li), score, x: 0, v: 0, r: 0, top: 0, lag: 24 + (i % 7) * 7, rot: 1e9 };
    });
    $('#m-count').textContent = meters.length + (meters.length === 1 ? ' reading' : ' readings') + ' · scale 0 to 100';
  }

  function setup(newSeed) {
    seed = newSeed; const r = rngFrom(seed);
    setBench(r);
    const defs = buildStack(r);
    figs.forEach(f => buildFig(f, r));
    $('#colophon').textContent = 'Bench: ' + bench.name + '. Print no. ' + String(seed % 10000).padStart(4, '0') + '. Plates from the top: ' + defs.slice().reverse().map(d => d.sub).join(', ') + '. The colours, the plates and the way the parts drift are drawn fresh on every visit.';
    measure(); kick(1200);
  }

  // ---- measure: every layout read lives here; it runs at load, when fonts arrive and on a real resize ----
  function measure() {
    heroH = hero.offsetHeight; pinH = pin.offsetHeight;
    maxY = Math.max(0, document.documentElement.scrollHeight - vh);
    const r = stage.getBoundingClientRect(); const SW = r.width, SH = r.height, wide = vw >= 900;
    const A = 58, B = wide ? -34 : -27;
    const pw = Math.min(SW * (wide ? .38 : .47), SH * .4, 340), ph = pw * AR;
    const sA = Math.sin(A * RAD), cA = Math.cos(A * RAD), sB = Math.abs(Math.sin(B * RAD)), cB = Math.cos(B * RAD);
    const foot = (pw * sB + ph * cB) * cA;
    const S = clamp((SH * .88 - foot) / sA, 60, pw * 1.75);
    let s0 = Math.min(1.7, SH * .9 / ph, SW * .8 / pw);
    // side by side with the words, the closed portrait keeps clear of the scroll cue at the bottom centre of the screen
    if (wide && !reduce && r.left + SW / 2 - pw * s0 / 2 < vw / 2 + 80) s0 = Math.max(1, Math.min(s0, (SH / 2 - 128) / (ph / 2)));
    L = { SW, SH, A, B, pw, ph, gap: S / Math.max(1, plates.length - 1), s0, P: 1500 };
    stack.style.setProperty('--pw', pw.toFixed(1) + 'px'); stack.style.setProperty('--ph', ph.toFixed(1) + 'px');
    labs.forEach(l => { l.tw = l.tx.offsetWidth; });
    const y0 = window.scrollY, top = e => e.getBoundingClientRect().top + y0;
    figs.forEach(f => { f.top = top(f.el); f.h = f.el.offsetHeight; f.e = -1; });
    L.mTop = top(metersEl); L.mH = metersEl.offsetHeight; meters.forEach(m => { m.top = top(m.li); });
    rows = $$('#bom tr, .comp li').map(e => ({ mk: $('.mk', e) || $('.bal b', e), c: top(e) + e.offsetHeight / 2, o: 0 }));
    rows.forEach(w => { if (w.mk) w.mk.style.opacity = '0'; });
  }

  // ---- state ----
  let sy = clamp(window.scrollY, 0, 1e9), vel = 0, raf = 0, activeUntil = 0, lastT = 0;
  let px = 0, py = 0, tx = 0, ty = 0;          // pointer, eased
  let apart = 0, apartT = 0, burst = 0, burstT = 0;
  let spin = 0, spinV = 0, lastP = -1, lastLo = -1;
  function kick(ms = 700) { activeUntil = Math.max(activeUntil, performance.now() + ms); if (!raf) raf = requestAnimationFrame(tick); }

  function proj(x, y, z, a, b, sc) {
    x *= sc; y *= sc; z *= sc;
    const cb = Math.cos(b), sb = Math.sin(b), ca = Math.cos(a), sa = Math.sin(a);
    const x1 = x * cb - y * sb, y1 = x * sb + y * cb;
    const y2 = y1 * ca - z * sa, z2 = y1 * sa + z * ca, k = L.P / (L.P - z2);
    return [L.SW / 2 + x1 * k, L.SH / 2 + y2 * k];
  }

  function drawStack(p) {
    const rot = ease(p / .5), sep = ease((p - .1) / .72);
    const a = L.A * rot - ty * 5 * rot - clamp(vel * TILT, -TILT_MAX, TILT_MAX) * rot, b = L.B * rot + tx * 9 * rot + spin, sc = lerp(L.s0, 1, rot);
    stack.style.transform = 'rotateX(' + a.toFixed(2) + 'deg) rotateZ(' + b.toFixed(2) + 'deg) scale3d(' + sc.toFixed(3) + ',' + sc.toFixed(3) + ',' + sc.toFixed(3) + ')';
    const n = plates.length, lo = ease((sep - .3) / .45), hw = L.pw / 2, hh = L.ph / 2;
    const loS = lo.toFixed(2), loCh = loS !== lastLo; lastLo = loS;
    for (let i = 0; i < n; i++) {
      const z = (i - (n - 1) / 2) * L.gap * sep;
      plates[i].el.style.transform = 'translateZ(' + z.toFixed(1) + 'px)';
      const l = labs[i];
      if (loCh) { l.el.style.opacity = loS; plates[i].no.style.opacity = loS; }
      if (lo <= 0) continue;
      let best = null;
      for (const c of [[hw, -hh], [hw, hh], [-hw, hh], [-hw, -hh]]) { const q = proj(c[0], c[1], z, a * RAD, b * RAD, sc); if (!best || (l.side === 'r' ? q[0] > best[0] : q[0] < best[0])) best = q; }
      const ax = best[0], ay = best[1];
      l.el.style.transform = 'translate3d(' + ax.toFixed(1) + 'px,' + ay.toFixed(1) + 'px,0)';
      if (l.side === 'r') { const off = Math.min(10, L.SW - 8 - ax - l.tw), len = Math.max(20, off + l.tw); l.tx.style.transform = 'translateX(' + off.toFixed(1) + 'px)'; l.ln.style.transform = 'scaleX(' + (len / 100).toFixed(3) + ')'; }
      else { const off = Math.max(8 - ax, -10 - l.tw), len = Math.max(20, -off); l.tx.style.transform = 'translateX(' + off.toFixed(1) + 'px)'; l.ln.style.transform = 'scaleX(' + (len / 100).toFixed(3) + ')'; }
    }
    const pc = Math.round(sep * 100); if (pc !== lastP) { lastP = pc; rdP.textContent = pad2(pc); }
  }

  function drawFig(f, e) {
    if (!f.parts) return;
    if (Math.abs(e - f.e) < .002 && Math.abs(f.spin - f.lastSpin) < .05) return;
    f.e = e; f.lastSpin = f.spin;
    const S = f.S * e, off = z => (z - f.mid) * S;
    for (const p of f.parts) { const t = off(p.z); p.g.setAttribute('transform', 'translate(' + (f.ax * t).toFixed(2) + ' ' + (f.ay * t).toFixed(2) + ') rotate(' + (f.spin * p.k).toFixed(2) + ' 120 125)'); }
    const t0 = off(f.zmin) - S * .55, t1 = off(f.zmax) + S * .9;
    f.axis.setAttribute('x1', (120 + f.ax * t0).toFixed(1)); f.axis.setAttribute('y1', (125 + f.ay * t0).toFixed(1));
    f.axis.setAttribute('x2', (120 + f.ax * t1).toFixed(1)); f.axis.setAttribute('y2', (125 + f.ay * t1).toFixed(1));
    f.axis.style.opacity = clamp(e * 1.6).toFixed(2);
    const h = off(0);
    for (const s of f.screws) {
      const hx = s.x + f.ax * h, hy = s.y + f.ay * h, x = hx + s.dx * e, y = hy + s.dy * e;
      s.g.setAttribute('transform', 'translate(' + x.toFixed(2) + ' ' + y.toFixed(2) + ') rotate(' + (s.tw * e + f.spin * 3).toFixed(1) + ')');
      s.ln.setAttribute('x1', hx.toFixed(1)); s.ln.setAttribute('y1', hy.toFixed(1)); s.ln.setAttribute('x2', x.toFixed(1)); s.ln.setAttribute('y2', y.toFixed(1));
      s.ln.style.opacity = clamp(e * 1.4).toFixed(2);
    }
  }

  // h is this frame's length in 60ths of a second, so every ease and spring runs at the same speed on any screen
  function render(h) {
    const force = Math.max(apart, burst);
    let moving = false;
    // sheet 1: progress is scroll position through the pinned sheet, clamped (the page can rubber-band past both ends)
    if (sy < heroH + 40) {
      const p = reduce ? .74 : clamp(sy / Math.max(1, heroH - pinH));
      drawStack(Math.max(p, force));
    }
    // the objects beside the steps: apart in the middle of the screen, together at its edges
    for (const f of figs) {
      const c = (f.top + f.h / 2 - sy) / vh;
      if (c < -.4 || c > 1.4) continue;
      const e = reduce ? .62 : ease(1 - Math.abs(c - .5) / .47) * .96;
      drawFig(f, Math.max(e, force));
    }
    // the reading line on the tables: a mark that fades in and out with distance from the line, never a switch
    const line = sy + vh * .42, near = vh * .05, far = vh * .12;
    for (const w of rows) {
      if (!w.mk) continue;
      const d = Math.abs(w.c - line), o = d >= far ? 0 : d <= near ? 1 : ease((far - d) / (far - near));
      if (Math.abs(o - w.o) > .01 || (o !== w.o && (o === 0 || o === 1))) { w.o = o; w.mk.style.opacity = o.toFixed(2); }
    }
    // meters: each needle rises with its meter's way up the screen and rests on the true reading
    if (sy + vh > L.mTop - vh * .2 && sy < L.mTop + L.mH + 60) {
      const sway = reduce ? 0 : clamp(vel * .25, -5, 5), damp = Math.pow(.74, h);
      for (const m of meters) {
        m.r = reduce ? 1 : ease((sy + vh * .96 - m.top - m.lag) / (vh * .17));
        const target = m.score * m.r + sway * m.r;
        if (reduce) { m.x = target; m.v = 0; } else { m.v = (m.v + (target - m.x) * .14 * h) * damp; m.x += m.v * h; }
        const rot = (-60 + clamp(m.x, -3, 104) * 1.2).toFixed(2);
        if (rot !== m.rot) { m.rot = rot; m.nd.setAttribute('transform', 'rotate(' + rot + ' 50 54)'); }
        if (Math.abs(m.v) > .02 || Math.abs(target - m.x) > .05) moving = true;
      }
    }
    return moving;
  }

  function tick(t) {
    raf = 0;
    const dt = lastT ? Math.min(50, Math.max(1, t - lastT)) : 16.667; lastT = t;
    const h = dt / 16.667, k = f => 1 - Math.pow(f, h);
    const target = clamp(window.scrollY, 0, maxY), prev = sy;
    // touch: the page already glides under the finger, so the scene uses this frame's scroll position exactly
    if (reduce || coarse) sy = target;
    else { sy += (target - sy) * (1 - Math.exp(-dt / 90)); if (Math.abs(target - sy) < .25) sy = target; }
    vel += ((sy - prev) / h - vel) * k(.78); if (Math.abs(vel) < .01) vel = 0;
    tx += (px - tx) * k(.92); ty += (py - ty) * k(.92);
    apart += (apartT - apart) * (reduce ? 1 : k(.915)); burst += (burstT - burst) * (reduce ? 1 : k(.9));
    const sd = Math.pow(.93, h);
    spinV = (spinV - spin * .03 * h) * sd; spin += spinV * h;
    let moving = Math.abs(target - sy) > .25 || Math.abs(vel) > .05 || Math.abs(apartT - apart) > .002 || Math.abs(burstT - burst) > .002 || Math.abs(spin) > .05 || Math.abs(spinV) > .02 || Math.abs(px - tx) > .003 || Math.abs(py - ty) > .003;
    for (const f of figs) { if (f.parts) { f.sv = (f.sv - f.spin * .035 * h) * sd; f.spin += f.sv * h; if (Math.abs(f.spin) > .05 || Math.abs(f.sv) > .02) moving = true; else f.spin = 0; } }
    if (render(h)) moving = true;
    if (moving || t < activeUntil) raf = requestAnimationFrame(tick); else lastT = 0;
  }

  // ---- input ----
  let benchWaits = true;
  addEventListener('scroll', () => {
    // the bench controls come in with the first scroll, when the scroll cue leaves, and then stay
    if (benchWaits && window.scrollY > 24) { benchWaits = false; benchEl.classList.remove('wait'); }
    kick();
  }, { passive: true });
  // A phone's toolbar sliding away changes only the height and fires resize in the middle of a scroll:
  // nothing is re-measured for that. Layout is redone when the width changes (a turn of the phone included),
  // and for a height change only where there is a mouse.
  addEventListener('resize', () => {
    const w = innerWidth, hgt = innerHeight;
    if (w === vw && (coarse || hgt === vh)) return;
    vw = w; vh = hgt; measure(); kick();
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measure(); kick(); });
  addEventListener('load', () => { measure(); kick(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { lastT = 0; kick(); } });
  if (!reduce) {
    addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; px = e.clientX / vw * 2 - 1; py = e.clientY / vh * 2 - 1; kick(500); }, { passive: true });
    // a finger only leans the stack sideways: its up and down is the scroll itself
    addEventListener('touchmove', e => { const t = e.touches[0]; if (!t) return; px = t.clientX / vw * 2 - 1; py = 0; }, { passive: true });
  }
  // drag or flick to spin: sideways only, so the page still scrolls under a finger
  function spinnable(node, add) {
    let id = null, lx = 0;
    node.addEventListener('pointerdown', e => { id = e.pointerId; lx = e.clientX; });
    node.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const dx = e.clientX - lx; lx = e.clientX; if (dx) { add(dx); kick(900); } });
    const end = e => { if (e.pointerId === id) id = null; };
    node.addEventListener('pointerup', end); node.addEventListener('pointercancel', end); node.addEventListener('pointerleave', end);
  }

  buildContent();
  spinnable(stage, dx => { if (reduce) return; spinV += dx * .05; });
  figs.forEach(f => spinnable(f.el, dx => { if (reduce) return; f.sv += dx * .09; }));

  // take it apart / put it back together
  const bApart = $('#b-apart');
  bApart.addEventListener('click', () => {
    apartT = apartT ? 0 : 1; bApart.setAttribute('aria-pressed', apartT ? 'true' : 'false');
    bApart.textContent = apartT ? 'Put it back' : 'Take it apart'; kick(1600);
  });
  // new bench
  $('#b-new').addEventListener('click', () => {
    const fl = $('#flash'); fl.classList.remove('go'); void fl.offsetWidth; fl.classList.add('go');
    const was = bench; let n = 0;
    do { setup((Math.random() * 1e9) | 0); } while (bench === was && ++n < 8);   // always a different bench
  });
  // the code from his About page: everything comes apart at once, then goes back
  const keysBtn = $('#keys'), note = $('#keysnote'); let codeTimer = 0;
  function code() {
    burstT = 1; spinV += 2.2; figs.forEach((f, i) => { f.sv += (i % 2 ? -1 : 1) * 3; });
    if (keysBtn) {
      $$('span', keysBtn).forEach((s, i) => s.style.setProperty('--d', (i * .05) + 's'));
      keysBtn.classList.remove('go'); void keysBtn.offsetWidth; keysBtn.classList.add('go');
      note.textContent = 'Code accepted. Everything comes apart at once, then goes back.';
    }
    clearTimeout(codeTimer); codeTimer = setTimeout(() => { burstT = 0; kick(1600); }, reduce ? 2600 : 2000);
    kick(2600);
  }
  if (keysBtn) {
    keysBtn.addEventListener('click', code);
    const KEY = { '↑': 'ArrowUp', '↓': 'ArrowDown', '←': 'ArrowLeft', '→': 'ArrowRight' };
    const SEQ = (D.code || []).map(k => KEY[k] || k.toLowerCase()); let at = 0;
    addEventListener('keydown', e => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      at = k === SEQ[at] ? at + 1 : (k === SEQ[0] ? 1 : 0);
      if (at === SEQ.length) { at = 0; code(); }
    });
  }

  buildMeters();
  setup((Math.random() * 1e9) | 0);
  if (window.scrollY > 24) { benchWaits = false; benchEl.classList.remove('wait'); }
})();
