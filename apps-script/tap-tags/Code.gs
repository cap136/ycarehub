/* Tap Tags v1.0 (Dec 21 2026): a sheet you can fill in by tapping an NFC sticker or scanning a QR code.
   Each row of the Tags tab is one sticker. Its link opens a page with that row's buttons; every tap adds a row to the Taps tab.

   SET UP A COPY (about 5 minutes)
   1. In the sheet: Extensions > Apps Script. Pick "setup" at the top, tap Run, and approve the permissions.
   2. Deploy > New deployment > gear > Web app. Execute as: Me. Who has access: Anyone. Deploy. Copy the link that ends in /exec.
   3. Paste that link in the Settings tab next to "Web app link". The links and QR codes fill in on the Tags tab.

   BUTTONS column, separated by commas:
     Took 1 (-1)      changes the count        All out (=0)     sets the count
     Check in (start) / Check out (stop)       logs the time in between
     Wiped down                                just logs that it happened
   Anyone who has a link can open it, so the staff PIN is what protects the sheet. Don't put children's names in it. */
const TAGS = ['Tag ID', 'Name', 'Place', 'Buttons', 'Count', 'Warn at', 'Ask for', 'Active', 'Link (NFC or QR)', 'QR code'];
const TAPS = ['When', 'Tag ID', 'Name', 'Place', 'Button', 'Change', 'Count after', 'Time', 'Note', 'By'];
const ss_ = function () { return SpreadsheetApp.getActive(); };

function onOpen() { SpreadsheetApp.getUi().createMenu('Tap Tags').addItem('Print labels', 'labels').addItem('Set up or repair this sheet', 'setup').addToUi(); }

