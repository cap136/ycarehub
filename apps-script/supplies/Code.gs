/**
 * Y Care County Supplies: Apps Script backend (v1.1, 2026-12-16: adds the Staff board and private notes for the Connection tab)
 * One Google Sheet for the whole county: inventory by location, requests for new items, and trades between sites.
 * The Supplies tab on ycarehub (and any copy of it) talks to this one script.
 *
 * SETUP
 * 1. SHEET_ID below is the "Y Care County Supplies" sheet. Run setup() once and approve the permissions.
 *    It makes any missing tabs and two codes in the Settings tab: staffCode (share with site staff) and adminCode (yours).
 * 2. Deploy > New deployment > Web app. Execute as: Me. Who has access: Anyone. Copy the link that ends in /exec.
 * 3. Put that link in data/supplies.js in the site's GitHub repo.
 * Nothing can be read or changed without a code. Keep children's names and information out of this sheet.
 *
 * UPDATING: paste this whole file over Code.gs, then Deploy > Manage deployments > pencil > New version > Deploy.
 */
const SHEET_ID = '142jaUsC_PcwbdESPBYMwR1LeqvCCsYlA5V4VOs8KvxU';
function book_() { return SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActive(); }

const TABS = {
  Settings: ['Key', 'Value'],
  Sites: ['Name', 'Type', 'District', 'Active'],
  Items: ['Id', 'Item', 'Category', 'Site', 'Qty', 'Unit', 'Low', 'Condition', 'Spot', 'Share', 'Notes', 'PhotoId', 'Updated', 'By'],
  Requests: ['Id', 'Item', 'Qty', 'Site', 'Kind', 'Need', 'Urgent', 'Why', 'FromItem', 'FromSite', 'Status', 'Note', 'By', 'Ts', 'Updated'],
  Trades: ['Id', 'Kind', 'Item', 'Qty', 'Site', 'Want', 'Notes', 'ItemId', 'Status', 'ToSite', 'By', 'Ts', 'Updated'],
  Replies: ['Id', 'Ref', 'Text', 'Site', 'By', 'Ts'],
  Log: ['When', 'Site', 'By', 'What'],
  Posts: ['Id', 'Kind', 'Text', 'Site', 'By', 'Ts', 'Pinned', 'Thanks'],
  PrivateNotes: ['Id', 'Kind', 'Text', 'Done', 'Ts', 'Updated']
};
const COND = ['New', 'Good', 'Worn', 'Needs repair'];
const SHARE = ['Keep', 'Can lend', 'Up for trade', 'Free to a site'];
const RSTAT = ['Waiting', 'Approved', 'Ordered', 'On the way', 'Got it', 'Not now'];
const PKIND = ['Idea', 'Shout-out', 'Question', 'Win'], NKIND = ['Idea', 'To do', 'Follow up', 'Plan'];
const COUNTY = 'County storage';

function setup() {
  const ss = book_();
  Object.keys(TABS).forEach(function (name) {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);
    if (sh.getLastRow() === 0) sh.appendRow(TABS[name]);
    sh.getRange(1, 1, 1, TABS[name].length).setFontWeight('bold').setBackground('#007ac9').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  });
  /* plain text, so an item named 3-4 or a date stays the way it was typed */
  [['Items', 'B2:D'], ['Items', 'F2:F'], ['Items', 'H2:L'], ['Requests', 'B2:B'], ['Requests', 'F2:F'], ['Trades', 'C2:C'], ['Settings', 'B2:B'], ['Sites', 'A2:C']].forEach(function (x) { ss.getSheetByName(x[0]).getRange(x[1]).setNumberFormat('@'); });
  const list = function (tab, a1, vals) { ss.getSheetByName(tab).getRange(a1).setDataValidation(SpreadsheetApp.newDataValidation().requireValueInList(vals, true).setAllowInvalid(true).build()); };
  list('Items', 'H2:H', COND); list('Items', 'J2:J', SHARE); list('Requests', 'K2:K', RSTAT);
  const s = settings_();
  if (!s.staffCode) setSetting_('staffCode', 'ycare-' + code_(5));
  if (!s.adminCode) setSetting_('adminCode', 'admin-' + code_(10));
  if (s.notifyEmail === undefined) setSetting_('notifyEmail', '');
  if (!table_('Sites').some(function (x) { return x.Name === COUNTY; })) append_('Sites', { Name: COUNTY, Type: 'County', District: 'County', Active: true });
  Logger.log('Ready. The staff code and your admin code are in the Settings tab.');
}

