// Teaching, "Boards": the chalk sketches, drawn by code and redrawn with a new hand on every visit.
// Each sketch belongs to its board. plan() reads a course's own fields and returns the sketches that fit it:
//   location  -> the city it was taught in (Lisbon, Carcavelos, Covilha, Montreal, Ottawa)
//   name      -> the topic (Bitcoin, security, smart contracts, a bootcamp, blockchain in general)
//   online / modules / credits / level -> adjacent things (a screen and viewers, numbered boxes, a tally, a lecture hall)
// A course from a city or on a topic not known here gets the chain of blocks, so a new YAML item never comes out bare.
// Optional YAML field (not in the data today): `sketch: lisbon_bridge` or a list, to choose by hand.
// Every sketch is an SVG whose strokes are drawn one after another by boards.js as the board is written.
'use strict';
window.Doodles = (() => {
  const NS = 'http://www.w3.org/2000/svg';
  const f = n => (Math.round(n * 10) / 10).toString();

  // ---------- the hand ----------
  // a wobbly line from a to b: a few jittered points
  function hand(r, x1, y1, x2, y2, wob = 1.2) {
    const len = Math.hypot(x2 - x1, y2 - y1), n = Math.max(1, Math.round(len / 24));
    const nx = -(y2 - y1) / (len || 1), ny = (x2 - x1) / (len || 1);
    let d = `M${f(x1 + (r() - .5) * wob)} ${f(y1 + (r() - .5) * wob)}`;
    for (let i = 1; i <= n; i++) {
      const t = i / n, j = (r() - .5) * wob * 2 * (i < n ? 1 : .4);
      d += ` L${f(x1 + (x2 - x1) * t + nx * j)} ${f(y1 + (y2 - y1) * t + ny * j)}`;
    }
    return d;
  }
  // a smooth curve through points (Catmull-Rom), each point nudged a little
  function curve(r, pts, wob = 1) {
    const p = pts.map(q => [q[0] + (r() - .5) * wob * 2, q[1] + (r() - .5) * wob * 2]);
    let d = `M${f(p[0][0])} ${f(p[0][1])}`;
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], e = p[i + 2] || c;
      d += ` C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
    }
    return d;
  }
  const join = (a, b) => a + ' ' + b.replace(/^M[^L]*/, '');

  // ---------- the pen: collects strokes; every primitive goes through an optional transform ----------
  // stroke kinds: undefined = the coloured chalk, 't' = thin white, 'w' = white, 'b' = bold coloured
  function pen(r) {
    const s = []; let M = null;
    const T = (x, y) => M ? [M[0] * x + M[2] * y + M[4], M[1] * x + M[3] * y + M[5]] : [x, y];
    const P = {
      s, r,
      // set (or clear) a transform: rotate by deg about (cx,cy) and scale by k there
      at(deg, cx, cy, k = 1) {
        if (deg == null) { M = null; return P; }
        const a = deg * Math.PI / 180, c = Math.cos(a) * k, n = Math.sin(a) * k;
        M = [c, n, -n, c, cx - c * cx + n * cy, cy - n * cx - c * cy]; return P;
      },
      l(x1, y1, x2, y2, c, wob) { const a = T(x1, y1), b = T(x2, y2); s.push({ d: hand(r, a[0], a[1], b[0], b[1], wob), c }); return P; },
      // a polyline as one stroke
      p(pts, c, wob, close) {
        const q = pts.map(v => T(v[0], v[1])); if (close) q.push(q[0]); let d = '';
        for (let i = 0; i < q.length - 1; i++) { const h = hand(r, q[i][0], q[i][1], q[i + 1][0], q[i + 1][1], wob); d = i ? join(d, h) : h; }
        s.push({ d, c }); return P;
      },
      c(pts, c, wob) { s.push({ d: curve(r, pts.map(v => T(v[0], v[1])), wob), c }); return P; },
      // a loop that overlaps its own start, as a chalk circle does
      ring(cx, cy, rx, ry, c, sweep = 6.75) {
        ry = ry || rx; const n = Math.max(9, Math.round((rx + ry) / 2 * sweep / 6)), from = r() * 6.283, pts = [];
        for (let i = 0; i <= n; i++) { const a = from + sweep * i / n, k = 1 + (r() - .5) * .06 + i / n * .035; pts.push(T(cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k)); }
        s.push({ d: curve(r, pts, 0), c }); return P;
      },
      arc(cx, cy, rx, ry, a0, a1, c) {
        const n = Math.max(4, Math.round(Math.abs(a1 - a0) / 57.3 * (rx + ry) / 2 / 9)), pts = [];
        for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; pts.push(T(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry)); }
        s.push({ d: curve(r, pts, .5), c }); return P;
      },
      box(x, y, w, h, c, wob) { const o = 1.6; return P.p([[x - o * r(), y], [x + w, y], [x + w, y + h], [x, y + h], [x, y - o * r()]], c, wob); },
      arrow(x1, y1, x2, y2, c, head = 7) {
        const a = T(x1, y1), b = T(x2, y2), g = Math.atan2(b[1] - a[1], b[0] - a[0]);
        s.push({ d: hand(r, a[0], a[1], b[0], b[1]), c });
        s.push({ d: join(hand(r, b[0] - Math.cos(g - .5) * head, b[1] - Math.sin(g - .5) * head, b[0], b[1], .5), hand(r, b[0], b[1], b[0] - Math.cos(g + .5) * head, b[1] - Math.sin(g + .5) * head, .5)), c });
        return P;
      },
      // many short strokes as one path (they are drawn together)
      many(segs, c, wob = .7) { s.push({ d: segs.map(q => { const a = T(q[0], q[1]), b = T(q[2], q[3]); return hand(r, a[0], a[1], b[0], b[1], wob); }).join(' '), c }); return P; },
      zig(x1, y1, x2, y2, amp, n, c) {
        const len = Math.hypot(x2 - x1, y2 - y1) || 1, nx = -(y2 - y1) / len, ny = (x2 - x1) / len, pts = [];
        for (let i = 0; i <= n; i++) { const t = i / n, a = (i % 2 ? amp : -amp) * (i && i < n ? 1 : .2); pts.push([x1 + (x2 - x1) * t + nx * a, y1 + (y2 - y1) * t + ny * a]); }
        return P.p(pts, c, .5);
      },
      // a short ripple of water
      tilde(x, y, w, c = 't') { return P.c([[x, y], [x + w * .25, y - 2.4], [x + w * .5, y], [x + w * .75, y + 2.4], [x + w, y]], c, .5); },
      // the sign a lecturer writes for "hash"
      hash(x, y, k, c = 't') { return P.many([[x + k * .3, y, x + k * .2, y + k], [x + k * .72, y, x + k * .62, y + k], [x, y + k * .32, x + k, y + k * .3], [x - k * .06, y + k * .7, x + k * .94, y + k * .68]], c, .4); },
      // a lumpy closed outline: clouds of trees, wool
      blob(cx, cy, rx, ry, n, amp, c) {
        const pts = []; for (let i = 0; i <= n * 2 + 1; i++) { const a = i / (n * 2) * 6.283, k = 1 + (i % 2 ? amp : -amp * .4); pts.push(T(cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k)); }
        s.push({ d: curve(r, pts, .4), c }); return P;
      },
      text(x, y, str, size, c, anchor, isCap) { const a = T(x, y); s.push({ t: String(str), x: a[0], y: a[1], size, c, anchor, cap: !!isCap }); return P; },
    };
    return P;
  }
  // a tall curly brace; dir 1 opens to the right, -1 to the left
  const brace = (P, x, y, h, dir, c) => P.c([[x + dir * 7, y], [x + dir * 1, y + 5], [x + dir * 1, y + h / 2 - 7], [x - dir * 5, y + h / 2], [x + dir * 1, y + h / 2 + 7], [x + dir * 1, y + h - 5], [x + dir * 7, y + h]], c, .2);
  // the place name under a city sketch, in the words of the course's own `location`
  const cap = (P, o, x, y, anchor) => { if (o && o.cap) P.text(x, y, o.cap, 21, 'w', anchor || 'end', true); };

  // ---------- the sketches: each draws into the pen and returns [width, height] ----------
  const SC = {};

  // Lisbon: the long suspension bridge over the river, the statue on the far hill
  SC.lisbon_bridge = (P, r, o) => {
    P.c([[0, 85], [15, 84], [24, 88], [27, 100], [15, 111], [0, 115]], 't');
    P.c([[330, 76], [302, 80], [284, 87], [276, 99], [288, 110], [330, 115]], 't');
    P.l(20, 84, 286, 84).l(22, 90, 284, 90);
    [92, 226].forEach(x => {
      P.l(x - 5, 122, x - 4, 22).l(x + 5, 122, x + 4, 22).l(x - 7, 22, x + 7, 22);
      P.p([[x - 4, 30], [x + 4, 46], [x - 4, 62], [x + 4, 80]], 't', .5).p([[x + 4, 30], [x - 4, 46], [x + 4, 62], [x - 4, 80]], 't', .5);
      P.p([[x - 5, 96], [x + 5, 116]], 't', .5).p([[x + 5, 96], [x - 5, 116]], 't', .5);
    });
    const main = []; for (let i = 0; i <= 8; i++) { const t = i / 8; main.push([92 + 134 * t, 78 - 56 * (2 * t - 1) * (2 * t - 1)]); }
    P.c([[20, 83], [56, 56], [92, 22]], undefined, .5); P.c(main, undefined, .5); P.c([[226, 22], [258, 55], [286, 83]], undefined, .5);
    const sus = [];
    for (let x = 103; x < 220; x += 11) { const t = (x - 92) / 134; sus.push([x, 79 - 56 * (2 * t - 1) * (2 * t - 1), x, 84]); }
    for (let x = 34; x < 86; x += 11) sus.push([x, 84 - (x - 20) / 72 * 59, x, 84]);
    for (let x = 237; x < 282; x += 11) sus.push([x, 24 + (x - 226) / 60 * 58, x, 84]);
    P.many(sus, 't', .3);
    const tr = []; for (let x = 24; x < 280; x += 8) tr.push([x, 90, x + 4, 84], [x + 4, 84, x + 8, 90]);
    P.many(tr, 't', .3);
    // the statue with open arms on its tall gate
    P.p([[298, 80], [299.5, 46], [311.5, 46], [313, 79]], undefined, .5).l(300, 60, 311, 60, 't', .4);
    P.l(305.5, 46, 305.5, 30, 'w', .4).l(293, 34, 318, 34, 'w', .5).ring(305.5, 26.5, 2.8, 2.8, 'w');
    P.tilde(40, 124, 20).tilde(104, 121, 18).tilde(168, 124, 20).tilde(238, 121, 18);
    P.tilde(60, 136, 20).tilde(122, 131, 18).tilde(190, 136, 22).tilde(228, 130, 16).tilde(92, 145, 18);
    // a small sail on the river
    P.c([[150, 131], [158, 135], [168, 131]], 'w', .4).l(159, 133, 159, 112, 'w', .4).p([[159, 113], [167, 128], [159, 128]], 't', .4);
    cap(P, o, 326, 150);
    return [330, 152];
  };

  // Lisbon: a tram climbing a steep street
  SC.lisbon_tram = (P, r, o) => {
    // the houses stay upright, the street does not
    P.p([[2, 138], [2, 36], [40, 36], [40, 128]], 't').l(0, 32, 43, 32, 't');
    P.many([[10, 48, 10, 64], [18, 48, 18, 64], [10, 48, 18, 48], [26, 48, 26, 64], [34, 48, 34, 64], [26, 48, 34, 48], [8, 66, 20, 66], [24, 66, 36, 66],
      [10, 82, 10, 98], [18, 82, 18, 98], [10, 82, 18, 82], [26, 82, 26, 98], [34, 82, 34, 98], [26, 82, 34, 82], [8, 100, 20, 100], [24, 100, 36, 100]], 't', .4);
    P.p([[262, 108], [262, 44], [298, 44], [298, 104]], 't').l(259, 40, 300, 40, 't');
    P.many([[270, 54, 270, 70], [278, 54, 278, 70], [270, 54, 278, 54], [285, 54, 285, 70], [293, 54, 293, 70], [285, 54, 293, 54], [268, 72, 280, 72], [283, 72, 295, 72],
      [270, 82, 270, 96], [278, 82, 278, 96], [270, 82, 278, 82], [285, 82, 285, 96], [293, 82, 293, 96], [285, 82, 293, 82]], 't', .4);
    P.at(-6, 150, 92);
    P.l(-6, 18, 306, 18, 't', .6);
    P.p([[72, 58], [228, 58], [233, 64], [233, 104], [67, 104], [67, 64]], undefined, .8, true);
    P.c([[72, 58], [84, 50], [150, 47], [216, 50], [228, 58]], undefined, .5);
    P.p([[96, 49], [100, 43], [200, 43], [204, 49]], undefined, .5);
    P.l(67, 85, 233, 85, 't', .6);
    for (let i = 0; i < 5; i++) { const x = 79 + i * 28.6; P.box(x, 64, 22, 16, 'w', .5); }
    P.ring(225, 95, 3.2, 3.2, 'w').l(233, 100, 241, 100).l(59, 100, 67, 100);
    P.many([[90, 89, 90, 100], [120, 89, 120, 100], [150, 89, 150, 100], [180, 89, 180, 100], [210, 89, 210, 100]], 't', .4);
    P.ring(104, 111, 8, 8).ring(196, 111, 8, 8).l(86, 108, 214, 108, 't', .5);
    P.l(150, 43, 192, 19, undefined, .5).ring(193, 18, 2, 2, 'w');
    P.l(-8, 120, 308, 120).l(-8, 125, 308, 125, 't');
    P.many([[20, 129, 28, 129], [52, 131, 62, 131], [96, 129, 104, 129], [140, 131, 150, 131], [188, 129, 198, 129], [236, 131, 244, 131], [272, 129, 282, 129]], 't', .5);
    P.at(null);
    cap(P, o, 298, 148);
    return [300, 150];
  };

  // Carcavelos: the ocean by the campus, breaking waves, the fort and its lighthouse, a board in the sand
  SC.carcavelos = (P, r, o) => {
    P.l(0, 54, 244, 54, 't', .6);
    P.arc(100, 54, 19, 19, 180, 360);
    P.many([[72, 48, 62, 45], [78, 36, 70, 29], [91, 28, 88, 18], [108, 28, 111, 18], [121, 36, 129, 29], [128, 48, 138, 45]], undefined, .5);
    P.p([[244, 54], [249, 44], [296, 44], [301, 38], [320, 38]], 't', .6).many([[258, 44, 258, 54], [296, 44, 296, 54]], 't', .4);
    P.p([[270, 44], [272, 24], [280, 24], [282, 44]], 'w', .4).p([[270, 24], [270, 19], [282, 19], [282, 24], [270, 24]], 'w', .3).p([[271, 19], [276, 13], [281, 19]], 'w', .3);
    P.tilde(14, 66, 22).tilde(150, 64, 20).tilde(206, 68, 24).tilde(58, 72, 18);
    // two breakers, each a rising back and a curl
    P.c([[4, 104], [30, 98], [52, 88], [70, 83], [83, 88], [84, 98], [75, 101], [69, 95], [74, 91]], 'b', .6);
    P.c([[84, 100], [110, 104], [134, 102]], undefined, .6).tilde(22, 110, 26).tilde(96, 111, 22);
    P.c([[146, 92], [170, 86], [190, 77], [206, 73], [217, 78], [217, 87], [209, 89], [204, 84], [208, 81]], 'b', .6);
    P.c([[218, 89], [250, 93], [286, 90], [318, 93]], undefined, .6).tilde(166, 97, 24).tilde(240, 100, 22);
    P.c([[70, 128], [110, 121], [160, 127], [210, 120], [262, 128], [320, 122]], 'w', .8);
    P.many([[96, 138, 99, 138], [140, 142, 143, 142], [188, 136, 191, 136], [236, 140, 239, 140], [120, 146, 123, 146], [176, 147, 179, 147]], 't', .3);
    // a surfboard planted in the sand
    P.c([[36, 150], [33, 126], [39, 106], [49, 96]], 'w', .5).c([[49, 96], [55, 108], [55, 130], [49, 150]], 'w', .5).l(43, 148, 48, 104, 't', .4);
    cap(P, o, 318, 149);
    return [320, 152];
  };

  // Covilha: the Serra da Estrela behind, a town stepping up the hillside, sheep for the wool
  SC.covilha = (P, r, o) => {
    P.p([[0, 72], [38, 48], [70, 60], [118, 22], [148, 40], [184, 12], [224, 42], [258, 30], [300, 54], [330, 46]], undefined, 1.1);
    P.zig(104, 36, 133, 35, 3, 6, 't').zig(168, 27, 201, 28, 3.4, 7, 't').zig(246, 40, 270, 40, 2.6, 5, 't');
    P.p([[0, 94], [52, 76], [104, 90], [168, 68], [236, 86], [330, 72]], 't', 1);
    const slope = x => 150 - (x - 60) * 52 / 270;
    P.c([[96, 148], [150, 134], [240, 116], [330, 98]], 't', .8);
    const house = (x, w, h, c) => { const b = slope(x + w / 2) + 1; P.p([[x, b], [x, b - h], [x + w / 2, b - h - w * .42], [x + w, b - h], [x + w, b]], c, .5); P.many([[x + w * .36, b - h * .62, x + w * .64, b - h * .62]], 't', .3); };
    [[150, 17, 12], [186, 15, 11], [222, 18, 12], [262, 16, 11], [298, 17, 12]].forEach(v => { const b = slope(v[0]) - 15; P.p([[v[0], b], [v[0], b - v[2]], [v[0] + v[1] / 2, b - v[2] - 7], [v[0] + v[1], b - v[2]], [v[0] + v[1], b]], 't', .5); });
    house(118, 20, 13, 'w'); house(142, 22, 15, 'w'); house(168, 18, 12, 'w');
    // the church
    { const x = 196, b = slope(204) + 1; P.p([[x, b], [x, b - 36], [x + 6, b - 47], [x + 12, b - 36], [x + 12, b]], undefined, .5).many([[x + 6, b - 47, x + 6, b - 55], [x + 3, b - 52, x + 9, b - 52]], undefined, .3).p([[x + 12, b - 16], [x + 23, b - 22], [x + 34, b - 16], [x + 34, b - 2]], undefined, .5).arc(x + 6, b - 22, 2.4, 3.4, 180, 360, 't'); }
    house(238, 20, 13, 'w'); house(262, 22, 15, 'w'); house(290, 19, 12, 'w');
    const sheep = (x, y, k) => {
      P.blob(x, y, 17 * k, 10.5 * k, 7, .2, 'w');
      P.ring(x + 19 * k, y - 5 * k, 5.4 * k, 4.4 * k, 'w').l(x + 15 * k, y - 9 * k, x + 12 * k, y - 12 * k, 'w', .3);
      P.many([[x - 9 * k, y + 9 * k, x - 10 * k, y + 20 * k], [x - 3 * k, y + 10 * k, x - 3 * k, y + 20 * k], [x + 6 * k, y + 10 * k, x + 6 * k, y + 20 * k], [x + 11 * k, y + 8 * k, x + 12 * k, y + 20 * k]], 'w', .3);
    };
    sheep(34, 122, 1); sheep(78, 138, .72);
    P.many([[8, 146, 12, 141], [14, 147, 16, 141], [56, 151, 59, 146], [104, 155, 107, 150], [110, 156, 112, 150]], 't', .3);
    cap(P, o, 328, 157);
    return [330, 160];
  };

  // Montreal: the mountain and its cross above the downtown blocks
  SC.montreal_mount = (P, r, o) => {
    P.c([[0, 112], [40, 99], [88, 68], [136, 49], [186, 44], [236, 57], [286, 86], [320, 100]], undefined, .8);
    const hill = [[0, 112], [40, 99], [88, 68], [136, 49], [186, 44], [236, 57], [286, 86], [320, 100]];
    const hy = x => { for (let i = 1; i < hill.length; i++) if (x <= hill[i][0]) { const a = hill[i - 1], b = hill[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return 100; };
    const t1 = [], t2 = []; for (let i = 0; i <= 10; i++) { t1.push([30 + i * 12, hy(30 + i * 12) + (i % 2 ? 4 : 10)]); t2.push([206 + i * 10, hy(206 + i * 10) + (i % 2 ? 4 : 10)]); }
    P.c(t1, 't', .5).c(t2, 't', .5);
    // the steel cross on the summit
    P.p([[175, 44], [175, 25], [164, 25], [164, 18], [175, 18], [175, 8], [182, 8], [182, 18], [193, 18], [193, 25], [182, 25], [182, 44]], 'b', .4);
    P.zig(178.5, 43, 178.5, 9, 3, 8, 't').zig(165, 21.5, 192, 21.5, 2.6, 7, 't');
    P.many([[158, 9, 165, 12], [199, 9, 192, 12], [178.5, 0, 178.5, 4]], 't', .3);
    const base = 127;
    [[62, 15, 28], [80, 19, 44, 1], [102, 14, 32], [120, 24, 53, 2], [147, 15, 38], [165, 21, 47, 1], [190, 14, 27], [208, 19, 37], [231, 15, 24]].forEach(v => {
      const x = v[0], w = v[1], h = v[2]; P.p([[x, base], [x, base - h], [x + w, base - h], [x + w, base]], 'w', .5);
      if (v[3] === 2) P.p([[x + 3, base - h], [x + w / 2, base - h - 9], [x + w - 3, base - h]], 'w', .4);
      if (v[3]) { const ws = []; for (let y = base - h + 7; y < base - 5; y += 8) ws.push([x + 4, y, x + w - 4, y]); P.many(ws, 't', .3); }
    });
    P.l(24, base, 298, base, 't', .6);
    P.tilde(40, 138, 22).tilde(110, 141, 20).tilde(186, 138, 24);
    cap(P, o, 318, 149);
    return [320, 152];
  };

  // Montreal: the stadium and its leaning tower
  SC.montreal_stadium = (P, r, o) => {
    P.l(14, 123, 312, 123, 't', .6);
    P.c([[28, 123], [31, 105], [58, 93], [118, 85], [178, 87], [220, 97], [234, 110], [236, 123]], undefined, .7);
    P.c([[50, 99], [98, 79], [156, 76], [212, 93]], 'w', .6);
    const ribs = []; [[46, 100], [70, 93], [96, 89], [124, 86], [152, 86], [180, 88], [204, 93], [224, 102]].forEach((v, i) => ribs.push([v[0], v[1], v[0] + (i - 3.5) * 1.6, 122]));
    P.many(ribs, 't', .4);
    // the tower leans over the roof and holds it by cables
    P.c([[292, 123], [281, 86], [252, 46], [210, 18], [192, 11]], 'b', .6);
    P.c([[246, 123], [240, 98], [224, 64], [198, 34], [184, 24]], 'b', .6);
    P.l(184, 24, 192, 11, 'b', .4);
    P.many([[243, 108, 288, 108], [236, 84, 276, 78], [222, 60, 256, 50], [205, 40, 232, 30]], 't', .4);
    P.many([[187, 20, 72, 90], [187, 20, 100, 81], [187, 20, 130, 78], [187, 20, 160, 78], [187, 20, 190, 86]], 't', .3);
    P.blob(40, 132, 8, 4.6, 5, .25, 't').blob(118, 134, 10, 5, 5, .25, 't').blob(196, 133, 9, 5, 5, .25, 't');
    cap(P, o, 318, 149);
    return [320, 152];
  };

  // Montreal: row houses with their outside staircases
  SC.montreal_stairs = (P, r, o) => {
    const W = 96, top = 20, ground = 146, flip = r() > .5;
    P.l(4, ground, 306, ground, 't', .6);
    for (let i = 0; i < 3; i++) {
      const x0 = 10 + i * W, X = x => flip ? x0 + W - x : x0 + x;
      const L = (a, b, c, d, k, w) => P.l(X(a), b, X(c), d, k, w), PL = (pts, k, w) => P.p(pts.map(v => [X(v[0]), v[1]]), k, w);
      if (i === 0) P.l(x0, ground, x0, top, 't', .6);
      P.l(x0 + W, ground, x0 + W, top, 't', .6);
      // the crown of the facade, different on each house
      const crown = Math.floor(r() * 3);
      if (crown === 0) PL([[0, top], [30, top], [48, top - 11], [66, top], [96, top]], 'w', .5);
      else if (crown === 1) { L(0, top, 96, top, 'w', .5); P.arc(x0 + 48, top, 16, 10, 180, 360, 'w'); }
      else PL([[0, top], [28, top], [28, top - 8], [68, top - 8], [68, top], [96, top]], 'w', .5);
      L(2, top + 6, 94, top + 6, 't', .5);
      const br = []; for (let x = 8; x < 94; x += 10) br.push([X(x), top + 6, X(x), top + 10]); P.many(br, 't', .3);
      // upstairs: the door the stairs lead to, and a window; downstairs: door and window
      PL([[56, 82], [56, 44], [74, 44], [74, 82]], 'w', .5);
      PL([[80, 66], [80, 46], [92, 46], [92, 66], [80, 66]], 't', .4);
      PL([[62, ground], [62, 106], [82, 106], [82, ground]], 't', .5);
      PL([[28, 128], [28, 106], [50, 106], [50, 128], [28, 128]], 't', .4); L(39, 106, 39, 128, 't', .3);
      // balcony
      L(42, 82, 95, 82, undefined, .5); L(46, 67, 95, 67, undefined, .5);
      const bal = []; for (let x = 50; x < 95; x += 7) bal.push([X(x), 67, X(x), 82]); P.many(bal, 't', .3);
      // the staircase: steps up from the pavement, and its rail
      const st = [[5, ground]]; for (let k = 0; k < 8; k++) { const x = 5 + k * 4.8 + k * k * .12, y = ground - k * 8; st.push([x, y - 8], [x + 4.8 + (k + .5) * .24, y - 8]); }
      PL(st, 'b', .4);
      P.c([[3, ground - 15], [15, ground - 31], [27, ground - 47], [39, ground - 63], [47, 67]].map(v => [X(v[0]), v[1]]), undefined, .5);
      const ba = []; for (let k = 1; k < 8; k += 2) { const x = 5 + k * 4.8 + k * k * .12 + 2; ba.push([X(x), ground - k * 8 - 8, X(x - 1), ground - k * 8 - 23]); } P.many(ba, 't', .3);
    }
    cap(P, o, 306, 167);
    return [310, 169];
  };

  // Ottawa: the parliament's clock tower, and the canal's locks stepping down beside the hill
  SC.ottawa = (P, r, o) => {
    P.c([[0, 146], [10, 130], [26, 123], [60, 122], [232, 122]], 't', .6);
    // the long block with its steep roofs and end pavilions
    P.p([[46, 122], [46, 94], [137, 94]], 'w', .6).p([[163, 94], [222, 94], [222, 122]], 'w', .6);
    P.p([[58, 94], [64, 82], [132, 82], [137, 90]], 'w', .5).p([[163, 90], [168, 82], [204, 82], [210, 94]], 'w', .5);
    P.p([[44, 94], [54, 68], [64, 94]], 'w', .4).p([[204, 94], [214, 68], [224, 94]], 'w', .4);
    P.many([[54, 68, 54, 62], [214, 68, 214, 62]], 't', .3);
    const win = []; for (let x = 54; x < 220; x += 11) if (x < 130 || x > 168) win.push([x, 114, x, 103], [x, 103, x + 2.5, 100], [x + 2.5, 100, x + 5, 103], [x + 5, 103, x + 5, 114]);
    P.many(win, 't', .3);
    const dor = []; for (let x = 76; x < 200; x += 18) if (x < 126 || x > 170) dor.push([x, 90, x + 3, 85], [x + 3, 85, x + 6, 90]); P.many(dor, 't', .3);
    // the tower: shaft, clock, steep roof, spire
    P.p([[139, 122], [140, 54]], 'b', .5).p([[161, 122], [160, 54]], 'b', .5);
    P.p([[136, 54], [136, 36], [164, 36], [164, 54], [136, 54]], 'b', .4);
    P.ring(150, 45, 6.6, 6.6, 'w').many([[150, 45, 150, 40.5], [150, 45, 153.6, 46.6]], 'w', .2);
    P.p([[137, 36], [150, 9], [163, 36]], 'b', .5).l(150, 9, 150, 0, undefined, .3);
    P.many([[136, 36, 136, 28], [164, 36, 164, 28], [133.5, 36, 136, 28], [166.5, 36, 164, 28]], undefined, .3);
    P.many([[146, 60, 146, 92], [150, 60, 150, 92], [154, 60, 154, 92]], 't', .3);
    P.arc(150, 122, 5, 12, 180, 360, 't');
    // the canal and its lock gates
    P.c([[240, 116], [238, 132], [228, 160]], undefined, .6).c([[258, 116], [270, 134], [292, 160]], undefined, .6);
    P.p([[240, 124], [249, 128], [259, 124]], 'w', .4).p([[237, 136], [252, 142], [268, 136]], 'w', .4).p([[232, 150], [256, 158], [282, 150]], 'w', .4);
    P.tilde(244, 132, 10).tilde(243, 146, 16).tilde(52, 136, 22).tilde(116, 150, 24).tilde(164, 139, 22).tilde(296, 142, 18).tilde(180, 154, 20);
    P.c([[222, 122], [232, 122], [240, 116]], 't', .5).c([[258, 116], [280, 120], [320, 118]], 't', .6);
    cap(P, o, 36, 162, 'start');
    return [320, 163];
  };

  // ---------- topics ----------
  // The Bitcoin sign on its coin, and the question the lecture asks (the only logo drawn on this page; Shayan asked for it)
  SC.bitcoin = (P, r, o) => {
    const cx = 78, cy = 76;
    P.ring(cx, cy, 55, 55, 'b').ring(cx, cy, 47, 47, 't');
    P.at(14, cx, cy, 1.12);
    const X = cx - 2, Y = cy;
    P.l(X - 13, Y - 27, X - 13, Y + 27, 'b', .5).l(X - 8, Y - 26, X - 8, Y + 26, 'b', .5);
    P.l(X - 22, Y - 27, X + 3, Y - 27, 'b', .5);
    P.arc(X + 3, Y - 14, 15, 13, -90, 90, 'b').arc(X + 3, Y - 14, 9.5, 8, -90, 90, 'b');
    P.l(X - 12, Y - 1, X + 7, Y - 1, 'b', .5);
    P.arc(X + 6, Y + 13, 18.5, 14, -90, 90, 'b').arc(X + 6, Y + 13, 12.5, 9, -90, 90, 'b');
    P.l(X - 22, Y + 27, X + 6, Y + 27, 'b', .5);
    P.many([[X - 6, Y - 37, X - 6, Y - 27], [X + 4, Y - 37, X + 4, Y - 27], [X - 6, Y + 27, X - 6, Y + 37], [X + 4, Y + 27, X + 4, Y + 37]], 'b', .3);
    P.at(null);
    P.arc(cx, cy, 51, 51, 200, 250, 't');
    // WTH?
    P.c([[176, 46], [182, 28], [202, 22], [218, 34], [214, 54], [199, 64], [197, 84]], 'w', .6).ring(197, 98, 2.6, 2.6, 'w');
    // where it came from: a line of time
    P.arrow(150, 130, 292, 128, undefined, 8);
    P.many([[166, 124, 166, 136], [194, 124, 194, 136], [222, 123, 222, 135], [250, 123, 250, 135]], 't', .4);
    P.box(240, 86, 22, 22, 't', .5).hash(246, 92, 9).box(268, 86, 22, 22, 't', .5).hash(274, 92, 9).l(262, 97, 268, 97, 't', .3);
    return [298, 144];
  };

  // A chain of blocks, each holding the hash of the one before it. next:true leaves the last one still to be found.
  SC.chain = (P, r, o) => {
    const n = (o && o.n) || (3 + Math.floor(r() * 2)), bw = 60, bh = 66, gap = 26, x0 = 22;
    for (let i = 0; i < n; i++) {
      const x = x0 + i * (bw + gap), y = 22 + (r() - .5) * 8, ghost = o && o.next && i === n - 1;
      if (ghost) {
        const ds = []; for (let k = 0; k < 6; k++) { ds.push([x + k * 10, y, x + k * 10 + 6, y], [x + k * 10, y + bh, x + k * 10 + 6, y + bh]); } for (let k = 0; k < 6; k++) ds.push([x, y + k * 11, x, y + k * 11 + 7], [x + bw, y + k * 11, x + bw, y + k * 11 + 7]);
        P.many(ds, undefined, .4);
        P.c([[x + 21, y + 24], [x + 24, y + 15], [x + 35, y + 13], [x + 41, y + 21], [x + 37, y + 30], [x + 30, y + 35], [x + 30, y + 43]], 'w', .4).ring(x + 30, y + 51, 1.8, 1.8, 'w');
      } else {
        P.box(x, y, bw, bh);
        P.hash(x + 8, y + 8, 9).zig(x + 22, y + 12.5, x + 53, y + 12.5, 1.6, 7, 't');
        P.l(x + 2, y + 23, x + bw - 2, y + 23, 't', .5);
        P.many([[x + 8, y + 32, x + 50 - r() * 8, y + 32], [x + 8, y + 40, x + 44 - r() * 12, y + 40]], 't', .5);
        P.ring(x + 11, y + 54, 2.6, 2.6).zig(x + 18, y + 54, x + 40, y + 54, 1.4, 5, 't');
      }
      // the pointer back
      if (i) P.arrow(x + (ghost ? -1 : 8), y + 54, x - gap + 4, y + 52 + (r() - .5) * 6, undefined, 6);
      else P.l(x + 8, y + 54, x - 10, y + 56, undefined, .4).many([[x - 10, y + 50, x - 10, y + 62], [x - 14, y + 52, x - 14, y + 60], [x - 18, y + 54, x - 18, y + 58]], undefined, .3);
    }
    return [x0 + n * (bw + gap) - gap + 6, 100];
  };

  // A tree of hashes: transactions pair up until one root is left, and the root goes in the block
  SC.merkle = (P, r, o) => {
    const leaves = 4, step = 46, lv = 2, top = 46; let row = [];
    for (let i = 0; i < leaves; i++) row.push({ x: 28 + i * step, y: top + lv * 36 + 10 });
    row.forEach(p => { P.box(p.x - 13, p.y - 8, 26, 16, 'w', .5); P.zig(p.x - 8, p.y, p.x + 8, p.y, 1.4, 4, 't'); });
    while (row.length > 1) {
      const up = [];
      for (let i = 0; i < row.length; i += 2) {
        const a = row[i], b = row[i + 1], p = { x: (a.x + b.x) / 2, y: a.y - 36 }, last = row.length === 2;
        P.l(a.x, a.y - 10, p.x - 4, p.y + 10, 't').l(b.x, b.y - 10, p.x + 4, p.y + 10, 't');
        P.ring(p.x, p.y, last ? 10 : 9, last ? 10 : 9, last ? 'b' : undefined); P.hash(p.x - 4, p.y - 4, 8); up.push(p);
      }
      row = up;
    }
    const R0 = row[0];
    P.box(R0.x - 50, 2, 100, 22).zig(R0.x - 40, 13, R0.x - 4, 13, 1.5, 8, 't').ring(R0.x + 30, 13, 4, 4, 'w');
    P.arrow(R0.x + 9, R0.y - 6, R0.x + 28, 18, 'w', 5);
    return [28 * 2 + (leaves - 1) * step, top + lv * 36 + 22];
  };

  // A smart contract: the agreement written as code, and the states it can be in
  SC.contract = (P, r, o) => {
    P.p([[8, 8], [84, 8], [100, 24], [100, 142], [8, 142]], undefined, .9, true).p([[84, 8], [84, 24], [100, 24]], undefined, .4);
    P.l(18, 25, 66, 25, 'w', .5);
    brace(P, 24, 38, 60, 1, 'w');
    P.many([[38, 48, 76, 48], [38, 60, 66, 60], [38, 72, 78, 72], [38, 84, 58, 84]], 't', .5);
    brace(P, 88, 38, 60, -1, 'w');
    P.c([[22, 122], [30, 112], [36, 126], [44, 114], [52, 126], [62, 116], [74, 122]], 'w', .5).l(18, 132, 84, 132, 't', .5);
    // states
    const A = [172, 42], B = [282, 42], C = [228, 116], R = 17;
    P.arrow(104, 42, A[0] - R - 3, A[1], 'w', 6);
    P.ring(A[0], A[1], R, R).ring(B[0], B[1], R, R).ring(C[0], C[1], R, R).ring(C[0], C[1], R - 5, R - 5, 't');
    P.arrow(A[0] + R + 3, A[1] - 3, B[0] - R - 4, B[1] - 3, 'w', 6);
    P.arrow(B[0] - 8, B[1] + R + 3, C[0] + 14, C[1] - R + 2, 'w', 6);
    P.arrow(C[0] - 15, C[1] - R + 3, A[0] + 8, A[1] + R + 4, 'w', 6);
    P.c([[B[0] - 8, B[1] - R - 2], [B[0] - 10, B[1] - R - 20], [B[0] + 12, B[1] - R - 20], [B[0] + 9, B[1] - R - 3]], 'w', .3).many([[B[0] + 9, B[1] - R - 2, B[0] + 14, B[1] - R - 8], [B[0] + 9, B[1] - R - 2, B[0] + 3, B[1] - R - 7]], 'w', .2);
    P.many([[A[0] - 6, A[1], A[0] + 6, A[1]]], 't', .4).many([[B[0] - 6, B[1] - 3, B[0] + 6, B[1] - 3], [B[0] - 6, B[1] + 3, B[0] + 3, B[1] + 3]], 't', .4);
    return [306, 150];
  };

  // The shape of a contract's code: a body in braces, a function inside it
  SC.snippet = (P, r, o) => {
    const word = (x, y, w, c) => P.l(x, y, x + w, y, c || 't', .6);
    word(6, 14, 50, 'w'); word(64, 14, 62, 'w');
    brace(P, 14, 26, 120, 1);
    word(32, 38, 58); word(98, 38, 34);
    word(32, 54, 40); P.many([[80, 51, 90, 51], [80, 57, 90, 57]], 'w', .3); word(98, 54, 46);
    word(32, 74, 48, 'w'); P.arc(90, 74, 4, 9, 90, 270, 'w'); word(96, 74, 22); P.arc(124, 74, 4, 9, -90, 90, 'w');
    brace(P, 44, 86, 50, 1, 'w');
    word(60, 97, 30); P.arrow(98, 97, 118, 97, undefined, 5); word(126, 97, 28);
    word(60, 111, 70); word(60, 125, 44);
    brace(P, 168, 86, 50, -1, 'w');
    brace(P, 190, 26, 120, -1);
    return [200, 152];
  };

  // Security evaluation: a padlock under the magnifying glass, and what the glass finds
  SC.lock = (P, r, o) => {
    P.p([[40, 70], [128, 70], [132, 74], [132, 136], [128, 140], [40, 140], [36, 136], [36, 74]], undefined, .8, true);
    P.c([[52, 70], [52, 40], [66, 22], [84, 20], [102, 22], [116, 40], [116, 70]], undefined, .5).c([[64, 70], [64, 44], [72, 33], [84, 32], [96, 33], [104, 44], [104, 70]], undefined, .5);
    P.ring(84, 97, 8, 8, 'w').p([[81, 104], [78, 122], [90, 122], [87, 104]], 'w', .4);
    // the glass
    P.ring(170, 78, 46, 46, 'b').arc(170, 78, 39, 39, 190, 262, 't');
    P.l(203, 112, 252, 152, 'b', .6).l(209, 106, 258, 146, 'b', .6).l(252, 152, 258, 146, 'b', .3);
    // a crack in the lock, seen through it
    P.p([[132, 86], [144, 92], [140, 102], [154, 108], [150, 120], [162, 126]], 'w', .5);
    P.many([[172, 60, 184, 72], [184, 60, 172, 72]], 'w', .4);
    // the findings, ticked off
    P.many([[262, 34, 266, 39], [266, 39, 274, 28]], undefined, .3).l(280, 35, 316, 35, 't', .5);
    P.many([[262, 56, 266, 61], [266, 61, 274, 50]], undefined, .3).l(280, 57, 308, 57, 't', .5);
    P.many([[263, 73, 273, 83], [273, 73, 263, 83]], 'w', .3).l(280, 79, 318, 79, 't', .5);
    return [322, 158];
  };

  // An attack tree: the goal on top, the ways to reach it below
  SC.attack = (P, r, o) => {
    P.box(128, 4, 64, 30, 'b');
    // a small lock in the goal box
    P.box(152, 17, 16, 12, 'w', .4).arc(160, 17, 5, 6, 180, 360, 'w');
    const kids = [56, 160, 264];
    kids.forEach(x => { P.l(160 + (x - 160) * .22, 36, x, 64, 't'); P.box(x - 34, 66, 68, 22); P.zig(x - 22, 77, x + 20 - r() * 10, 77, 1.5, 6, 't'); });
    P.arc(160, 34, 26, 12, 20, 160, 'w');
    const leaf = (x, y, bad) => { P.ring(x, y, 9, 9, bad ? 'w' : undefined); if (bad) P.many([[x - 4, y - 4, x + 4, y + 4], [x + 4, y - 4, x - 4, y + 4]], 'w', .3); };
    P.l(48, 90, 28, 124, 't').l(64, 90, 84, 124, 't'); leaf(26, 134); leaf(86, 134, true);
    P.arc(56, 90, 14, 9, 25, 155, 'w').arc(56, 90, 18, 12, 25, 155, 'w');
    P.l(160, 90, 160, 124, 't'); leaf(160, 134);
    P.l(256, 90, 236, 124, 't').l(272, 90, 292, 124, 't'); leaf(234, 134, true); leaf(294, 134);
    P.arc(264, 90, 14, 9, 25, 155, 'w');
    return [320, 150];
  };

  // The bootcamp: building blocks, stacked by hand
  SC.blocks = (P, r, o) => {
    const s = 40, d = 13, e = 10;
    const cube = (x, y, top, side) => {
      P.box(x, y, s, s, undefined, .7);
      if (top) P.p([[x, y], [x + d, y - e], [x + s + d, y - e], [x + s, y]], undefined, .5);
      if (side) P.p([[x + s + d, y - e], [x + s + d, y + s - e], [x + s, y + s]], undefined, .5);
      P.hash(x + 13, y + 13, 14);
    };
    cube(20, 104, false, false); cube(62, 104, false, false); cube(104, 104, true, true);
    P.p([[20, 104], [33, 94], [41, 94]], undefined, .4);
    cube(41, 62, true, false); cube(83, 62, true, true);
    // the one in hand
    P.at(-9, 82, 26);
    cube(62, 6, true, true);
    P.at(null);
    P.arrow(140, 22, 140, 46, 'w', 6);
    P.many([[46, 12, 38, 10], [44, 24, 34, 24], [46, 36, 38, 39]], 't', .4);
    P.l(6, 146, 176, 146, 't', .6);
    return [182, 150];
  };

  // Timestamping: the time, pressed onto a block
  SC.timestamp = (P, r, o) => {
    const c = [44, 52];
    P.ring(c[0], c[1], 38, 38);
    const tk = []; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, k = i % 3 ? 33 : 29; tk.push([c[0] + Math.cos(a) * k, c[1] + Math.sin(a) * k, c[0] + Math.cos(a) * 36, c[1] + Math.sin(a) * 36]); }
    P.many(tk, 't', .2);
    const a1 = -1.2 + r() * 1.2, a2 = 1.4 + r() * 2.4;
    P.l(c[0], c[1], c[0] + Math.cos(a1) * 18, c[1] + Math.sin(a1) * 18, 'w', .4).l(c[0], c[1], c[0] + Math.cos(a2) * 28, c[1] + Math.sin(a2) * 28, 'w', .4);
    P.arrow(92, 52, 128, 52, 'w', 7);
    P.box(136, 16, 66, 72).hash(144, 24, 9).zig(158, 28.5, 194, 28.5, 1.6, 8, 't').l(138, 40, 200, 40, 't', .5);
    P.many([[144, 50, 190, 50], [144, 59, 180, 59]], 't', .5);
    // the stamp
    P.at(-14, 186, 76);
    P.ring(186, 76, 15, 15, 'b').ring(186, 76, 11, 11, 't').many([[186, 76, 186, 69], [186, 76, 191, 78]], 'w', .2);
    P.at(null);
    return [218, 100];
  };

  // ---------- adjacent things ----------
  // An online course: a screen with a play button, and the people watching
  SC.screen = (P, r, o) => {
    P.p([[76, 6], [224, 6], [228, 10], [228, 96], [224, 100], [76, 100], [72, 96], [72, 10]], undefined, .8, true);
    P.p([[140, 100], [136, 112], [164, 112], [160, 100]], 't', .4).l(120, 113, 180, 113, undefined, .5);
    P.ring(150, 48, 23, 23, 'w').p([[142, 36], [164, 48], [142, 60]], 'b', .5, true);
    P.l(84, 86, 216, 86, 't', .5).ring(126, 86, 3, 3, 'w');
    const n = 5, hs = [];
    for (let i = 0; i < n; i++) hs.push(34 + i * 58 + (r() - .5) * 8);
    hs.forEach((x, i) => { const y = 128 + (i % 2) * 3; P.ring(x, y, 8.5, 8.5, i % 2 ? 'w' : undefined); P.arc(x, y + 26, 17, 15, 195, 345, i % 2 ? 'w' : undefined); });
    return [300, 156];
  };

  // A playlist: the recorded sessions, one under the other (for courses whose links lead to a video playlist)
  SC.playlist = (P, r, o) => {
    for (let i = 0; i < 3; i++) {
      const y = 6 + i * 46, x = 34;
      P.text(14, y + 25, i + 1, 22, undefined, 'middle');
      P.box(x, y, 62, 36, i ? 'w' : undefined, .6);
      P.p([[x + 24, y + 10], [x + 40, y + 18], [x + 24, y + 26]], 'b', .4, true);
      P.l(x + 76, y + 11, x + 190 - r() * 40, y + 11, 't', .6).l(x + 76, y + 25, x + 140 - r() * 30, y + 25, 't', .6);
    }
    P.l(262, 8, 262, 136, 't', .6).l(262, 10, 262, 50, 'w', .5);
    return [270, 142];
  };

  // The modules I taught, as numbered boxes (one tally stroke under each when the credits are per module)
  SC.modules = (P, r, o) => {
    const n = Math.max(1, Math.min(8, (o && o.n) || 3)), gap = 22, bw = Math.min(70, (330 - (n - 1) * gap) / n), bh = 50, per = o && o.per;
    for (let i = 0; i < n; i++) {
      const x = 4 + i * (bw + gap), y = 30 - i * (18 / n) + (r() - .5) * 3;
      P.box(x, y, bw, bh);
      P.text(x + bw / 2, y + 34, i + 1, 32, undefined, 'middle');
      P.l(x + 8, y + bh - 8, x + bw - 8, y + bh - 8, 't', .5);
      if (i < n - 1) P.arrow(x + bw + 4, y + bh / 2, x + bw + gap - 4, y + bh / 2 - 18 / n, 'w', 5);
      if (per) P.l(x + bw / 2, y + bh + 8, x + bw / 2 - 2, y + bh + 24, 'w', .4);
    }
    const W = 4 + n * (bw + gap) - gap + 4;
    if (o && o.cap) P.text(W / 2, 30 + bh + 50, o.cap, 21, 'w', 'middle', true);
    return [W, 30 + bh + (o && o.cap ? 56 : per ? 28 : 8)];
  };

  // Credits, counted the way a board counts: strokes in fives
  SC.tally = (P, r, o) => {
    const v = Math.max(0, Math.min(20, (o && o.v) || 1)), whole = Math.floor(v), half = v - whole >= .25; let x = 10, k = 0;
    for (let i = 0; i < whole; i++) {
      if (k === 4) { P.l(x - 48, 48, x - 4, 16, undefined, .6); x += 14; k = 0; continue; }
      P.l(x + (r() - .5) * 2, 12, x + (r() - .5) * 3, 52, k % 2 ? 'w' : undefined, .6); x += 11; k++;
    }
    if (half) { P.l(x, 32, x + 1, 52, 'w', .5); x += 11; }
    x += 6;
    if (o && o.cap) { P.text(x, 41, o.cap, 22, 'w', 'start', true); x += o.cap.length * 10.6 + 4; }
    return [Math.max(60, x), 62];
  };

  // The lecture hall: a board, someone pointing at it, and the rows
  SC.hall = (P, r, o) => {
    P.box(96, 6, 112, 50, 'b').l(100, 60, 204, 60, 't', .5);
    for (let i = 0; i < 3; i++) { const x = 108 + i * 32; P.box(x, 22, 20, 16, 'w', .4); if (i) P.l(x - 12, 30, x - 2, 30, 't', .3); }
    // the lecturer
    P.ring(236, 28, 6.5, 6.5, 'w').l(236, 35, 236, 62, 'w', .4).many([[236, 62, 230, 80], [236, 62, 243, 80]], 'w', .3).l(236, 42, 212, 32, 'w', .4).l(236, 42, 247, 54, 'w', .4);
    const row = (pts, n, hr, c) => {
      P.c(pts, 't', .5);
      const x0 = pts[0][0], x1 = pts[pts.length - 1][0], mid = (x0 + x1) / 2, sag = pts[0][1] - pts[Math.floor(pts.length / 2)][1], skip = Math.floor(r() * n), up = (skip + 1 + Math.floor(r() * (n - 1))) % n;
      for (let i = 0; i < n; i++) {
        if (i === skip) continue;
        const x = x0 + (x1 - x0) * (i + .5) / n, t = (x - mid) / ((x1 - x0) / 2), y = pts[0][1] - sag * (1 - t * t) - hr - 5, k = (i + c) % 2 ? 'w' : undefined;
        P.ring(x, y, hr, hr, k).arc(x, y + hr + 13, hr * 1.75, 13, 200, 340, k);
        if (i === up) P.l(x + hr * 1.5, y + hr + 2, x + hr * 2.1, y - hr * 1.6, k, .3);
      }
    };
    row([[52, 112], [104, 102], [160, 99], [216, 102], [268, 112]], 5, 6.5, 0);
    row([[22, 150], [90, 137], [160, 133], [230, 137], [298, 150]], 6, 7.5, 1);
    return [320, 154];
  };

  // smallest height (px) at which each sketch still reads
  const MIN = { lisbon_bridge: 92, lisbon_tram: 92, carcavelos: 88, covilha: 96, montreal_mount: 88, montreal_stadium: 88, montreal_stairs: 96, ottawa: 96,
    bitcoin: 84, chain: 74, merkle: 84, contract: 88, snippet: 92, lock: 88, attack: 92, blocks: 88, timestamp: 62, screen: 88, playlist: 84, modules: 70, tally: 44, hall: 92 };
  // tallest it should be drawn (px), so a small idea is not blown up
  const MAX = { chain: 150, tally: 84, timestamp: 150, modules: 170 };

  // ---------- which sketches fit a course ----------
  const CITIES = [
    { re: /carcavelos/i, kinds: ['carcavelos'] },
    { re: /lisbo[na]/i, kinds: ['lisbon_bridge', 'lisbon_tram'] },
    { re: /covilh[ãa]/i, kinds: ['covilha'] },
    { re: /montr[ée]al/i, kinds: ['montreal_mount', 'montreal_stadium', 'montreal_stairs'] },
    { re: /ottawa/i, kinds: ['ottawa'] },
  ];
  // plan(course, r, used) -> [{kind, opts}], best first. `used` counts what the page has drawn so far, so three
  // Montreal courses get three different corners of Montreal.
  function plan(c, r, used) {
    used = used || {}; const out = [], name = c.name || '', txt = name + ' ' + (c.descr || ''), loc = c.location || '';
    const add = (kind, opts, cat) => { if (SC[kind] && !out.some(x => x.kind === kind)) out.push({ kind, opts: opts || {}, cat }); };
    const fresh = a => a.map(k => [k, (used[k] || 0) + r() * .9]).sort((x, y) => x[1] - y[1]).map(x => x[0]);
    [].concat(c.sketch || []).forEach(k => add(String(k), {}, 'chosen'));
    const topic = [];
    if (/bitcoin/i.test(name)) topic.push('bitcoin');
    if (/secur|audit|attack|vulnerab/i.test(name)) topic.push(...fresh(['lock', 'attack']));
    if (/bootcamp|workshop/i.test(name)) { topic.push('blocks'); if (/timestamp/i.test(txt)) topic.push('timestamp'); }
    if (/contract|solidity/i.test(name)) topic.push('contract', 'snippet');
    const city = [];
    CITIES.forEach(C => { const m = loc.match(C.re); if (m) fresh(C.kinds).forEach(k => city.push([k, { cap: m[0] }])); });
    const cred = c.credits ? String(c.credits) : '', num = parseFloat(cred), per = /per\s+module/i.test(cred);
    const adj = [];
    if (c.online) adj.push(['screen']);
    if ([c.website].concat((c.links || []).map(l => l && l.link)).some(u => /youtu\.?be.*(playlist|list=)/i.test(u || ''))) adj.push(['playlist']);
    if (c.modules && c.modules.length) adj.push(['modules', { n: c.modules.length, per, cap: per ? cred : '' }]);
    if (cred && num > 0 && !(per && c.modules && c.modules.length)) adj.push(['tally', { v: num, cap: cred }]);
    if (!c.online) adj.push(['hall']);                       // taught in a room: the room itself
    const generic = /merkle/i.test(txt) ? fresh(['chain', 'merkle']) : ['chain'];
    // a topic named in the title comes first; otherwise the city does
    if (topic.length) add(topic[0], {}, 'topic');
    if (city.length) add(city[0][0], city[0][1], 'city');
    adj.filter(a => a[0] === 'screen' || a[0] === 'modules').forEach(a => add(a[0], a[1], 'adj'));
    if (!topic.length || /blockchain/i.test(name)) add(generic[0], {}, 'topic');
    topic.slice(1, 2).forEach(k => add(k, {}, 'topic'));
    adj.forEach(a => add(a[0], a[1], 'adj'));
    add(generic[0], {}, 'topic');
    topic.slice(2).forEach(k => add(k, {}, 'topic')); generic.slice(1).forEach(k => add(k, {}, 'topic')); add('merkle', {}, 'topic');
    city.slice(1).forEach(a => add(a[0], a[1], 'city'));
    return out;
  }

  // ---------- build the SVG ----------
  // Returns an <svg class="dd">; svg._ar is width / height. Strokes are <path pathLength=1>, labels are <text>, in drawing order.
  function make(kind, r, opts) {
    const P = pen(r), fn = SC[kind] || SC.chain, wh = fn(P, r, opts || {}), W = Math.ceil(wh[0]) + 8, H = Math.ceil(wh[1]) + 8;
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `-4 -4 ${W} ${H}`); svg.setAttribute('class', 'dd'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
    svg._ar = W / H; svg._kind = SC[kind] ? kind : 'chain'; svg.dataset.kind = svg._kind;
    P.s.forEach(st => {
      if (st.t != null) {
        const t = document.createElementNS(NS, 'text'); t.setAttribute('x', f(st.x)); t.setAttribute('y', f(st.y)); t.setAttribute('font-size', st.size); if (st.anchor && st.anchor !== 'start') t.setAttribute('text-anchor', st.anchor);
        const cl = [st.c, st.cap ? 'cap' : ''].filter(Boolean).join(' '); if (cl) t.setAttribute('class', cl); t.textContent = st.t; svg.appendChild(t); return;
      }
      const p = document.createElementNS(NS, 'path'); p.setAttribute('d', st.d); p.setAttribute('pathLength', '1'); if (st.c) p.setAttribute('class', st.c); svg.appendChild(p);
    });
    return svg;
  }
  // a wobbly underline for one word or link: returns an SVG stretched under its parent
  function underline(r) {
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 100 8'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('class', 'ul'); svg.setAttribute('aria-hidden', 'true');
    const p = document.createElementNS(NS, 'path'); let d = `M1 ${(4 + (r() - .5) * 2).toFixed(1)}`;
    for (let i = 1; i <= 5; i++) d += ` L${i * 19.6} ${(4 + (r() - .5) * 3.4).toFixed(1)}`;
    p.setAttribute('d', d); p.setAttribute('pathLength', '1'); svg.appendChild(p); return svg;
  }
  return { make, plan, underline, kinds: Object.keys(SC), min: k => MIN[k] || 80, max: k => MAX[k] || 1e4 };
})();
