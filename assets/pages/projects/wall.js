// Projects, first screen: the firewall.
// A brick wall drawn straight on, across the whole drawing. Data packets (outlined datagrams with a header stripe)
// fall in straight lanes, land on the wall, hop back a step, get crossed out and fade: dropped.
// MoaV packets (solid squares in the accent colour) land, test the brick under them, slide along the top of the
// wall to a gap, thread down through it with square turns and carry on below.
// Scroll finds more gaps, one course of bricks at a time, so more traffic gets through.
// Per visit: where the gaps are, how each one bends, the order they are found in, and all the timing.
// A tap or click marks a brick and three MoaV packets test it: a weak brick opens early, a solid one sends them
// along the wall to the nearest gap.
'use strict';
(function () {
  const NC = 5, WORD = 'FIREWALL', DW = 0.1;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  function rng(seed) { let a = seed | 0; return function () { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const pad = (n, w) => String(n).padStart(w, '0');

  function Wall(canvas) {
    const ctx = canvas.getContext('2d');
    let W = 0, H = 0, dpr = 1, seed = 1, ready = false;
    let col = { line: '#f3f7ff', dim: 'rgba(243,247,255,.72)', faint: 'rgba(243,247,255,.3)', accent: '#ffd166', paper: '#1c4b9d' };
    let wordX = 0, small = true, nb = 10, bw = 36, cw = 18, bh = 12, nh = 20, wallH = 60, yT = 0, yB = 0, pw = 11, ph = 7, ms = 7, fs = 30, pitch = 40;
    let gaps = [], lanes = [], pk = [], mv = [], marks = [], flashes = [], queue = [], layer = null;
    let prog = 0, nOpen = 0, dropped = 0, through = 0, accO = 0, accM = 0, ids = 0, hoverH = -1, fine = false, counts = true, hint = true, snap = false;

    const cx = h => (h + 0.5) * cw;
    const X = u => Math.round(u * cw);                       // channel boundary to a whole pixel
    // the brick of course c that holds channel h, as [first channel, last channel + 1]
    function brick(c, h) { if (c % 2 === 0) { const k = h >> 1; return [2 * k, 2 * k + 2]; } const k = (h + 1) >> 1; return [Math.max(0, 2 * k - 1), Math.min(nh, 2 * k + 1)]; }
    const restY = slot => yT - ms / 2 - 2 - ph / 2 - slot * (ph + 2);

    function layout() {
      const r = rng(seed);
      small = W < 560;
      nb = Math.max(6, Math.round(W / (small ? 31 : W < 1000 ? 46 : 58))); bw = W / nb; cw = bw / 2; nh = nb * 2;
      bh = Math.round(clamp(bw * 0.36, 11, 21)); wallH = NC * bh;
      yT = Math.round((H - wallH) * clamp(0.3 + (H - 180) / 600, 0.34, 0.46)); yB = yT + wallH;   // a short drawing keeps room below the wall for the scroll cue
      pw = small ? 11 : 14; ph = small ? 7 : 9; ms = small ? 7 : 8;
      fs = Math.round(wallH * (small ? 0.56 : 0.66)); pitch = Math.min(W / WORD.length, fs * (small ? 0.85 : 1.5));
      // gaps: one per stretch of wall, each a short walk down through the courses
      // far enough apart that two gaps never share a brick: a pier of wall always stands between them
      const G = clamp(Math.round(nh / 8), 3, 7), segW = nh / G, lo = segW < 6.5 ? 0 : -1;
      gaps = [];
      for (let j = 0; j < G; j++) {
        const e = clamp(Math.floor(j * segW + segW / 2 + (r() - 0.5) * Math.max(0, segW - 6.5)), 1, nh - 3);
        const holes = [], pts = [[cx(e), yT]]; let hp = e;
        for (let c = 0; c < NC; c++) {
          const b = brick(c, hp); holes.push(b);
          if (c > 0 && b[1] - b[0] === 2 && r() < 0.42) {
            const other = b[0] === hp ? hp + 1 : hp - 1;
            if (other - e >= lo && other - e <= 1 && other >= 1 && other <= nh - 2) { const y = yT + c * bh + bh / 2; pts.push([cx(hp), y], [cx(other), y]); hp = other; }
          }
        }
        pts.push([cx(hp), yB]);
        gaps.push({ e, holes, pts, exit: hp, t: 2, o: 0, found: false, fo: 0, n: 0 });
      }
      // the order they are found in. The ones open from the start sit away from the middle, where the scroll cue is.
      const order = gaps.map((_, i) => i); for (let i = G - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      const n0 = small ? 1 : 2, cz = WORD.length / 2 * pitch + bw, off = j => Math.abs(cx(gaps[j].e) - W / 2);
      let far = order.filter(j => off(j) > cz).slice(0, n0);                    // clear of the painted word
      if (far.length < n0) far = far.concat(order.filter(j => far.indexOf(j) < 0).sort((p, q) => Math.round((off(q) - off(p)) / bw)).slice(0, n0 - far.length));
      const rest = order.filter(j => far.indexOf(j) < 0);
      // the painted word steps aside a little if a gap that is open from the start would bite into it
      wordX = W / 2; const half = (WORD.length - 1) / 2 * pitch + fs * 0.3;
      for (const j of far) { let a = 1e9, b = -1e9; for (const h of gaps[j].holes) { a = Math.min(a, X(h[0])); b = Math.max(b, X(h[1])); } if (a > W / 2 && a - 5 < wordX + half) wordX = Math.max(W / 2 - 26, a - 5 - half); else if (b < W / 2 && b + 5 > wordX - half) wordX = Math.min(W / 2 + 26, b + 5 + half); }
      far.concat(rest).forEach((j, k) => { gaps[j].t = k < n0 ? -1 : 0.05 + (k - n0) / Math.max(1, G - n0) * 0.7; gaps[j].n = k + 1; });
      lanes = []; for (let h = 0; h < nh; h++) lanes.push({ pile: [], fall: 0, mv: 0, block: false });
      pk = []; mv = []; marks = []; flashes = []; queue = []; accO = accM = 0; dropped = through = 0;
      buildLayer();
      ready = true;
      for (let i = 0; i < 170; i++) step(1 / 30, 0);         // the drawing is already busy when it is first seen
    }

    // the wall itself, drawn once: tinted bricks, the word painted across them, mortar joints
    function buildLayer() {
      if (!layer) layer = document.createElement('canvas');
      layer.width = Math.max(1, Math.round(W * dpr)); layer.height = Math.round((wallH + 4) * dpr);
      const x = layer.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, W, wallH + 4); x.translate(0, 2);
      x.fillStyle = col.line; x.globalAlpha = 0.15; x.fillRect(0, 0, W, wallH);
      x.globalAlpha = 0.92; x.font = `800 ${fs}px Stencil, "Arial Narrow", Impact, sans-serif`; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
      for (let i = 0; i < WORD.length; i++) x.fillText(WORD[i], wordX + (i - (WORD.length - 1) / 2) * pitch, wallH / 2 + fs * 0.36);
      const joints = () => { x.beginPath(); for (let c = 1; c < NC; c++) { x.moveTo(0, c * bh + 0.5); x.lineTo(W, c * bh + 0.5); } for (let c = 0; c < NC; c++) for (let u = c % 2 ? 1 : 2; u < nh; u += 2) { x.moveTo(X(u) + 0.5, c * bh); x.lineTo(X(u) + 0.5, (c + 1) * bh); } x.stroke(); };
      x.globalCompositeOperation = 'destination-out'; x.globalAlpha = 1; x.lineWidth = 2; joints();
      x.globalCompositeOperation = 'source-over'; x.strokeStyle = col.line; x.globalAlpha = 0.6; x.lineWidth = 1; joints();
      x.globalAlpha = 1; x.lineWidth = 1.5; x.beginPath(); x.moveTo(0, 0); x.lineTo(W, 0); x.moveTo(0, wallH); x.lineTo(W, wallH); x.stroke();
    }

    function resize() {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return false;
      const d = Math.min(2, window.devicePixelRatio || 1); if (w === W && h === H && d === dpr) return false;
      W = w; H = h; dpr = d; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      layout(); return true;
    }

    function nearestOpen(x) { let best = null, bd = 1e9; for (const g of gaps) if (g.o >= 1) { const d = Math.abs(cx(g.e) - x); if (d < bd) { bd = d; best = g; } } return best; }
    function spawnM(g, h, mark, fast) {
      const L = lanes[h], lm = L.lastM; let y = -ms - Math.random() * 24; if (lm && lm.st === 0) y = Math.min(y, lm.y - ms * 2 - Math.random() * 8);      // a train, never two on top of each other
      const m = { h, x: cx(h), y, st: 0, g, seg: 0, w: 0, a: 1, mark: mark || null, fast: fast || (mark ? 3 : 1) }; mv.push(m); L.lastM = m; L.mv++;
    }

    function step(dt, boost) {
      const sp = (small ? 64 : 86) * (1 + boost * 1.5);
      // gaps follow the scroll; a gap found by a tap opens by itself
      nOpen = 0;
      for (const g of gaps) {
        let o = clamp((prog - g.t) / DW, 0, 1); if (snap) o = o >= 0.5 ? 1 : 0; if (g.found) { g.fo = Math.min(1, g.fo + dt / 0.8); o = Math.max(o, g.fo); }
        if (o >= 1 && g.o < 1 && g.o > 0) for (let i = 0; i < 3; i++) queue.push({ h: g.e, w: i * 0.16, g });      // a gap just found: the first packets come quickly
        g.o = o; if (o >= 1) nOpen++;
      }
      for (const L of lanes) L.block = false;
      for (const g of gaps) if (g.o > 0) for (let h = g.holes[0][0]; h < g.holes[0][1]; h++) lanes[h].block = true;

      // ordinary data
      accO += dt * nh * (small ? 0.2 : 0.17) * (1 + boost);
      while (accO >= 1) {
        accO -= 1;
        for (let k = 0; k < 4; k++) { const h = Math.floor(Math.random() * nh), L = lanes[h]; if (L.block || L.mv || L.pile.length + L.fall >= 3 || (L.last && L.last.st === 0 && L.last.y < ph * 3)) continue; const q = { h, x: cx(h), y: -ph - Math.random() * 30, st: 0, t: 0, life: 1.5 + Math.random() * 1.7, a: 1, id: ids++ }; pk.push(q); L.last = q; L.fall++; break; }
      }
      for (let i = pk.length - 1; i >= 0; i--) {
        const p = pk[i], L = lanes[p.h];
        if (p.st === 0) {
          p.y += sp * dt;
          if (L.block && p.y > yT - 46) { p.st = 2; p.t = 0; L.fall--; }
          else if (p.y >= restY(L.pile.length)) { p.y = restY(L.pile.length); p.st = 1; p.t = 0; L.pile.push(p); L.fall--; dropped++; }
        } else if (p.st === 1) {
          p.t += dt; const rest = restY(L.pile.indexOf(p)); p.y += (rest - p.y) * (1 - Math.exp(-dt * 14));
          if (p.t > p.life || L.block) { p.st = 2; p.t = 0; L.pile.splice(L.pile.indexOf(p), 1); }
        } else { p.t += dt; p.a = 1 - p.t / 0.45; if (p.a <= 0) pk.splice(i, 1); }
      }

      // MoaV
      for (let i = queue.length - 1; i >= 0; i--) { const q = queue[i]; q.w -= dt; if (q.w <= 0) { queue.splice(i, 1); if (q.mark) spawnM(q.mark.g || nearestOpen(cx(q.h)) || gaps[0], q.h, q.mark); else spawnM(q.g, q.h, null, 2.4); } }
      if (nOpen) accM += dt * (0.8 + 1.5 * nOpen) * (small ? 1 : 1.2) * (1 + boost * 0.8);
      while (accM >= 1) {
        accM -= 1; const open = gaps.filter(g => g.o >= 1), g = open[Math.floor(Math.random() * open.length)]; let h = g.e;
        if (Math.random() < 0.55) { const d = (1 + Math.floor(Math.random() * (small ? 3 : 4))) * (Math.random() < 0.5 ? -1 : 1), h2 = g.e + d; if (h2 >= 0 && h2 < nh) { const L = lanes[h2]; if (!L.block && !L.pile.length && !L.fall) h = h2; } }
        spawnM(g, h, null);
      }
      // a gap that is being found already has a few MoaV packets waiting on the bricks beside it
      for (const g of gaps) {
        if (g.o <= 0 || g.o >= 1) continue;
        g.acc = (g.acc || 0) + dt * 2.2; if (g.acc < 1) continue; g.acc = 0;
        let waiting = 0; for (const m of mv) if (m.g === g && m.st <= 2) waiting++;
        if (waiting >= 3) continue;
        const h2 = g.e + (1 + Math.floor(Math.random() * 3)) * (Math.random() < 0.5 ? -1 : 1);
        if (h2 < 0 || h2 >= nh || lanes[h2].block || lanes[h2].fall || mv.some(m => m.h === h2 && m.st <= 1)) continue;
        for (const p of lanes[h2].pile) p.life = 0;
        spawnM(g, h2, null);
      }
      const ms_ = sp * 1.15;
      for (let i = mv.length - 1; i >= 0; i--) {
        const m = mv[i];
        if (m.st === 0) {                                   // falling in its lane
          m.y += ms_ * dt * m.fast;
          if (m.y >= yT) {
            m.y = yT; lanes[m.h].mv--;
            if (m.mark) testBrick(m);
            if (!m.mark && m.h === m.g.e && m.g.o >= 1) { m.st = 3; m.seg = 0; }
            else { m.st = 1; m.w = 0.16; flashes.push({ h: m.h, t: 0 }); }
          }
        } else if (m.st === 1) {                            // testing the brick under it
          m.w -= dt;
          if (m.w <= 0) { if (m.g.o >= 1) m.st = 2; else if (m.g.found || m.g.o > 0) m.w = 0.05; else { const g = nearestOpen(m.x); if (g) { m.g = g; m.st = 2; } else m.st = 5; } }
        } else if (m.st === 2) {                            // sliding along the top of the wall to the gap
          const tx = cx(m.g.e), d = ms_ * dt;
          if (m.g.o < 1 && !m.g.found) { m.st = 1; m.w = 0.1; }
          else if (Math.abs(tx - m.x) <= d) { m.x = tx; if (m.g.o >= 1) { m.st = 3; m.seg = 0; } }
          else m.x += tx > m.x ? d : -d;
        } else if (m.st === 3) {                            // threading the gap
          let d = ms_ * dt; const pts = m.g.pts;
          while (d > 0 && m.seg < pts.length - 1) { const q = pts[m.seg + 1], dx = q[0] - m.x, dy = q[1] - m.y, l = Math.abs(dx) + Math.abs(dy); if (l <= d) { m.x = q[0]; m.y = q[1]; m.seg++; d -= l; } else { m.x += Math.sign(dx) * d; m.y += Math.sign(dy) * d; d = 0; } }
          if (m.seg >= pts.length - 1) { m.st = 4; through++; }
        } else if (m.st === 4) { m.y += ms_ * dt; if (m.y > H + 12) mv.splice(i, 1); }
        else { m.a -= dt / 0.4; if (m.a <= 0) mv.splice(i, 1); }
      }
      for (let i = flashes.length - 1; i >= 0; i--) { flashes[i].t += dt; if (flashes[i].t > 0.5) flashes.splice(i, 1); }
      for (let i = marks.length - 1; i >= 0; i--) { marks[i].t += dt; if (marks[i].t > 3.2) marks.splice(i, 1); }
    }

    // the first test packet to land on a marked brick decides what the brick is
    function testBrick(m) {
      const k = m.mark;
      if (!k.done) {
        k.done = true; let best = null, bd = 3;
        for (const g of gaps) { const d = Math.abs(g.e - k.h); if (d < bd) { bd = d; best = g; } }
        if (best && best.o >= 1) { k.g = best; k.label = 'OPEN'; }
        else if (best) { best.found = true; best.fo = Math.max(best.fo, best.o); k.g = best; k.label = 'GAP FOUND'; }
        else { k.g = nearestOpen(m.x) || gaps[0]; k.label = 'SOLID'; }
      }
      m.g = k.g;
    }

    function label(lines, x, y, align, glyph, lastA) {
      // a note on the drawing: the linework behind it is cleared so it stays readable
      ctx.font = '500 11.5px Mono, ui-monospace, Menlo, monospace'; ctx.textBaseline = 'middle';
      let w = 0; for (const s of lines) w = Math.max(w, ctx.measureText(s).width);
      const gw = glyph ? 20 : 0, bwid = Math.ceil(w + gw + 12), bhgt = lines.length * 15 + 8, bx = align === 'right' ? x - bwid : x, by = y;
      // the cleared box runs from the edge of the drawing to a lane boundary, so a packet is hidden whole or not at all
      if (align === 'right') { const c0 = Math.floor(bx / cw) * cw; ctx.clearRect(c0, by, W - c0, bhgt + 6); } else ctx.clearRect(0, by - 6, Math.ceil((bx + bwid) / cw) * cw, bhgt + 6);
      ctx.textAlign = 'left'; ctx.globalAlpha = 1;
      if (glyph === 'data') { ctx.strokeStyle = col.line; ctx.lineWidth = 1; ctx.strokeRect(bx + 6.5, by + 7.5, pw, ph); ctx.fillStyle = col.line; ctx.fillRect(bx + 6, by + 7, 3.5, ph + 1); }
      if (glyph === 'moav') { ctx.fillStyle = col.accent; ctx.fillRect(bx + 8, by + 7, ms, ms); }
      lines.forEach((s, i) => { ctx.globalAlpha = lastA != null && i === lines.length - 1 ? lastA : 1; ctx.fillStyle = i === 0 ? col.line : col.dim; ctx.fillText(s, bx + 6 + gw, by + 11.5 + i * 15); });
      ctx.globalAlpha = 1;
    }

    function draw() {
      if (!ready) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(layer, 0, yT - 2, W, wallH + 4);

      // gaps: the bricks on the route come out one course at a time
      ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000';
      for (const g of gaps) {
        if (g.o <= 0) continue;
        for (let c = 0; c < NC; c++) {
          const rc = clamp(g.o * NC - c, 0, 1); if (rc <= 0) break;
          const b = g.holes[c], x0 = X(b[0]) + 1.5, x1 = X(b[1]) - 0.5, y0 = yT + c * bh + (c === 0 ? -2 : 1.5), y1 = yT + (c + 1) * bh + (c === NC - 1 ? 2 : -0.5);
          ctx.globalAlpha = rc; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
          if (c > 0) { const a = g.holes[c - 1], u0 = Math.max(X(a[0]), X(b[0])) + 1.5, u1 = Math.min(X(a[1]), X(b[1])) - 0.5; ctx.fillRect(u0, yT + c * bh - 1, u1 - u0, 3); }
        }
      }
      ctx.globalCompositeOperation = 'source-over';
      // the route through each gap, a dashed trace, drawn as far as the gap has been found
      ctx.strokeStyle = col.accent; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
      for (const g of gaps) {
        if (g.o <= 0) continue;
        const depth = g.o * wallH; ctx.globalAlpha = 0.75; ctx.beginPath(); ctx.moveTo(g.pts[0][0], g.pts[0][1] - 8);
        for (let i = 0; i < g.pts.length; i++) { const p = g.pts[i]; if (p[1] - yT > depth) { const q = g.pts[i - 1] || p; ctx.lineTo(q[0], yT + depth); break; } ctx.lineTo(p[0], p[1]); }
        if (g.o >= 1) ctx.lineTo(cx(g.exit), yB + 16);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.font = '500 11.5px Mono, ui-monospace, Menlo, monospace'; ctx.textBaseline = 'middle'; ctx.fillStyle = col.accent;
      for (const g of gaps) {
        if (g.o < 1) continue; const x = cx(g.exit);
        ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.moveTo(x - 3.5, yB + 12.5); ctx.lineTo(x, yB + 17); ctx.lineTo(x + 3.5, yB + 12.5); ctx.stroke();
        // the gaps that are open from the start are lettered, so the coloured packets need no legend to be read
        if (g.t < 0) { const right = x < W - 70; ctx.textAlign = right ? 'left' : 'right'; ctx.globalAlpha = 1; ctx.fillText('MOAV', x + (right ? 10 : -10), yB + 15); }
      }
      // a brick being tested, the brick under the pointer, a marked brick
      for (const f of flashes) { const b = brick(0, f.h); ctx.globalAlpha = 1 - f.t / 0.5; ctx.strokeStyle = col.accent; ctx.lineWidth = 1.5; ctx.strokeRect(X(b[0]) + 1, yT + 1, X(b[1]) - X(b[0]) - 1, bh - 1); }
      if (hoverH >= 0 && fine) { const b = brick(0, hoverH), x0 = X(b[0]), x1 = X(b[1]); ctx.globalAlpha = 0.9; ctx.strokeStyle = col.accent; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, yT - 9); ctx.lineTo(x0, yT - 14); ctx.lineTo(x1, yT - 14); ctx.lineTo(x1, yT - 9); ctx.stroke(); }
      ctx.font = '500 11.5px Mono, ui-monospace, Menlo, monospace'; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
      for (const k of marks) {
        const b = brick(0, k.h), mx = (X(b[0]) + X(b[1])) / 2, my = yT + bh / 2, a = clamp((3.2 - k.t) / 0.6, 0, 1);
        ctx.globalAlpha = a; ctx.strokeStyle = col.accent; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(mx, my, bh * 0.9, 0, 6.2832); ctx.moveTo(mx - bh * 1.5, my); ctx.lineTo(mx + bh * 1.5, my); ctx.moveTo(mx, my - bh * 1.5); ctx.lineTo(mx, my + bh * 1.5); ctx.stroke();
        if (k.label) { const tw = ctx.measureText(k.label).width + 10, lx = clamp(mx, tw / 2 + 4, W - tw / 2 - 4); ctx.clearRect(lx - tw / 2, yB + 22, tw, 16); ctx.fillStyle = col.accent; ctx.fillText(k.label, lx, yB + 30.5); }
      }

      // data packets: outlined, a header stripe, crossed out once they have been dropped
      ctx.strokeStyle = col.line; ctx.fillStyle = col.line; ctx.lineWidth = 1;
      for (const p of pk) {
        let y = p.y; if (p.st === 1 && p.t < 0.22) y -= 5 * Math.sin(p.t / 0.22 * Math.PI);
        const x0 = Math.round(p.x - pw / 2) + 0.5, y0 = Math.round(y - ph / 2) + 0.5, hit = p.st === 2 || (p.st === 1 && p.t > 0.2);
        ctx.globalAlpha = p.a * (hit ? 0.62 : 1);
        ctx.strokeRect(x0, y0, pw, ph); ctx.fillRect(x0 - 0.5, y0 - 0.5, 3.5, ph + 1);
        if (hit) { ctx.globalAlpha = p.a; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x0 - 1.5, y0 - 1.5); ctx.lineTo(x0 + pw + 1.5, y0 + ph + 1.5); ctx.moveTo(x0 + pw + 1.5, y0 - 1.5); ctx.lineTo(x0 - 1.5, y0 + ph + 1.5); ctx.stroke(); ctx.lineWidth = 1; }
      }
      // MoaV packets: solid squares
      ctx.fillStyle = col.accent;
      for (const m of mv) { ctx.globalAlpha = m.a; ctx.fillRect(Math.round(m.x - ms / 2), Math.round(m.y - ms / 2), ms, ms); }

      // notes on the drawing
      ctx.globalAlpha = 1;
      label(counts ? ['DATA', 'DROPPED ' + pad(dropped % 100000, 4)] : ['DATA: DROPPED'], 4, 4, 'left', 'data');
      label(counts ? ['MOAV', 'THROUGH ' + pad(through % 100000, 4)] : ['MOAV: THROUGH'], 4, H - (counts ? 42 : 27), 'left', 'moav');
      // the hint about bricks only shows once the visitor is scrolling: on the first screen the one thing to do is scroll
      const ha = hint ? clamp((prog - 0.16) / 0.12, 0, 1) : 0;
      if (counts) label(['GAPS ' + nOpen + '/' + gaps.length, fine ? 'CLICK A BRICK' : 'TAP A BRICK'], W - 4, H - 42, 'right', null, ha);
      else if (ha > 0) label([fine ? 'CLICK A BRICK TO TEST IT' : 'TAP A BRICK TO TEST IT'], W - 4, H - 27, 'right', null, ha);
      ctx.globalAlpha = 1;
    }

    function laneAt(x, y) { if (!ready || y < 0 || y > H || x < 0 || x >= W) return -1; return clamp(Math.floor(x / cw), 0, nh - 1); }

    return {
      resize,
      setSeed(s) { seed = s; if (W) layout(); },
      setColors(c) { col = c; if (ready) buildLayer(); },
      refresh() { if (ready) buildLayer(); },                // call when the fonts have loaded
      setOptions(o) { fine = !!o.fine; counts = o.counts !== false; hint = o.hint !== false; },
      setProgress(p) { prog = clamp(p, 0, 1); },
      frame(dt, boost) { if (!ready) return; step(dt, boost || 0); draw(); },
      // a settled picture, for reduced motion
      // (every gap is either found or not: no brick is caught half way out)
      still(p) { if (!ready) return; prog = clamp(p, 0, 1); snap = true; for (let i = 0; i < 200; i++) step(1 / 30, 0); draw(); snap = false; },
      hover(x, y) { hoverH = (y > yT - 70 && y < yB + 20) ? laneAt(x, y) : -1; },
      // mark the brick under a tap or click and send three MoaV packets to test it
      tap(x, y) {
        const h = laneAt(x, y); if (h < 0) return false;
        const k = { h, t: 0, done: false, g: null, label: '' }; marks.push(k); if (marks.length > 3) marks.shift();
        const L = lanes[h]; for (const p of L.pile) p.life = 0;
        for (let i = 0; i < 3; i++) queue.push({ h, w: i * 0.13, mark: k });
        return true;
      },
      stats() { return { gaps: nOpen, total: gaps.length, dropped, through }; },
    };
  }
  window.Wall = Wall;
})();
