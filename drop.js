/* ycarehub Drop and sort (Dec 21 2026).  #drop = admin only: load or drop anything, sort it later.
   - Every item is a card with a cover picture and a short description, made from the file or link itself.
   - Nothing on this page goes in this public repo. It saves on this device (IndexedDB) and, once connected,
     to a private Google Sheet and Drive folder through apps-script/drop/Code.gs, so every device matches.
   - Pulled Drive and Dropbox files stay where they are; the card is a link to them. */
(function(){
"use strict";
const $=(s,r)=>(r||document).querySelector(s),$$=(s,r)=>[...(r||document).querySelectorAll(s)];
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const YE=()=>window.YCH_EDIT||{},ADMIN=()=>!!(YE().isAdmin&&YE().isAdmin()),HERE=()=>/^#drop$/.test(location.hash);
let UN=0;const uid=()=>"i"+Date.now().toString(36)+(UN++).toString(36)+Math.random().toString(36).slice(2,6);
/* not "ych-": those settings are copied to director profiles, and the key must stay on this device */
const LS={get(k){try{return localStorage.getItem("ychdrop-"+k)||""}catch(e){return ""}},set(k,v){try{v?localStorage.setItem("ychdrop-"+k,v):localStorage.removeItem("ychdrop-"+k)}catch(e){}}};
const API=()=>LS.get("api")||(window.YCH_DROP_CFG||{}).api||"",KEY=()=>LS.get("key"),ON=()=>!!(API()&&KEY()),DBX=()=>LS.get("dbx");
const GRIP='<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.8"/><circle cx="15" cy="6" r="1.8"/><circle cx="9" cy="12" r="1.8"/><circle cx="15" cy="12" r="1.8"/><circle cx="9" cy="18" r="1.8"/><circle cx="15" cy="18" r="1.8"/></svg>';
const COL={Picture:"#1d8a5b",PDF:"#c0392b",Document:"#027dc7",Slideshow:"#c76a02",Spreadsheet:"#2e7d32",Video:"#8b238f",Audio:"#6a4fb3",Link:"#0d6f8a",Note:"#8a6d00",File:"#4d5a68"};
const KINDS=Object.keys(COL),FROM={file:"Loaded",drive:"Google Drive",dropbox:"Dropbox",link:"Link",note:"Note"};
const web=u=>{u=String(u||"").trim();if(!u||/\s/.test(u))return "";try{const x=new URL(/^https?:/i.test(u)?u:"https://"+u);if(!/^https?:$/.test(x.protocol)||!/\.[a-z]{2,}$/i.test(x.hostname))return "";return window.YCH_VIDEO?window.YCH_VIDEO.fix(x.href):x.href}catch(e){return ""}};
const ytId=u=>{const m=/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/.exec(u||"");return m?m[1]:""};
const kindOf=(name,mime)=>{const n=String(name||"").toLowerCase(),m=mime||"";
 if(/^image\//.test(m)||/\.(png|jpe?g|gif|webp|svg|heic|heif|avif|bmp)$/.test(n))return "Picture";if(/pdf/.test(m)||/\.pdf$/.test(n))return "PDF";
 if(/presentation|powerpoint/.test(m)||/\.(pptx?|key)$/.test(n))return "Slideshow";if(/spreadsheet|excel|csv/.test(m)||/\.(xlsx?|csv|numbers)$/.test(n))return "Spreadsheet";
 if(/^video\//.test(m)||/\.(mp4|mov|m4v|webm)$/.test(n))return "Video";if(/^audio\//.test(m)||/\.(mp3|m4a|wav|ogg)$/.test(n))return "Audio";
 if(/document|msword|rtf|^text\//.test(m)||/\.(docx?|txt|md|rtf|pages|html?)$/.test(n))return "Document";return "File"};
const linkKind=u=>ytId(u)||/vimeo\.com|tiktok\.com/i.test(u)?"Video":/docs\.google\.com\/presentation|canva\.com/i.test(u)?"Slideshow":/docs\.google\.com\/spreadsheets/i.test(u)?"Spreadsheet":/docs\.google\.com\/document/i.test(u)?"Document":(k=>k==="File"||k==="Document"?"Link":k)(kindOf(u.split(/[?#]/)[0]));
const size=n=>!n?"":n<1e6?Math.max(1,Math.round(n/1e3))+" KB":(n/1e6).toFixed(n<1e7?1:0)+" MB";
const dur=s=>{s=Math.round(s);if(!isFinite(s)||s<1)return "";if(s<60)return s+" sec";const m=Math.round(s/60),h=Math.floor(m/60);return h?h+" hr"+(m%60?" "+m%60+" min":""):m+" min"};
const tidy=s=>String(s||"").replace(/\.(?=\w*[a-z])\w{2,5}$/i,"").replace(/[_]+/g," ").trim()||"Untitled";
const short=(s,n)=>{s=String(s||"").replace(/\s+/g," ").trim();if(s.length<=n)return s;const c=s.slice(0,n),i=c.lastIndexOf(" ");return (i>n*.6?c.slice(0,i):c).replace(/[,;:. ]+$/,"")+"..."};

/* ---------- saved on this device ---------- */
let DBP;const db=()=>DBP||(DBP=new Promise((ok,no)=>{const r=indexedDB.open("ychdrop",1);r.onupgradeneeded=()=>{["items","files"].forEach(n=>r.result.createObjectStore(n))};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)}));
const tx=async(st,mode,fn)=>{const d=await db();return new Promise((ok,no)=>{const t=d.transaction(st,mode),q=fn(t.objectStore(st));t.oncomplete=()=>ok(q&&q.result);t.onerror=t.onabort=()=>no(t.error)})};
const put=(s,k,v)=>tx(s,"readwrite",o=>o.put(v,k)),get=(s,k)=>tx(s,"readonly",o=>o.get(k)),drop=(s,k)=>tx(s,"readwrite",o=>o.delete(k)),all=s=>tx(s,"readonly",o=>o.getAll());
let I=new Map(),META={id:"_meta",folders:[{id:"f1",t:"For themes"},{id:"f2",t:"For training"}],tags:[],up:0},READY=null;
function boot(){return READY||(READY=(async()=>{for(const x of await all("items")){if(x.id==="_meta")META=x;else if(x.del&&!x.dirty){drop("files",x.id);drop("items",x.id)}else I.set(x.id,x)}
 if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});})().catch(()=>{toast("This browser isn't letting the page save. Try a regular window, not a private one.")}))}
const keep=x=>{x.up=Date.now();x.dirty=1;if(x.id!=="_meta")I.set(x.id,x);const p=put("items",x.id,x).catch(()=>toast("This device is out of room. Connect Google Drive or delete a few things."));pushSoon();return p};
const live=()=>[...I.values()].filter(x=>!x.del).sort((a,b)=>a.o-b.o);
const folderOf=x=>META.folders.some(f=>f.id===x.f)?x.f:"";

/* ---------- Google Sheet and Drive, once connected ---------- */
async function call(action,o,cfg){const r=await fetch((cfg||{}).api||API(),{method:"POST",body:JSON.stringify(Object.assign({action,key:(cfg||{}).key||KEY()},o||{}))});const j=await r.json();if(!j.ok)throw new Error(j.error||"That didn't work.");return j}
let PT,BUSY=false,ERR="";const pushSoon=()=>{if(ON()){clearTimeout(PT);PT=setTimeout(sync,1500)}};
const b64=f=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(",").pop());r.onerror=()=>no(r.error);r.readAsDataURL(f)});
const BIG=25e6;
async function sync(){if(!ON()||BUSY||!ADMIN())return;BUSY=true;ERR="";status();let ch=false;
 try{
  for(let n=0;n<50;n++){const j=await call("load",{since:+LS.get("since")||0});for(const x of j.items){if(x.id==="_meta"){if(x.up>META.up){META=x;await put("items","_meta",x);ch=true}continue}const m=I.get(x.id);if(!m||x.up>m.up){if(m&&m.d!==undefined&&typing())await quiet();I.set(x.id,x);await put("items",x.id,x);ch=true}}LS.set("since",String(j.now));if(!j.more)break}
  for(const x of live())if(x.hold&&!x.fid){const f=await get("files",x.id);if(!f||f.size>BIG)continue;const u=await call("upload",{name:x.name||x.t,mime:x.mime,data:await b64(f)});const y=I.get(x.id);Object.assign(y,{fid:u.fid,url:u.url,own:1,hold:0});await keep(y);await drop("files",x.id);ch=true}
  const names={"":"To sort"};META.folders.forEach(f=>names[f.id]=f.t);
  const D=[...I.values()].filter(x=>x.dirty);if(META.dirty)D.push(META);
  for(let i=0;i<D.length;i+=20){const L=D.slice(i,i+20),was=L.map(x=>x.up);await call("save",{names,items:L.map(x=>{const c=Object.assign({},x);delete c.dirty;return c})});for(let k=0;k<L.length;k++){const x=L[k].id==="_meta"?META:I.get(L[k].id);if(x&&x.up===was[k]){delete x.dirty;await put("items",x.id,x)}}}
 }catch(e){ERR=/fetch|JSON|token/i.test(e.message)?"Couldn't reach Google just now. It's saved here and will try again.":e.message}
 BUSY=false;status();if(ch)later();enrichAll();if([...I.values()].some(x=>x.dirty))pushSoon2()}
const pushSoon2=()=>{clearTimeout(PT);PT=setTimeout(sync,ERR?60000:2500)};
const quiet=()=>new Promise(r=>{const t=setInterval(()=>{if(!typing()){clearInterval(t);r()}},400)});

/* ---------- covers and descriptions ---------- */
const lib={};const load1=u=>lib[u]||(lib[u]=new Promise((ok,no)=>{const s=document.createElement("script");s.src=u;s.onload=ok;s.onerror=()=>{delete lib[u];no(new Error(u))};document.head.appendChild(s)}));
const CDN="https://cdnjs.cloudflare.com/ajax/libs/";
/* small enough for one cell of the sheet */
function shrink(src,w,h){if(!w||!h)return "";for(const W of [640,480,360,240]){const c=document.createElement("canvas"),k=Math.min(1,W/w);c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.min(Math.round(h*k),Math.round(c.width*1.6)));const g=c.getContext("2d");g.fillStyle="#fff";g.fillRect(0,0,c.width,c.height);g.drawImage(src,0,0,c.width,h*k);for(const q of [.8,.65,.5]){const u=c.toDataURL("image/jpeg",q);if(u.length<48000)return u}}return ""}
const img=u=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error("picture"));i.src=u});
async function coverFrom(blobOrUrl){const u=typeof blobOrUrl==="string"?blobOrUrl:URL.createObjectURL(blobOrUrl);try{const i=await img(u);return {c:shrink(i,i.naturalWidth||640,i.naturalHeight||480),w:i.naturalWidth,h:i.naturalHeight}}finally{if(u!==blobOrUrl)URL.revokeObjectURL(u)}}
/* a preview that is all one color says nothing, so the words are shown instead */
async function blank(b){const i=await createImageBitmap(b),c=document.createElement("canvas");c.width=c.height=24;const g=c.getContext("2d");g.drawImage(i,0,0,24,24);const d=g.getImageData(0,0,24,24).data;let lo=255,hi=0;for(let k=0;k<d.length;k+=4){const v=(d[k]+d[k+1]+d[k+2])/3;lo=Math.min(lo,v);hi=Math.max(hi,v)}return hi-lo<12}
const xml=s=>new DOMParser().parseFromString(s,"application/xml");
const within=(p,ms)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(new Error("slow")),ms))]);
async function readFile(f,k){const o={},n=f.name.toLowerCase();
 if(k==="Picture"){const r=await coverFrom(f);o.cover=r.c;o.d=r.w?`Picture, ${r.w} by ${r.h}`:"Picture"}
 else if(k==="PDF"){await load1(CDN+"pdf.js/3.11.174/pdf.min.js");const P=window.pdfjsLib;P.GlobalWorkerOptions.workerSrc=CDN+"pdf.js/3.11.174/pdf.worker.min.js";
  const d=await P.getDocument({data:await f.arrayBuffer(),isEvalSupported:false}).promise,p=await d.getPage(1),v0=p.getViewport({scale:1}),v=p.getViewport({scale:900/v0.width}),c=document.createElement("canvas");c.width=v.width;c.height=v.height;await p.render({canvasContext:c.getContext("2d"),viewport:v}).promise;o.cover=shrink(c,c.width,c.height);
  o.x=(await p.getTextContent()).items.map(t=>t.str+(t.hasEOL?"\n":"")).join("");o.n=d.numPages+(d.numPages===1?" page":" pages");d.destroy()}
 else if(k==="Video"||k==="Audio"){const u=URL.createObjectURL(f),v=document.createElement(k.toLowerCase());v.muted=true;v.playsInline=true;v.preload="auto";v.src=u;
  try{await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=no});o.d=[k,dur(v.duration)].filter(Boolean).join(", ");if(k==="Video"){await new Promise(r=>{v.onseeked=r;v.currentTime=Math.min(1,(v.duration||2)/2)});o.cover=shrink(v,v.videoWidth,v.videoHeight)}}finally{v.removeAttribute("src");URL.revokeObjectURL(u)}}
 else if(/\.(docx|pptx|xlsx)$/.test(n)){await load1(CDN+"jszip/3.10.1/jszip.min.js");const z=await window.JSZip.loadAsync(f),rd=async p=>z.file(p)?xml(await z.file(p).async("string")):null;
  const lines=(D,P)=>D?[...D.getElementsByTagName(P)].map(p=>[...p.getElementsByTagName("*")].filter(e=>e.localName==="t").map(e=>e.textContent).join("")).filter(s=>s.trim()).slice(0,40).join("\n"):"";
  if(/docx$/.test(n))o.x=lines(await rd("word/document.xml"),"w:p");
  else if(/pptx$/.test(n)){o.x=lines(await rd("ppt/slides/slide1.xml"),"a:p");const c=Object.keys(z.files).filter(p=>/^ppt\/slides\/slide\d+\.xml$/.test(p)).length;o.n=c+(c===1?" slide":" slides")}
  else o.x=lines(await rd("xl/sharedStrings.xml"),"si");
  const th=Object.keys(z.files).find(p=>/^docProps\/thumbnail\.(jpe?g|png)$/i.test(p));if(th&&!/docx$/.test(n)){const b=await z.file(th).async("blob");if(!(await blank(b)))o.cover=(await coverFrom(b)).c}}
 else if(/^text\//.test(f.type)||/\.(txt|md|csv|html?|rtf|json)$/.test(n)){let t=await f.slice(0,60000).text();if(/\.html?$/.test(n)){const D=new DOMParser().parseFromString(t,"text/html");D.querySelectorAll("script,style").forEach(e=>e.remove());t=D.body.textContent}if(!/\.rtf$/.test(n))o.x=t}
 return o}
