// Lid: the stickers. Each one is drawn on a small canvas (or cut from a photo of a
// real sticker) and carries the note you read when you peel it.
// Content comes from the shayan.es repo data: about.md and _data/index/*.yml.
'use strict';
const TAU = Math.PI * 2;
const PADF = 0.09;            // transparent margin around every sticker, for its shadow
const SITE = window.LID && window.LID.site != null ? window.LID.site : 'https://shayan.es';   // '' on the real site
const INK = '#141210', RED = '#f0392b', YEL = '#ffd23f', BLU = '#2748ff', NAVY = '#131c4a',
      GRN = '#14b892', PNK = '#ff6fbf', ORG = '#ff8a1f', CRM = '#fff6e2', PUR = '#7a3df0';
const F = {
  fat: s => `400 ${s}px Bagel`,
  cond: (s, w = 900) => `${w} ${s}px Shoulders`,
  sans: (s, w = 700) => `${w} ${s}px Bric`,
  mono: (s, w = 500) => `${w} ${s}px Mono`,
  pen: s => `400 ${s}px Marker`,
};

// Older browsers lack roundRect.
if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2); this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath();
};
function mk(w, h) { const c = document.createElement('canvas'); c.width = Math.max(2, Math.round(w)); c.height = Math.max(2, Math.round(h)); return [c, c.getContext('2d')]; }

// A canvas whose drawing space is W x H design units, scaled so the longer side is T pixels.
function sheet(W, H, T) {
  const pad = Math.round(T * PADF), k = (T - 2 * pad) / Math.max(W, H);
  const [c, ctx] = mk(W * k + 2 * pad, H * k + 2 * pad);
  ctx.translate(pad, pad); ctx.scale(k, k);
  return { c, ctx, k, pad };
}

function shapePath(ctx, shape, W, H, r) {
  ctx.beginPath();
  if (shape === 'circle') ctx.ellipse(W / 2, H / 2, W / 2, H / 2, 0, 0, TAU);
  else if (shape === 'hex') for (let i = 0; i < 6; i++) { const a = TAU * i / 6 - Math.PI / 2; ctx.lineTo(W / 2 + Math.cos(a) * W / 1.74, H / 2 + Math.sin(a) * H / 2); }
  else if (shape === 'diamond') { ctx.moveTo(W / 2, 0); ctx.lineTo(W, H / 2); ctx.lineTo(W / 2, H); ctx.lineTo(0, H / 2); }
  else if (shape === 'shield') { ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, H * .5); ctx.bezierCurveTo(W, H * .8, W * .7, H * .93, W / 2, H); ctx.bezierCurveTo(W * .3, H * .93, 0, H * .8, 0, H * .5); }
  else if (shape === 'star') for (let i = 0; i < 10; i++) { const a = TAU * i / 10 - Math.PI / 2, q = i % 2 ? .46 : 1; ctx.lineTo(W / 2 + Math.cos(a) * W / 2 * q, H / 2 + Math.sin(a) * H / 2 * q); }
  else if (shape === 'bolt') { const p = [[.58, 0], [.12, .56], [.44, .56], [.34, 1], [.88, .38], [.54, .38]]; p.forEach(([x, y]) => ctx.lineTo(x * W, y * H)); }
  else ctx.roundRect(0, 0, W, H, r * Math.min(W, H));
  ctx.closePath();
}

// A shaped sticker with a white die-cut border. draw() paints inside the shape.
function plate(W, H, T, o, draw) {
  const { c, ctx } = sheet(W, H, T), b = (o.border ?? .045) * Math.min(W, H) * (o.shape === 'circle' ? 1 : 1);
  const ins = b, w = W - 2 * ins, h = H - 2 * ins;
  ctx.lineJoin = 'round';
  if (b > 0) {
    ctx.save(); ctx.translate(ins, ins); shapePath(ctx, o.shape, w, h, o.r ?? .12);
    ctx.fillStyle = ctx.strokeStyle = o.edge || '#fff'; ctx.lineWidth = 2 * b; ctx.stroke(); ctx.fill(); ctx.restore();
  }
  ctx.save(); ctx.translate(ins, ins); shapePath(ctx, o.shape, w, h, o.r ?? .12); ctx.fillStyle = o.fill || '#fff'; ctx.fill(); ctx.clip();
  draw && draw(ctx, w, h); ctx.restore();
  return c;
}

