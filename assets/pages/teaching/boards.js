// Teaching, "Boards": the sliding chalkboards of a lecture hall.
// The page scrolls natively. A fixed hall holds the boards; one requestAnimationFrame loop reads scrollY
// (as it is on touch screens, eased on a wheel) and moves two boards at a time: the written one up behind
// the beam, a clean one down.
// Content comes from build-data.js (the site's _data/index/teaching.yml, handed over by the page file). Each course is laid out as chalk
// blocks and spread over as many boards as the screen needs, so a board never has to scroll inside itself.
// Nothing here names a course: grouping, sketches and "upcoming" are all worked out from the fields.
(() => {
  'use strict';
  const D = (window.TEACHING || []).filter(c => c && c.name), Doo = window.Doodles;
  const SITE = (window.PAGE && window.PAGE.site) || '', MAIL = (window.PAGE && window.PAGE.mail) || 'me@shayan.es';   // the site's base and the owner's address, set in teaching.html
  const $ = (s, r = document) => r.querySelector(s), root = document.documentElement;
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TOUCH = matchMedia('(hover: none), (pointer: coarse)').matches;
  const COARSE = matchMedia('(pointer: coarse)').matches;      // a finger scrolls: follow scrollY exactly, never chase it
  const wide = () => matchMedia('(min-width: 900px)').matches;
  const bay = $('#bay'), boardsEl = $('#boards'), track = $('#track'), sheen = $('#sheen'), dustCv = $('#dust'), note = $('#note');
  const cwL = $('.rail.l .cw'), cwR = $('.rail.r .cw'), countEl = $('#count');
  if (TOUCH) root.classList.add('touch');
  const CALM = RM;                       // reduced motion: a plain stack of boards, nothing pinned
  if (CALM) root.classList.add('calm');
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;

  // ---------- randomness, one seed per visit ----------
  function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  let seed = (Math.random() * 2147483647) | 0, R = mulberry(seed);
  const pick = a => a[Math.floor(R() * a.length)];
  const SLATES = [{ n: 'green slate', a: '#22382f', b: '#1a2c25' }, { n: 'black slate', a: '#222325', b: '#18191b' }, { n: 'deep blue slate', a: '#1c2c47', b: '#142037' }];
  const WHITE = { n: 'White', c: '#f2efe7' };
  const COLOURS = [{ n: 'Yellow', c: '#f3d97a' }, { n: 'Pink', c: '#f5a9ba' }, { n: 'Blue', c: '#9fd3ee' }, { n: 'Green', c: '#b6e2a3' }, { n: 'Orange', c: '#f5b781' }];
  let chalk = WHITE.c;

  // ---------- small DOM helpers ----------
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) words(e, text); return e; };
  const tidy = s => String(s).replace(/\s+--\s+/g, ' \u2013 ').replace(/(\d{4}|[a-z])\s+-\s+(?=[A-Z0-9])/g, '$1 \u2013 ');
  // every word gets its own span so the chalk can reach it in turn
  function words(parent, text) {
    tidy(text).split(/\s+/).filter(Boolean).forEach((w, i) => { if (i) parent.appendChild(document.createTextNode(' ')); const s = document.createElement('span'); s.className = 'w'; s.textContent = w; parent.appendChild(s); });
    return parent;
  }
  const link = (href, text, cls) => { const a = el('a', cls, text); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a; };
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } };
  const slug = s => String(s).toLowerCase().replace(/\(.*?\)/g, '').split(/\s+-\s+/)[0].replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32) || 'course';
  function sentences(t) { return tidy(t).match(/\S.*?[.!?](?=\s+[A-Z(0-9]|\s*$)|\S.+$/g) || [tidy(t)]; }
  const termStrings = c => [c.term].concat(c.terms || []).filter(Boolean).map(String);
  const yearsOf = c => { const m = termStrings(c).join(' ').match(/\b(19|20)\d\d\b/g); return (m && m.length ? m : c.year ? [String(c.year)] : []).map(Number); };
  const span = ys => { if (!ys.length) return ''; const a = Math.min(...ys), b = Math.max(...ys); return a === b ? String(a) : a + '\u2013' + String(b).slice(2); };
  const termOf = c => (c.terms || [c.term]).filter(Boolean).map(tidy).join(' + ');

  // "Upcoming" is worked out from the term against today's date, not taken from the YAML's `upcoming` flag
  // (a flag is forgotten once the term has begun). A course is upcoming while the first month its term names is still ahead.
  const MONTH = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11, winter: 0, spring: 2, summer: 5, fall: 8, autumn: 8 };
  function startOf(c) {
    let best = null;
    termStrings(c).forEach(s => {
      const y = (s.match(/\b(19|20)\d\d\b/) || [])[0]; if (!y) return;
      const m = s.toLowerCase().match(/jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec|winter|spring|summer|fall|autumn/);
      const d = new Date(+y, m ? MONTH[m[0]] : 0, 1); if (!best || d < best) best = d;
    });
    if (!best && c.year) best = new Date(+c.year, 0, 1);
    return best;
  }
  const upcoming = c => { const d = startOf(c); return !!d && d.getTime() > Date.now(); };

  // ---------- courses into groups ----------
  // One group per course, except:
  //   - an optional YAML field `group: Some title` puts the courses that share it on one set of boards (not in the data today);
  //   - editions of one programme (the same name once "(2nd Edition)" is taken off) go together;
  //   - online courses from one institution that follow each other in the file go together under the institution's name.
  function groups() {
    const out = [], used = new Set(), ids = {};
    const base = c => String(c.name).replace(/\s*\([^)]*\bedition\b[^)]*\)\s*$/i, '').trim();
    D.forEach((c, i) => {
      if (used.has(i)) return;
      const idx = [i]; let title = c.name, editions = false;
      if (c.group) { D.forEach((x, j) => { if (j > i && !used.has(j) && x.group === c.group) idx.push(j); }); title = String(c.group); }
      else {
        D.forEach((x, j) => { if (j > i && !used.has(j) && !x.group && base(x) === base(c)) idx.push(j); });
        if (idx.length > 1) { title = base(c); editions = true; }
        else if (c.online && c.institution) { for (let j = i + 1; j < D.length && !used.has(j) && D[j].online && !D[j].group && D[j].institution === c.institution; j++) idx.push(j); if (idx.length > 1) title = c.institution; }
      }
      idx.forEach(j => used.add(j));
      let id = slug(title); if (ids[id]) id += '-' + (++ids[id]); else ids[id] = 1;
      out.push({ id, title, items: idx.map(j => D[j]), editions });
    });
    out.forEach(g => { g.years = [].concat(...g.items.map(yearsOf)); });
    return out;
  }
  const shared = (items, k) => items.every(x => JSON.stringify(x[k]) === JSON.stringify(items[0][k])) ? items[0][k] : undefined;

  // ---------- chalk blocks ----------
  // A block is {node} or, for a paragraph that may run on to the next board, {sent:[...]}; keep = stay with the block after it.
  // it = the course the block belongs to (null for what a whole group shares), so each board knows whose sketch to draw.
  function listBlock(label, arr, cls) {
    const b = el('div', 'blk ' + cls), ul = el('ul', 'lk'); b.appendChild(el('p', 'lab', label));
    arr.filter(m => m && m.link && m.name).forEach(m => { const li = el('li'), a = link(m.link, null), s = el('span', null, m.name); s.appendChild(Doo.underline(R)); a.appendChild(s); a.classList.add('in'); li.appendChild(a); ul.appendChild(li); });
    b.appendChild(ul); return b;
  }
  function modsBlock(mods) {
    const b = el('div', 'blk mods'), ol = el('ol'); b.appendChild(el('p', 'lab', 'My modules'));
    mods.forEach(m => { const li = el('li'), bt = el('button', 'in'), s = el('span', null, m); bt.type = 'button'; bt.setAttribute('aria-pressed', 'false'); s.appendChild(Doo.underline(R)); bt.appendChild(s); li.appendChild(bt); ol.appendChild(li); });
    b.appendChild(ol); return b;
  }
  function instLine(c, withInst, withPlace) {
    const p = el('p', 'inst');
    if (withInst && c.institution) { if (c.institution_website) p.appendChild(link(c.institution_website, c.institution)); else words(p, c.institution); }
    if (withPlace && c.location) { if (p.childNodes.length) p.appendChild(document.createTextNode(' \u00b7 ')); words(p, c.location); }
    return p.childNodes.length ? p : null;
  }
  function extras(c, blocks, first) {       // links, then press; the first of them starts the right-hand column on wide boards
    const ls = (c.links || []).slice();
    if (c.website && !ls.some(l => l.link === c.website) && !(c.media || []).some(m => m.link === c.website)) ls.unshift({ name: host(c.website), link: c.website });
    const add = n => { if (first.v) { n.classList.add('colbreak'); first.v = false; } blocks.push({ node: n, it: c }); };
    if (ls.length) add(listBlock('Links', ls, 'links'));
    if (c.media && c.media.length) add(listBlock('In the press', c.media, 'press'));
  }
  const kickOf = parts => parts.filter(Boolean).join(' \u00b7 ');
  function courseBlocks(g) {
    const it = g.items, c = it[0], blocks = [], head = el('div', 'head');
    const role = shared(it, 'role'), level = shared(it, 'level'), credits = shared(it, 'credits'), mods = shared(it, 'modules');
    const sInst = shared(it, 'institution'), sLoc = shared(it, 'location');
    if (it.length === 1) {
      head.appendChild(el('p', 'kick', kickOf([upcoming(c) ? 'Upcoming' : '', termOf(c), c.online ? 'Online' : c.flag])));
      const h = el('h2', 'wipe' + (c.name.length > 30 ? ' long' : '')); if (c.website) h.appendChild(link(c.website, c.name)); else words(h, c.name); head.appendChild(h);
    } else {
      head.appendChild(el('p', 'kick', kickOf([span(g.years), it.length + (g.editions ? ' editions' : ' courses')])));
      const h = el('h2', 'wipe' + (g.title.length > 30 ? ' long' : '')), site = shared(it, 'institution_website'); if (!g.editions && site && g.title === sInst) h.appendChild(link(site, g.title)); else words(h, g.title); head.appendChild(h);
    }
    const who = kickOf([role, level, credits]); if (who) head.appendChild(el('p', 'who', who));
    const il = it.length === 1 ? instLine(c, true, true) : instLine(c, !!sInst && g.title !== sInst, !!sLoc); if (il) head.appendChild(il);
    blocks.push({ node: head, keep: true, it: it.length === 1 ? c : null });
    const first = { v: it.length === 1 };
    if (it.length === 1) {
      if (c.descr) blocks.push({ sent: sentences(c.descr), it: c });
      if (mods && mods.length) { const m = modsBlock(mods); m.classList.add('colbreak'); first.v = false; blocks.push({ node: m, it: c }); }
      extras(c, blocks, first);
    } else {
      if (mods && mods.length) blocks.push({ node: modsBlock(mods), it: null });
      it.forEach((x, k) => {
        // editions of one programme are told apart by where they ran; separate courses by their names
        const sub = el('div', 'blk sub' + (k ? ' colbreak' : '')), part = x.name.replace(g.title, '').replace(/[()]/g, '').trim();
        const name = g.editions && x.location ? x.location : x.name;
        sub.appendChild(el('p', 'kick', kickOf((g.editions ? [upcoming(x) ? 'Upcoming' : '', part, termOf(x)] : [upcoming(x) ? 'Upcoming' : '', termOf(x), x.online ? '' : x.flag]))));
        const h = el('h3', 'wipe'); if (x.website) h.appendChild(link(x.website, name)); else words(h, name); sub.appendChild(h);
        const l2 = instLine(x, !sInst, !sLoc && !g.editions); if (l2) sub.appendChild(l2);
        const w2 = kickOf([role ? '' : x.role, level ? '' : x.level, credits ? '' : x.credits]); if (w2) sub.appendChild(el('p', 'who', w2));
        blocks.push({ node: sub, keep: true, it: x }); if (x.descr) blocks.push({ sent: sentences(x.descr), it: x });
        if (!mods && x.modules && x.modules.length) blocks.push({ node: modsBlock(x.modules), it: x });
        extras(x, blocks, { v: false });
      });
    }
    return blocks;
  }
  const NUM = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
  function titleBlocks(G) {
    const blocks = [], head = el('div', 'head'), ys = [].concat(...G.map(g => g.years));
    const inst = new Set(D.map(c => c.institution).filter(Boolean)).size, flags = new Set(D.map(c => c.flag).filter(Boolean)).size, online = D.filter(c => c.online).length;
    const farsi = D.filter(c => /farsi/i.test(c.location || ''));
    const roles = {}; D.forEach(c => { if (c.role) roles[c.role] = (roles[c.role] || 0) + 1; });
    head.appendChild(el('p', 'kick', 'Lecture hall' + (ys.length ? ' \u00b7 ' + Math.min(...ys) + ' to ' + Math.max(...ys) : '')));
    const h1 = el('h1', 'wipe', 'Teaching'); h1.appendChild(Doo.underline(R)); head.appendChild(h1);
    blocks.push({ node: head, keep: true });
    blocks.push({ node: el('p', 'lead', 'I teach blockchain and security, in lecture halls and online.') });
    blocks.push({ node: el('p', 'say', `${D.length} courses and programmes at ${inst} institutions in ${flags} countries, ${online} of them online` + (ys.length ? `, from ${Math.min(...ys)} to ${Math.max(...ys)}.` : '.')) });
    // said only while it is true of the data: every Farsi course from one institution, each with a YouTube link
    const tube = c => [c.website].concat((c.links || []).map(l => l.link)).some(u => /youtube\.com|youtu\.be/i.test(u || ''));
    if (farsi.length > 1 && shared(farsi, 'institution') && farsi.every(c => tube(c) && /\bfree\b/i.test(c.descr || ''))) blocks.push({ node: el('p', 'say', `The ${NUM[farsi.length] || farsi.length} ${farsi[0].institution} courses were taught in Farsi and are free on YouTube.`) });
    const rk = Object.keys(roles); if (rk.length) blocks.push({ node: el('p', 'chalknote', rk.map(k => roles[k] + ' as ' + k.toLowerCase()).join(', ') + '.') });
    const hint = el('p', 'hint'); words(hint, 'Scroll to pull down the next board.'); hint.appendChild(document.createTextNode(' '));
    const m = el('span', 'm', 'The pointer is chalk, so draw anywhere.'), t = el('span', 't', 'Pick up the chalk in the tray to draw.'); hint.appendChild(m); hint.appendChild(t);
    if (CALM) hint.textContent = 'Every board is below, newest first.';
    blocks.push({ node: hint });
    const idx = el('nav', 'blk idx colbreak'), ol = el('ol'); idx.setAttribute('aria-label', 'Courses'); idx.appendChild(el('p', 'lab', 'On the boards'));
    G.forEach(g => { const li = el('li'), a = el('a', 'in'); a.href = '#' + g.id; const b = el('b'); b.textContent = span(g.years); a.appendChild(b); a.appendChild(el('span', null, g.title.replace(/\s*\(.*?\)\s*$/, ''))); li.appendChild(a); ol.appendChild(li); });
    idx.appendChild(ol); blocks.push({ node: idx });
    return blocks;
  }
  function endBlocks() {
    const blocks = [], head = el('div', 'head');
    head.appendChild(el('p', 'kick', 'End of the lecture')); head.appendChild(el('h2', 'wipe', 'That is the last board.'));
    blocks.push({ node: head, keep: true });
    blocks.push({ node: el('p', 'd', 'The research side of this is under Publications. The conference talks and workshops are under Talks.') });
    const ul = el('ul', 'next');
    [[SITE + '/scholar/', 'Publications'], [SITE + '/talks/', 'Talks and workshops']].forEach(([h, t]) => { const li = el('li'), a = el('a', 'in'); a.href = h; a.appendChild(el('span', null, t)); const b = el('b'); b.textContent = '\u2192'; b.setAttribute('aria-hidden', 'true'); a.appendChild(b); li.appendChild(a); ul.appendChild(li); });
    blocks.push({ node: ul });
    const mail = el('p', 'mail in'); mail.appendChild(document.createTextNode('Want a course, a guest lecture or a workshop? ')); const a = el('a'); a.href = 'mailto:' + MAIL; a.textContent = MAIL; mail.appendChild(a);
    blocks.push({ node: mail });
    const cb = el('button', 'cbtn in'); cb.type = 'button'; cb.textContent = 'Clean the boards'; cb.addEventListener('click', clean); blocks.push({ node: cb });
    return blocks;
  }

  // ---------- one physical board ----------
  function newBoard(g, cont) {
    const b = el('section', 'board' + (g.id === 'start' ? ' first' + (cont ? '' : ' cue-room') : '')), slate = el('div', 'slate'), ghost = el('div', 'ghost'), flow = el('div', 'flow'), smear = el('div', 'smear'), no = el('span', 'bno');
    b.setAttribute('aria-label', g.title + (cont ? ', continued' : '')); b.dataset.g = g.id;
    for (let i = 0, n = 3 + Math.floor(R() * 3); i < n; i++) { const s = el('i'); s.style.cssText = `left:${(R() * 80 - 10).toFixed(0)}%;top:${(R() * 90 - 5).toFixed(0)}%;width:${(40 + R() * 50).toFixed(0)}%;height:${(10 + R() * 16).toFixed(0)}%;transform:rotate(${(R() * 40 - 20).toFixed(0)}deg);--a:${(.025 + R() * .035).toFixed(3)}`; ghost.appendChild(s); }
    for (let i = 0, n = 5 + Math.floor(R() * 3); i < n; i++) { const s = el('i'); s.style.cssText = `left:${(R() * 60 - 15).toFixed(0)}%;top:${(i / n * 92 + R() * 8 - 4).toFixed(0)}%;width:${(65 + R() * 45).toFixed(0)}%;height:${(13 + R() * 12).toFixed(0)}%;transform:rotate(${(R() * 26 - 13).toFixed(0)}deg);--a:${(.1 + R() * .08).toFixed(3)}`; smear.appendChild(s); }
    no.setAttribute('aria-hidden', 'true');
    slate.appendChild(ghost); slate.appendChild(flow); slate.appendChild(smear); slate.appendChild(no); b.appendChild(slate); boardsEl.appendChild(b);
    if (cont) { const c = el('p', 'kick cont', g.cont || (g.title.replace(/\s*\(.*?\)\s*$/, '') + ', continued')); c.classList.add('head'); flow.appendChild(c); }
    return { el: b, slate, flow, smear, g, cont, items: [], wv: -1, xv: -1, y: null, near: false, item: null };
  }
  // too much for this board? In one column that is height; in two columns the overflow turns up as extra columns to the right.
  let twoCol = false;
  const over = f => f.scrollHeight > f.clientHeight + 1 || (twoCol && f.scrollWidth > f.clientWidth + 1);
  function para(sent) { const p = el('p', 'd'); sent.forEach(s => addSent(p, s)); return p; }
  function addSent(p, s) { if (p.childNodes.length) p.appendChild(document.createTextNode(' ')); p.appendChild(words(el('span', 's'), s)); }
  function dropSent(p) { p.removeChild(p.lastChild); if (p.lastChild && p.lastChild.nodeType === 3) p.removeChild(p.lastChild); }

  // Deal a group's blocks onto as many boards as they need.
  // The board on which a course begins keeps room at its foot for that course's sketch, so the text gives way to it
  // and runs on to the next board instead of crowding the drawing out.
  function paginate(g) {
    const out = [], q = g.blocks.slice(); let cur = newBoard(g, false), placed = [];
    const node = b => b.node || (b.node = para(b.sent));
    const room = el('div', 'doodle'); room.style.height = (twoCol ? 150 : 122) + 'px';
    const plain = over, over2 = f => { if (!placed.some(k => k.keep && k.it)) return plain(f); f.appendChild(room); const r = plain(f); f.removeChild(room); return r; };
    const close = () => { const l = placed[placed.length - 1]; cur.item = l && l.it !== undefined ? l.it : (g.items && g.items.length === 1 ? g.items[0] : null); out.push(cur); };
    let guard = 0;
    while (q.length && guard++ < 600) {
      const b = q[0]; cur.flow.appendChild(node(b));
      if (!over2(cur.flow)) { placed.push(q.shift()); continue; }
      cur.flow.removeChild(b.node);
      if (b.sent && b.sent.length > 1) {                 // a paragraph: write as many sentences as fit, carry the rest
        const p = el('p', 'd'); cur.flow.appendChild(p); let n = 0;
        while (n < b.sent.length) { addSent(p, b.sent[n]); if (over2(cur.flow)) { dropSent(p); break; } n++; }
        if (n === 0 && !placed.length) { addSent(p, b.sent[0]); n = 1; }
        if (n > 0) { placed.push({ node: p, it: b.it }); if (n === b.sent.length) q.shift(); else q[0] = { sent: b.sent.slice(n), it: b.it }; }
        else cur.flow.removeChild(p);
        if (n === b.sent.length) continue;
      } else if (!placed.length) { cur.flow.appendChild(b.node); placed.push(q.shift()); }   // bigger than a board: let it be
      // headings do not stay behind alone at the foot of a board
      const carry = []; while (placed.length > 1 && placed[placed.length - 1].keep) { const k = placed.pop(); cur.flow.removeChild(k.node); carry.unshift(k); }
      q.unshift(...carry);
      close(); cur = newBoard(g, true); placed = [];
    }
    close(); return out;
  }

  // ---------- the sketches: each board gets what belongs to it ----------
  let drawnKinds = {}, colW = 300;
  // what a whole group shares, as if it were one course: the head board of the Academy gets its modules, an online academy its screen
  const groupAsCourse = g => { const o = { name: g.title }; ['location', 'online', 'modules', 'credits', 'level', 'sketch'].forEach(k => { const v = shared(g.items, k); if (v !== undefined) o[k] = v; }); return o; };
  function candidates(b) {
    const g = b.g;
    if (g.id === 'start') return [{ kind: 'hall', opts: {} }, { kind: 'chain', opts: { n: 3 } }];
    if (g.id === 'end') return [{ kind: 'chain', opts: { next: true, n: 4 } }, { kind: 'chain', opts: { next: true, n: 3 } }];
    const own = Doo.plan(b.item || groupAsCourse(g), R, drawnKinds);
    return b.item && g.items.length > 1 ? own.concat(Doo.plan(groupAsCourse(g), R, drawnKinds)) : own;
  }
  // second = the smaller sketch under the first: it must be of another sort (a city next to a topic, never two views of one city),
  // and a whole scene is only worth adding there if it gets room to be read.
  function addSketch(b, cands, maxH, second) {
    const g = b.g; g.drawn = g.drawn || {}; g.cats = g.cats || new Map();
    const who = b.item || g, cats = g.cats.get(who) || new Set(); g.cats.set(who, cats);
    for (let pass = 0; pass < (second ? 1 : 2); pass++) for (const c of cands) {
      const key = c.kind + (c.opts.next ? c.opts.n : ''); if (g.drawn[key] || (g.drawn[c.kind] && !c.opts.next)) continue;
      if (!pass && c.cat === 'city' && cats.has('city')) continue;        // one view of the city per course, unless nothing else is left
      if (second && (c.cat === b.cat || (c.kind === 'chain' && drawnKinds.chain >= 2))) continue;   // and the chain of blocks is not handed out as filler
      const lo = Math.max(Doo.min(c.kind), second && c.cat === 'city' ? (twoCol ? 124 : 104) : 0), d = el('div', 'doodle'); d.style.height = lo + 'px'; b.flow.appendChild(d);
      if (over(b.flow)) { b.flow.removeChild(d); continue; }            // not even at its smallest: try the next idea
      const svg = Doo.make(c.kind, R, c.opts), ar = svg._ar; d.appendChild(svg);
      if (lo * ar > colW + 2) { b.flow.removeChild(d); continue; }       // too wide for this column even at its smallest
      let h = Math.max(lo, Math.min(maxH, Doo.max(c.kind), colW / ar)), ok = false;
      for (let n = 0; n < 24; n++) { d.style.height = Math.round(h) + 'px'; svg.style.width = Math.round(h * ar) + 'px'; if (!over(b.flow)) { ok = true; break; } if (h <= lo) break; h = Math.max(lo, h - 18); }
      if (!ok) { b.flow.removeChild(d); continue; }
      // a place name is kept only where it is big enough to read
      const k = Math.round(h) / (svg.viewBox.baseVal.height || 160);
      svg.querySelectorAll('text.cap').forEach(t => { if (+t.getAttribute('font-size') * k < 14.5) t.remove(); });
      d.classList.add(second ? b.side : (b.side = R() > .5 ? 'left' : 'right'));
      g.drawn[key] = g.drawn[c.kind] = 1; drawnKinds[c.kind] = (drawnKinds[c.kind] || 0) + 1; if (c.cat) cats.add(c.cat); if (!second) b.cat = c.cat;
      return Math.round(h);
    }
    return 0;
  }

  // ---------- build everything ----------
  let B = [], G = [], P = [], HOLD = [], T = 600, bayH = 600, VH = 800, maxScroll = 0, layoutW = 0, layoutH = 0, bayTop = 58;
  // The viewport, measured once. The hall is 100lvh tall and the bay is sized from the small viewport in CSS,
  // so nothing here changes when a phone's toolbar slides away mid-scroll.
  function measure() {
    const probe = el('div'); probe.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100vh;height:100lvh;visibility:hidden;pointer-events:none'; document.body.appendChild(probe);
    VH = probe.offsetHeight || innerHeight; probe.remove();
    bayH = bay.clientHeight || (innerHeight - 120); bayTop = $('#beam').offsetHeight; dW = bay.clientWidth; dH = bayH;
  }
  function build() {
    boardsEl.textContent = ''; B = []; R = mulberry(seed); drawnKinds = {};
    const was = root.style.getPropertyValue('--slate').trim(); const slate = pick(SLATES.filter(x => x.a !== was)); root.style.setProperty('--slate', slate.a); root.style.setProperty('--slate2', slate.b);
    setupChalks();
    G = groups();
    const all = [{ id: 'start', title: 'Teaching', cont: 'Teaching', blocks: titleBlocks(G) }].concat(G.map(g => (g.blocks = courseBlocks(g), g)), [{ id: 'end', title: 'The last board', blocks: endBlocks() }]);
    const W = wide(); twoCol = W; measure(); layoutW = innerWidth; layoutH = bayH;
    if (CALM) {
      all.forEach(g => {
        const b = newBoard(g, false); g.blocks.forEach(k => b.flow.appendChild(k.node || para(k.sent)));
        // one sketch per course in the group, side by side
        const row = el('div', 'doodles'); g.drawn = {};
        (g.items && g.items.length > 1 ? g.items : [null]).forEach(it => {
          b.item = it || (g.items && g.items[0]) || null; const c = candidates(b).find(x => !g.drawn[x.kind]); if (!c) return;
          const d = el('div', 'doodle'), svg = Doo.make(c.kind, R, c.opts); d.style.height = '132px'; svg.style.width = Math.round(132 * svg._ar) + 'px'; d.appendChild(svg); row.appendChild(d); g.drawn[c.kind] = 1; drawnKinds[c.kind] = (drawnKinds[c.kind] || 0) + 1;
        });
        b.flow.appendChild(row); b.el.id = g.id; B.push(b);
      });
      number(); return;
    }
    const short = W && matchMedia('(max-height: 780px)').matches;
    const fh = bayH - 9 - (W ? 18 + (short ? 24 + 34 : 34 + 44) : 12 + 16 + 28); root.style.setProperty('--fh', fh + 'px');
    all.forEach(g => {
      const bs = paginate(g); bs[0].el.id = g.id;
      bs.forEach((b, i) => {
        colW = W ? Math.max(200, (b.flow.clientWidth - 64) / 2) : b.flow.clientWidth;
        const sparse = b.flow.querySelectorAll('.w').length < 70;
        // the first sketch is the one that says where or what; if the board still has room, a second, smaller one sits under it
        const cands = candidates(b);
        const h1 = addSketch(b, cands, W ? (sparse ? 232 : 210) : (sparse ? 176 : 150), false);
        if (h1 && b.item) addSketch(b, cands, W ? 190 : 130, true);
        B.push(b);
      });
    });
    number(); timeline();
  }

  // ---------- the order the chalk reaches things ----------
  // Every board keeps a list of what the write head reveals and at which point (k) of its travel; the frame loop
  // writes a style only on the few things whose state changed, so no board-wide variable is touched while scrolling.
  //   t 0: fade in (words, list rows, sketch labels)   t 1: wipe in from the left (heading words)
  //   t 2: underline grows (links)                      t 3: stroke draws (sketches, the title's underline)
  function number() {
    B.forEach((b, i) => {
      b.el.style.zIndex = i + 1; b.slate.querySelector('.bno').textContent = (i + 1) + ' / ' + B.length;
      const els = b.flow.querySelectorAll('.w, .in'), n = els.length || 1, at = new Map(), items = [];
      b.nw = b.flow.querySelectorAll('.w').length;
      els.forEach((e, k) => { const isW = e.classList.contains('w'), wipe = isW && !!e.closest('.wipe'); at.set(e, k / n); items.push({ el: e, k: k / n, r: wipe ? 1 / 9 : isW ? 1 / 16 : 1 / 10, t: wipe ? 1 : 0, v: -1 }); });
      // a link is underlined once its last word is written
      b.flow.querySelectorAll('h2 a, h3 a, .inst a').forEach(a => { const ws = a.querySelectorAll('.w'), last = ws[ws.length - 1]; if (last) items.push({ el: a, k: at.get(last), r: 1 / 12, t: 2, v: -1 }); });
      const u = b.flow.querySelector('h1 svg.ul path'); if (u) items.push({ el: u, k: .12, r: .25, t: 3, v: -1 });
      // sketches: stroke after stroke through the second half of the writing; two sketches on one board take turns
      const svgs = b.flow.querySelectorAll('svg.dd');
      svgs.forEach((svg, si) => {
        const ch = svg.children, m = ch.length, from = .42 + si * (.5 / svgs.length), len = .5 / svgs.length, r = Math.max(2.5 / m, .02) * len;
        for (let j = 0; j < m; j++) items.push({ el: ch[j], k: from + (j / m) * (len - r), r, t: ch[j].tagName === 'text' ? 0 : 3, v: -1 });
      });
      b.items = items; b.wv = -1; b.xv = -1;
      if (!CALM) write(b, 0);
    });
  }
  function write(b, w) {
    const it = b.items;
    for (let i = 0; i < it.length; i++) {
      const o = it[i]; let v = (w - o.k) / o.r; v = v <= 0 ? 0 : v >= 1 ? 1 : Math.round(v * 40) / 40;
      if (v === o.v) continue; o.v = v; const s = o.el.style;
      if (o.t === 0) s.opacity = v;
      else if (o.t === 1) s.clipPath = v === 1 ? 'none' : `inset(-10% ${((1 - v) * 100).toFixed(1)}% -18% -4%)`;
      else if (o.t === 2) s.setProperty('--u', v);
      else s.strokeDashoffset = 1 - v;
    }
  }
  function timeline() {
    T = clamp(bayH * .8, 430, 700); P = []; HOLD = []; let y = 0;
    B.forEach((b, i) => { HOLD[i] = bayH * (.3 + .55 * clamp(b.nw / 130)); P[i] = i ? y + T : 0; y = P[i] + HOLD[i]; });
    // the first board lets go early: one screen of scrolling (which is what the Scroll cue's click gives) brings the second board down
    if (B.length > 1) { HOLD[0] = clamp(VH * .92 - T, 110, HOLD[0]); y = HOLD[0]; for (let i = 1; i < B.length; i++) { P[i] = y + T; y = P[i] + HOLD[i]; } }
    maxScroll = Math.round(P[P.length - 1] + HOLD[HOLD.length - 1] * .62);
    track.style.height = (maxScroll + VH) + 'px';
    sizeDust();
  }

  // ---------- the tray ----------
  let tray = [];
  function setupChalks() {
    const box = $('#chalks'); box.textContent = '';
    const cols = COLOURS.slice().sort(() => R() - .5).slice(0, 3); tray = [WHITE].concat(cols); const inHand = cols[0];
    tray.forEach((c, i) => {
      const b = el('button', 'stick'); b.type = 'button'; b.setAttribute('aria-label', c.n + ' chalk'); b.setAttribute('aria-pressed', c === inHand ? 'true' : 'false'); b.title = c.n + ' chalk';
      const s = el('i'); b.style.setProperty('--c', c.c); b.style.setProperty('--r', (R() * 24 - 12).toFixed(0) + 'deg'); b.appendChild(s);
      b.addEventListener('click', () => { box.querySelectorAll('.stick').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); setChalk(c.c); puff(b.getBoundingClientRect().left + 14, null, 8, c.c); });
      box.appendChild(b);
    });
    setChalk(inHand.c);
  }
  function setChalk(c) {
    chalk = c; root.style.setProperty('--chalk', c);
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32'><g transform='rotate(-45 16 16)'><rect x='12' y='0' width='8' height='27' rx='2' fill='${c}' stroke='%23000' stroke-opacity='.45'/><rect x='12' y='24' width='8' height='4' rx='1.5' fill='%23fff' fill-opacity='.7'/></g></svg>`;
    root.style.setProperty('--cur', `url("data:image/svg+xml,${svg.replace(/#/g, '%23')}") 5 27, crosshair`);
  }

  // ---------- grain for the slate, made once ----------
  (function grain() {
    try {
      const c = document.createElement('canvas'), n = 110; c.width = c.height = n; const x = c.getContext('2d'), im = x.createImageData(n, n);
      for (let i = 0; i < n * n; i++) { const v = Math.random(); im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = v > .9 ? 22 : v > .6 ? 7 : 0; }
      x.putImageData(im, 0, 0); root.style.setProperty('--grain', `url(${c.toDataURL()})`);
    } catch (e) { }
  })();

  // ---------- chalk dust ----------
  // The canvas is sized when the boards are laid out (load, a width change), never during a scroll.
  const dctx = dustCv.getContext('2d'); let parts = [], dpr = 1, dW = 0, dH = 0;
  function sizeDust() { dpr = Math.min(devicePixelRatio || 1, 1.5); const w = Math.round(dW * dpr), h = Math.round(dH * dpr); if (dustCv.width !== w || dustCv.height !== h) { dustCv.width = w; dustCv.height = h; } }
  function puff(x, y, n, col, spread = 26) {
    if (CALM) return; if (y == null) y = dH - 6;
    for (let i = 0; i < n && parts.length < 260; i++) parts.push({ x: x + (Math.random() - .5) * spread, y: y - Math.random() * 6, vx: (Math.random() - .5) * .9, vy: -Math.random() * 1.1 - .1, r: .6 + Math.random() * 1.5, a: .5 + Math.random() * .4, c: col || '#f2efe7' });
    kick();
  }
  function stepDust(f) {
    dctx.setTransform(dpr, 0, 0, dpr, 0, 0); dctx.clearRect(0, 0, dW, dH);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.vy += .045 * f; p.vx *= Math.pow(.985, f); p.x += p.vx * f; p.y += p.vy * f; p.a -= .008 * f;
      if (p.a <= 0 || p.y > dH + 4) { parts.splice(i, 1); continue; }
      dctx.globalAlpha = p.a; dctx.fillStyle = p.c; dctx.fillRect(p.x, p.y, p.r, p.r);
    }
    dctx.globalAlpha = 1;
  }

  // ---------- the loop ----------
  let cur = 0, raf = 0, lastT = 0, scrolledAt = 0, introT0 = 0, intro = CALM ? 1 : 0, vel = 0, lastIdx = -1, lastTop = -9;
  let shX = 0, shY = 0, shTX = 0, shTY = 0, pointerAt = -1e6, cwLv = '', cwRv = '';
  const easeIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const easeBack = t => { const c1 = .9, c3 = c1 + 1, u = t - 1; return 1 + c3 * u * u * u + c1 * u * u; };
  function render(sy) {
    const n = B.length; let idx = 0, top = 0, downL = 0, downR = 0;
    for (let i = 0; i < n; i++) {
      const b = B[i];
      const pin = i === 0 ? 1 : clamp((sy - (P[i] - T) - .2 * T) / (.8 * T));
      const pout = i === n - 1 ? 0 : clamp((sy - (P[i + 1] - T)) / (.8 * T));
      const on = pin > 0 && pout < 1;
      if (pin >= .5) idx = i; if (pin > 0) top = i;
      if (!on) { if (b.y !== 'off') { b.y = 'off'; b.el.style.transform = ''; b.down = pin >= 1; } continue; }
      const y = -(1 - easeBack(pin)) * 108 - easeIO(pout) * 108, ys = y.toFixed(2);
      if (ys !== b.y) { b.y = ys; b.el.style.transform = `translate3d(0,${ys}%,0)`; }
      const w = (i === 0 ? intro : clamp((sy - (P[i] - .72 * T)) / (.72 * T + HOLD[i] * .45))) * 1.1;
      if (w !== b.wv) { b.wv = w; write(b, w); }
      const x = Math.round(pout * 100) / 100;
      if (x !== b.xv) { b.xv = x; b.smear.style.opacity = x; b.flow.style.opacity = 1 - x * .6; }
      // the thud when a board comes to rest: dust off its bottom edge (not while a long jump is flying past)
      if (pin >= 1 && !b.down) { b.down = true; if (vel > 0 && vel < 260) puff(dW / 2, dH - 10, clamp(14 + vel * 1.2, 14, 60), null, dW * .86); }
      else if (pin < .92) b.down = false;
      const down = easeIO(pin) * (1 - easeIO(pout)); if (i % 2) downR = Math.max(downR, down); else downL = Math.max(downL, down);
    }
    // only the boards around the one in view are kept as layers; the rest wait above the beam as plain, unpainted boxes
    if (top !== lastTop) { lastTop = top; for (let i = 0; i < n; i++) { const near = Math.abs(i - top) <= 1; if (near !== B[i].near) { B[i].near = near; B[i].el.classList.toggle('near', near); } } }
    if (cwL) {
      const room = Math.max(60, dH - 110), a = (16 + room * (1 - downL)).toFixed(1), c = (16 + room * (1 - downR)).toFixed(1);
      if (a !== cwLv) { cwLv = a; cwL.style.transform = `translate3d(0,${a}px,0)`; } if (c !== cwRv) { cwRv = c; cwR.style.transform = `translate3d(0,${c}px,0)`; }
    }
    if (idx !== lastIdx) { lastIdx = idx; if (countEl) countEl.textContent = 'Board ' + (idx + 1) + ' of ' + n; }
  }
  function tick(now) {
    raf = 0; let busy = false;
    const dt = lastT ? clamp(now - lastT, 1, 64) : 16.7; lastT = now;
    const target = clamp(window.scrollY, 0, maxScroll);       // clamped: iOS lets scrollY run past both ends
    if (COARSE) { vel = target - cur; cur = target; }          // the finger (and its momentum) is the animation; no chasing
    else { const d = target - cur; vel = d; if (Math.abs(d) > .4) { cur += d * (1 - Math.exp(-dt / 90)); busy = true; } else cur = target; }
    if (now - scrolledAt < 160) busy = true;
    if (intro < 1) { if (!introT0) introT0 = now; intro = clamp((now - introT0) / 1700); busy = true; }
    render(cur);
    // light on the slate: follows the pointer, or drifts with the scroll when there is none
    if (now - pointerAt > 2500) { shTX = dW * (.5 + .34 * Math.sin(cur / 430)); shTY = dH * (.34 + .2 * Math.cos(cur / 610)); }
    const sx = shTX - shX, sy2 = shTY - shY; if (Math.abs(sx) + Math.abs(sy2) > .6) { const k = 1 - Math.exp(-dt / 130); shX += sx * k; shY += sy2 * k; sheen.style.transform = `translate3d(${shX.toFixed(1)}px,${shY.toFixed(1)}px,0)`; busy = true; }
    if (parts.length) { stepDust(dt / 16.7); busy = true; dustDirty = true; } else if (dustDirty) { dctx.setTransform(1, 0, 0, 1, 0, 0); dctx.clearRect(0, 0, dustCv.width, dustCv.height); dustDirty = false; }
    if (busy && !document.hidden) raf = requestAnimationFrame(tick); else lastT = 0;
  }
  let dustDirty = false;
  function kick() { if (!raf && !CALM) raf = requestAnimationFrame(tick); }

  // ---------- getting around ----------
  const flash = () => { const w = $('#wipe'); w.classList.remove('go'); void w.offsetWidth; w.classList.add('go'); };
  const restY = i => i ? Math.min(maxScroll, Math.round(P[i] + HOLD[i] * .62)) : 0;
  // jump = be there now (keyboard focus, after a rebuild); otherwise the page scrolls there and the boards go by on the way
  function goTo(i, jump) {
    if (CALM) { B[i] && B[i].el.scrollIntoView(); return; }
    const y = restY(i);
    if (jump) { window.scrollTo(0, y); cur = y; } else window.scrollTo({ top: y, behavior: 'smooth' });
    kick();
  }
  const firstOf = id => B.findIndex(b => b.g.id === id && !b.cont);
  function fromHash(jump) { let id = ''; try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) { } if (!id) return; const i = firstOf(id); if (i >= 0) goTo(i, jump); }
  addEventListener('hashchange', () => fromHash(false));
  boardsEl.addEventListener('click', e => {
    const a = e.target.closest('a'); if (a && a.closest('.idx')) { const id = a.getAttribute('href').slice(1), i = firstOf(id); if (i >= 0 && !CALM) { e.preventDefault(); try { history.replaceState(null, '', '#' + id); } catch (err) { } goTo(i); } return; }
    if (a && a.closest('.lk')) { a.classList.add('on-ul'); return; }
    const m = e.target.closest('.mods button'); if (m) { const on = m.getAttribute('aria-pressed') !== 'true'; m.setAttribute('aria-pressed', on); if (on) { const r = m.getBoundingClientRect(); puff(r.left + 60, r.bottom - bayTop, 6, chalk); } }
  });
  // keyboard: when focus lands on a board that is up in the beam, pull it down
  boardsEl.addEventListener('focusin', e => { if (CALM) return; const be = e.target.closest('.board'), i = B.findIndex(b => b.el === be); if (i < 0) return; const y = window.scrollY; if (y < P[i] - 4 || (i < B.length - 1 && y > P[i + 1] - T + 4)) goTo(i, true); });

  // ---------- drawing on the boards ----------
  let draw = null, drawMode = false, marks = false, putDown = 0, noteT = 0;
  const eraser = $('#eraser'), pickBtn = $('#pick');
  function say(t) { note.textContent = t; note.classList.toggle('up', !!document.querySelector('.cue:not(.cue-gone)')); note.hidden = false; clearTimeout(noteT); noteT = setTimeout(() => { note.hidden = true; }, 4200); }
  function canvasFor(b) {
    if (b.cv) return b.cv; const c = document.createElement('canvas'), k = Math.min(devicePixelRatio || 1, 2);
    c.className = 'mine'; c.width = Math.round(b.slate.clientWidth * k); c.height = Math.round(b.slate.clientHeight * k); c.setAttribute('aria-hidden', 'true');
    b.slate.insertBefore(c, b.smear); b.cv = c; b.cx = c.getContext('2d'); b.cx.scale(k, k); b.cx.lineCap = 'round'; return c;
  }
  function chalkLine(x, a, b, c, d) {
    x.strokeStyle = chalk;
    for (let k = 0; k < 3; k++) { x.globalAlpha = .3 + Math.random() * .35; x.lineWidth = 1.4 + Math.random() * 2.6; const o = (Math.random() - .5) * 2.6, p = (Math.random() - .5) * 2.6; x.beginPath(); x.moveTo(a + o, b + p); x.lineTo(c + o, d + p); x.stroke(); }
    x.globalCompositeOperation = 'destination-out'; x.globalAlpha = .9;
    for (let k = 0, n = 2 + Math.hypot(c - a, d - b) / 3; k < n; k++) { const t = Math.random(); x.fillRect(a + (c - a) * t + (Math.random() - .5) * 5, b + (d - b) * t + (Math.random() - .5) * 5, 1.1, 1.1); }
    x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
  }
  boardsEl.addEventListener('pointerdown', e => {
    if (CALM || e.button || e.target.closest('a,button')) return;
    if (e.pointerType === 'touch' && !drawMode) return;
    const be = e.target.closest('.board'), b = B.find(o => o.el === be); if (!b) return;
    canvasFor(b); const r = b.slate.getBoundingClientRect();
    draw = { b, id: e.pointerId, r, x: e.clientX - r.left, y: e.clientY - r.top, moved: false };
    try { boardsEl.setPointerCapture(e.pointerId); } catch (err) { }
    document.body.classList.add('drawing'); if (e.pointerType !== 'touch') e.preventDefault();
  });
  boardsEl.addEventListener('pointermove', e => {
    if (!draw || e.pointerId !== draw.id) return;
    const x = e.clientX - draw.r.left, y = e.clientY - draw.r.top, d = Math.hypot(x - draw.x, y - draw.y); if (d < 1.5) return;
    chalkLine(draw.b.cx, draw.x, draw.y, x, y); draw.x = x; draw.y = y; draw.moved = true;
    if (!marks) { marks = true; eraser.disabled = false; }
    if (Math.random() < .25) puff(e.clientX, e.clientY - bayTop, 1, chalk, 4);
    if (drawMode) { clearTimeout(putDown); putDown = setTimeout(() => setDraw(false), 25000); }
  });
  const endDraw = e => { if (!draw || (e && e.pointerId !== draw.id)) return; draw = null; document.body.classList.remove('drawing'); };
  boardsEl.addEventListener('pointerup', endDraw); boardsEl.addEventListener('pointercancel', endDraw);
  function wipeMarks() { B.forEach(b => { if (b.cv) { b.cv.remove(); b.cv = b.cx = null; } }); marks = false; eraser.disabled = true; }
  eraser.addEventListener('click', () => { flash(); wipeMarks(); puff(dW / 2, dH * .5, 40, null, dW * .8); });
  function setDraw(on) {
    drawMode = on; root.classList.toggle('chalk-in-hand', on); pickBtn.setAttribute('aria-pressed', on); pickBtn.firstElementChild.innerHTML = on ? 'Put the<br>chalk down' : 'Pick up<br>the chalk';
    clearTimeout(putDown); if (on) { putDown = setTimeout(() => setDraw(false), 25000); say('Chalk in hand. Drag on the board to draw. Put it down to scroll again.'); } else note.hidden = true;
  }
  pickBtn.addEventListener('click', () => setDraw(!drawMode));

  // ---------- clean boards: a new visit without leaving ----------
  // lay everything out again and come back to the same course
  function rebuild() {
    const gid = B[Math.max(0, lastIdx)] ? B[Math.max(0, lastIdx)].g.id : 'start';
    wipeMarks(); build(); if (CALM) return;
    const y = restY(Math.max(0, firstOf(gid))); window.scrollTo(0, y); cur = y; intro = 1; lastIdx = -1; lastTop = -9; render(cur); kick();
  }
  function clean() {
    seed = (Math.random() * 2147483647) | 0; setDraw(false); flash();
    setTimeout(() => { rebuild(); if (!CALM) puff(dW / 2, dH * .4, 46, null, dW * .9); say('Clean boards: ' + slateName() + ', new chalk, new sketches.'); }, 260);
  }
  const slateName = () => { const a = root.style.getPropertyValue('--slate').trim(); const s = SLATES.find(x => x.a === a); return s ? s.n : 'slate'; };
  $('#clean').addEventListener('click', clean);
  addEventListener('keydown', e => { if ((e.key === 'c' || e.key === 'C') && !e.metaKey && !e.ctrlKey && !e.altKey && !/input|textarea/i.test((e.target.tagName || ''))) clean(); });

  // ---------- events ----------
  addEventListener('scroll', () => { scrolledAt = performance.now(); kick(); }, { passive: true });
  // the bay starts at the left edge, right under the beam, so pointer positions need no measuring
  addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; shTX = e.clientX; shTY = e.clientY - bayTop; pointerAt = performance.now(); kick(); }, { passive: true });
  addEventListener('touchmove', e => { const t = e.touches[0]; if (!t) return; shTX = t.clientX; shTY = t.clientY - bayTop; pointerAt = performance.now(); }, { passive: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
  // Resize: lay out again when the width changed (a turned phone, a dragged window). A height-only change is honoured
  // on a desktop; on a touch screen it is the browser's toolbar moving, and nothing may move under the scroll.
  let rz = 0;
  addEventListener('resize', () => {
    clearTimeout(rz); rz = setTimeout(() => {
      if (CALM) return;
      if (innerWidth !== layoutW || (!COARSE && Math.abs(bay.clientHeight - layoutH) > 2)) rebuild();
    }, 180);
  });

  // a small handle for tests and for anyone poking at the page from the console
  window.Boards = { go: i => goTo(clamp(i, 0, B.length - 1), true), count: () => B.length, clean, sketches: () => B.map(b => [].map.call(b.flow.querySelectorAll('svg.dd'), s => s.dataset.kind)) };

  // ---------- start: lay the boards out once the chalk faces are in, so the measuring is right ----------
  function start() { build(); if (!CALM) { cur = clamp(window.scrollY, 0, maxScroll); shX = shTX = dW * .6; shY = shTY = dH * .3; render(cur); if (location.hash) fromHash(true); kick(); } else if (location.hash) fromHash(true); }
  let started = false, late = false; const go = () => { if (started) return; started = true; start(); };
  if (document.fonts && document.fonts.load) {
    const faces = Promise.all(['400 30px Fred', '400 20px Bell', '400 16px Karla', '600 16px Karla', '500 12px TapeMono'].map(f => document.fonts.load(f)));
    faces.then(go, go); setTimeout(() => { if (!started) { late = true; go(); } }, 2500);
    // if the faces arrived after the boards were laid out with stand-in letters, lay them out once more, but only while the visitor is still at the top
    faces.then(() => { if (late && window.scrollY < 4) rebuild(); }, () => { });
  } else go();
})();
