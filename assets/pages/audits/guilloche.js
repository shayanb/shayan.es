// Audits: the security printing. Everything here is drawn fresh from a seed:
// guilloche rosettes, woven bands, a fine line field for the paper, ink masks for
// the stamps and the fibres that only show under the UV lamp.
'use strict';
(() => {
  const TAU = Math.PI * 2;
  // small seeded generator, so one number reproduces a whole print run
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const pick = (r, a) => a[Math.floor(r() * a.length)];
  const between = (r, a, b) => a + r() * (b - a);
  function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return [c, c.getContext('2d')]; }
  const url = c => new Promise(res => c.toBlob(b => res(URL.createObjectURL(b)), 'image/png'));

  // A rosette: rings of interlaced closed curves, the classic banknote motif.
  function rosette(seed, size, ink, ink2) {
    const r = rng(seed), [c, x] = mk(size, size), R = size / 2;
    x.translate(R, R); x.lineJoin = 'round';
    const rings = 3 + Math.floor(r() * 2);
    let outer = R * 0.97;
    for (let i = 0; i < rings; i++) {
      const lobes = pick(r, [8, 10, 12, 14, 16, 18, 20, 24]), strands = pick(r, [6, 8, 9, 10, 12]);
      const width = outer * between(r, 0.2, 0.34), mid = outer - width / 2, amp = width / 2 * between(r, 0.78, 0.96);
      const twist = pick(r, [1, 2, 3]), wob = between(r, 0, 0.35), wobK = pick(r, [2, 3, 4, 5]);
      x.strokeStyle = i % 2 ? ink2 : ink; x.lineWidth = Math.max(0.6, size / 900); x.globalAlpha = 0.9;
      for (let s = 0; s < strands; s++) {
        const ph = s / strands * TAU * twist;
        x.beginPath();
        const N = 720;
        for (let k = 0; k <= N; k++) {
          const t = k / N * TAU;
          const rad = mid + amp * Math.sin(lobes * t + ph) * (1 - wob + wob * Math.cos(wobK * t + ph));
          const px = Math.cos(t) * rad, py = Math.sin(t) * rad;
          k ? x.lineTo(px, py) : x.moveTo(px, py);
        }
        x.closePath(); x.stroke();
      }
      outer = mid - width / 2 - outer * between(r, 0.005, 0.03);
      if (outer < R * 0.12) break;
    }
    // a small sunburst in the heart
    x.globalAlpha = 0.8; x.strokeStyle = ink; x.lineWidth = Math.max(0.5, size / 1100);
    const rays = pick(r, [24, 32, 36, 48]);
    for (let k = 0; k < rays; k++) { const t = k / rays * TAU; x.beginPath(); x.moveTo(Math.cos(t) * outer * 0.25, Math.sin(t) * outer * 0.25); x.lineTo(Math.cos(t) * outer * 0.96, Math.sin(t) * outer * 0.96); x.stroke(); }
    return c;
  }

  // A woven band that tiles sideways: used for page borders and to fill the year numerals.
  function band(seed, w, h, ink, ink2) {
    const r = rng(seed), [c, x] = mk(w, h);
    const waves = pick(r, [3, 4, 5, 6]), strands = pick(r, [7, 9, 11, 13]), inner = pick(r, [2, 3]) * waves;
    x.lineWidth = Math.max(0.6, h / 90);
    for (let pass = 0; pass < 2; pass++) {
      x.strokeStyle = pass ? ink2 : ink; x.globalAlpha = pass ? 0.75 : 0.95;
      for (let s = 0; s < strands; s++) {
        const ph = s / strands * TAU;
        x.beginPath();
        for (let px = 0; px <= w; px += 1.5) {
          const t = px / w * TAU;
          const env = 0.62 + 0.38 * Math.cos(inner * t + (pass ? Math.PI : 0));
          const y = h / 2 + (h / 2 - 2) * env * Math.sin(waves * t + ph + (pass ? 0.6 : 0));
          px ? x.lineTo(px, y) : x.moveTo(px, y);
        }
        x.stroke();
      }
    }
    return c;
  }

  // The paper's own fine pattern: rows of rippling hairlines that tile in both directions.
  function field(seed, size, ink) {
    const r = rng(seed), [c, x] = mk(size, size);
    const rows = pick(r, [30, 36, 40]), gap = size / rows, n = pick(r, [3, 4, 5]), q = 1, a = gap * between(r, 0.7, 1.15);
    x.strokeStyle = ink; x.lineWidth = Math.max(0.5, size / 640); x.globalAlpha = 0.5;
    for (let j = -2; j < rows + 2; j++) {
      const ph = j / rows * TAU * q;
      x.beginPath();
      for (let px = 0; px <= size; px += 2) { const y = j * gap + a * Math.sin(px / size * TAU * n + ph); px ? x.lineTo(px, y) : x.moveTo(px, y); }
      x.stroke();
    }
    return c;
  }

  // How a rubber stamp really prints: mostly solid, starved in places, a few voids.
  function inkMask(seed, size) {
    const r = rng(seed), [c, x] = mk(size, size);
    x.fillStyle = '#000'; x.fillRect(0, 0, size, size);
    x.globalCompositeOperation = 'destination-out';
    // soft starved patches
    for (let i = 0; i < 5; i++) {
      const gx = r() * size, gy = r() * size, gr = size * between(r, 0.16, 0.42), g = x.createRadialGradient(gx, gy, 0, gx, gy, gr);
      g.addColorStop(0, `rgba(0,0,0,${between(r, 0.1, 0.24)})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.fillRect(0, 0, size, size);
    }
    // pinholes and grit
    for (let i = 0; i < size * 2.6; i++) {
      const px = r() * size, py = r() * size, pr = r() < 0.9 ? between(r, 0.3, 1.0) : between(r, 1.0, 2.1);
      x.globalAlpha = between(r, 0.3, 0.85); x.beginPath(); x.arc(px, py, pr * size / 256, 0, TAU); x.fill();
    }
    // one or two dry streaks
    x.globalAlpha = 0.28; x.lineCap = 'round';
    for (let i = 0; i < 2; i++) { x.lineWidth = between(r, 1, 3) * size / 256; x.beginPath(); const y = r() * size; x.moveTo(-10, y); x.bezierCurveTo(size * 0.3, y + between(r, -20, 20), size * 0.6, y + between(r, -20, 20), size + 10, y + between(r, -12, 12)); x.stroke(); }
    return c;
  }

  // Security fibres, printed in ink that only answers to ultraviolet light. Tiles both ways.
  function fibres(seed, size) {
    const r = rng(seed), [c, x] = mk(size, size), cols = ['#7dffa1', '#62e8ff', '#fff36b', '#ff8ad1'];
    x.lineCap = 'round';
    for (let i = 0; i < 16; i++) {
      const px = r() * size, py = r() * size, ang = r() * TAU, len = size * between(r, 0.05, 0.11), bend = between(r, -0.9, 0.9);
      x.strokeStyle = pick(r, cols); x.lineWidth = size / 300 * between(r, 0.9, 1.5); x.globalAlpha = between(r, 0.65, 1);
      for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
        const sx = px + ox * size, sy = py + oy * size;
        x.beginPath(); x.moveTo(sx, sy);
        x.quadraticCurveTo(sx + Math.cos(ang + bend) * len * 0.6, sy + Math.sin(ang + bend) * len * 0.6, sx + Math.cos(ang) * len, sy + Math.sin(ang) * len);
        x.stroke();
      }
    }
    return c;
  }

  window.Guilloche = { rng, pick, between, rosette, band, field, inkMask, fibres, url };
})();
