/* ycarehub Training (Dec 16 2026).
   #training       = what staff see, in sections. The button shows for visitors once something is on it.
   #training-pull  = admin: pick trainings, slideshows, videos, books and handouts from the master Staff Training site.
   #training-shelf = admin: My shelf, a place to keep videos, links, files and notes in folders with tags until they're needed.
   - Pulled things stay links to the master, so staff always open the newest version. Only the name and a few words are copied.
   - Saved in data/site.js (training) through edit.js. Visitors can't open the shelf on the site, but this repo is public,
     so nothing private goes on it. */
(function(){
"use strict";
const MASTER="https://cap136.github.io/staff-training/";
const MAPI="https://script.google.com/macros/s/AKfycbwV3zygeFlEQ8-wmbO-m1EWiYX3uxbj5nOVFd6Sperlqf635dt68m2AvJhkKLx1ERMK/exec"; /* reading only: the master's saved changes */
const START={secs:[{id:"new",t:"New staff start here",d:""},{id:"year",t:"Every year",d:""},{id:"any",t:"Anytime",d:""}],folders:[{id:"later",t:"Use later"},{id:"links",t:"Quick links"},{id:"vids",t:"Videos"}]};
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const clone=o=>JSON.parse(JSON.stringify(o));
const YE=()=>window.YCH_EDIT||{};
const ADMIN=()=>!!(YE().isAdmin&&YE().isAdmin());
const EDITING=()=>ADMIN()&&document.documentElement.classList.contains("pe-on");
let UN=0;const uid=p=>p+Date.now().toString(36)+(UN++).toString(36)+Math.random().toString(36).slice(2,4);
const web=u=>{u=String(u||"").trim();if(!u||/\s/.test(u))return "";try{const x=new URL(/^https?:/i.test(u)?u:"https://"+u);return /^https?:$/.test(x.protocol)&&/\.[a-z]{2,}$/i.test(x.hostname)?fix(x.href):""}catch(e){return ""}};
const fix=u=>window.YCH_VIDEO?window.YCH_VIDEO.fix(u):u;
const ytId=u=>{const m=/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/.exec(u||"");return m?m[1]:""};
const kindOf=u=>!u?"Note":ytId(u)||/vimeo\.com|tiktok\.com|\.mp4(\?|$)/i.test(u)?"Video":/docs\.google\.com\/presentation|canva\.com/i.test(u)?"Slideshow":/docs\.google\.com|drive\.google\.com|\.(pdf|docx?|xlsx?|pptx?)(\?|$)/i.test(u)?"File":"Link";
const KINDS=["Video","Link","File","Slideshow","Training","Handout","Book or podcast","Activity","Idea","Note"];
const GRIP='<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.8"/><circle cx="15" cy="6" r="1.8"/><circle cx="9" cy="12" r="1.8"/><circle cx="15" cy="12" r="1.8"/><circle cx="9" cy="18" r="1.8"/><circle cx="15" cy="18" r="1.8"/></svg>';
const PLAY='<svg viewBox="0 0 60 60" width="56" height="56" aria-hidden="true"><circle cx="30" cy="30" r="27" fill="#13201f" stroke="#fff" stroke-width="3"/><path d="M24 18l20 12-20 12z" fill="#fff"/></svg>';

/* ---------- saved ---------- */
function load(){const S=((YE().site||window.YCH_SITE||{}).training)||{};const o={secs:clone(S.secs||START.secs),items:clone(S.items||[]),folders:clone(S.folders||START.folders),shelf:clone(S.shelf||[]),tags:clone(S.tags||[])};
 o.items.concat(o.shelf).forEach(x=>{const u=fix(x.url);if(u!==x.url){x.url=u;if(x.k==="Link")x.k="Video"}});return o}
/* Google video links saved before the site knew how to read them: give them the video's own name, once */
const ytName=async y=>{try{return (await (await fetch("https://www.youtube.com/oembed?format=json&url="+encodeURIComponent("https://www.youtube.com/watch?v="+y))).json()).title||""}catch(e){return ""}};
let HEALED=false;async function heal(){if(HEALED||!ADMIN())return;const L=load();const bad=x=>/^google\.[a-z.]+: search$/.test(x.t)&&ytId(x.url),ids=[...new Set(L.items.concat(L.shelf).filter(bad).map(x=>ytId(x.url)))];if(!ids.length)return;HEALED=true;
 const nm={};for(const y of ids)nm[y]=await ytName(y);const o=load();let n=0;o.items.concat(o.shelf).forEach(x=>{if(bad(x)&&nm[ytId(x.url)]){x.t=nm[ytId(x.url)];n++}});if(n){save(o);if(!typing())redraw()}}
function save(o,msg){if(!ADMIN()||!YE().setTraining){toast("Sign in with Admin to change this.");return false}YE().setTraining(o);if(msg)toast(msg);return true}
const has=()=>load().items.length>0;
let T;function toast(m){let t=document.getElementById("tr-toast");if(!t){t=document.createElement("div");t.id="tr-toast";t.className="lan-toast";t.setAttribute("role","status");document.body.appendChild(t)}t.textContent=m;t.classList.add("on");clearTimeout(T);T=setTimeout(()=>t.classList.remove("on"),3400)}

/* ---------- the master Staff Training site, read live ---------- */
let M=null,MWAIT=null,MERR="";
const KN={trainings:"Training",decks:"Slideshow",videos:"Video",books:"Book or podcast",handouts:"Handout",activities:"Activity",ideas:"Idea"};
const unq=s=>{try{return JSON.parse('"'+s+'"')}catch(e){return s}};
async function readMaster(){
 const get=async p=>{const r=await fetch(MASTER+p+"?t="+Math.floor(Date.now()/6e4));if(!r.ok)throw new Error(p);return r.text()};
 const w={};for(const p of ["slides/index.js","data/banks.js"])new Function("window",await get(p))(w);
 const seed=w.BK_SEED||{},L=[],un=[];
 for(let n=1;n<=40;n++){let s;try{s=await get("data/unit"+String(n).padStart(2,"0")+".js")}catch(e){break}un.push(s)}
 const str='"((?:[^"\\\\]|\\\\.)*)"';
 un.forEach(s=>{const u=new RegExp("PE\\.push\\(\\{n:(\\d+),t:"+str+",d:"+str).exec(s);if(!u)return;const tg=(seed.unitTags||{})["u:"+u[1]]||[];
  L.push({id:"u:"+u[1],bank:"trainings",t:unq(u[2]),d:unq(u[3]),url:"#u"+u[1],tags:tg});
  const re=new RegExp("^\\s*\\{n:(\\d+),t:"+str+",q:"+str,"gm");let l;while((l=re.exec(s))){const t=unq(l[2]);
   L.push({id:"l:"+l[1],bank:"activities",t:"Practice: "+t,d:unq(l[3]),url:"#l"+l[1],tags:tg},{id:`h-l${l[1]}-sheet`,bank:"handouts",t:"Worksheet: "+t,d:"Printable, with an answer key",url:`#l${l[1]}-sheet`,tags:tg},{id:`h-l${l[1]}-cards`,bank:"handouts",t:"Cue and response cards: "+t,d:"Ready to print and laminate",url:`#l${l[1]}-cards`,tags:tg})}});
 (w.BK_INDEX||[]).forEach(d=>L.push({id:"d:"+d.id,bank:"decks",t:d.t,d:d.d,tags:d.tags,hid:d.hid,n:d.slides.length}));
 (seed.seed||[]).forEach(s=>L.push(s));
 /* changes and new things saved on the master */
 let pages={},stale=false;try{const j=await (await fetch(MAPI+"?action=all&t="+Date.now())).json();pages=j.pages||{}}catch(e){stale=true}
 const by=new Map(L.map(x=>[x.id,Object.assign({},x)]));
 Object.keys(pages).forEach(k=>{if(!k.startsWith("_b:")||k.startsWith("_b:_")||k.startsWith("_b:s:"))return;const id=k.slice(3),r=pages[k]||{};by.set(id,Object.assign({id},by.get(id)||{},r,r.slides?{n:r.slides.length}:{}))});
 const banks=((pages["_b:_banks"]||{}).list||seed.banks||[]).filter(b=>!["slides","quotes","questions"].includes(b[0])).map(b=>({id:b[0],t:b[1]}));
 const tn=new Map(((pages["_b:_tags"]||{}).list||seed.tags||[]).map(t=>[t[0],t[1]]));
 const items=[...by.values()].filter(x=>x.t&&!x.del&&!x.hid&&banks.some(b=>b.id===x.bank)&&!(x.tags||[]).includes("fix")).map(x=>{
  const own=/^https?:/i.test(x.url||"")?x.url:"",hash=/^#[\w-]+$/.test(x.url||"")?x.url:x.bank==="decks"?"#d-"+x.id.slice(2):"#i-"+encodeURIComponent(x.id);
  return {src:x.id,bank:x.bank,k:KN[x.bank]||kindOf(own||"https://x.org"),t:String(x.t),d:String(x.d||""),n:x.n||0,url:own||MASTER+hash,tags:(x.tags||[]).map(t=>tn.get(t)).filter(Boolean)}});
 return {banks:banks.filter(b=>items.some(x=>x.bank===b.id)),items,stale}}
function master(again){if(again)M=null;if(M||MWAIT)return;MERR="";MWAIT=readMaster().then(m=>{M=m}).catch(()=>{MERR="Staff Training didn't open. Check your internet and try again."}).then(()=>{MWAIT=null;if(/^#training-pull/.test(location.hash))redraw()})}

/* ---------- the page ---------- */
const view=()=>document.getElementById("view");
let SURE="",PEND=false,Q="",KIND="",TAG="",BANK="",MQ="",PICK=new Set(),ADDTO="",TOPEN="",ORG=false,ADDING=false;
/* the shelf reads like a normal page until Organize (or the site's edit mode) is on */
const ORGN=()=>ADMIN()&&(ORG||EDITING());
const typing=()=>{const a=document.activeElement,v=view();return a&&v&&v.contains(a)&&(a.isContentEditable||(/INPUT|TEXTAREA/.test(a.tagName)&&a.type!=="checkbox"))};
function redraw(){if(!/^#training/.test(location.hash)||!view())return;const y=scrollY;page(view(),location.hash.slice(1));scrollTo(0,y)}
const later=()=>{if(PEND)return;PEND=true;setTimeout(()=>{PEND=false;if(!typing())redraw()},220)};
function page(V,h){
 const o=load(),ad=ADMIN(),tab=h==="training-pull"?"pull":h==="training-shelf"?"shelf":"";
 const top={"":["Training","Learn it, practice it, use it","Open a training, watch a video or print a handout."],pull:["Pull from Staff Training","Pick what this site needs","Everything comes from your master Staff Training site. Staff always open the newest version."],shelf:["My shelf","Videos, links and notes to sort or use later","Visitors can't open this page."]}[tab];
 V.innerHTML=`<section class="ucover noprint" style="background:var(--soft,#e6f3fb)"><div class="unum long">${top[0]}</div><h2>${top[1]}</h2><p>${top[2]}</p></section>
 <div class="pe-free sup tr">${ad?`<nav class="sup-tabs noprint" aria-label="Training">${[["","Training page",0],["pull","Pull from Staff Training",0],["shelf",'<span data-tn="training-shelf">My shelf</span>',o.shelf.length]].map(([k,l,n])=>`<button type="button" data-go="training${k?"-"+k:""}" class="${tab===k?"on":""}"${tab===k?' aria-current="page"':""}>${l}${n?` <i>${n}</i>`:""}</button>`).join("")}</nav>`:""}
 ${tab&&!ad?`<section class="card"><h3 class="lsec">This page is for the site's admin</h3><div class="row"><button type="button" class="btn" data-t="pin">Admin sign in</button><button type="button" class="btn ghost" data-go="training">Go to Training</button></div></section>`:tab==="pull"?pull(o):tab==="shelf"?shelf(o):training(o)}</div>`;
 wire(V);heal()}

const thumb=x=>{const y=ytId(x.url);return y?`<button type="button" class="tr-v" data-t="play" data-y="${y}" aria-label="Play ${esc(x.t)}"><img src="https://i.ytimg.com/vi/${y}/mqdefault.jpg" alt="" loading="lazy">${PLAY}</button>`:/^(data:image\/jpeg;base64,|https:\/\/)/.test(x.c||"")?`<span class="tr-v tr-pic"><img src="${esc(x.c)}" alt="" loading="lazy" onerror="this.parentNode.remove()"></span>`:""};
const opener=x=>x.url?`<a class="btn" href="${esc(x.url)}" data-title="${esc(x.t)}" target="_blank" rel="noopener">${ytId(x.url)?"Watch":/teacherspayteachers\.com/i.test(x.url)?"Get it on TPT":x.k==="Link"?"Open link":"Open"}</a>`:"";
const sel=(L,v,at,first)=>`<select ${at}>${first!==undefined?`<option value="">${first}</option>`:""}${L.map(x=>`<option value="${esc(x.id)}"${x.id===v?" selected":""}>${esc(x.t)}</option>`).join("")}</select>`;

/* ---------- what staff see ---------- */
function training(o){const ed=EDITING(),ad=ADMIN();
 const body=o.secs.map(s=>{const L=o.items.filter(x=>x.s===s.id);if(!L.length&&!ed)return "";
  return `<section class="tr-g" data-g="${s.id}"><div class="tr-gh">${ed?`<span class="shop-grip" data-grip="g" title="Drag to move this section">${GRIP}</span><h3 class="lsec shop-ed" contenteditable="true" spellcheck="true" data-st="t">${esc(s.t)}</h3>${o.secs.length>1?`<button type="button" class="btn ghost" data-t="secx">${SURE===s.id?"Tap again to remove":"Remove section"}</button>`:""}`:`<h3 class="lsec">${esc(s.t)}</h3>`}</div>
   ${ed||s.d?`<p${ed?` class="shop-ed" contenteditable="true" spellcheck="true" data-st="d" data-ph="Add a few words"`:""}>${esc(s.d)}</p>`:""}
   <div class="tr-grid">${L.map(x=>`<article class="tr-c" data-i="${x.id}">${ed?`<div class="tr-ch"><span class="shop-grip" data-grip="i" title="Drag to move">${GRIP}</span><em>${esc(x.k)}</em></div>`:`<div class="tr-ch"><em>${esc(x.k)}</em></div>`}${thumb(x)}
    ${ed?`<h4 class="shop-ed" contenteditable="true" spellcheck="true" data-f="t">${esc(x.t)}</h4><p class="shop-ed" contenteditable="true" spellcheck="true" data-f="d" data-ph="Add a few words">${esc(x.d)}</p>`:`<h4>${esc(x.t)}</h4>${x.d?`<p>${esc(x.d)}</p>`:""}`}
    <div class="row">${opener(x)}${ed?`<button type="button" class="btn ghost" data-t="toshelf">Move to my shelf</button><button type="button" class="btn ghost" data-t="rm">${SURE===x.id?"Tap again to remove":"Remove"}</button>`:""}</div></article>`).join("")}${ed&&!L.length?`<p class="note tr-none">Nothing here yet. Visitors don't see empty sections.</p>`:""}</div></section>`}).join("");
 const empty=!o.items.length?`<section class="card"><h3 class="lsec">${ad?"Nothing on this page yet":"Trainings are on the way"}</h3><p>${ad?"Visitors won't see the Training button until you add something. Pull from your Staff Training site, or use something from your shelf.":'Check the <span data-tn="req">Requirements</span> tab for the training hours and topics staff need.'}</p><div class="row">${ad?`<button type="button" class="btn" data-go="training-pull">Pull from Staff Training</button><button type="button" class="btn ghost" data-go="training-shelf"><span data-tn="training-shelf">My shelf</span></button>`:`<button type="button" class="btn" data-go="req"><span data-tn="req">Requirements</span></button>`}</div></section>`:"";
 return empty+body+(ed?`<div class="row" style="margin:16px 0"><button type="button" class="btn" data-t="newsec">Add a section</button></div>`:ad&&o.items.length?`<p class="note noprint">To change names, sections or order, turn on edit mode (Admin).</p>`:"")+`<p class="note">Training hours and topics Ohio asks for are on the <button type="button" class="tr-a" data-go="req"><span data-tn="req">Requirements</span></button> tab.</p>`}

/* ---------- pull from the master ---------- */
const onT=(o,x)=>o.items.some(y=>y.src===x.src||(x.url&&y.url===x.url)),onS=(o,x)=>o.shelf.some(y=>y.src===x.src||(x.url&&y.url===x.url));
function found(){const w=MQ.trim().toLowerCase().split(/\s+/).filter(Boolean);return M.items.filter(x=>(w.length||x.bank===BANK)&&w.every(q=>(x.t+" "+x.d+" "+x.k+" "+x.tags.join(" ")).toLowerCase().includes(q)))}
function changed(o){if(!M)return [];const by=new Map(M.items.map(x=>[x.src,x]));return o.items.concat(o.shelf).filter(y=>{const x=y.src&&by.get(y.src);return x&&((x.t!==y.mt&&y.t===y.mt)||(x.d!==y.md&&y.d===y.md)||x.url!==y.url)})}
function pullList(o){const L=found();return L.length?L.map(x=>{const t=onT(o,x),s=onS(o,x),p=PICK.has(x.src);return `<label class="tr-p${p?" on":""}"><input type="checkbox" data-pick="${esc(x.src)}"${p?" checked":""}><span><b>${esc(x.t)}</b><small>${esc([MQ.trim()?x.k:"",x.n?x.n+" slides":"",x.d].filter(Boolean).join(". "))}</small>${t?"<em>On the Training page</em>":""}${s?"<em>On my shelf</em>":""}</span></label><a class="tr-look" href="${esc(x.url)}" data-title="${esc(x.t)}" target="_blank" rel="noopener">Look</a>`}).join(""):`<p class="lede">Nothing matches "${esc(MQ.trim())}".</p>`}
function pullBar(o){const n=PICK.size,o2=o||load();return `<b>${n?n+" picked":"Tick the ones you want"}</b><label><span class="tr-sr">Section</span>${sel(o2.secs,ADDTO,'data-addto aria-label="Section on the Training page"')}</label><button type="button" class="btn" data-t="pulladd"${n?"":" disabled"}>Add to Training page</button><button type="button" class="btn ghost" data-t="pullshelf"${n?"":" disabled"}>Save to my shelf</button>`}
function pull(o){
 if(MERR)return `<section class="card"><h3 class="lsec">Couldn't open it</h3><p>${MERR}</p><button type="button" class="btn" data-t="again">Try again</button></section>`;
 if(!M){master();return `<section class="card"><p class="lede" role="status">Opening your Staff Training site...</p></section>`}
 if(!M.banks.some(b=>b.id===BANK))BANK=(M.banks[0]||{}).id;const ch=changed(o).length;
 return `${M.stale?`<p class="note">Your latest changes on Staff Training didn't load, so some names may be older. <button type="button" class="tr-a" data-t="again">Try again</button></p>`:""}
 ${ch?`<section class="sup-form"><p><b>${ch} thing${ch===1?" you pulled has":"s you pulled have"} a newer name or link on Staff Training.</b></p><button type="button" class="btn" data-t="sync">Update to match</button></section>`:""}
 <div class="sup-find noprint"><label style="flex:2 1 260px;max-width:none"><span>Search everything on Staff Training</span><input type="search" data-mq value="${esc(MQ)}" placeholder="Like de-escalation or reinforcement"></label><a class="btn ghost" style="flex:0 0 auto" href="${MASTER}" target="_blank" rel="noopener">Open Staff Training</a></div>
 <div class="row tr-bk" role="group" aria-label="Kind">${M.banks.map(b=>`<button type="button" class="btn ${b.id===BANK&&!MQ.trim()?"":"ghost"}" data-t="bank" data-v="${esc(b.id)}" aria-pressed="${b.id===BANK&&!MQ.trim()}">${esc(b.t)} ${M.items.filter(x=>x.bank===b.id).length}</button>`).join("")}</div>
 <div class="tr-pl" id="tr-pl">${pullList(o)}</div><div class="tr-bar" id="tr-bar"${PICK.size?"":" hidden"}>${pullBar(o)}</div>
 <p class="note">Drafts and videos marked "Needs a new link" on Staff Training are left out.</p>`}
const copyOf=x=>({k:x.k,t:x.t,d:x.d,url:x.url,src:x.src,mt:x.t,md:x.d,tags:x.tags.slice()});

/* ---------- my shelf ---------- */
const allTags=o=>[...new Set(o.tags.concat(...o.shelf.map(x=>x.tags||[])))].sort((a,b)=>a.localeCompare(b));
function shelfCard(o,x){const tg=x.tags||[],open=TOPEN===x.id;
 if(!ORGN())return `<article class="tr-c" data-i="${x.id}"><div class="tr-ch"><em>${esc(x.k)}</em>${o.items.some(y=>(x.src&&y.src===x.src)||(x.url&&y.url===x.url))?"<small>On the Training page</small>":""}</div>${thumb(x)}<h4>${esc(x.t)}</h4>${x.d?`<p>${esc(x.d)}</p>`:""}${tg.length?`<div class="tr-tags">${tg.map(t=>`<button type="button" data-t="tagf" data-v="${esc(t)}" aria-label="Show everything tagged ${esc(t)}">${esc(t)}</button>`).join("")}</div>`:""}${x.url?`<div class="row">${opener(x)}</div>`:""}</article>`;
 return `<article class="tr-c" data-i="${x.id}"><div class="tr-ch"><span class="shop-grip" data-grip="i" title="Drag to another spot or folder">${GRIP}</span><select data-kind aria-label="Kind">${[...new Set(KINDS.concat(x.k))].map(k=>`<option${k===x.k?" selected":""}>${esc(k)}</option>`).join("")}</select>${o.items.some(y=>(x.src&&y.src===x.src)||(x.url&&y.url===x.url))?"<em>On the Training page</em>":""}</div>${thumb(x)}
 <h4 class="shop-ed" contenteditable="true" spellcheck="true" data-f="t">${esc(x.t)}</h4><p class="shop-ed" contenteditable="true" spellcheck="true" data-f="d" data-ph="Add a note">${esc(x.d)}</p>
 ${x.src?"":`<label class="sup-nl"><span>Link</span><input data-f="url" inputmode="url" value="${esc(x.url)}" placeholder="Paste a link"></label>`}
 <details class="tr-tg"${open?" open":""}><summary>${tg.length?tg.map(t=>`<em>${esc(t)}</em>`).join(""):"Tags"}</summary><div class="tr-tl">${allTags(o).map(t=>`<label><input type="checkbox" data-tag="${esc(t)}"${tg.includes(t)?" checked":""}> ${esc(t)}</label>`).join("")}<input data-newtag maxlength="40" placeholder="New tag" aria-label="New tag"></div></details>
 <div class="tr-mv"><label><span>Folder</span>${sel(o.folders,x.f,"data-folder")}</label><label><span>Use it</span>${sel(o.secs,"","data-use","Put on Training page...")}</label></div>
 <div class="row">${opener(x)}<button type="button" class="btn ghost" data-t="rm">${SURE===x.id?"Tap again to delete":"Delete"}</button></div></article>`}
function shelfList(o){const w=Q.trim().toLowerCase().split(/\s+/).filter(Boolean),filt=w.length||KIND||TAG;
 const L=o.shelf.filter(x=>(!KIND||x.k===KIND)&&(!TAG||(x.tags||[]).includes(TAG))&&w.every(q=>(x.t+" "+x.d+" "+x.k+" "+x.url+" "+(x.tags||[]).join(" ")).toLowerCase().includes(q)));
 if(filt&&!L.length)return `<p class="lede">Nothing matches. <button type="button" class="btn ghost" data-t="clear">Show everything</button></p>`;
 const org=ORGN();
 return o.folders.map(f=>{const G=L.filter(x=>x.f===f.id);if((filt||!org)&&!G.length)return "";if(!org)return `<section class="tr-g" data-g="${f.id}"><div class="tr-gh"><h3 class="lsec">${esc(f.t)}</h3><span>${G.length}</span></div><div class="tr-grid">${G.map(x=>shelfCard(o,x)).join("")}</div></section>`;return `<section class="tr-g" data-g="${f.id}"><div class="tr-gh"><span class="shop-grip" data-grip="g" title="Drag to move this folder">${GRIP}</span><h3 class="lsec shop-ed" contenteditable="true" spellcheck="true" data-st="t">${esc(f.t)}</h3><span>${G.length}</span>${o.folders.length>1?`<button type="button" class="btn ghost" data-t="secx">${SURE===f.id?"Tap again to remove":"Remove folder"}</button>`:""}</div><div class="tr-grid">${G.map(x=>shelfCard(o,x)).join("")}${G.length?"":`<p class="note tr-none">Empty. Drag something here.</p>`}</div></section>`}).join("")}
function shelf(o){const org=ORGN(),add=ADDING||!o.shelf.length;return `<div class="row noprint" style="margin-top:16px">${o.shelf.length?`<button type="button" class="btn${add?" ghost":""}" data-t="adding" aria-expanded="${add}">${add?"Close":"Add something"}</button>${EDITING()?"":`<button type="button" class="btn ${org?"":"ghost"}" data-t="org" aria-pressed="${org}">${org?"Done organizing":"Organize"}</button>`}`:""}</div>
 ${org?`<p class="note">Tap words to change them. Drag the dots to move things. Everything saves by itself.</p>`:""}${add?`<form class="sup-form noprint" data-add><h3 class="lsec">Add to my shelf</h3><label class="sup-nl" style="max-width:none"><span>Paste a link or type a note. For more than one, put each on its own line.</span><textarea name="x" rows="3" required></textarea></label><div class="sup-fs"><label><span>Folder</span>${sel(o.folders,ADDTO&&o.folders.some(f=>f.id===ADDTO)?ADDTO:o.folders[0].id,'name="f"')}</label><label class="big"><span>Name (optional)</span><input name="t" maxlength="140" placeholder="YouTube names fill in by themselves"></label></div><div class="row"><button class="btn">Add</button><button type="button" class="btn ghost" data-go="training-pull">Pull from Staff Training</button></div></form>
 <p class="note">Visitors can't open this page. The code behind your site is public though, so don't keep passwords, staff or student information, or private links here.</p>`:""}
 ${o.shelf.length?`<div class="sup-find noprint"><label style="flex:2 1 220px;max-width:none"><span>Find something</span><input type="search" data-q value="${esc(Q)}"></label><label><span>Kind</span><select data-kf><option value="">Everything</option>${[...new Set(o.shelf.map(x=>x.k))].sort().map(k=>`<option${k===KIND?" selected":""}>${esc(k)}</option>`).join("")}</select></label><label><span>Tag</span><select data-tf><option value="">All tags</option>${allTags(o).map(t=>`<option${t===TAG?" selected":""}>${esc(t)}</option>`).join("")}</select></label></div>`:""}
 <div id="tr-sl">${shelfList(o)}</div>${org?`<div class="row" style="margin:16px 0"><button type="button" class="btn ghost" data-t="newsec">Add a folder</button></div>`:""}`}

/* ---------- taps and typing ---------- */
const SHELF=()=>/^#training-shelf/.test(location.hash);
const textOf=el=>el.innerText.replace(/\u00a0/g," ").replace(/\n{3,}/g,"\n\n").trim();
const sure=k=>{if(SURE===k){SURE="";return true}SURE=k;redraw();setTimeout(()=>{if(SURE===k){SURE="";if(!typing())redraw()}},5000);return false};
const startName=id=>setTimeout(()=>{const e=view().querySelector(`[data-g="${id}"] [data-st="t"]`);if(e){e.scrollIntoView({block:"center"});e.focus();getSelection().selectAllChildren(e)}},60);
function tap(b){const a=b.dataset.t,o=load(),sh=SHELF(),box=sh?o.shelf:o.items,gs=sh?o.folders:o.secs,gk=sh?"f":"s",ie=b.closest("[data-i]"),ge=b.closest("[data-g]"),it=ie&&box.find(x=>x.id===ie.dataset.i);
 if(a==="play"){window.YCH_VIDEO.play("https://youtu.be/"+b.dataset.y,(b.closest(".tr-c").querySelector("h4")||{}).textContent,b);return}
 if(a==="pin")return YE().askPin&&YE().askPin(()=>redraw());
 if(a==="again"){master(true);return redraw()}
 if(a==="org"){ORG=!ORG;TOPEN="";return redraw()}
 if(a==="adding"){ADDING=!ADDING;redraw();if(ADDING){const t=view().querySelector("[data-add] textarea");if(t)t.focus()}return}
 if(a==="tagf"){TAG=b.dataset.v;return redraw()}
 if(a==="clear"){Q=KIND=TAG="";return redraw()}
 if(a==="bank"){BANK=b.dataset.v;MQ="";return redraw()}
 if(!ADMIN())return;
 if(a==="rm"&&it){if(sure(it.id)){box.splice(box.indexOf(it),1);save(o,sh?"Deleted.":"Taken off the Training page.");redraw()}return}
 if(a==="toshelf"&&it){o.items=o.items.filter(x=>x!==it);if(!onS(o,it)||!it.url){const c=Object.assign({},it,{id:uid("h"),f:o.folders[0].id});delete c.s;o.shelf.unshift(c)}save(o,"Moved to your shelf.");return redraw()}
 if(a==="newsec"){const id=uid("g");gs.push(sh?{id,t:"New folder"}:{id,t:"New section",d:""});save(o);redraw();return startName(id)}
 if(a==="secx"){const id=ge.dataset.g;if(sure(id)){const i=gs.findIndex(x=>x.id===id),to=gs[i?i-1:1];let n=0;box.forEach(x=>{if(x[gk]===id){x[gk]=to.id;n++}});gs.splice(i,1);save(o,n?"Removed. What was in it moved to "+to.t+".":"Removed.");redraw()}return}
 if(a==="pulladd"||a==="pullshelf"){const L=M.items.filter(x=>PICK.has(x.src)),toT=a==="pulladd",s=o.secs.find(x=>x.id===ADDTO)||o.secs[0];let n=0;
  L.forEach(x=>{if(toT?onT(o,x):onS(o,x))return;n++;if(toT)o.items.push(Object.assign({id:uid("t"),s:s.id},copyOf(x)));else o.shelf.push(Object.assign({id:uid("h"),f:x.k==="Video"&&o.folders.some(f=>f.id==="vids")?"vids":o.folders[0].id},copyOf(x)))});
  PICK.clear();if(n)save(o,toT?`Added ${n} to ${s.t}.`:`Saved ${n} to your shelf.`);else toast(toT?"Already on the Training page.":"Already on your shelf.");return redraw()}
 if(a==="sync"){const by=new Map(M.items.map(x=>[x.src,x])),L=changed(o);L.forEach(y=>{const x=by.get(y.src);if(y.t===y.mt)y.t=x.t;if(y.d===y.md)y.d=x.d;y.mt=x.t;y.md=x.d;y.url=x.url});save(o,"Updated to match.");return redraw()}}
async function addShelf(f){const lines=f.x.value.split(/\n+/).map(x=>x.trim()).filter(Boolean),name=f.t.value.trim(),made=[];if(!lines.length)return;
 for(const l of lines.slice(0,80)){const u=web(l),y=ytId(u);let t=lines.length===1&&name?name:"";
  if(u&&y&&!t)t=await ytName(y);
  if(u&&!t){const p=new URL(u),g=/docs\.google\.com\/(\w+)|(drive\.google)|(canva\.com)/.exec(u);t=g?(g[3]?"Canva design":({document:"Google Doc",presentation:"Google Slides",spreadsheets:"Google Sheet",forms:"Google Form"})[g[1]]||"Google Drive file"):p.hostname.replace(/^www\./,"")+(p.pathname.length>1?": "+decodeURIComponent(p.pathname.split("/").filter(Boolean).pop()||"").replace(/\.\w{2,5}$/,"").replace(/[-_]+/g," ").slice(0,70):"")}
  made.push({id:uid("h"),f:f.f.value,k:kindOf(u),t:u?t:(t||l.slice(0,140)),d:!u&&(t||l.length>140)?l:"",url:u,tags:[]})}
 const srch=made.some(x=>/^https?:\/\/(www\.)?google\.[a-z.]+\/search/i.test(x.url));const o=load();ADDTO=f.f.value;o.shelf=made.concat(o.shelf);ADDING=false;save(o,srch?"Added, but that's a Google search page. For a video, open it first, then copy its link.":made.length===1?"Added to your shelf.":made.length+" added to your shelf.");if(document.activeElement)document.activeElement.blur();redraw()}
function wire(V){const R=V.querySelector(".tr");if(!R)return;const one=s=>R.querySelector(s);
 R.addEventListener("click",e=>{const b=e.target.closest("[data-t]");if(b&&R.contains(b)){e.preventDefault();tap(b)}});
 R.addEventListener("toggle",e=>{if(e.target.matches(".tr-tg")){const id=e.target.closest("[data-i]").dataset.i;if(e.target.open)TOPEN=id;else if(TOPEN===id)TOPEN=""}},true);
 R.addEventListener("change",e=>{const t=e.target;
  if(t.matches("[data-pick]")){if(t.checked)PICK.add(t.dataset.pick);else PICK.delete(t.dataset.pick);t.closest(".tr-p").classList.toggle("on",t.checked);const bar=one("#tr-bar");bar.hidden=!PICK.size;bar.innerHTML=pullBar();return}
  if(t.matches("[data-addto]")){ADDTO=t.value;return}
  if(t.matches("[data-kf]")){KIND=t.value;return redraw()}if(t.matches("[data-tf]")){TAG=t.value;return redraw()}
  const ie=t.closest("[data-i]");if(!ie||!ADMIN())return;const o=load(),x=(SHELF()?o.shelf:o.items).find(y=>y.id===ie.dataset.i);if(!x)return;
  if(t.matches("[data-kind]")){x.k=t.value;save(o);return redraw()}
  if(t.matches("[data-folder]")){x.f=t.value;save(o,"Moved.");return redraw()}
  if(t.matches("[data-tag]")){x.tags=(x.tags||[]).filter(y=>y!==t.dataset.tag);if(t.checked)x.tags.push(t.dataset.tag);save(o);return redraw()}
  if(t.matches("[data-use]")&&t.value){const s=o.secs.find(y=>y.id===t.value);if(x.url&&onT(o,x)){toast("Already on the Training page.");return redraw()}const c=Object.assign({},x,{id:uid("t"),s:s.id,tags:(x.tags||[]).slice()});delete c.f;o.items.push(c);save(o,"Added to "+s.t+". It's still on your shelf too.");return redraw()}});
 const q=one("[data-q]");if(q)q.addEventListener("input",()=>{Q=q.value;const b=one("#tr-sl");b.innerHTML=shelfList(load());grips(b)});
 const mq=one("[data-mq]");if(mq)mq.addEventListener("input",()=>{MQ=mq.value;one("#tr-pl").innerHTML=pullList(load());R.querySelectorAll(".tr-bk .btn").forEach(b=>{const on=!MQ.trim()&&b.dataset.v===BANK;b.classList.toggle("ghost",!on);b.setAttribute("aria-pressed",on)})});
 const add=one("[data-add]");if(add)add.addEventListener("submit",e=>{e.preventDefault();const b=add.querySelector(".btn");if(b.disabled)return;b.disabled=true;b.textContent="Adding...";addShelf(add.elements)});
 R.addEventListener("keydown",e=>{if(e.key==="Escape"&&(e.target.isContentEditable||/INPUT|TEXTAREA/.test(e.target.tagName)))e.target.blur();if(e.key==="Enter"&&e.target.matches("[data-newtag]")){e.preventDefault();e.target.blur()}});
 R.addEventListener("paste",e=>{if(e.target.closest&&e.target.closest(".shop-ed")){e.preventDefault();document.execCommand("insertText",false,(e.clipboardData||window.clipboardData).getData("text/plain"))}});
 R.addEventListener("focusout",e=>{const t=e.target;if(!t.matches||!ADMIN())return;const o=load(),sh=SHELF(),v=t.isContentEditable?textOf(t):String(t.value||"").trim();
  if(t.dataset.st){const g=(sh?o.folders:o.secs).find(x=>x.id===t.closest("[data-g]").dataset.g),k=t.dataset.st;if(!g||g[k]===v||(k==="t"&&!v))return later();g[k]=v;save(o);return later()}
  const ie=t.closest("[data-i]"),x=ie&&(sh?o.shelf:o.items).find(y=>y.id===ie.dataset.i);if(!x)return;
  if(t.matches("[data-newtag]")){if(!v)return;const ex=allTags(o).find(y=>y.toLowerCase()===v.toLowerCase())||v;x.tags=[...new Set((x.tags||[]).concat(ex))];if(!o.tags.includes(ex))o.tags.push(ex);TOPEN=x.id;save(o,"Tag added.");return later()}
  const k=t.dataset.f;if(!k||k==="")return;if(k==="url"){if(v===x.url)return;const u=v?web(v):"";if(v&&!u){toast("That link doesn't look right. Copy it again and paste the whole thing.");return}if(x.k===kindOf(x.url))x.k=kindOf(u);x.url=u;save(o,"Link saved.");return later()}
  if((x[k]||"")===v||(k==="t"&&!v))return later();
  /* a new name on the shelf follows to its copy on the Training page, and the other way around */
  const old=x[k];x[k]=v;(sh?o.items:o.shelf).forEach(y=>{if(((x.src&&y.src===x.src)||(x.url&&y.url===x.url))&&y[k]===old)y[k]=v});save(o);later()});
 grips(R)}

/* drag a card to another spot or group, or a whole group by its own grip */
function grips(R){R.querySelectorAll("[data-grip]").forEach(g=>g.addEventListener("pointerdown",e=>{e.preventDefault();if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();PEND=true;
 const grp=g.dataset.grip==="g",el=g.closest(grp?".tr-g":".tr-c"),root=g.closest(".tr");
 const fold=v=>{const y=g.getBoundingClientRect().top;root.classList.toggle(grp?"foldg":"foldc",v);scrollBy(0,g.getBoundingClientRect().top-y)};el.classList.add("drag");fold(true);
 let x=e.clientX,y=e.clientY,moved=false,raf=0;
 const move=()=>{const at=document.elementFromPoint(x,y);if(!at)return;if(grp){const o=at.closest(".tr-g");if(o&&o!==el){const r=o.getBoundingClientRect();if(y>r.top+r.height/2)o.after(el);else o.before(el)}return}
  const c=at.closest(".tr-c"),G=at.closest(".tr-g");if(c&&c!==el){const r=c.getBoundingClientRect(),one=r.width>c.parentNode.clientWidth*.7;if(one?y>r.top+r.height/2:x>r.left+r.width/2)c.after(el);else c.before(el)}else if(G&&!G.contains(el))G.querySelector(".tr-grid").append(el)};
 const tick=()=>{const d=y<80?-14:y>innerHeight-120?14:0;if(d){scrollBy(0,d);move()}raf=requestAnimationFrame(tick)};raf=requestAnimationFrame(tick);
 const mv=v=>{x=v.clientX;y=v.clientY;moved=true;move()};
 const up=()=>{cancelAnimationFrame(raf);removeEventListener("pointermove",mv);removeEventListener("pointerup",up);removeEventListener("pointercancel",up);el.classList.remove("drag");fold(false);const top=g.getBoundingClientRect().top+scrollY;PEND=false;
  if(moved){const o=load(),sh=SHELF(),slots=(L,ids)=>{const by=new Map(L.map(i=>[i.id,i]));let k=0;return L.map(i=>ids.includes(i.id)?by.get(ids[k++]):i)};
   if(grp){const ids=[...root.querySelectorAll(".tr-g")].map(n=>n.dataset.g);if(sh)o.folders=slots(o.folders,ids);else o.secs=slots(o.secs,ids)}
   else{const L=sh?o.shelf:o.items,it=L.find(i=>i.id===el.dataset.i);it[sh?"f":"s"]=el.closest(".tr-g").dataset.g;const N=slots(L,[...root.querySelectorAll(".tr-c")].map(n=>n.dataset.i));if(sh)o.shelf=N;else o.items=N}
   save(o)}redraw();if(moved)scrollTo(0,top-innerHeight/3)};
 addEventListener("pointermove",mv);addEventListener("pointerup",up);addEventListener("pointercancel",up)}))}

window.addEventListener("hashchange",()=>{if(!SHELF()){ORG=ADDING=false}});
window.YCH_TRAIN={load,save,page,redraw,has,show:()=>has()||ADMIN(),admin:ADMIN};
let was=EDITING()+"|"+ADMIN();new MutationObserver(()=>{const n=EDITING()+"|"+ADMIN();if(n!==was){was=n;redraw()}}).observe(document.documentElement,{attributes:true,attributeFilter:["class"]});
const st=document.createElement("style");st.textContent=`
.tr .sup-tabs{margin-top:18px}.tr-g{margin:22px 0}.tr-gh{display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center}.tr-gh .lsec{margin:0}.tr-gh>span:not(.shop-grip){font-weight:800;opacity:.8}.tr-g>p{margin:6px 0 0}
.tr-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,290px),1fr));gap:14px;margin-top:12px;align-items:start}.tr-none{grid-column:1/-1;margin:0;border:2px dashed #8889;border-radius:14px;padding:16px}
.tr-c{border:2px solid var(--line,#13201f);border-radius:14px;background:var(--card,#fff);padding:12px 14px;display:flex;flex-direction:column;gap:8px;min-width:0}.tr-c h4{margin:0;font-size:19px;line-height:1.25;overflow-wrap:anywhere;white-space:pre-line}.tr-c p{margin:0;font-size:16px;white-space:pre-line;overflow-wrap:anywhere}.tr-c .row{gap:8px;flex-wrap:wrap}
.tr-c.drag,.tr-g.drag{opacity:.55;outline:4px solid #ffd60a}.foldg .tr-g>:not(.tr-gh){display:none}.foldg .tr-g{margin:8px 0;padding:8px;border:2px solid #8889;border-radius:12px}.foldc .tr-c>:not(.tr-ch):not(h4){display:none}
.tr-ch{display:flex;flex-wrap:wrap;gap:6px;align-items:center}.tr-ch small{font-weight:800;font-size:13px;opacity:.8}.tr-tags{display:flex;flex-wrap:wrap;gap:6px}.tr-tags button{border:1.5px solid #8889;background:none;color:inherit;border-radius:999px;font:700 14px Nunito,system-ui,sans-serif;padding:4px 12px;min-height:32px;cursor:pointer}.tr-ch select{width:auto!important;flex:0 1 auto}
.tr-v{position:relative;display:block;width:100%;aspect-ratio:16/9;border:0;border-radius:10px;overflow:hidden;background:#13201f;padding:0;cursor:pointer}.tr-v img,.tr-v iframe{width:100%;height:100%;object-fit:cover;border:0;display:block}.tr-pic{cursor:default;background:#fff;border:2px solid var(--line,#13201f)}.tr-pic img{object-fit:contain}.tr-v svg{position:absolute;inset:0;margin:auto}
.tr a.btn{text-decoration:none;display:inline-flex;align-items:center}.tr-a{border:0;background:none;color:inherit;font:inherit;text-decoration:underline;cursor:pointer;padding:4px}
.tr .shop-ed{display:block}.tr .shop-ed:empty::before{content:attr(data-ph);opacity:.65}.tr-mv{display:flex;flex-wrap:wrap;gap:8px}.tr-mv label{flex:1 1 100%;min-width:0}.tr-bar[hidden]{display:none}.tr .sup-nl{margin:0}
.tr-tg summary{cursor:pointer;font-weight:800;min-height:32px;padding:4px 0}.tr-tg em{margin:2px 4px 2px 0}.tr-tl{border:2px solid var(--line,#13201f);border-radius:10px;padding:8px 10px;max-height:230px;overflow:auto}.tr-tl label{display:flex;gap:8px;align-items:center;min-height:36px;font-weight:700}.tr-tl input[type=checkbox]{width:20px;height:20px;flex:none}
.tr-bk{flex-wrap:wrap;gap:8px;margin:12px 0}.tr-pl{display:grid;grid-template-columns:minmax(0,1fr) auto}.tr-p{display:flex;gap:12px;align-items:flex-start;padding:10px 6px;border-bottom:1px solid #8889;cursor:pointer}.tr-p.on{background:light-dark(#fff7c2,#33301a)}.tr-p input{width:24px;height:24px;flex:none;margin-top:2px}.tr .tr-p>span{font-size:16px;margin:0}.tr-p b{font-size:17px}.tr-p small{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-weight:600;font-size:14px;opacity:.85;margin:2px 0 4px}
.tr-look{display:grid;place-items:center;min-width:64px;border-bottom:1px solid #8889;font-weight:800;color:light-dark(#0b5c97,#9fd4ff)}
.tr-bar{position:sticky;bottom:62px;display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;background:#13201f;color:#fff;border-radius:14px;padding:10px 16px;margin-top:14px;z-index:5}.tr-bar b{flex:1 1 140px}.tr-bar label{flex:0 1 240px;margin:0}.tr-bar .btn[disabled]{opacity:.5}html.pe-on .tr-bar{bottom:84px}.tr-bar .tr-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}`;
document.head.appendChild(st);
if(/^#training/.test(location.hash))redraw();
})();
