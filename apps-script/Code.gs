/**
 * ycarehub Directors — Apps Script backend (v1.0, 2026-12-12)
 * Profiles for site directors on a copy of ycarehub: sign up, get a PIN once, change it;
 * own page, settings that follow you, private notes, saved lessons and a week plan,
 * and a Directors board for sharing with the other directors on this copy.
 * No student information is collected anywhere.
 *
 * SETUP (one Google Sheet + this script for each copy of the site)
 * 1. Make a Google Sheet named "ycarehub Directors" (or "<copy name> Directors").
 *    Extensions → Apps Script. Paste this file as Code.gs.
 *    (If Apps Script won't open from the sheet because several Google accounts are signed in,
 *    make a standalone project at script.google.com and put the sheet's ID in SHEET_ID below.)
 * 2. Run setup() once (approve the permissions). It makes the tabs, an "Owner" profile with PIN 1234,
 *    a photos folder, and an Owner key (Settings tab) for seeing this copy from the main ycarehub.
 * 3. Deploy → New deployment → Web app. Execute as: Me. Who has access: Anyone. Copy the URL.
 * 4. On the site: Admin → Settings → Director profiles → paste the URL.
 * 5. Sign in as Owner (PIN 1234) and change the PIN. Directors tap "Sign in", then "Ask to join".
 *    Approve them under Directors → Admin: the site shows a one-time PIN to send them.
 *    Roles: owner, admin (approves and manages people on this copy), director.
 *
 * UPDATING: paste this whole file over Code.gs, then Deploy → Manage deployments → edit (pencil)
 * → Version: New version → Deploy. The link stays the same; new columns are added by themselves.
 */

const SHEET_ID = '';
function book_() { return SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActive(); }

const TABS = {
  Settings: ['Key', 'Value'],
  Directors: ['Id', 'Name', 'PIN', 'Role', 'Site', 'JobTitle', 'Bio', 'Working', 'Color', 'Banner', 'PhotoId', 'Token', 'Joined', 'Status', 'MustChange', 'Note', 'Prefs', 'LastActive'],
  Notes: ['Id', 'UserId', 'Title', 'Text', 'Pinned', 'Ts', 'Updated'],
  Saves: ['Id', 'UserId', 'Ref', 'Label', 'Day', 'Ts'],
  Posts: ['Id', 'UserId', 'Text', 'Ref', 'RefLabel', 'PhotoId', 'Ts', 'Status'],
  Comments: ['Id', 'PostId', 'UserId', 'Text', 'Ts'],
  Thanks: ['Id', 'PostId', 'UserId'],
  Copies: ['Id', 'Name', 'SiteUrl', 'Api', 'OwnerKey']
};
const DEFAULTS = { title: 'Directors', approval: 'false', joinCode: '', ownerKey: '', photoFolderId: '', welcome: 'Share what is working at your site.' };
const ROLES = ['owner', 'admin', 'director'];
const DAYS = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function setup() {
  const ss = book_();
  Object.keys(TABS).forEach(name => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    if (sh.getLastRow() === 0) {
      sh.appendRow(TABS[name]);
      sh.getRange(1, 1, 1, TABS[name].length).setFontWeight('bold').setBackground('#0d8f8a').setFontColor('#ffffff');
      sh.setFrozenRows(1);
    }
  });
  ensureCols_();
  const set = getSettings_();
  Object.keys(DEFAULTS).forEach(k => { if (set[k] === undefined) setSetting_(k, DEFAULTS[k]); });
  if (!getSettings_().ownerKey) setSetting_('ownerKey', Utilities.getUuid().replace(/-/g, ''));
  if (!getSettings_().photoFolderId) setSetting_('photoFolderId', DriveApp.createFolder(ss.getName() + ' Photos').getId());
  if (table_('Directors').length === 0) append_('Directors', { Id: id_(), Name: 'Owner', PIN: '1234', Role: 'owner', Color: '#0d8f8a', Joined: new Date(), Status: 'active', MustChange: true });
  ss.getSheetByName('Directors').getRange('D2:D1000').setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(ROLES, true).build());
  Logger.log('Set up. Sign in on the site as Owner with PIN 1234 and change it. Owner key for the main ycarehub: ' + getSettings_().ownerKey);
}