function doGet() { return json_({ ok: true, msg: 'Y Care County Supplies is running.' }); }

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    const b = JSON.parse((e.postData && e.postData.contents) || '{}');
    /* the sign-in page needs the location names before anyone has typed a code */
    if (b.action === 'hello') return json_({ ok: true, sites: table_('Sites').filter(function (x) { return x.Active === '' || isTrue_(x.Active); }).map(function (x) { return [String(x.Name), String(x.District || 'Other')]; }) });
    const me = who_(b);
    if (BOARD[b.action]) { ensure_('Posts'); ensure_('PrivateNotes'); const more = BOARD[b.action](me, b) || {}; return json_(Object.assign(board_(me), more)); }
    const fn = ACT[b.action];
    if (!fn) throw new Error('Unknown action');
    const extra = fn(me, b) || {};
    return json_(Object.assign(load_(me), extra));
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err), signin: !!err.signin });
  } finally { try { lock.releaseLock(); } catch (x) {} }
}

/* ---------- who is asking ---------- */
function who_(b) {
  const s = settings_(), cache = CacheService.getScriptCache(), bad = Number(cache.get('bad') || 0);
  const fail = function (m) { const x = new Error(m); x.signin = true; throw x; };
  if (bad >= 40) fail('Too many wrong codes. Try again in 10 minutes.');
  const c = String(b.code || '').trim().toLowerCase();
  const admin = !!s.adminCode && c === String(s.adminCode).trim().toLowerCase(), staff = !!s.staffCode && c === String(s.staffCode).trim().toLowerCase();
  if (!c || (!admin && !staff)) { if (c) cache.put('bad', String(bad + 1), 600); fail(c ? 'That code did not match. Check it with your coordinator.' : 'Type your staff code.'); }
  const name = clip_(b.name, 40), site = String(b.site || '');
  if (name.length < 2) fail('Add your name.');
  if (!table_('Sites').some(function (x) { return String(x.Name) === site; })) fail('Pick your location.');
  return { name: name, site: site, admin: admin };
}
function mine_(me, site) { return me.admin || me.site === site; }
function need_(ok, m) { if (!ok) throw new Error(m || 'Only the coordinator can do that.'); }

/* ---------- everything the page shows ---------- */
function load_(me) {
  const s = settings_();
  const out = {
    ok: true, me: me,
    sites: table_('Sites').map(function (x) { return { name: String(x.Name), type: String(x.Type || ''), district: String(x.District || ''), active: x.Active === '' || isTrue_(x.Active) }; }),
    items: items_().map(function (x) { return { id: String(x.Id), item: String(x.Item), cat: String(x.Category || ''), site: String(x.Site || ''), qty: num_(x.Qty), unit: String(x.Unit || ''), low: x.Low === '' ? '' : num_(x.Low), cond: String(x.Condition || ''), spot: String(x.Spot || ''), share: String(x.Share || 'Keep'), notes: String(x.Notes || ''), photo: String(x.PhotoId || ''), ts: time_(x.Updated), by: String(x.By || '') }; }),
    requests: table_('Requests').map(function (x) { return { id: String(x.Id), item: String(x.Item), qty: num_(x.Qty), site: String(x.Site), kind: String(x.Kind), need: day_(x.Need), urgent: isTrue_(x.Urgent), why: String(x.Why || ''), fromItem: String(x.FromItem || ''), fromSite: String(x.FromSite || ''), status: String(x.Status), note: String(x.Note || ''), by: String(x.By), ts: time_(x.Ts), up: time_(x.Updated) }; }),
    trades: table_('Trades').map(function (x) { return { id: String(x.Id), kind: String(x.Kind), item: String(x.Item), qty: num_(x.Qty), site: String(x.Site), want: String(x.Want || ''), notes: String(x.Notes || ''), itemId: String(x.ItemId || ''), status: String(x.Status), to: String(x.ToSite || ''), by: String(x.By), ts: time_(x.Ts), up: time_(x.Updated) }; }),
    replies: table_('Replies').map(function (x) { return { id: String(x.Id), ref: String(x.Ref), text: String(x.Text), site: String(x.Site), by: String(x.By), ts: time_(x.Ts) }; })
  };
  if (me.admin) {
    out.settings = { staffCode: String(s.staffCode || ''), notifyEmail: String(s.notifyEmail || '') };
    const L = table_('Log'); out.log = L.slice(-150).reverse().map(function (x) { return { ts: time_(x.When), site: String(x.Site), by: String(x.By), what: String(x.What) }; });
  }
  return out;
}
/* rows typed straight into the sheet get an Id the first time they're read */
function items_() {
  const sh = sheet_('Items'), n = sh.getLastRow(); if (n < 2) return [];
  const v = sh.getRange(2, 1, n - 1, TABS.Items.length).getValues(); let ch = false;
  v.forEach(function (r) { if (!r[0] && String(r[1]).trim()) { r[0] = id_(); ch = true; } });
  if (ch) sh.getRange(2, 1, v.length, 1).setValues(v.map(function (r) { return [r[0]]; }));
  return v.filter(function (r) { return r[0] && String(r[1]).trim(); }).map(function (r) { const o = {}; TABS.Items.forEach(function (k, i) { o[k] = r[i]; }); return o; });
}

