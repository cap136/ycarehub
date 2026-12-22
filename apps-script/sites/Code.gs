/* Y Care Sites v1.0 (Dec 21 2026)
   One private Google Sheet + this script look after every location's site.
   - Coordinators sign in on their own site with a name and PIN and can change only that site.
   - This script publishes for them. The GitHub key stays here (Project Settings > Script properties > GH_TOKEN).
     It is never sent to a site, a coordinator or the sheet.
   - Pages the owner controls wait for approval. Everything else goes live right away.
   - Every change is kept with who, when, before and after, so the owner can undo it.

   First time: run setup(), then add GH_TOKEN in Script properties, then Deploy > Web app
   (Execute as: Me. Who has access: Anyone). No children's names or information belong here. */
/** @OnlyCurrentDoc  (Google permission covers this one sheet, not the rest of Drive) */

const TABS = {
  Sites: ['id', 'name', 'repo', 'url', 'status', 'added'],
  People: ['id', 'site', 'name', 'salt', 'pinHash', 'mustChange', 'status', 'epoch', 'lastSeen', 'added'],
  Changes: ['id', 'time', 'site', 'whoId', 'who', 'file', 'part', 'group', 'status', 'before', 'after', 'decidedAt', 'note'],
  Settings: ['key', 'value', 'what it does']
};
/* What a page or setting belongs to. "p:" = a page in data/pages.json, "s:" = a setting in data/site.js. */
const GROUPS = [
  { id: 'rules', name: 'Rules and requirements', match: ['^p:req'], shared: true },
  { id: 'lantpl', name: 'Lanyard cards: template for all sites', match: ['^s:lanyard\\.tpl$', '^p:lanyards$'], shared: true, basics: ['^s:lanyard\\.tpl$'] },
  { id: 'help', name: 'Help page', match: ['^p:help'], shared: true },
  { id: 'lansite', name: 'Lanyard cards: this location', match: ['^s:lanyard\\.'] },
  { id: 'home', name: 'Home page', match: ['^p:home$'] },
  { id: 'look', name: 'Header, tabs and colors', match: ['^p:_site$', '^s:design$', '^s:unitBg$'], basics: ['^s:design$', '^s:unitBg$'] },
  { id: 'cats', name: 'Categories and plans', match: ['^p:[ul]\\d', '^s:themes$', '^s:plans$'], basics: ['^s:themes$'] },
  { id: 'cal', name: 'Calendar', match: ['^p:calendar', '^s:calendar$'] },
  { id: 'vis', name: 'Visuals', match: ['^p:vis', '^s:visuals$'], basics: ['^p:vis-', '^s:visuals$'] },
  { id: 'shop', name: 'Shopping list', match: ['^p:shopping', '^s:shopping$'], basics: ['^s:shopping$'] },
  { id: 'train', name: 'Training', match: ['^p:training', '^s:training$'], basics: ['^s:training$'] },
  { id: 'conn', name: 'Connection', match: ['^p:connect', '^s:connect$'], basics: ['^s:connect$'] },
  { id: 'other', name: 'Everything else', match: ['.'] }
];
const SITE_KEYS = ['text', 'hide', 'order', 'design', 'unitBg', 'themes', 'plans', 'calendar', 'visuals', 'shopping', 'training', 'connect', 'lanyard.tpl', 'lanyard.sites', 'lanyard.squares'];
const DAY = 864e5;

