/* ycarehub Shopping list (Dec 16 2026).
   #shopping = what to buy, with stores, prices and links. #shopping-list = my list. #shopping-stores = top stores.
   #shopping-share.<code> = a list someone sent.
   - Starting items are in data/shopping.js. Changes made in edit mode save in data/site.js (shopping) through edit.js.
   - My list stays on this device. "Send this list" makes a link that opens it anywhere; an admin can also save a list for everyone. */
(function(){
"use strict";
const D=window.YCH_SHOP_DATA||{cats:[],stores:[],items:[]};
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const clone=o=>JSON.parse(JSON.stringify(o));
const YE=()=>window.YCH_EDIT||{};
const EDITING=()=>document.documentElement.classList.contains("pe-on")&&!!(YE().isAdmin&&YE().isAdmin());
const uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
const LK="ych-shop-"+(location.pathname.split("/")[1]||"").toLowerCase();
const money=n=>"$"+(Math.round(n*100)/100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g,",");
const each=n=>n<1?(n*100<10?(n*100).toFixed(1):Math.round(n*100))+"\u00a2":money(n);
const today=()=>{const d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const dayOf=s=>{const [y,m,d]=String(s||"").split("-").map(Number);return y?new Date(y,m-1,d).toLocaleDateString([],{month:"short",day:"numeric",year:"numeric"}):""};
const web=u=>{try{const x=new URL(/^https?:/i.test(u)?u:"https://"+u);return /^https?:$/.test(x.protocol)&&x.hostname.includes(".")?x.href:""}catch(e){return ""}};
const num=v=>{const n=parseFloat(String(v).replace(/[^0-9.]/g,""));return isFinite(n)&&n>=0?Math.min(n,99999):0};
const CK='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5L20 7"/></svg>';
const GRIP='<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.8"/><circle cx="15" cy="6" r="1.8"/><circle cx="9" cy="12" r="1.8"/><circle cx="15" cy="12" r="1.8"/><circle cx="9" cy="18" r="1.8"/><circle cx="15" cy="18" r="1.8"/></svg>';

/* ---------- what's saved for everyone ---------- */
function load(){const S=((YE().site||window.YCH_SITE||{}).shopping)||{};
 const o={items:clone(S.items||D.items),stores:clone(S.stores||D.stores),off:clone(S.off||[]),lists:clone(S.lists||[])};
 D.items.forEach(x=>{const y=o.items.find(z=>z.id===x.id);if(!y){if(!o.off.includes(x.id))o.items.push(clone(x));return}
  x.o.forEach(f=>{const g=y.o.find(z=>z.id===f.id);if(g&&g.url===f.url&&String(f.d)>String(g.d)){g.p=f.p;g.d=f.d}})});
 return o}
function save(o,msg){if(!YE().setShopping||!EDITING()){toast("Turn on edit mode (Admin) to change this.");return false}YE().setShopping(o);if(msg)toast(msg);return true}
let T;function toast(m){let t=document.getElementById("shop-toast");if(!t){t=document.createElement("div");t.id="shop-toast";t.className="lan-toast";t.setAttribute("role","status");document.body.appendChild(t)}t.textContent=m;t.classList.add("on");clearTimeout(T);T=setTimeout(()=>t.classList.remove("on"),3400)}

/* ---------- my list: [{k,s,t,p,u,n,b}] keeps its own copy of the name and price, so it still reads if an item is removed ---------- */
let ME=[];
function getMe(){try{const v=JSON.parse(localStorage.getItem(LK)||"[]");ME=Array.isArray(v)?v:[]}catch(e){}}
getMe();
const keep=()=>{try{localStorage.setItem(LK,JSON.stringify(ME))}catch(e){}};
window.addEventListener("storage",e=>{if(e.key===LK){getMe();redraw()}});
const on=k=>ME.find(x=>x.k===k);
function live(o){const m=new Map();o.items.forEach(i=>i.o.forEach(f=>m.set(f.id,f)));ME.forEach(x=>{const f=m.get(x.k);if(f){x.s=f.s;x.t=f.t;x.p=f.p;x.u=f.url}})}
function setN(k,n,f){const x=on(k);n=Math.max(0,Math.min(999,Math.round(n)||0));if(!n)ME=ME.filter(y=>y.k!==k);else if(x)x.n=n;else if(f)ME.push({k,s:f.s,t:f.t,p:f.p,u:f.url,n,b:0});keep()}
const total=L=>L.reduce((a,x)=>a+x.p*x.n,0);
const b64=s=>btoa(unescape(encodeURIComponent(s))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const unb=s=>decodeURIComponent(escape(atob(s.replace(/-/g,"+").replace(/_/g,"/"))));
const pack=L=>L.map(x=>/^c/.test(x.k)&&x.c?[0,x.n,x.t,x.s,x.p]:[x.k,x.n]);
function unpack(a,o){const m=new Map();o.items.forEach(i=>i.o.forEach(f=>m.set(f.id,f)));
 return (Array.isArray(a)?a:[]).slice(0,300).map(r=>{if(!Array.isArray(r))return 0;const n=Math.max(1,Math.min(999,Math.round(r[1])||1));
  if(r[0]===0)return {k:uid("c"),c:1,t:String(r[2]||"").slice(0,120),s:String(r[3]||"").slice(0,40),p:num(r[4]),u:"",n,b:0};
  const f=m.get(r[0]);return f?{k:f.id,s:f.s,t:f.t,p:f.p,u:f.url,n,b:0}:0}).filter(x=>x&&x.t)}
function addAll(L){L.forEach(x=>{const y=!x.c&&on(x.k);if(y)y.n=Math.min(999,y.n+x.n);else ME.push(x)});keep()}

/* ---------- the page ---------- */
const view=()=>document.getElementById("view");
let OPEN="",Q="",CAT="",STORE="",NEWI=false,SURE="",PEND=false;
const typing=()=>{const a=document.activeElement,v=view();return a&&v&&v.contains(a)&&(a.isContentEditable||(/INPUT|TEXTAREA/.test(a.tagName)&&a.type!=="checkbox"))};
function redraw(){if(!/^#shopping/.test(location.hash)||!view())return;const y=scrollY;page(view(),location.hash.slice(1));scrollTo(0,y)}
/* after someone taps off a box, let their next tap land before the page redraws */
const later=()=>{if(PEND)return;PEND=true;setTimeout(()=>{PEND=false;if(!typing())redraw()},220)};
const sname=(o,id)=>(o.stores.find(s=>s.id===id)||{}).n||(id||"Any store");
const storeSel=(o,sel,at,first)=>`<select ${at}>${first!==undefined?`<option value="">${first}</option>`:""}${o.stores.map(s=>`<option value="${esc(s.id)}"${s.id===sel?" selected":""}>${esc(s.n)}</option>`).join("")}</select>`;
const cats=o=>[...new Set(D.cats.concat(o.items.map(x=>x.c).filter(Boolean)))];
const count=()=>ME.reduce((a,x)=>a+(x.b?0:1),0);

function page(V,h){
 const o=load(),tab=/^shopping-list/.test(h)?"list":/^shopping-stores/.test(h)?"stores":/^shopping-share/.test(h)?"share":"";live(o);
 const n=count();
 V.innerHTML=`<section class="ucover noprint" style="background:var(--soft,#e6f3fb)"><div class="unum long">Shopping list</div><h2>What to buy and where to get it</h2><p>Compare stores, add what you need, then print your list or send it to your phone.</p></section>
 <div class="pe-free sup shop">
 <nav class="sup-tabs noprint" aria-label="Shopping list">${[["","Find supplies",0],["list","My list",n],["stores","Top stores",0]].map(([k,l,c])=>`<button type="button" data-go="shopping${k?"-"+k:""}" class="${tab===k?"on":""}"${tab===k?' aria-current="page"':""}>${l}${c?` <i>${c}</i>`:""}</button>`).join("")}</nav>
 ${tab==="list"?myList(o):tab==="stores"?stores(o):tab==="share"?shared(o,h):find(o)}</div>`;
 wire(V,o)}

/* ---------- find supplies ---------- */
function offers(o,it,ed){
 const cmp=it.u&&it.o.length>1&&it.o.every(f=>f.q>0),low=cmp?Math.min(...it.o.map(f=>f.p/f.q)):0;
 return it.o.filter(f=>!STORE||ed||f.s===STORE).map(f=>{const m=on(f.id),per=it.u&&f.q>1?f.p/f.q:0;
  return `<div class="shop-o" data-o="${f.id}"><div class="shop-t">${ed?storeSel(o,f.s,'data-os aria-label="Store"'):`<em>${esc(sname(o,f.s))}</em>`}
   ${ed?`<b class="shop-ed" contenteditable="true" spellcheck="true" data-e="t" aria-label="Product">${esc(f.t)}</b>`:`<a href="${esc(f.url)}" target="_blank" rel="noopener">${esc(f.t)}</a>`}
   <small>${per?`About ${each(per)} for each ${esc(it.u)}. `:""}${f.x&&!ed?esc(f.x)+". ":""}Checked ${esc(dayOf(f.d))}</small>
   ${ed?`<button type="button" class="btn ghost shop-dt" data-h="dt" aria-expanded="${OPEN===f.id}">${OPEN===f.id?"Close":"Link and details"}</button>`:""}${ed&&OPEN===f.id?`<div class="sup-fs"><label class="big"><span>Link</span><input data-e="url" value="${esc(f.url)}" inputmode="url"></label><label class="sm"><span>How many in it</span><input data-e="q" inputmode="numeric" value="${f.q||""}"></label><label class="big"><span>Note</span><input data-e="x" maxlength="120" value="${esc(f.x||"")}"></label></div><div class="row"><button type="button" class="btn ghost" data-h="today">Price is still right today</button>${f.url?`<a class="btn ghost" href="${esc(f.url)}" target="_blank" rel="noopener">Open link</a>`:""}<button type="button" class="btn ghost" data-h="offx">${SURE===f.id?"Tap again to remove":"Remove"}</button></div>`:""}</div>
   <div class="shop-p">${ed?`<b class="shop-ed" contenteditable="true" data-e="p" aria-label="Price">${money(f.p)}</b>`:`<b>${money(f.p)}</b>`}${cmp&&Math.abs(f.p/f.q-low)<1e-9?`<em class="best">Lowest price for each</em>`:""}</div>
   <div class="shop-a noprint">${m?`<div class="sup-q"><button type="button" data-h="less" aria-label="One less ${esc(f.t)}">-</button><b>${m.n}</b><button type="button" data-h="more" aria-label="One more ${esc(f.t)}">+</button></div>`:`<button type="button" class="btn" data-h="add">Add to list</button>`}</div></div>`}).join("")}
function card(o,it,ed){return `<section class="shop-i" data-i="${it.id}"><div class="shop-h">${ed?`<span class="shop-grip" title="Drag to move" data-grip>${GRIP}</span><h3 class="shop-ed" contenteditable="true" spellcheck="true" data-in="n" aria-label="Item">${esc(it.n)}</h3>`:`<h3>${esc(it.n)}</h3>`}
 <a class="shop-more noprint" href="https://www.amazon.com/s?k=${encodeURIComponent(it.n+" for kids classroom")}" target="_blank" rel="noopener">Look on Amazon too</a></div>${offers(o,it,ed)}
 ${ed?`<div class="row shop-ib"><button type="button" class="btn ghost" data-h="offnew">Add a store</button><label><span>Category</span><select data-ic>${cats(o).map(c=>`<option${c===it.c?" selected":""}>${esc(c)}</option>`).join("")}<option value="+">New category...</option></select></label><label class="sm"><span>Compare by each</span><input data-in="u" maxlength="20" value="${esc(it.u)}" placeholder="Like crayon"></label><button type="button" class="btn ghost" data-h="itx">${SURE===it.id?"Tap again to remove":"Remove item"}</button></div>`:""}</section>`}
function results(o,ed){const q=Q.trim().toLowerCase(),words=q.split(/\s+/).filter(Boolean).map(w=>w.length>3?w.replace(/s$/,""):w);
 const L=o.items.filter(x=>(!CAT||x.c===CAT)&&(!STORE||x.o.some(f=>f.s===STORE))&&(!q||words.every(w=>(x.n+" "+x.c+" "+x.o.map(f=>f.t+" "+sname(o,f.s)).join(" ")).toLowerCase().includes(w))));
 const look=q?`<section class="shop-i"><div class="shop-h"><h3>${L.length?"Not what you need?":"Nothing here for"} "${esc(Q.trim())}"</h3></div><p>Search for it at a store:</p><div class="row">${o.stores.filter(s=>s.find).map(s=>`<a class="btn ghost" target="_blank" rel="noopener" href="${esc(s.find+encodeURIComponent(Q.trim()))}">${esc(s.n)}</a>`).join("")}</div><div class="row" style="margin-top:10px"><button type="button" class="btn" data-h="addq">Add "${esc(Q.trim())}" to my list anyway</button></div></section>`:"";
 if(!L.length&&!q)return `<p class="lede">Nothing matches. <button type="button" class="btn ghost" data-h="clear">Show everything</button></p>`;
 return cats(o).filter(c=>L.some(x=>x.c===c)).map(c=>`<div class="shop-g" data-cat="${esc(c)}"><h3 class="lsec">${esc(c)}</h3>${c==="Snacks"?`<p class="note">Check every label against your children's allergy and care plans before you buy.</p>`:""}${L.filter(x=>x.c===c).map(x=>card(o,x,ed)).join("")}</div>`).join("")+look}
function find(o){const ed=EDITING();
 return `<div class="sup-find noprint"><label style="flex:2 1 240px;max-width:none"><span>Find an item</span><input type="search" data-q value="${esc(Q)}" list="shop-dl" placeholder="Like markers or jump ropes"></label>
 <label><span>Category</span><select data-cat>${`<option value="">All categories</option>`+cats(o).map(c=>`<option${c===CAT?" selected":""}>${esc(c)}</option>`).join("")}</select></label>
 <label><span>Store</span>${storeSel(o,STORE,"data-store","All stores")}</label></div>
 <datalist id="shop-dl">${[...new Set(o.items.map(x=>x.n).concat((window.INV||[]).map(x=>x.i)))].sort().map(x=>`<option value="${esc(x)}">`).join("")}</datalist>
 <p class="note">Prices came from each store's website on the date shown. They change, and your local store may be different, so check before you buy. Tax and shipping aren't included.</p>
 ${ed?`<div class="row noprint"><button type="button" class="btn" data-h="newi" aria-expanded="${NEWI}">Add an item</button></div>${NEWI?newForm(o):""}`:""}
 <div id="shop-res">${results(o,ed)}</div>
 ${ME.length?`<div class="shop-bar noprint"><b>${ME.length} on your list, about ${money(total(ME))}</b><button type="button" class="btn" data-go="shopping-list">See my list</button></div>`:""}`}
function newForm(o){return `<form class="sup-form" data-new><h3 class="lsec">Add an item</h3><div class="sup-fs"><label class="big"><span>What is it?</span><input name="n" required maxlength="80" placeholder="Like Scissors"></label><label><span>Category</span><select name="c">${cats(o).map(c=>`<option${c===CAT?" selected":""}>${esc(c)}</option>`).join("")}</select></label><label><span>Store</span>${storeSel(o,"",'name="s"')}</label><label class="big"><span>Product name and size</span><input name="t" required maxlength="140"></label><label class="sm"><span>Price</span><input name="p" inputmode="decimal" required></label><label class="wide"><span>Link to it</span><input name="url" inputmode="url" required></label></div><div class="row"><button class="btn">Add</button><button type="button" class="btn ghost" data-h="newi">Close</button></div></form>`}

/* ---------- my list ---------- */
function lines(o,L,ro){const ids=[...new Set(L.map(x=>x.s))].sort((a,b)=>!a-!b||sname(o,a).localeCompare(sname(o,b)));
 return ids.map(s=>{const G=L.filter(x=>x.s===s),st=o.stores.find(x=>x.id===s);return `<section class="sup-g"><div class="sup-gh"><h3>${esc(sname(o,s))}</h3><span>${total(G)?"About "+money(total(G)):""}</span></div>${G.map(x=>`<div class="shop-l${x.b?" got":""}" data-k="${esc(x.k)}">${ro?"":`<label class="shop-ck"><input type="checkbox" data-b${x.b?" checked":""} aria-label="Got ${esc(x.t)}"></label>`}
  <div class="sup-n">${x.u?`<a href="${esc(x.u)}" target="_blank" rel="noopener">${esc(x.t)}</a>`:`<b>${esc(x.t)}</b>${st&&st.find?` <a class="noprint" target="_blank" rel="noopener" href="${esc(st.find+encodeURIComponent(x.t))}">Find it at ${esc(st.n)}</a>`:""}`}<small>${x.p?money(x.p)+" for one":"No price yet"}</small></div>
  ${ro?`<b>${x.n}</b>`:`<div class="sup-q"><button type="button" class="noprint" data-h="less" aria-label="One less ${esc(x.t)}">-</button><b>${x.n}</b><button type="button" class="noprint" data-h="more" aria-label="One more ${esc(x.t)}">+</button></div>`}<b class="shop-lt">${x.p?money(x.p*x.n):""}</b></div>`).join("")}</section>`}).join("")}
function myList(o){const got=ME.filter(x=>x.b).length,ed=EDITING();
 const saved=o.lists.length?`<section class="sup-form noprint"><h3 class="lsec">Lists saved for everyone</h3>${o.lists.map(l=>`<div class="shop-sv" data-l="${l.id}">${ed?`<b class="shop-ed" contenteditable="true" data-ln>${esc(l.t)}</b>`:`<b>${esc(l.t)}</b>`}<button type="button" class="btn ghost" data-h="use">Add it to my list</button>${ed?`<button type="button" class="btn ghost" data-h="lx">${SURE===l.id?"Tap again to delete":"Delete"}</button>`:""}</div>`).join("")}</section>`:"";
 const own=`<form class="sup-form noprint" data-own><h3 class="lsec">Add something else</h3><div class="sup-fs"><label class="big"><span>What do you need?</span><input name="t" required maxlength="120" autocomplete="off"></label><label><span>Store</span>${storeSel(o,"",'name="s"',"Any store")}</label><label class="sm"><span>Price, if you know it</span><input name="p" inputmode="decimal"></label><label class="sm"><span>How many</span><input name="n" inputmode="numeric" value="1"></label></div><button class="btn">Add to my list</button></form>`;
 if(!ME.length)return `<section class="card"><h3 class="lsec">Your list is empty</h3><p>Go to <b>Find supplies</b> and tap <b>Add to list</b> on anything you need.</p><button type="button" class="btn" data-go="shopping">Find supplies</button></section>${saved}${own}`;
 return `<h2 class="shop-ph">Shopping list</h2><div class="shop-tot"><b>About ${money(total(ME))}</b><span>${ME.length} item${ME.length===1?"":"s"}${got?`, ${got} already in the cart`:""}. Tax and shipping aren't included.${ME.some(x=>!x.p)?" Items with no price aren't counted.":""}</span></div>
 <div class="row noprint"><button type="button" class="btn" data-h="send">Send this list</button><button type="button" class="btn ghost" data-h="print">Print</button><button type="button" class="btn ghost" data-h="copy">Copy as text</button>${got?`<button type="button" class="btn ghost" data-h="ungot">Take off what I got</button>`:""}<button type="button" class="btn ghost" data-h="empty">${SURE==="empty"?"Tap again to clear it all":"Clear list"}</button>${ed?`<button type="button" class="btn ghost" data-h="saveall">Save this list for everyone</button>`:""}</div>
 <p class="note noprint">This list stays on this phone or computer. Tap Send this list to open it on another one or share it with someone.</p>
 <div id="shop-link"></div>${lines(o,ME)}${own}${saved}`}
function shared(o,h){let L=[];try{L=unpack(JSON.parse(unb(h.replace(/^shopping-share\.?/,""))),o)}catch(e){}
 if(!L.length)return `<section class="card"><h3 class="lsec">This list didn't open</h3><p>The link may be cut off. Ask for it again, or start your own.</p><button type="button" class="btn" data-go="shopping">Find supplies</button></section>`;
 return `<section class="card noprint"><h3 class="lsec">Someone sent you a list</h3><p>${L.length} item${L.length===1?"":"s"}, about ${money(total(L))} before tax and shipping.</p><div class="row"><button type="button" class="btn" data-h="take">${ME.length?"Add these to my list":"Use this list"}</button>${ME.length?`<button type="button" class="btn ghost" data-h="swap">Replace my list with this one</button>`:""}</div></section>${lines(o,L,true)}`}

/* ---------- top stores ---------- */
function stores(o){const ed=EDITING();return `<div class="shop-st">${o.stores.map(s=>{const n=o.items.filter(x=>x.o.some(f=>f.s===s.id)).length;return `<section class="shop-i" data-st="${esc(s.id)}"><div class="shop-h"><h3${ed?' class="shop-ed" contenteditable="true" data-sf="n"':""}>${esc(s.n)}</h3></div><p${ed?' class="shop-ed" contenteditable="true" data-sf="about"':""}>${esc(s.about)}</p>${ed?`<label class="sup-nl"><span>Website</span><input data-sf="url" value="${esc(s.url)}" inputmode="url"></label>`:""}<div class="row"><a class="btn" href="${esc(s.url)}" target="_blank" rel="noopener">Open website</a>${n?`<button type="button" class="btn ghost" data-h="only">See ${n} item${n===1?"":"s"}</button>`:""}${ed&&!n?`<button type="button" class="btn ghost" data-h="stx">${SURE===s.id?"Tap again to remove":"Remove"}</button>`:""}</div></section>`}).join("")}</div>
 ${ed?`<form class="sup-form" data-newst><h3 class="lsec">Add a store</h3><div class="sup-fs"><label><span>Name</span><input name="n" required maxlength="60"></label><label class="big"><span>Website</span><input name="url" required inputmode="url"></label><label class="wide"><span>Good for</span><input name="about" maxlength="200"></label></div><button class="btn">Add store</button></form>`:""}
 <p class="note">If the Y has a tax-exempt account at a store, use it at checkout. Keep the receipt if you want to be paid back.</p>`}

/* ---------- taps and typing ---------- */
const textOf=el=>el.innerText.replace(/\u00a0/g," ").replace(/\n{2,}/g,"\n").trim();
function asText(o){return [...new Set(ME.map(x=>x.s))].map(s=>sname(o,s)+"\n"+ME.filter(x=>x.s===s).map(x=>`- ${x.n} x ${x.t.replace(/\n/g," ")}${x.p?" ("+money(x.p)+")":""}${x.u?"\n  "+x.u:""}`).join("\n")).join("\n\n")+"\n\nAbout "+money(total(ME))+" before tax and shipping"}
function copy(t,ok){const done=()=>toast(ok);if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(t).then(done,()=>toast("Copying is blocked here. Press and hold the text to copy it."));else toast("Press and hold the text to copy it.")}
function tap(b,o){
 const a=b.dataset.h,sure=k=>{if(SURE===k){SURE="";return true}SURE=k;redraw();setTimeout(()=>{if(SURE===k){SURE="";if(!typing())redraw()}},5000);return false};
 const ie=b.closest("[data-i]"),oe=b.closest("[data-o]"),le=b.closest("[data-k]"),it=ie&&o.items.find(x=>x.id===ie.dataset.i),f=it&&oe&&it.o.find(x=>x.id===oe.dataset.o);
 if(a==="add"&&f){setN(f.id,1,f);toast("Added to your list.");return redraw()}
 if(a==="more"||a==="less"){const k=oe?oe.dataset.o:le.dataset.k,x=on(k);if(x)setN(k,x.n+(a==="more"?1:-1));return redraw()}
 if(a==="clear"){Q=CAT=STORE="";return redraw()}
 if(a==="addq"){ME.push({k:uid("c"),c:1,t:Q.trim().slice(0,120),s:STORE,p:0,u:"",n:1,b:0});keep();toast("Added to your list.");return redraw()}
 if(a==="only"){STORE=b.closest("[data-st]").dataset.st;Q=CAT="";location.hash="shopping";return}
 if(a==="print")return window.print();
 if(a==="copy")return copy(asText(o),"List copied. Paste it in a text or email.");
 if(a==="send"){const u=location.origin+location.pathname+"#shopping-share."+b64(JSON.stringify(pack(ME)));
  const box=document.getElementById("shop-link");box.innerHTML=`<div class="sup-form noprint"><label class="sup-nl" style="max-width:none"><span>Link to this list</span><input readonly value="${esc(u)}"></label><button type="button" class="btn" data-cp>Copy link</button></div>`;
  const i=box.querySelector("input");i.addEventListener("focus",()=>i.select());box.querySelector("[data-cp]").onclick=()=>copy(u,"Link copied.");
  if(navigator.share&&/Mobi|iPhone|iPad|Android/i.test(navigator.userAgent))navigator.share({title:"Shopping list",url:u}).catch(()=>{});return}
 if(a==="ungot"){ME=ME.filter(x=>!x.b);keep();return redraw()}
 if(a==="empty"){if(sure("empty")){ME=[];keep();redraw()}return}
 if(a==="take"||a==="swap"){let L=[];try{L=unpack(JSON.parse(unb(location.hash.replace(/^#shopping-share\.?/,""))),o)}catch(e){}if(a==="swap")ME=[];addAll(L);location.hash="shopping-list";return}
 if(a==="use"){const l=o.lists.find(x=>x.id===b.closest("[data-l]").dataset.l);if(l){addAll(unpack(l.l,o));toast("Added to your list.")}return redraw()}
 /* edit mode only from here */
 if(a==="newi"){NEWI=!NEWI;return redraw()}
 if(a==="saveall"){o.lists.push({id:uid("l"),t:"New list, "+dayOf(today()),l:pack(ME)});save(o,"Saved. Tap its name below to change it.");return redraw()}
 if(a==="lx"){const id=b.closest("[data-l]").dataset.l;if(sure(id)){o.lists=o.lists.filter(x=>x.id!==id);save(o,"List deleted.");redraw()}return}
 if(a==="dt"&&f){OPEN=OPEN===f.id?"":f.id;return redraw()}
 if(a==="today"&&f){f.d=today();save(o,"Marked as checked today.");return redraw()}
 if(a==="offnew"&&it){OPEN=uid("o");it.o.push({id:OPEN,s:o.stores[0].id,t:"Product name",p:0,q:0,url:"",d:today()});save(o);return redraw()}
 if(a==="offx"&&f){if(it.o.length<2){toast("This is the only store. Remove the item instead.");return}if(sure(f.id)){it.o=it.o.filter(x=>x!==f);save(o,"Removed.");redraw()}return}
 if(a==="itx"&&it){if(sure(it.id)){o.items=o.items.filter(x=>x!==it);if(D.items.some(x=>x.id===it.id))o.off.push(it.id);save(o,"Item removed.");redraw()}return}
 if(a==="stx"){const id=b.closest("[data-st]").dataset.st;if(sure(id)){o.stores=o.stores.filter(x=>x.id!==id);save(o,"Store removed.");redraw()}}}
function wire(V){
 const R=V.querySelector(".shop");if(!R)return;const $$=s=>[...R.querySelectorAll(s)],one=s=>R.querySelector(s);
 R.addEventListener("click",e=>{const b=e.target.closest("[data-h]");if(b&&R.contains(b)){e.preventDefault();tap(b,load())}});
 R.addEventListener("change",e=>{const t=e.target;
  if(t.matches("[data-cat]")&&t.tagName==="SELECT"){CAT=t.value;return redraw()}
  if(t.matches("[data-store]")){STORE=t.value;return redraw()}
  if(t.matches("[data-b]")){const x=on(t.closest("[data-k]").dataset.k);if(x){x.b=t.checked?1:0;keep()}return redraw()}
  const o=load(),ie=t.closest("[data-i]"),it=ie&&o.items.find(x=>x.id===ie.dataset.i);
  if(t.matches("[data-os]")&&it){const f=it.o.find(x=>x.id===t.closest("[data-o]").dataset.o);f.s=t.value;save(o);return redraw()}
  if(t.matches("[data-ic]")&&it){if(t.value==="+"){const s=document.createElement("input");s.placeholder="Type the new category";s.setAttribute("aria-label","New category");t.replaceWith(s);s.focus();s.addEventListener("blur",()=>{const v=s.value.trim(),p=load(),y=p.items.find(x=>x.id===it.id);if(v&&y){y.c=v;save(p,"Moved to "+v+".")}later()});return}it.c=t.value;save(o,"Moved to "+t.value+".");return redraw()}});
 const q=one("[data-q]");if(q)q.addEventListener("input",()=>{Q=q.value;const r=document.getElementById("shop-res");r.innerHTML=results(load(),EDITING());grips(r)});
 /* typing saves when you tap off; Esc finishes, Enter makes a new line in names */
 R.addEventListener("keydown",e=>{if(e.key==="Escape"&&(e.target.isContentEditable||/INPUT/.test(e.target.tagName)))e.target.blur();if(e.key==="Enter"&&e.target.matches('[data-e="p"]')){e.preventDefault();e.target.blur()}});
 R.addEventListener("paste",e=>{if(e.target.closest&&e.target.closest(".shop-ed")){e.preventDefault();document.execCommand("insertText",false,(e.clipboardData||window.clipboardData).getData("text/plain"))}});
 R.addEventListener("focusout",e=>{const t=e.target;if(!t.matches||!EDITING())return;const o=load(),v=t.isContentEditable?textOf(t):t.value!==undefined?String(t.value).trim():"";
  const ie=t.closest("[data-i]"),it=ie&&o.items.find(x=>x.id===ie.dataset.i);
  if(t.dataset.in&&it){if(it[t.dataset.in]===v||(t.dataset.in==="n"&&!v))return later();it[t.dataset.in]=v;save(o);return later()}
  if(t.dataset.e&&it){const oe=t.closest("[data-o]"),f=oe&&it.o.find(x=>x.id===oe.dataset.o),k=t.dataset.e;if(!f)return;
   if(k==="p"){const p=num(v);if(p===f.p)return later();f.p=p;f.d=today();save(o,"Price saved.");return later()}
   if(k==="q"){const n=Math.round(num(v));if(n===(f.q||0))return;f.q=n;save(o);return later()}
   if(k==="url"){if(v===f.url)return;const u=v&&web(v);if(v&&!u){toast("That link doesn't look right. Copy it from the store's page.");return}f.url=u;save(o,"Link saved.");return later()}
   if((f[k]||"")===v||(k==="t"&&!v))return later();f[k]=v;save(o);return later()}
  if(t.dataset.sf){const s=o.stores.find(x=>x.id===t.closest("[data-st]").dataset.st),k=t.dataset.sf;if(!s||s[k]===v||(k!=="about"&&!v))return;if(k==="url"){const u=web(v);if(!u){toast("That link doesn't look right.");return}s.url=u}else s[k]=v;save(o);return later()}
  if(t.dataset.ln!==undefined){const l=o.lists.find(x=>x.id===t.closest("[data-l]").dataset.l);if(l&&v&&v!==l.t){l.t=v;save(o)}}});
 const form=(s,fn)=>{const f=one(s);if(f)f.addEventListener("submit",e=>{e.preventDefault();fn(f.elements,load())})};
 form("[data-own]",(f)=>{ME.push({k:uid("c"),c:1,t:f.t.value.trim(),s:f.s.value,p:num(f.p.value),u:"",n:Math.max(1,Math.min(999,Math.round(num(f.n.value))||1)),b:0});keep();toast("Added to your list.");redraw()});
 form("[data-new]",(f,o)=>{const u=web(f.url.value.trim());if(!u){toast("That link doesn't look right. Copy it from the store's page.");return}
  const n=f.n.value.trim(),x=o.items.find(y=>y.n.toLowerCase()===n.toLowerCase()),offer={id:uid("o"),s:f.s.value,t:f.t.value.trim(),p:num(f.p.value),q:0,url:u,d:today()};
  if(x)x.o.push(offer);else o.items.push({id:uid("i"),n,c:f.c.value,u:"",o:[offer]});if(save(o,x?"Added to "+x.n+".":"Item added."))NEWI=false;redraw()});
 form("[data-newst]",(f,o)=>{const u=web(f.url.value.trim());if(!u){toast("That link doesn't look right.");return}o.stores.push({id:uid("s"),n:f.n.value.trim(),about:f.about.value.trim(),url:u,find:""});save(o,"Store added.");redraw()});
 grips(R)}
/* drag an item by its grip: up, down, or into another category */
function grips(R){R.querySelectorAll("[data-grip]").forEach(g=>g.addEventListener("pointerdown",e=>{e.preventDefault();if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();PEND=true;
 const el=g.closest(".shop-i");el.classList.add("drag");
 /* fold every card to its name while dragging, and keep this one under the finger */
 const box=document.getElementById("shop-res"),fold=v=>{const y=g.getBoundingClientRect().top;box.classList.toggle("fold",v);scrollBy(0,g.getBoundingClientRect().top-y)};fold(true);let x=e.clientX,y=e.clientY,moved=false,raf=0;
 const move=()=>{const at=document.elementFromPoint(x,y),c=at&&at.closest(".shop-g .shop-i"),grp=at&&at.closest(".shop-g");if(c&&c!==el){const r=c.getBoundingClientRect();if(y>r.top+r.height/2)c.after(el);else c.before(el)}else if(grp&&!grp.contains(el))grp.append(el)};
 const tick=()=>{const d=y<80?-14:y>innerHeight-120?14:0;if(d){scrollBy(0,d);move()}raf=requestAnimationFrame(tick)};raf=requestAnimationFrame(tick);
 const mv=v=>{x=v.clientX;y=v.clientY;moved=true;move()};
 const up=()=>{cancelAnimationFrame(raf);removeEventListener("pointermove",mv);removeEventListener("pointerup",up);removeEventListener("pointercancel",up);el.classList.remove("drag");fold(false);const at=g.getBoundingClientRect().top+scrollY;PEND=false;
  if(moved){const o=load(),seen=[...document.querySelectorAll(".shop-g .shop-i")].map(n=>n.dataset.i),m=o.items.find(i=>i.id===el.dataset.i);m.c=el.closest(".shop-g").dataset.cat;
   /* shown items take the new order in the spots shown items already had, so hidden ones stay put */
   const by=new Map(o.items.map(i=>[i.id,i]));let k=0;o.items=o.items.map(i=>seen.includes(i.id)?by.get(seen[k++]):i);save(o)}redraw();if(moved)scrollTo(0,at-innerHeight/3)};
 addEventListener("pointermove",mv);addEventListener("pointerup",up);addEventListener("pointercancel",up)}))}
/* "Find it in a store" buttons on other tabs */
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-shopq]");if(b){Q=b.dataset.shopq;CAT=STORE="";location.hash="shopping"}});
window.YCH_SHOP={page,redraw};
let was=EDITING();new MutationObserver(()=>{const n=EDITING();if(n!==was){was=n;redraw()}}).observe(document.documentElement,{attributes:true,attributeFilter:["class"]});
const st=document.createElement("style");st.textContent=`
.shop-g{margin:18px 0}.shop-i{border:2px solid var(--line,#13201f);border-radius:14px;background:var(--card,#fff);padding:12px 14px;margin:10px 0}.shop-i.drag{opacity:.55;outline:4px solid #ffd60a}
.shop-h{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center}.shop-h h3{margin:0;font-size:21px;flex:1 1 180px;white-space:pre-line}.shop-more{font-weight:700;font-size:14px}
.shop a:not(.btn){color:light-dark(#0b5c97,#9fd4ff);text-underline-offset:3px}.shop a.btn{text-decoration:none;display:inline-flex;align-items:center}
.shop-grip{cursor:grab;touch-action:none;padding:8px 4px;line-height:0}
.shop-o{display:grid;grid-template-columns:minmax(0,1fr) 120px 150px;gap:6px 14px;align-items:center;border-top:1px solid #8889;padding:10px 0;margin-top:8px}.shop-t a,.shop-t b{font-weight:800;font-size:17px;overflow-wrap:anywhere;white-space:pre-line}.shop-t small{display:block;font-weight:700;font-size:14px;opacity:.85;margin-top:3px}
.shop-p{text-align:right}.shop-p>b{font-size:22px}.shop em.best{background:#ffd60a;margin:4px 0 0;display:inline-block;text-align:center}.shop-a{display:flex;justify-content:flex-end}.shop .sup-q{min-width:0}.shop .sup-q b{min-width:34px;text-align:center}
.shop-ed{outline:2px dashed #ff4fa3;outline-offset:3px;border-radius:4px;cursor:text;min-width:40px;display:inline-block}.shop-ed:focus{outline-style:solid}.shop-ib{align-items:flex-end;gap:10px;margin-top:8px}.shop-ib label{flex:0 1 200px}.shop-t>select{max-width:240px;margin-bottom:6px;display:block}
.shop .sup-tabs{margin-top:18px}.fold .shop-o,.fold .shop-ib,.fold .shop-more,.fold .note{display:none}.shop-dt{margin-top:8px}
.shop-bar{position:sticky;bottom:62px;display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;justify-content:space-between;background:#13201f;color:#fff;border-radius:14px;padding:10px 16px;margin-top:16px;z-index:5}html.pe-on .shop-bar{bottom:84px}
.shop-tot{margin:16px 0 10px}.shop-tot b{display:block;font-size:30px;line-height:1.1}.shop-tot span{font-weight:700}.shop-ph{display:none}
.shop-l{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;padding:9px 4px;border-bottom:1px solid #8889}.shop-l .sup-n a:first-child{font-weight:800;font-size:17px}.shop-l .sup-n a.noprint{font-size:14px}.shop-l small{display:block}.shop-l.got .sup-n{text-decoration:line-through;opacity:.6}.shop-ck{display:grid;place-items:center;min-width:44px;min-height:44px}.shop-ck input{width:26px;height:26px}.shop-lt{min-width:80px;text-align:right}
.shop-st{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:12px;margin:16px 0}.shop-st .shop-i{margin:0;display:flex;flex-direction:column;gap:8px}.shop-st p{margin:0;flex:1}.shop-st .shop-h h3{flex:0 1 auto}
.shop-sv{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;padding:6px 0}.shop-sv b{flex:1 1 180px;font-size:17px}
@media(max-width:640px){.shop-o{grid-template-columns:minmax(0,1fr) auto}.shop-t{grid-column:1/-1}.shop-p{text-align:left}}
@media print{.lan-toast{display:none!important}.shop-ph{display:block}.shop-l{break-inside:avoid;padding:4px}.shop-l a{color:#000!important;text-decoration:none}.shop em{border:1px solid #000}}`;
document.head.appendChild(st);
if(/^#shopping/.test(location.hash))redraw();
})();
