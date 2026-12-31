// Audits, "Stamps": turns the site's YAML into window.AUDITS, in the browser, for stamps.js.
// Nothing on the page is typed by hand: add an entry to _data/index/audits.yml (or cve.yml) and the page shows it.
// audits.html hands the YAML over as window.SITE_DATA (through Liquid's jsonify); this file sorts, counts and picks.
//
// What is read, and by which rule:
//   audits.yml    every entry. Fields: project, title, year ("2024/09" or "2024"), optional project-url, url (the report).
//   cve.yml       every entry. Fields: CVE, name, link, year.
//   careers.yml   the "From my record" lines: of every job, the first achievement that speaks of audits or
//                 security reviews (RECORD_RULE below). No names are listed here.
//   writings.yml  the line in invisible ink: the first writing whose title or description speaks of audits.
//   projects.yml  the security tools named in the endorsement on page 01: every project with `security_tool: true`.
//                 While no project has that field, the names in SECURITY_TOOLS below are matched against the file
//                 instead (a project that is renamed or removed drops out; `security_tool: false` takes one off).
'use strict';
(function (root) {
  var SRC = root.SITE_DATA || {};

  var SECURITY_TOOLS = ['Creed Web3 Risk Assessment Framework', 'Legions', 'Ethereum Smart Contract Security Best Practices', 'Smart Contract VulnDB'];
  // whole words only: audit, audited, auditing, audits, security review(s)
  var RECORD_RULE = /(^|[^\p{L}\p{N}_])(audit(ed|ing|s)?|security reviews?)(?![\p{L}\p{N}_])/iu;
  var MON = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  // A list of entries from one YAML file; a missing or empty file is an empty list.
  function load(name) {
    var data = SRC[name];
    if (!Array.isArray(data)) return [];
    return data.filter(function (x) { return x && typeof x === 'object' && !Array.isArray(x); });
  }

  function s(v) { return v === null || v === undefined ? '' : String(v).trim(); }

  function yearMonth(v) {
    var m = /^\s*(\d{4})(?:\D+(\d{1,2}))?/.exec(s(v));
    if (!m) return [0, 0];
    var mo = parseInt(m[2] || '0', 10);
    return [parseInt(m[1], 10), mo >= 1 && mo <= 12 ? mo : 0];
  }

  var audits = [];
  load('audits').forEach(function (a) {
    var project = s(a.project), title = s(a.title).replace(/\.+$/, '');
    var ym = yearMonth(a.year), y = ym[0], m = ym[1];
    if (!(project || title) || !y) return;                 // an audit without a name or a year is left out
    audits.push({ project: project || title, projectUrl: s(a['project-url']), title: project ? title : '',
      report: s(a.url), y: y, m: m, mon: MON[m] });
  });
  audits.sort(function (a, b) { return (b.y - a.y) || (b.m - a.m); });   // newest first; the file's order within a month

  var cves = load('cve').filter(function (c) { return s(c.CVE); }).map(function (c) {
    return { id: s(c.CVE), name: s(c.name), link: s(c.link), year: s(c.year) };
  });

  var record = [];
  load('careers').forEach(function (c) {
    var list = Array.isArray(c.achievements) ? c.achievements : [];
    var line = '';
    for (var i = 0; i < list.length; i++) { if (RECORD_RULE.test(s(list[i]))) { line = s(list[i]); break; } }
    if (line && s(c.name)) record.push({ org: s(c.name), link: s(c.link), role: s(c.job), date: s(c.date), line: line });
  });

  var hidden = null;
  load('writings').some(function (w) {
    if (s(w.descr) && RECORD_RULE.test(s(w.title) + ' ' + s(w.descr))) {
      hidden = { text: s(w.descr), title: s(w.title), url: s(w.url), year: s(w.year).slice(0, 4) };
      return true;
    }
    return false;
  });

  var projects = load('projects');
  var flagged = projects.some(function (p) { return p.security_tool === true; });   // the field, once any project has it
  var tools = [];
  projects.forEach(function (p) {
    var name = s(p.name), flag = p.security_tool, match = '';
    for (var i = 0; i < SECURITY_TOOLS.length; i++) {
      if (name.toLowerCase().indexOf(SECURITY_TOOLS[i].toLowerCase()) === 0) { match = SECURITY_TOOLS[i]; break; }
    }
    if (name && flag !== false && (flag === true || (!flagged && match))) {
      tools.push({ name: name, short: match || name.split(/\s+-\s+|\s+\(/)[0], year: s(p.year) });
    }
  });

  root.AUDITS = { audits: audits, cves: cves, record: record, hidden: hidden, tools: tools };
})(typeof window !== 'undefined' ? window : globalThis);
