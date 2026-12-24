// Peeled: the lid, the ghost of the sticker, the glue you can rub off, and the sticker that fell.
// One requestAnimationFrame loop follows scrollY and the pointer; it stops when nothing moves.
'use strict';
(function () {
  const $ = s => document.querySelector(s), TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = matchMedia('(pointer: coarse)').matches;      // a finger scrolls this page: follow scrollY exactly, no easing

  // The desks are the homepage's. The lines are the one sentence under "404"; one is picked per visit.
  const DESKS = [['sand', '#d1c7b3'], ['bone', '#dbd9d1'], ['sage', '#9eb3a3'], ['rose', '#d1aba6'], ['sky', '#9eb8d4'], ['butter', '#e0cc8f']];
  const LINES = [
    'This page peeled off.',
    'There was a page here. Now there is glue.',
    'Whatever was stuck here did not stick.',
    'I broke this one myself.',
    'Nothing here but adhesive.',
  ];
  const STUCK_LINE = 'Back where it was. The page is still gone.';

  const root = document.documentElement, lid = $('#lid'), plate = $('#plate'), sheen = $('.sheen'), spot = $('#spot'),
        ghostC = $('#ghost'), gumC = $('#gum'), crumbC = $('#crumbs'), lost = $('#lost'), lostC = $('#lost-c'),
        label = $('#label'), glue = $('#glue'), glueN = $('#glue-n'), line = $('#line'), cab = $('#cab'),
        shadowC = $('#lost-s'), marquee = $('.marquee'), crt = $('#crt');
  if (!lid || !window.Stickers) return;

  let seed = crypto.getRandomValues(new Uint32Array(1))[0], rnd = mulberry(seed);
  let choice, art, S = 160, dpr = 1, vw = 0, vh = 0, plateH = 0, wide = false, K = 1, U = 1, outline = null;
  let lay = { r: [.5, .5, .5, .5, .5, .5] };          // the random numbers the layout uses, kept across resizes
  const G = { x: 0, y: 0, rot: 0 };                   // where the ghost is, in lid coordinates
  const st = { x: 0, y: 0, rot: 0, sc: 1, stuck: false, held: false, anim: null };   // the sticker
  const ptr = { x: .6, y: .4, tx: .6, ty: .4 };
  let sy = Math.max(0, scrollY), running = false, lastT = 0, cabTop = 0, lastH = 0, thump = 0, glossNow = -1, onNow = -1, gum0 = 1, crumbs = [], lastRub = null, measureT = 0;

  // ---------- geometry helpers for the outline ----------
  function mkOutline(pts) { const L = [0], n = pts.length; for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n]; L.push(L[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); } return { pts, L, total: L[n] }; }
  function at(o, t) {
    const d = ((t % 1) + 1) % 1 * o.total, n = o.pts.length; let i = 0; while (i < n - 1 && o.L[i + 1] < d) i++;
    const a = o.pts[i], b = o.pts[(i + 1) % n], seg = (o.L[i + 1] - o.L[i]) || 1, f = (d - o.L[i]) / seg, x = lerp(a[0], b[0], f), y = lerp(a[1], b[1], f), r = Math.hypot(x, y) || 1;
    return { x, y, tx: (b[0] - a[0]) / seg, ty: (b[1] - a[1]) / seg, nx: x / r, ny: y / r };
  }
  function vnoise(x, s) { const i = Math.floor(x), f = x - i, h = n => { let t = Math.imul(n ^ s, 0x45d9f3b); t ^= t >>> 15; return ((Math.imul(t, 0x2c1b3c6d) >>> 0) / 4294967296); }, u = f * f * (3 - 2 * f); return lerp(h(i), h(i + 1), u); }
  const path = (g, k) => { g.beginPath(); outline.pts.forEach(([x, y], i) => i ? g.lineTo(x * k, y * k) : g.moveTo(x * k, y * k)); g.closePath(); };

  // ---------- the metal's grain: one small tile, made once ----------
  function grain() {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), im = g.createImageData(256, 256), d = im.data, r = mulberry(7);
    for (let i = 0; i < d.length; i += 4) { const v = r(), w = v > .5; d[i] = d[i + 1] = d[i + 2] = w ? 255 : 0; d[i + 3] = Math.abs(v - .5) * (w ? 30 : 44); }
    g.putImageData(im, 0, 0);
    for (let i = 0; i < 260; i++) { g.fillStyle = r() > .5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.05)'; g.beginPath(); g.arc(r() * 256, r() * 256, 1 + r() * 2.2, 0, TAU); g.fill(); }
    $('.metal').style.backgroundImage = `url(${c.toDataURL()})`;
  }

  // ---------- the ghost: a cleaner patch with a rim of grime ----------
  function drawGhost(r) {
    const g = ghostC.getContext('2d'), box = S * 1.5;
    ghostC.width = ghostC.height = Math.round(box * dpr); g.setTransform(dpr, 0, 0, dpr, box * dpr / 2, box * dpr / 2); g.rotate(G.rot);
    path(g, K); g.fillStyle = 'rgba(255,255,255,.085)'; g.fill();
    g.save(); path(g, K); g.clip(); const gr = g.createLinearGradient(0, -S / 2, 0, S / 2); gr.addColorStop(0, 'rgba(255,255,255,.07)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(-S, -S, 2 * S, 2 * S);
    g.lineCap = 'round';
    for (let i = 0; i < 5; i++) { const x = (r() - .5) * S * .7, y = (r() - .5) * S * .7, a = r() * TAU, l = (8 + r() * 30) * U; g.strokeStyle = 'rgba(255,255,255,.06)'; g.lineWidth = .6 * U; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    g.restore();
    g.lineJoin = 'round';
    for (let p = 0; p < 4; p++) { g.save(); g.translate((r() - .5) * 1.4 * U, (r() - .5) * 1.4 * U); path(g, K); g.strokeStyle = `rgba(16,16,20,${.075 + p * .04})`; g.lineWidth = (6.5 - p * 1.7) * U; g.stroke(); g.restore(); }
    path(g, K * .985); g.strokeStyle = 'rgba(255,255,255,.13)'; g.lineWidth = .8 * U; g.stroke();
    for (let i = 0; i < 260; i++) { const p = at(outline, r()), out = Math.pow(r(), 1.7) * 9 * U + 1.5 * U; g.fillStyle = `rgba(16,16,20,${.1 + r() * .22})`; g.beginPath(); g.arc(p.x * K + p.nx * out, p.y * K + p.ny * out, (.35 + r() * .9) * U, 0, TAU); g.fill(); }
    for (let i = 0; i < 7; i++) { const p = at(outline, r()), out = (2 + r() * 12) * U, x = p.x * K + p.nx * out, y = p.y * K + p.ny * out, a = r() * TAU, l = (5 + r() * 9) * U; g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = .5 * U; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5 + (r() - .5) * l, y + Math.sin(a) * l * .5 + (r() - .5) * l, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  }

  // ---------- the glue and the torn paper: everything on this canvas can be rubbed off ----------
  function drawGum(r) {
    const g = gumC.getContext('2d'), box = S * 1.5, o = outline, ns = Math.floor(r() * 1e6);
    gumC.width = gumC.height = crumbC.width = crumbC.height = Math.round(box * dpr); g.setTransform(dpr, 0, 0, dpr, box * dpr / 2, box * dpr / 2); g.rotate(G.rot);
    const peel = r() * TAU, px = Math.cos(peel), py = Math.sin(peel);
    const gum = (a, y) => `rgba(${Math.round(234 - y * 8)},${Math.round(227 - y * 13)},${Math.round(198 - y * 30)},${a})`;
    // a film of glue just inside the edge: many thin smears that run together, with gaps where it came away clean
    const N = Math.round(o.total * K / (.62 * U)), off = r() * 50;
    for (let i = 0; i < N; i++) {
      const t = i / N, dens = vnoise(t * 8 + off, ns) * .7 + vnoise(t * 29 + off, ns + 5) * .3; if (dens < .4) continue;
      const p = at(o, t), d = Math.pow(r(), 1.8) * (5 + dens * 13) * U, x = p.x * K - p.nx * d, y = p.y * K - p.ny * d, rr = (.7 + r() * 2.4) * U * (.5 + dens);
      g.fillStyle = gum(.035 + r() * .1, r()); g.beginPath(); g.ellipse(x, y, rr * (1.6 + r() * 2.2), rr, Math.atan2(p.ty, p.tx) + (r() - .5) * .5, 0, TAU); g.fill();
    }
    // the ridge where the sticker's edge sat: a thin, broken, brighter line
    g.lineCap = 'round';
    for (let i = 0, n = Math.round(o.total * K / (3 * U)); i < n; i++) {
      const t = i / n, dens = vnoise(t * 8 + off, ns) * .7 + vnoise(t * 29 + off, ns + 5) * .3; if (dens < .46 || r() < .25) continue;
      const a = at(o, t), b = at(o, t + 1 / n), j = () => (r() - .5) * 1.3 * U, ins = 1.2 * U;
      g.strokeStyle = gum(.2 + r() * .22, .3); g.lineWidth = (.6 + r() * 1.1) * U; g.beginPath(); g.moveTo(a.x * K - a.nx * ins + j(), a.y * K - a.ny * ins + j()); g.lineTo(b.x * K - b.nx * ins + j(), b.y * K - b.ny * ins + j()); g.stroke();
    }
    // a few sheets further in, where the glue stayed behind
    for (let m = 0, M = 3 + Math.floor(r() * 4); m < M; m++) {
      const p = at(o, r()), f = .1 + r() * .6, cx = p.x * K * f, cy = p.y * K * f, R = (8 + r() * 15) * U, sq = .45 + r() * .5, an = r() * TAU;
      for (let j = 0; j < 150; j++) { const a = r() * TAU, rr = Math.pow(r(), .6) * R, ex = Math.cos(a) * rr * 1.5, ey = Math.sin(a) * rr * sq; g.fillStyle = gum(.025 + r() * .06, r()); g.beginPath(); g.ellipse(cx + ex * Math.cos(an) - ey * Math.sin(an), cy + ex * Math.sin(an) + ey * Math.cos(an), (1.5 + r() * 4) * U, (1 + r() * 2.2) * U, an, 0, TAU); g.fill(); }
    }
    // smears dragged out along the direction of the peel, thinning as they go
    for (let s = 0, Sn = 16 + Math.floor(r() * 12); s < Sn; s++) {
      const p = at(o, r()), f = .15 + r() * .8, L = (7 + r() * 22) * U, w = (1.2 + r() * 2.6) * U, bend = (r() - .5) * .5, al = .05 + r() * .09;
      let x = p.x * K * f, y = p.y * K * f;
      for (let q = 0; q < 9; q++) { const u2 = q / 9, dx = (px - py * bend * u2) * L / 9, dy = (py + px * bend * u2) * L / 9; g.strokeStyle = gum(al * (1 - u2 * .5), .4); g.lineWidth = w * (1 - u2 * .82); g.beginPath(); g.moveTo(x, y); g.lineTo(x + dx, y + dy); g.stroke(); x += dx; y += dy; }
    }
    // dust that landed in the glue
    for (let i = 0; i < 70; i++) { const p = at(o, r()), f = .5 + r() * .5; g.fillStyle = `rgba(28,28,32,${.12 + r() * .2})`; g.fillRect(p.x * K * f, p.y * K * f, .9 * U, .9 * U); }
    // scraps of the sticker's paper, mostly on the side where the peel started; one keeps a strip of its print
    let t0 = 0, best = -2; for (let i = 0; i < 80; i++) { const p = at(o, i / 80), dd = -(p.nx * px + p.ny * py); if (dd > best) { best = dd; t0 = i / 80; } }
    for (let c = 0, C = 3 + Math.floor(r() * 3); c < C; c++) {
      const p = at(o, t0 + (r() - .5) * .36), ins = (2 + r() * 8) * U, cx = p.x * K - p.nx * ins, cy = p.y * K - p.ny * ins, R = (5 + r() * 8.5) * U, n = 9 + Math.floor(r() * 5), an = Math.atan2(p.ty, p.tx), V = [];
      for (let i = 0; i < n; i++) { const a = i / n * TAU, rr = R * (.5 + r() * .7), ex = Math.cos(a) * rr * 1.7, ey = Math.sin(a) * rr; V.push([cx + ex * Math.cos(an) - ey * Math.sin(an), cy + ex * Math.sin(an) + ey * Math.cos(an)]); }
      const poly = (dx, dy) => { g.beginPath(); V.forEach(([x, y], i) => i ? g.lineTo(x + dx, y + dy) : g.moveTo(x + dx, y + dy)); g.closePath(); };
      poly(.8 * U, 1.1 * U); g.fillStyle = 'rgba(0,0,0,.3)'; g.fill();
      poly(0, 0); g.fillStyle = '#ebe5d6'; g.fill();
      if (c === 0 || r() < .3) { g.save(); poly(0, 0); g.clip(); g.translate(cx, cy); g.rotate(r() * TAU); g.fillStyle = choice.colours[0]; g.fillRect(-R * 3, R * .08, R * 6, R * 3); g.restore(); }
      g.strokeStyle = 'rgba(240,235,222,.72)'; g.lineWidth = .5 * U;
      for (const [x, y] of V) for (let h = 0, H = 1 + Math.floor(r() * 3); h < H; h++) { const a = Math.atan2(y - cy, x - cx) + (r() - .5) * 1.1, l = (1.5 + r() * 5) * U; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    }
    gum0 = gumLeft() || 1; showGlue(1);
  }
  // how much is still on the canvas, measured on a thumbnail
  const probe = document.createElement('canvas'); probe.width = probe.height = 40; const pg = probe.getContext('2d', { willReadFrequently: true });
  function gumLeft() { pg.clearRect(0, 0, 40, 40); pg.drawImage(gumC, 0, 0, 40, 40); const d = pg.getImageData(0, 0, 40, 40).data; let s = 0; for (let i = 3; i < d.length; i += 4) s += d[i]; return s; }
  function showGlue(f) { const pc = Math.round(clamp(f, 0, 1) * 100); if (pc <= 3) { glue.textContent = 'Spotless. Thank you.'; } else { if (!glue.contains(glueN)) { glue.textContent = 'Glue left '; glue.appendChild(glueN); } glueN.textContent = pc + '%'; } }

  // ---------- rubbing ----------
  function rub(e) {
    if (st.stuck) return;
    const rc = gumC.getBoundingClientRect(), s = gumC.width / rc.width, x = (e.clientX - rc.left) * s, y = (e.clientY - rc.top) * s, now = performance.now();
    if (lastRub && now - lastRub.t < 120) {
      const dx = x - lastRub.x, dy = y - lastRub.y, dist = Math.hypot(dx, dy), speed = dist / Math.max(1, now - lastRub.t) / s;      // css px per ms
      const touch = e.pointerType !== 'mouse', power = touch ? .34 : clamp(speed * .22, 0, .2) + (e.buttons ? .2 : 0);
      if (power > .02 && dist > .5) {
        const g = gumC.getContext('2d'), R = (touch ? 30 : 24) * s * (S / 170 * .5 + .5), steps = Math.max(1, Math.ceil(dist / (R * .45)));
        g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-out';
        for (let i = 1; i <= steps; i++) { const cx = lastRub.x + dx * i / steps, cy = lastRub.y + dy * i / steps, gr = g.createRadialGradient(cx, cy, 0, cx, cy, R); gr.addColorStop(0, `rgba(0,0,0,${power})`); gr.addColorStop(.6, `rgba(0,0,0,${power * .7})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fill(); }
        g.restore();
        // crumbs of rolled-up glue, only where there was glue to roll
        if (!reduce && crumbs.length < 50 && Math.random() < .55 && gumC.getContext('2d').getImageData(Math.round(x), Math.round(y), 1, 1).data[3] > 6) {
          crumbs.push({ x: x / dpr, y: y / dpr, vx: dx / s * .12 + (Math.random() - .5) * 1.4, vy: -1 - Math.random() * 1.5, a: Math.random() * TAU, va: (Math.random() - .5) * .5, life: 1, r: (1.2 + Math.random() * 1.8) * U });
        }
        measureT = now + 180; kick();
      }
    }
    lastRub = { x, y, t: now };
  }
  gumC.addEventListener('pointermove', rub, { passive: true });
  gumC.addEventListener('pointerdown', e => { lastRub = null; rub(e); }, { passive: true });
  gumC.addEventListener('pointerleave', () => { lastRub = null; });

  // ---------- layout ----------
  function layout() {
    vw = root.clientWidth; vh = lid.clientHeight; plateH = plate.clientHeight; wide = vw >= 900; dpr = Math.min(2, devicePixelRatio || 1);
    S = Math.round(wide ? Math.min(vw * .3, vh * .42, 380) : Math.min(vw * .56, vh * .27, 300)); K = S / 100; U = K / 1.7;
    root.style.setProperty('--size', S + 'px');
    const r = lay.r, labelTop = label.offsetTop;
    if (wide) { G.x = vw * (.6 + r[0] * .1); G.y = plateH * (.42 + r[1] * .07); }
    else { G.x = vw * (.5 + (r[0] - .5) * .14); G.y = Math.max(54 + S * .56, (50 + labelTop - 26) / 2); }
    G.rot = (r[2] - .5) * .36;
    spot.style.left = G.x + 'px'; spot.style.top = G.y + 'px';
    glue.style.left = Math.round(G.x - 62) + 'px'; glue.style.top = Math.round(G.y + S * .5 + (wide ? 26 : 13)) + 'px';
    measureCab();
  }
  // where the cabinet starts on the page: measured here and when the fonts arrive, never inside the loop
  function measureCab() { cabTop = 0; for (let e = cab; e; e = e.offsetParent) cabTop += e.offsetTop; }
  // where the sticker lies after it fell: on the desk, overlapping the lid's bottom edge
  function homeSpot(r1, r2) {
    // wide screens: to the right of the scroll cue, which sits bottom centre; phones: to the right of the cue, which sits bottom left
    const hi = wide ? vw * .86 : vw - S / 2 - 6, lo = wide ? Math.min(hi, Math.max(vw * .42, vw / 2 + 70 + S / 2)) : Math.min(125 + S / 2, vw - S / 2 - 6);
    return { x: lerp(lo, hi, r1), y: plateH + S * .3, rot: (r2 - .5) * .9 };
  }
  function place() { lost.style.transform = `translate3d(${st.x}px,${st.y}px,0) rotate(${st.rot}rad) scale(${st.sc})`; }
  function sizeSticker() { const px = Math.round(S * dpr); if (lostC.width !== px) { lostC.width = lostC.height = px; } art = Stickers.render(choice, px); glossNow = -1;
    if (shadowC) { shadowC.width = shadowC.height = px; shadowC.getContext('2d').drawImage(art, 0, 0, px, px); } }

  // ---------- a new sticker, a new ghost ----------
  function deal(first) {
    rnd = mulberry(seed);
    const desk = DESKS[Math.floor(rnd() * DESKS.length)];
    root.style.setProperty('--desk', desk[1]);
    const prev = choice && choice.design.id; choice = Stickers.pick(rnd, first ? null : [prev]);
    outline = mkOutline(choice.design.pts);
    lay.r = Array.from({ length: 6 }, () => rnd());
    line.textContent = LINES[Math.floor(lay.r[5] * LINES.length)];
    if (st.stuck || lost.parentNode !== lid) { lid.insertBefore(lost, plate.nextSibling); }
    setStuck(false, true);
    layout();
    const gr = mulberry(seed ^ 0x9e3779b9); drawGhost(gr); drawGum(gr);
    sizeSticker();
    const h = homeSpot(lay.r[3], lay.r[4]); st.x = h.x; st.y = h.y; st.rot = h.rot; st.sc = 1; st.anim = null; place();
    decos();
    const info = $('#print'); if (info) info.textContent = `Sticker: ${choice.design.name}. Desk: ${desk[0]}. No. ${String(seed % 10000).padStart(4, '0')}.`;
    kick();
  }
  // three small stickers for the side of the cabinet, never the one that is lost
  function decos() {
    const r = mulberry(seed ^ 0x51ed), used = [choice.design.id];
    document.querySelectorAll('.deco').forEach(c => { const ch = Stickers.pick(r, used); used.push(ch.design.id); c.width = c.height = 236; Stickers.paint(c, Stickers.render(ch, 236), ch, .5); c.style.transform = `rotate(${((r() - .5) * 50).toFixed(1)}deg)`; });
  }
  function setStuck(on, quiet) {
    st.stuck = on; root.classList.toggle('stuck', on); lost.classList.toggle('on', on);
    $('#acts').hidden = !on; $('#hint').hidden = on;
    if (on) line.textContent = STUCK_LINE; else if (!quiet) line.textContent = LINES[Math.floor(lay.r[5] * LINES.length)];
    lost.setAttribute('aria-label', on ? 'The sticker, back on the lid. Press to peel it off again.' : 'The sticker that fell off. Press to stick it back on the lid.');
  }

  // ---------- flying back, and peeling off again ----------
  const pagePos = el => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2 + scrollX, y: r.top + r.height / 2 + scrollY }; };
  function stick() {
    if (st.stuck || (st.anim && st.anim.kind === 'stick')) return;
    if (scrollY > 4) scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    const done = () => { plate.appendChild(lost); st.x = G.x; st.y = G.y; st.rot = G.rot; st.sc = 1; place(); setStuck(true); thump = 1; kick(); };
    if (reduce) { done(); return; }
    const d = Math.hypot(G.x - st.x, G.y - st.y);
    st.anim = { kind: 'stick', t0: performance.now(), dur: clamp(260 + d * .75, 320, 820), from: { x: st.x, y: st.y, rot: st.rot }, to: { x: G.x, y: G.y, rot: G.rot }, lift: Math.min(90, d * .22), done };
    lost.classList.add('held'); kick();
  }
  function peel() {
    if (!st.stuck || st.anim) return;
    const p = pagePos(lost); lid.insertBefore(lost, plate.nextSibling); st.x = p.x; st.y = p.y; setStuck(false);
    const h = homeSpot(Math.random(), Math.random());
    if (reduce) { st.x = h.x; st.y = h.y; st.rot = h.rot; place(); return; }
    st.anim = { kind: 'peel', t0: performance.now(), dur: 900, from: { x: st.x, y: st.y, rot: st.rot }, to: h, lift: 46, done() { st.x = h.x; st.y = h.y; st.rot = h.rot; st.sc = 1; place(); } };
    lost.classList.add('held'); place(); kick();
  }

  // drag with a mouse or a finger; a short press without movement counts as a tap
  let drag = null;
  lost.addEventListener('pointerdown', e => {
    if (e.button > 0 || st.anim) return;
    drag = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: e.clientX + scrollX - st.x, oy: e.clientY + scrollY - st.y, t: performance.now(), moved: false, lx: e.clientX, vx: 0 };
    try { lost.setPointerCapture(e.pointerId); } catch (_) {}
    if (!st.stuck) lost.classList.add('held');
  });
  lost.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 8) drag.moved = true;
    if (!drag.moved || st.stuck) return;
    drag.vx = lerp(drag.vx, e.clientX - drag.lx, .4); drag.lx = e.clientX;
    st.x = e.clientX + scrollX - drag.ox; st.y = e.clientY + scrollY - drag.oy; st.rot = lerp(st.rot, clamp(drag.vx * .02, -.5, .5), .25); st.sc = 1.06; place();
  });
  const drop = e => {
    if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; lost.classList.remove('held'); st.sc = 1;
    if (e.type === 'pointercancel') { place(); return; }
    if (!d.moved) { if (performance.now() - d.t < 700) (st.stuck ? peel : stick)(); else place(); return; }
    if (st.stuck) return;
    const g = pagePos(spot); if (Math.hypot(g.x - st.x, g.y - st.y) < S * .62) stick(); else { st.rot += (Math.random() - .5) * .3; place(); }
  };
  lost.addEventListener('pointerup', drop); lost.addEventListener('pointercancel', drop);
  lost.addEventListener('click', e => { if (e.detail === 0) (st.stuck ? peel : stick)(); });     // keyboard: Enter or Space
  lost.addEventListener('dragstart', e => e.preventDefault());

  // ---------- the loop ----------
  function kick() { if (!running) { running = true; lastT = 0; requestAnimationFrame(frame); } }
  function frame(now) {
    let busy = false;
    const dt = lastT ? Math.min(50, now - lastT) : 16.7; lastT = now;
    // scroll: on a touch screen this frame's own scrollY, untouched (iOS brings its own momentum); with a wheel, eased by time
    const target = Math.max(0, scrollY);
    if (reduce || coarse) sy = target; else { sy += (target - sy) * (1 - Math.exp(-dt / 75)); if (Math.abs(target - sy) > .4) busy = true; else sy = target; }
    const kp = 1 - Math.exp(-dt / 130); ptr.x += (ptr.tx - ptr.x) * kp; ptr.y += (ptr.ty - ptr.y) * kp; if (Math.abs(ptr.x - ptr.tx) + Math.abs(ptr.y - ptr.ty) > .002) busy = true;
    const p = clamp(sy / (vh || 1), 0, 1.5);
    if (thump > .01) { thump *= Math.exp(-dt / 75); busy = true; } else thump = 0;
    if (p < 1.45 || thump) {
      // the lid slides away a little faster than the page and turns as it goes
      plate.style.transform = reduce ? '' : `translate3d(0,${(-p * vh * .16 + thump * 2.5).toFixed(2)}px,0) rotate(${(-p * 2.2).toFixed(3)}deg) scale(${(1 - thump * .004).toFixed(4)})`;
      sheen.style.transform = `translate3d(${(((ptr.x - .5) * .34 + p * .5 + (ptr.y - .5) * .08) * vw).toFixed(1)}px,0,0)`;
    }
    const gl = Math.round(clamp(.5 + (ptr.x - .5) * .9 + p * .8, 0, 1) * 200) / 200;
    if (gl !== glossNow && art && p < 1.45) { glossNow = gl; Stickers.paint(lostC, art, choice, gl); }   // not while the lid is off the screen
    // the cabinet's lights come up as it arrives
    if (cab) { const top = cabTop - target, on = Math.round(clamp((vh * .95 - top) / (vh * .55), 0, 1) * 50) / 50; if (on !== onNow) { onNow = on; if (marquee) marquee.style.setProperty('--on', on); if (crt) crt.style.setProperty('--on', on); } }
    if (st.anim) {
      busy = true; const a = st.anim, t = clamp((now - a.t0) / a.dur, 0, 1), e = ease(t), arc = Math.sin(Math.PI * e);
      st.x = lerp(a.from.x, a.to.x, e); st.y = lerp(a.from.y, a.to.y, e) - arc * a.lift;
      st.rot = lerp(a.from.rot, a.to.rot, e) + (a.kind === 'peel' ? Math.sin(t * 9) * .22 * (1 - t) : 0); st.sc = 1 + arc * .16;
      place(); if (t >= 1) { st.anim = null; lost.classList.remove('held'); a.done(); }
    }
    if (crumbs.length) {
      busy = true; const g = crumbC.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, S * 1.5, S * 1.5); g.lineCap = 'round';
      for (const c of crumbs) { c.vy += .32; c.x += c.vx; c.y += c.vy; c.a += c.va; c.life -= .035; g.strokeStyle = `rgba(226,218,188,${clamp(c.life * 1.6, 0, .95)})`; g.lineWidth = c.r; g.beginPath(); g.moveTo(c.x - Math.cos(c.a) * c.r * 1.3, c.y - Math.sin(c.a) * c.r * 1.3); g.lineTo(c.x + Math.cos(c.a) * c.r * 1.3, c.y + Math.sin(c.a) * c.r * 1.3); g.stroke(); }
      crumbs = crumbs.filter(c => c.life > 0); if (!crumbs.length) g.clearRect(0, 0, S * 1.5, S * 1.5);
    }
    if (measureT) { if (now > measureT) { measureT = 0; showGlue(gumLeft() / gum0); } else busy = true; }
    if (busy && !document.hidden) requestAnimationFrame(frame); else running = false;
  }
  addEventListener('scroll', kick, { passive: true });
  addEventListener('pointermove', e => { ptr.tx = e.clientX / (vw || 1); ptr.ty = e.clientY / (vh || 1); kick(); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
  let rz = 0, lastW = 0; addEventListener('resize', () => {
    clearTimeout(rz); rz = setTimeout(() => {
      const w = root.clientWidth, h = innerHeight;
      if (w === lastW && (coarse || h === lastH)) return;         // a toolbar sliding away on a phone or tablet changes only the height: nothing moves for that
      lastW = w; lastH = h; const was = st.stuck; layout(); const gr = mulberry(seed ^ 0x9e3779b9); drawGhost(gr); drawGum(gr); sizeSticker();
      if (was) { st.x = G.x; st.y = G.y; st.rot = G.rot; } else { const h = homeSpot(lay.r[3], lay.r[4]); st.x = h.x; st.y = h.y; st.rot = h.rot; } place(); kick();
    }, 160);
  });
  const again = () => { seed = crypto.getRandomValues(new Uint32Array(1))[0]; deal(false); if (scrollY > 4) scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' }); };
  ['#again', '#again2'].forEach(s => { const b = $(s); if (b) b.addEventListener('click', again); });

  // the tape menu
  (() => { const b = $('#top .menu'), m = $('#menu'); if (!b || !m) return;
    b.addEventListener('click', () => { const o = m.hidden; m.hidden = !o; b.setAttribute('aria-expanded', o); b.textContent = o ? 'Close' : 'Menu'; });
    addEventListener('keydown', e => { if (e.key === 'Escape' && !m.hidden) b.click(); }); })();

  { const gt = $('.game-title'); if (gt) gt.dataset.glow = gt.textContent; }      // the marquee's wide glow is a second copy of its words (see .game-title::after)
  grain(); lastW = root.clientWidth; lastH = innerHeight; deal(true);
  // the stickers use the page's fonts: draw them again once those have loaded
  Stickers.fonts().then(() => { sizeSticker(); decos(); measureCab(); kick(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { measureCab(); kick(); });
  addEventListener('load', () => { measureCab(); kick(); });
})();
