/* ycarehub Visuals tab (Dec 16 2026, v2: folders, new pages, combine and print).
   #visuals = every page, in folders. #vis-<id> = one page, a landscape letter sheet.
   - Each sheet is made of page-editor pieces (text, shapes, pictures), so Edit page moves, retypes, resizes,
     recolors, copies and deletes anything on it. Starting pages and new-page layouts live in data/visuals.js.
   - Saved in data/site.js (visuals) through edit.js: folders, the list (names, folder, order), removed pages, print sets.
   - Pages picked for printing stay on this device until printed or cleared; "Save as a print set" keeps them for everyone. */
(function(){
"use strict";
const D=window.YCH_VIS_DATA||{list:[],seed:{},pics:{},tpl:[]};
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const clone=o=>JSON.parse(JSON.stringify(o));
const PE=()=>window.PageEditor,YE=()=>window.YCH_EDIT||{};
const EDITING=()=>document.documentElement.classList.contains("pe-on");
const ADMIN=()=>!!(YE().isAdmin&&YE().isAdmin());
const view=()=>document.getElementById("view");
const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
const FOLD=[{id:"signs",t:"Space signs"},{id:"sheets",t:"Staff and student sheets"},{id:"policy",t:"Ratios and policies"},{id:"more",t:"More pages"}];
const NAMES=new Set(["vis-cards","vis-students","vis-group7","vis-group9"]);
const PRIV="Print these and write names by hand. Please don't type children's names or birthdays here: this site is public.";
const LK="ych-vispick-"+(location.pathname.split("/")[1]||"").toLowerCase();

/* ---------- what's saved ---------- */
function load(){const S=((YE().site||window.YCH_SITE||{}).visuals)||{};const o={list:clone(S.list||D.list),off:clone(S.off||[]),folders:clone(S.folders||FOLD),sets:clone(S.sets||[])};
 D.list.forEach(x=>{if(!o.list.some(y=>y.id===x.id)&&!o.off.some(y=>y.id===x.id))o.list.push(clone(x))});return o}
function save(o,msg){if(!YE().setVisuals||!ADMIN()){toast("Turn on edit mode (Admin) to change this.");return false}YE().setVisuals(o);if(msg)toast(msg);return true}
let T;function toast(m){let t=document.getElementById("vis-toast");if(!t){t=document.createElement("div");t.id="vis-toast";t.className="lan-toast vis-toast";t.setAttribute("role","status");document.body.appendChild(t)}t.textContent=m;t.classList.add("on");clearTimeout(T);T=setTimeout(()=>t.classList.remove("on"),3200)}
const names=x=>NAMES.has(x.id)||NAMES.has(x.from);
const inFold=(o,g)=>o.list.filter(x=>g?x.g===g:!o.folders.some(f=>f.id===x.g));

/* ---------- pages picked for printing ---------- */
let PK={p:[],up:1};try{const v=JSON.parse(localStorage.getItem(LK)||"null");if(v&&Array.isArray(v.p))PK={p:v.p,up:v.up||1}}catch(e){}
const keep=()=>{try{localStorage.setItem(LK,JSON.stringify(PK))}catch(e){}};
const picked=id=>PK.p.some(x=>x.id===id);
function pick(id,on){if(on===undefined)on=!picked(id);if(on&&!picked(id))PK.p.push({id,n:1});if(!on)PK.p=PK.p.filter(x=>x.id!==id);keep();marks()}
function marks(){const o=load();PK.p=PK.p.filter(x=>o.list.some(y=>y.id===x.id));
 document.querySelectorAll("[data-vpick]").forEach(b=>{const on=picked(b.dataset.vpick);b.setAttribute("aria-pressed",on);b.innerHTML=on?CK+"Added":"Add to print"});
 document.querySelectorAll(".vis-tile").forEach(t=>t.classList.toggle("on",picked(t.dataset.vid)));tray(o)}
const CK='<svg class="vis-ck" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>';
const GRIP='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="6" r="1.8"/><circle cx="15" cy="6" r="1.8"/><circle cx="9" cy="12" r="1.8"/><circle cx="15" cy="12" r="1.8"/><circle cx="9" cy="18" r="1.8"/><circle cx="15" cy="18" r="1.8"/></svg>';
const LAY=[[1,"1 on a sheet"],[2,"2 on a sheet"],[4,"4 on a sheet"],[6,"6 on a sheet"],[9,"9 on a sheet"]];
let TOPEN=false,FOCUS="",Q="",NEWP=false,SURE="",COLL=new Set();
function tray(o){const b=document.getElementById("vis-tray");if(!b)return;o=o||load();
 const n=PK.p.reduce((a,x)=>a+x.n,0),sh=Math.ceil(n/PK.up),ed=EDITING();
 if(!n){TOPEN=false;b.className="vis-tray";b.innerHTML=`<span class="vis-th"><b>Print pages together</b> <span class="note">Tap Add to print on any pages, from any folder.</span></span>`;return}
 b.className="vis-tray full";
 b.innerHTML=`<span class="vis-th"><b>${PK.p.length} page${PK.p.length===1?"":"s"} picked</b> <span class="note">Prints on ${sh} sheet${sh===1?"":"s"} of paper</span></span>
 <div class="row"><button type="button" class="btn ghost" data-vt="open" aria-expanded="${TOPEN}">${TOPEN?"Close":"Arrange"}</button><button type="button" class="btn ghost" data-vt="clear">Clear</button><button type="button" class="btn" data-vt="print">Print</button></div>
 ${TOPEN?`<div class="vis-tb"><div class="row vis-up" role="group" aria-label="Pages on each sheet">${LAY.map(([k,l])=>`<button type="button" class="btn ${PK.up===k?"":"ghost"}" data-vt="up" data-n="${k}" aria-pressed="${PK.up===k}">${l}</button>`).join("")}</div>
 <div class="vis-strip">${PK.p.map((x,i)=>{const y=o.list.find(z=>z.id===x.id)||{};return `<div class="vis-s" data-i="${i}" data-sid="${x.id}"><div class="vis-sg" title="Drag to change the order"><span class="vis-mini" data-mini="${x.id}"></span></div><b>${esc(y.t)}</b><div class="vis-n"><button type="button" data-vt="less" data-id="${x.id}" aria-label="${x.n>1?"One less copy":"Take out"} of ${esc(y.t)}">${x.n>1?"-":"x"}</button><span>${x.n} cop${x.n===1?"y":"ies"}</span><button type="button" data-vt="plus" data-id="${x.id}" aria-label="One more copy of ${esc(y.t)}">+</button></div></div>`}).join("")}</div>
 <p class="note">Drag the pictures to change the order.${PK.up>1?" Dashed lines print between pages so you can cut them apart.":""}</p>
 ${ed?`<div class="row"><button type="button" class="btn ghost" data-vt="set">Save as a print set</button>${PK.p.length>1?`<button type="button" class="btn ghost" data-vt="merge">Put them all on one new page</button>`:""}</div>`:""}</div>`:""}`;
 minis(b);b.querySelectorAll(".vis-sg").forEach(g=>g.addEventListener("pointerdown",e=>dragStrip(e,g.parentNode)));
}

/* ---------- the list ---------- */
function tile(o,x,ed){return `<div class="vis-tile" data-vid="${x.id}" data-n="${esc(x.t.toLowerCase())}"><button type="button" class="vis-thumb" data-vis="open" aria-label="Open ${esc(x.t)}"><span class="vis-mini" data-mini="${x.id}"></span></button>
  <div class="vis-cap">${ed?`<span class="vis-grip" data-grip="tile" title="Drag to another spot or folder">${GRIP}</span>`:""}<b${ed?` contenteditable="true" spellcheck="true" data-vname="${x.id}"`:""}>${esc(x.t)}</b></div>
  ${ed?`<label class="vis-mv"><span>Folder</span>${foldSel(o,x.g,`data-vmove="${x.id}" aria-label="Folder for ${esc(x.t)}"`)}</label>`:""}
  <div class="row"><button type="button" class="btn" data-vis="open">${ed?"Open and edit":"Open"}</button><button type="button" class="btn ghost" data-vpick="${x.id}" aria-pressed="false">Add to print</button>${ed?`<button type="button" class="btn ghost" data-vis="copy">Make a copy</button><button type="button" class="btn ghost" data-vis="off">${SURE===x.id?"Tap again to remove":"Remove"}</button>`:""}</div></div>`}
function foldSel(o,g,at){const has=o.folders.some(f=>f.id===g);return `<select ${at}>${has?"":`<option value="" selected>Not in a folder</option>`}${o.folders.map(f=>`<option value="${f.id}"${f.id===g?" selected":""}>${esc(f.t)}</option>`).join("")}<option value="+">New folder...</option></select>`}
function index(V){
 const o=load(),ed=EDITING();if(FOCUS&&FOCUS!=="-"&&!o.folders.some(f=>f.id===FOCUS))FOCUS="";
 const loose=inFold(o,"");
 const secs=o.folders.map(f=>({id:f.id,t:f.t,L:inFold(o,f.id)})).concat(loose.length?[{id:"-",t:"Not in a folder",L:loose}]:[]).filter(s=>ed||s.L.length);
 const chip=(id,t,n)=>`<span class="vis-chip${FOCUS===id?" on":""}" data-chip="${id}">${ed&&id&&id!=="-"?`<span class="vis-grip" data-grip="chip" title="Drag to reorder folders">${GRIP}</span>`:""}<button type="button" data-vf="${id}" aria-pressed="${FOCUS===id}">${esc(t)} <i>${n}</i></button></span>`;
 V.innerHTML=`<section class="ucover pe-free" style="background:var(--soft,#e6f3fb)"><div class="unum long">Visuals</div><h2>Signs, sheets and ratio charts</h2><p>Open a page, or pick a few and print them together.</p></section>
 <div class="pe-free vis-all">
 ${ADMIN()?`<div class="row vis-top noprint"><button type="button" class="btn" data-vis="new" aria-expanded="${NEWP}">New page</button><button type="button" class="btn ghost" data-vis="newfold">New folder</button>${ed?`<span class="note">Tap a name to change it. Drag the dots to move a page or a folder.</span>`:""}</div>`:""}
 <div id="vis-new">${NEWP?newPanel(o):""}</div>
 <div id="vis-tray" class="vis-tray" role="region" aria-label="Pages to print"></div>
 ${o.sets.length?`<section class="vis-sec"><div class="vis-h"><h3 class="lsec">Print sets</h3></div><div class="vis-sets">${o.sets.map(s=>{const p=s.p.filter(x=>o.list.some(y=>y.id===x.id));return `<div class="vis-set" data-set="${s.id}"><b${ed?` contenteditable="true" data-sname="${s.id}"`:""}>${esc(s.t)}</b><span class="note">${p.length} page${p.length===1?"":"s"}, ${s.up||1} on a sheet</span><div class="row"><button type="button" class="btn" data-vs="print">Print</button><button type="button" class="btn ghost" data-vs="use">${ed?"Open and change":"Open"}</button>${ed?`<button type="button" class="btn ghost" data-vs="del">${SURE===s.id?"Tap again to delete":"Delete"}</button>`:""}</div></div>`}).join("")}</div></section>`:""}
 <div class="vis-find noprint"><input type="search" data-vq placeholder="Find a page" aria-label="Find a page" value="${esc(Q)}"><div class="vis-chips">${chip("","All",o.list.length)}${secs.map(s=>chip(s.id,s.t,s.L.length)).join("")}</div></div>
 ${secs.map(s=>`<section class="vis-sec" data-fold="${s.id}"${FOCUS&&FOCUS!==s.id?" hidden":""}><div class="vis-h"><h3 class="lsec"${ed&&s.id!=="-"?` contenteditable="true" data-fname="${s.id}"`:""}>${esc(s.t)}</h3><div class="row"><button type="button" class="btn ghost" data-vf-all="${s.id}"${s.L.length>1?"":" hidden"}>Add all ${s.L.length} to print</button><button type="button" class="btn ghost" data-vf-fold="${s.id}" aria-expanded="${!COLL.has(s.id)}">${COLL.has(s.id)?"Show":"Hide"}</button>${ed&&s.id!=="-"?`<button type="button" class="btn ghost" data-vf-del="${s.id}">${SURE==="f-"+s.id?"Tap again to delete":"Delete folder"}</button>`:""}</div></div>${s.L.some(names)?`<p class="note">${PRIV}</p>`:""}<div class="vis-grid" data-g="${s.id}"${COLL.has(s.id)?" hidden":""}>${s.L.map(x=>tile(o,x,ed)).join("")}</div></section>`).join("")}
 <p class="vis-none note" hidden>No page has that name.</p>
 ${ed&&o.off.length?`<section class="vis-sec"><h3 class="lsec">Removed pages</h3><div class="row">${o.off.map(x=>`<button type="button" class="btn ghost" data-vis="back" data-id="${x.id}">Bring back ${esc(x.t)}</button>`).join("")}</div></section>`:""}</div>`;
 minis(V);marks();find();
 const namer=(sel,get,msg)=>V.querySelectorAll(sel).forEach(b=>{b.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();b.blur()}});
  b.addEventListener("blur",()=>{const o=load(),x=get(o,b),v=b.innerText.replace(/\s+/g," ").trim();if(!x)return;if(!v||v===x.t){b.textContent=x.t;return}x.t=v;if(save(o,msg))setTimeout(()=>{if(!V.contains(document.activeElement)||!document.activeElement.isContentEditable)again()},0)})});
 namer("[data-vname]",(o,b)=>o.list.find(y=>y.id===b.dataset.vname),"Renamed.");
 namer("[data-fname]",(o,b)=>o.folders.find(y=>y.id===b.dataset.fname),"Folder renamed.");
 namer("[data-sname]",(o,b)=>o.sets.find(y=>y.id===b.dataset.sname),"Print set renamed.");
 V.querySelectorAll("[data-grip]").forEach(g=>g.addEventListener("pointerdown",e=>g.dataset.grip==="chip"?dragChip(e,g.closest(".vis-chip")):dragTile(e,g.closest(".vis-tile"))));
 const q=V.querySelector("[data-vq]");q.addEventListener("input",()=>{Q=q.value;find()});
 V.querySelectorAll("[data-vmove]").forEach(s=>s.addEventListener("change",()=>{const o=load(),x=o.list.find(y=>y.id===s.dataset.vmove);if(!x)return;let nf="";if(s.value==="+"){nf=addFold(o);x.g=nf}else x.g=s.value;o.list=o.list.filter(y=>y!==x).concat(x);save(o,"Moved to "+o.folders.find(f=>f.id===x.g).t+".");again();if(nf)nameIt(nf)}));
}
function again(){if(location.hash!=="#visuals")return;const y=scrollY;index(view());scrollTo(0,y)}
function find(){const V=view(),q=Q.trim().toLowerCase();let any=0;V.querySelectorAll(".vis-tile").forEach(t=>{const ok=!q||t.dataset.n.includes(q);t.hidden=!ok;if(ok)any++});
 V.querySelectorAll("[data-fold]").forEach(s=>{const hit=s.querySelector(".vis-tile:not([hidden])");s.hidden=(FOCUS&&FOCUS!==s.dataset.fold)||(!!q&&!hit);if(q&&hit)s.querySelector(".vis-grid").hidden=false;else s.querySelector(".vis-grid").hidden=COLL.has(s.dataset.fold)});
 const none=V.querySelector(".vis-none");if(none)none.hidden=!!any||!q}
