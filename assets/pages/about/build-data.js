// Teardown: turns the site's YAML into window.ABOUT, the one object teardown.js reads.
//
// about.html hands over the raw data through Jekyll:
//   window.SITE_DATA = { about: _data/index/about.yml, skills: _data/index/skills.yml, services: _data/services.yml, owner: { name, job } from _config.yml }
//   window.PAGE      = { assets: this folder's address, site: the site's base address ("" at the root) }
//   window.ABOUT_IMG = img-manifest.js: portrait path in the YAML -> its optimised copy and printed plates in img/
//
// What ends up in window.ABOUT:
//   owner      name and tagline            from _config.yml (owner.name, owner.job)
//   skills     the bench meters            from skills.yml
//   everything else (lede, plates, story, next, highlights, groups, contact, code, portrait)   from about.yml
// Every field is optional: a missing one is left out and the page copes.
(function (root) {
  'use strict';
  var RAW = root.SITE_DATA || {}, PAGE = root.PAGE || {}, IMG = root.ABOUT_IMG || {};
  var BASE = String(PAGE.site || '').replace(/\/+$/, ''), ASSETS = String(PAGE.assets || '');

  // a site path ("/career/") or a full shayan.es address, through the site's base address
  var HOME = /^https?:\/\/(www\.)?shayan\.es(?=\/|$)/i;
  function sitePath(p) { return BASE + '/' + p.replace(/^\/+/, ''); }

  // ---- text: keep links and plain emphasis, drop everything else, never print raw tags ----
  var KEEP = { a: 1, i: 1, em: 1, b: 1, strong: 1, br: 1 };
  var NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', ndash: '\u2013', mdash: '\u2014', hellip: '\u2026', lsquo: '\u2018', rsquo: '\u2019', ldquo: '\u201c', rdquo: '\u201d', copy: '\u00a9', middot: '\u00b7', eacute: '\u00e9', times: '\u00d7', rarr: '\u2192', larr: '\u2190' };
  var box = null;
  function unescape(s) {
    if (s.indexOf('&') < 0) return s;
    if (root.document && root.document.createElement) {       // the browser knows every named character
      box = box || root.document.createElement('textarea'); box.innerHTML = s; return box.value;
    }
    return s.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z][a-z0-9]*);?/gi, function (m, n) {
      if (n.charAt(0) === '#') { var c = /^#x/i.test(n) ? parseInt(n.slice(2), 16) : parseInt(n.slice(1), 10); return c > 0 && c <= 0x10ffff ? String.fromCodePoint(c) : m; }
      return Object.prototype.hasOwnProperty.call(NAMED, n) ? NAMED[n] : m;
    });
  }
  function escText(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function escAttr(s) { return escText(s).replace(/"/g, '&quot;').replace(/'/g, '&#x27;'); }

  var TOKEN = /<!--[\s\S]*?-->|<[!?][^>]*>|<\/([a-zA-Z][^\s>\/]*)[^>]*>|<([a-zA-Z][^\s>\/]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  var ATTR = /([^\s=\/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  function attrsOf(s) {
    var a = {}, m; ATTR.lastIndex = 0;
    while ((m = ATTR.exec(s))) { var k = m[1].toLowerCase(); if (!(k in a)) a[k] = unescape(m[2] != null ? m[2] : m[3] != null ? m[3] : m[4] != null ? m[4] : ''); }
    return a;
  }

  function html(v) {
    if (v == null) return '';
    var src = String(v), out = [], open = [], at = 0, m;
    function text(d, raw) { if (d) out.push(escText(raw ? d : unescape(d))); }
    function start(tag, a) {
      if (tag === 'br') { out.push('<br>'); return; }
      if (!KEEP[tag] || (tag === 'i' && String(a['class'] || '').split(/\s+/).indexOf('fa') >= 0)) { open.push([tag, null]); return; }   // Font Awesome icons carry no words here
      if (tag === 'a') {
        var href = String(a.href || '').trim(), inside = false;
        if (href.charAt(0) === '/') { href = sitePath(href); inside = true; }
        else if (HOME.test(href)) { href = sitePath(href.replace(HOME, '')); inside = true; }
        else if (/^mailto:/.test(href)) inside = true;
        else if (!/^https?:\/\//.test(href)) { open.push([tag, null]); return; }
        out.push('<a href="' + escAttr(href) + '"' + (inside ? '' : ' target="_blank" rel="noopener"') + '>');
      } else out.push('<' + tag + '>');
      open.push([tag, tag]);
    }
    function end(tag) {
      if (tag === 'br' || !open.some(function (o) { return o[0] === tag; })) return;
      while (open.length) { var o = open.pop(); if (o[1]) out.push('</' + o[1] + '>'); if (o[0] === tag) break; }
    }
    TOKEN.lastIndex = 0;
    while ((m = TOKEN.exec(src))) {
      text(src.slice(at, m.index)); at = TOKEN.lastIndex;
      if (m[1]) end(m[1].toLowerCase());
      else if (m[2]) {
        var tag = m[2].toLowerCase(), rest = m[3] || '', selfClosed = /\/\s*$/.test(rest);
        if (selfClosed) { if (tag === 'br') out.push('<br>'); continue; }
        start(tag, attrsOf(rest));
        if (tag === 'script' || tag === 'style') {            // their insides are text, not markup
          var close = new RegExp('</' + tag + '\\b[^>]*>', 'i').exec(src.slice(at));
          var stop = close ? at + close.index : src.length;
          text(src.slice(at, stop), true); at = close ? stop + close[0].length : stop; TOKEN.lastIndex = at;
          if (close) end(tag);
        }
      }
    }
    text(src.slice(at));
    while (open.length) { var o = open.pop(); if (o[1]) out.push('</' + o[1] + '>'); }
    var s = out.join('');
    s = s.replace(/\s*\u2014\s*|\s+--\s+/g, ', ');            // the site's rule: no em dashes
    return s.replace(/[ \t\r\n]+/g, ' ').trim();
  }

  function plain(v) {
    if (v == null) return '';
    return html(v).replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
  }
  function asList(v) { return v == null ? [] : Array.isArray(v) ? v : [v]; }
  function isMap(v) { return v != null && typeof v === 'object' && !Array.isArray(v); }
  function empty(v) { return v == null || v === '' || (Array.isArray(v) && !v.length) || (isMap(v) && !Object.keys(v).length); }
  function put(d, k, v) { if (!empty(v)) d[k] = v; }

  var out = {};

  // name and tagline
  var owner = isMap(RAW.owner) ? RAW.owner : {}, o = {};
  put(o, 'name', plain(owner.name)); put(o, 'job', plain(owner.job)); put(out, 'owner', o);

  // skills
  var sk = RAW.skills || {}, skills = [];
  asList(isMap(sk) ? sk.skills : sk).forEach(function (s) {
    if (!isMap(s) || !s.name) return;
    var raw = s.score, score = typeof raw === 'number' ? raw : typeof raw === 'boolean' ? +raw : typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : NaN;
    if (!isFinite(score)) return;
    skills.push({ name: plain(s.name), score: score });
  });
  put(out, 'skills', skills);

  // the About YAML
  var ab = isMap(RAW.about) ? RAW.about : {};
  put(out, 'lede', html(ab.lede));
  put(out, 'plates', asList(ab.plates).filter(Boolean).map(plain));
  put(out, 'basePlate', plain(ab.base_plate));
  put(out, 'code', String(ab.code || '').split(/\s+/).filter(Boolean));

  var story = [];
  asList(ab.story).forEach(function (s) {
    if (typeof s === 'string') s = { text: s };
    if (!isMap(s)) return;
    var paras = asList(s.text).filter(Boolean).map(html);
    if (!paras.length) return;
    var e = { text: paras }; put(e, 'figure', plain(s.figure)); put(e, 'caption', plain(s.caption));
    story.push(e);
  });
  put(out, 'story', story);

  var nx = ab.next;
  if (typeof nx === 'string') nx = { text: nx };
  if (isMap(nx) && nx.text) { var n = { text: html(nx.text) }; put(n, 'label', plain(nx.label)); out.next = n; }

  var hl = [];
  asList(ab.highlights).forEach(function (h) {
    if (!isMap(h) || !(h.title || h.text)) return;
    var e = {}; put(e, 'years', plain(h.years)); put(e, 'title', html(h.title)); put(e, 'text', html(h.text));
    hl.push(e);
  });
  put(out, 'highlights', hl);

  var groups = [];
  asList(ab.groups).forEach(function (g) {
    if (!isMap(g)) return;
    var items = [];
    asList(g.items).forEach(function (it) {
      if (typeof it === 'string') it = { title: it };
      if (!isMap(it) || !(it.title || it.text)) return;
      var e = {}; put(e, 'title', html(it.title)); put(e, 'text', html(it.text)); items.push(e);
    });
    if (items.length) { var e = { items: items }; put(e, 'title', html(g.title)); groups.push(e); }
  });
  // one more group: what Shayan can be hired for, from _data/services.yml (name -> title, summary -> text),
  // closed by the line that says how to get in touch
  var sv = RAW.services;
  if (isMap(sv)) {
    var sitems = [];
    asList(sv.services).forEach(function (it) {
      if (!isMap(it) || !(it.name || it.summary)) return;
      var e = {}; put(e, 'title', html(it.name)); put(e, 'text', html(it.summary)); sitems.push(e);
    });
    if (sitems.length) {
      if (sv.contact_text) { var c2 = {}; put(c2, 'title', html('Get in touch')); put(c2, 'text', html(sv.contact_url ? '<a href="' + sv.contact_url + '">' + sv.contact_text + '</a>' : sv.contact_text)); sitems.push(c2); }
      var ge = { items: sitems }; put(ge, 'title', html(sv.title || 'Work with me')); groups.push(ge);
    }
  }
  put(out, 'groups', groups);

  var c = ab.contact;
  if (isMap(c)) {
    var e = {}; put(e, 'title', plain(c.title)); put(e, 'text', html(c.text)); put(e, 'button', plain(c.button));
    var link = String(c.link || '').trim();
    if (link.charAt(0) === '/') e.link = sitePath(link);
    else if (HOME.test(link)) e.link = sitePath(link.replace(HOME, ''));
    else if (/^https?:\/\//.test(link)) e.link = link;
    put(out, 'contact', e);
  }

  // the portrait: its optimised copy and printed plates if img-manifest.js lists the YAML path,
  // else the site's own file at that path (a new photograph shows at once, uncut, until the plates are made)
  var path = String(ab.portrait || '').trim(), made = isMap(IMG[path]) ? IMG[path] : null, pic = {};
  if (made && made.src) pic.src = ASSETS + 'img/' + made.src;
  pic.plates = made ? asList(made.plates).slice() : [];
  if (path.charAt(0) === '/') pic.fallback = sitePath(path);
  put(out, 'portrait', pic);

  root.ABOUT = out;
})(typeof window !== 'undefined' ? window : globalThis);