function setup() {
  const ss = SpreadsheetApp.getActive();
  Object.keys(TABS).forEach(n => {
    let sh = ss.getSheetByName(n); if (!sh) sh = ss.insertSheet(n);
    if (sh.getLastRow() < 1) { sh.getRange(1, 1, 1, TABS[n].length).setValues([TABS[n]]).setFontWeight('bold'); sh.setFrozenRows(1); }
  });
  const S = settings_();
  if (!S.ownerCode) setSetting_('ownerCode', rand_(10), 'Your private code for the All sites tab. Change it here any time. Do not share it.');
  if (!S.ownerName) setSetting_('ownerName', 'Caitlin', 'The name shown on your own changes');
  if (!S.ownerEpoch) setSetting_('ownerEpoch', '1', 'Add 1 to sign yourself out on every device');
  if (!S.demo) setSetting_('demo', 'cap136/ycarehub', 'The main site that the basics are copied from');
  if (!('shared' in S)) setSetting_('shared', GROUPS.filter(g => g.shared).map(g => g.id).join(','), 'Pages you control (set these in the All sites tab)');
  if (!table_('Sites').length) append_('Sites', { id: 'lpycare', name: 'Lake Primary (LPYCare)', repo: 'cap136/LPYCare', url: 'https://cap136.github.io/LPYCare/', status: 'on', added: new Date().toISOString() });
  const P = PropertiesService.getScriptProperties();
  if (!P.getProperty('SECRET')) P.setProperty('SECRET', rand_(48));
  return 'Ready. Your owner code is in the Settings tab.';
}
/* Run this after adding GH_TOKEN. It only reads. */
function checkKey() {
  const r = table_('Sites').map(s => { try { readFile_(s.repo, 'data/pages.json'); return s.name + ': key works'; } catch (e) { return s.name + ': ' + e.message; } }).join('\n');
  Logger.log(r); return r;
}

function doGet() { return json_({ ok: true, msg: 'Y Care Sites is running.' }); }
function doPost(e) {
  let b = {}; try { b = JSON.parse(e.postData.contents); } catch (x) { return json_({ ok: false, error: 'Bad request' }); }
  try { return json_(handle_(b)); } catch (x) { return json_({ ok: false, error: String(x && x.message || x), signin: !!(x && x.signin) }); }
}

function handle_(b) {
  const a = String(b.action || '');
  if (a === 'login') return locked_(() => login_(b));
  if (a === 'ownerLogin') return locked_(() => ownerLogin_(b));
  const me = who_(b.token);
  if (a === 'changePin') return locked_(() => changePin_(me, b));
  if (me.mustChange) fail_('Pick your own PIN first.', true);
  const site = b.site ? site_(b.site) : null;
  if (site && !me.owner && me.site !== site.id) fail_('You can only change your own site.');
  if (a === 'get') { need_(site); return get_(me, site); }
  if (a === 'save') { need_(site); return locked_(() => save_(me, site, b.parts || [], b.pics || [])); }
  if (a === 'mine') { need_(site); return { ok: true, changes: changes_(site.id, 30).filter(c => me.owner || c.whoId === me.id) }; }
  if (!me.owner) fail_('Only the owner can do that.');
  if (a === 'load') return load_();
  if (a === 'changes') return { ok: true, changes: changes_(site ? site.id : '', 80, b.status) };
  const F = { decide: decide_, undo: undo_, addPerson: addPerson_, person: person_, addSite: addSite_, siteStatus: siteStatus_, setShared: setShared_, basics: basics_ };
  if (!F[a]) fail_('Unknown action');
  return locked_(() => F[a](me, b, site));
}

