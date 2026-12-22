/* All sites (Dec 21 2026): Caitlin's private tab for looking after every location's site.
   #sites = pick a site, then Look, Changes, Waiting, People. Only shows in admin mode, and nothing loads
   without the owner code from the Settings tab of the "Y Care Sites" sheet. Script: apps-script/sites/Code.gs */
(function(){
"use strict";
const API=()=>(window.YCS_CFG||{}).api||"",K="ycs-owner-token";
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const jg=(k,d)=>{try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},js=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const ADMIN=()=>!!(window.YCH_EDIT&&YCH_EDIT.isAdmin&&YCH_EDIT.isAdmin());
let ME=jg(K,null),D=null,C=null,CUR="",TAB="look",VIEW="visitor",WIDE=true,ERR="",SURE="",PIN=null,BUSY=false,FORCE="",FILT="";
const V=()=>document.getElementById("view"),here=()=>location.hash==="#sites";
async function call(action,body){const r=await fetch(API(),{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(Object.assign({action,token:ME&&ME.token},body||{}))}),j=await r.json();
 if(!j.ok){const e=new Error(j.error||"That didn't work.");e.signin=j.signin;e.conflict=j.conflict;throw e}return j}
async function run(fn){if(BUSY)return;BUSY=true;ERR="";try{await fn()}catch(e){if(e.signin){ME=null;js(K,null);D=null}ERR=/fetch|JSON/i.test(e.message)?"Can't reach the Y Care Sites sheet right now. Check your internet and try again.":e.message;if(e.conflict)FORCE=e.id||FORCE}BUSY=false;draw()}
const load=async()=>{D=await call("load");if(!D.sites.some(s=>s.id===CUR))CUR=(D.sites[0]||{}).id||"";C=null;if(CUR)C=(await call("changes",{site:CUR})).changes};
const site=()=>D.sites.find(s=>s.id===CUR);
const when=t=>t?new Date(t).toLocaleString([],{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}):"";

/* ---------- before and after, in plain words ---------- */
const WORDY=/^(t|name|title|sub|text|goal|mat|steps|notes|std|time|say|d|lab|label|note|where|url|link)$/i,COLOR=/^#[0-9a-f]{3,8}$/i;
function flat(v,p,o){if(v&&typeof v==="object"){Object.keys(v).forEach(k=>flat(v[k],p.concat(k),o))}else if(v!=null)o[p.join("\u0001")]=v;return o}
/* items in a list are matched by their id, so moving one doesn't look like changing all of them */
function byId(v){if(Array.isArray(v)){if(v.length&&v.every(x=>x&&typeof x==="object"&&x.id)){const o={};v.forEach(x=>o["#"+x.id]=byId(x));return o}return v.every(x=>typeof x!=="object")?v.join("\n"):v.map(byId)}if(v&&typeof v==="object"){const o={};Object.keys(v).forEach(k=>o[k]=byId(v[k]));return o}return v}
function diff(a,b){const A=flat(byId(a),[],{}),B=flat(byId(b),[],{}),words=[],colors=[];let moved=0,pics=0,other=0;
 new Set([...Object.keys(A),...Object.keys(B)]).forEach(k=>{if(A[k]===B[k])return;const ks=k.split("\u0001"),l=ks[ks.length-1],x=A[k],y=B[k];
  if(l==="o"||l==="id"||l==="v"||l==="k"||((x==null||x==="")&&(y==null||y==="")))return;
  if((typeof x==="string"&&COLOR.test(x))||(typeof y==="string"&&COLOR.test(y)))colors.push([x,y]);
  else if(l==="pic"||l==="img")pics++;
  else if(typeof (y==null?x:y)==="string"&&(WORDY.test(l)||/\s/.test(String(y==null?x:y)))){let was=x;if(was==null&&l==="t"){const o=B[ks.slice(0,-1).concat("o").join("\u0001")];if(o!=null)was=o}let now=y;if(now==null&&l==="t"){const o=A[ks.slice(0,-1).concat("o").join("\u0001")];if(o!=null)now=o+" (the original words)"}words.push([was,now])}
  else if(typeof (y==null?x:y)==="number")moved++;else other++});
 return {words,colors,moved,pics,other}}
function showDiff(c){if(c.big)return `<p class="note">This page is too big to compare here. Use Published changes in Control Center.</p>`;const d=diff(c.before,c.after),n=k=>k===1?"":"s",sw=x=>x?`<i class="os-sw" style="background:${COLOR.test(x)?x:"#fff"}"></i>${esc(x)}`:"none";
 const h=d.words.slice(0,12).map(([a,b])=>`<div class="os-d"><div><b>Before</b><p>${a==null||a===""?"<em>Nothing</em>":esc(a)}</p></div><div><b>After</b><p>${b==null||b===""?"<em>Removed</em>":esc(b)}</p></div></div>`).join("")+(d.words.length>12?`<p class="note">And ${d.words.length-12} more wording changes.</p>`:"")
 +(d.colors.length?`<p>Colors: ${d.colors.slice(0,8).map(([a,b])=>sw(a)+" to "+sw(b)).join(", ")}</p>`:"");
 const x=[d.moved&&"moved or resized things",d.pics&&`changed ${d.pics} picture${n(d.pics)}`,d.other&&`changed ${d.other} other setting${n(d.other)}`].filter(Boolean);
 return (h||"")+(x.length?`<p class="note">${h?"Also ":"They "}${x.join(", ")}.</p>`:"")||`<p class="note">No visible difference.</p>`}

/* ---------- the page ---------- */
const PAGE=c=>{const g=D.groups.find(x=>x.id===c.group);const m=/^u(\d+)/.exec(c.part);return (g?g.name:"Page")+(c.file==="pages"&&m?`, category ${m[1]}`:"")};
const ST={live:"Live",waiting:"Waiting for you",declined:"Not approved",undone:"Undone"};
function change(c){const s=D.sites.find(x=>x.id===c.site)||{},f=FORCE===c.id;
 return `<details class="howto os-c"${f?" open":""}><summary><span class="os-s ${c.status}">${ST[c.status]||esc(c.status)}</span> <b>${esc(PAGE(c))}</b><small>${esc(c.who)}, ${esc(when(c.time))}${TAB==="wait"?`, ${esc(s.name)}`:""}${c.note?`. ${esc(c.note)}`:""}</small></summary><div class="os-in">${showDiff(c)}
 ${f?`<p class="os-e">${esc(ERR)}</p>`:""}<div class="row">${c.status==="waiting"?`<button type="button" class="btn" data-o="yes" data-id="${c.id}">${f?"Approve anyway":"Approve and make it live"}</button><button type="button" class="btn ghost" data-o="no" data-id="${c.id}">${SURE===c.id?"Tap again: don't use it":"Don't use it"}</button>`:c.status==="live"&&!c.big?`<button type="button" class="btn ghost" data-o="undo" data-id="${c.id}">${f?"Undo anyway":SURE===c.id?"Tap again to undo":"Undo this change"}</button>`:""}</div></div></details>`}
function look(){const s=site(),u=s.url+(VIEW==="visitor"?"?cc=visitor":VIEW==="coord"?"?cc=visitor&as=coord":"?as=owner");
 return `<div class="row os-look"><span class="os-seg" role="group" aria-label="View as">${[["visitor","Visitor"],["coord","Coordinator"],["edit","Edit it myself"]].map(([k,l])=>`<button type="button" data-o="view" data-v="${k}" aria-pressed="${VIEW===k}">${l}</button>`).join("")}</span><span class="os-seg" role="group" aria-label="Size"><button type="button" data-o="wide" data-v="1" aria-pressed="${WIDE}">Computer</button><button type="button" data-o="wide" aria-pressed="${!WIDE}">Phone</button></span><a class="btn ghost" href="${esc(u)}" target="_blank" rel="noopener">Open in its own tab</a></div>
 <p class="note">${VIEW==="edit"?"Tap Edit page inside the site. Your changes save there and show under Changes.":"Nothing you do in this look is saved."}</p><div class="os-f${WIDE?"":" ph"}"><iframe title="${esc(s.name)}" src="${esc(u)}"></iframe></div>`}
function people(){const P=D.people.filter(p=>p.site===CUR),s=site();
 return `${PIN?`<div class="os-pin"><p><b>${esc(PIN.name)}'s one-time PIN: <span>${esc(PIN.pin)}</span></b></p><p>Send it to them now. It won't be shown again. They pick their own PIN the first time they sign in.</p><button type="button" class="btn ghost" data-o="pinok">Got it</button></div>`:""}
 ${P.map(p=>`<div class="os-p"><div><b>${esc(p.name)}</b><small>${p.status!=="on"?"Paused":p.newPin?"Hasn't picked a PIN yet":p.lastSeen?"Last signed in "+esc(when(p.lastSeen)):"Hasn't signed in yet"}</small></div><div class="row"><button type="button" class="btn ghost" data-o="p" data-v="newPin" data-id="${p.id}">New PIN</button><button type="button" class="btn ghost" data-o="p" data-v="${p.status==="on"?"pause":"resume"}" data-id="${p.id}">${p.status==="on"?"Pause":"Let back in"}</button><button type="button" class="btn ghost" data-o="p" data-v="remove" data-id="${p.id}">${SURE===p.id?"Tap again to remove":"Remove"}</button></div></div>`).join("")||"<p>No coordinators on this site yet.</p>"}
 <form class="sup-form os-form" data-f="person"><h3 class="lsec">Add a coordinator</h3><label><span>Name they'll sign in with</span><input name="name" required maxlength="60" autocomplete="off"></label><button class="btn">Add and make a PIN</button></form>
 <div class="row"><button type="button" class="btn ghost" data-o="site">${s.status==="on"?"Pause all editing on this site":"Turn editing back on"}</button></div><p class="note">Pausing stops coordinators from signing in or saving. Visitors still see the site.</p>`}
function setup(){return `<section class="sup-form"><h3 class="lsec">Pages I control</h3><p>Changes to checked pages wait for you. Everything else goes live right away, and you can undo it.</p>${D.groups.map(g=>`<label class="os-ck"><input type="checkbox" data-sh="${g.id}"${g.shared?" checked":""}> ${esc(g.name)}</label>`).join("")}</section>
 <form class="sup-form" data-f="basics"><h3 class="lsec">Send the basics from the main site</h3><p>Copies what's on ycarehub now to the sites you pick. It replaces what they have for that item. You can undo it under Changes.</p><label class="os-sel"><span>What to send</span><select name="group">${D.groups.filter(g=>g.basics).map(g=>`<option value="${g.id}">${esc({lantpl:"Lanyard card template",look:"Site colors",cats:"Category names",vis:"Visuals"}[g.id]||g.name)}</option>`).join("")}</select></label>${D.sites.map(s=>`<label class="os-ck"><input type="checkbox" name="s" value="${s.id}"> ${esc(s.name)}</label>`).join("")}<button class="btn">${SURE==="basics"?"Tap again to send":"Send"}</button></form>
 <form class="sup-form os-form" data-f="site"><h3 class="lsec">Add a site</h3><p>The copy has to be on GitHub first, and your key has to include it.</p><label><span>Location name</span><input name="name" required maxlength="80" autocomplete="off"></label><label><span>Repository</span><input name="repo" required placeholder="cap136/LPYCare" autocomplete="off" autocapitalize="none"></label><button class="btn">Add it</button></form>`}
function draw(){if(!here()||!V())return;const y=scrollY;const old=V().querySelector("iframe"),keep=old&&TAB==="look"&&old.getAttribute("src");
 const head=`<section class="ucover noprint" style="background:var(--soft,#e6f3fb)"><div class="unum long">All sites</div><h2>Every location in one place</h2><p>View a site, change it, see what changed, and choose who can edit it. Only you can open this page.</p></section>`;
 let b;if(!ADMIN())b=`<p class="lede">Sign in with Admin to open this page.</p>`;
 else if(!API())b=`<p class="lede">This isn't turned on yet. It needs the link to your Y Care Sites sheet.</p>`;
 else if(!ME)b=`<form class="sup-form os-form" data-f="in"><h3 class="lsec">Owner sign in</h3><label><span>Owner code (Settings tab of your Y Care Sites sheet)</span><input name="code" type="password" required autocomplete="current-password"></label><p class="os-e" role="alert">${esc(ERR)}</p><button class="btn">Sign in</button></form>`;
 else if(!D)b=`<p class="lede">${ERR?esc(ERR):"Loading your sites..."}</p>${ERR?`<button type="button" class="btn" data-o="again">Try again</button>`:""}`;
 else{const w=D.sites.reduce((n,s)=>n+s.waiting,0);
  b=`<div class="os-sites">${D.sites.map(s=>`<button type="button" class="os-site" data-o="pick" data-id="${s.id}" aria-pressed="${s.id===CUR}"><b>${esc(s.name)}</b><small>${s.status!=="on"?"Editing paused":s.last?"Last change "+esc(when(s.last)):"No changes yet"}</small>${s.waiting?`<span class="os-s waiting">${s.waiting} waiting for you</span>`:""}</button>`).join("")}</div>
  <nav class="sup-tabs noprint" aria-label="All sites">${[["look","View and edit"],["changes","Changes"],["wait","Waiting for me"+(w?` (${w})`:"")],["people","Coordinators"],["setup","Settings"]].map(([k,l])=>`<button type="button" data-o="tab" data-v="${k}" class="${TAB===k?"on":""}"${TAB===k?' aria-current="page"':""}>${l}</button>`).join("")}</nav>
  ${ERR&&!FORCE?`<p class="os-e" role="alert">${esc(ERR)}</p>`:""}${!CUR&&TAB!=="setup"?"<p>Add a site under Settings.</p>":TAB==="look"?look():TAB==="changes"?`<h3 class="lsec">${esc(site().name)}</h3>`+((C||[]).map(change).join("")||"<p>No changes yet.</p>"):TAB==="wait"?((W||[]).map(change).join("")||"<p>Nothing is waiting for you.</p>"):TAB==="people"?`<h3 class="lsec">${esc(site().name)}</h3>`+people():setup()}`}
 const box=V().querySelector("#os-box");
 if(box&&keep&&D){const t=document.createElement("div");t.innerHTML=b;const nf=t.querySelector("iframe");if(nf&&nf.getAttribute("src")===keep){/* keep the open site as it is, only refresh what's around it */const F=box.querySelector(".os-f");F.className=t.querySelector(".os-f").className;[".os-sites",".sup-tabs",".os-look"].forEach(q=>{const a=box.querySelector(q),n=t.querySelector(q);if(a&&n)a.replaceWith(n)});return}}
 V().innerHTML=head+`<div class="pe-free os" id="os-box">${b}</div>`;scrollTo(0,y)}
let W=null;
async function refresh(){await load();if(TAB==="wait")W=(await call("changes",{status:"waiting"})).changes}
function act(e){const b=e.target.closest("[data-o]");if(!b||!e.currentTarget.contains(b)||BUSY)return;const o=b.dataset.o,id=b.dataset.id,v=b.dataset.v;
 const sure=k=>{if(SURE===k){SURE="";return true}SURE=k;draw();return false};
 if(o!=="yes"&&o!=="undo")FORCE="";if(!["no","undo","p"].includes(o))SURE="";
 if(o==="again")return run(refresh);
 if(o==="pick"){CUR=id;PIN=null;C=null;draw();return run(refresh)}
 if(o==="tab"){TAB=v;PIN=null;ERR="";draw();return run(refresh)}
 if(o==="view"){VIEW=v;return draw()}if(o==="wide"){WIDE=!!v;return draw()}if(o==="pinok"){PIN=null;return draw()}
 const forced=async(a,body)=>{try{await call(a,Object.assign({id,force:FORCE===id},body));FORCE=""}catch(x){x.id=id;throw x}await refresh()};
 if(o==="yes")return run(()=>forced("decide",{yes:true}));
 if(o==="no")return sure(id)&&run(async()=>{await call("decide",{id,yes:false});await refresh()});
 if(o==="undo")return (FORCE===id||sure(id))&&run(()=>forced("undo"));
 if(o==="p"){if(v==="remove"&&!sure(id))return;return run(async()=>{const j=await call("person",{id,do:v});PIN=j.pin?j:null;await refresh()})}
 if(o==="site")return run(async()=>{await call("siteStatus",{site:CUR,on:site().status!=="on"});await refresh()})}
function submit(e){const f=e.target.closest("[data-f]");if(!f)return;e.preventDefault();const k=f.dataset.f,val=n=>f.elements[n].value;
 if(k==="in"){const code=val("code");return run(async()=>{const j=await call("ownerLogin",{code});ME={token:j.token,name:j.name};js(K,ME);await refresh()})}
 if(k==="person"){const name=val("name");return run(async()=>{PIN=await call("addPerson",{site:CUR,name});await refresh()})}
 if(k==="site"){const name=val("name"),repo=val("repo");return run(async()=>{await call("addSite",{name,repo});await refresh()})}
 if(k==="basics"){const S=[...f.querySelectorAll('[name="s"]:checked')].map(x=>x.value),group=val("group"),btn=f.querySelector("button");if(!S.length){ERR="Pick at least one site.";return draw()}
  if(f.dataset.sure!==group+S){f.dataset.sure=group+S;btn.textContent="Tap again to send";return}return run(async()=>{const j=await call("basics",{group,sites:S});await refresh();ERR="Sent. "+j.done.map(d=>`${d.site}: ${d.changed?d.changed+" updated":"already matched"}`).join(". ")})}}
document.addEventListener("click",e=>{if(e.target.closest&&e.target.closest("#os-box"))act({target:e.target,currentTarget:document.getElementById("os-box")})});
document.addEventListener("submit",e=>{if(e.target.closest("#os-box"))submit(e)});
document.addEventListener("change",e=>{if(e.target.matches("#os-box [data-sh]")){const groups=[...document.querySelectorAll("#os-box [data-sh]:checked")].map(x=>x.dataset.sh);run(async()=>{await call("setShared",{groups});await refresh()})}});
const css=document.createElement("style");css.textContent=`
.os{font-size:16px}.os-sites{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:10px;margin:14px 0}.os-site{text-align:left;background:var(--card,#fff);color:#13201f;border:3px solid var(--line,#13201f);border-radius:14px;padding:12px 14px;font:inherit;cursor:pointer;display:flex;flex-direction:column;gap:4px;align-items:flex-start}.os-site b{font-weight:900;font-size:18px}.os small{display:block;font-size:14px;font-weight:700;color:#3d5250}.os-site[aria-pressed="true"]{background:var(--soft,#e6f3fb);box-shadow:inset 0 -6px 0 var(--yel,#027dc7)}
.os-s{display:inline-block;border:2px solid #13201f;border-radius:8px;padding:1px 8px;font-size:13px;font-weight:900;background:#fff;color:#13201f}.os-s.live{background:#d4f5c6}.os-s.waiting{background:#ffd60a}.os-s.declined,.os-s.undone{background:#e9eceb}
.os-c summary{display:flex;flex-wrap:wrap;gap:4px 10px;align-items:center}.os-in{padding:8px 0 4px}.os-d{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:8px 0}.os-d>div{border:2px solid #c9d6d4;border-radius:10px;padding:8px 10px;background:#fff;color:#13201f;min-width:0}.os-d p{margin:2px 0 0;white-space:pre-line;overflow-wrap:anywhere}.os-d b{font-size:13px}.os-sw{display:inline-block;width:16px;height:16px;border:2px solid #13201f;border-radius:4px;vertical-align:-3px;margin-right:4px}
.os-seg{display:inline-flex;border:2px solid #13201f;border-radius:10px;overflow:hidden}.os-seg button{border:0;background:#fff;color:#13201f;padding:8px 13px;font:900 15px Nunito,system-ui,sans-serif;min-height:42px;cursor:pointer}.os-seg button+button{border-left:2px solid #13201f}.os-seg button[aria-pressed="true"]{background:#13201f;color:#fff}.os-look{gap:10px;flex-wrap:wrap;align-items:center;margin:12px 0 4px}
.os-f{border:3px solid var(--line,#13201f);border-radius:14px;overflow:hidden;background:#fff;height:min(78vh,820px)}.os-f.ph{width:min(396px,100%);margin:0 auto}.os-f iframe{width:100%;height:100%;border:0;display:block}
.os-p{display:flex;flex-wrap:wrap;gap:8px 16px;justify-content:space-between;align-items:center;border-bottom:2px solid #c9d6d4;padding:10px 0}.os-pin{background:#ffd60a;color:#13201f;border:3px solid #13201f;border-radius:14px;padding:12px 16px;margin:10px 0}.os-pin p{margin:0 0 6px}.os-pin span{font-size:26px;letter-spacing:.08em;-webkit-user-select:all;user-select:all}.os-e{color:#a51d12;font-weight:900}
.os-ck{display:flex;gap:10px;align-items:center;font-weight:800;padding:7px 0;cursor:pointer}.os-ck input{width:22px;height:22px;flex:none}.os-form label,.os-sel{display:block;margin:8px 0;max-width:460px;font-weight:800}.os-form input,.os-sel select{display:block;width:100%;box-sizing:border-box;border:2px solid #13201f;border-radius:10px;padding:9px 11px;font:inherit;min-height:44px;margin-top:3px;background:#fff;color:#13201f}.os .sup-form{margin:16px 0}
@media(max-width:560px){.os-d{grid-template-columns:1fr}}`;document.head.appendChild(css);
window.YCH_SITES={show:()=>ADMIN()&&!(window.CC&&CC.mode==="visitor"),page(){draw();if(ADMIN()&&API()&&ME&&!BUSY)run(refresh)}};
})();
