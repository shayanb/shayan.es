// Inside: the wallpaper. A wall of square tiles, drawn fresh on every visit.
// Each tile carries one motif and can turn a quarter at a time. Tiles turn under the
// pointer, and in a ring that spreads from wherever a window lands.
'use strict';
window.Wallpaper = function (canvas) {
  const ctx = canvas.getContext('2d');
  const TAU = Math.PI * 2, Q = Math.PI / 2;
  let W = 0, H = 0, dpr = 1, size = 64, cols = 0, rows = 0, ox = 0, oy = 0;
  let pal = null, sprites = [], seed = 1;
  let rot, tgt, kind, seen;
  let ripples = [], rid = 0, dirty = true, light = { x: -999, y: -999, a: 0, ta: 0 };

  function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // The motifs. Each is drawn once into a small canvas, in a box 0..1, and reused for every tile.
  const MOTIFS = {
    // two quarter bands that join into wandering lines when tiles meet
    arcs(c, s, [a, b]) {
      c.lineWidth = s * 0.2; c.lineCap = 'butt';
      c.strokeStyle = a; c.beginPath(); c.arc(0, 0, s / 2, 0, Q); c.stroke();
      c.strokeStyle = b; c.beginPath(); c.arc(s, s, s / 2, Math.PI, Math.PI + Q); c.stroke();
    },
    // a leaf across the diagonal with a smaller one inside it
    leaf(c, s, [a, b]) {
      c.fillStyle = a; c.beginPath(); c.arc(0, s, s, -Q, 0); c.arc(s, 0, s, Q, Math.PI); c.closePath(); c.fill();
      c.fillStyle = b; c.beginPath(); c.arc(s * .5, s * .5, s * .13, 0, TAU); c.fill();
    },
    // a fan of rings growing out of one corner
    fan(c, s, [a, b, d]) {
      [[.96, a], [.7, b], [.44, d || a]].forEach(([r, col]) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, s * r, 0, Q); c.closePath(); c.fill(); });
    },
    // half the tile, with a bite taken out of the far corner
    half(c, s, [a, b]) {
      c.fillStyle = a; c.beginPath(); c.moveTo(0, 0); c.lineTo(s, 0); c.lineTo(0, s); c.closePath(); c.fill();
      c.fillStyle = b; c.beginPath(); c.moveTo(s, s); c.arc(s, s, s * .42, Math.PI, Math.PI + Q); c.closePath(); c.fill();
    },
  };
  const NAMES = Object.keys(MOTIFS);

  function sprite(name, colours, px) {
    const c = document.createElement('canvas'); c.width = c.height = px;
    const g = c.getContext('2d');
    g.fillStyle = pal.wall; g.fillRect(0, 0, px, px);
    MOTIFS[name](g, px, colours);
    return c;
  }

  function mix(hex, to, t) {
    const a = parseInt(hex.slice(1), 16), b = parseInt(to.slice(1), 16);
    const ch = sh => Math.round(((a >> sh) & 255) + (((b >> sh) & 255) - ((a >> sh) & 255)) * t);
    return 'rgb(' + ch(16) + ',' + ch(8) + ',' + ch(0) + ')';
  }
  // Pick a motif or two for this visit. Most of the wall is quiet, tone on tone;
  // a few tiles are glazed in full colour, and any tile the pointer turns is glazed too.
  const BRIGHT = 3;                               // sprites from this index on are the glazed ones
  function build(r) {
    const px = Math.round((size - 2) * dpr);
    const main = NAMES[Math.floor(r() * NAMES.length)];
    const second = NAMES[Math.floor(r() * NAMES.length)];
    const c = pal.c, t1 = mix(pal.wall, '#ffffff', .085), t2 = mix(pal.wall, '#ffffff', .17), t0 = mix(pal.wall, '#000000', .16);
    sprites = [
      sprite(main, [t2, t1, t1], px),
      sprite(main, [t1, t2, t0], px),
      sprite(second, [t1, t0, t2], px),
      sprite(main, [c[0], c[1], c[2]], px),
      sprite(main, [c[1], c[0], c[2]], px),
      sprite(second, [c[0], c[2], c[1]], px),
    ];
  }
  function pick(r) { const u = r(); return r() < 0.075 ? BRIGHT + Math.floor(r() * 3) : u < .56 ? 0 : u < .84 ? 1 : 2; }

  function set(opts) {
    seed = opts.seed >>> 0; pal = opts.palette; size = opts.tile || 64;
    resize();
  }

  function resize() {
    if (!pal) return;
    const b = canvas.getBoundingClientRect();
    W = Math.max(2, Math.round(b.width)); H = Math.max(2, Math.round(b.height));
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    cols = Math.ceil(W / size) + 1; rows = Math.ceil(H / size) + 1;
    ox = Math.round((W - cols * size) / 2); oy = Math.round((H - rows * size) / 2);
    const r = rng(seed);
    build(r);
    const n = cols * rows;
    rot = new Float32Array(n); tgt = new Int16Array(n); kind = new Uint8Array(n); seen = new Int32Array(n);
    // a quiet rule plus noise: rows of the wall share a turn, with strays, so it reads as laid by hand
    const rule = Math.floor(r() * 3);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const k = j * cols + i;
      let t = rule === 0 ? (i + j) % 2 * 2 : rule === 1 ? (i % 2) + (j % 2) * 2 : Math.floor(r() * 4);
      if (r() < 0.16) t = Math.floor(r() * 4);
      tgt[k] = t; rot[k] = t * Q;
      kind[k] = pick(r);
    }
    ripples = []; dirty = true;
  }

  function at(x, y) {
    const i = Math.floor((x - ox) / size), j = Math.floor((y - oy) / size);
    return i < 0 || j < 0 || i >= cols || j >= rows ? -1 : j * cols + i;
  }
  let last = -1;
  // turn the tile under a point (CSS pixels inside the canvas); the same tile only turns once per pass
  function poke(x, y, dir) {
    const k = at(x, y); if (k < 0 || k === last) return false;
    last = k; tgt[k] += dir < 0 ? -1 : 1; if (kind[k] < BRIGHT) kind[k] = BRIGHT + (k * 7 + tgt[k] & 1 ? 0 : (k % 3 === 0 ? 2 : 1)); dirty = true; return true;
  }
  function leave() { last = -1; light.ta = 0; dirty = true; }
  function ripple(x, y, reach) { ripples.push({ x, y, t0: performance.now(), id: ++rid, reach: reach || 420 }); dirty = true; }
  function shine(x, y) { light.x = x; light.y = y; light.ta = 1; dirty = true; }

  // returns true while something is still moving
  let lastTick = 0;
  function tick(now) {
    if (!pal || !rot) return false;
    // frame-rate independent: the same turn takes the same time at 60 and at 120 frames a second
    const dt = Math.min(64, Math.max(1, now - lastTick || 16)); lastTick = now;
    const kr = 1 - Math.exp(-dt / 90), kl = 1 - Math.exp(-dt / 130);
    let moving = false;
    for (let n = ripples.length - 1; n >= 0; n--) {
      const rp = ripples[n], rad = (now - rp.t0) * 0.75;
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const k = j * cols + i; if (seen[k] === rp.id) continue;
        const dx = ox + (i + .5) * size - rp.x, dy = oy + (j + .5) * size - rp.y, d = Math.hypot(dx, dy);
        if (d < rad && d < rp.reach) { seen[k] = rp.id; tgt[k] += 1; }
      }
      if (rad > rp.reach + size) ripples.splice(n, 1); else moving = true;
    }
    for (let k = 0; k < rot.length; k++) {
      const goal = tgt[k] * Q, d = goal - rot[k];
      if (Math.abs(d) > 0.002) { rot[k] += d * kr; moving = true; } else rot[k] = goal;
    }
    const dl = light.ta - light.a; if (Math.abs(dl) > 0.01) { light.a += dl * kl; moving = true; }
    if (moving || dirty) { draw(); dirty = false; }
    return moving;
  }

  function paint(g, w, h, s, offx, offy, nc, nr, getRot, getKind, scale) {
    g.setTransform(scale, 0, 0, scale, 0, 0);
    g.fillStyle = pal.grout; g.fillRect(0, 0, w, h);
    const d = s - 2;
    for (let j = 0; j < nr; j++) for (let i = 0; i < nc; i++) {
      const a = getRot(i, j), cx = offx + (i + .5) * s, cy = offy + (j + .5) * s;
      const m = a % Q, q = m < 0 ? m + Q : m;
      const k = q < 0.001 || q > Q - 0.001 ? 1 : 1 / (Math.cos(q) + Math.sin(q));   // a turning tile shrinks to stay in its cell
      const co = Math.cos(a) * k * scale, si = Math.sin(a) * k * scale;
      g.setTransform(co, si, -si, co, cx * scale, cy * scale);
      g.drawImage(sprites[getKind(i, j)], -d / 2, -d / 2, d, d);
    }
    g.setTransform(scale, 0, 0, scale, 0, 0);
  }

  function draw() {
    paint(ctx, W, H, size, ox, oy, cols, rows, (i, j) => rot[j * cols + i], (i, j) => kind[j * cols + i], dpr);
    // a soft lamp where the pointer is, and darker corners
    if (light.a > 0.01) {
      const g = ctx.createRadialGradient(light.x, light.y, 0, light.x, light.y, 280);
      g.addColorStop(0, 'rgba(255,255,255,' + (0.16 * light.a).toFixed(3) + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    const v = ctx.createRadialGradient(W / 2, H * .45, Math.min(W, H) * .3, W / 2, H / 2, Math.hypot(W, H) * .62);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.34)');
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  }

  // a small still copy of the same wall, for the little screen on the 3D laptop
  // With repeat set, the canvas holds a whole number of tiles so it can be used as a repeating background.
  function still(target, tile, repeat) {
    if (!pal) return;
    const g = target.getContext('2d'), w = target.width, h = target.height;
    const nc = repeat ? Math.round(w / tile) : Math.ceil(w / tile) + 1, nr = repeat ? Math.round(h / tile) : Math.ceil(h / tile) + 1, r = rng(seed ^ 0x9e3779b9);
    const turns = [], kinds = [];
    for (let k = 0; k < nc * nr; k++) { turns.push(Math.floor(r() * 4) * Q); kinds.push(pick(r)); }
    paint(g, w, h, tile, repeat ? 0 : (w - nc * tile) / 2, repeat ? 0 : (h - nr * tile) / 2, nc, nr, (i, j) => turns[j * nc + i], (i, j) => kinds[j * nc + i], 1);
  }

  // a glazed panel for an app that has no screenshot: the same tiles, laid from the app's own number,
  // so every such app gets its own panel and keeps it for the visit
  function cover(target, own, tile) {
    if (!pal || !sprites.length) return;
    const g = target.getContext('2d'), w = target.width, h = target.height, r = rng((seed ^ Math.imul(own | 0, 0x9e3779b1)) >>> 0);
    const nc = Math.ceil(w / tile), nr = Math.ceil(h / tile), base = Math.floor(r() * 4), turns = [], kinds = [];
    for (let k = 0; k < nc * nr; k++) {
      const chequer = (k % nc + Math.floor(k / nc)) % 2 * 2;
      turns.push((r() < 0.72 ? base + chequer : Math.floor(r() * 4)) * Q);
      kinds.push(r() < 0.36 ? BRIGHT + Math.floor(r() * 3) : r() < 0.6 ? 0 : 1);
    }
    paint(g, w, h, tile, (w - nc * tile) / 2, (h - nr * tile) / 2, nc, nr, (i, j) => turns[j * nc + i], (i, j) => kinds[j * nc + i], 1);
  }

  return { set, resize, poke, leave, ripple, shine, tick, still, cover, redraw() { dirty = true; } };
};