function setup() {
  tab_('Tags', TAGS); tab_('Taps', TAPS); const s = tab_('Settings', ['Setting', 'Value', 'What it does']);
  [['Web app link', '', 'Paste the link that ends in /exec here. Links and QR codes on the Tags tab fill in from it.'],
   ['Staff PIN', String(Math.floor(100000 + Math.random() * 900000)), 'Typed once on each phone. Make your own any time.'],
   ['Title', 'Tap Tags', 'Shows at the top of the phone page.']].forEach(function (r) {
    const L = s.getRange(1, 1, Math.max(1, s.getLastRow()), 2).getValues(), i = L.findIndex(function (x) { return x[0] === r[0]; });
    if (i < 0) s.appendRow(r); else if (String(L[i][1]) === '' && r[1]) s.getRange(i + 1, 2).setValue(r[1]); });
  s.getRange('B2:B').setNumberFormat('@');
  const t = ss_().getSheetByName('Tags');
  /* insertCheckboxes unchecks everything, so put the checks back */
  const act = t.getRange('H2:H200'), on = act.getValues().map(function (r) { return [r[0] === true || String(r[0]).toUpperCase() === 'TRUE']; });
  act.insertCheckboxes(); act.setValues(on);
  t.getRange('I2').setFormula('=ARRAYFORMULA(IF((A2:A="")+(Settings!B2=""),"",Settings!B2&"?t="&A2:A))');
  t.getRange('J2').setFormula('=ARRAYFORMULA(IF(I2:I="","",IMAGE("https://quickchart.io/qr?size=300&margin=1&text="&ENCODEURL(I2:I))))');
}
function tab_(name, cols) { let sh = ss_().getSheetByName(name); if (!sh) sh = ss_().insertSheet(name); if (sh.getLastRow() < 1) { sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold'); sh.setFrozenRows(1); } return sh; }
function set_() { const o = {}; ss_().getSheetByName('Settings').getDataRange().getDisplayValues().forEach(function (r) { o[r[0]] = String(r[1]).trim(); }); return o; }

/* ---------- the phone page ---------- */
function doGet(e) {
  const id = String((e && e.parameter && e.parameter.t) || '').slice(0, 60), title = set_().Title || 'Tap Tags';
  return HtmlService.createHtmlOutput(PAGE.replace('__ID__', JSON.stringify(id).replace(/</g, '\\u003c'))).setTitle(title).addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
function check_(pin) {
  const want = set_()['Staff PIN'], c = CacheService.getScriptCache(), bad = Number(c.get('bad') || 0);
  if (!want) throw new Error('This sheet has no Staff PIN yet. Add one in the Settings tab.');
  if (bad >= 30) throw new Error('Too many wrong PINs. Try again in 10 minutes.');
  if (String(pin || '').trim() !== want) { if (pin) c.put('bad', String(bad + 1), 600); throw new Error('PIN'); }
}
function row_(id) {
  const sh = ss_().getSheetByName('Tags'), n = sh.getLastRow(); if (n < 2) throw new Error('No tags yet.');
  const v = sh.getRange(2, 1, n - 1, 8).getValues(), i = v.findIndex(function (r) { return String(r[0]) === id && r[7] !== false && String(r[7]).toUpperCase() !== 'FALSE'; });
  if (i < 0) throw new Error("This sticker isn't on the list, or it's turned off."); return { sh: sh, at: i + 2, r: v[i] };
}
function buttons_(s) { return String(s || '').split(/[,\n]/).map(function (b) { const m = /^(.*?)\s*\(\s*([+-]\d+|=\s*\d+|start|stop)\s*\)\s*$/i.exec(b.trim()); return m ? { name: m[1].trim(), rule: m[2].toLowerCase().replace(/\s/g, '') } : { name: b.trim(), rule: '' }; }).filter(function (b) { return b.name; }); }
function view_(x) { const r = x.r; return { id: String(r[0]), name: String(r[1]), place: String(r[2]), buttons: buttons_(r[3]).map(function (b) { return b.name; }), count: r[4] === '' ? null : Number(r[4]) || 0, low: r[4] !== '' && r[5] !== '' && Number(r[4]) <= Number(r[5]), ask: String(r[6] || ''), since: PropertiesService.getDocumentProperties().getProperty('start-' + r[0]) || '' }; }
function getTag(id, pin) { check_(pin); return view_(row_(String(id))); }
function tapTag(id, button, note, by, pin) {
  check_(pin); const lock = LockService.getDocumentLock(); lock.waitLock(20000);
  try {
    const x = row_(String(id)), b = buttons_(x.r[3]).find(function (y) { return y.name === button; }); if (!b) throw new Error('That button changed. Open the sticker again.');
    const P = PropertiesService.getDocumentProperties(), key = 'start-' + x.r[0], now = new Date(); let change = '', time = '', text = b.name + ' saved.';
    if (/^[+=-]/.test(b.rule)) { const was = Number(x.r[4]) || 0, q = b.rule[0] === '=' ? Number(b.rule.slice(1)) : Math.max(0, was + Number(b.rule)); change = q - was; x.r[4] = q; x.sh.getRange(x.at, 5).setValue(q); text = b.name + '. Now ' + q + '.'; }
    if (b.rule === 'start') { P.setProperty(key, String(now.getTime())); text = b.name + ' at ' + Utilities.formatDate(now, Session.getScriptTimeZone(), 'h:mm a') + '.'; }
    if (b.rule === 'stop') { const s = Number(P.getProperty(key)); if (s) { const m = Math.max(1, Math.round((now - s) / 60000)); time = m < 60 ? m + ' min' : Math.floor(m / 60) + ' hr' + (m % 60 ? ' ' + m % 60 + ' min' : ''); P.deleteProperty(key); text = b.name + ' after ' + time + '.'; } else text = b.name + ' saved. No start time was logged.'; }
    ss_().getSheetByName('Taps').appendRow([now, x.r[0], safe_(x.r[1]), safe_(x.r[2]), safe_(b.name), change, x.r[4], time, safe_(String(note || '').slice(0, 300)), safe_(String(by || '').slice(0, 40))]);
    const v = view_(x); v.text = text; return v;
  } finally { lock.releaseLock(); }
}
function safe_(v) { return typeof v === 'string' && /^[=+@-]/.test(v) ? "'" + v : v; }

/* ---------- printable labels ---------- */
function labels() {
  const sh = ss_().getSheetByName('Tags'), n = sh.getLastRow(), h = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  const L = n < 2 ? [] : sh.getRange(2, 1, n - 1, 9).getDisplayValues().filter(function (r) { return r[0] && r[8] && r[7] !== 'FALSE'; });
  const html = L.length ? '<button onclick="print()">Print</button><div class="g">' + L.map(function (r) { return '<div class="l"><img src="https://quickchart.io/qr?size=300&margin=1&text=' + encodeURIComponent(r[8]) + '"><div><b>' + h(r[1]) + '</b><br>' + h(r[2]) + '<br><small>Tap your phone on the circle, or scan the code</small></div><i>Sticker</i></div>'; }).join('') + '</div>' : '<p>Paste the web app link in the Settings tab first. Then the labels show here.</p>';
  SpreadsheetApp.getUi().showModalDialog(HtmlService.createHtmlOutput('<style>body{font:16px sans-serif}.g{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:12px}.l{display:flex;gap:10px;align-items:center;border:2px dashed #333;border-radius:12px;padding:8px;break-inside:avoid}.l img{width:1.15in}.l div{flex:1}.l i{width:60px;height:60px;border:2px dashed #333;border-radius:50%;display:grid;place-items:center;font:700 11px sans-serif;flex:none}button{font-size:16px;padding:8px 18px}@media print{button{display:none}}</style>' + html).setWidth(820).setHeight(560), 'Print labels');
}

const PAGE = `<!DOCTYPE html><html lang="en"><head><style>
*{box-sizing:border-box}body{margin:0;font:700 17px system-ui,sans-serif;background:#f1fbf9;color:#13201f;padding:16px}main{max-width:480px;margin:0 auto;background:#fff;border:3px solid #13201f;border-radius:18px;padding:18px;text-align:center}
h1{margin:0;font-size:28px;line-height:1.15}.n{font-size:64px;line-height:1.1;font-weight:900}.low{display:inline-block;background:#ffd9c9;border:2px solid #13201f;border-radius:99px;padding:2px 12px}
.b{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}button{min-height:68px;border:3px solid #13201f;border-radius:14px;background:#ffd60a;color:#13201f;font:900 19px system-ui,sans-serif;padding:8px;cursor:pointer}button:disabled{opacity:.5}button:focus-visible,input:focus-visible{outline:4px solid #0b7ec7;outline-offset:2px}
label{display:block;text-align:left;margin-top:12px}input{width:100%;min-height:48px;border:2px solid #13201f;border-radius:10px;font:600 17px system-ui,sans-serif;padding:8px 10px;margin-top:4px}.ok{background:#e3f6ec;border-radius:10px;padding:10px;margin-top:14px}.er{background:#ffe3dd;border-radius:10px;padding:10px;margin-top:14px}
</style></head><body><main id="m">Opening...</main><script>
var ID=__ID__,M=document.getElementById("m"),X=null,msg="",err="",mem={};
function g(k){try{return localStorage.getItem("tt-"+k)||mem[k]||""}catch(e){return mem[k]||""}}function s(k,v){mem[k]=v;try{localStorage.setItem("tt-"+k,v)}catch(e){}}
function el(t,x,p){var n=document.createElement(t);if(x!=null)n.textContent=x;for(var k in p||{})n[k]=p[k];return n}
function fail(e){var t=String(e&&e.message||e).replace(/^.*?Error: /,"");if(t==="PIN"){var had=g("pin");s("pin","");sign(had?"That PIN didn't match.":"");return}err=t;X?draw():(M.textContent=t)}
function field(l,v,p){var L=el("label",l),i=el("input",null,p||{});i.value=v||"";L.appendChild(i);M.appendChild(L);return i}
function sign(e){M.textContent="";M.appendChild(el("h1","Sign in once"));M.appendChild(el("p","This phone will remember you."));var a=field("Your name or initials",g("by")),b=field("Staff PIN","",{inputMode:"numeric",autocomplete:"off"});var o=el("button","Open");o.style.marginTop="14px";o.style.width="100%";o.onclick=function(){if(!a.value.trim()||!b.value.trim())return;s("by",a.value.trim());s("pin",b.value.trim());load()};M.appendChild(o);if(e)M.appendChild(el("div",e,{className:"er"}))}
function draw(){M.textContent="";M.appendChild(el("h1",X.name));M.appendChild(el("div",X.place));if(X.count!=null)M.appendChild(el("div",X.count,{className:"n"}));if(X.low)M.appendChild(el("div","Running low",{className:"low"}));if(X.since)M.appendChild(el("p","Started at "+new Date(+X.since).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})));
 var note=X.ask?field(X.ask,""):null,B=el("div",null,{className:"b"});X.buttons.forEach(function(t){var b=el("button",t);b.onclick=function(){[].forEach.call(M.querySelectorAll("button"),function(q){q.disabled=true});b.textContent="Saving...";err="";google.script.run.withSuccessHandler(function(r){X=r;msg=r.text;draw()}).withFailureHandler(function(e){msg="";fail(e)}).tapTag(ID,t,note?note.value:"",g("by"),g("pin"))};B.appendChild(b)});M.appendChild(B);
 if(err)M.appendChild(el("div",err,{className:"er"}));else if(msg)M.appendChild(el("div",msg,{className:"ok"}))}
function load(){if(!ID){M.textContent="Tap a sticker or scan a code to start.";return}if(!g("pin")){sign("");return}M.textContent="Opening...";google.script.run.withSuccessHandler(function(r){X=r;draw()}).withFailureHandler(fail).getTag(ID,g("pin"))}
load();
</script></body></html>`;
