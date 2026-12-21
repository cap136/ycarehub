/**
 * ycarehub Drop and sort — Apps Script backend (v1.0, 2026-12-21)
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
    if (!key || String(b.key || '') !== key) { Utilities.sleep(1500); return out_({ ok: false, error: 'That key is not right. Copy it again from the Settings tab of the sheet.', badKey: true }); }
    const fn = { hello: hello_, load: load_, save: save_, upload: upload_, drive: drive_, about: about_, peek: peek_, dropbox: dropbox_ }[b.action];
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
