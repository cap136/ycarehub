/**
 * ycarehub Drop and sort — Apps Script backend (v1.1, 2026-12-21: printing with a PIN)
 * Keeps what you load on the Drop and sort page in a private Google Sheet and Drive folder,
 * finds files in your Google Drive, and gets the cover and description for a link.
 *
 * SETUP
 * 1. script.google.com > New project. Paste this file over Code.gs. Save.
 * 2. Pick "setup" at the top, tap Run, approve the permissions. It makes the sheet and the folder.
 * 3. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone. Copy the link.
 * 4. On the site: Drop and sort > Connect. Paste the link and the key (the key is in the sheet's Settings tab).
 *
 * PRIVATE: the key opens this page's list and can search file names in this Google account's Drive.
 * Don't share it. To make a new one, run newKey() and paste it on your devices again.
 * PRINTING WITH A PIN: coworkers never get the key. A PIN only opens the cards you picked for it, and only to read them.
 * PINs and the devices that remember them are in the PINs and Devices tabs. After 15 wrong PINs, new PINs wait 10 minutes.
 * It never deletes or changes a file you pulled from Drive. Only files you loaded on the page go to the trash when you delete them there.
 */
const HEAD = ['Id', 'Saved', 'Deleted', 'Name', 'Description', 'Type', 'Folder', 'Tags', 'Link', 'From', 'Json', 'Cover'];
const P = () => PropertiesService.getScriptProperties();

function setup() {
  const p = P();
  if (!p.getProperty('sheet')) {
    const ss = SpreadsheetApp.create('ycarehub Drop and Sort');
    const sh = ss.getSheets()[0].setName('Items');
    sh.appendRow(HEAD); sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEAD.length).setFontWeight('bold').setBackground('#8b238f').setFontColor('#ffffff');
    const st = ss.insertSheet('Settings');
    st.appendRow(['Key', 'Value']); st.getRange('A1:B1').setFontWeight('bold');
    p.setProperty('sheet', ss.getId());
  }
  if (!p.getProperty('folder')) p.setProperty('folder', DriveApp.createFolder('ycarehub Drop and Sort files').getId());
  if (!p.getProperty('key')) newKey();
  Logger.log('Ready. Your sheet: ' + book_().getUrl() + '  The key is in its Settings tab.');
}
function newKey() {
  const k = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  P().setProperty('key', k);
  const st = book_().getSheetByName('Settings');
  st.getRange(2, 1, 1, 2).setValues([['Page key (keep private)', k]]);
}
const book_ = () => SpreadsheetApp.openById(P().getProperty('sheet'));
const items_ = () => book_().getSheetByName('Items');
const folder_ = () => DriveApp.getFolderById(P().getProperty('folder'));
const out_ = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);

function doGet() { return out_({ ok: true, msg: 'Drop and sort is running.' }); }
function doPost(e) {
  try {
    const b = JSON.parse(e.postData.contents || '{}'), key = P().getProperty('key');
    const pub = { popen: popen_, plist: plist_, pget: pget_ }[b.action];
    if (pub) return out_(Object.assign({ ok: true }, pub(b)));
    if (!key || String(b.key || '') !== key) { Utilities.sleep(1500); return out_({ ok: false, error: 'That key is not right. Copy it again from the Settings tab of the sheet.', badKey: true }); }
    const fn = { hello: hello_, load: load_, save: save_, upload: upload_, drive: drive_, about: about_, peek: peek_, dropbox: dropbox_, rooms: rooms_ }[b.action];
    if (!fn) return out_({ ok: false, error: 'Unknown action' });
    return out_(Object.assign({ ok: true }, fn(b)));
  } catch (err) { return out_({ ok: false, error: String(err.message || err) }); }
}

function hello_() { return { dbx: P().getProperty('dbx') || '', sheet: book_().getUrl(), folder: folder_().getUrl() }; }
function dropbox_(b) { P().setProperty('dbx', String(b.dbx || '').replace(/[^a-z0-9]/gi, '').slice(0, 40)); return hello_(); }