/* ---------- actions ---------- */
const ACT = {
  load: function () {},

  itemsAdd: function (me, b) {
    const L = (b.items || []).slice(0, 300); need_(L.length, 'Nothing to add.');
    const have = items_(), fresh = []; let added = 0, changed = 0, firstId = '';
    L.forEach(function (x) {
      const nm = clip_(x.item, 120), site = String(x.site || me.site); if (!nm) return;
      need_(mine_(me, site), 'You can add items for ' + me.site + '. Ask the coordinator to change other locations.'); needSite_(site);
      const old = have.find(function (h) { return String(h.Site) === site && String(h.Item).trim().toLowerCase() === nm.toLowerCase(); });
      if (old) { const q = b.mode === 'set' ? qty_(x.qty) : num_(old.Qty) + qty_(x.qty); old.Qty = q; const p = { Qty: q, Updated: Date.now(), By: me.name }; if (x.photo) p.PhotoId = clip_(x.photo, 100); update_('Items', old.Id, p); changed++; firstId = firstId || old.Id; return; }
      const row = { Id: id_(), Item: nm, Category: clip_(x.cat, 60), Site: site, Qty: qty_(x.qty), Unit: clip_(x.unit, 30), Low: x.low === '' || x.low == null ? '' : qty_(x.low), Condition: pick_(x.cond, COND, 'Good'), Spot: clip_(x.spot, 120), Share: pick_(x.share, SHARE, 'Keep'), Notes: clip_(x.notes, 500), PhotoId: clip_(x.photo, 100), Updated: Date.now(), By: me.name };
      fresh.push(row); have.push(row); added++; firstId = firstId || row.Id;
    });
    if (fresh.length) appendAll_('Items', fresh);
    log_(me, L.length === 1 ? (b.mode === 'set' ? 'Counted ' : 'Added ') + qty_(L[0].qty) + ' ' + clip_(L[0].item, 120) : 'Logged ' + (added + changed) + ' items');
    return { added: added, changed: changed, savedId: firstId };
  },
  itemSave: function (me, b) {
    const x = item_(b.id), p = b.patch || {}, o = {};
    need_(mine_(me, String(x.Site)), 'That item belongs to ' + x.Site + '.');
    if (p.item !== undefined) { need_(clip_(p.item, 120), 'Items need a name.'); o.Item = clip_(p.item, 120); }
    [['cat', 'Category', 60], ['unit', 'Unit', 30], ['spot', 'Spot', 120], ['notes', 'Notes', 500], ['photo', 'PhotoId', 100]].forEach(function (f) { if (p[f[0]] !== undefined) o[f[1]] = clip_(p[f[0]], f[2]); });
    if (p.qty !== undefined) o.Qty = qty_(p.qty);
    if (p.low !== undefined) o.Low = p.low === '' ? '' : qty_(p.low);
    if (p.cond !== undefined) o.Condition = pick_(p.cond, COND, 'Good');
    if (p.share !== undefined) o.Share = pick_(p.share, SHARE, 'Keep');
    if (p.site !== undefined && p.site !== String(x.Site)) { need_(me.admin, 'Use a request or trade to move items to another location.'); needSite_(p.site); o.Site = p.site; log_(me, 'Moved ' + x.Item + ' from ' + x.Site + ' to ' + p.site); }
    if (o.Qty !== undefined && o.Qty !== num_(x.Qty)) log_(me, x.Item + ' at ' + x.Site + ': ' + num_(x.Qty) + ' to ' + o.Qty);
    o.Updated = Date.now(); o.By = me.name; update_('Items', x.Id, o);
  },
  qty: function (me, b) {
    const x = item_(b.id); need_(mine_(me, String(x.Site)), 'That item belongs to ' + x.Site + '.');
    const q = Math.max(0, num_(x.Qty) + Math.max(-999, Math.min(999, Number(b.by) || 0)));
    update_('Items', x.Id, { Qty: q, Updated: Date.now(), By: me.name }); log_(me, x.Item + ' at ' + x.Site + ': ' + num_(x.Qty) + ' to ' + q);
  },
  itemDelete: function (me, b) { const x = item_(b.id); need_(mine_(me, String(x.Site)), 'That item belongs to ' + x.Site + '.'); log_(me, 'Deleted ' + num_(x.Qty) + ' ' + x.Item + ' at ' + x.Site); remove_('Items', x.Id); },
  photo: function (me, b) { return { photoId: photo_(b.photo, me.site) }; },

  reqAdd: function (me, b) {
    let item = clip_(b.item, 120), from = null; const site = String(b.site || me.site); need_(mine_(me, site), 'You can ask for ' + me.site + '.'); needSite_(site);
    if (b.fromItem) { from = item_(b.fromItem); item = String(from.Item); need_(String(from.Site) !== site, 'That item is already at your location.'); }
    need_(item, 'Type the item you need.');
    const r = { Id: id_(), Item: item, Qty: Math.max(1, qty_(b.qty || 1)), Site: site, Kind: from ? 'From another site' : 'New item', Need: /^\d{4}-\d\d-\d\d$/.test(b.need || '') ? b.need : '', Urgent: !!b.urgent, Why: clip_(b.why, 500), FromItem: from ? from.Id : '', FromSite: from ? String(from.Site) : '', Status: 'Waiting', Note: '', By: me.name, Ts: Date.now(), Updated: Date.now() };
    append_('Requests', r); log_(me, 'Asked for ' + r.Qty + ' ' + item + (from ? ' from ' + from.Site : ''));
    mail_((r.Urgent ? 'Urgent: ' : '') + site + ' needs ' + r.Qty + ' ' + item, me.name + ' at ' + site + ' asked for ' + r.Qty + ' ' + item + (from ? ' from ' + from.Site : '') + '.' + (r.Need ? '\nNeeded by ' + r.Need : '') + (r.Why ? '\n' + r.Why : ''));
    return { savedId: r.Id };
  },
  reqSet: function (me, b) {
    const r = row_('Requests', b.id, 'That request is gone.'), asker = me.site === String(r.Site), giver = !!r.FromSite && me.site === String(r.FromSite), o = { Updated: Date.now() };
    need_(me.admin || asker || giver, 'Only ' + r.Site + ' or the coordinator can change this.');
    if (b.status !== undefined && b.status !== String(r.Status)) {
      need_(RSTAT.indexOf(b.status) >= 0, 'Pick a status.');
      need_(String(r.Status) !== 'Got it', 'This one is finished. The items were already added.');
      need_(me.admin || (asker && b.status === 'Got it' && (!r.FromSite || ['Approved', 'On the way'].indexOf(String(r.Status)) >= 0)) || (giver && ['Waiting', 'Approved', 'On the way', 'Not now'].indexOf(b.status) >= 0), r.FromSite && asker ? r.FromSite + ' needs to say yes first.' : 'The coordinator updates this.');
      o.Status = b.status; log_(me, r.Item + ' for ' + r.Site + ': ' + b.status);
      if (b.status === 'Got it') move_(me, String(r.Item), num_(r.Qty), String(r.FromItem || ''), String(r.Site));
    }
    if (b.note !== undefined) { need_(me.admin || giver); o.Note = clip_(b.note, 500); }
    update_('Requests', r.Id, o);
  },
  reqDelete: function (me, b) { const r = row_('Requests', b.id, 'That request is gone.'); need_(me.admin || (me.site === String(r.Site) && String(r.Status) === 'Waiting'), 'The coordinator is already working on this one.'); keep_('Replies', 'Ref', r.Id); remove_('Requests', r.Id); log_(me, 'Took back the request for ' + r.Item); },

  tradeAdd: function (me, b) {
    const site = String(b.site || me.site); need_(mine_(me, site), 'You can post for ' + me.site + '.'); needSite_(site);
    let item = clip_(b.item, 120), it = null; if (b.itemId) { it = item_(b.itemId); need_(String(it.Site) === site, 'That item is at ' + it.Site + '.'); item = String(it.Item); }
    need_(item, 'Type the item.');
    const t = { Id: id_(), Kind: b.kind === 'need' ? 'need' : 'have', Item: item, Qty: Math.max(1, qty_(b.qty || 1)), Site: site, Want: clip_(b.want, 200), Notes: clip_(b.notes, 500), ItemId: it ? it.Id : '', Status: 'Open', ToSite: '', By: me.name, Ts: Date.now(), Updated: Date.now() };
    append_('Trades', t); log_(me, 'Posted a trade: ' + (t.Kind === 'need' ? 'needs ' : 'has ') + t.Qty + ' ' + item); return { savedId: t.Id };
  },
  tradeAgree: function (me, b) {
    const t = row_('Trades', b.id, 'That trade is gone.'); need_(mine_(me, String(t.Site)), 'Only ' + t.Site + ' can agree.'); need_(String(t.Status) === 'Open', 'This one is already settled.'); needSite_(b.to); need_(b.to !== String(t.Site), 'Pick the other location.');
    update_('Trades', t.Id, { Status: 'Agreed', ToSite: b.to, Updated: Date.now() }); log_(me, 'Agreed with ' + b.to + ' on ' + t.Item);
    mail_('Trade agreed: ' + t.Item, t.Site + ' and ' + b.to + ' agreed on ' + num_(t.Qty) + ' ' + t.Item + '.' + (t.Want ? '\nIn return: ' + t.Want : ''));
  },
  tradeUndo: function (me, b) { const t = row_('Trades', b.id, 'That trade is gone.'); need_(mine_(me, String(t.Site)) || me.site === String(t.ToSite)); need_(String(t.Status) === 'Agreed', 'This one is finished.'); update_('Trades', t.Id, { Status: 'Open', ToSite: '', Updated: Date.now() }); },
  tradeDone: function (me, b) {
    const t = row_('Trades', b.id, 'That trade is gone.'); need_(mine_(me, String(t.Site)) || me.site === String(t.ToSite), 'Only the two locations can finish this.'); need_(String(t.Status) === 'Agreed', 'Agree with a location first.');
    if (String(t.Kind) === 'need') { const src = items_().find(function (x) { return String(x.Site) === String(t.ToSite) && String(x.Item).trim().toLowerCase() === String(t.Item).trim().toLowerCase(); }); move_(me, String(t.Item), num_(t.Qty), src ? src.Id : '', String(t.Site)); }
    else move_(me, String(t.Item), num_(t.Qty), String(t.ItemId || ''), String(t.ToSite));
    update_('Trades', t.Id, { Status: 'Done', Updated: Date.now() }); log_(me, 'Finished the trade for ' + t.Item);
  },
  tradeDelete: function (me, b) { const t = row_('Trades', b.id, 'That trade is gone.'); need_(mine_(me, String(t.Site)), 'Only ' + t.Site + ' can take this down.'); keep_('Replies', 'Ref', t.Id); remove_('Trades', t.Id); },
  reply: function (me, b) {
    const ref = String(b.ref || ''), ok = rowOf_('Trades', ref) || rowOf_('Requests', ref); need_(ok, 'That post is gone.'); const t = clip_(b.text, 500); need_(t, 'Write something first.');
    append_('Replies', { Id: id_(), Ref: ref, Text: t, Site: me.site, By: me.name, Ts: Date.now() });
  },
  replyDelete: function (me, b) { const r = row_('Replies', b.id, 'That note is gone.'); need_(me.admin || (String(r.Site) === me.site && String(r.By) === me.name), 'You can delete your own notes.'); remove_('Replies', r.Id); },

  siteAdd: function (me, b) { need_(me.admin); const n = clip_(b.name_, 80); need_(n, 'Type a name.'); need_(!table_('Sites').some(function (x) { return String(x.Name).toLowerCase() === n.toLowerCase(); }), 'That location is already listed.'); append_('Sites', { Name: n, Type: clip_(b.type, 60) || 'Other', District: clip_(b.district, 60), Active: true }); },
  siteSave: function (me, b) {
    need_(me.admin); needSite_(b.old); const o = {};
    if (b.active !== undefined) { need_(b.old !== COUNTY || b.active, 'County storage stays on.'); o.Active = !!b.active; }
    const n = b.to === undefined ? '' : clip_(b.to, 80);
    if (n && n !== b.old) {
      need_(b.old !== COUNTY, 'County storage keeps its name.'); need_(!table_('Sites').some(function (x) { return String(x.Name).toLowerCase() === n.toLowerCase() && String(x.Name) !== b.old; }), 'That name is taken.');
      o.Name = n; [['Items', 'Site'], ['Requests', 'Site'], ['Requests', 'FromSite'], ['Trades', 'Site'], ['Trades', 'ToSite'], ['Replies', 'Site'], ['Posts', 'Site']].forEach(function (x) { if (sheet_(x[0])) rename_(x[0], x[1], b.old, n); });
    }
    update_('Sites', b.old, o); return n && me.site === b.old ? (me.site = n, { movedTo: n }) : {};
  },
  settings: function (me, b) { need_(me.admin); if (b.notifyEmail !== undefined) { const m = clip_(b.notifyEmail, 120); need_(!m || /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(m), 'Check that email address.'); setSetting_('notifyEmail', m); } if (b.newCode) setSetting_('staffCode', 'ycare-' + code_(5)); }
};