function minis(V){if(!PE()||!PE().renderPage)return;(V||document).querySelectorAll("[data-mini]").forEach(m=>{m.innerHTML="";m.appendChild(PE().renderPage(m.dataset.mini,m.clientWidth||300))})}

/* ---------- folders ---------- */
function addFold(o,t){const id=uid("f");o.folders.push({id,t:t||"New folder"});return id}
function nameIt(id){const h=view().querySelector(`[data-fname="${id}"]`);if(!h)return;h.scrollIntoView({block:"center"});h.focus();const r=document.createRange();r.selectNodeContents(h);const s=getSelection();s.removeAllRanges();s.addRange(r)}

/* ---------- new page ---------- */
function newPanel(o){const g=FOCUS&&FOCUS!=="-"?FOCUS:(o.folders[0]||{}).id;return `<section class="vis-new"><div class="vis-h"><h3 class="lsec">New page</h3><button type="button" class="btn ghost" data-vis="new">Close</button></div>
 <div class="row vis-nf"><label><b>Name</b><input type="text" data-nname placeholder="Like Reading Space"></label><label><b>Folder</b>${foldSel(o,g,'data-nfold')}</label></div>
 <p><b>Tap what to start from.</b> You can change everything on it.</p>
 <div class="vis-tpls">${D.tpl.map(t=>`<button type="button" class="vis-tpl" data-tpl="${t.id}"><span class="vis-mini"${t.id?` data-mini="${t.id}"`:""}></span><b>${esc(t.t)}</b></button>`).join("")}</div>
 <p class="note">To start from a page you already have, tap Make a copy on it.</p></section>`}
