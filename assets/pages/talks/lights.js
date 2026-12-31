// On tour: the stage lights. One canvas behind the page, drawn at half resolution
// (light is soft, so it costs a quarter of the pixels and nobody can tell).
// tour.js tells it where the spotlight should land and which gels are in.
'use strict';
window.Lights = (function () {
  const RES = 0.5;                       // canvas pixels per CSS pixel
  let cv, ctx, W = 0, H = 0, haze = null, hazePat = null, grainTile = null, grainPat = null;
  let beams = [], dots = [], rng = Math.random;
  let gels = [[255, 178, 26], [255, 46, 126], [25, 200, 255]];
  let keyGel = gels[0], washGel = gels[2];
  // the key light: a spring that chases its target
  // (glued: its y is a place on the page, so it rides this frame's scroll exactly; otherwise a place on the screen)
  const key = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, rx: 200, ry: 60, trx: 200, try_: 60, on: 0, ton: 0, glued: false };
  // the follow spot: chases the pointer or the finger
  const follow = { x: 0, y: 0, tx: 0, ty: 0, a: 0, ta: 0, ox: 0.86 };
  let scroll = 0, lean = 0, tLean = 0, crowd = 0, tCrowd = 0, level = 1, tLevel = 1, t = 0;
  let still = false;                     // reduced motion: no sweeping
  let coarse = false;                    // a finger: the scroll is used as it is, never eased

  const lerp = (a, b, f) => a + (b - a) * f;
  const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

  function makeHaze() {
    // smooth value noise, tiled, grey between 0.5 and 1: multiplied over the beams it makes them hang in smoke
    const N = 128, c = document.createElement('canvas'); c.width = c.height = N;
    const x = c.getContext('2d'), img = x.createImageData(N, N), G = 8;
    const g = []; for (let i = 0; i < G * G; i++) g.push(rng());
    const at = (i, j) => g[((j % G + G) % G) * G + ((i % G + G) % G)];
    const s = v => v * v * (3 - 2 * v);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      let v = 0, amp = 0.62, f = G / N;
      for (let o = 0; o < 2; o++) {
        const u = i * f * (o + 1), w = j * f * (o + 1), iu = Math.floor(u), iw = Math.floor(w), fu = s(u - iu), fw = s(w - iw);
        v += amp * lerp(lerp(at(iu, iw), at(iu + 1, iw), fu), lerp(at(iu, iw + 1), at(iu + 1, iw + 1), fu), fw); amp *= 0.6;
      }
      const k = (0.46 + 0.54 * Math.min(1, v)) * 255, p = (j * N + i) * 4;
      img.data[p] = img.data[p + 1] = img.data[p + 2] = k; img.data[p + 3] = 255;
    }
    x.putImageData(img, 0, 0); haze = c; hazePat = null;
    // print grain, laid over the light at the end
    const gc = document.createElement('canvas'); gc.width = gc.height = N; const gx = gc.getContext('2d'), gi = gx.createImageData(N, N);
    for (let p = 0; p < gi.data.length; p += 4) { const k = 70 + Math.random() * 115; gi.data[p] = gi.data[p + 1] = gi.data[p + 2] = k; gi.data[p + 3] = 255; }
    gx.putImageData(gi, 0, 0); grainTile = gc; grainPat = null;
  }

  function rig() {
    // hang the fixtures: more of them on a wide stage, each with its own swing
    const n = W < 700 ? 5 : 8; beams = [];
    for (let i = 0; i < n; i++) beams.push({
      ox: (i + 0.5 + (rng() - 0.5) * 0.6) / n,          // where it hangs, as a fraction of the width
      base: (rng() - 0.5) * 0.5,                         // resting angle
      amp: 0.22 + rng() * 0.3, k: 0.7 + rng() * 0.9, ph: rng() * 6.28,
      spread: 0.07 + rng() * 0.06, gel: i % 3, c: gels[i % 3].slice(), a: 0.55 + rng() * 0.3,
    });
    const crowdSize = (window.TOUR && window.TOUR.crowd && window.TOUR.crowd.length) || 59;   // one light per conference in the data
    dots = []; for (let i = 0; i < crowdSize; i++) dots.push({ x: rng(), y: rng(), f: 0.6 + rng() * 1.8, ph: rng() * 6.28, s: 0.6 + rng() * 0.9 });
    follow.ox = rng() < 0.5 ? 0.14 : 0.86;
  }

  function size() {
    // the canvas is fixed to the top of the screen and as tall as the largest viewport, so its own box is the drawing space:
    // one canvas unit per CSS pixel from the top, whether or not a phone's toolbar is showing
    W = cv.clientWidth || innerWidth; H = cv.clientHeight || innerHeight;
    const w = Math.max(2, Math.ceil(W * RES)), h = Math.max(2, Math.ceil(H * RES));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; hazePat = null; grainPat = null; }
    if (beams.length && beams.length !== (W < 700 ? 5 : 8)) rig();     // a phone turned on its side gets the wide rig
  }

  function cone(ox, oy, ex, ey, w0, w1, c, a) {
    const dx = ex - ox, dy = ey - oy, len = Math.hypot(dx, dy) || 1, px = -dy / len, py = dx / len;
    const g = ctx.createLinearGradient(ox, oy, ex, ey);
    g.addColorStop(0, rgba(c, a)); g.addColorStop(0.55, rgba(c, a * 0.42)); g.addColorStop(1, rgba(c, a * 0.08));
    ctx.fillStyle = g;
    // three nested cones stand in for a blur: bright core, soft edge
    for (const [s, m] of [[1, 0.3], [0.62, 0.34], [0.3, 0.42]]) {
      ctx.globalAlpha = m;
      ctx.beginPath();
      ctx.moveTo(ox + px * w0 * s, oy + py * w0 * s); ctx.lineTo(ex + px * w1 * s, ey + py * w1 * s);
      ctx.lineTo(ex - px * w1 * s, ey - py * w1 * s); ctx.lineTo(ox - px * w0 * s, oy - py * w0 * s);
      ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function pool(x, y, rx, ry, c, a) {
    ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, rgba(c, a)); g.addColorStop(0.55, rgba(c, a * 0.45)); g.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, 6.2832); ctx.fill(); ctx.restore();
  }

  // One frame. dt in seconds. Returns true while something is still moving.
  function frame(dt, scrollY, velocity) {
    t += dt;
    const f = v => 1 - Math.pow(1 - v, dt * 60);       // a per-frame factor at 60 Hz, made frame-rate independent
    scroll = still || coarse ? scrollY : lerp(scroll, scrollY, f(0.16));
    tLean = Math.max(-0.42, Math.min(0.42, velocity * 0.00045));
    lean = lerp(lean, still ? 0 : tLean, f(0.1));
    crowd = lerp(crowd, tCrowd, f(0.06)); level = lerp(level, tLevel, f(0.06));
    // key light spring, stepped at 120 Hz whatever the screen's rate
    if (still) { key.x = key.tx; key.y = key.ty; } else {
      // after a long jump the light comes in from just off the screen, not from pages away
      if (Math.abs(key.ty - key.y) > H * 1.5) key.y = key.ty - Math.sign(key.ty - key.y) * H * 1.5;
      for (let n = Math.max(1, Math.min(6, Math.round(dt * 120))); n > 0; n--) {
        key.vx = (key.vx + (key.tx - key.x) * 0.0225) * 0.8485; key.vy = (key.vy + (key.ty - key.y) * 0.0225) * 0.8485; key.x += key.vx; key.y += key.vy;
      }
    }
    const kx = key.x, ky = key.glued ? key.y - scrollY : key.y;      // where the key light is on the screen in this frame
    key.rx = lerp(key.rx, key.trx, f(0.12)); key.ry = lerp(key.ry, key.try_, f(0.12)); key.on = lerp(key.on, key.ton, f(0.1));
    follow.x = lerp(follow.x, follow.tx, f(0.14)); follow.y = lerp(follow.y, follow.ty, f(0.14)); follow.a = lerp(follow.a, follow.ta, f(0.07));

    ctx.setTransform(RES, 0, 0, RES, 0, 0);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = '#0a090c'; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';

    const L = H * 1.25, top = -40;
    let moving = Math.abs(scroll - scrollY) > 0.5 || Math.abs(lean) > 0.002 || Math.abs(key.vx) + Math.abs(key.vy) > 0.05
      || Math.abs(key.on - key.ton) > 0.01 || Math.abs(follow.a - follow.ta) > 0.01 || Math.abs(follow.x - follow.tx) + Math.abs(follow.y - follow.ty) > 0.6
      || Math.abs(crowd - tCrowd) > 0.01 || Math.abs(level - tLevel) > 0.01;
    beams.forEach((b, i) => {
      const want = i === 0 ? keyGel : (i % 2 ? washGel : gels[b.gel]);
      for (let k = 0; k < 3; k++) { if (Math.abs(b.c[k] - want[k]) > 1) moving = true; b.c[k] = lerp(b.c[k], want[k], f(0.07)); }
      const ox = b.ox * W;
      const ang = b.base + (still ? 0 : b.amp * Math.sin(scroll * 0.0021 * b.k + b.ph) + 0.03 * Math.sin(t * 0.5 + b.ph)) + lean * (0.6 + b.k * 0.4);
      let ex = ox + Math.sin(ang) * L, ey = top + Math.cos(ang) * L;
      let a = b.a * 0.25 * level, w1 = b.spread * L;
      if (i === 0) {
        // the key light leaves its sweep and lands where it is told
        ex = lerp(ex, kx, key.on); ey = lerp(ey, ky, key.on);
        a = lerp(a, 0.34, key.on); w1 = lerp(w1, key.rx * 0.9, key.on);
      }
      cone(ox, top, ex, ey, 5, w1, b.c, a);
      // the lens, a hot dot where the beam enters the picture
      pool(ox + (ex - ox) * (40 / L), 2, 26, 12, b.c, 0.5 * level);
    });
    if (key.on > 0.01) { pool(kx, ky, key.rx, key.ry, [255, 246, 226], 0.2 * key.on); pool(kx, ky, key.rx * 0.9, key.ry * 0.8, keyGel, 0.3 * key.on); }
    if (follow.a > 0.01) {
      cone(follow.ox * W, top, follow.x, follow.y, 4, 70, [255, 244, 222], 0.2 * follow.a);
      pool(follow.x, follow.y, 150, 92, [255, 244, 222], 0.2 * follow.a);
    }
    // phone lights in the crowd, one for every conference
    if (crowd > 0.01) {
      for (const d of dots) {
        const x = d.x * W, y = H * (0.52 + d.y * 0.46) + Math.sin(scroll * 0.004 * d.f + d.ph) * 10;
        const tw = 0.45 + 0.55 * Math.sin(scroll * 0.01 * d.f + t * 1.3 * d.f + d.ph);
        pool(x, y, 15 * d.s, 15 * d.s, [255, 240, 205], 0.3 * crowd * Math.max(0.15, tw));
        ctx.fillStyle = rgba([255, 250, 235], 0.85 * crowd * Math.max(0.2, tw)); ctx.fillRect(x - 1.2, y - 1.2, 2.4, 2.4);
      }
    }
    // haze
    if (!hazePat) hazePat = ctx.createPattern(haze, 'repeat');
    ctx.globalCompositeOperation = 'multiply';
    const hx = (t * 5 + scroll * 0.06) % 512, hy = (scroll * 0.11) % 512;
    ctx.save(); ctx.scale(4, 4); ctx.translate(-hx / 4, -hy / 4); ctx.fillStyle = hazePat; ctx.fillRect(hx / 4, hy / 4, W / 4 + 1, H / 4 + 1); ctx.restore();
    // grain, at canvas resolution so it reads like print
    if (!grainPat) grainPat = ctx.createPattern(grainTile, 'repeat');
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.16;
    ctx.fillStyle = grainPat; ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.globalAlpha = 1; ctx.setTransform(RES, 0, 0, RES, 0, 0);
    // floor falls off into the dark
    ctx.globalCompositeOperation = 'source-over';
    const v = ctx.createLinearGradient(0, H * 0.62, 0, H); v.addColorStop(0, 'rgba(10,9,12,0)'); v.addColorStop(1, 'rgba(10,9,12,.55)');
    ctx.fillStyle = v; ctx.fillRect(0, H * 0.62, W, H * 0.38);
    return moving;
  }

  return {
    init(canvas, opts) {
      cv = canvas; ctx = cv.getContext('2d', { alpha: false }); rng = opts.rng || Math.random; still = !!opts.still; coarse = !!opts.coarse;
      size(); makeHaze(); rig();
      key.x = key.tx = W / 2; key.y = key.ty = H * 0.5; follow.x = follow.tx = W / 2; follow.y = follow.ty = H / 2;
    },
    resize() { size(); },
    reshuffle(r) { rng = r; makeHaze(); rig(); },
    setGels(all, k, w) { gels = all; keyGel = k; washGel = w; },
    setKeyGel(k, w) { keyGel = k; washGel = w; },
    // where the spotlight lands (viewport px); on: 0..1
    // glued: the target is a place on the page (y is where it sits on screen now, sy the scroll it was read at)
    aim(x, y, rx, ry, on, glued, sy) {
      glued = !!glued; sy = sy || 0;
      if (glued !== key.glued) { key.y += glued ? sy : -sy; key.glued = glued; }
      key.tx = x; key.ty = glued ? y + sy : y; key.trx = rx; key.try_ = ry; key.ton = on;
    },
    follow(x, y, on) { if (on) { follow.tx = x; follow.ty = y; if (follow.a < 0.02) { follow.x = x; follow.y = y; } } follow.ta = on ? 1 : 0; },
    crowd(v) { tCrowd = v; }, level(v) { tLevel = v; },
    frame,
  };
})();