const describe=(k,o,x)=>{const t=short(o.x,130);return o.d?o.d:t?(o.n?o.n+". ":"")+t:[k==="File"?"File":k,o.n,size(x.size)].filter(Boolean).join(", ")};
const excerpt=s=>String(s||"").replace(/\r/g,"").replace(/[ \t]+/g," ").replace(/\n\s*\n+/g,"\n").trim().slice(0,420);

/* links and pulled files get theirs in the background; what you typed yourself is never replaced */
const WAIT=new Set();
async function enrich(id){const x=I.get(id);if(!x||!x.need||WAIT.has(id))return;WAIT.add(id);
 const set=o=>{const y=I.get(id);if(!y||y.del)return;if(o.t&&y.auto&&y.auto.t===y.t){y.t=y.auto.t=short(o.t,140)}if(o.d&&y.auto&&y.auto.d===y.d)y.d=y.auto.d=short(o.d,190);if(o.cover&&!y.cover)y.cover=o.cover;if(o.x)y.x=excerpt(o.x);if(o.done)delete y.need;keep(y);later()};
 try{const y=ytId(x.url);
  if(y){let t="",a="";try{const j=await (await fetch("https://www.youtube.com/oembed?format=json&url="+encodeURIComponent("https://www.youtube.com/watch?v="+y))).json();t=j.title;a=j.author_name}catch(e){}set({t,d:a?"YouTube video by "+a:"YouTube video",cover:"https://i.ytimg.com/vi/"+y+"/hqdefault.jpg",done:1})}
  else if(x.src==="dropbox"&&x.thumb){let c="";const u=x.thumb.replace(/bounding_box=\d+/,"bounding_box=800");try{c=(await coverFrom(await (await fetch(u)).blob())).c}catch(e){if(ON()){const j=await call("peek",{url:u,img:1});if(j.cover)c=(await coverFrom(j.cover)).c}}if(c||ON())set({cover:c||x.thumb,done:1})}
  else if(ON()){const g=x.gid||(/(?:docs|drive)\.google\.com\/.*\/d\/([\w-]{20,})|drive\.google\.com\/open\?id=([\w-]{20,})/.exec(x.url)||[]).slice(1).find(Boolean);let j={};
   if(g){try{j=await call("about",{id:g})}catch(e){j=await call("peek",{url:x.url})}}else j=await call("peek",{url:x.url});
   let c="";if(j.cover)try{c=(await coverFrom(j.cover)).c}catch(e){}
   set({t:g?"":j.t,d:j.d||short(j.x,150),x:j.x,cover:c,done:1})}
 }catch(e){x.tries=(x.tries||0)+1;if(x.tries>2)set({done:1})}finally{WAIT.delete(id)}}
let RUN=false;async function enrichAll(){if(RUN)return;RUN=true;try{for(const x of live())if(x.need&&(ON()||ytId(x.url)||x.thumb))await enrich(x.id)}finally{RUN=false}}

/* ---------- adding ---------- */
let TOF=null;const target=()=>TOF!==null?TOF:VIEW==="*"?"":VIEW;
const base=o=>Object.assign({id:uid(),t:"",d:"",k:"File",url:"",src:"file",f:target(),tags:[],o:-Date.now()-UN,at:Date.now(),cover:""},o);
const gidOf=u=>{const m=/(?:docs|drive)\.google\.com\/.*\/(?:d|folders)\/([\w-]{15,})|(?:docs|drive)\.google\.com\/.*[?&]id=([\w-]{15,})/.exec(u||"");return m?m[1]||m[2]:""};
const dupe=u=>{const g=gidOf(u);return u&&live().find(x=>x.url===u||(g&&(x.gid===g||gidOf(x.url)===g)))};
/* things copied in Drive (Cmd+C) come with their names; so do links copied from a page */
function copied(html,txt){if(!html)return null;const L=[...new DOMParser().parseFromString(html,"text/html").querySelectorAll("a[href]")].map(a=>({u:web(a.getAttribute("href")),t:a.textContent.trim()})).filter(x=>x.u);if(!L.length)return null;
 const T=String(txt||"").trim(),flat=v=>v.replace(/\s+/g,"");return T.split(/\s+/).every(web)||flat(T)===flat(L.map(x=>x.t).join(""))?L:null}
