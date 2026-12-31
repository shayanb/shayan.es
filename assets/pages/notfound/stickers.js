// Peeled: the stickers. Five original die-cut designs, drawn on a canvas in a 100-unit box.
// Each has an outline (a list of points) that is also the shape of the ghost it leaves on the lid.
// None of these is one of Shayan's real stickers; those live on the homepage.
'use strict';
(function () {
  const TAU = Math.PI * 2;
  const INK = '#141210', RED = '#f0392b', YEL = '#ffd23f', BLU = '#2748ff', GRN = '#14b892',
        PNK = '#ff6fbf', ORG = '#ff8a1f', CRM = '#fff6e2', PUR = '#7a3df0', SKY = '#9fd4ff', WHT = '#fbf9f2';
  const F = {
    fat: s => `400 ${s}px Bagel, "Arial Black", sans-serif`,
    cond: (s, w = 800) => `${w} condensed ${s}px Bric, "Arial Narrow", sans-serif`,
    mono: s => `500 ${s}px TapeMono, ui-monospace, Menlo, monospace`,
    pen: s => `400 ${s}px Marker, "Comic Sans MS", cursive`,
  };

  // ---- outlines, as points around (0,0), all inside a radius of 50 ----
  const circle = (r, n = 72) => Array.from({ length: n }, (_, i) => [Math.cos(i / n * TAU) * r, Math.sin(i / n * TAU) * r]);
  function rrect(w, h, r, n = 8) {
    const p = [], c = [[w / 2 - r, -h / 2 + r, -Math.PI / 2], [w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, Math.PI / 2], [-w / 2 + r, -h / 2 + r, Math.PI]];
    for (const [cx, cy, a0] of c) for (let i = 0; i <= n; i++) { const a = a0 + i / n * Math.PI / 2; p.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    return p;
  }
  function burst(k, R, r) {          // a price burst: soft teeth
    const p = [], n = k * 8;
    for (let i = 0; i < n; i++) { const a = i / n * TAU - Math.PI / 2, t = .5 + .5 * Math.cos(a * k), rr = r + (R - r) * Math.pow(t, .8); p.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
    return p;
  }
  function ghost() {                 // a dome, straight sides, three scallops along the hem
    const p = [], R = 36, top = -10;
    for (let i = 0; i <= 28; i++) { const a = Math.PI + i / 28 * Math.PI; p.push([Math.cos(a) * R, top + Math.sin(a) * R]); }
    p.push([R, 30]);
    for (let i = 0; i <= 36; i++) { const x = R - i / 36 * 2 * R, y = 34 + Math.abs(Math.sin(i / 36 * Math.PI * 3)) * 11; p.push([x, y]); }
    p.push([-R, 30]);
    return p;
  }
  function diamond(R, r) {           // a road sign: a square on its corner, corners rounded
    const sq = rrect(R * Math.SQRT2, R * Math.SQRT2, r, 6), c = Math.SQRT1_2;
    return sq.map(([x, y]) => [(x - y) * c, (x + y) * c]);
  }

  function trace(g, pts, s = 1) { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x * s, y * s) : g.moveTo(x * s, y * s)); g.closePath(); }
  function ringText(g, text, r, font, start = -Math.PI / 2) {
    g.save(); g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    const total = g.measureText(text).width, per = TAU * r; let a = start;
    for (const ch of text) { const w = g.measureText(ch).width * (per / total); a += w / per * TAU / 2; g.save(); g.rotate(a + Math.PI / 2); g.fillText(ch, 0, -r); g.restore(); a += w / per * TAU / 2; }
    g.restore();
  }
  function centred(g, text, y, font, fill) { g.font = font; g.fillStyle = fill; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 0, y); }
  // shrink a font until the text fits a width
  function fit(g, text, y, mk, size, max, fill) { let s = size; g.font = mk(s); while (g.measureText(text).width > max && s > 4) { s -= .5; g.font = mk(s); } centred(g, text, y, mk(s), fill); }

  const DESIGNS = [
    {
      id: 'badge', name: 'round badge', pts: circle(47),
      colours: [[YEL, INK], [GRN, INK], [PNK, INK], [SKY, INK]],
      draw(g, [c1, c2]) {
        trace(g, this.pts); g.fillStyle = WHT; g.fill();
        trace(g, this.pts, .915); g.fillStyle = c1; g.fill();
        g.fillStyle = c2; ringText(g, 'PAGE NOT FOUND · STILL LOOKING · ', 35.5, F.mono(6.4));
        g.beginPath(); g.arc(0, 0, 28.5, 0, TAU); g.strokeStyle = c2; g.lineWidth = 1.2; g.stroke();
        centred(g, '404', 1.5, F.fat(27), c2);
      },
    },
    {
      id: 'hello', name: 'name tag', pts: rrect(94, 68, 11),
      colours: [[RED, INK], [BLU, INK], [PUR, INK], [GRN, INK]],
      draw(g, [c1, c2]) {
        trace(g, this.pts); g.fillStyle = WHT; g.fill();
        g.save(); trace(g, rrect(85, 59, 7)); g.clip();
        g.fillStyle = '#fffdf7'; g.fillRect(-50, -40, 100, 80);
        g.fillStyle = c1; g.fillRect(-50, -40, 100, 34.5);
        centred(g, 'OOPS', -19.5, F.cond(15.5), '#fff');
        centred(g, 'THIS PAGE IS', -9.4, F.mono(4.6), '#fff');
        g.fillStyle = c1; g.fillRect(-50, 24.5, 100, 20);
        g.restore();
        g.save(); g.rotate(-.06); centred(g, 'missing', 9.6, F.pen(19.5), c2); g.restore();
      },
    },
    {
      id: 'burst', name: 'price burst', pts: burst(14, 48, 40.5),
      colours: [[PNK, INK], [ORG, INK], [YEL, RED], [GRN, INK]],
      draw(g, [c1, c2]) {
        trace(g, this.pts); g.fillStyle = WHT; g.fill();
        trace(g, this.pts, .9); g.fillStyle = c1; g.fill();
        g.save(); g.rotate(-.14);
        centred(g, 'NOW WITH', -17, F.cond(8.4), c2);
        centred(g, 'ZERO', -1.5, F.fat(22.5), c2);
        centred(g, 'PAGES', 15.5, F.cond(12.5), c2);
        g.restore();
      },
    },
    {
      id: 'ghost', name: 'small ghost', pts: ghost(),
      colours: [[CRM, INK], [SKY, INK], [PNK, INK], ['#d8ffe9', INK]],
      draw(g, [c1, c2]) {
        // the die-cut edge follows the ghost, a little fatter
        g.save(); g.lineJoin = 'round'; trace(g, this.pts); g.fillStyle = WHT; g.fill(); g.strokeStyle = WHT; g.lineWidth = 5; g.stroke(); g.restore();
        g.save(); g.translate(0, .6); trace(g, this.pts, .9); g.fillStyle = c1; g.fill(); g.strokeStyle = c2; g.lineWidth = 1.6; g.lineJoin = 'round'; g.stroke(); g.restore();
        g.fillStyle = c2;
        g.beginPath(); g.ellipse(-11, -13, 4.4, 6.2, 0, 0, TAU); g.ellipse(11, -13, 4.4, 6.2, 0, 0, TAU); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(-9.6, -15.4, 1.5, 0, TAU); g.arc(12.4, -15.4, 1.5, 0, TAU); g.fill();
        g.beginPath(); g.ellipse(0, -1.5, 3.2, 4, 0, 0, TAU); g.fillStyle = c2; g.fill();
        g.fillStyle = 'rgba(240,57,43,.35)'; g.beginPath(); g.ellipse(-19, -4, 4.4, 2.6, 0, 0, TAU); g.ellipse(19, -4, 4.4, 2.6, 0, 0, TAU); g.fill();
        g.save(); g.rotate(-.05); centred(g, 'boo. no page.', 15.5, F.pen(8.2), c2); g.restore();
      },
    },
    {
      id: 'sign', name: 'road sign', pts: diamond(47, 7),
      colours: [[YEL, INK], [ORG, INK], ['#c8f23a', INK]],
      draw(g, [c1, c2]) {
        trace(g, this.pts); g.fillStyle = WHT; g.fill();
        trace(g, this.pts, .91); g.fillStyle = c1; g.fill();
        trace(g, this.pts, .8); g.strokeStyle = c2; g.lineWidth = 2.2; g.lineJoin = 'round'; g.stroke();
        fit(g, 'NO PAGE', -6.5, s => F.cond(s), 17, 49, c2);
        fit(g, 'AHEAD', 9.5, s => F.cond(s), 17, 44, c2);
      },
    },
  ];

  // Pick a design and colours from a random function, and render it once at a given pixel size.
  function pick(rnd, avoid) {
    let d; do { d = DESIGNS[Math.floor(rnd() * DESIGNS.length)]; } while (avoid && avoid.includes(d.id) && avoid.length < DESIGNS.length);
    return { design: d, colours: d.colours[Math.floor(rnd() * d.colours.length)] };
  }
  function render(choice, px) {
    const c = document.createElement('canvas'); c.width = c.height = Math.max(2, Math.round(px));
    const g = c.getContext('2d'); g.translate(px / 2, px / 2); g.scale(px / 100, px / 100);
    choice.design.draw(g, choice.colours);
    return c;
  }
  // Paint a rendered sticker into a visible canvas, with a band of gloss that can slide across the vinyl.
  function paint(target, art, choice, gloss) {
    const g = target.getContext('2d'), px = target.width;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, px, px); g.drawImage(art, 0, 0, px, px);
    g.globalCompositeOperation = 'source-atop';
    const x = (gloss * 1.6 - .3) * px, grad = g.createLinearGradient(x - px * .28, 0, x + px * .28, px * .3);
    grad.addColorStop(0, 'rgba(255,255,255,0)'); grad.addColorStop(.5, 'rgba(255,255,255,.32)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, px, px);
    g.globalCompositeOperation = 'source-over';
  }
  const fonts = () => document.fonts && document.fonts.load ? Promise.all(['400 20px Bagel', '800 20px Bric', '500 12px TapeMono', '400 20px Marker'].map(f => document.fonts.load(f).catch(() => 0))) : Promise.resolve();

  window.Stickers = { DESIGNS, pick, render, paint, trace, fonts, palette: { INK, RED, YEL, BLU, GRN, PNK, ORG, CRM, PUR } };
})();