/* ---------- Connection tab: Staff board (staff code) and private notes (coordinator code only) ---------- */
function ensure_(name) { const ss = book_(); if (ss.getSheetByName(name)) return; const sh = ss.insertSheet(name); sh.appendRow(TABS[name]); sh.getRange(1, 1, 1, TABS[name].length).setFontWeight('bold').setBackground('#007ac9').setFontColor('#ffffff'); sh.setFrozenRows(1); sh.getRange(2, 3, 2000, 1).setNumberFormat('@'); }
function thanks_(v) { try { const a = JSON.parse(String(v || '[]')); return Array.isArray(a) ? a : []; } catch (x) { return []; } }
function board_(me) {
  const P = table_('Posts'), ids = {}; P.forEach(function (p) { ids[String(p.Id)] = 1; });
  const who = me.name + ', ' + me.site;
  const out = { ok: true, me: me,
    posts: P.map(function (p) { const t = thanks_(p.Thanks); return { id: String(p.Id), kind: String(p.Kind), text: String(p.Text), site: String(p.Site), by: String(p.By), ts: time_(p.Ts), pin: isTrue_(p.Pinned), thanks: t.length, mine: t.indexOf(who) >= 0 }; }),
    replies: table_('Replies').filter(function (r) { return ids[String(r.Ref)]; }).map(function (r) { return { id: String(r.Id), ref: String(r.Ref), text: String(r.Text), site: String(r.Site), by: String(r.By), ts: time_(r.Ts) }; }) };
  if (me.admin) out.notes = table_('PrivateNotes').map(function (n) { return { id: String(n.Id), kind: String(n.Kind), text: String(n.Text), done: isTrue_(n.Done), ts: time_(n.Ts) }; });
  return out;
}
function own_(me, r) { return me.admin || (String(r.Site) === me.site && String(r.By) === me.name); }
const BOARD = {
  board: function () {},
  postAdd: function (me, b) { const t = clip_(b.text, 1500); need_(t, 'Write something first.'); const p = { Id: id_(), Kind: pick_(b.kind, PKIND, 'Idea'), Text: t, Site: me.site, By: me.name, Ts: Date.now(), Pinned: false, Thanks: '[]' }; append_('Posts', p); return { savedId: p.Id }; },
  postDelete: function (me, b) { const p = row_('Posts', b.id, 'That post is gone.'); need_(own_(me, p), 'You can delete your own posts.'); keep_('Replies', 'Ref', p.Id); remove_('Posts', p.Id); },
  postPin: function (me, b) { need_(me.admin); row_('Posts', b.id, 'That post is gone.'); update_('Posts', b.id, { Pinned: !!b.on }); },
  postThanks: function (me, b) { const p = row_('Posts', b.id, 'That post is gone.'), w = me.name + ', ' + me.site; let L = thanks_(p.Thanks); L = L.indexOf(w) >= 0 ? L.filter(function (x) { return x !== w; }) : L.concat(w).slice(-300); update_('Posts', p.Id, { Thanks: JSON.stringify(L) }); },
  postReply: function (me, b) { row_('Posts', b.ref, 'That post is gone.'); const t = clip_(b.text, 500); need_(t, 'Write something first.'); append_('Replies', { Id: id_(), Ref: String(b.ref), Text: t, Site: me.site, By: me.name, Ts: Date.now() }); },
  postReplyDelete: function (me, b) { const r = row_('Replies', b.id, 'That reply is gone.'); need_(own_(me, r), 'You can delete your own replies.'); remove_('Replies', r.Id); },
  noteAdd: function (me, b) { need_(me.admin); const t = clip_(b.text, 3000); need_(t, 'Write something first.'); append_('PrivateNotes', { Id: id_(), Kind: pick_(b.kind, NKIND, 'Idea'), Text: t, Done: false, Ts: Date.now(), Updated: Date.now() }); },
  noteSave: function (me, b) { need_(me.admin); row_('PrivateNotes', b.id, 'That note is gone.'); const o = { Updated: Date.now() }; if (b.text !== undefined) { need_(clip_(b.text, 3000), 'Notes need some words.'); o.Text = clip_(b.text, 3000); } if (b.done !== undefined) o.Done = !!b.done; if (b.kind !== undefined) o.Kind = pick_(b.kind, NKIND, 'Idea'); update_('PrivateNotes', b.id, o); },
  noteDelete: function (me, b) { need_(me.admin); remove_('PrivateNotes', b.id); }
};