function makePage(from,label,copyOf){const o=load(),V=view(),nm=(V.querySelector("[data-nname]")||{}).value||"",fs=V.querySelector("[data-nfold]"),id="vis-"+uid("c");let g=fs?fs.value:"";if(g==="+")g=addFold(o);
 if(from)PE().copyPage(from,id);o.list.push({id,t:nm.trim()||(from?label:"New page"),g});if(!save(o))return;NEWP=false;location.hash=id}

/* ---------- combine: shrink the picked pages onto one new, editable page ---------- */
function merge(){
 const all=[];PK.p.forEach(x=>{for(let i=0;i<x.n;i++)all.push(x.id)});if(all.length>9){toast("One page fits up to 9. Take some out or lower the copies.");return}
 const n=all.length,cols=n<=4?2:3,rows=Math.ceil(n/cols),H=1000*816/1056,s=1/cols,ch=H*s,top=(H-rows*ch)/2,items=[];
 all.forEach((id,i)=>{const ox=(i%cols)*1000*s,oy=top+Math.floor(i/cols)*ch,g=uid("g");
  PE().getPage(id).items.forEach((it,j)=>{const c=clone(it);c.id="m"+i+"_"+j;c.g=g;c.x=ox+c.x*s;c.y=oy+c.y*s;["w","h","fs","bw","sw","pad","ls","ow","gl","lw"].forEach(k=>{if(typeof c[k]==="number")c[k]=c[k]*s});items.push(c)})});
 const o=load(),id="vis-"+uid("c"),first=o.list.find(x=>x.id===PK.p[0].id);PE().setPage(id,{el:{},ord:{},items});o.list.push({id,t:"Combined page",g:first.g,from:PK.p.map(x=>o.list.find(y=>y.id===x.id)).some(names)?"vis-cards":undefined});
 if(save(o,"Made one page from "+n+"."))location.hash=id}