function doGet() { return json_({ ok: true, msg: 'ycarehub Directors API is running.' }); }

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    ensureCols_();
    const b = JSON.parse(e.postData.contents || '{}');
    const s = getSettings_();
    if (b.action === 'hello') return json_({ ok: true, title: s.title || 'Directors', needsCode: !!String(s.joinCode || '').trim() });
    if (b.action === 'login') return json_(login_(b));
    if (b.action === 'join') return json_(join_(b, s));
    /* the main ycarehub's owner can manage this copy with its Owner key */
    let me, viaKey = false;
    if (b.ownerKey) {
      if (!s.ownerKey || String(b.ownerKey) !== String(s.ownerKey)) return json_({ ok: false, error: 'That Owner key does not match this copy.' });
      me = { Id: '__owner', Name: 'ycarehub owner', Role: 'owner' }; viaKey = true;
    } else {
      me = byToken_(b.token);
      if (!me) return json_({ ok: false, error: 'Please sign in again.', signin: true });
      update_('Directors', me.Id, { LastActive: new Date() });
    }
    const admin = me.Role === 'owner' || me.Role === 'admin';
    const owner = me.Role === 'owner';
    if (viaKey && ['adminLoad', 'approve', 'resetPin', 'setRole', 'removePerson', 'settings', 'removePost'].indexOf(b.action) < 0) return json_({ ok: false, error: 'The Owner key can only manage people and settings.' });
    const fn = {
      me: () => meLoad_(me),
      changePin: () => changePin_(me, b),
      profile: () => saveProfile_(me, b),
      prefs: () => { const j = JSON.stringify(b.prefs && typeof b.prefs === 'object' ? b.prefs : {}); if (j.length > 45000) return { ok: false, error: 'Those settings are too big to save.' }; update_('Directors', me.Id, { Prefs: j }); return { ok: true, raw: true }; },
      noteSave: () => noteSave_(me, b),
      noteDelete: () => { const n = table_('Notes').find(r => r.Id === b.id && r.UserId === me.Id); if (n) remove_('Notes', n.Id); return meLoad_(me); },
      save: () => saveRef_(me, b),
      unsave: () => { table_('Saves').filter(r => r.UserId === me.Id && r.Ref === b.ref).forEach(r => remove_('Saves', r.Id)); return meLoad_(me); },
      day: () => { const r = table_('Saves').find(x => x.Id === b.id && x.UserId === me.Id); if (r) update_('Saves', r.Id, { Day: DAYS.indexOf(b.day) >= 0 ? b.day : '' }); return meLoad_(me); },
      board: () => board_(me, admin),
      post: () => post_(me, admin, b, s),
      comment: () => { const t = clip_(b.text, 1000); if (!t) return { ok: false, error: 'Write something first.' }; append_('Comments', { Id: id_(), PostId: b.postId, UserId: me.Id, Text: t, Ts: Date.now() }); return board_(me, admin); },
      thanks: () => { const have = table_('Thanks').find(r => r.PostId === b.postId && r.UserId === me.Id); if (have) remove_('Thanks', have.Id); else append_('Thanks', { Id: id_(), PostId: b.postId, UserId: me.Id }); return board_(me, admin); },
      removePost: () => removePost_(me, admin, b),
      removeComment: () => { const c = table_('Comments').find(r => r.Id === b.id); if (c && (c.UserId === me.Id || admin)) remove_('Comments', c.Id); return board_(me, admin); },
      approvePost: () => { need_(admin); update_('Posts', b.postId, { Status: 'live' }); return board_(me, admin); },
      person: () => person_(b.id),
      leave: () => { if (me.Role === 'owner' && table_('Directors').filter(r => r.Role === 'owner' && r.Status !== 'pending').length < 2) return { ok: false, error: 'You are the only owner. Make someone else an owner first.' }; purge_(me.Id); return { ok: true, left: true }; },
      upload: () => { if (!b.photo) return { ok: false, error: 'Pick a picture.' }; return { ok: true, raw: true, photoId: savePhoto_(b.photo, me.Name) }; },
      adminLoad: () => { need_(admin); return adminLoad_(viaKey); },
      approve: () => { need_(admin); return approve_(b); },
      resetPin: () => { need_(admin); return resetPin_(b); },
      setRole: () => { need_(admin); const p = table_('Directors').find(r => r.Id === b.id); if (!p) return { ok: false, error: 'Person not found.' }; if (ROLES.indexOf(b.role) < 0) return { ok: false, error: 'Pick a role.' }; if ((b.role === 'owner' || p.Role === 'owner') && !owner) return { ok: false, error: 'Only an owner can change owners.' }; update_('Directors', p.Id, { Role: b.role }); return adminLoad_(viaKey); },
      removePerson: () => { need_(admin); const p = table_('Directors').find(r => r.Id === b.id); if (!p) return { ok: false, error: 'Person not found.' }; if (p.Id === me.Id) return { ok: false, error: 'Use Leave on My page to remove yourself.' }; if (p.Role === 'owner' && !owner) return { ok: false, error: 'Only an owner can remove an owner.' }; purge_(p.Id); return adminLoad_(viaKey); },
      settings: () => { need_(admin); ['title', 'joinCode', 'welcome', 'approval'].forEach(k => { if (b[k] !== undefined) setSetting_(k, clip_(b[k], 300)); }); return adminLoad_(viaKey); },
      copies: () => { need_(owner); return { ok: true, raw: true, copies: table_('Copies').map(c => ({ id: c.Id, name: c.Name, siteUrl: c.SiteUrl, api: c.Api, key: c.OwnerKey })) }; },
      copySave: () => { need_(owner); const o = { Name: clip_(b.name, 80), SiteUrl: clip_(b.siteUrl, 300), Api: clip_(b.api, 300), OwnerKey: clip_(b.key, 100) }; if (!/^https:\/\/script\.google\.com\//.test(o.Api)) return { ok: false, error: 'Paste the copy\'s web app link (starts with https://script.google.com/).' }; if (b.id && rowOf_('Copies', b.id)) update_('Copies', b.id, o); else append_('Copies', Object.assign({ Id: id_() }, o)); return fn_copies_(); },
      copyDelete: () => { need_(owner); remove_('Copies', b.id); return fn_copies_(); }
    }[b.action];
    if (!fn) return json_({ ok: false, error: 'Unknown action' });
    return json_(Object.assign({ ok: true }, fn()));
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}
function fn_copies_() { return { ok: true, raw: true, copies: table_('Copies').map(c => ({ id: c.Id, name: c.Name, siteUrl: c.SiteUrl, api: c.Api, key: c.OwnerKey })) }; }

/* ---------- sign in ---------- */
function login_(b) {
  const name = String(b.name || '').trim().toLowerCase(), pin = String(b.pin || '').trim();
  const all = table_('Directors');
  const m = pin && all.find(r => String(r.Name).trim().toLowerCase() === name && r.Status !== 'pending' && String(r.PIN).trim() === pin);
  if (!m) {
    const p = all.find(r => String(r.Name).trim().toLowerCase() === name && r.Status === 'pending');
    return { ok: false, error: p ? 'Your request is waiting. You will get a PIN from the person who runs this site.' : 'That name and PIN did not match.' };
  }
  let token = m.Token;
  if (!token) { token = Utilities.getUuid(); update_('Directors', m.Id, { Token: token }); }
  return { ok: true, token: token, mustChange: isTrue_(m.MustChange) };
}
function join_(b, s) {
  const code = String(s.joinCode || '').trim();
  if (code && String(b.code || '').trim().toLowerCase() !== code.toLowerCase()) return { ok: false, error: 'That join code is not right. Ask the person who runs this site.' };
  const name = clip_(b.name, 40);
  if (name.length < 2) return { ok: false, error: 'Add your name.' };
  if (table_('Directors').some(m => String(m.Name).trim().toLowerCase() === name.toLowerCase())) return { ok: false, error: 'That name is taken. Try adding your last initial.' };
  append_('Directors', { Id: id_(), Name: name, PIN: '', Role: 'director', Site: clip_(b.site, 80), Color: '#0d8f8a', Joined: new Date(), Status: 'pending', Note: clip_(b.note, 200) });
  return { ok: true, raw: true };
}
function approve_(b) {
  const m = table_('Directors').find(r => r.Id === b.id);
  if (!m) return { ok: false, error: 'That request is gone.' };
  const pin = newPin_();
  update_('Directors', m.Id, { Status: 'active', PIN: pin, MustChange: true, Token: '', Role: ROLES.indexOf(b.role) > 0 ? b.role : 'director' });
  return Object.assign(adminLoad_(true), { pinFor: { name: m.Name, pin: pin } });
}
function resetPin_(b) {
  const m = table_('Directors').find(r => r.Id === b.id);
  if (!m) return { ok: false, error: 'Person not found.' };
  const pin = newPin_();
  update_('Directors', m.Id, { PIN: pin, MustChange: true, Token: '' });
  return Object.assign(adminLoad_(true), { pinFor: { name: m.Name, pin: pin } });
}
function changePin_(me, b) {
  const pin = String(b.pin || '').trim();
  if (!/^\d{4,8}$/.test(pin)) return { ok: false, error: 'Use 4 to 8 numbers.' };
  if (!isTrue_(me.MustChange) && String(b.oldPin || '').trim() !== String(me.PIN).trim()) return { ok: false, error: 'Your current PIN is not right.' };
  update_('Directors', me.Id, { PIN: pin, MustChange: false });
  return { ok: true, raw: true, changed: true };
}

/* ---------- my stuff ---------- */
function pub_(m) { return { id: m.Id, name: m.Name, role: m.Role, site: m.Site || '', job: m.JobTitle || '', bio: m.Bio || '', working: m.Working || '', color: m.Color || '#0d8f8a', banner: m.Banner || '', photoId: m.PhotoId || '', joined: m.Joined ? new Date(m.Joined).getTime() : 0, last: m.LastActive ? new Date(m.LastActive).getTime() : 0 }; }
function meLoad_(me) {
  const s = getSettings_();
  const fresh = table_('Directors').find(r => r.Id === me.Id) || me;
  return {
    ok: true, raw: true, title: s.title || 'Directors', welcome: s.welcome || '',
    me: Object.assign(pub_(fresh), { mustChange: isTrue_(fresh.MustChange), prefs: parse_(fresh.Prefs, {}) }),
    admin: fresh.Role === 'owner' || fresh.Role === 'admin',
    notes: table_('Notes').filter(n => n.UserId === me.Id).map(n => ({ id: n.Id, title: n.Title, text: n.Text, pinned: isTrue_(n.Pinned), ts: Number(n.Ts) || 0, updated: Number(n.Updated) || 0 })),
    saves: table_('Saves').filter(n => n.UserId === me.Id).map(n => ({ id: n.Id, ref: n.Ref, label: n.Label, day: n.Day || '', ts: Number(n.Ts) || 0 }))
  };
}
function saveProfile_(me, b) {
  const p = {};
  if (b.name !== undefined) {
    const nm = clip_(b.name, 40);
    if (nm.length < 2) return { ok: false, error: 'Add your name.' };
    if (table_('Directors').some(m => m.Id !== me.Id && String(m.Name).trim().toLowerCase() === nm.toLowerCase())) return { ok: false, error: 'That name is taken.' };
    p.Name = nm;
  }
  [['site', 'Site', 80], ['job', 'JobTitle', 80], ['bio', 'Bio', 1500], ['working', 'Working', 600], ['banner', 'Banner', 40]].forEach(([k, c, n]) => { if (b[k] !== undefined) p[c] = clip_(b[k], n); });
  if (b.color !== undefined && /^#[0-9a-f]{6}$/i.test(b.color)) p.Color = b.color;
  if (b.photoId !== undefined) p.PhotoId = clip_(b.photoId, 100);
  update_('Directors', me.Id, p);
  return meLoad_(me);
}
function noteSave_(me, b) {
  const t = clip_(b.text, 20000), ti = clip_(b.title, 120);
  if (b.id) {
    const n = table_('Notes').find(r => r.Id === b.id && r.UserId === me.Id);
    if (!n) return { ok: false, error: 'That note is gone.' };
    update_('Notes', n.Id, { Title: ti, Text: t, Pinned: !!b.pinned, Updated: Date.now() });
    return Object.assign(meLoad_(me), { savedId: n.Id });
  }
  const id = id_();
  append_('Notes', { Id: id, UserId: me.Id, Title: ti, Text: t, Pinned: !!b.pinned, Ts: Date.now(), Updated: Date.now() });
  return Object.assign(meLoad_(me), { savedId: id });
}
function saveRef_(me, b) {
  const ref = clip_(b.ref, 60);
  if (!/^[\w-]+$/.test(ref)) return { ok: false, error: 'Nothing to save.' };
  if (!table_('Saves').some(r => r.UserId === me.Id && r.Ref === ref)) append_('Saves', { Id: id_(), UserId: me.Id, Ref: ref, Label: clip_(b.label, 160), Day: DAYS.indexOf(b.day) >= 0 ? b.day : '', Ts: Date.now() });
  return meLoad_(me);
}

/* ---------- directors board ---------- */
function board_(me, admin) {
  const s = getSettings_();
  const people = table_('Directors').filter(m => m.Status !== 'pending').map(pub_);
  const thanks = table_('Thanks'), comments = table_('Comments');
  const posts = table_('Posts').filter(p => p.Status !== 'pending' || p.UserId === me.Id || admin).map(p => ({
    id: p.Id, uid: p.UserId, text: p.Text, ref: p.Ref || '', refLabel: p.RefLabel || '', photoId: p.PhotoId || '', ts: Number(p.Ts) || 0, status: p.Status || 'live',
    thanks: thanks.filter(t => t.PostId === p.Id).length, mine: thanks.some(t => t.PostId === p.Id && t.UserId === me.Id),
    comments: comments.filter(c => c.PostId === p.Id).map(c => ({ id: c.Id, uid: c.UserId, text: c.Text, ts: Number(c.Ts) || 0 })).sort((a, b) => a.ts - b.ts)
  })).sort((a, b) => b.ts - a.ts).slice(0, 200);
  return { ok: true, raw: true, title: s.title || 'Directors', welcome: s.welcome || '', people: people, posts: posts, admin: admin, approval: isTrue_(s.approval) };
}
function post_(me, admin, b, s) {
  const t = clip_(b.text, 3000);
  if (!t && !b.photoId) return { ok: false, error: 'Write something or add a picture.' };
  append_('Posts', { Id: id_(), UserId: me.Id, Text: t, Ref: /^[\w-]{0,60}$/.test(b.ref || '') ? (b.ref || '') : '', RefLabel: clip_(b.refLabel, 160), PhotoId: clip_(b.photoId, 100), Ts: Date.now(), Status: isTrue_(s.approval) && !admin ? 'pending' : 'live' });
  return board_(me, admin);
}
function removePost_(me, admin, b) {
  const p = table_('Posts').find(r => r.Id === b.postId);
  if (!p) return { ok: false, error: 'That post is gone.' };
  if (p.UserId !== me.Id && !admin) return { ok: false, error: 'You can only remove your own posts.' };
  keepRows_('Comments', r => r.PostId !== p.Id); keepRows_('Thanks', r => r.PostId !== p.Id);
  if (p.PhotoId) trash_(p.PhotoId);
  remove_('Posts', p.Id);
  return me.Id === '__owner' ? adminLoad_(true) : board_(me, admin);
}
function person_(id) {
  const m = table_('Directors').find(r => r.Id === id && r.Status !== 'pending');
  if (!m) return { ok: false, error: 'Person not found.' };
  return { ok: true, raw: true, person: pub_(m), posts: table_('Posts').filter(p => p.UserId === id && p.Status !== 'pending').map(p => ({ id: p.Id, text: p.Text, ref: p.Ref, refLabel: p.RefLabel, photoId: p.PhotoId, ts: Number(p.Ts) || 0 })).sort((a, b) => b.ts - a.ts).slice(0, 30) };
}

/* ---------- admin ---------- */
function adminLoad_() {
  const s = getSettings_(), posts = table_('Posts'), notes = table_('Notes'), saves = table_('Saves');
  return {
    ok: true, raw: true,
    settings: { title: s.title || 'Directors', joinCode: s.joinCode || '', welcome: s.welcome || '', approval: isTrue_(s.approval) },
    people: table_('Directors').map(m => Object.assign(pub_(m), { status: m.Status || 'active', note: m.Note || '', mustChange: isTrue_(m.MustChange), posts: posts.filter(p => p.UserId === m.Id).length, notes: notes.filter(n => n.UserId === m.Id).length, saves: saves.filter(n => n.UserId === m.Id).length })),
    pendingPosts: posts.filter(p => p.Status === 'pending').map(p => ({ id: p.Id, uid: p.UserId, text: p.Text, ts: Number(p.Ts) || 0 }))
  };
}
function purge_(id) {
  const m = table_('Directors').find(r => r.Id === id);
  table_('Posts').filter(p => p.UserId === id).forEach(p => { if (p.PhotoId) trash_(p.PhotoId); keepRows_('Comments', r => r.PostId !== p.Id); keepRows_('Thanks', r => r.PostId !== p.Id); });
  keepRows_('Posts', r => r.UserId !== id); keepRows_('Comments', r => r.UserId !== id); keepRows_('Thanks', r => r.UserId !== id);
  keepRows_('Notes', r => r.UserId !== id); keepRows_('Saves', r => r.UserId !== id);
  if (m && m.PhotoId) trash_(m.PhotoId);
  remove_('Directors', id);
}

/* ---------- pictures ---------- */
function savePhoto_(dataUrl, who) {
  const s = getSettings_();
  const folder = s.photoFolderId ? DriveApp.getFolderById(s.photoFolderId) : DriveApp.createFolder('ycarehub Directors Photos');
  const b64 = String(dataUrl).split(',').pop();
  if (b64.length > 4000000) throw new Error('That picture is too big.');
  const png = /^data:image\/png/.test(String(dataUrl));
  const file = folder.createFile(Utilities.newBlob(Utilities.base64Decode(b64), png ? 'image/png' : 'image/jpeg', (who || 'photo') + ' ' + new Date().toISOString().slice(0, 10) + (png ? '.png' : '.jpg')));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return file.getId();
}
function trash_(fileId) { try { DriveApp.getFileById(fileId).setTrashed(true); } catch (x) {} }

/* ---------- sheet helpers ---------- */
function sheet_(name) { return book_().getSheetByName(name); }
function table_(name) {
  const v = sheet_(name).getDataRange().getValues();
  const h = v.shift() || [];
  return v.filter(r => r[0] !== '').map(r => { const o = {}; h.forEach((k, i) => o[k] = r[i]); return o; });
}
function append_(name, obj) { sheet_(name).appendRow(TABS[name].map(k => obj[k] === undefined ? '' : obj[k])); }
function rowOf_(name, id) {
  const sh = sheet_(name); if (sh.getLastRow() < 2) return 0;
  const ids = sh.getRange(1, 1, sh.getLastRow(), 1).getValues();
  for (let i = 1; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 1;
  return 0;
}
function update_(name, id, patch) {
  const r = rowOf_(name, id); if (!r) return;
  const sh = sheet_(name);
  Object.keys(patch).forEach(k => { const c = TABS[name].indexOf(k); if (c >= 0) sh.getRange(r, c + 1).setValue(patch[k]); });
}
function remove_(name, id) { const r = rowOf_(name, id); if (r) sheet_(name).deleteRow(r); }
function keepRows_(name, test) {
  const sh = sheet_(name), v = sh.getDataRange().getValues(), h = v[0];
  const keep = v.slice(1).filter(r => { const o = {}; h.forEach((k, i) => o[k] = r[i]); return r[0] === '' || test(o); });
  if (keep.length === v.length - 1) return;
  if (v.length > 1) sh.getRange(2, 1, v.length - 1, h.length).clearContent();
  if (keep.length) sh.getRange(2, 1, keep.length, h.length).setValues(keep);
}
function getSettings_() { const o = {}; table_('Settings').forEach(r => o[r.Key] = r.Value); return o; }
function setSetting_(k, v) { const r = rowOf_('Settings', k); if (r) sheet_('Settings').getRange(r, 2).setValue(v); else sheet_('Settings').appendRow([k, v]); }
function byToken_(t) { return t ? table_('Directors').find(m => m.Token && m.Token === t && m.Status !== 'pending') : null; }
function ensureCols_() {
  Object.keys(TABS).forEach(name => {
    let sh = sheet_(name);
    if (!sh) { sh = book_().insertSheet(name); }
    const have = sh.getLastColumn() ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0] : [];
    TABS[name].forEach((h, i) => { if (have[i] !== h) sh.getRange(1, i + 1).setValue(h).setFontWeight('bold').setBackground('#0d8f8a').setFontColor('#ffffff'); });
  });
}
function isTrue_(v) { return v === true || String(v).toUpperCase() === 'TRUE'; }
function newPin_() { return String(Math.floor(1000 + Math.random() * 9000)); }
function parse_(v, d) { try { return v ? JSON.parse(v) : d; } catch (x) { return d; } }
function need_(ok) { if (!ok) throw new Error('Only an admin can do that.'); }
function clip_(v, n) { return String(v == null ? '' : v).trim().slice(0, n); }
function id_() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