/* ---------- sign in ---------- */
function login_(b) {
  const st = site_(b.site), name = String(b.name || '').trim().toLowerCase(), key = 'f:' + st.id + ':' + name;
  tooMany_(key);
  const p = table_('People').find(x => x.site === st.id && x.name.trim().toLowerCase() === name);
  if (!p || p.status !== 'on' || hash_(p.salt, b.pin) !== p.pinHash) { miss_(key); fail_("That name and PIN don't match, or this sign-in is paused. Ask Caitlin if you need a new PIN."); }
  if (st.status !== 'on') fail_('Editing is paused for this site right now.');
  CacheService.getScriptCache().remove(key);
  update_('People', p.id, { lastSeen: new Date().toISOString() });
  return { ok: true, token: token_(p.id, p.epoch, 60), name: p.name, mustChange: isTrue_(p.mustChange) };
}
function ownerLogin_(b) {
  tooMany_('f:owner'); const S = settings_();
  if (!S.ownerCode || String(b.code || '').trim() !== S.ownerCode) { miss_('f:owner'); fail_("That code doesn't match the ownerCode in the Settings tab of your Y Care Sites sheet."); }
  return { ok: true, token: token_('owner', S.ownerEpoch, 60), name: S.ownerName };
}
function changePin_(me, b) {
  if (me.owner) fail_('Change your owner code in the Settings tab of the sheet.');
  const pin = String(b.pin || ''); if (!/^\d{6,10}$/.test(pin)) fail_('Use 6 to 10 numbers.');
  const p = table_('People').find(x => x.id === me.id); if (hash_(p.salt, pin) === p.pinHash) fail_('Pick a different PIN from the one you were given.');
  const salt = rand_(16), ep = String(Number(p.epoch) + 1);
  update_('People', me.id, { salt: salt, pinHash: hash_(salt, pin), mustChange: false, epoch: ep });
  return { ok: true, token: token_(me.id, ep, 60), name: p.name };
}
function token_(id, epoch, days) { const s = id + '.' + epoch + '.' + (Date.now() + days * DAY); return s + '.' + sign_(s); }
function who_(t) {
  const m = String(t || '').split('.'); if (m.length !== 4 || sign_(m.slice(0, 3).join('.')) !== m[3] || Number(m[2]) < Date.now()) fail_('Please sign in again.', true);
  if (m[0] === 'owner') { const S = settings_(); if (S.ownerEpoch !== m[1]) fail_('Please sign in again.', true); return { owner: true, id: 'owner', name: S.ownerName || 'Owner' }; }
  const p = table_('People').find(x => x.id === m[0]);
  if (!p || p.status !== 'on' || p.epoch !== m[1]) fail_('Your sign-in was changed or paused. Please sign in again.', true);
  if (site_(p.site).status !== 'on') fail_('Editing is paused for this site right now.', true);
  return { id: p.id, name: p.name, site: p.site, mustChange: isTrue_(p.mustChange) };
}
function tooMany_(k) { if (Number(CacheService.getScriptCache().get(k) || 0) >= 6) fail_('Too many tries. Wait 15 minutes and try again.'); }
function miss_(k) { const c = CacheService.getScriptCache(); c.put(k, String(Number(c.get(k) || 0) + 1), 900); }