/* ---------- dragging ---------- */
function dragging(e,el,move,done){e.preventDefault();el.classList.add("drag");let x=e.clientX,y=e.clientY,moved=false,raf=0;
 const tick=()=>{const m=70;let d=0;if(y<m)d=-12;else if(y>innerHeight-m)d=12;if(d){scrollBy(0,d);move(x,y)}raf=requestAnimationFrame(tick)};raf=requestAnimationFrame(tick);
 const mv=v=>{x=v.clientX;y=v.clientY;moved=true;move(x,y)};
 const up=()=>{cancelAnimationFrame(raf);removeEventListener("pointermove",mv);removeEventListener("pointerup",up);removeEventListener("pointercancel",up);el.classList.remove("drag");document.querySelectorAll(".vis-drop").forEach(n=>n.classList.remove("vis-drop"));if(moved)done()};
 /* listen on the window: moving the piece in the page drops pointer capture */
 addEventListener("pointermove",mv);addEventListener("pointerup",up);addEventListener("pointercancel",up)}
function slide(t,over,x,y){const r=over.getBoundingClientRect(),k=[...t.parentNode.children];if(over.parentNode!==t.parentNode){if(x>r.left+r.width/2)over.after(t);else over.before(t);return}
 if(k.indexOf(over)>k.indexOf(t)){if(x>r.left+r.width*.3||y>r.top+r.height*.7)over.after(t)}else if(x<r.left+r.width*.7||y<r.top+r.height*.3)over.before(t)}