/* ---------- the list ---------- */
function load_(b) {
  const now = Date.now(), sh = items_(), n = sh.getLastRow() - 1;
  if (n < 1) return { now: now, items: [], more: false };
  const since = Number(b.since) || 0, saved = sh.getRange(2, 2, n, 1).getValues();
  const rows = []; saved.forEach((r, i) => { if (Number(r[0]) > since) rows.push([Number(r[0]), i + 2]); });
  rows.sort((x, y) => x[0] - y[0]);
  /* covers are big, so send up to 120 at a time (never splitting ones saved together) */
  let cut = Math.min(120, rows.length); while (cut < rows.length && rows[cut][0] === rows[cut - 1][0]) cut++;
  const items = rows.slice(0, cut).map(r => { const v = sh.getRange(r[1], 11, 1, 2).getValues()[0], o = JSON.parse(v[0]); o.cover = v[1] || ''; return o; });
  const more = cut < rows.length;
  return { now: more ? rows[cut - 1][0] : (rows.length ? rows[rows.length - 1][0] : since), items: items, more: more };
}
const txt_ = v => { v = String(v == null ? '' : v).slice(0, 8000); return /^[=+\-@']/.test(v) ? "'" + v : v; };
function save_(b) {
  const lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    const sh = items_(), last = sh.getLastRow(), at = {}, now = Date.now(), old = [];
    if (last > 1) sh.getRange(2, 1, last - 1, 1).getValues().forEach((r, i) => at[r[0]] = i + 2);
    const fresh = [];
    (b.items || []).slice(0, 60).forEach(o => {
      if (!/^[\w-]{1,40}$/.test(o.id || '')) return;
      const row = at[o.id];
      if (row) { const was = JSON.parse(sh.getRange(row, 11).getValue() || '{}'); if ((was.up || 0) > (o.up || 0)) { old.push(o.id); return; } }
      const cover = String(o.cover || '').slice(0, 49000), j = Object.assign({}, o); delete j.cover;
      const r = [o.id, now, o.del ? 'yes' : '', txt_(o.t), txt_(o.d), txt_(o.k), txt_(b.names && b.names[o.f] || ''), txt_((o.tags || []).join(', ')), txt_(o.url), txt_(o.src), JSON.stringify(j), cover];
      if (o.fid && o.own) trash_(o.fid, !!o.del);
      if (o.pf) trash_(o.pf, !!o.del);
      if (row) sh.getRange(row, 1, 1, HEAD.length).setValues([r]); else fresh.push(r);
    });
    if (fresh.length) sh.getRange(sh.getLastRow() + 1, 1, fresh.length, HEAD.length).setValues(fresh);
    SpreadsheetApp.flush();
    return { now: now, old: old };
  } finally { lock.releaseLock(); }
}
/* only touches files in this page's own folder */
function trash_(fid, yes) {
  try { const f = DriveApp.getFileById(fid), p = f.getParents(), mine = P().getProperty('folder');
    while (p.hasNext()) if (p.next().getId() === mine) { if (f.isTrashed() !== yes) f.setTrashed(yes); return; }
  } catch (x) {}
}
function upload_(b) {
  const f = folder_().createFile(Utilities.newBlob(Utilities.base64Decode(b.data), b.mime || 'application/octet-stream', String(b.name || 'file').slice(0, 200)));
  return { fid: f.getId(), url: f.getUrl() };
}

/* ---------- printing with a PIN ---------- */
function tab_(name, head) {
  const ss = book_(); let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(head); sh.setFrozenRows(1); sh.getRange(1, 1, 1, head.length).setFontWeight('bold'); }
  return sh;
}
const roomList_ = () => { const sh = tab_('PINs', ['Room or person', 'PIN', 'Opens', 'Json']), n = sh.getLastRow() - 1; return n < 1 ? [] : sh.getRange(2, 4, n, 1).getValues().map(r => JSON.parse(r[0])); };
const dev_ = () => tab_('Devices', ['Code (scrambled)', 'PIN used', 'Name', 'Added', 'Works until']);
const hash_ = s => Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(s)));
/* yours: read or save the rooms. drop = sign out every device that used that room's PIN */
function rooms_(b) {
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (b.rooms) {
      const L = b.rooms.slice(0, 60).map(o => ({ id: String(o.id).replace(/[^\w-]/g, '').slice(0, 40), n: String(o.n || '').slice(0, 80), pin: String(o.pin || '').replace(/\D/g, '').slice(0, 10), all: !!o.all })).filter(o => o.id && o.pin.length >= 6);
      const was = roomList_(), sh = tab_('PINs'), n = sh.getLastRow() - 1; if (n > 0) sh.getRange(2, 1, n, 4).clearContent();
      if (L.length) sh.getRange(2, 1, L.length, 4).setValues(L.map(o => [txt_(o.n), "'" + o.pin, o.all ? 'Everything' : 'The cards you picked', JSON.stringify(o)]));
      /* a room that is gone, or has a new PIN, signs its devices out */
      was.forEach(w => { const k = L.filter(o => o.id === w.id)[0]; if (!k || k.pin !== w.pin) signOut_(w.id); });
    }
    if (b.drop) signOut_(String(b.drop));
    const sh = dev_(), n = sh.getLastRow() - 1, count = {}, now = Date.now();
    if (n > 0) sh.getRange(2, 1, n, 5).getValues().forEach(r => { if (+new Date(r[4]) > now) count[r[1]] = (count[r[1]] || 0) + 1; });
    return { rooms: roomList_(), devices: count };
  } finally { lock.releaseLock(); }
}
function signOut_(id) { const sh = dev_(); for (let i = sh.getLastRow(); i > 1; i--) if (sh.getRange(i, 2).getValue() === id) sh.deleteRow(i); }
function cards_() {
  const sh = items_(), n = sh.getLastRow() - 1; if (n < 1) return [];
  return sh.getRange(2, 11, n, 2).getValues().map(r => { const o = JSON.parse(r[0] || '{}'); o.cover = r[1] || ''; return o; }).filter(o => o.id && o.id !== '_meta' && !o.del && o.src !== 'note');
}
const fileOf_ = o => o.fid || o.pf || (o.src === 'drive' ? o.gid : '') || '';
function opens_(o, who) {
  const p = o.pr || {};
  if (who.item) return o.id === who.item && String(p.pin || '') === who.pin;
  return who.all ? (p.no || []).indexOf(who.id) < 0 : (p.r || []).indexOf(who.id) >= 0;
}
function face_(o) {
  const f = fileOf_(o), web = o.tpt || (o.src === 'link' ? o.url : '') || '';
  return { id: o.id, t: o.t, d: o.d, k: o.k, cover: o.cover || (o.words ? '' : o.tc || ''), file: !!f, url: /dropbox\.com\/(home|preview)/.test(web) ? '' : web };
}
const seen_ = who => cards_().filter(o => opens_(o, who)).map(face_).filter(o => o.file || o.url).sort((a, b) => String(a.t).localeCompare(String(b.t)));
function popen_(b) {
  const pin = String(b.pin || '').replace(/\D/g, ''), c = CacheService.getScriptCache(), lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const bad = Number(c.get('bad') || 0);
    if (bad >= 15) throw new Error('Too many wrong PINs. Wait 10 minutes and try again.');
    let who = null;
    if (pin.length >= 6) {
      const r = roomList_().filter(o => o.pin === pin)[0];
      if (r) who = { key: r.id, n: r.n, id: r.id, all: r.all };
      else { const o = cards_().filter(o => o.pr && String(o.pr.pin || '') === pin)[0]; if (o) who = { key: 'i:' + o.id + ':' + pin, n: '', item: o.id, pin: pin }; }
    }
    if (!who) { c.put('bad', String(bad + 1), 600); Utilities.sleep(800); throw new Error("That PIN didn't work. Check it and try again."); }
    const tok = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, ''), sh = dev_(), now = Date.now();
    for (let i = sh.getLastRow(); i > 1 && i > sh.getLastRow() - 200; i--) if (+new Date(sh.getRange(i, 5).getValue()) < now) sh.deleteRow(i);
    sh.appendRow([hash_(tok), who.key, txt_(who.n || 'One resource'), new Date(), new Date(now + (b.keep ? 180 : 0.5) * 864e5)]);
    return { tok: tok, name: who.n, items: seen_(who) };
  } finally { lock.releaseLock(); }
}
function who_(tok) {
  const sh = dev_(), n = sh.getLastRow() - 1, h = hash_(tok || ''), row = n < 1 ? null : sh.getRange(2, 1, n, 5).getValues().filter(r => r[0] === h && +new Date(r[4]) > Date.now())[0];
  if (row) {
    const k = String(row[1]);
    if (k.indexOf('i:') === 0) { const a = k.split(':'); return { item: a[1], pin: a[2], n: '' }; }
    const r = roomList_().filter(o => o.id === k)[0]; if (r) return { id: r.id, all: r.all, n: r.n };
  }
  const e = new Error('Type your PIN again.'); throw e;
}
function plist_(b) { const w = who_(b.tok); return { name: w.n, items: seen_(w) }; }
function pget_(b) {
  const w = who_(b.tok), o = cards_().filter(x => x.id === b.id && opens_(x, w))[0], id = o && fileOf_(o);
  if (!id) throw new Error("This PIN doesn't open that one.");
  const f = DriveApp.getFileById(id), m = f.getMimeType(); let bl;
  if (/^application\/vnd\.google-apps\.(document|spreadsheet|presentation|drawing)$/.test(m)) bl = f.getAs('application/pdf');
  else { if (f.getSize() > 25 * 1048576) throw new Error('This file is over 25 MB, too big to print from here.'); bl = f.getBlob(); }
  return { name: bl.getName(), mime: bl.getContentType(), data: Utilities.base64Encode(bl.getBytes()) };
}