function text(ctx, s, x, y, font, color, align = 'center', base = 'alphabetic') {
  ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = base; ctx.fillText(s, x, y);
}
// Letter by letter with a fixed gap, for tape labels and wide caps.
function spaced(ctx, s, x, y, font, color, gap, align = 'center') {
  ctx.font = font; ctx.fillStyle = color; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  const ws = [...s].map(ch => ctx.measureText(ch).width + gap), total = ws.reduce((a, b) => a + b, 0) - gap;
  let px = align === 'center' ? x - total / 2 : x;
  [...s].forEach((ch, i) => { ctx.fillText(ch, px, y); px += ws[i]; });
  return total;
}
function ring(ctx, s, cx, cy, r, font, color) {
  ctx.font = font; ctx.fillStyle = color; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const one = [...s].reduce((a, ch) => a + ctx.measureText(ch).width, 0), n = Math.max(1, Math.floor(TAU * r / one));
  const all = s.repeat(n), sp = TAU * r / (n * one); let ang = -Math.PI / 2;
  for (const ch of all) {
    const w = ctx.measureText(ch).width * sp / r; ang += w / 2;
    ctx.save(); ctx.translate(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r); ctx.rotate(ang + Math.PI / 2); ctx.fillText(ch, 0, 0); ctx.restore();
    ang += w / 2;
  }
}
// Paint white under everything already drawn, grown by b pixels: the die-cut edge.
function dieCut(c, b, color = '#fff') {
  const [sil, sx] = mk(c.width, c.height); sx.drawImage(c, 0, 0); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = color; sx.fillRect(0, 0, c.width, c.height);
  const [out, ox] = mk(c.width, c.height);
  for (let i = 0; i < 28; i++) { const a = TAU * i / 28; ox.drawImage(sil, Math.cos(a) * b, Math.sin(a) * b); if (i % 2) ox.drawImage(sil, Math.cos(a) * b * .55, Math.sin(a) * b * .55); }
  ox.drawImage(sil, 0, 0); ox.drawImage(c, 0, 0);
  return out;
}
// Chunky die-cut lettering.
function word(lines, T, o = {}) {
  const [m, mx] = mk(8, 8), size = 100, font = (o.font || F.fat)(size), lh = size * (o.lh || .92);
  mx.font = font; const W = Math.max(...lines.map(l => mx.measureText(l).width)) + 70, H = lines.length * lh + 60;
  const { c, ctx, k } = sheet(W, H, T);
  ctx.lineJoin = 'round'; ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  lines.forEach((l, i) => {
    const y = 30 + lh * (i + .82);
    ctx.strokeStyle = o.stroke || INK; ctx.lineWidth = o.sw ?? 20; ctx.strokeText(l, W / 2, y);
    if (o.drop) { ctx.fillStyle = o.stroke || INK; ctx.fillText(l, W / 2 + 5, y + 7); }
    ctx.fillStyle = Array.isArray(o.fill) ? o.fill[i % o.fill.length] : (o.fill || YEL); ctx.fillText(l, W / 2, y);
  });
  return dieCut(c, 9 * k * (o.bw ?? 1));
}
// Embossed label tape. Tokens U D L R are drawn as arrows.
function tape(tokens, T, color = INK, arrows = false) {
  const size = 50, adv = 40, W = tokens.length * adv + 56, H = 84;
  const { c, ctx } = sheet(W, H, T);
  ctx.fillStyle = color; ctx.fillRect(0, 0, W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,.25)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const glyph = (t, x, y, col) => {
    ctx.fillStyle = ctx.strokeStyle = col;
    const a = { U: -Math.PI / 2, D: Math.PI / 2, L: Math.PI, R: 0 }[t];
    if (!arrows || a === undefined) { ctx.font = F.mono(size, 500); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.fillText(t, x, y); return; }
    ctx.save(); ctx.translate(x, y - 17); ctx.rotate(a); ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-13, 0); ctx.lineTo(11, 0); ctx.stroke(); ctx.beginPath(); ctx.moveTo(15, 0); ctx.lineTo(2, -11); ctx.lineTo(2, 11); ctx.closePath(); ctx.fill(); ctx.restore();
  };
  tokens.forEach((t, i) => { const x = 28 + adv * (i + .5), y = H / 2 + 17; glyph(t, x + 1.5, y + 2.5, 'rgba(0,0,0,.5)'); glyph(t, x, y, '#f4f1ea'); });
  return c;
}
const chars = s => [...s];

// A photo of a real sticker, already cut out. border > 0 adds a die-cut edge.
function cutout(img, T, border = 0) {
  const { c, ctx, k } = sheet(img.width, img.height, T);
  ctx.imageSmoothingQuality = 'high'; ctx.drawImage(img, 0, 0);
  return border ? dieCut(c, border * T) : c;
}
function cover(ctx, img, w, h, zoom = 1) {
  const s = Math.max(w / img.width, h / img.height) * zoom; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, (w - img.width * s) / 2, (h - img.height * s) / 2, img.width * s, img.height * s);
}
function contain(ctx, img, x, y, w, h) {
  const s = Math.min(w / img.width, h / img.height); ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, x + (w - img.width * s) / 2, y + (h - img.height * s) / 2, img.width * s, img.height * s);
}

