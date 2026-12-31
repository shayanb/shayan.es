// Builds window.CONNECT for the Connect page ("Switchboard") in the browser, from what the page file hands over
// in window.SITE_DATA. Nothing is typed in by hand here.
//
// Where each thing comes from:
//   channels  SITE_DATA.owner, the `owner:` block of _config.yml. A profile is listed only when its key holds a
//             value. So: to switch on Telegram, Reddit or Mastodon, fill in its key in _config.yml. Nothing else.
//   channels  also SITE_DATA.connect, the optional _data/index/connect.yml: a list of extra channels that have no
//             pattern here, each `- name: Signal` / `url: https://...` / `handle: "@me"` (handle is optional).
//             It is the "add an item to the YAML" way to get a brand-new jack on the board.
//   words     SITE_DATA.words and SITE_DATA.topics, the front matter of connect.html
//             (heading, subtitle, intro, note, and the subject choices under `topics:`).
// Missing fields never stop the page: what is missing is left out.
(() => {
'use strict';
const S = window.SITE_DATA || {};
const isMap = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const owner = isMap(S.owner) ? S.owner : {};

// a plain value as text; nothing for an empty key, a list or a block
function val(v) {
  if (v === null || v === undefined || typeof v === 'object') return '';
  if (typeof v === 'boolean') return v ? 'True' : 'False';
  return String(v).trim();
}
const words = v => val(v).replace(/\s+/g, ' ').trim();

// id, label, config key, URL pattern, how the handle is shown
const PATTERNS = [
  ['github', 'GitHub', 'github', 'https://github.com/{v}', '{v}'],
  ['linkedin', 'LinkedIn', 'linkedin', 'https://linkedin.com/in/{v}', '{v}'],
  ['x', 'X (Twitter)', 'twitter', 'https://x.com/{v}', '@{v}'],
  ['keybase', 'Keybase', 'keybase', 'https://keybase.io/{v}', '{v}'],
  ['instagram', 'Instagram', 'instagram', 'https://instagram.com/{v}', '@{v}'],
  ['medium', 'Medium', 'medium', 'https://medium.com/@{v}', '@{v}'],
  ['reddit', 'Reddit', 'reddit', 'https://reddit.com/u/{v}', 'u/{v}'],
  ['telegram', 'Telegram', 'telegram', 'https://t.me/{v}', '@{v}'],
  ['mastodon', 'Mastodon', 'mastodon', '{v}', '{v}'],
  ['stackoverflow', 'Stack Overflow', 'stackoverflow', 'https://stackoverflow.com/users/{v}/shayan', 'user {v}'],
  // _config.yml spells the key google_scholar; google-scholar is read too
  ['scholar', 'Google Scholar', 'google_scholar', 'https://scholar.google.com/citations?user={v}', '{v}'],
  ['orcid', 'ORCID', 'orcid', 'https://orcid.org/{v}', '{v}'],
  ['youtube', 'YouTube', 'youtube', 'https://youtube.com/@{v}', '@{v}'],
];
const fill = (pattern, v) => pattern.split('{v}').join(v);

const channels = [], seen = new Set();
function add(cid, label, handle, url) {
  const base = cid || 'line'; let n = 2;
  while (!cid || seen.has(cid)) { cid = base + '-' + n; n++; }
  seen.add(cid);
  channels.push({ id: cid, label, handle, url });
}

const email = val(owner.email);
if (email) add('email', 'Email', email, 'mailto:' + email);
for (const [cid, label, key, url, shown] of PATTERNS) {
  const v = val(owner[key]) || val(owner[key.replace(/_/g, '-')]);
  if (v) add(cid, label, fill(shown, v), fill(url, v));
}

// optional extra channels: _data/index/connect.yml (a list, or a mapping with a `channels:` list)
let extra = S.connect;
if (isMap(extra)) extra = extra.channels || [];
for (const it of Array.isArray(extra) ? extra : []) {
  if (!isMap(it)) continue;
  const name = val(it.name || it.title), url = val(it.url || it.link);
  if (!name || !/^(https?:\/\/|mailto:)/.test(url)) continue;            // a jack needs a name and a real link
  const handle = val(it.handle) || url.replace(/^(https?:\/\/(www\.)?|mailto:)/, '').replace(/\/+$/, '');
  add(name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''), name, handle, url);
}

const W = isMap(S.words) ? S.words : {};
const topics = (Array.isArray(S.topics) ? S.topics : [])
  .map(t => isMap(t) ? { value: val(t.value) || val(t.label), label: val(t.label) || val(t.value) } : { value: val(t), label: val(t) })
  .filter(t => t.label);

window.CONNECT = {
  title: words(W.title),
  subtitle: words(W.subtitle),
  intro: words(W.intro),
  note: words(W.note),
  email,
  channels,
  topics,
};
})();