/* ---------- reading and saving a site ---------- */
function get_(me, site) {
  const w = table_('Changes').filter(c => c.site === site.id && c.status === 'waiting' && (me.owner ? false : c.whoId === me.id));
  return { ok: true, name: site.name, pages: readPages_(site.repo).data, site: publicSite_(readSite_(site.repo).data), shared: shared_(), groups: GROUPS.map(g => ({ id: g.id, name: g.name, match: g.match })), waiting: w.map(c => ({ id: c.id, file: c.file, part: c.part, after: unzip_(c.after) })) };
}
function publicSite_(s) { const o = JSON.parse(JSON.stringify(s)); delete o.pinH; return o; }
/* parts: [{file:'pages'|'site', part:'home', value:{...}|null}] */
function save_(me, site, parts, pics) {
  if (!parts.length && !pics.length) return { ok: true, live: 0, waiting: 0 };
  if (parts.length > 60) fail_('That is too much to save at once.');
  parts.forEach(checkPart_);
  const S = shared_(), live = [], wait = [];
  parts.forEach(p => { const g = groupOf_(p); (me.owner || S.indexOf(g.id) < 0 ? live : wait).push(Object.assign({ g: g.id }, p)); });
  const added = pics.map(x => putPic_(site.repo, x)).filter(Boolean);
  const done = live.length || added.length ? write_(site, live, added) : [];
  done.forEach(d => log_(me, site, d, 'live'));
  if (wait.length) {
    const now = { pages: readPages_(site.repo).data.pages, site: readSite_(site.repo).data };
    wait.forEach(p => {
      const before = getPart_(now, p);
      const old = table_('Changes').find(c => c.site === site.id && c.status === 'waiting' && c.whoId === me.id && c.file === p.file && c.part === p.part);
      if (same_(before, p.value)) { if (old) update_('Changes', old.id, { status: 'withdrawn', decidedAt: new Date().toISOString() }); return; }
      if (old) update_('Changes', old.id, { after: zip_(p.value, true), time: new Date().toISOString() });
      else append_('Changes', row_(me, site, { file: p.file, part: p.part, g: p.g, before: before, after: p.value }, 'waiting'));
    });
  }
  return { ok: true, live: done.length, waiting: wait.length, pics: added };
}
function checkPart_(p) {
  if (p.file !== 'pages' && p.file !== 'site') fail_('Unknown file');
  if (p.file === 'site' && SITE_KEYS.indexOf(p.part) < 0) fail_("That setting can't be changed here.");
  if (p.file === 'pages' && (!/^[A-Za-z_][\w-]{0,60}$/.test(p.part) || p.part === '__proto__' || p.part === 'constructor')) fail_('Unknown page');
  if (JSON.stringify(p.value === undefined ? null : p.value).length > 400000) fail_('That page is too big to save.');
  clean_(p.value, 0);
}
/* Words, colors and links only. Anything that could run code on the site is refused. */
function clean_(v, d) {
  if (d > 14) fail_('That change is too complicated to save.');
  if (typeof v === 'string') {
    if (/<\s*\/?\s*[a-z!?]/i.test(v) || /(java|vb)script\s*:/i.test(v.replace(/[\s\u0000-\u001f]/g, '')) || /^\s*data:(?!image\/(png|jpe?g|gif|webp);)/i.test(v)) fail_("That has code in it, so it wasn't saved. Use plain words.");
  } else if (v && typeof v === 'object') Object.keys(v).forEach(k => { if (k === '__proto__' || k === 'constructor' || k === 'prototype') fail_('Bad name'); clean_(k, d + 1); clean_(v[k], d + 1); });
}
function groupOf_(p) { const k = (p.file === 'pages' ? 'p:' : 's:') + p.part; return GROUPS.find(g => g.match.some(m => new RegExp(m).test(k))); }
function shared_() { return String(settings_().shared || '').split(',').map(x => x.trim()).filter(Boolean); }
function getPart_(now, p) {
  if (p.file === 'pages') return now.pages[p.part] === undefined ? null : now.pages[p.part];
  const m = p.part.split('.'), a = now.site[m[0]]; if (a === undefined) return null;
  if (m.length < 2) return a; return a[m[1]] === undefined ? null : a[m[1]];
}
function setPart_(now, p) {
  const del = p.value === null || p.value === undefined;
  if (p.file === 'pages') { if (del) delete now.pages[p.part]; else now.pages[p.part] = p.value; return; }
  const m = p.part.split('.');
  if (m.length < 2) { if (del) delete now.site[m[0]]; else now.site[m[0]] = p.value; return; }
  const o = now.site[m[0]] = now.site[m[0]] || { v: 1 }; if (del) delete o[m[1]]; else o[m[1]] = p.value;
}
/* Puts the parts into the site's files on GitHub. Only the parts sent are touched. Returns what really changed. */
function write_(site, parts, pics) {
  const out = [];
  ['pages', 'site'].forEach(file => {
    const mine = parts.filter(p => p.file === file); if (!mine.length && !(file === 'pages' && pics && pics.length)) return;
    for (let i = 0; ; i++) {
      const f = file === 'pages' ? readPages_(site.repo) : readSite_(site.repo), now = file === 'pages' ? { pages: f.data.pages } : { site: f.data }, d = [];
      mine.forEach(p => { const before = JSON.parse(JSON.stringify(getPart_(now, p))); if (same_(before, p.value)) return; setPart_(now, p); d.push({ file: file, part: p.part, g: p.g || groupOf_(p).id, before: before, after: p.value === undefined ? null : p.value }); });
      if (file === 'pages') (pics || []).forEach(x => f.data.pics[x.id] = x.path);
      if (!d.length && !(file === 'pages' && pics && pics.length)) return;
      f.data.t = Date.now();
      const text = file === 'pages' ? JSON.stringify(f.data, null, 1) : f.head + JSON.stringify(f.data, null, 1) + ';\n';
      /* the repo is public, so the message never has a person's name */
      if (putFile_(site.repo, f.path, Utilities.base64Encode(text, Utilities.Charset.UTF_8), f.sha, 'Sites: ' + (d.map(x => x.part).join(', ').slice(0, 80) || 'pictures'))) { d.forEach(x => out.push(x)); return; }
      if (i > 3) fail_('Someone else was saving at the same time. Try again.');
      Utilities.sleep(700);
    }
  });
  return out;
}
function readPages_(repo) { const f = readFile_(repo, 'data/pages.json'), d = f.text ? JSON.parse(f.text) : { v: 1 }; d.pages = d.pages || {}; d.pics = d.pics || {}; return { path: 'data/pages.json', sha: f.sha, data: d }; }
function readSite_(repo) {
  const f = readFile_(repo, 'data/site.js'), i = f.text.indexOf('window.YCH_SITE'), a = f.text.indexOf('{', i), z = f.text.lastIndexOf('}');
  if (i < 0 || a < 0) fail_("Couldn't read this site's settings file.");
  return { path: 'data/site.js', sha: f.sha, head: f.text.slice(0, a), data: JSON.parse(f.text.slice(a, z + 1)) };
}
function putPic_(repo, x) {
  const m = /^data:image\/(png|jpeg|webp|gif);base64,([A-Za-z0-9+\/=]+)$/.exec(String(x.data || '')); if (!m || !/^[\w-]{3,40}$/.test(x.id)) fail_("That picture type can't be used. Try a JPG or PNG.");
  if (m[2].length > 4e6) fail_('That picture is too big. Try a smaller one.');
  const path = 'data/pics/' + x.id + '.' + (m[1] === 'jpeg' ? 'jpg' : m[1]), old = readFile_(repo, path, true);
  if (old.sha) return { id: x.id, path: path };
  if (!putFile_(repo, path, m[2], undefined, 'Sites: add a picture')) fail_("The picture didn't save. Try again.");
  return { id: x.id, path: path };
}