const IMAGES = ['alien', 'balls', 'breaking', 'coiniran', 'cute', 'ethduties', 'kind', 'legions', 'logo', 'me', 'merge', 'moav', 'nedagram', 'padsnap', 'phd', 'puffer', 'shiryakhat', 'skull', 'truth', 'unchained', 'winner'];

// The chapters, in scroll order. Each owns one cell of the lid.
const CHAPTERS = ['hello', 'break', 'bitcoin', 'audit', 'tour', 'scholar', 'through', 'play'];

// fin = [foil on white areas, foil on everything, glitter, gloss]; mode 0 = rainbow sweep, 1 = cracked-ice facets
function buildStickers(I, pubCount = 13) {
  const S = [];
  const add = (id, ch, w, art, title, note, link, o = {}) => S.push(Object.assign({ id, ch, w, art, title, note, link, fin: [0, 0, 0, 1], mode: 0, rot: 14, T: 384 }, o));
  const L = (label, href) => ({ label, href: href.startsWith('http') ? href : SITE + href });

  // ---------- hello
  add('hello', 0, 400, T => plate(600, 400, T, { r: .1, fill: RED, border: .035 }, (c, w, h) => {
    text(c, 'HELLO', w / 2, 116, F.cond(128), '#fff'); text(c, 'my name is', w / 2, 158, F.sans(34, 600), '#fff');
    c.fillStyle = '#fffdf7'; c.beginPath(); c.roundRect(22, 182, w - 44, h - 182 - 34, 14); c.fill();
    c.save(); c.translate(w / 2, 276); c.rotate(-.05); text(c, 'Shayan', 0, 0, F.pen(112), INK, 'center', 'middle'); c.restore();
  }), 'Hello', 'Shayan Eskandari: security researcher, educator and human-centered technologist.', L('About me', '/about/'), { T: 640, rot: 5, fin: [0, 0, 0, 1.4] });
  add('hct', 0, 330, T => tape(chars('HUMAN-CENTERED TECH'), T, BLU), 'Human-centered technologist', 'As we build the future, it has to serve human flourishing rather than diminish it.', L('About me', '/about/'), { rot: 8, fin: [0, 0, 0, .8] });
  add('hacker', 0, 250, T => word(['“hacker”'], T, { fill: YEL }), '“Hacker”', 'Security researcher is the job title. This is the short form.', L('About me', '/about/'));
  add('logo', 0, 120, T => plate(200, 200, T, { r: .16, fill: '#fff', border: .06 }, (c, w, h) => contain(c, I.logo, 10, 10, w - 20, h - 20)), 'shayan.es', 'The site’s mark. It is also the small square in your browser tab.', null, { T: 256 });
  add('me', 0, 180, T => plate(300, 300, T, { shape: 'circle', border: .05 }, (c, w, h) => cover(c, I.me, w, h)), 'That’s me', 'Adjunct professor and post-doctoral fellow at Nova SBE. PhD from Concordia University.', L('About me', '/about/'));

  // ---------- break
  add('radio', 1, 290, T => plate(420, 300, T, { r: .13, fill: ORG, border: .04 }, (c, w, h) => {
    c.fillStyle = '#7a3a12'; c.beginPath(); c.roundRect(20, 20, w - 40, h - 40, 26); c.fill();
    c.fillStyle = CRM; c.beginPath(); c.roundRect(34, 34, w - 68, h - 68, 16); c.fill();
    c.fillStyle = INK; for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) { c.beginPath(); c.arc(64 + x * 22, 66 + y * 22, 6.5, 0, TAU); c.fill(); }
    c.fillStyle = INK; c.beginPath(); c.arc(292, 112, 56, 0, TAU); c.fill(); c.fillStyle = CRM; c.beginPath(); c.arc(292, 112, 44, 0, TAU); c.fill();
    c.strokeStyle = INK; c.lineWidth = 3; for (let i = 0; i < 12; i++) { const a = TAU * i / 12; c.beginPath(); c.moveTo(292 + Math.cos(a) * 34, 112 + Math.sin(a) * 34); c.lineTo(292 + Math.cos(a) * 42, 112 + Math.sin(a) * 42); c.stroke(); }
    c.strokeStyle = RED; c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); c.moveTo(292, 112); c.lineTo(316, 88); c.stroke();
    c.fillStyle = INK; c.beginPath(); c.arc(256, 212, 17, 0, TAU); c.arc(328, 212, 17, 0, TAU); c.fill();
    // the crack
    c.strokeStyle = INK; c.lineWidth = 7; c.lineJoin = 'miter'; c.beginPath();
    [[150, 0], [176, 62], [140, 108], [196, 160], [168, 214], [206, 300]].forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke();
  }), 'Grandma’s radio', 'Early evidence of a talent for breaking things. The school’s computer is the other exhibit.', L('About me', '/about/'));
  add('warn', 1, 230, T => plate(360, 360, T, { shape: 'diamond', fill: YEL, border: .05 }, (c, w, h) => {
    c.strokeStyle = INK; c.lineWidth = 9; c.lineJoin = 'round'; c.beginPath(); c.moveTo(w / 2, 26); c.lineTo(w - 26, h / 2); c.lineTo(w / 2, h - 26); c.lineTo(26, h / 2); c.closePath(); c.stroke();
    text(c, 'BREAKS', w / 2, h / 2 - 4, F.cond(74), INK); text(c, 'THINGS', w / 2, h / 2 + 62, F.cond(74), INK);
  }), 'A talent for breaking things', 'I was drawn to the thrill of finding exploits and learning every system I met inside out.', L('About me', '/about/'), { rot: 6 });
  add('jail', 1, 300, T => plate(470, 170, T, { r: .22, fill: INK, border: .06 }, (c, w, h) => {
    c.strokeStyle = '#7dff6a'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.arc(62, 62, 22, Math.PI * 1.05, Math.PI * 1.95); c.lineTo(84, 40); c.stroke();
    c.fillStyle = '#7dff6a'; c.beginPath(); c.roundRect(30, 72, 62, 48, 8); c.fill();
    text(c, 'JAILBROKEN', 110, 92, F.cond(72, 800), '#7dff6a', 'left'); text(c, 'i-Phone.ir  2008–2012', 112, 126, F.mono(23, 400), '#e9e6dc', 'left');
  }), 'i-Phone.ir, 2008–2012', 'Co-founder and CTO of Iran’s first iPhone community. It started with jailbreaking my friends’ iPhones and iPod touches (RIP).', L('Career', '/career/'), { rot: 10 });
  add('konami', 1, 300, T => tape(['U', 'U', 'D', 'D', 'L', 'R', 'L', 'R', 'B', 'A'], T, RED, true), '↑ ↑ ↓ ↓ ← → ← → B A', 'Type it on a keyboard, or tap this sticker again.', null, { rot: 9, fin: [0, 0, 0, .8], konami: true });

  // ---------- bitcoin
  add('wth', 2, 240, T => plate(360, 360, T, { shape: 'circle', fill: ORG, border: .045 }, (c, w, h) => {
    ring(c, 'WTH IS BIT COIN • 2013 • ', w / 2, h / 2, w / 2 - 30, F.mono(27), INK);
    c.fillStyle = INK; c.beginPath(); c.arc(w / 2, h / 2, w / 2 - 58, 0, TAU); c.fill();
    c.save(); c.translate(w / 2, h / 2 + 6); c.rotate(.24); c.lineJoin = 'round'; text(c, '₿?', 0, 0, F.cond(190), ORG, 'center', 'middle'); c.restore();
  }), 'wth is Bit coin, 2013', 'I found Bitcoin while researching anomaly detection in the Linux kernel. It seemed too good to be true.', L('About me', '/about/'));
  add('broke', 2, 280, T => word(['it broke', 'me.'], T, { fill: ['#fff', RED], drop: true }), 'It broke me', 'I spent six months trying to break Bitcoin. As I often joke, it broke me.', L('About me', '/about/'));
  add('atm', 2, 300, T => plate(460, 190, T, { r: .14, fill: BLU, border: .05 }, (c, w, h) => {
    text(c, 'BITCOIN ATM', 26, 96, F.cond(96), '#fff', 'left');
    c.fillStyle = YEL; c.beginPath(); c.moveTo(w - 118, 26); c.lineTo(w - 44, 62); c.lineTo(w - 118, 98); c.closePath(); c.fill();
    text(c, '1000+ machines  Bitaccess 2015–18', 28, 138, F.mono(20.5, 400), '#fff', 'left');
  }), 'Bitaccess, 2015–2018', 'Blockchain engineer: firmware on 1000+ Bitcoin ATMs and a cloud wallet that had processed over $1B by 2022.', L('Career', '/career/'), { rot: 8 });
  add('hexs', 2, 330, T => plate(520, 150, T, { r: .1, fill: '#0b0b0d', border: .03, edge: '#0b0b0d' }, (c, w, h) => {
    const rows = ['01000000 01 7b1eabe0 209b1fe7 94124575', 'ef807057 c77ada21 38ae4fa8 d6c4de03 98', 'a14f3f00 00000049 48304502 2100e2c7 ffff'];
    rows.forEach((r, i) => text(c, r, w / 2, 46 + i * 38, F.mono(24.5, 500), '#fff'));
  }), 'Bitcoin Transaction (VJ Edition), 2016', 'Video art: a Bitcoin transaction shown as what it is, hexadecimal.', L('Art', '/art/'), { fin: [0, 1, .5, .6], rot: 7 });
  add('key', 2, 200, T => plate(320, 320, T, { shape: 'circle', fill: CRM, border: .05 }, (c, w, h) => {
    ring(c, 'USABILITY OF BITCOIN KEY MANAGEMENT • 2015 • ', w / 2, h / 2, w / 2 - 28, F.mono(21), INK);
    c.save(); c.translate(w / 2, h / 2); c.rotate(-.6); c.strokeStyle = INK; c.lineWidth = 17; c.lineCap = 'round'; c.lineJoin = 'round';
    c.beginPath(); c.arc(-48, 0, 30, 0, TAU); c.stroke(); c.beginPath(); c.moveTo(-18, 0); c.lineTo(86, 0); c.moveTo(52, 0); c.lineTo(52, 30); c.moveTo(82, 0); c.lineTo(82, 24); c.stroke(); c.restore();
  }), 'Master’s research', 'A first look at the usability of Bitcoin key management, 2015.', L('Publications', '/scholar/'));

  // ---------- audit
  add('shield', 3, 230, T => plate(320, 380, T, { shape: 'shield', fill: NAVY, border: .05 }, (c, w, h) => {
    c.save(); c.translate(14, 14); c.scale((w - 28) / w, (h - 28) / h); shapePath(c, 'shield', w, h); c.restore(); c.strokeStyle = '#f5c542'; c.lineWidth = 5; c.stroke();
    text(c, '50+', w / 2, 178, F.cond(170), '#f5c542'); text(c, 'AUDITS', w / 2, 238, F.cond(62, 700), '#fff'); text(c, 'read the code', w / 2, 274, F.mono(19, 400), '#b9c2ee');
  }), '50+ security audits', 'Smart contract and DeFi security reviews, many of them public.', L('See the audits', '/audits/'), { fin: [0, .22, .25, 1], rot: 8 });
  add('breaking', 3, 330, T => cutout(I.breaking, T), 'Breaking Ethereum', 'A sticker from ConsenSys Diligence, where I was a security engineer and senior auditor from 2018 to 2021.', L('Art and stickers', '/art/'), { T: 512, rot: 10 });
  add('winner', 3, 220, T => cutout(I.winner, T), 'Hack the code', 'The Diligence hackathon winner sticker.', L('Art and stickers', '/art/'), { fin: [0, .3, .35, 1], rot: 12 });
  add('legions', 3, 190, T => plate(300, 300, T, { r: .14, fill: '#2d3236', border: .05 }, (c, w, h) => cover(c, I.legions, w, h, 1.02)), 'Legions, 2019–2020', 'A toolkit for researchers poking around EVM nodes and smart contracts.', L('Legions on GitHub', 'https://github.com/ConsenSys/Legions'));
  add('balls', 3, 170, T => plate(300, 300, T, { shape: 'circle', border: .05 }, (c, w, h) => cover(c, I.balls, w, h, 1.1)), 'Diligence juggling balls', 'Swag for Devcon 5 in Osaka. Code auditing takes balance.', L('Art and stickers', '/art/'));

  // ---------- tour
  add('tour', 4, 260, T => plate(360, 500, T, { r: .08, fill: INK, border: .04 }, (c, w, h) => {
    text(c, 'ON TOUR', w / 2, 92, F.cond(104), YEL);
    c.fillStyle = YEL; c.fillRect(24, 110, w - 48, 4);
    [['08', 'i-Phone.ir'], ['15', 'Bitaccess'], ['18', 'ConsenSys Diligence'], ['21', 'Ether Capital'], ['23', 'Puffer Finance'], ['24', 'Creed'], ['25', 'Rebellion'], ['26', 'Nova SBE']].forEach(([y, n], i) => {
      text(c, y, 26, 156 + i * 39, F.mono(24, 500), YEL, 'left'); text(c, n, 72, 156 + i * 39, F.sans(25, 600), '#fff', 'left');
    });
  }), 'The tour so far', 'From Iran’s first iPhone community to teaching at Nova SBE.', L('Full career', '/career/'), { rot: 6 });
  add('alien', 4, 220, T => cutout(I.alien, T), 'Ether Capital, 2021–2023', 'Chief Technology Officer of a publicly traded Ethereum company. Staking operations scaled past $100M.', L('Career', '/career/'), { fin: [0, .25, .5, 1], mode: 1 });
  add('puffer', 4, 210, T => cutout(I.puffer, T), 'Puffer Finance, 2023–2024', 'Head of Security through the mainnet launch of a liquid staking protocol.', L('Career', '/career/'));
  add('merge', 4, 220, T => cutout(I.merge, T), 'Merge, so yesterday', 'Talk to me about the surge. A sticker from my Ethereum staking years.', L('Art and stickers', '/art/'), { fin: [0, .55, .3, 1.2], rot: 9 });
  add('creed', 4, 300, T => tape(chars('CO-FOUNDER, CREED'), T, INK), 'Creed, 2024–2025', 'A grassroots collective of security professionals changing how Web3 security is delivered and paid for.', L('thecreed.xyz', 'https://thecreed.xyz/'), { rot: 8, fin: [0, 0, 0, .8] });

  // ---------- scholar
  add('phd', 5, 290, T => cutout(I.phd, T), 'My friend has a PhD', 'Uncovering Blockchain Challenges: Technical Nuances and Their Unforeseen Consequences. Concordia University, 2024.', L('Publications', '/scholar/'), { T: 512, fin: [.5, 0, 1, 1] });
  add('sok', 5, 310, T => plate(460, 260, T, { r: .07, fill: CRM, border: .04 }, (c, w, h) => {
    c.fillStyle = RED; c.fillRect(0, 0, w, 46); text(c, 'SoK  •  2019', 22, 32, F.mono(21, 500), '#fff', 'left');
    text(c, 'Transparent', 22, 112, F.sans(62, 800), INK, 'left'); text(c, 'Dishonesty', 22, 170, F.sans(62, 800), INK, 'left');
    text(c, 'front-running attacks on blockchain', 22, 212, F.mono(18.5, 400), INK, 'left');
  }), 'SoK: Transparent Dishonesty', 'Front-running attacks on blockchain, 2019. There is one on oracles too.', L('Publications', '/scholar/'), { rot: 7 });
  add('papers', 5, 190, T => plate(300, 300, T, { shape: 'circle', fill: RED, border: .05 }, (c, w, h) => {
    ring(c, 'PEER-REVIEWED • PUBLICATIONS • ', w / 2, h / 2, w / 2 - 28, F.mono(22), '#fff');
    text(c, String(pubCount), w / 2, h / 2 + 8, F.cond(150), '#fff', 'center', 'middle');
  }), pubCount + ' publications', 'On front-running, oracles, cryptojacking, key management and auditing cryptoassets.', L('Google Scholar and papers', '/scholar/'));
  add('verify', 5, 290, T => word(['don’t trust.', 'verify.'], T, { fill: ['#fff', '#8fb0ff'], stroke: NAVY }), 'Don’t trust, verify', 'A 2023 talk on staking. The rest of my talks and workshops are on one page.', L('Talks and media', '/talks/'));
  add('academy', 5, 300, T => plate(460, 180, T, { r: .12, fill: GRN, border: .05 }, (c, w, h) => {
    text(c, 'BLOCKCHAIN', 24, 74, F.cond(76), INK, 'left'); text(c, 'ACADEMY', 24, 136, F.cond(76), '#fff', 'left');
    text(c, 'Nova SBE', w - 22, 62, F.mono(21, 500), INK, 'right'); text(c, 'BLOCKCHAIN.PT', w - 22, 132, F.mono(17, 400), INK, 'right');
  }), 'Blockchain Academy', 'Blockchain training at Nova SBE and Universidade da Beira Interior, part of BLOCKCHAIN.PT. I also teach Blockchain Fundamentals in the Master’s in Management.', L('Teaching', '/teaching/'), { rot: 8 });

  // ---------- through
  add('moav', 6, 250, T => plate(340, 392, T, { shape: 'hex', fill: '#070b22', border: .05 }, (c, w, h) => {
    contain(c, I.moav, w * .2, h * .16, w * .6, h * .5); text(c, 'MoaV', w / 2, h * .8, F.cond(66), '#19e3ff');
  }), 'MoaV, the Mother of All VPNs', 'One command turns a cheap server into a node running 16+ censorship circumvention protocols.', L('moav.sh', 'https://moav.sh/'), { fin: [0, .2, .3, 1.2], rot: 6 });
  add('neda', 6, 200, T => cutout(I.nedagram, T, .022), 'Nedagram', 'Text over sound. Send a config file or a long password through a phone call, with no internet at all.', L('nedagram.com', 'https://nedagram.com'));
  add('shir', 6, 200, T => plate(300, 300, T, { shape: 'circle', fill: '#04053a', border: .05 }, (c, w, h) => cover(c, I.shiryakhat, w, h, 1.04)), 'Shir ya Khat', 'Heads or tails. A Persian-language blockchain podcast, running since 2016.', L('shiryakhat.net', 'https://shiryakhat.net'));
  add('unch', 6, 240, T => cutout(I.unchained, T), 'IranUnchained', 'A DAO and NGO I co-founded in 2023.', L('iranunchained.com', 'https://iranunchained.com/'));
  add('coin', 6, 230, T => cutout(I.coiniran, T), 'CoinIran Academy', 'Smart contract courses in Farsi. This sticker is from Devconnect Istanbul.', L('Teaching', '/teaching/'), { fin: [.4, .12, .4, 1.2] });
  add('rage', 6, 280, T => word(['RAGE-', 'CODING'], T, { font: s => F.cond(s), fill: [PNK, '#fff'], lh: .86, drop: true }), 'Rage-coding', 'Rage-Coding the Mother of All VPNs: notes from Iran’s internet blackouts, a talk at Devcon 8 in Mumbai.', L('Watch the talk', 'https://www.youtube.com/watch?v=p1bklAl3-BQ'));

  // ---------- play
  add('vibe', 7, 330, T => word(['vibecoding'], T, { fill: '#fff', stroke: INK }), 'Vibecoding', 'That moment when an idea turns into a working app within a few hours.', L('Apps', '/apps/'), { fin: [0, 1, .7, 1] });
  add('trip', 7, 210, T => plate(320, 320, T, { shape: 'circle', fill: INK, border: .045 }, (c, w, h) => {
    const cols = [PUR, PNK, ORG, YEL, GRN, BLU, PUR, PNK];
    cols.forEach((col, i) => { c.fillStyle = col; c.beginPath(); for (let a = 0; a <= 64; a++) { const t = TAU * a / 64, r = (w / 2) * (1 - i / 8.4) * (1 + .06 * Math.sin(t * 6 + i)); c.lineTo(w / 2 + Math.cos(t) * r, h / 2 + Math.sin(t) * r); } c.fill(); });
    c.lineJoin = 'round'; c.font = F.fat(50); c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeStyle = INK; c.lineWidth = 12; c.strokeText('EtherTrip', w / 2, h / 2); c.fillStyle = '#fff'; c.fillText('EtherTrip', w / 2, h / 2);
  }), 'EtherTrip', 'A psychedelic trip through the Ethereum blockchain, with live 3D and synthesized sound.', L('ethertrip.me', 'https://ethertrip.me'), { fin: [0, .3, .3, 1] });
  add('duties', 7, 170, T => cutout(I.ethduties, T, .03), 'ethduties', 'Shows an Ethereum validator its upcoming duties, so maintenance can wait for a quiet slot.', L('ethduti.es', 'https://ethduti.es/'));
  add('pad', 7, 150, T => cutout(I.padsnap, T, .035), 'PadSnap', 'Pads photos to fit Instagram without cropping them.', L('padsnap.app', 'https://padsnap.app'));
  add('kind', 7, 270, T => cutout(I.kind, T), 'Be kind cause we all die', 'One of my own sticker designs. My take on life, with some dark humour.', L('Art and stickers', '/art/'), { T: 512 });
  add('film', 7, 300, T => plate(460, 220, T, { r: .08, fill: INK, border: .035 }, (c, w, h) => {
    c.fillStyle = '#f4efe2'; for (let i = 0; i < 9; i++) { c.beginPath(); c.roundRect(16 + i * 48, 12, 26, 20, 4); c.roundRect(16 + i * 48, h - 32, 26, 20, 4); c.fill(); }
    const g = c.createLinearGradient(0, 44, 0, h - 44); g.addColorStop(0, '#ff8a1f'); g.addColorStop(.6, '#ff4f6d'); g.addColorStop(1, '#4b1d6b'); c.fillStyle = g; c.beginPath(); c.roundRect(18, 44, w - 36, h - 88, 8); c.fill();
    c.fillStyle = '#ffe9a8'; c.beginPath(); c.arc(w * .84, h * .36, 22, 0, TAU); c.fill();
    text(c, 'SHOT ON FILM', 34, h / 2 + 22, F.cond(64), '#fff', 'left'); text(c, '35', w - 30, h - 54, F.mono(18, 500), '#fff', 'right');
  }), 'Shot on film', 'Analogue photography. You can find it on Instagram.', L('Instagram', 'https://www.instagram.com/shayanbahal'), { rot: 9 });
  add('skull', 7, 190, T => plate(300, 300, T, { r: .05, fill: '#fff', border: .07 }, (c, w, h) => cover(c, I.skull, w, h, 1.18)), 'Smokey Skull, 2017', 'Mixed media: a memento mori built from cigarette packs.', L('Art', '/art/'));

  // ---------- loose ones, scattered over the whole lid at the end
  const loose = (id, w, art, title, note, link, o) => add(id, 'x', w, art, title, note, link, Object.assign({ rot: 22, T: 256 }, o));
  loose('truth', 190, T => cutout(I.truth, T), 'Truth', 'Another of my own designs, from the introspective end of the collection.', L('Art and stickers', '/art/'), { T: 384, fin: [.3, 0, 1, 1] });
  loose('cute', 180, T => cutout(I.cute, T), 'Temporary tattoo', 'One of my temporary tattoo designs. This is the cute one; the satirical one is on the Art page.', L('Art and stickers', '/art/'), { T: 384 });
  loose('fragile', 190, T => plate(380, 150, T, { r: .08, fill: '#fff', border: .0 }, (c, w, h) => {
    c.strokeStyle = RED; c.lineWidth = 10; c.strokeRect(9, 9, w - 18, h - 18); text(c, 'FRAGILE', w / 2, 104, F.cond(104), RED);
  }), 'Fragile', 'Every lid has one.', null);
  loose('star', 100, T => plate(200, 200, T, { shape: 'star', fill: YEL, border: .09 }), 'A star', 'A gold star, for scrolling this far.', null, { fin: [0, .8, .8, 1] });
  loose('bolt', 90, T => plate(170, 240, T, { shape: 'bolt', fill: BLU, border: .08 }), 'A bolt', 'Filler. Every lid has some.', null, { fin: [0, .5, .6, 1] });
  loose('smile', 100, T => plate(200, 200, T, { shape: 'circle', fill: PNK, border: .07 }, (c, w, h) => {
    c.fillStyle = INK; c.beginPath(); c.arc(w * .34, h * .4, 11, 0, TAU); c.arc(w * .66, h * .4, 11, 0, TAU); c.fill();
    c.strokeStyle = INK; c.lineWidth = 10; c.lineCap = 'round'; c.beginPath(); c.arc(w / 2, h * .5, w * .26, .15 * Math.PI, .85 * Math.PI); c.stroke();
  }), 'A smile', 'Be kind.', null);
  loose('code', 160, T => plate(320, 150, T, { r: .08, fill: '#fff', border: 0 }, (c, w, h) => {
    c.fillStyle = INK; let x = 22; const seq = [3, 1, 2, 1, 1, 3, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 1, 3, 2, 1, 2, 3, 1, 1, 2, 1, 3, 2, 1, 1];
    seq.forEach((n, i) => { if (i % 2 === 0 && x < w - 22) c.fillRect(x, 18, Math.min(n * 4.6, w - 22 - x), 82); x += n * 4.6; });
    spaced(c, 'SHAYAN.ES', w / 2, 132, F.mono(22, 500), INK, 6);
  }), 'shayan.es', 'Scan it with your eyes.', null);
  loose('heart', 90, T => plate(200, 190, T, { shape: 'circle', fill: RED, border: .08 }, (c, w, h) => {
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(w / 2, h * .78); c.bezierCurveTo(w * .1, h * .5, w * .24, h * .16, w / 2, h * .36); c.bezierCurveTo(w * .76, h * .16, w * .9, h * .5, w / 2, h * .78); c.fill();
  }), 'A heart', 'Every lid has a few of these.', null, { fin: [.9, 0, .6, 1] });

  // ---------- the free spot
  add('ghost', 'g', 300, T => {
    const { c, ctx } = sheet(420, 320, T);
    ctx.strokeStyle = 'rgba(10,10,12,.9)'; ctx.lineWidth = 9; ctx.setLineDash([24, 20]); ctx.lineCap = 'round'; ctx.beginPath(); ctx.roundRect(8, 8, 404, 304, 40); ctx.stroke(); ctx.setLineDash([]);
    ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(210, 78); ctx.lineTo(210, 138); ctx.moveTo(180, 108); ctx.lineTo(240, 108); ctx.stroke();
    spaced(ctx, 'YOUR STICKER', 210, 204, F.cond(54, 900), 'rgba(10,10,12,.9)', 5); spaced(ctx, 'HERE', 210, 258, F.cond(54, 900), 'rgba(10,10,12,.9)', 5);
    return c;
  }, 'Your sticker here', 'Audits and risk assessments, research, teaching, talks, or something that has no sticker yet.', L('Get in touch', '/connect/'), { rot: 5, ghost: true, T: 512 });
  // Titles, notes and links can be overridden from the site's data file, so the copy is edited there and not here.
  const over = (window.LID && window.LID.stickers) || {};
  S.forEach(s => { const o = over[s.id]; if (!o) return; if (o.title) s.title = o.title; if (o.note) s.note = o.note; if (o.link_label && o.link_url) s.link = L(o.link_label, o.link_url); });
  return S;
}
