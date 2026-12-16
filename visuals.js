/* ycarehub Visuals tab (Dec 16 2026): the pages from the Canva deck "YMCA Visuals & Policy References".
   #visuals = every page with a small picture of it. #vis-<id> = one page, a landscape letter sheet.
   - Each sheet is made of page-editor pieces (text, shapes, pictures), so Edit page moves, retypes, resizes,
     recolors, copies and deletes anything on it. Starting pages live in data/visuals.js.
   - The list (names, order, copies, removed pages) saves in data/site.js (visuals) through edit.js. */
(function(){
"use strict";
const D=window.YCH_VIS_DATA||{list:[],seed:{},pics:{}};
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const clone=o=>JSON.parse(JSON.stringify(o));
const PE=()=>window.PageEditor,YE=()=>window.YCH_EDIT||{};
const EDITING=()=>document.documentElement.classList.contains("pe-on");
const GROUPS=[["signs","Space signs"],["sheets","Staff and student sheets"],["policy","Ratios and policies"],["more","More pages"]];
const NAMES=new Set(["vis-cards","vis-students","vis-group7","vis-group9"]);
const PRIV="Print these and write names by hand. Please don't type children's names or birthdays here: this site is public.";
function list(){const S=((YE().site||window.YCH_SITE||{}).visuals)||{};const l=clone(S.list||D.list),off=S.off||[];
 D.list.forEach(x=>{if(!l.some(y=>y.id===x.id)&&!off.some(y=>y.id===x.id))l.push(clone(x))});return {list:l,off:clone(off)}}
function save(o,msg){if(!YE().setVisuals){toast("Turn on edit mode (Admin) to change this.");return false}YE().setVisuals(o);if(msg)toast(msg);return true}
let T;function toast(m){let t=document.getElementById("vis-toast");if(!t){t=document.createElement("div");t.id="vis-toast";t.className="lan-toast vis-toast";t.setAttribute("role","status");document.body.appendChild(t)}t.textContent=m;t.classList.add("on");clearTimeout(T);T=setTimeout(()=>t.classList.remove("on"),3000)}
const names=x=>NAMES.has(x.id)||NAMES.has(x.from);
let SURE="";

/* ---------- all the pages ---------- */
function index(V){
 const o=list(),ed=EDITING();
 const tile=x=>`<div class="vis-tile" data-vid="${x.id}"><button type="button" class="vis-thumb" data-vis="open" aria-label="Open ${esc(x.t)}"><span class="vis-mini" data-mini="${x.id}"></span></button>
  <div class="vis-cap">${ed?`<span class="vis-grip" title="Drag to reorder" aria-hidden="true"><svg viewBox="0 0 24 24"><circle cx="9" cy="6" r="1.8"/><circle cx="15" cy="6" r="1.8"/><circle cx="9" cy="12" r="1.8"/><circle cx="15" cy="12" r="1.8"/><circle cx="9" cy="18" r="1.8"/><circle cx="15" cy="18" r="1.8"/></svg></span>`:""}<b${ed?` contenteditable="true" spellcheck="true" data-vname="${x.id}"`:""}>${esc(x.t)}</b></div>
  <div class="row"><button type="button" class="btn" data-vis="open">${ed?"Open and edit":"Open"}</button><button type="button" class="btn ghost" data-vis="print">Print</button>${ed?`<button type="button" class="btn ghost" data-vis="copy">Make a copy</button><button type="button" class="btn ghost" data-vis="off">${SURE===x.id?"Tap again to remove":"Remove"}</button>`:""}</div></div>`;
 V.innerHTML=`<section class="ucover pe-free" style="background:var(--soft,#e6f3fb)"><div class="unum long">Visuals</div><h2>Signs, sheets and ratio charts</h2><p>Open a page to print it. Every page prints on one landscape letter sheet.</p></section>
 <div class="pe-free vis-all">${ed?`<p class="noprint row vis-top"><button type="button" class="btn" data-vis="blank">New blank page</button><span class="note">Tap a name to change it. Drag the dots to reorder. Open a page to change what's on it.</span></p>`:""}
 ${GROUPS.map(([g,t])=>{const L=o.list.filter(x=>(x.g||"more")===g);if(!L.length)return "";return `<section class="vis-sec"><div class="vis-h"><h3 class="lsec">${t}</h3>${L.length>1?`<button type="button" class="btn ghost" data-vis="printall" data-g="${g}">Print all ${L.length}</button>`:""}</div>${L.some(names)?`<p class="note">${PRIV}</p>`:""}<div class="vis-grid" data-g="${g}">${L.map(tile).join("")}</div></section>`}).join("")}
 ${ed&&o.off.length?`<section class="vis-sec"><h3 class="lsec">Removed pages</h3><div class="row">${o.off.map(x=>`<button type="button" class="btn ghost" data-vis="back" data-id="${x.id}">Bring back ${esc(x.t)}</button>`).join("")}</div></section>`:""}</div>`;
 minis(V);
 V.querySelectorAll("[data-vname]").forEach(b=>{b.addEventListener("keydown",e=>{if(e.key==="Escape"){e.preventDefault();b.blur()}});
  b.addEventListener("blur",()=>{const o=list(),x=o.list.find(y=>y.id===b.dataset.vname),v=b.innerText.replace(/\s+/g," ").trim();if(!x)return;if(!v){b.textContent=x.t;return}if(v!==x.t){x.t=v;save(o,"Renamed.")}b.textContent=x.t})});
 V.querySelectorAll(".vis-grip").forEach(g=>g.addEventListener("pointerdown",e=>drag(e,g)));
}
function minis(V){if(!PE()||!PE().renderPage)return;(V||document).querySelectorAll("[data-mini]").forEach(m=>{m.innerHTML="";m.appendChild(PE().renderPage(m.dataset.mini,m.clientWidth||300))})}
function drag(e,grip){e.preventDefault();const t=grip.closest(".vis-tile"),grid=t.parentNode;t.classList.add("drag"); /* listen on the window: moving the tile in the page drops pointer capture */
 const mv=ev=>{const over=(document.elementFromPoint(ev.clientX,ev.clientY)||document.body).closest(".vis-tile");if(!over||over===t||over.parentNode!==grid)return;const r=over.getBoundingClientRect(),k=[...grid.children];
  if(k.indexOf(over)>k.indexOf(t)){if(ev.clientX>r.left+r.width*.3||ev.clientY>r.top+r.height*.6)over.after(t)}else if(ev.clientX<r.left+r.width*.7||ev.clientY<r.top+r.height*.4)over.before(t)};
 const up=()=>{removeEventListener("pointermove",mv);removeEventListener("pointerup",up);removeEventListener("pointercancel",up);t.classList.remove("drag");
  const ids=[...grid.children].map(x=>x.dataset.vid),o=list(),was=o.list.filter(x=>ids.includes(x.id)).map(x=>x.id);if(was.join()===ids.join())return;const q=ids.map(id=>o.list.find(x=>x.id===id));o.list=o.list.map(x=>ids.includes(x.id)?q.shift():x);save(o,"Order saved.")};
 addEventListener("pointermove",mv);addEventListener("pointerup",up);addEventListener("pointercancel",up)}

/* ---------- one page ---------- */
function sheet(V,id){
 const o=list(),i=o.list.findIndex(x=>x.id===id),x=o.list[i];
 if(!x){V.innerHTML=`<p class="lede pe-free">That page isn't here anymore.</p><p class="pe-free"><button type="button" class="btn" data-go="visuals">See all visuals</button></p>`;bar("");return}
 const pv=o.list[(i-1+o.list.length)%o.list.length],nx=o.list[(i+1)%o.list.length];
 bar(`<div class="vis-bar noprint"><button type="button" class="btn ghost" data-go="visuals">All visuals</button><h2>${esc(x.t)}</h2><button type="button" class="btn ghost" data-go="${pv.id}" aria-label="Back to ${esc(pv.t)}">Back</button><button type="button" class="btn ghost" data-go="${nx.id}" aria-label="Next: ${esc(nx.t)}">Next</button><button type="button" class="btn" data-vprint="${x.id}">Print</button></div>${names(x)?`<p class="note vis-note noprint">${PRIV}</p>`:""}`);
 V.innerHTML=`<div class="vis-sheet" aria-label="${esc(x.t)}"></div>`;
}
/* the title row sits above #view, so the sheet always starts at the very top of it and the pieces line up */
function bar(h){let b=document.getElementById("visbar");if(!h){if(b)b.remove();return}if(!b){b=document.createElement("div");b.id="visbar";const v=document.getElementById("view");v.parentNode.insertBefore(b,v)}b.innerHTML=h}
function page(V,h){if(h==="visuals"){bar("");index(V)}else sheet(V,h)}

/* ---------- print ---------- */
function print(ids){
 if(!PE())return;const w=window.open("","_blank");if(!w){toast("Allow pop-ups to print.");return}
 const base=location.href.split("#")[0],L=list().list;
 w.document.write(`<!DOCTYPE html><html><head><base href="${esc(base)}"><title>${esc(ids.length===1?(L.find(x=>x.id===ids[0])||{}).t:"Y Care visuals")}</title>${[...document.querySelectorAll('link[href*="fonts.googleapis"],link[href*="pe-editor.css"]')].map(l=>`<link rel="stylesheet" href="${esc(l.href)}">`).join("")}<style>@page{size:11in 8.5in;margin:0}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}body{margin:0;font-family:Nunito,Arial,sans-serif}.vis-p{position:relative;width:1056px;height:815px;overflow:hidden;break-after:page;background:#fff}.vis-p:last-child{break-after:auto}</style></head><body>${ids.map(id=>{const d=PE().renderPage(id,1056);d.className="vis-p";return d.outerHTML}).join("")}</body></html>`);
 w.document.close();
 const pics=[...w.document.images].map(i=>i.complete?0:new Promise(r=>{i.onload=i.onerror=r}));
 const links=[...w.document.querySelectorAll("link")].map(l=>l.sheet?0:new Promise(r=>{l.onload=l.onerror=r}));
 Promise.race([Promise.all(pics.concat(links)).then(()=>w.document.fonts.ready),new Promise(r=>setTimeout(r,5000))]).then(()=>setTimeout(()=>{w.focus();w.print()},250));
}

document.addEventListener("click",e=>{
 const p=e.target.closest&&e.target.closest("[data-vprint]");if(p){print([p.dataset.vprint]);return}
 const b=e.target.closest&&e.target.closest("[data-vis]");if(!b)return;const a=b.dataset.vis,tile=b.closest(".vis-tile"),id=tile&&tile.dataset.vid;
 if(a==="open"){location.hash=id;return}
 if(a==="print"){print([id]);return}
 if(a==="printall"){print(list().list.filter(x=>(x.g||"more")===b.dataset.g).map(x=>x.id));return}
 if(!EDITING())return;
 const o=list(),i=o.list.findIndex(x=>x.id===id),nid="vis-c"+Date.now().toString(36),V=document.getElementById("view");
 if(a==="copy"){const x=o.list[i];PE().copyPage(id,nid);o.list.splice(i+1,0,{id:nid,t:x.t+" copy",g:x.g,from:x.from||x.id});if(save(o,"Copied. Open the copy to change it."))index(V)}
 else if(a==="blank"){o.list.push({id:nid,t:"New page",g:"more"});if(save(o))location.hash=nid}
 else if(a==="off"){if(SURE!==id){SURE=id;index(V);return}SURE="";o.off.push(o.list.splice(i,1)[0]);if(save(o,"Removed. You can bring it back at the bottom."))index(V)}
 else if(a==="back"){const j=o.off.findIndex(x=>x.id===b.dataset.id);if(j>-1){o.list.push(o.off.splice(j,1)[0]);if(save(o,"It's back."))index(V)}}
});
const on=()=>/^#vis(uals$|-)/.test(location.hash);
/* pictures added on this device load a moment after the page does */
document.addEventListener("pe-ready",()=>{if(location.hash==="#visuals")minis()});
let rz;addEventListener("resize",()=>{clearTimeout(rz);rz=setTimeout(()=>{if(location.hash==="#visuals")minis();else if(on()&&PE())PE().apply()},150)});
let was=EDITING();new MutationObserver(()=>{const n=EDITING();if(n!==was){was=n;SURE="";if(location.hash==="#visuals")index(document.getElementById("view"))}}).observe(document.documentElement,{attributes:true,attributeFilter:["class"]});
window.YCH_VIS={page,bar};
const st=document.createElement("style");st.textContent=`
.vis-sheet{position:relative;width:100%;aspect-ratio:1056/816;background:#fff;box-shadow:0 0 0 2px #13201f,0 6px 22px #0003}
.vis-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:8px 0 14px}.vis-bar h2{flex:1 1 220px;margin:0}
.vis-note{margin:0 0 12px}
.vis-sec{margin:22px 0}.vis-h{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between}
.vis-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,270px),1fr));gap:16px;margin-top:10px}
.vis-tile{background:var(--card,#fff);border:2px solid var(--line,#13201f);border-radius:16px;padding:10px;display:flex;flex-direction:column;gap:8px;min-width:0}
.vis-tile.drag{opacity:.6;outline:4px solid #ffd60a}
.vis-tile .row{margin-top:auto;gap:6px;display:flex;flex-wrap:wrap}.vis-tile .btn{min-height:44px;padding:6px 12px;font-size:15px}
.vis-thumb{display:block;width:100%;padding:0;border:1px solid #13201f55;border-radius:8px;background:#fff;overflow:hidden;cursor:pointer}
.vis-mini{display:block;position:relative;width:100%;aspect-ratio:1056/816;overflow:hidden;pointer-events:none}.vis-mini .pe-item{pointer-events:none!important}
.vis-cap{display:flex;gap:6px;align-items:center}.vis-cap b{flex:1;font-size:18px;min-width:0}.vis-cap b[contenteditable]{outline:2px dashed #ff4fa366;outline-offset:3px;border-radius:4px;cursor:text}.vis-cap b[contenteditable]:focus{outline:3px solid #ffd60a}
.vis-grip{width:32px;height:40px;display:grid;place-items:center;cursor:grab;touch-action:none}.vis-grip svg{width:24px;height:24px;pointer-events:none}`;
document.head.appendChild(st);
})();