/* ---------- GitHub ---------- */
function gh_(path, opt) {
  const t = PropertiesService.getScriptProperties().getProperty('GH_TOKEN'); if (!t) fail_('The GitHub key has not been added to the script yet.');
  const r = UrlFetchApp.fetch('https://api.github.com' + path, Object.assign({ muteHttpExceptions: true, contentType: 'application/json', headers: { Authorization: 'Bearer ' + t, Accept: 'application/vnd.github+json' } }, opt || {}));
  const c = r.getResponseCode(); let j = {}; try { j = JSON.parse(r.getContentText()); } catch (x) {}
  if (c === 401) fail_('GitHub did not accept the key. It may have expired. Make a new one and update GH_TOKEN.');
  if (c === 403) fail_("The GitHub key can't change this site. Add its repository to the key.");
  return { code: c, j: j };
}
function readFile_(repo, path) {
  const r = gh_('/repos/' + repo + '/contents/' + path + '?t=' + Date.now());
  if (r.code === 404) return { text: '', sha: undefined };
  if (r.code !== 200) fail_('GitHub said ' + r.code);
  return { sha: r.j.sha, text: r.j.content ? Utilities.newBlob(Utilities.base64Decode(r.j.content.replace(/\n/g, ''))).getDataAsString('UTF-8') : '' };
}
function putFile_(repo, path, b64, sha, message) {
  const body = { message: message, content: b64 }; if (sha) body.sha = sha;
  const r = gh_('/repos/' + repo + '/contents/' + path, { method: 'put', payload: JSON.stringify(body) });
  if (r.code === 409 || r.code === 422) return false;
  if (r.code === 404) fail_("The GitHub key can't change this site. Add its repository to the key.");
  if (r.code > 299) fail_('GitHub said ' + r.code); return true;
}

