/* ycarehub Supplies > Stickers (Dec 21 2026): NFC stickers and QR labels that open one item, ready to change its count.
   A sticker only holds a link. #supplies-t-ID opens one item, #supplies-b-SITE~SPOT opens everything kept in one spot, #supplies-tags is the demo, directions and label maker.
   Real taps save through the same sheet and staff code as the Supplies tab. IDs that start with "demo" are practice: they only save on that device. */
(function(){
"use strict";
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const BASE=()=>location.origin+location.pathname;
const LS={get(k,d){try{const v=localStorage.getItem("ych-tag-"+k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem("ych-tag-"+k,JSON.stringify(v))}catch(e){}}};
const IC={less:"M5 12h14",more:"M5 12h14M12 5v14",wave:"M6 8a6 6 0 010 8M10 5.5a10 10 0 010 13M14 3a14 14 0 010 18"};
const svg=d=>`<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg>`;
const ADMIN=()=>!!(window.YCH_EDIT&&window.YCH_EDIT.isAdmin&&window.YCH_EDIT.isAdmin());
let C=null,V=null,HASH="",LAST=null,ASK="",TAB=LS.get("tab","try"),PATH=LS.get("path","qr"),STEP=0,PHONE="",PICK=new Set(),KIND="item",SITE=null,NFCSPOT=true,MSG="";

/* ---------- links ---------- */
const itemLink=id=>BASE()+"#supplies-t-"+id;
const spotLink=(site,spot)=>BASE()+"#supplies-b-"+encodeURIComponent(site)+"~"+encodeURIComponent(spot);
function qr(text){try{const q=qrcode(0,"M");q.addData(text);q.make();return q.createSvgTag({cellSize:4,margin:8,scalable:true}).replace("<svg",'<svg role="img" aria-label="QR code"')}catch(e){return ""}}
const say=m=>{let t=document.getElementById("sup-toast");if(!t){t=document.createElement("div");t.id="sup-toast";t.className="lan-toast";t.setAttribute("role","status");document.body.appendChild(t)}t.textContent=m;t.classList.add("on");clearTimeout(say.t);say.t=setTimeout(()=>t.classList.remove("on"),3200)};
async function copy(t){try{await navigator.clipboard.writeText(t);say("Link copied")}catch(e){const i=document.createElement("textarea");i.value=t;document.body.appendChild(i);i.select();const ok=document.execCommand("copy");i.remove();say(ok?"Link copied":"Press and hold the link to copy it")}}

/* ---------- practice items ---------- */
const START=()=>({items:[{id:"demo1",item:"Glue sticks",site:"Practice site",spot:"Blue bin",qty:12,unit:"sticks",low:5},{id:"demo2",item:"First aid gloves",site:"Practice site",spot:"Blue bin",qty:3,unit:"boxes",low:2},{id:"demo3",item:"Playground balls",site:"Practice site",spot:"Gym closet",qty:6,unit:"",low:3}],log:[]});
let DEMO=LS.get("demo",null)||START();
const isDemo=id=>/^demo/.test(id||"");
const now=()=>new Date().toLocaleTimeString([],{hour:"numeric",minute:"2-digit"});
const low=x=>x.low!==""&&x.low!=null&&x.qty<=x.low;

/* ---------- one item, big buttons ---------- */
const find=id=>isDemo(id)?DEMO.items.find(x=>x.id===id):C&&C.D?C.D.items.find(x=>x.id===id):null;
const can=x=>isDemo(x.id)||C.mine(x.site);
function card(x,small){const ok=can(x),h=small?"h3":"h2";
 return `<section class="tg-card" data-id="${esc(x.id)}"><${h} class="tg-name">${esc(x.item)}</${h}><p class="tg-at">${esc([x.site,x.spot].filter(Boolean).join(", "))}</p>
 <div class="tg-num"><b data-n>${x.qty}</b> <span>${esc(x.unit||"here now")}</span>${low(x)?`<em>Running low</em>`:""}</div>
 ${ok?`<div class="tg-btns"><button type="button" class="tg-b take" data-t="less"${x.qty<1?" disabled":""}>${svg(IC.less)}Took 1</button><button type="button" class="tg-b add" data-t="more">${svg(IC.more)}Added 1</button></div>
 <div class="tg-more"><button type="button" class="btn ghost" data-t="out"${x.qty<1?" disabled":""}>We're out</button><button type="button" class="btn ghost" data-t="ask" aria-expanded="${ASK===x.id}">Ask for more</button><label>Count is <input inputmode="numeric" data-tq value="${x.qty}" aria-label="Set the count of ${esc(x.item)}"></label></div>`:`<p>This one belongs to ${esc(x.site)}, so only they can change the count.</p><div class="tg-more"><button type="button" class="btn" data-t="ask" aria-expanded="${ASK===x.id}">Ask them for some</button></div>`}
 ${ASK===x.id?`<form class="tg-ask" data-task><label>How many? <input name="n" inputmode="numeric" value="1"></label><button class="btn">Send request</button></form>`:""}
 ${LAST&&LAST.id===x.id?`<p class="tg-did" role="status">${esc(LAST.text)}${LAST.was!=null?` <button type="button" class="btn ghost" data-t="undo">Undo</button>`:""}</p>`:""}</section>`}
const whole=v=>Math.max(0,Math.min(99999,Math.round(Number(String(v).replace(/,/g,""))||0)));
function setQty(x,q,text){const was=x.qty,by=q-was;if(!by)return;x.qty=q;LAST={id:x.id,text,was};
 if(isDemo(x.id)){DEMO.log.unshift({w:now(),t:x.item+": "+was+" to "+q,id:x.id});DEMO.log=DEMO.log.slice(0,6);LS.set("demo",DEMO);draw();return}
 draw();Math.abs(by)===1?C.call("qty",{id:x.id,by}):C.call("itemSave",{id:x.id,patch:{qty:q}})}
function ask(x,n){n=Math.max(1,whole(n));ASK="";LAST={id:x.id,text:"Asked for "+n+" "+x.item+".",was:null};
 if(isDemo(x.id)){DEMO.log.unshift({w:now(),t:"Asked for "+n+" "+x.item,id:x.id});LS.set("demo",DEMO);draw();return}
 draw();C.call("reqAdd",C.mine(x.site)?{item:x.item,qty:n,site:x.site}:{fromItem:x.id,qty:n,site:C.D.me.site})}
function act(e){const b=e.target.closest("[data-t]");if(!b)return false;const c=b.closest("[data-id]"),x=c&&find(c.dataset.id),t=b.dataset.t;if(!x)return false;
 if(t==="less")setQty(x,Math.max(0,x.qty-1),"Took 1. Now "+Math.max(0,x.qty-1)+".");else if(t==="more")setQty(x,x.qty+1,"Added 1. Now "+(x.qty+1)+".");else if(t==="out")setQty(x,0,"Marked as out.");
 else if(t==="ask"){ASK=ASK===x.id?"":x.id;draw()}else if(t==="undo"&&LAST&&LAST.was!=null){const w=LAST.was;setQty(x,w,"Put back to "+w+".");LAST={id:x.id,text:"Put back to "+w+".",was:null};draw()}return true}

/* ---------- the page a sticker opens ---------- */
function tapPage(h){const one=/^supplies-t-(.+)$/.exec(h),bin=/^supplies-b-(.*?)~(.*)$/.exec(h);let L=[],title="",de=s=>{try{return decodeURIComponent(s)}catch(e){return s}};
 if(one){const x=find(one[1]);if(x)L=[x]}else if(bin){const s=de(bin[1]),p=de(bin[2]);title=p;L=(s==="Practice site"?DEMO.items:C.D?C.D.items:[]).filter(x=>x.site===s&&String(x.spot).trim().toLowerCase()===p.trim().toLowerCase())}
 const demo=L.length&&isDemo(L[0].id);
 V.innerHTML=`<div class="pe-free tg-tap">${demo?`<p class="tg-prac">Practice item. Nothing here changes a real list.</p>`:""}${title&&L.length?`<h2 class="tg-bin">${esc(title)}</h2>`:""}${L.length?L.map(x=>card(x,!!bin)).join(""):`<section class="tg-card"><h2 class="tg-name">Not on the list</h2><p>This sticker's item or spot was deleted or renamed. Open the supply list to find it.</p></section>`}
 <p class="tg-foot"><button type="button" class="btn ghost" data-go="${demo?"supplies-tags":"supplies"}">${demo?"Back to the demo":"Open the whole supply list"}</button>${demo||!C.D?"":`<span id="sup-dot" role="status"></span>`}</p></div>`;wire()}

/* ---------- Stickers page ---------- */
function hub(){const tabs=[["try","Try it"],["how","Step by step"],["make","Make stickers"]];
 V.innerHTML=`<section class="ucover noprint" style="background:var(--soft,#e6f3fb)"><div class="unum long">Stickers</div><h2>Tap a bin, change the count</h2><p>Put a sticker on a bin or shelf. Tap it with a phone, or scan the code, and that item opens ready to update.</p></section>
 <div class="pe-free sup tgwrap"><div class="noprint tg-back"><button type="button" class="btn ghost" data-go="supplies">Back to the supply list</button></div><div class="tg-seg noprint" role="tablist">${tabs.map(([k,l])=>`<button type="button" role="tab" data-tab2="${k}" aria-selected="${TAB===k}">${l}</button>`).join("")}</div>${TAB==="how"?how():TAB==="make"?make():tryIt()}</div>`;wire()}
function label(x,link,o){o=o||{};return `<div class="tg-lab"${o.at||""}><div class="tg-qr">${qr(link)}</div><div class="tg-lt"><b>${esc(x.t)}</b><span>${esc(x.s)}</span><small>${NFCSPOT||o.nfc?"Tap your phone on the circle, or scan the code":"Scan the code to change the count"}</small></div>${NFCSPOT||o.nfc?`<div class="tg-nfc" aria-hidden="true">${svg(IC.wave)}<i>Sticker</i></div>`:""}</div>`}

/* the demo: a shelf, a phone and the sheet, side by side */
function tryIt(){const x=PHONE&&find(PHONE);
 return `<p class="lede">Pick a bin below to see what happens. These are practice items, so tap anything you like.</p>
 <div class="tg-demo"><section><h3><i>1</i> Tap a sticker</h3>${DEMO.items.map(d=>`<button type="button" class="tg-binb${PHONE===d.id?" on":""}" data-tapd="${d.id}">${label({t:d.item,s:d.spot},itemLink(d.id),{nfc:1})}</button>`).join("")}<p class="note">These codes really work. Point your phone's camera at one to try it on your phone.</p></section>
 <section><h3><i>2</i> The phone opens that item</h3><div class="tg-phone"><div class="tg-scr">${x?card(x,true):`<p class="tg-wait">Tap a sticker on the left</p>`}</div></div></section>
 <section><h3><i>3</i> The sheet fills itself in</h3><div class="tg-sheet"><table><thead><tr><th>Item</th><th>Spot</th><th>Qty</th></tr></thead><tbody>${DEMO.items.map(d=>`<tr${LAST&&LAST.id===d.id?' class="hit"':""}><td>${esc(d.item)}</td><td>${esc(d.spot)}</td><td><b>${d.qty}</b></td></tr>`).join("")}</tbody></table><table><thead><tr><th>When</th><th>What changed</th></tr></thead><tbody>${DEMO.log.length?DEMO.log.map((l,i)=>`<tr${i===0&&LAST?' class="hit"':""}><td>${esc(l.w)}</td><td>${esc(l.t)}</td></tr>`).join(""):`<tr><td colspan="2">Nothing yet</td></tr>`}</tbody></table></div><button type="button" class="btn ghost" data-dreset>Start the practice over</button></section></div>
 <div class="row"><button type="button" class="btn" data-tab2="how">Show me how to set one up</button></div>`}

/* ---------- step by step, one drawn screen at a time ---------- */
/* screen pieces: [kind, words, {n: tap number, v: value, on: filled button}] */
const S=(k,t,o)=>[k,t,o||{}];
function screen(st){const p=([k,t,o])=>{const n=o.n?`<i class="tg-hot">${o.n}</i>`:"",c=o.n?" hot":"";
  if(k==="bar")return `<div class="w-bar">${esc(t)}</div>`;if(k==="h")return `<div class="w-h">${esc(t)}</div>`;if(k==="p")return `<div class="w-p">${esc(t)}</div>`;
  if(k==="f")return `<div class="w-f${c}">${n}<small>${esc(t)}</small><span>${esc(o.v||"")}</span></div>`;if(k==="b")return `<div class="w-b${o.on?" on":""}${c}">${n}${esc(t)}</div>`;
  if(k==="row")return `<div class="w-row">${t.map(p).join("")}</div>`;if(k==="li")return `<div class="w-li${c}">${n}<span>${esc(t)}</span>${o.v?`<b>${esc(o.v)}</b>`:""}</div>`;
  if(k==="lab")return `<div class="w-lab${c}">${n}${label({t,s:o.v||""},itemLink("demo1"),{nfc:1})}</div>`;if(k==="ban")return `<div class="w-ban${c}">${n}<b>${esc(t)}</b><span>${esc(o.v||"")}</span></div>`;
  if(k==="stick")return `<div class="w-stick${c}">${n}<div class="w-ph"></div><div class="w-dot">${svg(IC.wave)}</div><span>${esc(t)}</span></div>`;return ""};
 return `<div class="tg-shot ${st.dev||"web"}">${st.scr.map(p).join("")}</div>`}
const sign={t:"Open the supply list",d:"You only do this once on each phone or computer. The staff code is in the Settings tab of the Y Care County Supplies sheet, next to staffCode.",ty:"Type your name and the code. Pick your location from the list.",scr:[S("h","Open the supply list"),S("f","Your name",{n:1,v:"Your name"}),S("f","Your location",{n:2,v:"Lake Primary"}),S("f","Staff code",{n:3,v:"your code"}),S("b","Open",{n:4,on:1})]};
const add={t:"Add the item",d:"On the Inventory tab, tap Add an item. Fill in where it's kept too, because that lets one sticker cover a whole bin.",ty:"Type the item, how many, and where it's kept.",scr:[S("row",[S("b","Inventory",{on:1}),S("b","Requests"),S("b","Trade")]),S("b","Add an item",{n:1,on:1}),S("f","Item",{n:2,v:"Glue sticks"}),S("row",[S("f","How many",{n:3,v:"12"}),S("f","Kept where",{n:4,v:"Blue bin"})]),S("b","Add",{n:5,on:1})]};
const pickS={t:"Pick what gets a sticker",d:"Come back to Stickers and tap Make stickers. Choose one for each item, or one for each bin or shelf.",ty:"Tick the ones you want.",scr:[S("row",[S("b","Try it"),S("b","Step by step"),S("b","Make stickers",{n:1,on:1})]),S("li","Glue sticks, Blue bin",{n:2,v:"✓"}),S("li","Playground balls, Gym closet")]};
const PATHS={
 qr:{l:"QR label (print it)",need:"You need: a printer and tape or label paper. Works with any phone camera.",steps:[sign,add,pickS,
  {t:"Print the labels",d:"Tap Print labels. Plain paper is fine.",scr:[S("b","Print labels",{n:1,on:1}),S("lab","Glue sticks",{v:"Blue bin"})]},
  {t:"Tape it to the bin",d:"Cut it out and cover it with clear tape. Keep the whole code flat, with a little white around it.",scr:[S("lab","Glue sticks",{v:"Blue bin",n:1})]},
  {t:"Scan it",d:"Open the camera app on your phone and point it at the code. A link pops up on the screen.",ty:"Tap the link. You don't need a special app.",dev:"phone",scr:[S("bar","Camera"),S("lab","Glue sticks",{v:"Blue bin"}),S("ban","cap136.github.io",{n:1,v:"Open in Safari"})]}]},
 nfc:{l:"NFC sticker (tap it)",need:"You need: NTAG213 or NTAG215 stickers and the free NFC Tools app. iPhone XS, XR or newer reads them without an app. For metal shelves, buy ones marked \"on-metal\".",steps:[sign,add,
  Object.assign({},pickS,{t:"Copy the sticker's link",d:"Do this part on your phone. In Make stickers, find the item and tap Copy link.",ty:"Tap Copy link. For practice, use the demo link below.",dev:"phone",link:1,scr:[S("row",[S("b","Try it"),S("b","Make stickers",{n:1,on:1})]),S("li","Glue sticks, Blue bin"),S("row",[S("b","Copy link",{n:2,on:1}),S("b","Try it")])]}),
  {t:"Start a new record in NFC Tools",d:"Open the NFC Tools app. The app may look a little different from this drawing.",ty:"Tap Write, then Add a record, then pick URL / URI from the list.",dev:"phone",scr:[S("bar","NFC Tools"),S("li","Write",{n:1}),S("li","Add a record",{n:2}),S("li","Text"),S("li","URL / URI",{n:3}),S("li","Contact")]},
  {t:"Paste the link",d:"Press and hold in the box, then tap Paste. Make sure https:// isn't in there twice.",ty:"Paste the link, then tap OK.",dev:"phone",scr:[S("bar","URL / URI"),S("f","https://",{n:1,v:"cap136.github.io/ycarehub/#supplies-t-..."}),S("b","OK",{n:2,on:1})]},
  {t:"Write it to the sticker",d:"Tap Write (the one that shows a size in bytes), then touch the top edge of your iPhone to the sticker and hold still until it says done.",dev:"phone",scr:[S("b","Write / 62 Bytes",{n:1,on:1}),S("stick","Hold the top of the phone on the sticker",{n:2})]},
  {t:"Test it, then stick it on",d:"Close the app and unlock your phone. Touch the top edge to the sticker. A message drops down from the top.",ty:"Tap the message to open the item.",dev:"phone",scr:[S("ban","Website NFC tag",{n:1,v:"Open cap136.github.io in Safari"}),S("stick","Unlocked phone, top edge on the sticker")]},
  {t:"Lock it when you're sure",d:"In NFC Tools, tap Other, then Lock tag, so nobody can change where it goes. This can't be undone, so test first. The count can still change all you want, because the sticker only holds the link.",dev:"phone",scr:[S("bar","NFC Tools"),S("li","Other",{n:1}),S("li","Lock tag",{n:2})]}]}
};
const doneS={t:"What it looks like when it's done",d:"From now on it's tap, tap, done. The first tap on a new phone asks for the name, location and staff code once.",dev:"phone",scr:[S("h","Glue sticks"),S("p","Lake Primary, Blue bin"),S("li","sticks",{v:"12"}),S("row",[S("b","Took 1",{on:1}),S("b","Added 1",{on:1})]),S("row",[S("b","We're out"),S("b","Ask for more")])]};
function paths(){const T=window.YCH_TAGS_TEMPLATE;return T&&ADMIN()?Object.assign({},PATHS,{own:T(S)}):PATHS}
function how(){const PS=paths();if(!PS[PATH])PATH="qr";const P=PS[PATH],L=PATH==="own"?P.steps:P.steps.concat(doneS);STEP=Math.max(0,Math.min(STEP,L.length-1));const s=L[STEP],demo=itemLink("demo1");
 return `<div class="tg-paths" role="group" aria-label="Which kind">${Object.keys(PS).map(k=>`<button type="button" class="btn ${PATH===k?"":"ghost"}" data-path="${k}" aria-pressed="${PATH===k}">${PS[k].l}</button>`).join("")}</div><p class="note">${esc(P.need)}</p>
 <section class="tg-step"><div class="tg-words"><p class="tg-cnt">Step ${STEP+1} of ${L.length}</p><h3>${esc(s.t)}</h3><p>${esc(s.d)}</p>${s.ty?`<p><b>${esc(s.ty)}</b></p>`:""}${s.link?`<div class="tg-link"><code>${esc(demo)}</code><button type="button" class="btn ghost" data-copy="${esc(demo)}">Copy practice link</button></div>`:""}${s.copy?`<div class="tg-link"><button type="button" class="btn" data-copyfrom="${esc(s.copy)}">Copy the whole script</button></div>`:""}${s.href?`<p><a class="btn" href="${esc(s.href)}" target="_blank" rel="noopener">${esc(s.hl||"Open it")}</a></p>`:""}
 <div class="row"><button type="button" class="btn ghost" data-step="-1"${STEP?"":" disabled"}>Back</button>${STEP<L.length-1?`<button type="button" class="btn" data-step="1">Next</button>`:`${PATH==="own"?`<a class="btn" href="${esc(P.steps[0].href)}" target="_blank" rel="noopener">Make a copy now</a>`:`<button type="button" class="btn" data-tab2="make">Make stickers now</button>`}`}</div><div class="tg-dots" aria-hidden="true">${L.map((_,i)=>`<i class="${i===STEP?"on":i<STEP?"did":""}"></i>`).join("")}</div></div>${screen(s)}</section>`}

/* ---------- label maker ---------- */
function targets(){const real=C.D,all=real?C.D.items:DEMO.items,L=all.filter(x=>!SITE||x.site===SITE);
 if(KIND==="item")return L.slice().sort((a,b)=>a.item.localeCompare(b.item)).map(x=>({k:x.id,t:x.item,s:[x.site,x.spot].filter(Boolean).join(", "),u:itemLink(x.id)}));
 const g=new Map();L.forEach(x=>{const p=String(x.spot||"").trim();if(!p)return;const k=x.site+"~"+p.toLowerCase();if(!g.has(k))g.set(k,{k,t:p,n:[],s:x.site,u:spotLink(x.site,p)});g.get(k).n.push(x.item)});return [...g.values()].sort((a,b)=>a.t.localeCompare(b.t)).map(x=>Object.assign(x,{s:x.s+": "+x.n.join(", ")}))}
function make(){const real=!!C.D;if(real&&SITE===null)SITE=C.D.items.some(x=>x.site===C.D.me.site)?C.D.me.site:"";const sites=real?[...new Set(C.D.items.map(x=>x.site))].sort():[],L=targets(),sel=L.filter(x=>PICK.has(x.k)),empty=real&&!C.D.items.length;
 return `<div class="noprint">${real?"":`<p class="tg-prac">You're seeing practice items. <button type="button" class="btn ghost" data-go="supplies">Sign in to the supply list</button> to make stickers for real ones.</p>`}
 ${empty?`<section class="card"><h3 class="lsec">Add an item first</h3><p>The supply list is empty. Add something on the Inventory tab, then come back.</p><button type="button" class="btn" data-go="supplies">Go to Inventory</button></section>`:`
 <div class="sup-find"><label><span>One sticker for</span><select data-kind><option value="item">Each item</option><option value="spot"${KIND==="spot"?" selected":""}>Each bin or shelf</option></select></label>${real&&sites.length>1?`<label><span>Location</span><select data-tsite><option value="">All locations</option>${sites.map(s=>`<option${s===SITE?" selected":""}>${esc(s)}</option>`).join("")}</select></label>`:""}<label class="ck"><input type="checkbox" data-nfcspot${NFCSPOT?" checked":""}> Leave a spot for an NFC sticker</label></div>
 ${KIND==="spot"?`<p class="note">A bin sticker shows everything kept in that spot. If you rename the spot later, make a new sticker.</p>`:""}
 <div class="row"><button type="button" class="btn ghost" data-allt>${sel.length===L.length&&L.length?"Clear all":"Pick all"}</button><button type="button" class="btn" data-printt${sel.length?"":" disabled"}>Print ${sel.length||""} label${sel.length===1?"":"s"}</button></div>
 <div class="tg-list">${L.map(x=>`<div class="tg-li"><label><input type="checkbox" data-pickt="${esc(x.k)}"${PICK.has(x.k)?" checked":""}><span><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span></label><button type="button" class="btn ghost" data-copy="${esc(x.u)}">Copy link</button><a class="btn ghost" href="${esc(x.u)}">Try it</a>${"NDEFReader"in window?`<button type="button" class="btn ghost" data-write="${esc(x.u)}">Write sticker</button>`:""}${x.u.length>130?`<small class="tg-long">Long link: use an NTAG215 sticker</small>`:""}</div>`).join("")||`<p>Nothing has a "Kept where" yet. Add one under Details on the Inventory tab.</p>`}</div>`}</div>
 ${sel.length?`<h3 class="lsec noprint">What will print</h3><div class="tg-labs">${sel.map(x=>label(x,x.u)).join("")}</div>`:""}`}
async function write(u,b){try{b.textContent="Hold phone on sticker";const w=new NDEFReader();await w.write({records:[{recordType:"url",data:u}]});b.textContent="Written"}catch(e){b.textContent="Write sticker";say("Didn't write. Turn on NFC and try again.")}}

/* ---------- wiring ---------- */
function draw(){if(!V||!takes((location.hash||"").slice(1)))return;const y=scrollY;render((location.hash||"").slice(1));scrollTo(0,y)}
function wire(){const R=V.firstElementChild&&V.querySelector(".pe-free");if(!R)return;
 R.addEventListener("click",e=>{if(act(e))return;const b=e.target.closest("button");if(!b)return;const d=b.dataset;
  if(d.tab2){TAB=d.tab2;LS.set("tab",TAB);if(TAB==="how")STEP=0;draw()}else if(d.tapd){PHONE=d.tapd;LAST=null;ASK="";draw()}else if("dreset"in d){DEMO=START();LS.set("demo",DEMO);PHONE="";LAST=null;draw()}
  else if(d.path){PATH=d.path;STEP=0;LS.set("path",PATH);draw()}else if(d.step){STEP+=+d.step;draw()}else if(d.copy)copy(d.copy);else if(d.copyfrom)fetch(d.copyfrom).then(r=>r.ok?r.text():Promise.reject()).then(copy).catch(()=>say("Couldn't get the script. Try again."));
  else if("allt"in d){const L=targets();if(L.every(x=>PICK.has(x.k)))L.forEach(x=>PICK.delete(x.k));else L.forEach(x=>PICK.add(x.k));draw()}else if("printt"in d)print();else if(d.write)write(d.write,b)});
 R.addEventListener("change",e=>{const n=e.target;if("tq"in n.dataset){const x=find(n.closest("[data-id]").dataset.id),q=whole(n.value);if(x)q===x.qty?n.value=q:setQty(x,q,"Count set to "+q+".")}
  else if(n.dataset.pickt){n.checked?PICK.add(n.dataset.pickt):PICK.delete(n.dataset.pickt);draw()}else if("kind"in n.dataset){KIND=n.value;PICK.clear();draw()}else if("tsite"in n.dataset){SITE=n.value;PICK.clear();draw()}else if("nfcspot"in n.dataset){NFCSPOT=n.checked;draw()}});
 R.addEventListener("submit",e=>{const f=e.target.closest("[data-task]");if(!f)return;e.preventDefault();ask(find(f.closest("[data-id]").dataset.id),f.n.value)});
 R.addEventListener("keydown",e=>{if(e.key==="Enter"&&"tq"in e.target.dataset)e.target.blur()});R.addEventListener("focusin",e=>{if("tq"in e.target.dataset)e.target.select()})}
const takes=h=>/^supplies-(tags$|t-|b-)/.test(h);
const practice=h=>/^supplies-t-demo/.test(h)||h.startsWith("supplies-b-Practice%20site~")||h.startsWith("supplies-b-Practice site~");
function bare(){document.documentElement.classList.toggle("sup-tap",/^#supplies-[tb]-/.test(location.hash))}
addEventListener("hashchange",()=>{bare();LAST=null;ASK=""});bare();
function render(h){if(h==="supplies-tags")hub();else tapPage(h)}
/* supplies.js asks this first. False means: show the sign-in (or the loading line), then come back here. */
window.YCH_TAGS={takes,page(v,h,ctx){V=v;C=ctx;bare();if(!practice(h)&&h!=="supplies-tags"&&!C.D)return false;if(h==="supplies-tags"&&!C.D&&C.ID)C.load();render(h);return true}};

const st=document.createElement("style");st.textContent=`
.sup-tap .mast,.sup-tap .crumbs,.sup-tap #ych-pill,.sup-tap footer{display:none!important}
.tg-tap{max-width:520px;margin:18px auto;padding:0 4px}.tg-bin{margin:6px 0 12px;font-size:30px}.tg-foot{text-align:center;margin:18px 0}
.tg-card{border:3px solid #13201f;border-radius:18px;background:#fff;color:#13201f;padding:16px;margin:0 0 14px;text-align:center}.tg-name{margin:0;font-size:28px;line-height:1.15}.tg-at{margin:4px 0 8px;font-weight:700}
.sup .tg-num em,.tg-num em{background:#ffd9c9}
.tg-num{margin:6px 0 12px;font-weight:800;font-size:18px}.tg-num b{font-size:64px;line-height:1;display:block}.tg-num em{display:block!important;width:max-content;margin:6px auto 0;font-style:normal;background:#ffd9c9;border:2px solid #13201f;border-radius:999px;padding:2px 12px;font-size:15px}
.tg-btns{display:grid;grid-template-columns:1fr 1fr;gap:10px}.tg-b{display:flex;align-items:center;justify-content:center;gap:8px;min-height:74px;border:3px solid #13201f;border-radius:14px;font:900 21px Nunito,system-ui,sans-serif;cursor:pointer;color:#13201f;touch-action:manipulation}.tg-b.take{background:#ffd60a}.tg-b.add{background:#bfe9d3}.tg-b:disabled{opacity:.45;cursor:default}.tg-b:focus-visible{outline:4px solid #0b7ec7;outline-offset:2px}
.tg-more{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;align-items:center;margin-top:12px}.tg-more label{font-weight:800}.tg-card h3{justify-content:center;text-align:center}.tg-card input{width:74px!important;min-height:44px;border:2px solid #13201f;border-radius:10px;text-align:center;font:800 18px Nunito,system-ui,sans-serif;padding:4px}
.tg-ask{display:flex;flex-wrap:wrap;gap:10px;justify-content:center;align-items:center;margin-top:12px;font-weight:800}.tg-did{margin:12px 0 0;font-weight:800;background:#e3f6ec;border-radius:10px;padding:8px}.tg-prac{background:#fff3b0;color:#13201f;border:2px solid #13201f;border-radius:12px;padding:8px 12px;font-weight:800;text-align:center}
.tg-back{margin:14px 0 0}.tg-seg{display:flex;gap:8px;margin:12px 0 16px;border-bottom:4px solid #13201f;padding-bottom:10px;flex-wrap:wrap}.tg-seg button{flex:1 1 auto;border:2px solid #13201f;background:#fff;color:#13201f;border-radius:12px;min-height:48px;padding:6px 16px;font:900 17px Nunito,system-ui,sans-serif;cursor:pointer}.tg-seg [aria-selected=true]{background:#13201f;color:#fff}
.tg-demo{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px;align-items:start}.tg-demo h3{margin:0 0 10px;font-size:20px;display:flex;gap:8px;align-items:center}.tg-demo h3 i{font-style:normal;background:#13201f;color:#fff;border-radius:50%;width:30px;height:30px;display:grid;place-items:center;flex:none;font-size:16px}
.tg-binb{display:block;width:100%;border:0;background:none;padding:0;margin:0 0 12px;cursor:pointer;text-align:left;color:inherit;font:inherit;border-radius:14px}.tg-binb.on .tg-lab{outline:5px solid #0b7ec7}.tg-binb:focus-visible{outline:4px solid #0b7ec7;outline-offset:3px}
.tg-lab{display:flex;align-items:center;gap:10px;border:2px solid #13201f;border-radius:14px;background:#fff;color:#13201f;padding:8px 10px;break-inside:avoid}.tg-qr{flex:none;width:92px}.tg-qr svg{display:block;width:100%;height:auto}.tg-lt{flex:1;min-width:0}.tg-lt b{display:block;font-size:19px;line-height:1.15;overflow-wrap:anywhere}.tg-lt span{display:block;font-weight:700;overflow-wrap:anywhere}.tg-lt small{display:block;margin-top:3px;font-weight:600}
.tg-nfc{flex:none;width:62px;height:62px;border:2px dashed #13201f;border-radius:50%;display:grid;place-items:center;align-content:center;font-size:11px;font-weight:800}.tg-nfc i{font-style:normal}
.tg-phone{border:10px solid #13201f;border-radius:34px;background:#f1fbf9;padding:14px 10px;max-width:330px;margin:0 auto;min-height:400px;display:flex;align-items:center}.tg-scr{width:100%}.tg-scr .tg-card{border-width:2px;margin:0;padding:12px 8px}.tg-scr .tg-b{font-size:17px;min-height:62px}.tg-wait{text-align:center;font-weight:800}
.tg-sheet{border:2px solid #13201f;border-radius:10px;overflow:hidden;background:#fff;color:#13201f;margin-bottom:12px}.tg-sheet table{width:100%;border-collapse:collapse;font-size:15px}.tg-sheet th{background:#0b6cab;color:#fff;text-align:left}.tg-sheet th,.tg-sheet td{padding:7px 9px;border:1px solid #b9c4c3}.tg-sheet table+table{border-top:6px solid #dce4e4}.tg-sheet .hit td{background:#fff3b0}
.tg-paths{display:flex;flex-wrap:wrap;gap:8px}.tg-step{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,360px);gap:26px;align-items:center;border:3px solid #13201f;border-radius:18px;background:var(--card,#fff);padding:20px;margin:12px 0}.tg-step h3{margin:0 0 6px;font-size:26px}.tg-words p{font-size:18px;line-height:1.45}.tg-words .tg-cnt{margin:0;font-weight:900;font-size:15px}
.tg-dots{display:flex;gap:6px;margin-top:14px}.tg-dots i{width:12px;height:12px;border-radius:50%;border:2px solid #13201f}.tg-dots .on{background:#0b7ec7}.tg-dots .did{background:#13201f}
.tg-link{display:grid;gap:8px;justify-items:start;margin:10px 0}.tg-link code{background:#eef2f2;color:#13201f;border-radius:8px;padding:8px 10px;overflow-wrap:anywhere;font-size:15px}
.tg-shot{border:3px solid #13201f;border-radius:14px;background:#f7fbfb;color:#13201f;padding:16px 14px;display:grid;gap:10px;font-size:15px;font-weight:700}.tg-shot.phone{border-width:9px;border-radius:32px;min-height:380px;align-content:start;padding-top:22px;max-width:310px;margin:0 auto;width:100%;box-sizing:border-box}
.w-bar{text-align:center;font-weight:900;border-bottom:2px solid #c7d0cf;padding-bottom:8px}.w-h{font-weight:900;font-size:21px}.w-row{display:flex;gap:8px;flex-wrap:wrap}.w-row>*{flex:1 1 0;min-width:max-content}.w-f,.w-b,.w-li,.w-lab,.w-ban,.w-stick{position:relative}
.w-f small{display:block;font-weight:800}.w-f span{display:block;border:2px solid #7c8988;border-radius:8px;background:#fff;padding:7px 9px;overflow-wrap:anywhere}.w-b{border:2px solid #7c8988;border-radius:10px;padding:9px 10px;text-align:center;background:#fff}.w-b.on{background:#7e2081;border-color:#7e2081;color:#fff}.w-li{display:flex;justify-content:space-between;gap:8px;border:2px solid #c7d0cf;border-radius:8px;background:#fff;padding:10px 12px}
.w-ban{background:#fff;border:2px solid #7c8988;border-radius:14px;padding:10px 14px}.w-ban b,.w-ban span{display:block}.w-stick{display:grid;justify-items:center;gap:6px;text-align:center;padding:8px}.w-ph{width:74px;height:104px;border:5px solid #13201f;border-radius:14px;background:#dcecf8;margin-bottom:-26px;order:2}.w-stick{grid-auto-flow:row}.w-dot{order:1;width:58px;height:58px;border-radius:50%;border:3px solid #13201f;background:#ffd60a;display:grid;place-items:center;margin-bottom:-22px;z-index:1}.w-stick span{order:3;margin-top:26px}
.tg-shot .hot{outline:4px solid #ff4fa3;outline-offset:3px;border-radius:10px}.tg-hot{position:absolute;right:-13px;top:-15px;z-index:2;width:28px;height:28px;border-radius:50%;background:#c2185b;color:#fff;font-style:normal;font-weight:900;font-size:15px;display:grid;place-items:center}
.tg-list{display:grid;gap:8px;margin:12px 0}.tg-li{display:flex;flex-wrap:wrap;gap:8px;align-items:center;border:2px solid #13201f;border-radius:12px;background:#fff;color:#13201f;padding:8px 12px}.tg-li label{flex:1 1 240px;display:flex;gap:12px;align-items:center;cursor:pointer}.tg-li label>span{margin:0}.tg-li b{display:block;font-size:17px}.tg-li small{font-weight:600}.tg-li input{width:26px!important;height:26px;min-height:0!important;flex:none}.tg-li a.btn{text-decoration:none}.tgwrap .ck{display:flex;gap:8px;align-items:center;font-weight:800}.tgwrap .ck input{width:24px!important}.tg-long{flex-basis:100%}
.tg-labs{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:12px}
@media(max-width:900px){.tg-demo{grid-template-columns:1fr}.tg-step{grid-template-columns:1fr;padding:14px}.tg-labs{grid-template-columns:1fr}}
@media print{.tg-labs{grid-template-columns:1fr 1fr;gap:.15in}.tg-lab{border-style:dashed}.tg-qr{width:1.15in}}`;
document.head.appendChild(st);
/* the third set of directions, shown to the admin: a copyable sheet for anything else (apps-script/tap-tags/Code.gs) */
const TPL="https://docs.google.com/spreadsheets/d/1vKpUmDXLZPhLyMvxx0QCO_sfB-G5eu0eRLtdYLZ1A5c/";
window.YCH_TAGS_TEMPLATE=S=>({l:"My own sheet (anything else)",need:"For things that aren't supplies: rooms, carts, books, shifts, chores. You need a computer for the first part.",steps:[
 {t:"Make your copy",d:"The button opens your Tap Tags Template and asks to make a copy. The script inside comes along with it.",ty:"Tap Make a copy, then rename it, like Art Closet Tags.",href:TPL+"copy",hl:"Make a copy of the sheet",scr:[S("h","Copy document"),S("p","Would you like to make a copy of Tap Tags Template?"),S("b","Make a copy",{n:1,on:1})]},
 {t:"Open the script",d:"In your new copy, use the menu at the top.",ty:"Tap Extensions, then Apps Script.",scr:[S("bar","Art Closet Tags"),S("row",[S("b","File"),S("b","Edit"),S("b","Extensions",{n:1,on:1}),S("b","Help")]),S("li","Add-ons"),S("li","Apps Script",{n:2})]},
 {t:"Run setup",d:"Pick setup in the box at the top, then tap Run. Google asks for permission the first time. If it says the app isn't verified, that's because it's your own script: tap Advanced, then Go to the project.",ty:"Pick setup, tap Run, then Allow.",scr:[S("bar","Apps Script"),S("row",[S("b","Run",{n:2,on:1}),S("b","setup",{n:1}),S("b","Execution log")]),S("li","Review permissions",{n:3}),S("li","Allow",{n:4})]},
 {t:"Turn on the phone page",d:"Each copy needs its own web app link. \"Anyone\" lets staff phones open the page; the Staff PIN still protects it.",ty:"Tap Deploy, New deployment, then the gear and Web app. Match these settings and tap Deploy.",scr:[S("b","Deploy",{n:1,on:1}),S("li","Type",{n:2,v:"Web app"}),S("f","Execute as",{v:"Me"}),S("f","Who has access",{n:3,v:"Anyone"}),S("b","Deploy",{n:4,on:1})]},
 {t:"Paste the link in Settings",d:"Copy the web app link that ends in /exec. Back in the sheet, open the Settings tab. Your new Staff PIN is there too.",ty:"Paste it next to Web app link.",scr:[S("bar","Settings tab"),S("li","Web app link",{n:1,v:".../exec"}),S("li","Staff PIN",{v:"your PIN"}),S("li","Title",{v:"Tap Tags"})]},
 {t:"List your stickers",d:"On the Tags tab, one row is one sticker. Type over the examples. In Buttons, put commas between: Took 1 (-1) changes a count, Check in (start) and Check out (stop) time something, and plain words like Wiped down just log it.",scr:[S("bar","Tags tab"),S("f","Name",{n:1,v:"Foam block room"}),S("f","Buttons",{n:2,v:"Check in (start), Check out (stop)"}),S("f","Ask for",{n:3,v:"Staff initials"})]},
 {t:"Print or write the stickers",d:"The QR codes fill in by themselves. For NFC, copy a row's link and follow the NFC sticker directions from the Paste the link step.",ty:"Tap the Tap Tags menu, then Print labels.",scr:[S("row",[S("b","Extensions"),S("b","Help"),S("b","Tap Tags",{n:1,on:1})]),S("li","Print labels",{n:2}),S("li","Set up or repair this sheet")]},
 {t:"What it looks like when it's done",d:"Tap the sticker, tap a button, and a new row lands on the Taps tab with the time, the button and who did it.",dev:"phone",scr:[S("h","Foam block room"),S("p","Main hall"),S("f","Staff initials",{v:"CP"}),S("row",[S("b","Check in",{on:1}),S("b","Check out",{on:1})]),S("ban","Check out after 15 min.")]}]});
})();