/* ---------- Google Drive ---------- */
function drive_(b) {
  const q = String(b.q || '').trim().replace(/\\/g, '\\\\').replace(/"/g, '\\"'), folders = [], files = [];
  let fi, di, path = [];
  if (q) {
    fi = DriveApp.searchFiles('(title contains "' + q + '" or fullText contains "' + q + '") and trashed = false');
    di = DriveApp.searchFolders('title contains "' + q + '" and trashed = false');
  } else if (b.parent) {
    let d = b.parent === 'root' ? DriveApp.getRootFolder() : DriveApp.getFolderById(b.parent);
    fi = d.getFiles(); di = d.getFolders();
  } else {
    const d = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
    fi = DriveApp.searchFiles('modifiedDate > "' + d + '" and trashed = false');
  }
  if (b.next) fi = DriveApp.continueFileIterator(b.next);
  else while (di && di.hasNext() && folders.length < 60) { const f = di.next(); folders.push({ id: f.getId(), t: f.getName() }); }
  while (fi.hasNext() && files.length < 48) { const f = fi.next(); files.push({ id: f.getId(), t: f.getName(), mime: f.getMimeType(), url: f.getUrl(), at: +f.getLastUpdated(), size: f.getSize() }); }
  if (!b.parent || q) files.sort((x, y) => y.at - x.at); 
  folders.sort((x, y) => x.t.localeCompare(y.t));
  return { folders: folders, files: files, next: fi.hasNext() ? fi.getContinuationToken() : '' };
}
const auth_ = () => ({ headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true });
function blob_(url, opt) {
  try { const r = UrlFetchApp.fetch(url, Object.assign({ muteHttpExceptions: true }, opt || {})), b = r.getBlob(), n = b.getBytes().length;
    if (r.getResponseCode() !== 200 || !/^image\/(png|jpe?g|gif|webp|avif)/.test(b.getContentType() || '') || n < 200 || n > 6e6) return '';
    return 'data:' + b.getContentType() + ';base64,' + Utilities.base64Encode(b.getBytes());
  } catch (x) { return ''; }
}
/* cover and first words of one Drive file */
function about_(b) {
  const f = DriveApp.getFileById(b.id), m = f.getMimeType(); let x = '';
  const kind = { 'application/vnd.google-apps.document': 'document', 'application/vnd.google-apps.presentation': 'presentation' }[m];
  try {
    if (kind) { const r = UrlFetchApp.fetch('https://docs.google.com/' + (kind === 'document' ? 'document/d/' + b.id + '/export?format=txt' : 'presentation/d/' + b.id + '/export/txt'), auth_()); if (r.getResponseCode() === 200) x = r.getContentText(); }
    else if (/^text\//.test(m) && f.getSize() < 2e6) x = f.getBlob().getDataAsString();
  } catch (e) {}
  let c = blob_('https://drive.google.com/thumbnail?id=' + b.id + '&sz=w640', auth_());
  if (!c) try { const t = f.getThumbnail(); if (t) c = 'data:' + t.getContentType() + ';base64,' + Utilities.base64Encode(t.getBytes()); } catch (e) {}
  return { d: f.getDescription() || '', x: x.replace(/^\uFEFF/, '').slice(0, 1500), cover: c };
}

/* ---------- any link ---------- */
function peek_(b) {
  const url = String(b.url || '');
  if (!/^https?:\/\//i.test(url)) return {};
  if (b.img) return { cover: blob_(url) };
  const r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, followRedirects: true, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; LinkPreview)' } });
  const type = String(r.getHeaders()['Content-Type'] || '');
  if (/^image\//.test(type)) return { cover: blob_(url) };
  if (r.getResponseCode() !== 200 || !/html/.test(type)) return {};
  const h = r.getContentText().slice(0, 600000), meta = {};
  (h.match(/<meta\b[^>]*>/gi) || []).forEach(t => {
    const n = /(?:property|name)\s*=\s*["']([^"']+)["']/i.exec(t), c = /content\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(t);
    if (n && c && !meta[n[1].toLowerCase()]) meta[n[1].toLowerCase()] = un_(c[1] || c[2] || '');
  });
  let img = meta['og:image'] || meta['og:image:url'] || meta['twitter:image'] || '';
  const o = /^(https?:)\/\/[^\/]+/i.exec(url);
  if (/^\/\//.test(img)) img = o[1] + img; else if (/^\//.test(img)) img = o[0] + img;
  return { t: meta['og:title'] || un_((/<title[^>]*>([^<]*)/i.exec(h) || [])[1] || ''), d: meta['og:description'] || meta.description || '', cover: /^https?:/i.test(img) ? blob_(img) : '' };
}
function un_(s) { return String(s).replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (m, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&quot;/g, '"').replace(/&#?apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').trim(); }