/* ---------- the change log ---------- */
function row_(me, site, d, status) { return { id: 'c' + rand_(10), time: new Date().toISOString(), site: site.id, whoId: me.id, who: me.name, file: d.file, part: d.part, group: d.g, status: status, before: zip_(d.before), after: zip_(d.after, status === 'waiting'), decidedAt: '', note: d.note || '' }; }
function log_(me, site, d, status) {
  /* several quick saves of one page by one person stay as one line */
  if (!d.note) {
    const L = table_('Changes').filter(c => c.site === site.id && c.file === d.file && c.part === d.part && c.status !== 'waiting' && c.status !== 'declined' && c.status !== 'withdrawn'), last = L[L.length - 1];
    if (last && last.status === 'live' && last.whoId === me.id && !last.note && Date.now() - new Date(last.time).getTime() < 10 * 6e4 && last.before !== 'big' && same_(unzip_(last.after), d.before)) { update_('Changes', last.id, { after: zip_(d.after), time: new Date().toISOString() }); return; }
  }
  append_('Changes', row_(me, site, d, status));
}
function changes_(siteId, n, status) {
  return table_('Changes').filter(c => (!siteId || c.site === siteId) && c.status !== 'withdrawn' && (!status || c.status === status)).sort((a, b) => a.time < b.time ? 1 : -1).slice(0, n)
    .map(c => ({ id: c.id, time: c.time, site: c.site, who: c.who, whoId: c.whoId, file: c.file, part: c.part, group: c.group, status: c.status, note: c.note, big: c.before === 'big' || c.after === 'big', before: unzip_(c.before), after: unzip_(c.after) }));
}
/* JSON squeezed to fit in one cell (50,000 characters at most) */
function zip_(v, must) {
  const j = JSON.stringify(v === undefined ? null : v), z = j.length < 2000 ? 'j:' + j : 'z:' + Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(j, 'text/plain')).getBytes());
  if (z.length > 49000) { if (must) fail_('That page is too big to send for approval. Split it into two pages.'); return 'big'; } return z;
}
function unzip_(s) {
  s = String(s || ''); if (s.slice(0, 2) === 'j:') return JSON.parse(s.slice(2)); if (s.slice(0, 2) !== 'z:') return null;
  return JSON.parse(Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(s.slice(2)), 'application/x-gzip')).getDataAsString('UTF-8'));
}

