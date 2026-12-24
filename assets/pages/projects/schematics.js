// Projects: the generated schematics. Each sheet gets a drawing made from a seed (project name + visit),
// in one of seven motif families picked by plain keywords in the project's description. A project that none of
// the keywords fit gets the eighth, "module": a plain block diagram counted out from its own fields.
// They are decoration in the manner of a drawing, not real architecture diagrams.
// The drawing is static; page.js wipes it on from the left as its sheet comes in.
'use strict';
(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const TAU = Math.PI * 2;

  function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { let a = seed | 0; return function () { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // which family for which project: first test that matches wins
  const TESTS = [
    ['chain', /front-run|hiding/, { sub: true }],
    ['pipeline', /\b(cli|docker\w*|toolkit|command-line|wrapper)\b/],
    ['device', /\b(point of sale|atms?)\b/],
    ['chart', /\b(options?|price pairs?)\b/],
    ['mesh', /\b(vpns?|circumvention|agents?)\b/],
    ['layers', /\b(framework|guide|best practices)\b/],
    ['grid', /\b(icons?|metadata|vulnerabilit\w+|scraper)\b/],
    ['chain', /\b(blockchains?|ethereum|smart contracts?|bitcoin|cryptography)\b/],
  ];
  function family(p) {
    if (p.schematic && FAM[p.schematic]) return { name: p.schematic, opt: {} };       // optional YAML field
    const s = ((p.name || '') + ' ' + (p.descr || '')).toLowerCase();
    for (const t of TESTS) if (t[1].test(s)) return { name: t[0], opt: t[2] || {} };
    return { name: 'module', opt: {} };
  }

  const f1 = n => Math.round(n * 10) / 10;
  const L = (x1, y1, x2, y2) => `M${f1(x1)} ${f1(y1)}L${f1(x2)} ${f1(y2)}`;
  const R = (x, y, w, h) => `M${f1(x)} ${f1(y)}h${f1(w)}v${f1(h)}h${f1(-w)}Z`;
  const C = (cx, cy, r) => `M${f1(cx - r)} ${f1(cy)}a${f1(r)} ${f1(r)} 0 1 0 ${f1(r * 2)} 0a${f1(r)} ${f1(r)} 0 1 0 ${f1(-r * 2)} 0`;
  const P = (pts, close) => 'M' + pts.map(p => f1(p[0]) + ' ' + f1(p[1])).join('L') + (close ? 'Z' : '');
  function RR(x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); return `M${f1(x + r)} ${f1(y)}h${f1(w - 2 * r)}a${r} ${r} 0 0 1 ${r} ${r}v${f1(h - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${r}h${f1(-(w - 2 * r))}a${r} ${r} 0 0 1 ${-r} ${-r}v${f1(-(h - 2 * r))}a${r} ${r} 0 0 1 ${r} ${-r}Z`; }

  function Builder(svg, W, H, r) {
    const els = [];
    const add = (tag, attrs, cls) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); e.setAttribute('class', cls); svg.appendChild(e); els.push(e); return e; };
    const b = {
      W, H, r, m: Math.max(16, Math.min(30, W * 0.05)),
      ri: (a, c) => a + Math.floor(r() * (c - a + 1)),
      rf: (a, c) => a + r() * (c - a),
      ln: (d, cls) => add('path', { d, pathLength: 1 }, 'ln' + (cls ? ' ' + cls : '')),
      dl: (d, cls) => add('path', { d }, 'dl' + (cls ? ' ' + cls : '')),
      fl: d => add('path', { d }, 'fl'),
      tx: (x, y, s, anchor, cls) => { const e = add('text', { x: f1(x), y: f1(y), 'text-anchor': anchor || 'start' }, cls || ''); e.textContent = s; return e; },
      arrow(x, y, a, s) { s = s || 6; return b.ln(P([[x - Math.cos(a - 0.45) * s, y - Math.sin(a - 0.45) * s], [x, y], [x - Math.cos(a + 0.45) * s, y - Math.sin(a + 0.45) * s]]), 'thin'); },
      // a dimension line with extension ticks, arrowheads and a label
      dim(x1, y1, x2, y2, label) {
        const a = Math.atan2(y2 - y1, x2 - x1), nx = -Math.sin(a), ny = Math.cos(a), t = 5;
        b.ln(L(x1 - nx * t, y1 - ny * t, x1 + nx * t, y1 + ny * t), 'thin'); b.ln(L(x1, y1, x2, y2), 'thin');
        b.ln(L(x2 - nx * t, y2 - ny * t, x2 + nx * t, y2 + ny * t), 'thin'); b.arrow(x1, y1, a + Math.PI, 5); b.arrow(x2, y2, a, 5);
        const horiz = Math.abs(Math.cos(a)) > 0.7;
        b.tx((x1 + x2) / 2 + (horiz ? 0 : 8), (y1 + y2) / 2 + (horiz ? -6 : 3), label, horiz ? 'middle' : 'start');
      },
      // a lettered callout bubble with a leader line
      callout(x, y, tx_, ty_, letter) { b.ln(L(x, y, tx_, ty_), 'thin'); b.ln(C(x, y, 1.6), 'hot'); b.ln(C(tx_, ty_, 9), 'hot'); b.tx(tx_, ty_ + 3.5, letter, 'middle', 'big'); },
      done() { return els.length; },
    };
    return b;
  }

  // ---- families ----
  function mesh(b) {
    const { W, H, r, m } = b, N = W < 420 ? b.ri(8, 10) : b.ri(10, 14), pts = [];
    const x0 = m + 16, x1 = W - m - 36, y0 = m + 22, y1 = H - m - 26;
    for (let i = 0; i < N; i++) { let best = null, bd = -1; for (let k = 0; k < 14; k++) { const c = [b.rf(x0, x1), b.rf(y0, y1)]; let d = 1e9; for (const p of pts) d = Math.min(d, Math.hypot(p[0] - c[0], (p[1] - c[1]) * 1.25)); if (d > bd) { bd = d; best = c; } } pts.push(best); }
    const deg = new Array(N).fill(0), seen = new Set(), edges = [];
    pts.forEach((p, i) => { pts.map((q, j) => [Math.hypot(p[0] - q[0], p[1] - q[1]), j]).filter(e => e[1] !== i).sort((a, c) => a[0] - c[0]).slice(0, r() < 0.4 ? 3 : 2).forEach(e => { const k = Math.min(i, e[1]) + '-' + Math.max(i, e[1]); if (!seen.has(k)) { seen.add(k); edges.push([i, e[1]]); deg[i]++; deg[e[1]]++; } }); });
    const hub = deg.indexOf(Math.max(...deg));
    b.dl(L(pts[hub][0], y0 - 14, pts[hub][0], y1 + 14)); b.dl(L(x0 - 10, pts[hub][1], x1 + 10, pts[hub][1]));
    edges.forEach(([i, j]) => { const p = pts[i], q = pts[j], a = Math.atan2(q[1] - p[1], q[0] - p[0]), ri = i === hub ? 13 : 7, rj = j === hub ? 13 : 7; b.ln(L(p[0] + Math.cos(a) * ri, p[1] + Math.sin(a) * ri, q[0] - Math.cos(a) * rj, q[1] - Math.sin(a) * rj)); if (r() < 0.45) b.arrow((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, a, 5); });
    pts.forEach((p, i) => {
      if (i === hub) { b.ln(C(p[0], p[1], 13)); b.ln(C(p[0], p[1], 6)); b.fl(C(p[0], p[1], 6)); }
      else if (r() < 0.3) b.ln(R(p[0] - 6, p[1] - 6, 12, 12)); else b.ln(C(p[0], p[1], 7));
      if (i !== hub && r() < 0.55) b.tx(p[0] + 11, p[1] - 8, 'n' + String(i + 1).padStart(2, '0'));
    });
    b.callout(pts[hub][0] + 9, pts[hub][1] - 9, Math.min(W - m - 10, pts[hub][0] + 46), Math.max(m + 10, pts[hub][1] - 40), 'A');
    const xs = pts.map(p => p[0]); b.dim(Math.min(...xs), H - m - 4, Math.max(...xs), H - m - 4, 'n = ' + N);
  }

  function layers(b) {
    const { W, H, r, m } = b, k = H < 260 ? 4 : b.ri(4, 6), cx = W * (0.4 + r() * 0.08);
    const a = Math.min(W * 0.3, (H - 2 * m) * 0.62, 190), bb = a * 0.3, t = 7;
    const step = Math.min(a * 0.42, (H - 2 * m - 2 * bb - t) / Math.max(1, k - 1)), top = (H - ((k - 1) * step + 2 * bb + t)) / 2 + bb;
    b.dl(L(cx, top - bb - 12, cx, top + (k - 1) * step + bb + t + 12));
    for (let i = k - 1; i >= 0; i--) {
      const cy = top + i * step, s = 1 - (k - 1 - i) * 0.035, ax = a * s, by = bb * s;
      b.ln(P([[cx - ax, cy], [cx, cy - by], [cx + ax, cy], [cx, cy + by]], true));
      b.ln(P([[cx - ax, cy], [cx - ax, cy + t], [cx, cy + by + t], [cx + ax, cy + t], [cx + ax, cy]]), 'thin'); b.ln(L(cx, cy + by, cx, cy + by + t), 'thin');
      const nf = b.ri(1, 3); for (let j = 0; j < nf; j++) { const u = b.rf(-0.5, 0.5), v = b.rf(-0.45, 0.45), fx = cx + (u - v) * ax * 0.8, fy = cy + (u + v) * by * 0.8, w = b.rf(8, 16), h = w * 0.3; const d = P([[fx - w, fy], [fx, fy - h], [fx + w, fy], [fx, fy + h]], true); b.ln(d, 'thin'); if (r() < 0.4) b.fl(d); }
      const lx = Math.min(W - m - 26, cx + a + 34); b.ln(L(cx + ax, cy, lx, cy), 'thin'); b.ln(L(lx, cy - 4, lx, cy + 4), 'thin'); b.tx(lx + 6, cy + 3.5, 'L' + (i + 1));
    }
    b.dim(Math.max(m, cx - a - 22), top, Math.max(m, cx - a - 22), top + (k - 1) * step, 'k = ' + k);
    b.callout(cx, top - bb * 0.2, cx - a * 0.55, Math.max(m + 8, top - bb - 18), 'A');
  }

  function pipeline(b) {
    const { W, H, r, m } = b, n = W < 420 ? 4 : b.ri(4, 6), g = W < 420 ? 20 : 30, bw = (W - 2 * m - (n - 1) * g) / n, bh = Math.min(bw * 0.8, H * 0.3), y = H * (H < 260 ? 0.47 : 0.42) - bh / 2;
    const kinds = ['box', 'cyl', 'hex', 'gear', 'box']; const xs = [];
    for (let i = 0; i < n; i++) {
      const x = m + i * (bw + g); xs.push(x); const kind = i === 0 ? 'prompt' : kinds[b.ri(0, kinds.length - 1)];
      if (kind === 'prompt') { b.ln(RR(x, y, bw, bh, 4)); b.ln(L(x, y + 11, x + bw, y + 11), 'thin'); b.ln(P([[x + 9, y + bh * 0.5], [x + 15, y + bh * 0.5 + 5], [x + 9, y + bh * 0.5 + 10]]), 'hot'); b.ln(L(x + 20, y + bh * 0.5 + 10, x + Math.min(bw - 8, 36), y + bh * 0.5 + 10), 'hot'); }
      else if (kind === 'cyl') { const e = 6; b.ln(`M${f1(x)} ${f1(y + e)}a${f1(bw / 2)} ${e} 0 0 1 ${f1(bw)} 0a${f1(bw / 2)} ${e} 0 0 1 ${f1(-bw)} 0v${f1(bh - 2 * e)}a${f1(bw / 2)} ${e} 0 0 0 ${f1(bw)} 0v${f1(-(bh - 2 * e))}`); b.ln(`M${f1(x)} ${f1(y + bh * 0.45)}a${f1(bw / 2)} ${e} 0 0 0 ${f1(bw)} 0`, 'thin'); }
      else if (kind === 'hex') { const q = bw * 0.22; b.ln(P([[x + q, y], [x + bw - q, y], [x + bw, y + bh / 2], [x + bw - q, y + bh], [x + q, y + bh], [x, y + bh / 2]], true)); }
      else if (kind === 'gear') { b.ln(R(x, y, bw, bh)); const rr = Math.min(bw, bh) * 0.26; b.ln(C(x + bw / 2, y + bh / 2, rr)); b.ln(C(x + bw / 2, y + bh / 2, rr * 0.35), 'thin'); for (let t = 0; t < 6; t++) { const a = t / 6 * TAU; b.ln(L(x + bw / 2 + Math.cos(a) * rr, y + bh / 2 + Math.sin(a) * rr, x + bw / 2 + Math.cos(a) * (rr + 5), y + bh / 2 + Math.sin(a) * (rr + 5)), 'thin'); } }
      else { b.ln(R(x, y, bw, bh)); const rows = b.ri(2, 3); for (let t = 0; t < rows; t++) b.ln(L(x + 7, y + bh * (0.3 + t * 0.22), x + bw * b.rf(0.5, 0.9), y + bh * (0.3 + t * 0.22)), 'thin'); }
      b.tx(x + bw / 2, y + bh + 14, 'S' + (i + 1), 'middle');
      if (i > 0) { const px = xs[i - 1] + bw, my = y + bh / 2; if (i === 2 || (n > 4 && i === 4)) { const vx = px + g / 2; b.ln(L(px, my, vx - 6, my)); b.ln(P([[vx - 6, my - 5], [vx + 6, my + 5], [vx + 6, my - 5], [vx - 6, my + 5]], true)); b.ln(L(vx, my - 5, vx, my - 11), 'thin'); b.ln(L(vx + 6, my, x, my)); } else b.ln(L(px, my, x, my)); b.arrow(x, my, 0, 5); }
    }
    // a branch down to a monitor, and a feedback line back to the start
    const j = b.ri(1, n - 1), bx = xs[j] + bw / 2, my = Math.min(H - m - 6, y + bh + (H - y - bh) * 0.62), mw = Math.min(bw * 1.5, 110), mh = Math.min(42, H - my - m + 16);
    b.ln(L(bx, y + bh + 20, bx, my - mh / 2)); b.arrow(bx, my - mh / 2, Math.PI / 2, 5); b.ln(R(bx - mw / 2, my - mh / 2, mw, mh));
    const zig = []; for (let t = 0; t <= 7; t++) zig.push([bx - mw / 2 + 8 + t * (mw - 16) / 7, my + b.rf(-mh * 0.28, mh * 0.28)]); b.ln(P(zig), 'hot');
    b.dl(`M${f1(xs[n - 1] + bw / 2)} ${f1(y)}V${f1(y - 20)}H${f1(xs[0] + bw / 2)}V${f1(y)}`, 'hid'); b.arrow(xs[0] + bw / 2, y, Math.PI / 2, 5);
    b.dim(xs[0], m - 2, xs[n - 1] + bw, m - 2, 'n = ' + n);
    b.callout(bx + mw / 2, my - mh / 2, Math.min(W - m - 10, bx + mw / 2 + 30), my - mh / 2 - 22, 'A');
  }

  function chain(b, opt) {
    const { W, H, r, m } = b, n = W < 420 ? 5 : b.ri(5, 7), g = W < 420 ? 12 : 18, bw = (W - 2 * m - (n - 1) * g) / n, bh = Math.min(bw * 1.15, H * 0.3), by = H * (opt.sub ? 0.56 : 0.6) - bh / 2;
    const up = opt.sub ? b.ri(1, n - 2) : -1, wy = by - 16;
    if (opt.sub) { let d = `M${m - 6} ${f1(wy)}`; const seg = (W - 2 * m + 12) / 14; for (let i = 0; i < 14; i++) d += `q${f1(seg / 2)} ${i % 2 ? 7 : -7} ${f1(seg)} 0`; b.ln(d, 'hot'); b.tx(W - m, wy - 10, 'waterline', 'end'); }
    for (let i = 0; i < n; i++) {
      const x = m + i * (bw + g), y = i === up ? wy - bh * 0.62 : by, hidden = opt.sub && i !== up;
      if (hidden) { b.dl(R(x, y, bw, bh), 'hid'); b.dl(L(x, y + bh * 0.26, x + bw, y + bh * 0.26), 'hid'); }
      else { b.ln(R(x, y, bw, bh)); b.ln(L(x, y + bh * 0.26, x + bw, y + bh * 0.26), 'thin'); b.fl(R(x, y, bw, bh * 0.26)); const rows = b.ri(2, 3); for (let t = 0; t < rows; t++) b.ln(L(x + 6, y + bh * (0.45 + t * 0.18), x + bw * b.rf(0.45, 0.88), y + bh * (0.45 + t * 0.18)), 'thin'); }
      if (i > 0) { const px = m + (i - 1) * (bw + g) + bw, py = (i - 1 === up ? wy - bh * 0.62 : by) + bh / 2, cy = y + bh / 2; if (hidden || (opt.sub && i - 1 !== up)) b.dl(L(px, py, x, cy), 'hid'); else { b.ln(L(px, py, x, cy)); b.ln(C((px + x) / 2, (py + cy) / 2, 3), 'thin'); } }
      b.tx(x + bw / 2, by + bh + 14, i === 0 ? 'n' : 'n+' + i, 'middle');
    }
    // a small hash tree over one block
    if (!opt.sub || H > 240) {
      const t = opt.sub ? up : b.ri(1, n - 2), tx = m + t * (bw + g) + bw / 2, ty = (opt.sub ? wy - bh * 0.62 : by), h = Math.min(54, ty - m - 12), w = Math.min(bw * 1.5, 96);
      if (h > 26) { const root = [tx, ty - h], mids = [[tx - w / 4, ty - h * 0.55], [tx + w / 4, ty - h * 0.55]], leaves = [-3, -1, 1, 3].map(q => [tx + q * w / 8, ty - h * 0.14]);
        b.ln(L(tx, ty, tx, ty - h * 0.14 + 3), 'thin'); mids.forEach((p, i) => { b.ln(L(root[0], root[1], p[0], p[1]), 'thin'); b.ln(L(p[0], p[1], leaves[i * 2][0], leaves[i * 2][1]), 'thin'); b.ln(L(p[0], p[1], leaves[i * 2 + 1][0], leaves[i * 2 + 1][1]), 'thin'); });
        b.ln(C(root[0], root[1], 4.5), 'hot'); mids.forEach(p => b.ln(C(p[0], p[1], 3.5))); leaves.forEach(p => b.ln(R(p[0] - 3, p[1] - 3, 6, 6)));
        b.callout(root[0] + 4, root[1] - 3, Math.min(W - m - 10, root[0] + 40), Math.max(m + 9, root[1] - 14), 'A'); }
    }
    b.dim(m, H - m - 2, m + n * bw + (n - 1) * g, H - m - 2, n + ' blocks');
  }

  function device(b) {
    const { W, H, r, m } = b, h = Math.min(H - 2 * m - 22, 300), w = Math.min(h * 0.72, W * 0.34), x = W * 0.3 - w / 2 + b.rf(-8, 8), y = (H - h) / 2 + 4;
    const ox = Math.min(w * 0.75, W - (x + w) - m - 40), oy = -Math.min(22, y - m);
    b.dl(RR(x + ox, y + oy, w, h, 8), 'hid'); [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].forEach(c => b.ln(L(c[0], c[1], c[0] + ox, c[1] + oy), 'thin'));
    b.ln(RR(x, y, w, h, 8));
    const sx = x + w * 0.12, sy = y + h * 0.08, sw = w * 0.76, sh = h * 0.34; b.ln(R(sx, sy, sw, sh)); b.fl(R(sx, sy, sw, sh));
    for (let t = 0; t < 3; t++) b.ln(L(sx + 6, sy + sh * (0.3 + t * 0.2), sx + sw * b.rf(0.4, 0.85), sy + sh * (0.3 + t * 0.2)), 'thin');
    const kx = x + w * 0.18, ky = y + h * 0.5, kw = w * 0.64, kh = h * 0.3, cw = kw / 3, chh = kh / 4;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) b.ln(R(kx + i * cw + 2, ky + j * chh + 2, cw - 4, chh - 4), 'thin');
    const ly = y + h * 0.89; b.ln(L(x + w * 0.25, ly, x + w * 0.75, ly)); b.ln(L(x + w * 0.25, ly + 3, x + w * 0.75, ly + 3), 'thin');
    // the slip coming out of the slot
    const rx = x + w * 0.32, rw = w * 0.36, rh = Math.min(30, H - (ly + 3) - m + 6); const zz = [[rx, ly + 3], [rx, ly + 3 + rh]]; for (let t = 1; t <= 6; t++) zz.push([rx + rw * t / 6, ly + 3 + rh + (t % 2 ? -4 : 0)]); zz.push([rx + rw, ly + 3]); b.ln(P(zz), 'hot');
    const cxr = Math.min(W - m - 12, x + w + ox + 44);
    b.callout(sx + sw, sy + sh * 0.5, cxr, sy + sh * 0.3 + oy, 'A'); b.callout(kx + kw, ky + kh * 0.5, cxr, ky + kh * 0.6, 'B'); b.callout(x + w * 0.75, ly, cxr, Math.min(H - m - 10, ly + 14), 'C');
    b.dim(x, y - 12 + (oy < -14 ? 0 : 0), x + w, y - 12, 'w'); b.dim(Math.max(m - 4, x - 16), y, Math.max(m - 4, x - 16), y + h, 'h');
  }

  function grid(b) {
    const { W, H, r, m } = b, det = W < 420 ? 34 : 48, cols = W < 420 ? 6 : b.ri(7, 9), rows = H < 260 ? 4 : b.ri(4, 5);
    const cell = Math.min((W - 2 * m - det * 2 - 46) / cols, (H - 2 * m - 20) / rows), gx = m + 14, gy = (H - rows * cell) / 2 + 6;
    for (let j = 0; j <= rows; j++) b.ln(L(gx, gy + j * cell, gx + cols * cell, gy + j * cell), 'thin');
    for (let i = 0; i <= cols; i++) b.ln(L(gx + i * cell, gy, gx + i * cell, gy + rows * cell), 'thin');
    for (let i = 0; i < cols; i++) b.tx(gx + i * cell + cell / 2, gy - 6, String.fromCharCode(65 + i), 'middle');
    for (let j = 0; j < rows; j++) b.tx(gx - 6, gy + j * cell + cell / 2 + 3.5, String(j + 1), 'end');
    const glyph = (kind, cx, cy, s, cls) => {
      if (kind === 0) b.ln(C(cx, cy, s), cls); else if (kind === 1) b.ln(R(cx - s, cy - s, s * 2, s * 2), cls);
      else if (kind === 2) b.ln(P([[cx, cy - s], [cx + s, cy + s * 0.8], [cx - s, cy + s * 0.8]], true), cls);
      else if (kind === 3) { b.ln(L(cx - s, cy - s, cx + s, cy + s), cls); b.ln(L(cx - s, cy + s, cx + s, cy - s), cls); }
      else if (kind === 4) b.ln(P([[cx, cy - s], [cx + s, cy], [cx, cy + s], [cx - s, cy]], true), cls);
      else { const pts = []; for (let t = 0; t < 6; t++) pts.push([cx + Math.cos(t / 6 * TAU) * s, cy + Math.sin(t / 6 * TAU) * s]); b.ln(P(pts, true), cls); }
    };
    const pick = [b.ri(Math.max(0, cols - 3), cols - 1), b.ri(0, rows - 1)]; let pk = 0;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const here = i === pick[0] && j === pick[1]; if (!here && r() < 0.16) continue; const k = b.ri(0, 5); if (here) pk = k; glyph(k, gx + i * cell + cell / 2, gy + j * cell + cell / 2, cell * 0.24, here ? 'hot' : ''); }
    const px = gx + pick[0] * cell + cell / 2, py = gy + pick[1] * cell + cell / 2, dx = W - m - det - 4, dy = Math.max(m + det + 8, Math.min(H - m - det - 16, py + b.rf(-30, 30)));
    b.ln(C(px, py, cell * 0.62), 'hot'); const a = Math.atan2(dy - py, dx - px); b.ln(L(px + Math.cos(a) * cell * 0.62, py + Math.sin(a) * cell * 0.62, dx - Math.cos(a) * det, dy - Math.sin(a) * det), 'thin');
    b.ln(C(dx, dy, det)); glyph(pk, dx, dy, det * 0.46, 'hot'); b.tx(dx, dy + det + 14, String.fromCharCode(65 + pick[0]) + (pick[1] + 1) + '  3:1', 'middle');
    b.dim(gx, gy + rows * cell + 14, gx + cols * cell, gy + rows * cell + 14, cols + ' x ' + rows);
  }

  function chart(b) {
    const { W, H, r, m } = b, ox = m + 24, oy = H - m - 22, ax = W - m - 12, ay = m + (H > 260 ? 44 : 30);
    b.ln(L(ox, oy, ax, oy)); b.arrow(ax, oy, 0, 6); b.ln(L(ox, oy, ox, ay)); b.arrow(ox, ay, -Math.PI / 2, 6);
    for (let t = 1; t < 9; t++) b.ln(L(ox + (ax - ox) * t / 9, oy, ox + (ax - ox) * t / 9, oy + 4), 'thin');
    for (let t = 1; t < 5; t++) b.ln(L(ox - 4, oy - (oy - ay) * t / 5, ox, oy - (oy - ay) * t / 5), 'thin');
    b.tx(ax, oy + 16, 'price', 'end'); b.tx(ox + 6, ay + 2, 'payoff');
    const k1 = ox + (ax - ox) * b.rf(0.26, 0.36), k2 = ox + (ax - ox) * b.rf(0.6, 0.72), lo = oy - (oy - ay) * 0.24, hi = oy - (oy - ay) * 0.78;
    b.dl(L(ox, oy - 4, ax - 10, ay + 12)); // the underlying
    b.ln(P([[ox, lo], [k1, lo], [k2, hi], [ax - 12, hi]]), 'hot');
    b.dl(L(k1, lo, k1, oy), 'hid'); b.dl(L(k2, hi, k2, oy), 'hid'); b.tx(k1, oy + 16, 'K1', 'middle'); b.tx(k2, oy + 16, 'K2', 'middle');
    b.ln(C(k1, lo, 3)); b.ln(C(k2, hi, 3));
    b.dim(k1, oy - 12, k2, oy - 12, 'collar');
    // the feed: one price for every block
    const n = W < 420 ? 7 : 10, fy = m + 6, bw = 12; const zig = [];
    for (let i = 0; i < n; i++) { const x = ox + 14 + (ax - ox - 40) * i / (n - 1), y = oy - (oy - ay) * (0.12 + i / (n - 1) * 0.62 + b.rf(-0.07, 0.07)); zig.push([x, y]); if (H > 220) { b.ln(R(x - bw / 2, fy, bw, bw * 0.8), 'thin'); if (i) b.ln(L(x - bw / 2, fy + bw * 0.4, x - (ax - ox - 40) / (n - 1) + bw / 2, fy + bw * 0.4), 'thin'); b.dl(L(x, fy + bw * 0.8, x, y), 'hid'); } b.ln(C(x, y, 1.8), 'thin'); }
    b.ln(P(zig), 'thin');
    b.callout(zig[n - 2][0], zig[n - 2][1], Math.min(W - m - 10, zig[n - 2][0] + 30), zig[n - 2][1] + 30, 'A');
  }

  // The fallback for a project the keyword tests do not know: one core block lettered with the project's initials,
  // and one connector for each thing the project has attached (repo, website, further reading, screenshots).
  function module(b, opt, p) {
    const { W, H, r, m } = b; p = p || {};
    const things = (p.github ? 1 : 0) + (p.website ? 1 : 0) + (p.media || []).length + (p.shots || []).length;
    const k = Math.max(3, Math.min(W < 420 ? 6 : 8, things)), nl = Math.ceil(k / 2), nr = k - nl;
    const cw = Math.min(W * 0.28, 170), ch = Math.min(H * 0.42, 150), cx = W * (0.47 + r() * 0.06), cy = H * 0.5, x0 = cx - cw / 2, y0 = cy - ch / 2;
    b.dl(L(cx, m - 2, cx, H - m + 2)); b.dl(L(m + 4, cy, W - m - 4, cy));
    b.ln(R(x0, y0, cw, ch)); b.fl(R(x0, y0, cw, ch * 0.2)); b.ln(L(x0, y0 + ch * 0.2, x0 + cw, y0 + ch * 0.2), 'thin'); b.ln(R(x0 + 5, y0 + ch * 0.2 + 5, cw - 10, ch * 0.8 - 10), 'thin');
    const ini = String(p.title || p.name || '').split(/[^A-Za-z0-9]+/).filter(Boolean).map(w => w[0].toUpperCase()).slice(0, 3).join('');
    if (ini) b.tx(cx, y0 + ch * 0.2 + 20, ini, 'middle', 'big');
    for (let t = 0; t < 3; t++) b.ln(L(x0 + 14, y0 + ch * (0.56 + t * 0.12), x0 + cw * b.rf(0.5, 0.86), y0 + ch * (0.56 + t * 0.12)), 'thin');
    const sw = W < 420 ? 22 : 30, far = Math.min(W * 0.36, cx - m - sw - 6, W - m - sw - 6 - cx);
    const side = (n, dir) => {
      for (let i = 0; i < n; i++) {
        const py = y0 + ch * 0.2 + ch * 0.8 * (i + 1) / (n + 1), sy = m + 12 + (H - 2 * m - 24) * (n === 1 ? (dir > 0 ? 0.26 : 0.74) : (i + 0.5) / n) + b.rf(-6, 6), sx = cx + dir * (cw / 2 + far * b.rf(0.72, 1)), mx = cx + dir * (cw / 2 + far * (0.24 + 0.16 * (dir > 0 ? i : n - 1 - i) / Math.max(1, n - 1)));
        b.ln(R(cx + dir * cw / 2 - 2.5, py - 2.5, 5, 5), 'hot');
        b.ln(P([[cx + dir * cw / 2, py], [mx, py], [mx, sy], [sx - dir * sw / 2, sy]])); b.arrow(sx - dir * sw / 2, sy, dir > 0 ? 0 : Math.PI, 5);
        if (r() < 0.5) b.ln(R(sx - sw / 2, sy - sw * 0.36, sw, sw * 0.72)); else b.ln(C(sx, sy, sw * 0.4));
        b.tx(sx, sy - sw * 0.36 - 6, (dir > 0 ? 'R' : 'L') + (i + 1), 'middle');
      }
    };
    side(nl, -1); side(nr, 1);
    b.dim(x0, Math.min(H - m - 2, y0 + ch + 16), x0 + cw, Math.min(H - m - 2, y0 + ch + 16), 'n = ' + k);
    b.callout(x0 + cw, y0, Math.min(W - m - 10, x0 + cw + 26), Math.max(m + 9, y0 - 22), 'A');
  }

  const FAM = { mesh, layers, pipeline, chain, device, grid, chart, module };

  window.Schematic = {
    family,
    // fill an <svg> with a drawing for project p, at W x H user units
    build(svg, p, W, H, visitSeed) {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      svg.setAttribute('viewBox', `0 0 ${Math.round(W)} ${Math.round(H)}`);
      const fam = family(p), r = rng(hash(p.name) ^ visitSeed);
      const b = Builder(svg, W, H, r);
      // corner register marks
      const q = 9; [[4, 4, 1, 1], [W - 4, 4, -1, 1], [4, H - 4, 1, -1], [W - 4, H - 4, -1, -1]].forEach(c => b.ln(P([[c[0] + q * c[2], c[1]], [c[0], c[1]], [c[0], c[1] + q * c[3]]]), 'thin'));
      FAM[fam.name](b, fam.opt, p);
      return { family: fam.name, strokes: b.done() };
    },
  };
})();