/* take from one place (if we know which row) and add to another */
function move_(me, item, qty, fromId, to) {
  const all = items_(), src = fromId && all.find(function (x) { return String(x.Id) === fromId; }), dst = all.find(function (x) { return String(x.Site) === to && String(x.Item).trim().toLowerCase() === item.trim().toLowerCase(); });
  if (src) { need_(num_(src.Qty) >= qty, src.Site + ' only has ' + num_(src.Qty) + ' ' + src.Item + ' now. Change the count first.'); update_('Items', src.Id, { Qty: num_(src.Qty) - qty, Updated: Date.now(), By: me.name }); }
  if (dst) update_('Items', dst.Id, { Qty: num_(dst.Qty) + qty, Updated: Date.now(), By: me.name });
  else append_('Items', { Id: id_(), Item: item, Category: src ? src.Category : '', Site: to, Qty: qty, Unit: src ? src.Unit : '', Low: '', Condition: src ? src.Condition : 'New', Spot: '', Share: 'Keep', Notes: '', PhotoId: src ? src.PhotoId : '', Updated: Date.now(), By: me.name });
  log_(me, 'Moved ' + qty + ' ' + item + (src ? ' from ' + src.Site : '') + ' to ' + to);
}

/* ---------- helpers ---------- */
function photo_(d, who) {
  const m = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+\/=]+)$/.exec(String(d || '')); need_(m, 'Pick a picture.'); need_(m[2].length < 3000000, 'That picture is too big.');
  let f = settings_().photoFolderId; if (!f) { f = DriveApp.createFolder('Y Care County Supplies Photos').getId(); setSetting_('photoFolderId', f); }
  const file = DriveApp.getFolderById(f).createFile(Utilities.newBlob(Utilities.base64Decode(m[2]), 'image/' + m[1], who + ' ' + id_() + (m[1] === 'png' ? '.png' : '.jpg')));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); return file.getId();
}
function mail_(subject, body) { const to = String(settings_().notifyEmail || '').trim(); if (!to) return; try { MailApp.sendEmail(to, 'Y Care supplies: ' + subject.slice(0, 140), body + '\n\nOpen the Supplies tab on ycarehub to answer.'); } catch (x) {} }
function log_(me, what) { append_('Log', { When: new Date(), Site: me.site, By: me.name, What: what }); }
function item_(id) { const x = items_().find(function (r) { return String(r.Id) === String(id); }); need_(x, 'That item is gone. Refresh the page.'); return x; }
function row_(tab, id, msg) { const x = table_(tab).find(function (r) { return String(r[TABS[tab][0]]) === String(id); }); need_(x, msg); return x; }
function needSite_(n) { need_(table_('Sites').some(function (x) { return String(x.Name) === String(n); }), 'Pick a location from the list.'); }
function sheet_(name) { return book_().getSheetByName(name); }
function table_(name) { const sh = sheet_(name), n = sh.getLastRow(); if (n < 2) return []; return sh.getRange(2, 1, n - 1, TABS[name].length).getValues().filter(function (r) { return r[0] !== ''; }).map(function (r) { const o = {}; TABS[name].forEach(function (k, i) { o[k] = r[i]; }); return o; }); }
function line_(name, o) { return TABS[name].map(function (k) { return safe_(o[k] === undefined ? '' : o[k]); }); }
function append_(name, o) { appendAll_(name, [o]); }
function appendAll_(name, L) { const sh = sheet_(name); sh.getRange(sh.getLastRow() + 1, 1, L.length, TABS[name].length).setValues(L.map(function (o) { return line_(name, o); })); }
function rowOf_(name, id) { const sh = sheet_(name), n = sh.getLastRow(); if (n < 2) return 0; const v = sh.getRange(2, 1, n - 1, 1).getValues(); for (let i = 0; i < v.length; i++) if (String(v[i][0]) === String(id)) return i + 2; return 0; }
function update_(name, id, o) { const r = rowOf_(name, id); if (!r) return; const sh = sheet_(name), g = sh.getRange(r, 1, 1, TABS[name].length), v = g.getValues()[0]; TABS[name].forEach(function (k, i) { v[i] = safe_(o[k] !== undefined ? o[k] : v[i]); }); g.setValues([v]); }
function remove_(name, id) { const r = rowOf_(name, id); if (r) sheet_(name).deleteRow(r); }
function keep_(name, col, not) { table_(name).filter(function (x) { return String(x[col]) === String(not); }).forEach(function (x) { remove_(name, x.Id); }); }
function rename_(name, col, a, b) { const sh = sheet_(name), n = sh.getLastRow(); if (n < 2) return; const g = sh.getRange(2, TABS[name].indexOf(col) + 1, n - 1, 1); g.setValues(g.getValues().map(function (r) { return [safe_(String(r[0]) === a ? b : r[0])]; })); }
function settings_() { const o = {}; table_('Settings').forEach(function (r) { o[r.Key] = r.Value; }); return o; }
function setSetting_(k, v) { if (rowOf_('Settings', k)) update_('Settings', k, { Value: v }); else append_('Settings', { Key: k, Value: v }); }
/* words that start with = or + must not turn into a formula */
function safe_(v) { return typeof v === 'string' && /^[=+]/.test(v) ? "'" + v : v; }
function clip_(v, n) { return String(v == null ? '' : v).trim().slice(0, n); }
function num_(v) { const n = Number(v); return isFinite(n) ? n : 0; }
function qty_(v) { return Math.max(0, Math.min(99999, Math.round(num_(v)))); }
function pick_(v, L, d) { return L.indexOf(v) >= 0 ? v : d; }
function isTrue_(v) { return v === true || String(v).toUpperCase() === 'TRUE'; }
function time_(v) { return v instanceof Date ? v.getTime() : num_(v); }
function day_(v) { return v instanceof Date ? Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd') : String(v || ''); }
function id_() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function code_(n) { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = ''; const u = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''); for (let i = 0; i < n; i++) s += a[parseInt(u.substr(i * 3, 3), 16) % a.length]; return s; }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
