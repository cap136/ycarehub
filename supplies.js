/* ycarehub Supplies tab (Dec 16 2026): county inventory by location, requests, and trades between sites.
   Reads and saves through the Y Care County Supplies sheet (apps-script/supplies/Code.gs); the link is in data/supplies.js.
   #supplies = inventory, #supplies-requests, #supplies-trade, #supplies-setup (coordinator). Stickers are in tags.js. */
(function(){
"use strict";
const API=()=>(window.YCH_SUP_CFG||{}).api||"";
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const lget=(k,d)=>{try{const v=localStorage.getItem("ych-sup-"+k);return v?JSON.parse(v):d}catch(e){return d}};
const lset=(k,v)=>{try{localStorage.setItem("ych-sup-"+k,JSON.stringify(v))}catch(e){}};
const view=()=>document.getElementById("view"),$=(s,r)=>(r||view()).querySelector(s),$$=(s,r)=>[...(r||view()).querySelectorAll(s)];
const COND=["New","Good","Worn","Needs repair"],SHARE=["Keep","Can lend","Up for trade","Free to a site"],RSTAT=["Waiting","Approved","Ordered","On the way","Got it","Not now"];
const MORE=["Office and paper","Snack and kitchen","Cleaning","First aid and safety","Furniture and storage","Technology","Books and games","Other"];
const CATS=()=>[...new Set((window.INV||[]).map(x=>x.a))].concat(MORE);
const COUNTY="County storage";
let ID=lget("id",null),D=null,busy=0,err="",loading=false,TAB="";
let F=Object.assign({view:"site",site:"",cat:"",show:"",sort:"name"},lget("view",{})),Q="",OPEN="",SURE="",ADD="",NEWCAT="",RQ=null,TR=null,PEND=false;
const pic=id=>id?"https://lh3.googleusercontent.com/d/"+encodeURIComponent(id)+"=w800":"";
let T;function toast(m){let t=document.getElementById("sup-toast");if(!t){t=document.createElement("div");t.id="sup-toast";t.className="lan-toast";t.setAttribute("role","status");document.body.appendChild(t)}t.textContent=m;t.classList.add("on");clearTimeout(T);T=setTimeout(()=>t.classList.remove("on"),3600)}
const ago=t=>{if(!t)return "";const m=Math.round((Date.now()-t)/6e4);if(m<1)return "just now";if(m<60)return m+" min ago";const h=Math.floor(m/60);if(h<24)return h+" hr"+(m%60?" "+m%60+" min":"")+" ago";return new Date(t).toLocaleDateString([],{month:"short",day:"numeric"})};
const dayOf=s=>{if(!s)return "";const [y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d).toLocaleDateString([],{weekday:"short",month:"short",day:"numeric"})};
const mine=s=>!!D&&(D.me.admin||D.me.site===s);
const same=(a,b)=>String(a).trim().toLowerCase()===String(b).trim().toLowerCase();
const low=x=>x.low!==""&&x.qty<=x.low;
const n_=(n,w)=>n+" "+w+(n===1?"":"s");

/* ---------- talking to the sheet ---------- */
let chain=Promise.resolve();
function call(action,body,msg){busy++;dot();const run=async()=>{try{const r=await fetch(API(),{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(Object.assign({},body,{action,code:ID.code,name:ID.name,site:ID.site}))});const j=await r.json();
   if(!j.ok){const e=new Error(j.error||"That didn't save.");e.signin=j.signin;throw e}
   if(j.movedTo){ID.site=j.movedTo;lset("id",ID)}
   busy--;/* a later tap is still on its way: let its answer draw the page */if(!busy||action==="load"){D=j;err="";draw()}dot();if(msg)toast(typeof msg==="function"?msg(j):msg);return j}
  catch(e){busy--;dot();if(e.signin){err=e.message;D=null;draw(true);return null}const m=/fetch|network|JSON|load failed/i.test(e.message)?"Can't reach the supply sheet right now. Check your internet and try again.":e.message;toast(m);if(D&&action!=="load")call("load",{});else if(!D){err=m;draw(true)}return null}};
 chain=chain.then(run,run);return chain}
function dot(){const d=document.getElementById("sup-dot");if(d){d.textContent=busy?"Saving...":D?"All saved":"";d.classList.toggle("on",!!busy)}}
/* don't redraw under someone's typing: wait until they tap off */
const typing=()=>{const a=document.activeElement;return a&&view().contains(a)&&(a.isContentEditable||(/INPUT|TEXTAREA/.test(a.tagName)&&a.type!=="checkbox"))};
function draw(force){if(!/^#supplies/.test(location.hash))return;if(!force&&typing()){PEND=true;return}PEND=false;const y=scrollY;page(view(),location.hash.slice(1));scrollTo(0,y)}
document.addEventListener("focusout",()=>setTimeout(()=>{if(PEND&&!typing())draw()},60));

/* ---------- frame ---------- */
function page(V,h){
 TAB=(h.split("-")[1]||"");
 const head0=`<section class="ucover noprint" style="background:var(--soft,#e6f3fb)"><div class="unum long">Supplies</div><h2>What every site has and needs</h2><p>Log what you have, ask for what you need, and trade with other sites.</p></section>`;
 /* stickers (tags.js): a tapped sticker opens its item; a new phone signs in first */
 const tag=window.YCH_TAGS&&window.YCH_TAGS.takes(h);if(tag&&window.YCH_TAGS.page(V,h,TCTX))return;
 const head=tag?`<p class="lede" style="text-align:center">Sign in once and this phone remembers.</p>`:head0;
 if(!API()){V.innerHTML=head+`<section class="card pe-free"><h3 class="lsec">Almost ready</h3><p>The supply list isn't connected to its Google Sheet yet. Once it is, this page opens for staff with a code.</p></section>`;return}
 if(!ID||(!D&&err)){V.innerHTML=head+signIn();wireIn();hello();return}
 if(!D){V.innerHTML=head+`<section class="card pe-free"><p class="lede" role="status">Getting the supply list...</p></section>`;if(!loading){loading=true;call("load",{}).then(()=>{loading=false})}return}
 const m=D.me,wait=D.requests.filter(r=>r.status==="Waiting"&&(m.admin||r.fromSite===m.site)).length,tr=D.trades.filter(t=>t.status==="Open").length;
 const tabs=[["","Inventory",0],["requests","Requests",wait],["trade","Trade",tr],["tags","Stickers",0]].concat(m.admin?[["setup","Locations and settings",0]]:[]);
 V.innerHTML=head+`<div class="pe-free sup"><div class="sup-who noprint"><span><b>${esc(m.name)}</b>, ${esc(m.site)}${m.admin?" (coordinator)":""}</span><span id="sup-dot" role="status"></span><button type="button" class="btn ghost" data-s="out">Change name or location</button></div>
 <nav class="sup-tabs noprint" aria-label="Supplies">${tabs.map(([k,l,n])=>`<button type="button" data-go="supplies${k?"-"+k:""}" class="${TAB===k?"on":""}"${TAB===k?' aria-current="page"':""}>${l}${n?` <i>${n}</i>`:""}</button>`).join("")}</nav>
 <datalist id="sup-dl">${[...new Set((window.INV||[]).map(x=>x.i).concat(D.items.map(x=>x.item)))].sort().map(x=>`<option value="${esc(x)}">`).join("")}</datalist>
 ${TAB==="requests"?requests():TAB==="trade"?trades():TAB==="setup"&&m.admin?setupPage():inventory()}</div>`;
 wire();dot();
}
const TCTX={get D(){return D},get ID(){return ID},call,mine,load(){if(!loading&&!err&&API()){loading=true;call("load",{}).then(()=>{loading=false})}}};
function siteOpts(sel,o){o=o||{};const L=D.sites.filter(s=>s.active||s.name===sel),g={};L.forEach(s=>{if(o.not&&s.name===o.not)return;(g[s.district||"Other"]=g[s.district||"Other"]||[]).push(s)});
 return (o.all?`<option value="">${o.all}</option>`:"")+Object.keys(g).map(k=>`<optgroup label="${esc(k)}">${g[k].map(s=>`<option${s.name===sel?" selected":""}>${esc(s.name)}</option>`).join("")}</optgroup>`).join("")}
const opts=(L,sel,first)=>(first!==undefined?`<option value="">${first}</option>`:"")+L.map(x=>`<option${x===sel?" selected":""}>${esc(x)}</option>`).join("");

/* ---------- sign in: code, name, location (once on each device) ---------- */
function signIn(){const L=(window.YCH_SUP_SITES||[]);return `<section class="card pe-free sup-in"><h3 class="lsec">Open the supply list</h3><p>You only do this once on this phone or computer.</p>${err?`<p class="sup-err" role="alert">${esc(err)}</p>`:""}
 <form data-in><label><b>Your name</b><input name="n" autocomplete="name" required maxlength="40" value="${esc(ID?ID.name:"")}"></label><label><b>Your location</b><select name="s" required><option value="">Pick one</option>${L.map(g=>`<optgroup label="${esc(g[0])}">${g[1].map(s=>`<option${ID&&ID.site===s?" selected":""}>${esc(s)}</option>`).join("")}</optgroup>`).join("")}${ID&&ID.site&&!L.some(g=>g[1].includes(ID.site))?`<option selected>${esc(ID.site)}</option>`:""}</select></label><label><b>Staff code</b><input name="c" required autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(ID?ID.code:"")}"></label><button class="btn">Open</button></form><p class="note">Don't have a code? Ask your Y Care coordinator.</p>${window.YCH_TAGS&&!window.YCH_TAGS.takes(location.hash.slice(1))?`<p><button type="button" class="btn ghost" data-go="supplies-tags">See how the tap stickers work</button></p>`:""}</section>`}
let HELLO=0;async function hello(){if(HELLO)return;HELLO=1;try{const j=await(await fetch(API(),{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:'{"action":"hello"}'})).json();if(!j.ok||!j.sites.length)return;const g=new Map();j.sites.forEach(([n,d])=>{if(!g.has(d))g.set(d,[]);g.get(d).push(n)});window.YCH_SUP_SITES=[...g];const f=$("[data-in]");if(f&&!D){const v=[f.n.value,f.s.value,f.c.value];f.closest("section").outerHTML=signIn();const k=$("[data-in]");k.n.value=v[0];if(v[1])k.s.value=v[1];k.c.value=v[2];wireIn()}}catch(e){}}
function wireIn(){const f=$("[data-in]");if(f)f.addEventListener("submit",e=>{e.preventDefault();ID={name:f.n.value.trim(),site:f.s.value,code:f.c.value.trim()};lset("id",ID);err="";D=null;page(view(),location.hash.slice(1))})}

/* ---------- inventory ---------- */
function shown(){const q=Q.trim().toLowerCase();let L=D.items.filter(x=>(!F.site||x.site===F.site)&&(!F.cat||x.cat===F.cat)&&(!q||(x.item+" "+x.cat+" "+x.site+" "+x.notes+" "+x.spot).toLowerCase().includes(q))&&(!F.show||(F.show==="low"?low(x):F.show==="share"?x.share!=="Keep":F.show==="fix"?x.cond==="Needs repair":x.site===D.me.site)));
 const by={name:(a,b)=>a.item.localeCompare(b.item),most:(a,b)=>b.qty-a.qty||a.item.localeCompare(b.item),least:(a,b)=>a.qty-b.qty||a.item.localeCompare(b.item),new:(a,b)=>b.ts-a.ts}[F.sort];return L.sort(by)}
function inventory(){
 const I=D.items,L=I.filter(low).length;
 const stat=(k,n,l)=>`<button type="button" class="sup-stat${F.show===k&&k?" on":""}" data-s="stat" data-v="${k}" aria-pressed="${F.show===k&&!!k}"><b>${n}</b>${l}</button>`;
 return `<div class="sup-stats noprint">${stat("",I.reduce((a,x)=>a+x.qty,0),"things in the county")}${stat("mine",I.filter(x=>x.site===D.me.site).length,"kinds at my location")}${stat("share",I.filter(x=>x.share!=="Keep").length,"open to share")}${stat("low",L,"running low")}</div>
 <div class="row noprint sup-go"><button type="button" class="btn" data-s="add" data-v="one" aria-expanded="${ADD==="one"}">Add an item</button><button type="button" class="btn ghost" data-s="add" data-v="count" aria-expanded="${ADD==="count"}">Count a whole area</button><button type="button" class="btn ghost" data-s="csv">Download spreadsheet</button><button type="button" class="btn ghost" data-s="printlist">Print this list</button></div>
 ${ADD==="one"?addOne():ADD==="count"?addCount():""}
 <div class="sup-find noprint"><input type="search" data-q placeholder="Find an item" aria-label="Find an item" value="${esc(Q)}">
  <label><span>Location</span><select data-f="site">${siteOpts(F.site,{all:"All locations"})}</select></label>
  <label><span>Category</span><select data-f="cat">${opts(allCats(),F.cat,"All categories")}</select></label>
  <label><span>Group by</span><select data-f="view">${[["site","Location"],["item","Item, with county totals"],["cat","Category"]].map(([k,l])=>`<option value="${k}"${F.view===k?" selected":""}>${l}</option>`).join("")}</select></label>
  <label><span>Sort</span><select data-f="sort">${[["name","A to Z"],["most","Most first"],["least","Fewest first"],["new","Newest change"]].map(([k,l])=>`<option value="${k}"${F.sort===k?" selected":""}>${l}</option>`).join("")}</select></label></div>
 <div id="sup-list">${listHTML()}</div>`}
const allCats=()=>[...new Set(CATS().concat(D.items.map(x=>x.cat).filter(Boolean)))];
function listHTML(){
 const L=shown();if(!D.items.length)return `<section class="card"><h3 class="lsec">Nothing logged yet</h3><p>Tap <b>Add an item</b> for one thing, or <b>Count a whole area</b> to walk the shelves and type how many of each.</p></section>`;
 if(!L.length)return `<p class="lede">Nothing matches. <button type="button" class="btn ghost" data-s="clear">Show everything</button></p>`;
 if(F.view==="item"){const g=new Map();L.forEach(x=>{const k=x.item.trim().toLowerCase();if(!g.has(k))g.set(k,[]);g.get(k).push(x)});let G=[...g.values()];const tot=a=>a.reduce((s,x)=>s+x.qty,0);if(F.sort==="most")G.sort((a,b)=>tot(b)-tot(a));if(F.sort==="least")G.sort((a,b)=>tot(a)-tot(b));
  return G.map(a=>`<section class="sup-g"><div class="sup-gh"><h3>${esc(a[0].item)}</h3><span>${tot(a)} in ${n_(a.length,"place")}</span></div>${a.map(x=>row(x,true)).join("")}</section>`).join("")}
 const k=F.view==="cat"?"cat":"site",g=new Map();L.forEach(x=>{const v=x[k]||(k==="cat"?"No category":"No location");if(!g.has(v))g.set(v,[]);g.get(v).push(x)});
 const ord=k==="site"?[D.me.site,COUNTY].concat(D.sites.map(s=>s.name)):allCats();const keys=[...g.keys()].sort((a,b)=>(ord.indexOf(a)+1||999)-(ord.indexOf(b)+1||999));
 return keys.map(s=>`<section class="sup-g"><div class="sup-gh"><h3>${esc(s)}</h3><span>${n_(g.get(s).length,"kind")}, ${g.get(s).reduce((a,x)=>a+x.qty,0)} total</span></div>${g.get(s).map(x=>row(x)).join("")}</section>`).join("")}
function row(x,bySite){const m=mine(x.site),op=OPEN===x.id,sub=[bySite||F.view==="cat"?x.site:"",F.view!=="cat"?x.cat:"",x.spot&&"Kept: "+x.spot,x.cond&&x.cond!=="Good"?x.cond:""].filter(Boolean);
 return `<div class="sup-r${op?" open":""}" data-id="${x.id}">${x.photo?`<img src="${esc(pic(x.photo))}" alt="" loading="lazy">`:""}
  <div class="sup-n"><b>${esc(bySite?x.site:x.item)}</b><small>${esc((bySite?sub.slice(1):sub).join(" · "))}</small>${x.share!=="Keep"||low(x)?`<span class="sup-tags">${x.share!=="Keep"?`<em>${esc(x.share)}</em>`:""}${low(x)?`<em class="lo">Running low</em><button type="button" class="btn ghost noprint" data-shopq="${esc(x.item)}">Find it in a store</button>`:""}</span>`:""}</div>
  <div class="sup-q">${m?`<button type="button" data-s="less" aria-label="One less ${esc(x.item)}">-</button><input inputmode="numeric" data-qty value="${x.qty}" aria-label="How many ${esc(x.item)}"><button type="button" data-s="more" aria-label="One more ${esc(x.item)}">+</button>`:`<b>${x.qty}</b>`}${x.unit?`<small>${esc(x.unit)}</small>`:""}</div>
  <div class="sup-b noprint">${x.site!==D.me.site?`<button type="button" class="btn ghost" data-s="ask">Ask for this</button>`:""}${m?`<button type="button" class="btn ghost" data-s="offer">Trade</button><button type="button" class="btn ghost" data-s="open" aria-expanded="${op}">${op?"Close":"Details"}</button>`:""}</div>
  ${op&&m?details(x):""}</div>`}
function details(x){return `<div class="sup-d noprint"><label><span>Name</span><input data-p="item" value="${esc(x.item)}"></label><label><span>Category</span><select data-p="cat">${opts(allCats(),x.cat,"Pick one")}</select></label>
 ${D.me.admin?`<label><span>Location</span><select data-p="site">${siteOpts(x.site)}</select></label>`:""}<label><span>Sharing</span><select data-p="share">${opts(SHARE,x.share)}</select></label><label><span>Condition</span><select data-p="cond">${opts(COND,x.cond)}</select></label>
 <label><span>Kept where</span><input data-p="spot" value="${esc(x.spot)}" placeholder="Like blue bin, gym closet"></label><label><span>Counted in</span><input data-p="unit" value="${esc(x.unit)}" placeholder="Like boxes or packs"></label><label><span>Warn me at</span><input data-p="low" inputmode="numeric" value="${x.low}" placeholder="Like 2"></label>
 <label class="wide"><span>Notes</span><textarea data-p="notes" rows="2">${esc(x.notes)}</textarea></label>
 <div class="row wide"><label class="btn ghost sup-file">${x.photo?"Change picture":"Add a picture"}<input type="file" accept="image/*" data-photo></label>${x.photo?`<button type="button" class="btn ghost" data-s="nophoto">Take picture off</button>`:""}<button type="button" class="btn ghost" data-s="del">${SURE===x.id?"Tap again to delete":"Delete item"}</button><span class="note">Saves when you tap off. Last change ${esc(ago(x.ts))}${x.by?" by "+esc(x.by):""}.</span></div></div>`}
let LASTADD={site:"",cat:""};
function addOne(){const s=LASTADD.site||D.me.site;return `<form class="sup-form noprint" data-add><h3 class="lsec">Add an item</h3><div class="sup-fs"><label class="big"><span>Item</span><input name="item" list="sup-dl" required maxlength="120" autocomplete="off" placeholder="Start typing"></label><label class="sm"><span>How many</span><input name="qty" inputmode="numeric" value="1"></label><label><span>Category</span><select name="cat">${opts(allCats(),LASTADD.cat,"Pick one")}</select></label>
 ${D.me.admin?`<label><span>Location</span><select name="site">${siteOpts(s)}</select></label>`:""}<label><span>Sharing</span><select name="share">${opts(SHARE,"Keep")}</select></label><label><span>Kept where</span><input name="spot" maxlength="120" placeholder="Like blue bin"></label></div>
 <div class="row"><button class="btn">Add</button><button type="button" class="btn ghost" data-s="add" data-v="">Close</button><span class="note">If this location already has it, the number gets added on.</span></div></form>`}
function addCount(){const cats=[...new Set((window.INV||[]).map(x=>x.a))],c=NEWCAT||cats[0],s=LASTADD.site||D.me.site,names=[...new Set((window.INV||[]).filter(x=>x.a===c).map(x=>x.i).concat(D.items.filter(x=>x.cat===c).map(x=>x.item)))].sort((a,b)=>a.localeCompare(b));
 return `<form class="sup-form noprint" data-count><h3 class="lsec">Count a whole area</h3><div class="sup-fs"><label><span>Area</span><select data-ccat>${opts(cats.concat(MORE),c)}</select></label>${D.me.admin?`<label><span>Location</span><select data-csite>${siteOpts(s)}</select></label>`:`<p><b>${esc(s)}</b></p>`}</div>
 <p class="note">Type how many you have. Leave the rest blank. This sets the count to the number you type.</p>
 <div class="sup-count">${names.map(n=>{const h=D.items.find(x=>x.site===s&&same(x.item,n));return `<label><input inputmode="numeric" data-cn="${esc(n)}" placeholder="${h?h.qty:""}" aria-label="How many ${esc(n)}"><span>${esc(n)}${h?` <small>(${h.qty} logged)</small>`:""}</span></label>`}).join("")||"<p>Nothing on the starter list for this area. Use Add an item.</p>"}</div>
 <div class="row"><button class="btn">Save these counts</button><button type="button" class="btn ghost" data-s="add" data-v="">Close</button></div></form>`}

/* ---------- requests ---------- */
function has(item,not){return D.items.filter(x=>same(x.item,item)&&x.site!==not&&x.qty>0).sort((a,b)=>(b.share!=="Keep")-(a.share!=="Keep")||b.qty-a.qty)}
function hint(item,site){const L=item?has(item,site):[];if(!L.length)return "";return `<p><b>Already in the county:</b></p><div class="row">${L.slice(0,6).map(x=>`<button type="button" class="btn ghost" data-s="from" data-v="${x.id}">${esc(x.site)} has ${x.qty}${x.share!=="Keep"?", "+esc(x.share.toLowerCase()):""}. Ask them</button>`).join("")}</div>`}
function requests(){
 const m=D.me,f=RQ||{},src=f.from&&D.items.find(x=>x.id===f.from),site=f.site||m.site;
 const form=`<form class="sup-form noprint" data-req><h3 class="lsec">Ask for something</h3>${src?`<p>Asking <b>${esc(src.site)}</b> for <b>${esc(src.item)}</b>. They have ${src.qty}. <button type="button" class="btn ghost" data-s="nofrom">Ask for a new one instead</button></p>`:""}
 <div class="sup-fs">${src?"":`<label class="big"><span>What do you need?</span><input name="item" list="sup-dl" required maxlength="120" autocomplete="off" value="${esc(f.item||"")}"></label>`}<label class="sm"><span>How many</span><input name="qty" inputmode="numeric" value="${f.qty||1}"></label>${m.admin?`<label><span>For</span><select name="site">${siteOpts(site,{not:src&&src.site})}</select></label>`:""}<label><span>Need it by</span><input type="date" name="need" value="${esc(f.need||"")}"></label><label class="ck"><input type="checkbox" name="urgent"${f.urgent?" checked":""}> Urgent</label><label class="wide"><span>What is it for? (optional)</span><input name="why" maxlength="500" value="${esc(f.why||"")}" placeholder="No children's names, please"></label></div>
 <div data-hint>${src?"":hint(f.item,site)}</div><button class="btn">Send request</button></form>`;
 const g=s=>D.requests.filter(r=>r.status===s&&(!F.rsite||r.site===F.rsite||r.fromSite===F.rsite)).sort((a,b)=>b.urgent-a.urgent||(a.need||"9").localeCompare(b.need||"9")||b.ts-a.ts);
 const cols=RSTAT.map(s=>[s,g(s)]).filter(x=>x[1].length);
 return form+`<div class="sup-find noprint"><label><span>Show</span><select data-rs>${siteOpts(F.rsite||"",{all:"Every location"})}</select></label></div>${cols.length?cols.map(([s,L])=>s==="Got it"||s==="Not now"?`<details class="sup-g"><summary><h3>${s}</h3> <span>${L.length}</span></summary>${L.slice(0,60).map(req).join("")}</details>`:`<section class="sup-g"><div class="sup-gh"><h3>${s}</h3><span>${L.length}</span></div>${L.map(req).join("")}</section>`).join(""):`<p class="lede">No requests yet.</p>`}`}
function req(r){const m=D.me,ask=m.site===r.site,give=r.fromSite&&m.site===r.fromSite,done=r.status==="Got it",ok=!r.fromSite||["Approved","On the way"].includes(r.status);
 const acts=[];if(m.admin&&!done)acts.push(`<label><span>Status</span><select data-rstat>${opts(RSTAT,r.status)}</select></label>`);
 else if(give&&!done){if(r.status==="Waiting")acts.push(`<button type="button" class="btn" data-s="rs" data-v="Approved">Yes, they can have it</button><button type="button" class="btn ghost" data-s="rs" data-v="Not now">Not now</button>`);if(r.status==="Approved")acts.push(`<button type="button" class="btn" data-s="rs" data-v="On the way">It's on the way</button>`)}
 if((ask||m.admin)&&!done&&r.status!=="Not now"&&(ok||m.admin))acts.push(`<button type="button" class="btn ${m.admin?"ghost":""}" data-s="rs" data-v="Got it">We got it</button>`);
 if(m.admin||(ask&&r.status==="Waiting"))acts.push(`<button type="button" class="btn ghost" data-s="rdel">${SURE===r.id?"Tap again to delete":m.admin?"Delete":"Take it back"}</button>`);
 return `<div class="sup-c${r.urgent&&!done?" urg":""}" data-id="${r.id}"><div class="sup-ch"><b>${r.qty} ${esc(r.item)}</b>${r.urgent&&!done?`<em class="lo">Urgent</em>`:""}</div><p>For <b>${esc(r.site)}</b>${r.fromSite?` from <b>${esc(r.fromSite)}</b>`:""}${r.need?`, by ${esc(dayOf(r.need))}`:""}. Asked by ${esc(r.by)} ${esc(ago(r.ts))}.</p>${r.why?`<p>${esc(r.why)}</p>`:""}${r.note&&!m.admin?`<p class="sup-note"><b>Coordinator:</b> ${esc(r.note)}</p>`:""}${m.admin?`<label class="sup-nl noprint"><span>Note back to them</span><input data-rnote value="${esc(r.note)}" placeholder="Like: ordered, should come Friday"></label>`:""}${thread(r.id,"Add a note")}<div class="row noprint sup-act">${acts.join("")}</div></div>`}
function thread(id,label){const L=D.replies.filter(x=>x.ref===id).sort((a,b)=>a.ts-b.ts);return `${L.length?`<ul class="sup-th">${L.map(x=>`<li><b>${esc(x.site)}</b> (${esc(x.by)}, ${esc(ago(x.ts))}): ${esc(x.text)}${D.me.admin||(x.site===D.me.site&&x.by===D.me.name)?` <button type="button" class="sup-x noprint" data-s="xre" data-v="${x.id}" aria-label="Delete this note">x</button>`:""}</li>`).join("")}</ul>`:""}<form class="sup-re noprint" data-re="${id}"><input name="t" maxlength="500" aria-label="${label}" placeholder="${label}"><button class="btn ghost">Send</button></form>`}

/* ---------- trades ---------- */
function trades(){
 const m=D.me,f=TR||{kind:"have"},it=f.itemId&&D.items.find(x=>x.id===f.itemId),by=s=>D.trades.filter(t=>t.status===s).sort((a,b)=>b.ts-a.ts),open=by("Open"),ag=by("Agreed"),done=by("Done");
 const pool=D.items.filter(x=>x.share!=="Keep"&&x.qty>0&&x.site!==m.site);
 return `<form class="sup-form noprint" data-tr><h3 class="lsec">Post a trade</h3><div class="row" role="group" aria-label="What kind"><button type="button" class="btn ${f.kind==="have"?"":"ghost"}" data-s="tk" data-v="have" aria-pressed="${f.kind==="have"}">We have something</button><button type="button" class="btn ${f.kind==="need"?"":"ghost"}" data-s="tk" data-v="need" aria-pressed="${f.kind==="need"}">We're looking for something</button></div>
 <div class="sup-fs">${it?`<p class="big"><span>Item</span><br><b>${esc(it.item)}</b>, you have ${it.qty} <button type="button" class="btn ghost" data-s="noitem">Change</button></p>`:`<label class="big"><span>${f.kind==="have"?"What do you have?":"What do you need?"}</span><input name="item" list="sup-dl" required maxlength="120" autocomplete="off" value="${esc(f.item||"")}"></label>`}<label class="sm"><span>How many</span><input name="qty" inputmode="numeric" value="${f.qty||1}"></label>${m.admin&&!it?`<label><span>Location</span><select name="site">${siteOpts(f.site||m.site)}</select></label>`:""}<label class="wide"><span>${f.kind==="have"?"What would you like for it? (blank if it's free)":"What can you give for it? (optional)"}</span><input name="want" maxlength="200" value="${esc(f.want||"")}" placeholder="Like board games or glue sticks"></label><label class="wide"><span>Anything else (optional)</span><input name="notes" maxlength="500" value="${esc(f.notes||"")}"></label></div><button class="btn">Post it</button></form>
 ${ag.length?`<section class="sup-g"><div class="sup-gh"><h3>Agreed, not moved yet</h3><span>${ag.length}</span></div>${ag.map(trade).join("")}</section>`:""}
 <section class="sup-g"><div class="sup-gh"><h3>Open trades</h3><span>${open.length}</span></div>${open.length?open.map(trade).join(""):`<p>No open trades right now.</p>`}</section>
 ${pool.length?`<section class="sup-g"><div class="sup-gh"><h3>Marked to share in the inventory</h3><span>${pool.length}</span></div>${pool.map(x=>row(x,false).replace('class="sup-n"><b>','class="sup-n"><small>'+esc(x.site)+'</small><b>')).join("")}</section>`:""}
 ${done.length?`<details class="sup-g"><summary><h3>Finished</h3> <span>${done.length}</span></summary>${done.slice(0,60).map(trade).join("")}</details>`:""}`}
function trade(t){const own=mine(t.site),inIt=own||D.me.site===t.to,A=[];
 if(t.status==="Open"&&own){const S=[...new Set(D.replies.filter(r=>r.ref===t.id&&r.site!==t.site).map(r=>r.site))];S.forEach(s=>A.push(`<button type="button" class="btn" data-s="agree" data-v="${esc(s)}">Agree with ${esc(s)}</button>`))}
 if(t.status==="Agreed"&&inIt)A.push(`<button type="button" class="btn" data-s="tdone">It's been moved</button><button type="button" class="btn ghost" data-s="tundo">Open it back up</button>`);
 if(own)A.push(`<button type="button" class="btn ghost" data-s="tdel">${SURE===t.id?"Tap again to delete":"Take it down"}</button>`);
 return `<div class="sup-c" data-id="${t.id}"><div class="sup-ch"><em>${t.kind==="need"?"Looking for":"Has"}</em><b>${t.qty} ${esc(t.item)}</b></div><p><b>${esc(t.site)}</b>${t.status!=="Open"&&t.to?` with <b>${esc(t.to)}</b>`:""}. ${t.want?(t.kind==="need"?"Can give: ":"Would like: ")+esc(t.want)+". ":t.kind==="have"?"Free to a good home. ":""}Posted by ${esc(t.by)} ${esc(ago(t.ts))}.</p>${t.notes?`<p>${esc(t.notes)}</p>`:""}${t.status==="Done"?"":thread(t.id,own?"Write back":"Make an offer")}<div class="row noprint sup-act">${A.join("")}</div></div>`}

/* ---------- coordinator: locations, settings, history ---------- */
function setupPage(){const s=D.settings||{};return `<section class="sup-form"><h3 class="lsec">Staff code</h3><p>Give this code to site staff. They type it once, with their name and location.</p><p class="sup-code">${esc(s.staffCode)}</p><div class="row"><button type="button" class="btn ghost" data-s="copycode">Copy code</button><button type="button" class="btn ghost" data-s="newcode">${SURE==="code"?"Tap again. Everyone will need the new code":"Make a new code"}</button></div></section>
 <section class="sup-form"><h3 class="lsec">Email me about new requests</h3><label class="sup-nl"><span>Email address (blank for none)</span><input type="email" data-mail value="${esc(s.notifyEmail)}"></label></section>
 <section class="sup-form"><h3 class="lsec">Locations</h3><p class="note">Tap a name to change it; it changes everywhere. Turning one off hides it from the lists and keeps its items.</p><div class="sup-sites">${D.sites.map(x=>`<div data-site="${esc(x.name)}"><input data-sname value="${esc(x.name)}" aria-label="Location name"${x.name===COUNTY?" disabled":""}><small>${esc(x.district)}, ${n_(D.items.filter(i=>i.site===x.name).length,"item")}</small>${x.name===COUNTY?"":`<button type="button" class="btn ghost" data-s="siteon" aria-pressed="${x.active}">${x.active?"On":"Off"}</button>`}</div>`).join("")}</div>
 <form data-newsite class="sup-fs"><label class="big"><span>Add a location</span><input name="n" required maxlength="80"></label><label><span>District or group</span><input name="d" maxlength="60" list="sup-dd"></label><datalist id="sup-dd">${[...new Set(D.sites.map(x=>x.district).filter(Boolean))].map(x=>`<option value="${esc(x)}">`).join("")}</datalist><button class="btn">Add</button></form></section>
 <details class="sup-g"><summary><h3>History</h3> <span>last ${(D.log||[]).length} changes</span></summary><ul class="sup-th">${(D.log||[]).map(l=>`<li>${esc(ago(l.ts))}: <b>${esc(l.by)}</b> (${esc(l.site)}) ${esc(l.what)}</li>`).join("")}</ul></details>`}

/* ---------- wiring ---------- */
function saveItem(x,p){Object.assign(x,{item:p.item??x.item,cat:p.cat??x.cat,share:p.share??x.share,cond:p.cond??x.cond,spot:p.spot??x.spot,unit:p.unit??x.unit,notes:p.notes??x.notes,site:p.site??x.site,photo:p.photo??x.photo});if(p.qty!==undefined)x.qty=p.qty;if(p.low!==undefined)x.low=p.low;call("itemSave",{id:x.id,patch:p})}
const whole=v=>Math.max(0,Math.min(99999,Math.round(Number(String(v).replace(/,/g,""))||0)));
function wireRows(r){
 $$("[data-qty]",r).forEach(i=>{i.addEventListener("focus",()=>i.select());i.addEventListener("keydown",e=>{if(e.key==="Enter")i.blur()});i.addEventListener("change",()=>{const x=D.items.find(y=>y.id===i.closest("[data-id]").dataset.id);if(!x)return;const v=whole(i.value);i.value=v;if(v!==x.qty)saveItem(x,{qty:v})})});
 $$("[data-p]",r).forEach(i=>i.addEventListener("change",()=>{const x=D.items.find(y=>y.id===i.closest("[data-id]").dataset.id),k=i.dataset.p;if(!x)return;let v=i.value.trim();if(k==="item"&&!v){i.value=x.item;return}if(k==="low")v=v===""?"":whole(v);saveItem(x,{[k]:v});if(i.tagName==="SELECT")draw()}));
 $$("[data-photo]",r).forEach(i=>i.addEventListener("change",async()=>{const f=i.files[0],x=D.items.find(y=>y.id===i.closest("[data-id]").dataset.id);if(!f||!x)return;toast("Adding the picture...");try{const b=await createImageBitmap(f),k=Math.min(1,900/Math.max(b.width,b.height)),c=document.createElement("canvas");c.width=Math.round(b.width*k);c.height=Math.round(b.height*k);const g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,c.width,c.height);g.drawImage(b,0,0,c.width,c.height);const j=await call("photo",{photo:c.toDataURL("image/jpeg",.84)});if(j&&j.photoId)call("itemSave",{id:x.id,patch:{photo:j.photoId}},"Picture added.")}catch(e){toast("That picture couldn't be opened. Try a JPG or PNG.")}}));
}
function relist(){const b=$("#sup-list");if(b){b.innerHTML=listHTML();wireRows(b)}}
function wire(){
 wireRows(view());
 const q=$("[data-q]");if(q)q.addEventListener("input",()=>{Q=q.value;relist()});
 $$("[data-f]").forEach(s=>s.addEventListener("change",()=>{F[s.dataset.f]=s.value;lset("view",F);relist()}));
 const rs=$("[data-rs]");if(rs)rs.addEventListener("change",()=>{F.rsite=rs.value;lset("view",F);draw(true)});
 const a=$("[data-add]");if(a){a.item.addEventListener("input",()=>{const k=(window.INV||[]).find(x=>same(x.i,a.item.value))||0,h=D.items.find(x=>same(x.item,a.item.value));const c=(h&&h.cat)||k.a;if(c)a.cat.value=c});
  a.addEventListener("submit",e=>{e.preventDefault();const it={item:a.item.value.trim(),qty:whole(a.qty.value),cat:a.cat.value,site:a.site?a.site.value:D.me.site,share:a.share.value,spot:a.spot.value.trim()};LASTADD={site:it.site,cat:it.cat};call("itemsAdd",{items:[it]},j=>(j.changed?"Added on to ":"Added ")+it.item+" at "+it.site+".");a.item.value="";a.qty.value=1;a.item.focus()})}
 const c=$("[data-count]");if(c){const typed=()=>$$("[data-cn]",c).some(i=>i.value.trim());const sw=(el,fn)=>el&&el.addEventListener("change",()=>{if(typed()){toast("Save these counts first, or clear them.");draw(true);return}fn();draw(true)});sw($("[data-ccat]",c),()=>{NEWCAT=$("[data-ccat]",c).value});sw($("[data-csite]",c),()=>{LASTADD.site=$("[data-csite]",c).value});
  c.addEventListener("submit",e=>{e.preventDefault();const s=$("[data-csite]",c)?$("[data-csite]",c).value:D.me.site,cat=$("[data-ccat]",c).value,L=$$("[data-cn]",c).filter(i=>i.value.trim()!=="").map(i=>({item:i.dataset.cn,qty:whole(i.value),cat,site:s}));if(!L.length){toast("Type at least one number.");return}document.activeElement.blur();call("itemsAdd",{items:L,mode:"set"},"Saved "+n_(L.length,"count")+" for "+s+".")})}
 const r=$("[data-req]");if(r){const keep=()=>{RQ={from:(RQ||{}).from,item:r.item?r.item.value:"",qty:r.qty.value,site:r.site?r.site.value:"",need:r.need.value,urgent:r.urgent.checked,why:r.why.value}};r.addEventListener("input",()=>{keep();if(r.item)$("[data-hint]",r).innerHTML=hint(r.item.value,r.site?r.site.value:D.me.site)});
  r.addEventListener("submit",e=>{e.preventDefault();keep();const b={item:RQ.item,qty:whole(RQ.qty)||1,site:RQ.site||D.me.site,need:RQ.need,urgent:RQ.urgent,why:RQ.why,fromItem:RQ.from||""};const old=RQ;RQ=null;document.activeElement.blur();call("reqAdd",b,"Request sent.").then(j=>{if(!j){RQ=old;draw()}});draw(true)})}
 const t=$("[data-tr]");if(t){const keep=()=>{TR=Object.assign({},TR||{kind:"have"},{item:t.item?t.item.value:"",qty:t.qty.value,site:t.site?t.site.value:"",want:t.want.value,notes:t.notes.value})};t.addEventListener("input",keep);t.addEventListener("submit",e=>{e.preventDefault();keep();const it=TR.itemId&&D.items.find(x=>x.id===TR.itemId),b={kind:TR.kind,item:TR.item,qty:whole(TR.qty)||1,site:it?it.site:TR.site||D.me.site,want:TR.want,notes:TR.notes,itemId:TR.itemId||""};const old=TR;TR=null;document.activeElement.blur();call("tradeAdd",b,"Posted.").then(j=>{if(!j){TR=old;draw()}});draw(true)})}
 $$("[data-re]").forEach(f=>f.addEventListener("submit",e=>{e.preventDefault();const v=f.t.value.trim();if(!v)return;f.t.value="";f.t.blur();call("reply",{ref:f.dataset.re,text:v},"Sent.")}));
 $$("[data-rstat]").forEach(s=>s.addEventListener("change",()=>call("reqSet",{id:s.closest("[data-id]").dataset.id,status:s.value},s.value==="Got it"?"Added to their inventory.":"Updated.")));
 $$("[data-rnote]").forEach(i=>i.addEventListener("change",()=>call("reqSet",{id:i.closest("[data-id]").dataset.id,note:i.value},"Note saved.")));
 const m=$("[data-mail]");if(m)m.addEventListener("change",()=>call("settings",{notifyEmail:m.value.trim()},m.value.trim()?"You'll get an email for each new request.":"Emails are off."));
 $$("[data-sname]").forEach(i=>i.addEventListener("change",()=>{const o=i.closest("[data-site]").dataset.site,v=i.value.trim();if(!v){i.value=o;return}call("siteSave",{old:o,to:v},"Renamed everywhere.")}));
 const ns=$("[data-newsite]");if(ns)ns.addEventListener("submit",e=>{e.preventDefault();const v=ns.n.value;document.activeElement.blur();call("siteAdd",{name_:v,district:ns.d.value,type:"Other"},v+" added.")});
}
function sure(k,fn){if(SURE===k){SURE="";fn()}else{SURE=k;draw(true)}}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("#view [data-s]");if(!b)return;const a=b.dataset.s,v=b.dataset.v,w=b.closest("[data-id]"),id=w&&w.dataset.id,x=id&&D&&D.items.find(y=>y.id===id);
 if(a==="out"){D=null;err=" ";draw(true);err="";return}
 if(a==="stat"){F.show=F.show===v?"":v;lset("view",F);draw(true)}
 else if(a==="clear"){F=Object.assign(F,{site:"",cat:"",show:""});Q="";lset("view",F);draw(true)}
 else if(a==="add"){ADD=ADD===v?"":v;draw(true);if(ADD==="one"){const i=$("[data-add] [name=item]");if(i)i.focus()}}
 else if(a==="less"||a==="more"){const by=a==="more"?1:-1;if(x.qty+by<0)return;x.qty+=by;w.querySelector("[data-qty]").value=x.qty;call("qty",{id,by})}
 else if(a==="open"){OPEN=OPEN===id?"":id;SURE="";draw(true)}
 else if(a==="del")sure(id,()=>{OPEN="";call("itemDelete",{id},"Deleted.")})
 else if(a==="nophoto")call("itemSave",{id,patch:{photo:""}},"Picture taken off.");
 else if(a==="ask"){RQ={from:id,qty:1};location.hash="supplies-requests"}
 else if(a==="offer"){TR={kind:"have",itemId:id,qty:1};location.hash="supplies-trade"}
 else if(a==="from"){RQ=Object.assign({},RQ,{from:v});draw(true)}
 else if(a==="nofrom"){const s=D.items.find(y=>y.id===RQ.from);RQ=Object.assign({},RQ,{from:"",item:s?s.item:""});draw(true)}
 else if(a==="noitem"){TR=Object.assign({},TR,{itemId:""});draw(true)}
 else if(a==="tk"){TR=Object.assign({},TR||{},{kind:v},v==="need"?{itemId:""}:{});draw(true)}
 else if(a==="rs")call("reqSet",{id,status:v},v==="Got it"?"Added to the inventory.":"Updated.");
 else if(a==="rdel")sure(id,()=>call("reqDelete",{id},"Taken back."));
 else if(a==="xre")call("replyDelete",{id:v});
 else if(a==="agree")call("tradeAgree",{id,to:v},"Agreed. Tap It's been moved once the items change hands.");
 else if(a==="tdone")call("tradeDone",{id},"Done. The counts are updated.");
 else if(a==="tundo")call("tradeUndo",{id},"Open again.");
 else if(a==="tdel")sure(id,()=>call("tradeDelete",{id},"Taken down."));
 else if(a==="siteon"){const n=b.closest("[data-site]").dataset.site,s=D.sites.find(y=>y.name===n);call("siteSave",{old:n,active:!s.active},s.active?n+" is off.":n+" is on.")}
 else if(a==="newcode")sure("code",()=>call("settings",{newCode:true},"New code made."));
 else if(a==="copycode"){const c=D.settings.staffCode;(navigator.clipboard?navigator.clipboard.writeText(c):Promise.reject()).then(()=>toast("Copied."),()=>toast("The code is "+c))}
 else if(a==="csv"){const f=s=>{s=String(s==null?"":s);if(/^[=+@-]/.test(s))s="'"+s;return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s},L=[["Item","Category","Location","Quantity","Counted in","Warn at","Condition","Kept where","Sharing","Notes","Last change"]].concat(shown().map(i=>[i.item,i.cat,i.site,i.qty,i.unit,i.low,i.cond,i.spot,i.share,i.notes,i.ts?new Date(i.ts).toLocaleDateString():""]));const u=URL.createObjectURL(new Blob(["﻿"+L.map(r=>r.map(f).join(",")).join("\r\n")],{type:"text/csv"})),k=document.createElement("a");k.href=u;k.download="Y Care supplies "+(F.site||"all locations")+".csv";document.body.appendChild(k);k.click();setTimeout(()=>{URL.revokeObjectURL(u);k.remove()},1500)}
 else if(a==="printlist")window.print();
});
window.addEventListener("hashchange",()=>{SURE=""});
/* catch up when someone comes back to the tab */
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&D&&!busy&&/^#supplies/.test(location.hash)&&!typing()&&!ADD)call("load",{})});
window.YCH_SUP={page,id:()=>ID,setId:v=>{ID=v;lset("id",v);D=null;err=""}};
const st=document.createElement("style");st.textContent=`
.sup .row,.sup-in .row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.sup .btn{min-height:44px;padding:6px 14px;font-size:15px}
.sup input:not([type=checkbox]):not([type=file]),.sup select,.sup textarea,.sup-in input,.sup-in select{font:700 16px Nunito,system-ui,sans-serif;color:#13201f;background:#fff;border:2px solid var(--line,#13201f);border-radius:10px;min-height:44px;padding:6px 10px;width:100%;box-sizing:border-box}
.sup label>span,.sup-in label b{display:block;font-weight:800;font-size:14px;margin-bottom:3px}
.sup-in form{display:grid;gap:12px;max-width:420px}.sup-err{font-weight:800;color:#a3161b}
.sup-who{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;margin:16px 0 10px}#sup-dot{font-weight:800;font-size:14px;opacity:.75;margin-right:auto}
.sup-tabs{display:flex;flex-wrap:wrap;gap:8px;border-bottom:4px solid #13201f;padding-bottom:10px}.sup-tabs button{border:2px solid var(--line,#13201f);background:var(--card,#fff);color:inherit;border-radius:12px;min-height:48px;padding:6px 18px;font:900 17px Nunito,system-ui,sans-serif;cursor:pointer}.sup-tabs button.on{background:#13201f;color:#fff}.sup-tabs i{font-style:normal;background:#ffd60a;color:#13201f;border-radius:999px;padding:1px 8px;font-size:14px;margin-left:4px}
.sup-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:16px 0}.sup-stat{border:2px solid var(--line,#13201f);border-radius:14px;background:var(--card,#fff);color:inherit;padding:10px 14px;text-align:left;font:800 15px Nunito,system-ui,sans-serif;cursor:pointer}.sup-stat b{display:block;font-size:28px;line-height:1.1}.sup-stat.on{background:#ffd60a;color:#13201f}
.sup-form{border:3px solid #13201f;border-radius:16px;background:var(--card,#fff);padding:14px 16px;margin:14px 0;display:block}.sup-form h3{margin-top:0}
.sup-fs{display:flex;flex-wrap:wrap;gap:12px;align-items:flex-end;margin:10px 0}.sup-fs>label,.sup-fs>p{flex:1 1 180px;margin:0}.sup-fs>.big{flex:3 1 260px}.sup-fs>.sm{flex:0 1 110px}.sup-fs>.wide{flex:1 1 100%}.sup-fs>.ck{flex:0 0 auto;font-weight:800;min-height:44px;display:flex;gap:8px;align-items:center}.ck input{width:24px;height:24px}
.sup-count{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:8px 18px;margin:10px 0 14px}.sup-count label{display:flex;gap:10px;align-items:center}.sup-count label span{margin:0;font-size:16px}.sup-count input{width:74px!important;flex:none;text-align:center}
.sup-find{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end;margin:16px 0}.sup-find>*{flex:1 1 170px}.sup-find label{max-width:280px}
.sup-g{margin:18px 0}.sup-gh,.sup-g summary{display:flex;gap:12px;align-items:baseline;border-bottom:3px solid #13201f;padding-bottom:4px;margin-bottom:4px}.sup-g h3{margin:0;font-size:22px;display:inline}.sup-gh span,.sup-g summary span{font-weight:800;opacity:.8}.sup-g summary{cursor:pointer;min-height:44px;align-items:center}
.sup-r{display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center;padding:9px 4px;border-bottom:1px solid #13201f33}.sup-r.open{background:var(--card,#fff);border:2px solid #13201f;border-radius:14px;padding:12px;margin:8px 0}.sup-r>img{width:52px;height:52px;object-fit:cover;border-radius:8px;border:1px solid #13201f55}
.sup-n{flex:1 1 220px;min-width:0}.sup-n b{display:block;font-size:18px;overflow-wrap:anywhere}.sup-n small{font-weight:700;font-size:14px;opacity:.85}
.sup em{font-style:normal;font-weight:800;font-size:13px;background:#d3f3e2;color:#13201f;border:1.5px solid #13201f;border-radius:999px;padding:2px 10px;margin-right:6px;display:inline-block}.sup em.lo{background:#ffd9c9}.sup-tags{display:block;margin-top:3px}
.sup-q{display:flex;align-items:center;gap:4px;min-width:132px}.sup-q button{width:40px;height:44px;border:2px solid #13201f;border-radius:10px;background:#fff;color:#13201f;font:900 22px/1 Nunito,sans-serif;cursor:pointer}.sup-q input{width:62px!important;text-align:center;padding:4px!important}.sup-q b{font-size:22px}.sup-q small{font-weight:700}
.sup-b{display:flex;gap:6px;flex-wrap:wrap}
.sup-d{flex:1 1 100%;display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;border-top:2px solid #13201f22;padding-top:12px}.sup-d .wide{grid-column:1/-1}.sup-file{position:relative;overflow:hidden;cursor:pointer}.sup-file input{position:absolute;inset:0;opacity:0;cursor:pointer}
.sup-c{border:2px solid var(--line,#13201f);border-radius:14px;background:var(--card,#fff);padding:12px 14px;margin:10px 0}.sup-c.urg{border-width:4px;border-color:#c2410c}.sup-ch{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.sup-ch b{font-size:19px}.sup-c p{margin:5px 0}.sup-note{background:#fff7c2;color:#13201f;border-radius:8px;padding:6px 10px}
.sup-nl{display:block;max-width:520px;margin:8px 0}.sup-re{display:flex;gap:8px;max-width:520px;margin:8px 0}.sup-re .btn{flex:none}.sup-act label{display:flex;gap:8px;align-items:center}.sup-act label span{margin:0;flex:none}.sup-act select{width:auto!important}
.sup-th{margin:8px 0;padding-left:20px}.sup-th li{margin:3px 0}.sup-x{border:1.5px solid #13201f77;background:none;color:inherit;border-radius:6px;min-width:28px;min-height:28px;cursor:pointer;font-weight:900}
.sup-code{font:900 26px ui-monospace,Menlo,monospace;letter-spacing:.06em;margin:6px 0 12px}.sup-sites{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,330px),1fr));gap:10px;margin-bottom:14px}.sup-sites>div{display:grid;grid-template-columns:1fr auto;gap:2px 8px;align-items:center}.sup-sites small{grid-row:2;font-weight:700;opacity:.8}
@media(max-width:600px){.sup-tabs button{padding:6px 12px;font-size:16px}.sup-b{flex:1 1 100%}.sup-n{flex-basis:150px}}
@media print{.sup-r{break-inside:avoid;padding:4px}.sup-q button{display:none}.sup-q input{border:0!important}}`;
document.head.appendChild(st);
})();