function dragTile(e,t){let chip=null;dragging(e,t,(x,y)=>{const at=document.elementFromPoint(x,y);if(!at)return;const c=at.closest(".vis-chip");if(chip&&chip!==c)chip.classList.remove("vis-drop");chip=c&&c.dataset.chip&&c.dataset.chip!=="-"?c:null;if(chip){chip.classList.add("vis-drop");return}
  const over=at.closest(".vis-tile");if(over){if(over!==t)slide(t,over,x,y);return}
  const s=at.closest("[data-fold]"),gr=s&&s.querySelector(".vis-grid");if(gr&&gr!==t.parentNode)gr.appendChild(t)},
 ()=>{const o=load(),id=t.dataset.vid,was=JSON.stringify(o.list.map(x=>[x.id,x.g]));if(chip)o.list.find(x=>x.id===id).g=chip.dataset.chip;
  else{const L=[];view().querySelectorAll(".vis-grid").forEach(gr=>[...gr.children].forEach(c=>{const x=o.list.find(y=>y.id===c.dataset.vid);if(x){if(x.id===id&&gr.dataset.g!=="-")x.g=gr.dataset.g;L.push(x)}}));o.list=L.concat(o.list.filter(x=>!L.includes(x)))}
  if(JSON.stringify(o.list.map(x=>[x.id,x.g]))!==was){const f=o.folders.find(f=>f.id===o.list.find(x=>x.id===id).g);save(o,f?"Moved. It's in "+f.t+".":"Order saved.")}again()})}
function dragChip(e,c){dragging(e,c,(x,y)=>{const over=(document.elementFromPoint(x,y)||document.body).closest(".vis-chip");if(over&&over!==c&&over.dataset.chip&&over.dataset.chip!=="-")slide(c,over,x,y)},
 ()=>{const o=load(),ids=[...c.parentNode.children].map(x=>x.dataset.chip);o.folders.sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id));save(o,"Folder order saved.");again()})}
function dragStrip(e,s){dragging(e,s,(x,y)=>{const over=(document.elementFromPoint(x,y)||document.body).closest(".vis-s");if(over&&over!==s)slide(s,over,x,y)},
 ()=>{const ids=[...s.parentNode.children].map(x=>x.dataset.sid);PK.p.sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id));keep();tray()})}

/* ---------- one page ---------- */
function sheet(V,id){
 const o=load(),x=o.list.find(x=>x.id===id);
 if(!x){V.innerHTML=`<p class="lede pe-free">That page isn't here anymore.</p><p class="pe-free"><button type="button" class="btn" data-go="visuals">See all visuals</button></p>`;bar("");return}
 sheetBar(id);V.innerHTML=`<div class="vis-sheet" aria-label="${esc(x.t)}"></div>`;
}
function sheetBar(id){const o=load(),x=o.list.find(y=>y.id===id);if(!x)return;const ed=EDITING(),L=inFold(o,o.folders.some(f=>f.id===x.g)?x.g:""),i=L.indexOf(x),pv=L[(i-1+L.length)%L.length],nx=L[(i+1)%L.length],n=PK.p.length;
 bar(`<div class="vis-bar noprint"><button type="button" class="btn ghost" data-go="visuals">All visuals${n?` (${n} picked)`:""}</button><h2${ed?` contenteditable="true" spellcheck="true"`:""}>${esc(x.t)}</h2>${ed?`<label class="vis-mv"><span>Folder</span>${foldSel(o,x.g,'data-bmove')}</label>`:""}${L.length>1?`<button type="button" class="btn ghost" data-go="${pv.id}" aria-label="Back to ${esc(pv.t)}">Back</button><button type="button" class="btn ghost" data-go="${nx.id}" aria-label="Next: ${esc(nx.t)}">Next</button>`:""}<button type="button" class="btn ghost" data-vpick="${x.id}" aria-pressed="false">Add to print</button><button type="button" class="btn" data-vprint="${x.id}">Print</button></div>${names(x)?`<p class="note vis-note noprint">${PRIV}</p>`:""}`);
 marks();const b=document.getElementById("visbar"),h=b.querySelector("h2");
 if(ed){h.addEventListener("keydown",e=>{e.stopPropagation();if(e.key==="Escape"){e.preventDefault();h.blur()}});h.addEventListener("blur",()=>{const o=load(),y=o.list.find(z=>z.id===id),v=h.innerText.replace(/\s+/g," ").trim();if(y&&v&&v!==y.t){y.t=v;save(o,"Renamed.")}if(y)h.textContent=y.t});
  b.querySelector("[data-bmove]").addEventListener("change",e=>{const o=load(),y=o.list.find(z=>z.id===id);y.g=e.target.value==="+"?addFold(o):e.target.value;save(o,"Moved to "+o.folders.find(f=>f.id===y.g).t+".");sheetBar(id)})}
}
/* the title row sits above #view, so the sheet always starts at the very top of it and the pieces line up */
function bar(h){let b=document.getElementById("visbar");if(!h){if(b)b.remove();return}if(!b){b=document.createElement("div");b.id="visbar";const v=view();v.parentNode.insertBefore(b,v)}b.innerHTML=h}
function page(V,h){if(h==="visuals"){bar("");index(V)}else sheet(V,h)}