/* ---------- owner ---------- */
function load_() {
  const C = table_('Changes'), S = shared_();
  return { ok: true, demo: settings_().demo, owner: settings_().ownerName,
    sites: table_('Sites').map(s => { const L = C.filter(c => c.site === s.id && c.status !== 'withdrawn'), last = L.map(c => c.time).sort().pop(); return { id: s.id, name: s.name, repo: s.repo, url: s.url, status: s.status, waiting: L.filter(c => c.status === 'waiting').length, last: last || '' }; }),
    people: table_('People').map(p => ({ id: p.id, site: p.site, name: p.name, status: p.status, lastSeen: p.lastSeen, newPin: isTrue_(p.mustChange) })),
    groups: GROUPS.map(g => ({ id: g.id, name: g.name, shared: S.indexOf(g.id) >= 0, basics: !!g.basics, match: g.match })) };
}
function decide_(me, b) {
  const c = table_('Changes').find(x => x.id === b.id); if (!c || c.status !== 'waiting') fail_('That one was already taken care of.');
  const now = new Date().toISOString();
  if (!b.yes) { update_('Changes', c.id, { status: 'declined', decidedAt: now, note: String(b.note || '').slice(0, 300) }); return { ok: true }; }
  const site = site_(c.site), p = { file: c.file, part: c.part, value: unzip_(c.after), g: c.group }; checkPart_(p);
  if (!b.force) { const cur = getPart_(c.file === 'pages' ? { pages: readPages_(site.repo).data.pages } : { site: readSite_(site.repo).data }, p); if (!same_(cur, unzip_(c.before))) return { ok: false, conflict: true, error: 'This page changed after they sent it. Approving replaces the newer version.' }; }
  const d = write_(site, [p]);
  update_('Changes', c.id, { status: 'live', decidedAt: now, before: d.length ? zip_(d[0].before) : c.before, note: 'Approved' }); return { ok: true };
}
function undo_(me, b) {
  const c = table_('Changes').find(x => x.id === b.id); if (!c || c.status !== 'live') fail_("That change isn't live, so there's nothing to undo.");
  if (c.before === 'big' || c.after === 'big') fail_('That page is too big to undo here. Use Published changes in Control Center.');
  const site = site_(c.site), p = { file: c.file, part: c.part, value: unzip_(c.before), g: c.group };
  const cur = getPart_(c.file === 'pages' ? { pages: readPages_(site.repo).data.pages } : { site: readSite_(site.repo).data }, p);
  if (!b.force && !same_(cur, unzip_(c.after))) return { ok: false, conflict: true, error: 'This page has changed again since then. Undoing also removes the newer changes.' };
  write_(site, [p]).forEach(d => log_(me, site, Object.assign(d, { note: 'Undid a change by ' + c.who }), 'live'));
  update_('Changes', c.id, { status: 'undone', decidedAt: new Date().toISOString() }); return { ok: true };
}
function addPerson_(me, b, site) {
  need_(site); const name = String(b.name || '').trim().slice(0, 60); if (!name) fail_('Type their name.'); clean_(name, 0);
  if (table_('People').some(p => p.site === site.id && p.name.trim().toLowerCase() === name.toLowerCase())) fail_('Someone with that name is already on this site.');
  const pin = pin_(), salt = rand_(16);
  append_('People', { id: 'p' + rand_(10), site: site.id, name: name, salt: salt, pinHash: hash_(salt, pin), mustChange: true, status: 'on', epoch: '1', lastSeen: '', added: new Date().toISOString() });
  return { ok: true, pin: pin, name: name };
}
function person_(me, b) {
  const p = table_('People').find(x => x.id === b.id); if (!p) fail_('That person is gone.'); const ep = String(Number(p.epoch) + 1);
  if (b.do === 'newPin') { const pin = pin_(), salt = rand_(16); update_('People', p.id, { salt: salt, pinHash: hash_(salt, pin), mustChange: true, epoch: ep }); return { ok: true, pin: pin, name: p.name }; }
  if (b.do === 'pause') update_('People', p.id, { status: 'paused', epoch: ep });
  else if (b.do === 'resume') update_('People', p.id, { status: 'on' });
  else if (b.do === 'remove') sheet_('People').deleteRow(rowOf_('People', p.id));
  else fail_('Unknown action'); return { ok: true };
}
function addSite_(me, b) {
  const repo = String(b.repo || '').trim(), name = String(b.name || '').trim().slice(0, 80); clean_(name, 0);
  const m = /^(?:https:\/\/github\.com\/)?([\w-]+)\/([\w.-]+?)\/?$/.exec(repo); if (!m || !name) fail_('Type a name and the repository, like cap136/LPYCare.');
  const id = m[2].toLowerCase(); if (table_('Sites').some(s => s.id === id)) fail_('That site is already here.');
  readSite_(m[1] + '/' + m[2]);
  append_('Sites', { id: id, name: name, repo: m[1] + '/' + m[2], url: 'https://' + m[1] + '.github.io/' + m[2] + '/', status: 'on', added: new Date().toISOString() }); return { ok: true };
}
function siteStatus_(me, b, site) { need_(site); update_('Sites', site.id, { status: b.on ? 'on' : 'paused' }); return { ok: true }; }
function setShared_(me, b) { const L = (b.groups || []).filter(x => GROUPS.some(g => g.id === x)); setSetting_('shared', L.join(',')); return { ok: true }; }
/* Copies one kind of page from the main site to the sites picked. Each copy is logged, so it can be undone. */
function basics_(me, b) {
  const g = GROUPS.find(x => x.id === b.group); if (!g || !g.basics) fail_("That one can't be sent from the main site.");
  const demo = settings_().demo, base = 'https://' + demo.split('/')[0] + '.github.io/' + demo.split('/')[1] + '/', P = readPages_(demo).data, S = readSite_(demo).data, parts = [], ok = k => g.basics.some(m => new RegExp(m).test(k));
  Object.keys(P.pages).forEach(k => { if (ok('p:' + k)) parts.push({ file: 'pages', part: k, value: P.pages[k], g: g.id }); });
  SITE_KEYS.forEach(k => { if (ok('s:' + k)) { const v = getPart_({ site: S }, { file: 'site', part: k }); if (v !== null) parts.push({ file: 'site', part: k, value: v, g: g.id }); } });
  /* the main site's private shelf stays there */
  parts.forEach(p => { if (p.part === 'training' && p.value) { p.value = JSON.parse(JSON.stringify(p.value)); delete p.value.shelf; delete p.value.folders; } });
  if (!parts.length) fail_('The main site has nothing saved for that yet.');
  parts.forEach(checkPart_);
  const used = JSON.stringify(parts), pics = Object.keys(P.pics).filter(id => used.indexOf(id) >= 0).map(id => ({ id: id, path: /^https?:/.test(P.pics[id]) ? P.pics[id] : base + P.pics[id] }));
  const res = (b.sites || []).map(id => { const st = site_(id), d = write_(st, parts, pics); d.forEach(x => log_(me, st, Object.assign(x, { note: 'Basics from the main site' }), 'live')); return { site: st.name, changed: d.length }; });
  return { ok: true, done: res };
}