function addCopied(html,txt){const L=copied(html,txt);if(!L)return addText(txt);let n=0,d=0;for(const x of L){const v=addLink(x.u,x.t&&!web(x.t)?short(x.t,140):"");v>0?n++:v<0&&d++}Q="";const q=$("[data-q]");if(q)q.value="";redraw();toast(n?(n===1?"Added.":n+" added.")+(d?` ${d} already here.`:""):"Already here.");enrichAll()}
async function addFiles(L){L=[...L].filter(f=>f&&f.name!==".DS_Store");if(!L.length)return;let big=0;const made=[];
 for(const it of L){const f=it.file||it,k=kindOf(f.name,f.type),x=base({t:tidy(f.name),name:f.name,mime:f.type,size:f.size,k,hold:1,d:"Making the cover..."});if(it.f!==undefined)x.f=it.f;
  try{await put("files",x.id,f)}catch(e){toast(`There wasn't room on this device for "${short(f.name,40)}".`);continue}
  if(f.size>BIG)big++;I.set(x.id,x);made.push([x,f])}
 redraw();toast(made.length===1?"Loaded.":made.length+" files loaded.");
 for(const [x,f] of made){let o={};try{o=await within(readFile(f,x.k),45000)}catch(e){}const y=I.get(x.id);if(!y||y.del)continue;y.cover=y.cover||o.cover||"";y.x=excerpt(o.x);if(y.d==="Making the cover...")y.d=describe(x.k,o,x);await keep(y);later()}
 if(big&&ON())toast(big===1?"One file is over 25 MB, so it stays on this device only.":big+" files are over 25 MB, so they stay on this device only.")}
const fileIn=u=>{try{const p=new URL(u);return p.searchParams.get("preview")||decodeURIComponent(p.pathname.split("/").filter(Boolean).pop()||"").replace(/\+/g," ")}catch(e){return ""}};
function linkName(u){const p=new URL(u),g=/docs\.google\.com\/(\w+)|(drive\.google)|(canva\.com)|(dropbox\.com)/.exec(u);if(g&&!g[4])return g[3]?"Canva design":({document:"Google Doc",presentation:"Google Slides",spreadsheets:"Google Sheet",forms:"Google Form"})[g[1]]||"Google Drive file";
 let l="";try{l=decodeURIComponent(p.pathname.split("/").filter(Boolean).pop()||"")}catch(e){}return g?tidy(fileIn(u))||"Dropbox file":p.hostname.replace(/^www\./,"")+(l?": "+tidy(l).replace(/-+/g," ").slice(0,70):"")}
function addLink(u,name){const w=web(u);if(!w)return 0;if(dupe(w))return -1;const t0=name||fileIn(w),t=name||linkName(w),from=/(^|\.)dropbox\.com$/.test(new URL(w).hostname)?"dropbox":/(docs|drive)\.google\.com/.test(w)?"drive":"link",d=from==="link"?new URL(w).hostname.replace(/^www\./,""):FROM[from];
 let k=linkKind(w);if((k==="Link"||k==="File")&&from!=="link")k=/\/folders\/|\/(home|scl\/fo)\/[^?]*$/.test(w)?"File":kindOf(t0);const x=base({t:from==="link"?t:tidy(t),d:from==="link"?d:({Document:"Document",Slideshow:"Slideshow",Spreadsheet:"Spreadsheet",PDF:"PDF",Picture:"Picture",Video:"Video",Audio:"Audio"}[k]||"File")+" in "+FROM[from],gid:gidOf(w),url:w,src:from,k,need:1,auto:{t:name?"":t,d}});x.auto.d=x.d;keep(x);return 1}
function addText(s){const L=String(s||"").split(/\n+/).map(x=>x.trim()).filter(Boolean);if(!L.length)return;const urls=L.filter(web);let n=0,d=0;
 if(urls.length===L.length||urls.length>1)L.forEach(l=>{if(web(l)){const r=addLink(l);r>0?n++:r<0&&d++}else{keep(base({t:short(l,140),d:l.length>140?l:"",k:"Note",src:"note",x:l}));n++}});
 else if(urls.length===1&&L.length===2){const u=urls[0],r=addLink(u,L.find(l=>l!==u));r>0?n++:d++}
 else{const t=L[0];keep(base({t:short(t,90),d:L.length>1||t.length>90?s.trim().slice(0,8000):"",k:"Note",src:"note",x:excerpt(s)}));n++}
 redraw();toast(n?(n===1?"Added.":n+" things added.")+(d?` ${d} already here.`:""):"That's already here.");enrichAll()}
async function fromDrop(dt){const ents=[...(dt.items||[])].filter(i=>i.kind==="file").map(i=>i.webkitGetAsEntry&&i.webkitGetAsEntry()).filter(Boolean),files=[...dt.files],uri=dt.getData("text/uri-list"),html=dt.getData("text/html"),txt=dt.getData("text/plain");
 if(ents.some(e=>e.isDirectory)){const out=[];const walk=async(e,f)=>{if(out.length>=300)return;if(e.isFile)out.push({file:await new Promise((a,b)=>e.file(a,b)),f});else{const r=e.createReader();for(;;){const L=await new Promise((a,b)=>r.readEntries(a,b));if(!L.length)break;for(const c of L)await walk(c,f)}}};
  for(const e of ents){let f=target();if(e.isDirectory){let g=META.folders.find(x=>x.t.toLowerCase()===e.name.toLowerCase());if(!g){g={id:"f"+uid(),t:e.name};META.folders.push(g);keep(META)}f=g.id}await walk(e,f)}
  return addFiles(out.filter(x=>!/^\./.test(x.file.name)))}
 if(files.length)return addFiles(files);
 if(uri){let nm="";if(html){const D=new DOMParser().parseFromString(html,"text/html"),a=D.querySelector("a");nm=a?a.textContent.trim():""}const L=uri.split(/\r?\n/).filter(l=>l&&l[0]!=="#");const C=copied(html,txt);if(C&&C.length>1)return addCopied(html,txt);if(L.length===1&&nm&&!web(nm)){const r=addLink(L[0],short(nm,140));redraw();toast(r>0?"Added.":r<0?"That's already here.":"That couldn't be added.");enrichAll()}else addText(L.join("\n"));return}
 if(txt)addText(txt)}

/* ---------- Dropbox and Drive pickers ---------- */
let FIND="",FWIN="";const MAC=/Mac|iPhone|iPad/.test(navigator.platform||""),CK=MAC?"Cmd":"Ctrl";
/* no setup: opens your own Drive or Dropbox, already searched, in a window beside this one */
function find(w){const q=($("[data-find]")||{value:""}).value.trim();FIND=q;FWIN=w;const e=encodeURIComponent(q),u=w==="drive"?(q?"https://drive.google.com/drive/search?q="+e:"https://drive.google.com/drive/recent"):(q?"https://www.dropbox.com/search/personal?query="+e:"https://www.dropbox.com/recents");
 const W=Math.min(980,Math.round(screen.availWidth*.6)),win=innerWidth>800?window.open(u,"dzfind",`popup,width=${W},height=${screen.availHeight-80},left=${(screen.availLeft||0)+screen.availWidth-W},top=${screen.availTop||0}`):window.open(u,"_blank");
 if(!win)toast("Your browser stopped the window. Allow pop-ups for this site, then try again.");how()}
function how(){const h=$("#dz-how");if(!h)return;h.hidden=!FWIN;if(!FWIN)return;const k=t=>`<kbd>${t}</kbd>`,row=(t,on)=>`<i class="${on?"on":""}">${t}</i>`;
 h.innerHTML=`<ol><li><b>${FWIN==="drive"?"Click the file":"Point at the file"}</b><span class="dz-pic">${row("Snack ideas",1)}${row("Field day",FWIN==="drive")}${row("Budget")}</span><small>${FWIN==="drive"?`For more than one, hold ${CK} while you click.`:"Do one file at a time."}</small></li><li><b>${FWIN==="drive"?"Copy":"Click Copy link"}</b><span class="dz-pic mid">${FWIN==="drive"?k(CK)+k("C"):'<u>Copy link</u>'}</span><small>${FWIN==="drive"?'Drive says "copied to clipboard".':"It makes a link that anyone who has it can open."}</small></li><li><b>Come back here and add</b><span class="dz-pic mid"><button type="button" class="btn" data-d="pasteit">Add what I copied</button></span><small>Or press ${CK} and V.</small></li></ol><button type="button" class="tr-a" data-d="howx">Hide these steps</button>`}