/* ---------- print ---------- */
/* p = [{id,n copies}], up = pages on each sheet. 1, 4 and 9 print landscape; 2 and 6 print portrait. */
function print(p,up){
 up=up||1;const all=[];p.forEach(x=>{for(let i=0;i<(x.n||1);i++)all.push(x.id)});if(!PE()||!all.length)return;
 const w=window.open("","_blank");if(!w){toast("Allow pop-ups to print.");return}
 const base=location.href.split("#")[0],L=load().list,port=up===2||up===6,cols={1:1,2:1,4:2,6:2,9:3}[up],rows=up/cols,PW=port?816:1056,PH=port?1056:816,cw=PW/cols,ch=PH/rows,gap=up>1?14:0,k=Math.min((cw-gap)/1056,(ch-gap)/816),pw=1056*k,ph=816*k;
 let h="";for(let i=0;i<all.length;i+=up)h+=`<div class="sh">${all.slice(i,i+up).map(id=>{const d=PE().renderPage(id,pw);d.className="pg";return `<div class="cell">${d.outerHTML}</div>`}).join("")}</div>`;
 w.document.write(`<!DOCTYPE html><html><head><base href="${esc(base)}"><title>${esc(p.length===1?(L.find(x=>x.id===p[0].id)||{}).t:"Y Care visuals")}</title>${[...document.querySelectorAll('link[href*="fonts.googleapis"],link[href*="pe-editor.css"]')].map(l=>`<link rel="stylesheet" href="${esc(l.href)}">`).join("")}<style>@page{size:${port?"8.5in 11in":"11in 8.5in"};margin:0}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{margin:0;font-family:Nunito,Arial,sans-serif}.sh{width:${PW}px;height:${PH-1}px;overflow:hidden;break-after:page;display:grid;grid-template-columns:repeat(${cols},${cw}px);grid-template-rows:repeat(${rows},${(PH-1)/rows}px)}.sh:last-child{break-after:auto}.cell{display:grid;place-items:center;box-sizing:border-box;overflow:hidden;${up>1?"border:0 dashed #9aa5a4;border-width:0 1px 1px 0":""}}.cell:nth-child(${cols}n){border-right:0}.cell:nth-child(n+${up-cols+1}){border-bottom:0}.pg{position:relative;width:${pw}px;height:${ph-(up>1?0:1)}px;overflow:hidden;background:#fff}</style></head><body>${h}</body></html>`);
 w.document.close();
 const pics=[...w.document.images].map(i=>i.complete?0:new Promise(r=>{i.onload=i.onerror=r}));
 const links=[...w.document.querySelectorAll("link")].map(l=>l.sheet?0:new Promise(r=>{l.onload=l.onerror=r}));
 Promise.race([Promise.all(pics.concat(links)).then(()=>w.document.fonts.ready),new Promise(r=>setTimeout(r,5000))]).then(()=>setTimeout(()=>{w.focus();w.print()},250));
}