/* ---------- small helpers ---------- */
function site_(id) { const s = table_('Sites').find(x => x.id === String(id || '').toLowerCase()); if (!s) fail_("This site isn't set up in Y Care Sites yet."); return s; }
function need_(x) { if (!x) fail_('Pick a site first.'); }
function fail_(m, signin) { const e = new Error(m); e.signin = !!signin; throw e; }
function locked_(fn) { const l = LockService.getScriptLock(); if (!l.tryLock(25000)) fail_('The site is busy. Try again in a minute.'); try { return fn(); } finally { SpreadsheetApp.flush(); l.releaseLock(); } }
function canon_(v) { if (Array.isArray(v)) return v.map(canon_); if (v && typeof v === 'object') { const o = {}; Object.keys(v).sort().forEach(k => { if (v[k] !== undefined) o[k] = canon_(v[k]); }); return o; } return v === undefined ? null : v; }
function same_(a, b) { return JSON.stringify(canon_(a)) === JSON.stringify(canon_(b)); }
function hex_(bytes) { return bytes.map(x => ('0' + (x & 255).toString(16)).slice(-2)).join(''); }
function hash_(salt, pin) { let h = salt + ':' + String(pin || ''); for (let i = 0; i < 200; i++) h = hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, h + salt)); return h; }
function sign_(s) { return hex_(Utilities.computeHmacSha256Signature(s, PropertiesService.getScriptProperties().getProperty('SECRET'))); }
function rand_(n) { let s = ''; while (s.length < n) s += Utilities.getUuid().replace(/-/g, ''); return s.slice(0, n); }
function pin_() { return String(100000 + parseInt(rand_(8), 16) % 900000); }
function isTrue_(v) { return v === true || String(v).toUpperCase() === 'TRUE'; }
function sheet_(n) { return SpreadsheetApp.getActive().getSheetByName(n); }
function table_(n) { const sh = sheet_(n), r = sh.getLastRow(), C = TABS[n]; if (r < 2) return []; return sh.getRange(2, 1, r - 1, C.length).getValues().map(v => { const o = {}; C.forEach((c, i) => o[c] = v[i] instanceof Date ? v[i].toISOString() : String(v[i])); return o; }).filter(o => o[C[0]]); }
/* text cells are written as plain text so names or PIN codes never turn into formulas or dates */
function append_(n, o) { const sh = sheet_(n), r = sh.getLastRow() + 1; sh.getRange(r, 1, 1, TABS[n].length).setNumberFormat('@').setValues([TABS[n].map(c => o[c] === undefined ? '' : String(o[c]))]); }
function rowOf_(n, id) { const sh = sheet_(n), r = sh.getLastRow(); if (r < 2) return 0; const i = sh.getRange(2, 1, r - 1, 1).getValues().findIndex(v => String(v[0]) === id); return i < 0 ? 0 : i + 2; }
function update_(n, id, patch) { const r = rowOf_(n, id); if (!r) return; Object.keys(patch).forEach(k => sheet_(n).getRange(r, TABS[n].indexOf(k) + 1).setNumberFormat('@').setValue(String(patch[k]))); }
function settings_() { const o = {}; table_('Settings').forEach(r => o[r.key] = r.value.trim()); return o; }
function setSetting_(k, v, note) { const r = rowOf_('Settings', k); if (r) sheet_('Settings').getRange(r, 2).setNumberFormat('@').setValue(String(v)); else append_('Settings', { key: k, value: v, 'what it does': note || '' }); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
