// Teaching, "Boards": turns the site's own YAML into the list the boards are written from.
//
// teaching.html hands over _data/index/teaching.yml as it is:  window.SITE_DATA = { teaching: [...] }
// This file cleans it and defines window.TEACHING, which boards.js and doodles.js read.
//
// The page shows every entry of teaching.yml, in file order. To add a course, add it to the YAML: nothing in
// teaching.html or boards.js names a course. Only the fields the page shows are kept.
//
// Optional fields the page understands if a course has them (none is in the YAML today):
//   group:  "Some title"      courses that share it are written on one set of boards under that title
//   sketch: lisbon_bridge     (or a list) picks the board's chalk sketch by hand instead of from location / name
//
// The YAML's `upcoming` flag is left out on purpose. The page works "Upcoming" out itself (boards.js), from the
// term and the visitor's date, so a course stops being upcoming when its term begins even if nobody edits the flag.
(function () {
  'use strict';
  var src = (window.SITE_DATA && window.SITE_DATA.teaching) || [];
  if (!Array.isArray(src)) src = [];   // teaching.yml should be a list of courses

  var TEXT = ['name', 'role', 'institution', 'institution_website', 'location', 'flag', 'term', 'credits', 'level', 'descr', 'website', 'group'];
  // keep the page's field order steady
  var ORDER = ['name', 'role', 'institution', 'institution_website', 'location', 'flag', 'online', 'term', 'terms', 'year',
    'credits', 'level', 'descr', 'website', 'modules', 'links', 'media', 'group', 'sketch'];

  var isObj = function (v) { return v !== null && typeof v === 'object' && !Array.isArray(v); };
  // a value as trimmed text; nothing for a missing one (YAML reads a bare yes / no as true / false)
  function s(v) {
    if (v === null || v === undefined) return '';
    if (v === true) return 'True';
    if (v === false) return 'False';
    return String(v).trim();
  }
  // links / media: a list of {name, link}; anything else is dropped
  function pairs(v) {
    var out = [];
    (Array.isArray(v) ? v : []).forEach(function (m) {
      if (isObj(m) && s(m.name) && s(m.link)) out.push({ name: s(m.name), link: s(m.link) });
    });
    return out;
  }
  function strings(v) {
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') v = [v];
    return (Array.isArray(v) ? v : []).map(s).filter(Boolean);
  }

  var out = [];
  src.forEach(function (c) {
    if (!isObj(c) || !s(c.name)) return;   // no name: skipped
    var o = {};
    TEXT.forEach(function (k) { if (s(c[k])) o[k] = s(c[k]); });
    if (c.online === true) o.online = true;
    if (c.year !== null && c.year !== undefined && s(c.year)) {
      var y = s(c.year).slice(0, 4).trim();
      if (/^[+-]?\d+(_\d+)*$/.test(y)) o.year = parseInt(y.replace(/_/g, ''), 10);
    }
    ['terms', 'modules', 'sketch'].forEach(function (k) { var v = strings(c[k]); if (v.length) o[k] = v; });
    ['links', 'media'].forEach(function (k) { var v = pairs(c[k]); if (v.length) o[k] = v; });
    var course = {};
    ORDER.forEach(function (k) { if (k in o) course[k] = o[k]; });
    out.push(course);
  });

  window.TEACHING = out;
})();