/* ---------- taps ---------- */
/* New page and New folder turn edit mode on first if it's off */
function editing(fn){if(EDITING()){fn();return}PE().setOn(true);if(EDITING())setTimeout(fn,60)/* after the list redraws for edit mode */}
document.addEventListener("click",e=>{
 const c=s=>e.target.closest&&e.target.closest(s);let b;
 if(b=c("[data-vprint]")){print([{id:b.dataset.vprint,n:1}]);return}
 if(b=c("[data-vpick]")){pick(b.dataset.vpick);const t=document.querySelector('#visbar [data-go="visuals"]');if(t)t.textContent="All visuals"+(PK.p.length?` (${PK.p.length} picked)`:"");return}
 if(b=c("[data-vt]")){const a=b.dataset.vt,x=PK.p.find(x=>x.id===b.dataset.id);
  if(a==="open")TOPEN=!TOPEN;else if(a==="clear"){PK.p=[];keep();marks();return}
  else if(a==="print"){print(PK.p,PK.up);return}else if(a==="up")PK.up=+b.dataset.n;else if(a==="plus")x.n=Math.min(40,x.n+1);else if(a==="less"){if(x.n>1)x.n--;else{pick(x.id,false);return}}
  else if(a==="set"){const o=load(),id=uid("s");o.sets.push({id,t:"New print set",p:clone(PK.p),up:PK.up});if(save(o,"Saved. Type a name for it.")){again();const n=view().querySelector(`[data-sname="${id}"]`);if(n){n.scrollIntoView({block:"center"});n.focus();getSelection().selectAllChildren(n)}}return}
  else if(a==="merge"){merge();return}
  keep();tray();return}
 if(b=c("[data-vf]")){FOCUS=FOCUS===b.dataset.vf?"":b.dataset.vf;if(FOCUS)COLL.delete(FOCUS);again();return}
 if(b=c("[data-vf-all]")){inFold(load(),b.dataset.vfAll==="-"?"":b.dataset.vfAll).forEach(x=>{if(!picked(x.id))PK.p.push({id:x.id,n:1})});keep();marks();toast("Added. Print is in the bar near the top.");return}
 if(b=c("[data-vf-fold]")){const f=b.dataset.vfFold;COLL.has(f)?COLL.delete(f):COLL.add(f);again();return}
 if(b=c("[data-vs]")){const o=load(),id=b.closest("[data-set]").dataset.set,s=o.sets.find(x=>x.id===id),p=s.p.filter(x=>o.list.some(y=>y.id===x.id));
  if(b.dataset.vs==="print")print(p,s.up);else if(b.dataset.vs==="use"){PK={p:clone(p),up:s.up||1};TOPEN=true;keep();marks();document.getElementById("vis-tray").scrollIntoView({block:"center"})}
  else if(SURE!==id){SURE=id;again()}else{SURE="";o.sets=o.sets.filter(x=>x!==s);save(o,"Print set deleted. The pages are still here.");again()}return}
 if(b=c("[data-vf-del]")){const f=b.dataset.vfDel,o=load(),n=inFold(o,f).length;if(n&&SURE!=="f-"+f){SURE="f-"+f;again();return}SURE="";o.folders=o.folders.filter(x=>x.id!==f);if(FOCUS===f)FOCUS="";save(o,n?"Folder deleted. Its pages are under Not in a folder.":"Folder deleted.");again();return}
 if(b=c("[data-tpl]")){makePage(b.dataset.tpl,b.querySelector("b").textContent);return}
 if(!(b=c("[data-vis]")))return;const a=b.dataset.vis,t=b.closest(".vis-tile"),id=t&&t.dataset.vid;
 if(a==="open"){location.hash=id;return}
 if(a==="new"){editing(()=>{NEWP=!NEWP;again()});return}
 if(a==="newfold"){editing(()=>{const o=load(),f=addFold(o);FOCUS="";if(save(o,"Type a name for the folder.")){again();nameIt(f)}});return}
 if(!EDITING())return;
 const o=load(),i=o.list.findIndex(x=>x.id===id);
 if(a==="copy"){const x=o.list[i],nid="vis-"+uid("c");PE().copyPage(id,nid);o.list.splice(i+1,0,{id:nid,t:x.t+" copy",g:x.g,from:x.from||x.id});if(save(o,"Copied. Open the copy to change it."))again()}
 else if(a==="off"){if(SURE!==id){SURE=id;again();return}SURE="";o.off.push(o.list.splice(i,1)[0]);if(save(o,"Removed. You can bring it back at the bottom."))again()}
 else if(a==="back"){const j=o.off.findIndex(x=>x.id===b.dataset.id);if(j>-1){o.list.push(o.off.splice(j,1)[0]);if(save(o,"It's back."))again()}}
});
const on=()=>/^#vis(uals$|-)/.test(location.hash);
/* pictures added on this device load a moment after the page does */
document.addEventListener("pe-ready",()=>{if(location.hash==="#visuals")again()});
let rz,rw=innerWidth;addEventListener("resize",()=>{if(innerWidth===rw)return;rw=innerWidth;clearTimeout(rz);rz=setTimeout(()=>{if(location.hash==="#visuals")minis();else if(on()&&PE())PE().apply()},150)});
let was=EDITING();new MutationObserver(()=>{const n=EDITING();if(n!==was){was=n;SURE="";if(!n)NEWP=false;if(location.hash==="#visuals")again();else if(on())sheetBar(location.hash.slice(1))}}).observe(document.documentElement,{attributes:true,attributeFilter:["class"]});
window.YCH_VIS={page,bar};
const st=document.createElement("style");st.textContent=`
.vis-all [hidden]{display:none!important}
.vis-sheet{position:relative;width:100%;aspect-ratio:1056/816;background:#fff;box-shadow:0 0 0 2px #13201f,0 6px 22px #0003}
.vis-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0 14px}.vis-bar h2{flex:1 1 220px;margin:0}
.vis-note{margin:0 0 12px}.vis-top{align-items:center;margin:18px 0 12px}
.vis-all .row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.vis-sec{margin:24px 0}.vis-h{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between}.vis-h .btn{min-height:44px;padding:6px 14px;font-size:15px}
.vis-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,270px),1fr));gap:16px;margin-top:10px;min-height:60px}
.vis-grid:empty{border:3px dashed #13201f44;border-radius:16px;place-items:center;padding:18px}.vis-grid:empty:before{content:"Drag pages here, or pick this folder on a page.";font-weight:700}
.vis-tile{background:var(--card,#fff);border:2px solid var(--line,#13201f);border-radius:16px;padding:10px;display:flex;flex-direction:column;gap:8px;min-width:0}
.vis-tile.on{box-shadow:0 0 0 4px var(--teal,#0d8f8a)}
.drag.vis-tile,.drag.vis-chip,.drag.vis-s{opacity:.6;outline:4px solid #ffd60a}
.vis-tile .row{margin-top:auto;gap:6px}.vis-tile .btn{min-height:44px;padding:6px 12px;font-size:15px}
.vis-ck{width:18px;height:18px;vertical-align:-3px;margin-right:5px}
.vis-thumb{display:block;width:100%;padding:0;border:1px solid #13201f55;border-radius:8px;background:#fff;overflow:hidden;cursor:pointer}
.vis-mini{display:block;position:relative;width:100%;aspect-ratio:1056/816;overflow:hidden;pointer-events:none;background:#fff}.vis-mini .pe-item{pointer-events:none!important;cursor:inherit}.vis-mini .pe-ph span{display:none}.vis-mini .pe-ph svg{width:24px;height:24px}
.vis-cap{display:flex;gap:6px;align-items:center}.vis-cap b{flex:1;font-size:18px;min-width:0}
.vis-all [contenteditable],.vis-bar [contenteditable]{outline:2px dashed #ff4fa366;outline-offset:3px;border-radius:4px;cursor:text;min-width:60px}.vis-all [contenteditable]:focus,.vis-bar [contenteditable]:focus{outline:3px solid #ffd60a}
.vis-grip{flex:none;width:32px;height:40px;display:grid;place-items:center;cursor:grab;touch-action:none}.vis-grip svg{width:24px;height:24px;pointer-events:none}
.vis-mv{display:flex;gap:8px;align-items:center;font-weight:800;font-size:15px}.vis-mv select{flex:1;min-width:0}
.vis-all select,.vis-bar select,.vis-all input{font:700 16px Nunito,system-ui,sans-serif;color:#13201f;background:#fff;border:2px solid var(--line,#13201f);border-radius:10px;min-height:44px;padding:4px 10px;max-width:100%}
.vis-find{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-top:18px}.vis-find input{width:220px}.vis-chips{display:flex;flex-wrap:wrap;gap:8px}
.vis-chip{display:inline-flex;align-items:center;border:2px solid var(--line,#13201f);border-radius:999px;background:var(--card,#fff);min-height:44px}.vis-chip button{border:0;background:none;color:inherit;font:800 15px Nunito,system-ui,sans-serif;padding:8px 14px;min-height:40px;cursor:pointer}.vis-chip .vis-grip{margin:0 -10px 0 4px}.vis-chip i{font-style:normal;opacity:.75;margin-left:3px}
.vis-chip.on{background:#13201f;color:#fff}.vis-chip.vis-drop{background:#ffd60a;color:#13201f;outline:3px solid #13201f}
.vis-tray{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;justify-content:space-between;background:var(--card,#fff);border:2px dashed #13201f77;border-radius:14px;padding:10px 14px;margin:10px 0}
.vis-tray.full{position:sticky;top:8px;z-index:60;border:3px solid #13201f;box-shadow:0 6px 18px #0003;max-height:calc(100vh - 110px);overflow:auto}
.vis-th b{font-size:18px}.vis-tray .btn{min-height:44px;padding:6px 14px;font-size:15px}
.vis-tb{flex:1 1 100%;min-width:0;border-top:2px solid #13201f22;padding-top:10px}.vis-tb p{margin:8px 0}
.vis-strip{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px}.vis-s{width:156px;border:2px solid #13201f;border-radius:10px;padding:6px;background:#fff;color:#13201f;display:flex;flex-direction:column;gap:4px}.vis-s b{font-size:13px;line-height:1.2;flex:1}.vis-sg{cursor:grab;touch-action:none;border:1px solid #13201f44}
.vis-n{white-space:nowrap;display:flex;align-items:center;justify-content:space-between;font-weight:800;font-size:13px}.vis-n button{width:34px;height:34px;border:2px solid #13201f;border-radius:8px;background:#fff;color:#13201f;font:900 18px/1 Nunito,sans-serif;cursor:pointer}
.vis-sets{display:flex;flex-wrap:wrap;gap:12px;margin-top:10px}.vis-set{border:2px solid var(--line,#13201f);border-radius:14px;background:var(--card,#fff);padding:12px;display:flex;flex-direction:column;gap:6px}.vis-set b{font-size:18px}.vis-set .btn{min-height:44px;padding:6px 12px;font-size:15px}
.vis-new{border:3px solid #13201f;border-radius:16px;background:var(--card,#fff);padding:14px;margin:10px 0}.vis-nf{gap:14px!important}.vis-nf label{display:grid;gap:4px}
.vis-tpls{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:12px}.vis-tpl{border:2px solid #13201f;border-radius:12px;background:#fff;color:#13201f;padding:8px;cursor:pointer;display:grid;gap:6px;align-content:start;font:inherit}.vis-tpl .vis-mini{border:1px solid #13201f44}.vis-tpl:hover{outline:3px solid #ffd60a}
@media(max-width:600px){.vis-find input{width:100%}.vis-tray.full{top:4px;padding:8px 10px}}`;
document.head.appendChild(st);
})();