async function pasteIt(){try{let h="",t="";if(navigator.clipboard.read){for(const i of await navigator.clipboard.read()){if(i.types.includes("text/html"))h=await (await i.getType("text/html")).text();if(i.types.includes("text/plain"))t=await (await i.getType("text/plain")).text();const p=i.types.find(y=>/^image\//.test(y));if(p&&!t)return addFiles([new File([await i.getType(p)],"Pasted picture.png",{type:p})])}}else t=await navigator.clipboard.readText();if(!t.trim())return toast("Nothing is copied yet.");addCopied(h,t)}catch(e){toast(`Press ${CK} and V instead. Your browser didn't let the button read what you copied.`)}}
async function dropbox(){if(!DBX())return find("dropbox");
 if(!window.Dropbox){await new Promise((ok,no)=>{const s=document.createElement("script");s.id="dropboxjs";s.dataset.appKey=DBX();s.src="https://www.dropbox.com/static/api/2/dropins.js";s.onload=ok;s.onerror=no;document.head.appendChild(s)}).catch(()=>{});if(!window.Dropbox)return toast("Dropbox didn't open. Check your internet, or an ad blocker may be stopping it.")}
 window.Dropbox.choose({multiselect:true,folderselect:true,linkType:"preview",success:L=>{let n=0,d=0;L.forEach(f=>{if(dupe(f.link))return d++;const k=f.isDir?"File":kindOf(f.name),desc=(f.isDir?"Dropbox folder":[k==="File"?"Dropbox file":k,size(f.bytes)].filter(Boolean).join(", "));keep(base({t:f.isDir?f.name:tidy(f.name),d:desc,url:f.link,src:"dropbox",k,size:f.bytes||0,thumb:f.thumbnailLink||"",need:f.thumbnailLink||ON()?1:0,auto:{t:"",d:""}}));n++});redraw();toast((n===1?"Added from Dropbox.":n+" added from Dropbox.")+(d?` ${d} already here.`:""));enrichAll()}})}
let DV=null;
function drive(){if(!ON())return find("drive");DV={q:"",path:[],files:[],folders:[],next:"",pick:new Map(),busy:false,err:""};modal("Pull from Google Drive",'<div id="dp"></div>',"wide");driveGo()}
let DN=0;async function driveGo(more){const n=++DN;if(!more){DV.files=[];DV.folders=[];DV.next=""}DV.busy=true;DV.err="";driveDraw();try{const at=DV.path[DV.path.length-1],j=await call("drive",{q:DV.q,parent:DV.q?"":at?at.id:"",next:more?DV.next:""});if(n!==DN||!DV)return;DV.files=DV.files.concat(j.files);if(!more)DV.folders=j.folders;DV.next=j.next}catch(e){if(n!==DN||!DV)return;DV.err=e.message}DV.busy=false;driveDraw()}
function driveDraw(){const b=$("#dp");if(!b||!DV)return;if(!$("#dp-list",b)){b.innerHTML=`<form class="dz-find" data-dq><label><span>Search your Drive</span><input type="search" name="q" placeholder="A file name or words inside it"></label><button class="btn">Search</button></form><div class="row dz-path" id="dp-path"></div><div id="dp-list"></div><div class="dz-foot" id="dp-foot"></div>`}
 $("#dp-path").innerHTML=`<button type="button" class="chipb${!DV.path.length&&!DV.q?" on":""}" data-d="dvrecent">Last 30 days</button><button type="button" class="chipb${DV.path.length===1&&!DV.q?" on":""}" data-d="dvroot">My Drive</button>${DV.q?"":DV.path.slice(1).map((p,i)=>`<button type="button" class="chipb${i===DV.path.length-2?" on":""}" data-d="dvup" data-v="${i+1}">${esc(p.t)}</button>`).join("")}`;
 const inDrop=f=>live().some(x=>x.gid===f.id||x.fid===f.id||x.url===f.url);
 $("#dp-list").innerHTML=(DV.folders.length?`<div class="dz-dirs">${DV.folders.map(f=>`<button type="button" data-d="dvdir" data-v="${esc(f.id)}">${esc(f.t)}</button>`).join("")}</div>`:"")+`<div class="dz-dg">${DV.files.map(f=>{const k=kindOf(f.t,f.mime),on=DV.pick.has(f.id),h=inDrop(f);return `<label class="dz-df${on?" on":""}"><span class="dz-cv" style="--k:${COL[k]}">${paper({k,t:f.t,x:""})}<img src="https://drive.google.com/thumbnail?id=${esc(f.id)}&sz=w320" alt="" loading="lazy" onerror="this.remove()"></span><span><input type="checkbox" data-dvp="${esc(f.id)}"${on?" checked":""}${h?" disabled":""}><b>${esc(f.t)}</b></span>${h?"<small>Already here</small>":""}</label>`}).join("")}</div>`+(DV.err?`<p class="lede">${esc(DV.err)}</p>`:DV.busy?`<p class="lede" role="status">Looking in your Drive...</p>`:!DV.files.length&&!DV.folders.length?`<p class="lede">Nothing found.</p>`:"")+(DV.next&&!DV.busy?`<button type="button" class="btn ghost" data-d="dvmore">Show more</button>`:"");driveFoot()}
const driveFoot=()=>{const n=DV.pick.size,f=$("#dp-foot");if(f)f.innerHTML=`<b>${n?n+" picked":"Tick the ones you want"}</b><button type="button" class="btn" data-d="dvadd"${n?"":" disabled"}>Add ${n||""} to the page</button>`};

/* ---------- the page ---------- */
let VIEW="",Q="",KF="",TF=new Set(),SEL=new Set(),ADDING=false,PEND=false,DRAG=false,TT;
const view=()=>document.getElementById("view"),typing=()=>{const a=document.activeElement,r=$("#dz");return !!(a&&r&&r.contains(a)&&(a.isContentEditable||/TEXTAREA|INPUT/.test(a.tagName)&&a.type!=="checkbox"&&a.type!=="file"))};
const later=()=>{if(PEND)return;PEND=true;setTimeout(function go(){if(typing()||DRAG)return setTimeout(go,500);PEND=false;list()},150)};
function toast(m,undo){let t=$("#dz-toast");if(!t){t=document.createElement("div");t.id="dz-toast";t.className="lan-toast pe-free";t.setAttribute("role","status");document.body.appendChild(t)}t.innerHTML=esc(m)+(undo?' <button type="button">Undo</button>':"");t.classList.add("on");if(undo)$("button",t).onclick=()=>{undo();t.classList.remove("on")};clearTimeout(TT);TT=setTimeout(()=>t.classList.remove("on"),undo?8000:3600)}
/* no picture? the cover is a little page with the first words on it */
const paper=x=>`<span class="dz-paper"><i>${esc(x.k)}</i><b>${esc(short(x.t,60))}</b><span>${esc(x.x||"")}</span></span>`;
const pos=x=>x.cz||x.cx!=null?` style="object-position:${x.cx==null?50:x.cx}% ${x.cy==null?0:x.cy}%;transform-origin:${x.cx==null?50:x.cx}% ${x.cy==null?0:x.cy}%;transform:scale(${x.cz||1})"`:"";
/* Drive's own preview shows because you're signed in to Google; if it can't, the words behind it show */
const pic=x=>x.cover||(x.words?"":gidOf(x.url)?"https://drive.google.com/thumbnail?id="+gidOf(x.url)+"&sz=w640":x.k==="Picture"&&/dropbox\.com\/scl\/fi\//.test(x.url)?x.url.replace(/([?&])(dl|raw)=\d/,"$1").replace(/[?&]+$/,"")+(/\?./.test(x.url.replace(/([?&])(dl|raw)=\d/,""))?"&":"?")+"raw=1":"");
const cover=x=>{const p=pic(x);return `<span class="dz-cv" style="--k:${COL[x.k]||COL.File}">${/^data:/.test(p)?"":paper(x)}${p?`<img src="${esc(p)}" alt="" loading="lazy" draggable="false" onerror="this.remove()"${x.cx==null&&!x.cz?` onload="if(this.naturalWidth>this.naturalHeight*1.5)this.classList.add('wide')"`:""}${pos(x)}>`:""}</span>`};
const allTags=()=>[...new Set(META.tags.concat(...live().map(x=>x.tags||[])))].sort((a,b)=>a.localeCompare(b));
const folderSel=(v,at,first)=>`<select ${at}>${first?`<option value="-">${first}</option>`:""}<option value=""${v===""?" selected":""}>To sort</option>${META.folders.map(f=>`<option value="${esc(f.id)}"${f.id===v?" selected":""}>${esc(f.t)}</option>`).join("")}</select>`;
const card=x=>`<article class="tr-c dz-c${SEL.has(x.id)?" sel":""}" data-i="${x.id}"><div class="tr-ch"><span class="shop-grip" data-dgrip title="Drag to a folder or another spot">${GRIP}</span><em>${esc(x.k)}</em><small>${esc(FROM[x.src]||"")}</small><label class="dz-tick"><input type="checkbox" data-sel${SEL.has(x.id)?" checked":""} aria-label="Pick ${esc(x.t)}"></label></div>
 <button type="button" class="dz-open" data-d="look" aria-label="Look at ${esc(x.t)}">${cover(x)}</button>
 <h4 class="shop-ed" contenteditable="true" spellcheck="true" data-f="t">${esc(x.t)}</h4><p class="shop-ed" contenteditable="true" spellcheck="true" data-f="d" data-ph="Add a short description">${esc(x.d)}</p>
 ${(x.tags||[]).length?`<div class="tr-tags">${x.tags.map(t=>`<button type="button" data-d="tagf" data-v="${esc(t)}">${esc(t)}</button>`).join("")}</div>`:""}${VIEW==="*"?`<small class="dz-in">In ${esc((META.folders.find(f=>f.id===x.f)||{t:"To sort"}).t)}</small>`:""}</article>`;
const shown=()=>{const w=Q.trim().toLowerCase().split(/\s+/).filter(Boolean);return live().filter(x=>(w.length||VIEW==="*"||folderOf(x)===VIEW)&&(!KF||x.k===KF)&&[...TF].every(t=>(x.tags||[]).includes(t))&&w.every(q=>[x.t,x.d,x.k,x.url,x.x,FROM[x.src],(x.tags||[]).join(" ")].join(" ").toLowerCase().includes(q)))};
function list(){if(!HERE()||!$("#dz"))return;const A=live(),n=id=>A.filter(x=>folderOf(x)===id).length;SEL.forEach(id=>{const x=I.get(id);if(!x||x.del)SEL.delete(id)});
 $("#dz-fold").innerHTML=[["","To sort",A.filter(x=>!folderOf(x)).length],...META.folders.map(f=>[f.id,f.t,n(f.id)]),["*","Everything",A.length]].map(([id,t,c])=>`<button type="button" class="dz-fb${VIEW===id?" on":""}" data-d="view" data-v="${esc(id)}"${id==="*"?"":` data-to="${esc(id)}"`}${VIEW===id?' aria-current="true"':""}>${esc(t)} <i>${c}</i></button>`).join("")+`<button type="button" class="dz-fb new" data-d="newf">New folder</button>`;
 const f=META.folders.find(x=>x.id===VIEW),L=shown(),filt=Q.trim()||KF||TF.size;
 $("#dz-head").innerHTML=Q.trim()?`<h3 class="lsec">Found ${L.length}</h3>`:f?`<h3 class="lsec shop-ed" contenteditable="true" spellcheck="true" data-fname="${esc(f.id)}">${esc(f.t)}</h3><button type="button" class="btn ghost" data-d="fleft">Move left</button><button type="button" class="btn ghost" data-d="fdel">Remove folder</button>`:`<h3 class="lsec">${VIEW==="*"?"Everything":"To sort"}</h3>`;
 $("#dz-list").innerHTML=L.length?L.map(card).join(""):`<p class="note tr-none">${filt?'Nothing matches. <button type="button" class="tr-a" data-d="clear">Show everything</button>':VIEW===""?A.length?"All sorted.":"Nothing here yet. Drop something in the box above, or press "+CK+"+V to paste a picture or link.":"Empty. Drag cards onto this folder's button."}</p>`;
 const tg=allTags();$("#dz-tagf").innerHTML=`<summary>${TF.size?[...TF].map(t=>`<em>${esc(t)}</em>`).join(""):"All tags"}</summary><div class="tr-tl">${tg.length?tg.map(t=>`<label><input type="checkbox" data-tf="${esc(t)}"${TF.has(t)?" checked":""}> ${esc(t)}</label>`).join(""):"<p>No tags yet. Open a card to add one.</p>"}</div>`;
 bar();status()}
function bar(){const b=$("#dz-bar"),n=SEL.size;if(!b)return;b.hidden=!n;if(n)b.innerHTML=`<b>${n} picked</b><label><span class="dz-sr">Move to</span>${folderSel("-",'data-bmove aria-label="Move to a folder"',"Move to...")}</label><label><input data-btag list="dz-tags" maxlength="40" placeholder="Add a tag" aria-label="Add a tag to all picked"></label><datalist id="dz-tags">${allTags().map(t=>`<option value="${esc(t)}">`).join("")}</datalist><button type="button" class="btn ghost" data-d="bdel">Delete</button><button type="button" class="btn ghost" data-d="bnone">Unpick</button>`}
function status(){const s=$("#dz-st");if(!s)return;const only=live().filter(x=>x.hold&&x.size>BIG).length;s.innerHTML=!ON()?`Saved in this browser on this ${MAC&&innerWidth<800?"phone":"computer"}. <button type="button" class="tr-a" data-d="connect">Settings</button>`:ERR?`<b>${esc(ERR)}</b> <button type="button" class="tr-a" data-d="sync">Try now</button> <button type="button" class="tr-a" data-d="connect">Connection</button>`:`${BUSY?"Saving to Google...":"Saved to your private Google Sheet and Drive."}${only?` ${only} big file${only===1?" is":"s are"} on this device only.`:""} <button type="button" class="tr-a" data-d="connect">Connection</button>`}
function page(V){
 if(!ADMIN()){V.innerHTML=`<div class="pe-free sup tr"><section class="card"><h3 class="lsec">This page is for the site's admin</h3><div class="row"><button type="button" class="btn" id="dz-pin">Admin sign in</button><button type="button" class="btn ghost" data-go="">Go home</button></div></section></div>`;$("#dz-pin").onclick=()=>YE().askPin&&YE().askPin(()=>redraw());return}
 V.innerHTML=`<section class="ucover noprint" style="background:var(--soft,#e6f3fb)"><div class="unum long"><span data-tn="drop">Drop and sort</span></div><h2>Load it now, sort it later</h2><p>Files, pictures, links and notes in one place. Only you see this page.</p></section>
 <div class="pe-free sup tr" id="dz"><section class="dz-box" id="dz-box"><h3>Drop anything here</h3><p>Files, whole folders, pictures or links. You can also paste with ${CK}+V.</p><div class="row"><label class="btn dz-file">Choose files<input type="file" multiple id="dz-in"></label><button type="button" class="btn ghost" data-d="adding" aria-expanded="${ADDING}">Paste links or a note</button></div>
<div class="dz-fbar"><label><span>Find a file in your Drive or Dropbox</span><input type="search" data-find value="${esc(FIND)}" placeholder="Type a name, like snack ideas"></label><button type="button" class="btn" data-d="drive">Search Drive</button><button type="button" class="btn" data-d="dropbox">Search Dropbox</button></div><div id="dz-how" class="dz-how" hidden></div>
 <form data-add${ADDING?"":" hidden"}><label class="sup-nl" style="max-width:none"><span>Put each link on its own line, or type a note.</span><textarea name="x" rows="4"></textarea></label><button class="btn">Add</button></form></section>
 <p class="note" id="dz-st"></p>
 <div class="dz-folds" id="dz-fold" role="group" aria-label="Folders"></div>
 <div class="sup-find noprint"><label style="flex:2 1 240px;max-width:none"><span>Find something</span><input type="search" data-q value="${esc(Q)}" placeholder="Looks in every folder"></label><label><span>Kind</span><select data-kf><option value="">Everything</option>${KINDS.map(k=>`<option${k===KF?" selected":""}>${k}</option>`).join("")}</select></label><div class="dz-tf"><span>Tags</span><details class="tr-tg" id="dz-tagf"></details></div></div>
 <div class="tr-gh" id="dz-head"></div><div class="tr-grid" id="dz-list"></div><div class="tr-bar" id="dz-bar" hidden></div></div>`;
 wire();boot().then(()=>{list();if(ON())sync();else enrichAll()})}
function redraw(){if(!HERE()||!view())return;if($("#dz")&&ADMIN())return list();page(view())}

/* ---------- one box at a time ---------- */
function modal(title,body,cls){let d=$("#dz-dlg");if(!d){d=document.createElement("dialog");d.id="dz-dlg";d.addEventListener("close",()=>{const a=document.activeElement;if(a&&d.contains(a))a.blur();DV=null;LOOK="";d.innerHTML="";list()});d.addEventListener("pointerdown",e=>{if(e.target===d){if(document.activeElement)document.activeElement.blur();d.close()}});wireBox(d);document.body.appendChild(d)}
 d.className="pe-free sup tr "+(cls||"");d.innerHTML=`<div class="dz-in2"><div class="dz-dh"><h3 class="lsec">${esc(title)}</h3><button type="button" class="btn ghost" data-d="close">Close</button></div>${body}</div>`;if(!d.open)d.showModal();return d}
let LOOK="";
function look(id){const x=I.get(id);if(!x)return;LOOK=id;const tg=x.tags||[];
 modal(x.k,`<div class="dz-look"><div><div class="dz-big" id="dz-big">${cover(x)}</div>${pic(x)?`<label class="dz-zoom"><span>Zoom (drag the picture to move it)</span><input type="range" min="1" max="4" step="0.05" value="${x.cz||1}" data-zoom></label>`:""}<div class="row"><label class="btn ghost dz-file">Change the cover<input type="file" accept="image/*" data-cov></label>${pic(x)?`<button type="button" class="btn ghost" data-d="nocov">Use words instead</button>`:""}</div></div>
 <div data-i="${x.id}"><h4 class="shop-ed" contenteditable="true" spellcheck="true" data-f="t">${esc(x.t)}</h4><p class="shop-ed" contenteditable="true" spellcheck="true" data-f="d" data-ph="Add a short description">${esc(x.d)}</p>
 <p class="note">${esc([x.src==="file"?"Loaded from your device":x.src==="note"?"A note":"From "+(x.src==="link"?"a link":FROM[x.src]),size(x.size)].filter(Boolean).join(", "))}${x.hold?". The file is on this device only"+(x.size>BIG?" (over 25 MB)":ON()?" until it finishes saving":""):""}</p>
 ${x.src==="link"||x.src==="note"?`<label class="sup-nl"><span>Link</span><input data-f="url" inputmode="url" value="${esc(x.url)}" placeholder="Paste a link"></label>`:""}
 <label class="sup-nl"><span>Folder</span>${folderSel(folderOf(x),"data-folder")}</label>
 <details class="tr-tg" open><summary>${tg.length?tg.map(t=>`<em>${esc(t)}</em>`).join(""):"Tags"}</summary><div class="tr-tl">${allTags().map(t=>`<label><input type="checkbox" data-tag="${esc(t)}"${tg.includes(t)?" checked":""}> ${esc(t)}</label>`).join("")}<input data-newtag maxlength="40" placeholder="New tag" aria-label="New tag"></div></details>
 <div class="row" style="margin-top:14px">${x.url||x.hold?`<button type="button" class="btn" data-d="open">${ytId(x.url)?"Watch":"Open it"}</button>`:""}<button type="button" class="btn ghost" data-d="del">Delete</button></div></div></div>`,"wide")}
async function openIt(x,b){if(ytId(x.url)&&window.YCH_VIDEO){$("#dz-dlg").close();return window.YCH_VIDEO.play(x.url,x.t,b)}if(x.url)return void window.open(x.url,"_blank","noopener");
 const w=/html|svg|xml/.test(x.mime||"")||!/^(image|video|audio|text)\/|pdf/.test(x.mime||"")?null:window.open("","_blank"),f=await get("files",x.id);if(!f){if(w)w.close();return toast("That file isn't on this device. Open this page on the device you loaded it from.")}
 const u=URL.createObjectURL(f);if(w)w.location=u;else{const a=document.createElement("a");a.href=u;a.download=x.name||x.t;a.click()}setTimeout(()=>URL.revokeObjectURL(u),60000)}
function del(ids){const L=ids.map(i=>I.get(i)).filter(Boolean);L.forEach(x=>{x.del=1;keep(x)});SEL.clear();list();toast(L.length===1?"Deleted.":L.length+" deleted.",()=>{L.forEach(x=>{const y=I.get(x.id)||x;delete y.del;keep(y)});list()})}
function connect(why){modal("Connect Google Drive and Dropbox",`${why==="drive"?"<p>Connect once, then the Google Drive button opens your files right here.</p>":why==="dropbox"?"<p>Add your Dropbox app key once, then the Dropbox button opens your files right here.</p>":""}
 <form class="sup-form" data-con><h3 class="lsec">Google Drive and saving everywhere</h3><label class="sup-nl"><span>Web app link</span><input name="api" value="${esc(API())}" placeholder="https://script.google.com/macros/s/..." autocomplete="off"></label><label class="sup-nl"><span>Page key${KEY()?" (saved on this device)":""}</span><input name="key" type="password" autocomplete="off" placeholder="${KEY()?"Leave empty to keep it":"From the sheet's Settings tab"}"></label><div class="row"><button class="btn">Connect</button>${KEY()?`<button type="button" class="btn ghost" data-d="unkey">Disconnect this device</button>`:""}</div><p class="note" data-msg>The setup steps are at the top of apps-script/drop/Code.gs. Keep the key private: it can search the names of your Drive files.</p></form>
 <form class="sup-form" data-dbx><h3 class="lsec">Dropbox</h3><label class="sup-nl"><span>App key</span><input name="dbx" value="${esc(DBX())}" autocomplete="off" placeholder="About 15 letters and numbers"></label><button class="btn">Save</button><p class="note">Make a free app at <a href="https://www.dropbox.com/developers/apps" target="_blank" rel="noopener">dropbox.com/developers/apps</a> and add <b>${esc(location.hostname)}</b> under Chooser / Saver domains. Use the App key, never the App secret. Files you pick get a Dropbox link that anyone with the link can view.</p></form>`)}

/* ---------- taps and typing ---------- */
const textOf=el=>el.innerText.replace(/\u00a0/g," ").replace(/\n{3,}/g,"\n\n").trim();
const move=(ids,f)=>{const L=ids.map(i=>I.get(i)).filter(x=>x&&folderOf(x)!==f);L.forEach(x=>{x.f=f;keep(x)});return L.length};
const nameOf=f=>(META.folders.find(x=>x.id===f)||{t:"To sort"}).t;
function addTag(x,v){const t=allTags().find(y=>y.toLowerCase()===v.toLowerCase())||v;x.tags=[...new Set((x.tags||[]).concat(t))];if(!META.tags.includes(t)){META.tags.push(t);keep(META)}keep(x)}
function tap(b){const a=b.dataset.d,ie=b.closest("[data-i]"),x=I.get(ie?ie.dataset.i:LOOK);
 if(a==="view"){VIEW=b.dataset.v;Q="";$("[data-q]").value="";SEL.clear();return list()}
 if(a==="look"&&x)return look(x.id);if(a==="close")return $("#dz-dlg").close();if(a==="open"&&x)return openIt(x,b);
 if(a==="del"&&x){const id=x.id;$("#dz-dlg").close();return del([id])}if(a==="nocov"&&x){x.cover="";x.words=1;delete x.cz;delete x.cx;delete x.cy;keep(x);return look(x.id)}
 if(a==="drive")return drive();if(a==="dropbox")return dropbox();if(a==="connect")return connect();if(a==="pasteit")return pasteIt();if(a==="howx"){FWIN="";return how()}if(a==="sync")return sync();
 if(a==="adding"){ADDING=!ADDING;const f=$("[data-add]");f.hidden=!ADDING;b.setAttribute("aria-expanded",ADDING);if(ADDING)f.x.focus();return}
 if(a==="clear"){Q=KF="";TF.clear();$("[data-q]").value="";$("[data-kf]").value="";VIEW="*";return list()}
 if(a==="tagf"){TF=new Set([b.dataset.v]);VIEW="*";return list()}
 if(a==="newf"){const f={id:"f"+uid(),t:"New folder"};META.folders.push(f);keep(META);VIEW=f.id;list();const e=$("[data-fname]");e.focus();getSelection().selectAllChildren(e);return}
 if(a==="fdel"){const i=META.folders.findIndex(f=>f.id===VIEW),f=META.folders[i];META.folders.splice(i,1);keep(META);VIEW="";list();return toast(`"${f.t}" removed. What was in it is under To sort.`,()=>{META.folders.splice(i,0,f);keep(META);VIEW=f.id;list()})}
 if(a==="fleft"){const i=META.folders.findIndex(f=>f.id===VIEW);if(i>0){META.folders.splice(i-1,0,META.folders.splice(i,1)[0]);keep(META);list()}else toast("It's already first.");return}
 if(a==="bdel")return del([...SEL]);if(a==="bnone"){SEL.clear();return list()}
 if(a==="unkey"){LS.set("key","");LS.set("since","");$("#dz-dlg").close();toast("Disconnected on this device.");return}
 if(!DV)return;
 if(a==="dvrecent"){DV.path=[];DV.q="";$("[data-dq]").q.value="";return driveGo()}if(a==="dvroot"){DV.path=[{id:"root",t:"My Drive"}];DV.q="";$("[data-dq]").q.value="";return driveGo()}
 if(a==="dvup"){DV.path.length=+b.dataset.v+1;return driveGo()}if(a==="dvdir"){if(!DV.path.length||DV.q)DV.path=[{id:"root",t:"My Drive"}];DV.q="";$("[data-dq]").q.value="";DV.path.push({id:b.dataset.v,t:b.textContent});return driveGo()}
 if(a==="dvmore")return driveGo(true);
 if(a==="dvadd"){const L=[...DV.pick.values()];L.forEach(f=>{const k=kindOf(f.t,f.mime);keep(base({t:tidy(f.t),d:"Google Drive",url:f.url,gid:f.id,src:"drive",k,mime:f.mime,size:f.size||0,need:1,auto:{t:"",d:"Google Drive"}}))});$("#dz-dlg").close();list();toast(L.length===1?"Added from Drive.":L.length+" added from Drive.");enrichAll()}}
function wireBox(R){
 R.addEventListener("click",e=>{const b=e.target.closest("[data-d]");if(b&&R.contains(b)){e.preventDefault();tap(b)}});
 R.addEventListener("change",async e=>{const t=e.target,ie=t.closest("[data-i]"),x=I.get(ie?ie.dataset.i:LOOK);
  if(t.matches("[data-sel]")){t.checked?SEL.add(x.id):SEL.delete(x.id);t.closest(".dz-c").classList.toggle("sel",t.checked);return bar()}
  if(t.matches("[data-kf]")){KF=t.value;return list()}if(t.matches("[data-tf]")){t.checked?TF.add(t.dataset.tf):TF.delete(t.dataset.tf);const o=$("#dz-tagf").open;list();$("#dz-tagf").open=o;return}
  if(t.matches("[data-bmove]")){if(t.value==="-")return;const n=move([...SEL],t.value);SEL.clear();list();return toast(`${n} moved to ${nameOf(t.value)}.`)}
  if(t.matches("[data-dvp]")){const f=DV.files.find(y=>y.id===t.dataset.dvp);t.checked?DV.pick.set(f.id,f):DV.pick.delete(f.id);t.closest(".dz-df").classList.toggle("on",t.checked);return driveFoot()}
  if(t.matches("#dz-in")){const L=[...t.files];t.value="";return addFiles(L)}if(!x)return;
  if(t.matches("[data-folder]")){move([x.id],t.value);return toast("Moved to "+nameOf(t.value)+".")}
  if(t.matches("[data-tag]")){if(t.checked)addTag(x,t.dataset.tag);else{x.tags=x.tags.filter(y=>y!==t.dataset.tag);keep(x)}return look(x.id)}
  if(t.matches("[data-zoom]")){keep(x)}
  if(t.matches("[data-cov]")&&t.files[0]){try{const r=await coverFrom(t.files[0]);if(!r.c)throw 0;x.cover=r.c;delete x.cz;delete x.cx;delete x.cy;keep(x);look(x.id)}catch(err){toast("That picture couldn't be used. Try a JPG or PNG.")}}});
 R.addEventListener("input",e=>{const t=e.target;if(t.matches("[data-q]")){Q=t.value;list()}if(t.matches("[data-zoom]")){const x=I.get(LOOK);x.cz=+t.value;if(x.cx==null){x.cx=50;x.cy=0}fit(x)}});
 R.addEventListener("submit",async e=>{e.preventDefault();const f=e.target;
  if(f.matches("[data-add]")){const v=f.x.value;f.x.value="";f.x.blur();addText(v)}
  if(f.matches("[data-dq]")){DV.q=f.q.value.trim();driveGo()}
  if(f.matches("[data-dbx]")){const v=f.dbx.value.trim();if(v&&!/^[a-z0-9]{10,30}$/i.test(v))return toast("That doesn't look like an App key. It's about 15 letters and numbers.");LS.set("dbx",v);if(ON())call("dropbox",{dbx:v}).catch(()=>{});$("#dz-dlg").close();toast(v?"Dropbox is ready.":"Dropbox key removed.")}
  if(f.matches("[data-con]")){const m=$("[data-msg]",f),api=f.api.value.trim(),key=f.key.value.trim()||KEY();if(!/^https:\/\/script\.google\.com\/.+\/exec$/.test(api)||!key){m.textContent="Paste the web app link (it ends in /exec) and the key.";return}m.textContent="Checking...";
   try{const j=await call("hello",{},{api,key});if(api!==API())LS.set("since","");LS.set("api",api);LS.set("key",key);if(j.dbx)LS.set("dbx",j.dbx);[...I.values()].forEach(x=>x.dirty=1);META.dirty=1;$("#dz-dlg").close();toast("Connected.");sync()}catch(err){m.textContent=/fetch|JSON/i.test(err.message)?"That link didn't answer. Check that access is set to Anyone, then try again.":err.message}}});
 R.addEventListener("keydown",e=>{const t=e.target;if(e.key==="Escape"&&(t.isContentEditable||t.matches("[data-newtag],[data-btag],[data-f],textarea"))){e.preventDefault();e.stopPropagation();t.blur()}if(e.key==="Enter"&&t.matches("[data-newtag],[data-btag]")){e.preventDefault();t.blur()}});
 R.addEventListener("paste",e=>{const t=e.target.closest&&e.target.closest(".shop-ed");if(t){e.preventDefault();e.stopPropagation();document.execCommand("insertText",false,(e.clipboardData).getData("text/plain"))}});
 R.addEventListener("focusout",e=>{const t=e.target;if(!t.matches)return;const v=t.isContentEditable?textOf(t):String(t.value||"").trim();
  if(t.dataset.fname){const f=META.folders.find(x=>x.id===t.dataset.fname);if(f&&v&&f.t!==v){f.t=v;keep(META)}return later()}
  if(t.matches("[data-btag]")){if(v){const n=SEL.size;SEL.forEach(i=>addTag(I.get(i),v));t.value="";toast(`Tagged ${n}.`);later()}return}
  const ie=t.closest("[data-i]"),x=I.get(ie?ie.dataset.i:LOOK);if(!x)return;
  if(t.matches("[data-newtag]")){if(v){addTag(x,v);if($("#dz-dlg").open)look(x.id)}return}
  const k=t.dataset.f;if(!k)return;if((x[k]||"")===v||(k==="t"&&!v)){if(k==="t"&&!v)t.textContent=x.t;return}
  if(k==="url"){const u=v?web(v):"";if(v&&!u)return toast("That link doesn't look right. Copy it again and paste the whole thing.");x.url=u;x.need=u?1:0;x.auto={t:"",d:""};keep(x);enrichAll();return}
  x[k]=v;keep(x);if(k==="t"&&!x.cover||VIEW==="*"||Q)later()});
 /* drag the picture inside its cover */
 R.addEventListener("pointerdown",e=>{const g=e.target.closest("#dz-big");const x=I.get(LOOK);if(!g||!x||!pic(x))return;e.preventDefault();const r=g.getBoundingClientRect(),x0=e.clientX,y0=e.clientY,a=x.cx==null?50:x.cx,b=x.cy==null?0:x.cy;
  const mv=v=>{const z=x.cz||1,c=n=>Math.round(Math.max(0,Math.min(100,n))*10)/10;x.cx=c(a-(v.clientX-x0)/r.width*100/Math.max(1,z*.8));x.cy=c(b-(v.clientY-y0)/r.height*100/Math.max(1,z*.8));fit(x)},up=()=>{removeEventListener("pointermove",mv);removeEventListener("pointerup",up);removeEventListener("pointercancel",up);keep(x)};addEventListener("pointermove",mv);addEventListener("pointerup",up);addEventListener("pointercancel",up)})}
const fit=x=>{const i=$("#dz-big img");if(i){i.classList.remove('wide');i.style.objectPosition=i.style.transformOrigin=x.cx+"% "+x.cy+"%";i.style.transform=`scale(${x.cz||1})`}};
function wire(){const R=$("#dz");wireBox(R);how();$("[data-find]").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();drive()}});
 /* drag cards by their dots: onto a folder button, or next to another card */
 R.addEventListener("pointerdown",e=>{const g=e.target.closest("[data-dgrip]");if(!g)return;e.preventDefault();if(document.activeElement)document.activeElement.blur();const el=g.closest(".dz-c"),id=el.dataset.i,ids=SEL.has(id)?[...SEL]:[id];DRAG=true;R.classList.add("dz-on");el.classList.add("drag");
  const gh=document.createElement("div");gh.className="dz-ghost";gh.textContent=ids.length>1?ids.length+" cards":short(I.get(id).t,40);document.body.appendChild(gh);let x=e.clientX,y=e.clientY,to=null,raf;
  const at=()=>{gh.style.transform=`translate(${x+14}px,${y+10}px)`;const n=document.elementFromPoint(x,y),f=n&&n.closest("[data-to]");$$(".dz-fb.over").forEach(b=>b.classList.remove("over"));to=f||null;if(f)return f.classList.add("over");const c=n&&n.closest(".dz-c");if(c&&c!==el&&ids.length===1){const r=c.getBoundingClientRect();if(r.width>c.parentNode.clientWidth*.7?y>r.top+r.height/2:x>r.left+r.width/2)c.after(el);else c.before(el)}};
  const tick=()=>{const t=$("#dz-fold").getBoundingClientRect().bottom,d=!to&&y>=t&&y<t+50?-14:y>innerHeight-90?14:0;if(d){scrollBy(0,d);at()}raf=requestAnimationFrame(tick)};raf=requestAnimationFrame(tick);at();
  const mv=v=>{x=v.clientX;y=v.clientY;at()},up=v=>{cancelAnimationFrame(raf);removeEventListener("pointermove",mv);removeEventListener("pointerup",up);removeEventListener("pointercancel",up);gh.remove();R.classList.remove("dz-on");DRAG=false;
   if(v.type==="pointerup"){if(to){const n=move(ids,to.dataset.to);if(n){SEL.clear();toast(`Moved to ${nameOf(to.dataset.to)}.`)}}else if(ids.length===1){const p=el.previousElementSibling,n=el.nextElementSibling,a=p&&I.get(p.dataset.i),b=n&&I.get(n.dataset.i),c=I.get(id),o=a&&b?(a.o+b.o)/2:a?a.o+1000:b?b.o-1000:c.o;if((a&&a.o>c.o)||(b&&b.o<c.o)){c.o=o;keep(c)}}}
   list()};addEventListener("pointermove",mv);addEventListener("pointerup",up);addEventListener("pointercancel",up)})}
/* the whole page takes drops, and so does each folder button */
const ext=e=>HERE()&&ADMIN()&&$("#dz")&&!($("#dz-dlg")||{}).open&&e.dataTransfer&&[...e.dataTransfer.types].some(t=>/Files|uri-list|text\/plain/.test(t))&&!(e.target.closest&&e.target.closest("input,textarea,[contenteditable=true]")&&![...e.dataTransfer.types].includes("Files"));
let OT;addEventListener("dragover",e=>{if(!ext(e))return;e.preventDefault();e.dataTransfer.dropEffect="copy";const b=$("#dz-box"),f=e.target.closest&&e.target.closest("[data-to]");$$(".dz-fb.over").forEach(n=>n.classList.remove("over"));if(f)f.classList.add("over");b.classList.toggle("over",!f);clearTimeout(OT);OT=setTimeout(()=>{b.classList.remove("over");$$(".dz-fb.over").forEach(n=>n.classList.remove("over"))},200)});
addEventListener("drop",e=>{if(!ext(e))return;e.preventDefault();const f=e.target.closest&&e.target.closest("[data-to]");TOF=f?f.dataset.to:null;const p=fromDrop(e.dataTransfer);Promise.resolve(p).catch(()=>toast("Something in there couldn't be read.")).then(()=>{TOF=null})});
addEventListener("paste",e=>{if(!HERE()||!ADMIN()||!$("#dz")||($("#dz-dlg")||{}).open||(e.target.closest&&e.target.closest("input,textarea,[contenteditable=true]")))return;const d=e.clipboardData;if(d.files.length){e.preventDefault();const day=new Date().toLocaleDateString("en-US",{month:"short",day:"numeric"});return addFiles([...d.files].map(f=>f.name==="image.png"?new File([f],`Pasted picture ${day}.png`,{type:f.type}):f))}const t=d.getData("text/plain");if(t.trim()){e.preventDefault();addCopied(d.getData("text/html"),t)}});
addEventListener("online",()=>sync());document.addEventListener("visibilitychange",()=>{if(document.hidden?[...I.values()].some(x=>x.dirty):HERE())sync()});
/* add([{url,t,d,f}]): for adding a list at once */
async function add(L){if(!ADMIN())return "Sign in as admin first";await boot();let n=0;for(const y of L){if(addLink(y.url,y.t)<1)continue;n++;const x=dupe(web(y.url));if(y.d)x.d=x.auto.d=short(y.d,190);if(y.x)x.x=excerpt(y.x);if(y.f)x.f=y.f;await keep(x)}redraw();return n+" added"}
window.YCH_DROP={page,admin:ADMIN,add};
let was=ADMIN();new MutationObserver(()=>{if(ADMIN()!==was){was=ADMIN();if(HERE())page(view())}}).observe(document.documentElement,{attributes:true,attributeFilter:["class"]});
const st=document.createElement("style");st.textContent=`
.dz-box{border:4px dashed var(--line,#13201f);border-radius:18px;background:var(--card,#fff);padding:22px 18px;margin:18px 0 6px;text-align:center}.dz-box h3{font-size:30px}.dz-box>p{margin:6px 0 12px;font-weight:700}.dz-box>.row{justify-content:center}.dz-box.over{background:light-dark(#fff7c2,#33301a);border-style:solid;border-color:var(--teal,#8b238f)}.dz-box form{text-align:left;margin-top:14px}.dz-box form[hidden]{display:none}.dz-box textarea{width:100%}
.dz-fbar{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end;text-align:left;border-top:3px dashed #8889;margin-top:18px;padding-top:14px}.dz-fbar label{flex:1 1 260px;font-weight:800}.dz-fbar label span{display:block;margin-bottom:4px}.dz-fbar input{width:100%;min-height:46px}
.dz-how{text-align:left;margin-top:14px}.dz-how ol{list-style:none;counter-reset:s;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px}.dz-how li{counter-increment:s;border:2px solid var(--line,#13201f);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:8px;background:light-dark(#fff7c2,#33301a)}.dz-how li>b::before{content:counter(s);display:inline-grid;place-items:center;width:28px;height:28px;border-radius:50%;background:#13201f;color:#fff;margin-right:8px}.dz-how small{font-weight:700;font-size:14px}.dz-pic{background:#fff;color:#13201f;border:2px solid #13201f;border-radius:8px;height:92px;display:flex;flex-direction:column;justify-content:center;overflow:hidden}.dz-pic.mid{flex-direction:row;align-items:center;gap:8px}.dz-pic i{font:700 13px Nunito,sans-serif;padding:5px 10px;border-bottom:1px solid #ccc}.dz-pic i.on{background:#c2e7ff}.dz-pic kbd{font:900 16px Nunito,sans-serif;border:2px solid #13201f;border-bottom-width:5px;border-radius:8px;padding:6px 12px;background:#f4f4f4}.dz-pic u{text-decoration:none;background:#0061fe;color:#fff;border-radius:8px;padding:8px 14px;font-weight:800}
.dz-file{position:relative;cursor:pointer;display:inline-flex!important;align-items:center;margin:0}.dz-file input{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer;font-size:0}.dz-file:focus-within{outline:3px solid var(--teal);outline-offset:3px}
.dz-folds{position:sticky;top:0;z-index:6;display:flex;flex-wrap:wrap;gap:8px;padding:10px 0;margin-top:10px;background:var(--bg,#f2fbfa);border-bottom:4px solid var(--line,#13201f)}.dz-fb{border:2px solid var(--line,#13201f);background:var(--card,#fff);color:inherit;border-radius:12px;min-height:46px;padding:6px 14px;font:900 16px Nunito,system-ui,sans-serif;cursor:pointer}.dz-fb i{font-style:normal;background:#ffd60a;color:#13201f;border-radius:999px;padding:1px 8px;font-size:14px;margin-left:4px}.dz-fb.on{background:#13201f;color:#fff}.dz-fb.new{border-style:dashed}.dz-fb.over{background:#ffd60a;color:#13201f;transform:scale(1.06)}.dz-on .dz-fb[data-to]{outline:3px dashed var(--teal,#8b238f);outline-offset:2px}
#dz .shop-ed:not(:hover):not(:focus),#dz-dlg .shop-ed:not(:hover):not(:focus){outline-color:transparent!important;border-color:transparent!important}.dz-c.sel{outline:4px solid var(--teal,#8b238f)}.dz-tick{margin-left:auto;display:grid;place-items:center;width:40px;height:36px;cursor:pointer}.dz-tick input,.dz-df input{width:22px;height:22px;accent-color:var(--teal,#8b238f)}.dz-c .shop-grip{touch-action:none;cursor:grab}
.dz-open{border:0;padding:0;background:none;display:block;width:100%;border-radius:10px;cursor:pointer}.dz-cv{position:relative;display:block;aspect-ratio:4/3;border:2px solid var(--line,#13201f);border-radius:10px;overflow:hidden;background:color-mix(in srgb,var(--k) 18%,#fff)}.dz-cv>img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 0;display:block}
.dz-cv>img.wide{object-fit:contain;object-position:50% 50%;background:#fff}.dz-c .tr-ch{flex-wrap:nowrap}
.dz-paper{position:absolute;inset:14px 18% 0;background:#fff;color:#13201f;border:2px solid #13201f;border-bottom:0;border-top:10px solid var(--k);border-radius:6px 6px 0 0;padding:10px 12px;text-align:left;overflow:hidden;font:600 11px/1.4 Nunito,system-ui,sans-serif;display:block}.dz-paper i{font-style:normal;font-weight:900;color:var(--k);display:block}.dz-paper b{display:block;font-size:14px;line-height:1.2;margin:2px 0 6px;overflow-wrap:anywhere}.dz-paper>span{white-space:pre-line;display:block}
.dz-c p.shop-ed:not(:focus){display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}.dz-in{font-weight:800;opacity:.8}.dz-ghost{position:fixed;left:0;top:0;z-index:4000;pointer-events:none;background:#13201f;color:#fff;border-radius:10px;padding:8px 14px;font:800 15px Nunito,sans-serif}.dz-on{user-select:none}
.dz-tf>span{display:block;font-weight:800}.dz-tf{position:relative;flex:1 1 180px}.dz-tf details{border:2px solid var(--line,#13201f);border-radius:10px;background:var(--card,#fff);padding:2px 10px;min-height:44px}.dz-tf .tr-tl{position:absolute;left:0;right:0;z-index:8;background:var(--card,#fff);margin-top:4px}
#dz-dlg{border:4px solid var(--line,#13201f);border-radius:18px;background:var(--bg,#fff);color:var(--ink,#13201f);padding:0;width:min(640px,calc(100vw - 20px));max-height:calc(100dvh - 24px);overflow:auto}#dz-dlg.wide{width:min(940px,calc(100vw - 20px))}#dz-dlg::backdrop{background:rgba(10,20,20,.6)}.dz-in2{padding:16px 18px}.dz-dh{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:10px}.dz-dh .lsec{margin:0}
.dz-look{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:20px;align-items:start}@media(max-width:720px){.dz-look{grid-template-columns:minmax(0,1fr)}}.dz-look h4{margin:0 0 6px;font-size:24px;overflow-wrap:anywhere;white-space:pre-line}.dz-look p.shop-ed{white-space:pre-line;margin:0;max-height:40vh;overflow:auto}.dz-big{touch-action:none;cursor:move}.dz-zoom{display:block;margin:10px 0;font-weight:800}.dz-zoom input{width:100%}
.dz-find{display:flex;gap:10px;align-items:flex-end}.dz-find label{flex:1}.dz-find input{width:100%}.dz-path{margin:12px 0}.dz-dirs{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px}.dz-dirs button{border:2px solid var(--line,#13201f);border-left:10px solid #ffd60a;border-radius:10px;background:var(--card,#fff);color:inherit;min-height:44px;padding:6px 12px;font-weight:800;text-align:left}
.dz-dg{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:12px}.dz-df{display:block;border:2px solid var(--line,#13201f);border-radius:12px;padding:8px;background:var(--card,#fff);cursor:pointer}.dz-df.on{outline:4px solid var(--teal,#8b238f)}.dz-df>span:not(.dz-cv){display:flex;gap:8px;align-items:flex-start;margin-top:8px}.dz-df b{font-size:14px;line-height:1.25;overflow-wrap:anywhere}.dz-df input{flex:none}.dz-foot{position:sticky;bottom:0;display:flex;justify-content:space-between;align-items:center;gap:12px;background:var(--bg,#fff);border-top:3px solid var(--line,#13201f);padding:12px 0;margin-top:12px}.dz-foot .btn[disabled]{opacity:.5}
.dz-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}#dz-toast.on{pointer-events:auto}#dz-toast button{background:none;border:0;color:#ffd60a;font:inherit;text-decoration:underline;padding:4px 6px;cursor:pointer}#dz-bar input{min-height:44px;padding:6px 10px;border:2px solid #13201f;border-radius:10px;width:100%;background:#fff;color:#13201f}`;
document.head.appendChild(st);
if(HERE()&&view())page(view());
})();
