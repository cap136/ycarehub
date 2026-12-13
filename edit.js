/* ycarehub admin edit mode
   - Admin button (bottom left) + PIN. Edit mode: tap any words to rename them in place,
     drag the grip to move cards and buttons, tap the eye to hide or show them.
   - Design box: colors, fonts, corners, shadows, outlines, unit colors.
   - Every change saves on this device right away, then publishes to data/site.js in this
     site's own GitHub repo (with a GitHub key) so every device and visitor gets it.
   - The repo comes from the address, so a copy of this site (LPYCare etc.) edits only itself. */
(function(){
"use strict";
const OWNER=(location.hostname.split(".")[0]||"cap136"),REPO=(location.pathname.split("/")[1]||"ycarehub");
const LSK=k=>"ych-"+k;
const lget=(k,d)=>{try{const v=localStorage.getItem(LSK(k));return v?JSON.parse(v):d}catch(e){return d}};
const lset=(k,v)=>{try{localStorage.setItem(LSK(k),JSON.stringify(v))}catch(e){}};
const clone=o=>JSON.parse(JSON.stringify(o));
const blank=()=>({v:1,t:0,text:{},hide:[],order:{},design:{},unitBg:{},pinH:"",showPill:true,api:""});
const norm=o=>Object.assign(blank(),clone(o||{}));
const PUB=norm(window.YCH_SITE);
const DRAFT=lget("siteDraft",null);
let S=(DRAFT&&(DRAFT.t||0)>=(PUB.t||0))?norm(DRAFT):PUB;
let ADMIN=!!lget("admin",false)&&!!S.pinH, EDIT=false, hist=[], pubTimer=null, status="", applying=false;
const APP=()=>window.YCH_APP||{};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const $=s=>document.querySelector(s);

/* ---------- icons (no emoji) ---------- */
const IC={
 grip:'<svg viewBox="0 0 24 24"><circle cx="9" cy="6" r="1.8"/><circle cx="15" cy="6" r="1.8"/><circle cx="9" cy="12" r="1.8"/><circle cx="15" cy="12" r="1.8"/><circle cx="9" cy="18" r="1.8"/><circle cx="15" cy="18" r="1.8"/></svg>',
 eye:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
 eyeoff:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M3 3l18 18M10.6 5.1A10.5 10.5 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
 min:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M5 12h14"/></svg>',
 max:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M5 15l7-7 7 7"/></svg>',
 x:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'
};

/* ---------- styles for the edit tools ---------- */
const css=document.createElement("style");css.id="ych-css";
css.textContent=`
.ych-ui,.ych-ui *{box-sizing:border-box;font-family:Nunito,system-ui,sans-serif;letter-spacing:0}
.ych-pill{position:fixed;left:14px;bottom:16px;z-index:960;border:2px solid #13201f;background:#fff;color:#13201f;border-radius:999px;padding:6px 14px;font-weight:900;font-size:14px;min-height:36px;cursor:pointer;opacity:.75}
.ych-pill:hover,.ych-pill:focus-visible{opacity:1}
.ych-box{position:fixed;z-index:980;background:#fff;color:#13201f;border:3px solid #13201f;border-radius:14px;box-shadow:5px 5px 0 #13201f;width:min(340px,calc(100vw - 20px));max-height:calc(100vh - 20px);display:flex;flex-direction:column;resize:both;overflow:hidden;min-width:220px;min-height:52px}
.ych-box.mini{height:auto!important;resize:none}.ych-box.mini .ych-body{display:none}
.ych-top{display:flex;align-items:center;gap:6px;padding:8px 8px 8px 12px;background:#ffd60a;border-bottom:3px solid #13201f;cursor:grab;touch-action:none;user-select:none}
.ych-top b{flex:1;font-weight:900;font-size:16px}
.ych-ib{border:2px solid #13201f;background:#fff;border-radius:8px;width:32px;height:32px;display:grid;place-items:center;padding:0;cursor:pointer;color:#13201f}
.ych-ib svg{width:18px;height:18px}
.ych-body{padding:10px 12px 12px;overflow:auto;flex:1}
.ych-body a{color:#0b6e6a;font-weight:900;word-break:break-all}
.ych-body p{margin:0 0 8px;font-size:14px;font-weight:700;color:#3d5250}
.ych-row{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}
.ych-b{border:2px solid #13201f;background:#fff;color:#13201f;border-radius:10px;padding:7px 12px;font-weight:900;font-size:14px;min-height:38px;cursor:pointer}
.ych-b.on{background:#0d8f8a;color:#fff}.ych-b.main{background:#13201f;color:#fff}.ych-b.warn{background:#ffd9d4}
.ych-b:disabled{opacity:.45;cursor:default}
.ych-stat{font-size:13px;font-weight:800;padding:6px 8px;border-radius:8px;background:#eef7f6;margin:6px 0 0}
.ych-stat.err{background:#ffd9d4}.ych-stat.ok{background:#d4f5c6}
.ych-f{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:6px 0;font-weight:800;font-size:14px}
.ych-f input[type=color]{width:46px;height:32px;border:2px solid #13201f;border-radius:8px;padding:0;background:none}
.ych-f select,.ych-in{border:2px solid #13201f;border-radius:8px;padding:6px 8px;font-weight:700;font-size:15px;min-height:36px;background:#fff;color:#13201f}
.ych-in{width:100%}
.ych-h4{font-weight:900;font-size:15px;margin:12px 0 4px;border-top:2px dashed #c9d6d4;padding-top:10px}
.ych-h4:first-child{border-top:0;margin-top:0;padding-top:0}
.ych-units{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}
.ych-units label{display:flex;flex-direction:column;align-items:center;font-size:12px;font-weight:900}
.ych-units input{width:100%;height:30px;border:2px solid #13201f;border-radius:8px;padding:0}
.ych-reset{border:0;background:none;text-decoration:underline;font-weight:800;font-size:12px;color:#3d5250;cursor:pointer;padding:0 2px}
/* handles on the page */
html.ych-on .ych-blk{outline:2px dashed rgba(13,143,138,.55);outline-offset:2px}
.ych-rel{position:relative}
.ych-hd{position:absolute;top:-12px;right:-8px;z-index:30;display:none;gap:3px}
html.ych-on .ych-hd{display:flex}
.ych-hd i{display:grid;place-items:center;width:28px;height:28px;border:2px solid #13201f;border-radius:8px;background:#fff;color:#13201f;font-style:normal;cursor:pointer;box-shadow:none}
.ych-hd i svg{width:16px;height:16px;fill:#13201f}.ych-hd i.ych-x svg{fill:none}
.ych-hd i.ych-grip{cursor:grab;touch-action:none}
html.ych-on .ych-hid{opacity:.35;outline:3px dashed #c0392b!important}
html.ych-on .ych-hid .ych-hd{opacity:1}
html:not(.ych-on) .ych-hid{display:none!important}
.ych-drag{opacity:.7;outline:3px solid #ffd60a!important;z-index:40}
html.ych-on body{cursor:text}
html.ych-on .ych-ui{cursor:auto}
.ych-editing{outline:3px solid #ffd60a;background:#fffbe0;color:#13201f;border-radius:4px;cursor:text;-webkit-user-select:text;user-select:text;padding:0 2px;min-width:1ch;display:inline-block}
html.ych-on [data-ych-hover]{background:rgba(255,214,10,.35);border-radius:3px}
html.ych-noshadow body :not(.ych-ui):not(.ych-ui *):not(.ych-hd):not(.ych-hd *){box-shadow:none!important}
@media print{.ych-ui,.ych-hd{display:none!important}}
`;
document.head.appendChild(css);
const dcss=document.createElement("style");dcss.id="ych-design";document.head.appendChild(dcss);

/* ---------- design: make fonts, corners and outlines adjustable once ---------- */
function prepCSS(){
 for(const sh of document.styleSheets){let rules;try{rules=sh.cssRules}catch(e){continue}
  for(const r of rules){if(!r.style||r.parentStyleSheet&&r.parentStyleSheet.ownerNode&&r.parentStyleSheet.ownerNode.id&&r.parentStyleSheet.ownerNode.id.startsWith("ych"))continue;
   const st=r.style,ff=st.fontFamily;
   if(ff&&/Lilita/.test(ff))st.fontFamily='var(--ych-hf,"Lilita One"),sans-serif';
   else if(ff&&/^\s*"?Nunito/.test(ff))st.fontFamily='var(--ych-bf,Nunito),system-ui,sans-serif';
   const br=st.borderRadius;if(br&&/^\d+(\.\d+)?px$/.test(br))st.borderRadius=`calc(${br} * var(--ych-r,1))`;
   const bw=st.borderWidth;if(bw&&/^[2-9]px$/.test(bw))st.borderWidth=`calc(${bw} * var(--ych-b,1))`;
  }}
}
const FONTS=["Lilita One","Nunito","Atkinson Hyperlegible","Fredoka","Baloo 2","Poppins","Quicksand","Comic Neue","Patrick Hand","Lexend","Merriweather","Roboto"];
const loaded=new Set(["Lilita One","Nunito","Atkinson Hyperlegible"]);
function loadFont(f){if(!f||loaded.has(f))return;loaded.add(f);const l=document.createElement("link");l.rel="stylesheet";l.href="https://fonts.googleapis.com/css2?family="+encodeURIComponent(f).replace(/%20/g,"+")+":wght@400;700;900&display=swap";document.head.appendChild(l)}
const COLORS=[["teal","Main color (top bar, buttons)","#0d8f8a"],["yel","Highlight color","#ffd60a"],["bg","Page background","#f2fbfa"],["card","Card color","#ffffff"],["ink","Text color","#13201f"],["line","Outlines and shadows","#13201f"],["soft","Soft boxes (Start here)","#fff7c2"]];
function applyDesign(){
 const d=S.design||{};let v="";
 COLORS.forEach(([k])=>{if(d[k])v+=`--${k}:${d[k]};`});
 if(d.hf){loadFont(d.hf);v+=`--ych-hf:"${d.hf}";`}
 if(d.bf){loadFont(d.bf);v+=`--ych-bf:"${d.bf}";`}
 v+=`--ych-r:${d.r!=null?d.r:1};--ych-b:${d.b!=null?d.b:1};`;
 let extra="";if(d.teal)extra+=`.mast{background:${d.teal}}`;
 dcss.textContent=`:root{${v}}${extra}`;
 document.documentElement.classList.toggle("ych-noshadow",d.sh===false);
}

/* ---------- content data: rename units, lessons and games everywhere ---------- */
function applyData(){
 const T=S.text||{};
 const fix=(o,ks)=>{if(!o)return;o.__o=o.__o||{};ks.forEach(k=>{if(o[k]==null)return;if(!(k in o.__o))o.__o[k]=o[k];const a=o.__o[k];o[k]=(a in T)?T[a]:a})};
 try{(window.PE||[]).forEach(u=>{fix(u,["t","d"]);(u.lessons||[]).forEach(l=>{fix(l,["t","q"]);(l.g||[]).forEach(g=>fix(g,["t","d"]))})})}catch(e){}
 try{(APP().EXTRA||[]).forEach(g=>fix(g,["t","d"]))}catch(e){}
 try{const UT=APP().UT||{};Object.keys(UT).forEach(n=>{const u=UT[n];if(!("__bg" in u))u.__bg=u.bg;u.bg=(S.unitBg||{})[n]||u.__bg})}catch(e){}
}
function dataOriginals(){const s=new Set();try{(window.PE||[]).forEach(u=>{u.__o&&Object.values(u.__o).forEach(x=>s.add(x));(u.lessons||[]).forEach(l=>{l.__o&&Object.values(l.__o).forEach(x=>s.add(x));(l.g||[]).forEach(g=>g.__o&&Object.values(g.__o).forEach(x=>s.add(x)))})})}catch(e){}return s}

/* ---------- page pass: text, hidden, order, handles ---------- */
const ORIG=new WeakMap();
const TYPES=[["utile",".utile",1],["lk",".lk",1],["scard",".scard",1],["start",".start",0],["menu",".umenu>button,.umenu>a",1],["mbtn",".mastbtns>button,.mastbtns>a",1],["howto","details.howto",1],["urow",".urow",1],["sec","h2.lsec,h3.lsec,h4.lsub",0],["burst",".mast .burst",0],["cover",".ucover",0],["mtext",".mast>h1,.mast>p",1]];
const SEL=TYPES.map(t=>t[1]).join(",");
const inUI=n=>{const e=n.nodeType===1?n:n.parentElement;return !e||!!e.closest(".ych-ui,.ych-free,.ych-hd,.ych-editing,script,style,noscript,textarea,input,select,svg,.sv")};
function trimKey(s){return s.replace(/\s+/g," ").trim()}
function textPass(root){
 const T=S.text||{};const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT,{acceptNode:n=>(!n.nodeValue.trim()||inUI(n))?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
 let n;while((n=w.nextNode())){const cur=trimKey(n.nodeValue),key=ORIG.has(n)?ORIG.get(n):cur,want=(key in T)?T[key]:key;
  if(cur!==want){const m=n.nodeValue.match(/^(\s*)[\s\S]*?(\s*)$/);n.nodeValue=m[1]+want+m[2]}
  if(want!==key)ORIG.set(n,key);else ORIG.delete(n)}
}
function typeOf(el){for(const [k,s] of TYPES)if(el.matches(s))return k;return null}
function origText(el){let s="";const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT,{acceptNode:n=>inUI(n)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});let n;while((n=w.nextNode())&&s.length<60)s+=" "+(ORIG.has(n)?ORIG.get(n):n.nodeValue);return trimKey(s).slice(0,48)}
function keyOf(el,ty){const d=el.dataset||{};return ty+":"+(d.go||d.jump||d.act||d.watch||(el.tagName==="H1"?"h1":"")||origText(el))}
function reorderable(ty){const t=TYPES.find(x=>x[0]===ty);return t&&t[2]}
function blockPass(){
 const hide=new Set(S.hide||[]),groups=new Map();
 document.querySelectorAll(SEL).forEach(el=>{if(inUI(el))return;const ty=typeOf(el);if(!ty)return;const k=keyOf(el,ty);
  el.dataset.ychk=k;el.classList.add("ych-blk");el.classList.toggle("ych-hid",hide.has(k));
  if(ADMIN&&EDIT)handles(el,ty);else{const h=el.querySelector(":scope>.ych-hd,:scope>summary>.ych-hd");if(h)h.remove()}
  const p=el.parentElement,gk=p?ty:null;if(!p)return;if(!groups.has(p))groups.set(p,{});const g=groups.get(p);(g[ty]=g[ty]||[]).push(el)});
 groups.forEach(byTy=>Object.keys(byTy).forEach(ty=>{const items=byTy[ty];if(items.length<2||!reorderable(ty))return;
  items.forEach(el=>{const h=el.querySelector(".ych-grip");if(h)h.style.display=""});
  const sk=setKey(ty,items),ord=(S.order||{})[sk];if(!ord)return;
  const pos=k=>{const i=ord.indexOf(k);return i<0?9999:i};
  const want=items.map((el,i)=>({el,i})).sort((a,b)=>(pos(a.el.dataset.ychk)-pos(b.el.dataset.ychk))||(a.i-b.i)).map(x=>x.el);
  if(want.every((el,i)=>el===items[i]))return;
  const marks=items.map(el=>{const c=document.createComment("y");el.parentNode.insertBefore(c,el);return c});
  marks.forEach((c,i)=>{c.parentNode.insertBefore(want[i],c);c.remove()})}));
 // single items in a group can't move: hide their grip
 groups.forEach(byTy=>Object.keys(byTy).forEach(ty=>{const items=byTy[ty];if(items.length<2||!reorderable(ty))items.forEach(el=>{const h=el.querySelector(":scope>.ych-hd .ych-grip,:scope>summary>.ych-hd .ych-grip");if(h)h.style.display="none"})}));
}
function setKey(ty,items){return ty+"|"+items.map(e=>e.dataset.ychk).sort().join("|")}
function handles(el,ty){
 const host=el.tagName==="DETAILS"?(el.querySelector(":scope>summary")||el):el;
 let h=host.querySelector(":scope>.ych-hd");const hid=el.classList.contains("ych-hid");
 const html=`<i class="ych-grip" title="Drag to move" role="button" aria-label="Drag to move">${IC.grip}</i><i class="ych-x" title="${hid?"Show":"Hide"}" role="button" aria-label="${hid?"Show":"Hide"}">${hid?IC.eyeoff:IC.eye}</i>`;
 if(!h){h=document.createElement("span");h.className="ych-hd";h.contentEditable="false";host.appendChild(h);h.innerHTML=html}
 else if(h.dataset.hid!==String(hid))h.innerHTML=html;
 h.dataset.hid=String(hid);
 if(getComputedStyle(host).position==="static")host.classList.add("ych-rel");
}
function applyPage(){if(applying)return;applying=true;try{obs.disconnect();textPass(document.body);blockPass()}catch(e){console.warn("ycarehub edit",e)}finally{obs.observe(document.body,{childList:true,subtree:true,characterData:true});applying=false}}
let raf=0;const obs=new MutationObserver(()=>{if(applying)return;cancelAnimationFrame(raf);raf=requestAnimationFrame(applyPage)});

/* ---------- saving ---------- */
function commit(redraw){
 S.t=Date.now();lset("siteDraft",S);
 if(redraw)rerender();else applyPage();
 setStatus("dev");clearTimeout(pubTimer);if(token())pubTimer=setTimeout(publish,2500);
 drawTool();
}
function snap(){hist.push(JSON.stringify(S));if(hist.length>60)hist.shift()}
function undo(){if(!hist.length)return;S=norm(JSON.parse(hist.pop()));applyDesign();commit(true)}
function rerender(){applyData();const y=scrollY;if(/^#(me|directors|dir-)/.test(location.hash)&&window.YCH_DIR){window.YCH_DIR.refresh();applyPage();return}try{const rd=APP().redraw||route;rd()}catch(e){try{route()}catch(_){}}scrollTo(0,y);applyPage()}
function token(){return lget("ghToken","")||(()=>{try{const v=localStorage.getItem("m4u-ghToken");return v?JSON.parse(v):""}catch(e){return ""}})()}
function siteFile(){return "/* ycarehub site edits (made in Admin > Edit). Safe to delete to go back to the original. */\nwindow.YCH_SITE = "+JSON.stringify(S,null,1)+";\n"}
async function publish(){
 const tok=token();if(!tok){setStatus("dev");return}
 setStatus("pub");
 const api=(p,o={})=>fetch(`https://api.github.com/repos/${OWNER}/${REPO}${p}`,{...o,headers:{"Accept":"application/vnd.github+json","Authorization":"Bearer "+tok,...(o.headers||{})}});
 try{
  const cur=await api("/contents/data/site.js");
  if(cur.status===401)throw new Error("GitHub didn't accept your key. Make a new one in Settings.");
  if(cur.status===403||(cur.status===404&&!(await api("")).ok))throw new Error(`Your GitHub key can't change ${REPO}. Make a key that includes the ${REPO} repo (Settings).`);
  const sha=cur.ok?(await cur.json()).sha:undefined;
  const r=await api("/contents/data/site.js",{method:"PUT",body:JSON.stringify({message:"Admin edit: update site look and wording",content:btoa(unescape(encodeURIComponent(siteFile()))),sha})});
  if(!r.ok){const j=await r.json().catch(()=>({}));if(r.status===409){setTimeout(publish,1500);return}throw new Error(j.message||("GitHub said "+r.status))}
  lset("lastPub",Date.now());setStatus("live");
 }catch(e){setStatus("err",e.message||String(e))}
}
let statusMsg="";
function setStatus(s,msg){status=s;statusMsg=msg||"";const el=$("#ych-stat");if(!el)return;
 const t=new Date(lget("lastPub",0)).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"});
 el.className="ych-stat"+(s==="err"?" err":s==="live"?" ok":"");
 el.textContent=s==="pub"?"Saving to the live site...":s==="live"?`Live for everyone (saved ${t}). Other devices update in a few minutes.`:s==="err"?statusMsg:token()?"Saved on this device. Saving to the live site...":"Saved on this device only. Add your GitHub key in Settings so your phone, computer and visitors match."}

/* ---------- floating boxes: drag by the top bar, shrink, resize ---------- */
function makeBox(id,title,x,y){
 let b=document.getElementById(id);if(b)return b;
 b=document.createElement("div");b.id=id;b.className="ych-ui ych-box";b.setAttribute("role","dialog");b.setAttribute("aria-label",title);
 b.innerHTML=`<div class="ych-top"><b>${esc(title)}</b><button class="ych-ib" data-y="min" aria-label="Shrink">${IC.min}</button><button class="ych-ib" data-y="close" aria-label="Close">${IC.x}</button></div><div class="ych-body"></div>`;
 document.body.appendChild(b);
 const pos=lget("box-"+id,null);const px=pos?pos.x:x,py=pos?pos.y:y;
 b.style.left=Math.max(4,Math.min(px,innerWidth-230))+"px";b.style.top=Math.max(4,Math.min(py,innerHeight-60))+"px";
 if(pos&&pos.mini)b.classList.add("mini");
 const top=b.querySelector(".ych-top");let d=null;
 top.addEventListener("pointerdown",e=>{if(e.target.closest("button"))return;const r=b.getBoundingClientRect();d={dx:e.clientX-r.left,dy:e.clientY-r.top};top.setPointerCapture(e.pointerId)});
 top.addEventListener("pointermove",e=>{if(!d)return;b.style.left=Math.max(0,Math.min(e.clientX-d.dx,innerWidth-80))+"px";b.style.top=Math.max(0,Math.min(e.clientY-d.dy,innerHeight-44))+"px"});
 const end=()=>{if(!d)return;d=null;savePos(b)};top.addEventListener("pointerup",end);top.addEventListener("pointercancel",end);
 b.querySelector('[data-y="min"]').onclick=()=>{b.classList.toggle("mini");b.querySelector('[data-y="min"]').innerHTML=b.classList.contains("mini")?IC.max:IC.min;savePos(b)};
 if(b.classList.contains("mini"))b.querySelector('[data-y="min"]').innerHTML=IC.max;
 return b;
}
function savePos(b){const r=b.getBoundingClientRect();lset("box-"+b.id,{x:r.left,y:r.top,mini:b.classList.contains("mini")})}

/* ---------- admin button, PIN ---------- */
async function hash(s){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("ych:"+s));return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("")}
function pill(){
 let p=$("#ych-pill");
 const show=ADMIN||S.showPill!==false;
 if(!show){if(p)p.remove();return}
 if(!p){p=document.createElement("button");p.id="ych-pill";p.className="ych-ui ych-pill noprint";document.body.appendChild(p);p.onclick=()=>ADMIN?(EDIT?null:startEdit()):pinBox()}
 p.textContent=ADMIN?"Edit site":"Admin";p.style.display=ADMIN&&$("#ych-tool")?"none":"";
}
function pinBox(){
 const b=makeBox("ych-pin","Admin",16,Math.max(20,innerHeight-330)),body=b.querySelector(".ych-body");b.style.display="";
 b.querySelector('[data-y="close"]').onclick=()=>b.remove();
 const first=!S.pinH;
 body.innerHTML=`<p>${first?"Make a PIN for editing this site. You'll use it on each device you edit from.":"Type your PIN to edit this site."}</p>
 <input class="ych-in" id="ych-pinin" type="password" inputmode="numeric" autocomplete="off" placeholder="PIN (4 or more numbers or letters)">
 ${first?'<input class="ych-in" id="ych-pin2" type="password" inputmode="numeric" autocomplete="off" placeholder="Type it again" style="margin-top:6px">':""}
 <div class="ych-row"><button class="ych-b main" id="ych-pingo">${first?"Make PIN and start editing":"Start editing"}</button></div><p id="ych-pinmsg" style="color:#c0392b"></p>`;
 const go=async()=>{const a=$("#ych-pinin").value.trim(),m=$("#ych-pinmsg");
  if(a.length<4){m.textContent="Use at least 4 numbers or letters.";return}
  if(first){if(a!==$("#ych-pin2").value.trim()){m.textContent="Those don't match. Try again.";return}snap();S.pinH=await hash(a);ADMIN=true;lset("admin",true);b.remove();commit();startEdit();return}
  if(await hash(a)===S.pinH){ADMIN=true;lset("admin",true);b.remove();startEdit()}else m.textContent="That PIN isn't right."};
 $("#ych-pingo").onclick=go;body.querySelectorAll("input").forEach(i=>i.onkeydown=e=>{if(e.key==="Enter")go()});
 setTimeout(()=>$("#ych-pinin").focus(),30);
}

/* ---------- the edit toolbar ---------- */
function startEdit(){EDIT=true;document.documentElement.classList.add("ych-on");drawTool();applyPage();pill()}
function stopEdit(){EDIT=false;document.documentElement.classList.remove("ych-on");finishEdit(true);applyPage();drawTool()}
function closeTool(){stopEdit();const t=$("#ych-tool");if(t)t.remove();["ych-design-box","ych-set"].forEach(i=>{const b=document.getElementById(i);if(b)b.remove()});pill()}
function drawTool(){
 if(!ADMIN)return;const b=makeBox("ych-tool","Editing "+REPO,14,Math.max(20,innerHeight-360));
 b.querySelector('[data-y="close"]').onclick=closeTool;
 const body=b.querySelector(".ych-body");
 body.innerHTML=`<div class="ych-row"><button class="ych-b ${EDIT?"on":""}" id="ych-tog" aria-pressed="${EDIT}">${EDIT?"Editing is on":"Editing is off (browse)"}</button><button class="ych-b" id="ych-undo" ${hist.length?"":"disabled"}>Undo</button></div>
 <p>${EDIT?"Tap any words to rename them. Drag the dotted grip to move a card or button. Tap the eye to hide it (hidden things look faded here and are gone for visitors). Tap off to save.":"Turn editing on to change words, order and what shows. Browse the site normally while it's off."}</p>
 <div class="ych-row"><button class="ych-b" id="ych-des">Design</button><button class="ych-b" id="ych-setb">Settings</button></div>
 <div id="ych-stat" class="ych-stat"></div>`;
 $("#ych-tog").onclick=()=>EDIT?stopEdit():startEdit();
 $("#ych-undo").onclick=undo;$("#ych-des").onclick=designBox;$("#ych-setb").onclick=setBox;
 setStatus(status||"dev",statusMsg);pill();
}

/* ---------- design box ---------- */
function designBox(){
 const b=makeBox("ych-design-box","Design",Math.max(10,innerWidth-370),70),body=b.querySelector(".ych-body");
 b.querySelector('[data-y="close"]').onclick=()=>b.remove();
 const d=S.design||{},opt=(v,cur)=>`<option ${v===cur?"selected":""}>${esc(v)}</option>`;
 const UT=APP().UT||{},unitBg=n=>{try{return (S.unitBg||{})[n]||UT[n].__bg||UT[n].bg}catch(e){return "#ffffff"}};
 const units=Object.keys(UT);
 body.innerHTML=`<div class="ych-h4">Colors</div>${COLORS.map(([k,l,def])=>`<div class="ych-f"><span>${esc(l)} ${d[k]?`<button class="ych-reset" data-rc="${k}">reset</button>`:""}</span><input type="color" data-c="${k}" value="${d[k]||def}"></div>`).join("")}
 <div class="ych-h4">Fonts</div>
 <div class="ych-f"><span>Titles</span><select data-font="hf">${FONTS.map(f=>opt(f,d.hf||"Lilita One")).join("")}</select></div>
 <div class="ych-f"><span>Everything else</span><select data-font="bf">${FONTS.map(f=>opt(f,d.bf||"Nunito")).join("")}</select></div>
 <div class="ych-h4">Shapes</div>
 <div class="ych-f"><span>Corners</span><span class="ych-row" style="margin:0">${[["Round",1],["Soft",.5],["Square",0]].map(([t,v])=>`<button class="ych-b ${(d.r!=null?d.r:1)===v?"on":""}" data-r="${v}">${t}</button>`).join("")}</span></div>
 <div class="ych-f"><span>Outlines</span><span class="ych-row" style="margin:0">${[["Bold",1],["Thin",.5]].map(([t,v])=>`<button class="ych-b ${(d.b!=null?d.b:1)===v?"on":""}" data-bw="${v}">${t}</button>`).join("")}</span></div>
 <div class="ych-f"><span>Shadows</span><span class="ych-row" style="margin:0"><button class="ych-b ${d.sh!==false?"on":""}" data-sh="1">On</button><button class="ych-b ${d.sh===false?"on":""}" data-sh="0">Off</button></span></div>
 ${units.length?`<div class="ych-h4">Unit colors</div><div class="ych-units">${units.map(n=>`<label>${n}<input type="color" data-u="${n}" value="${unitBg(n)}"></label>`).join("")}</div>${Object.keys(S.unitBg||{}).length?'<button class="ych-reset" data-ru="1">reset unit colors</button>':""}`:""}
 <div class="ych-row" style="margin-top:12px"><button class="ych-b warn" id="ych-dreset">Reset all design</button></div>`;
 let snapped=false;const pre=()=>{if(!snapped){snap();snapped=true}};
 body.querySelectorAll("[data-c]").forEach(i=>{i.oninput=()=>{pre();S.design[i.dataset.c]=i.value;applyDesign()};i.onchange=()=>{snapped=false;commit();designBox()}});
 body.querySelectorAll("[data-rc]").forEach(x=>x.onclick=()=>{snap();delete S.design[x.dataset.rc];applyDesign();commit();designBox()});
 body.querySelectorAll("[data-font]").forEach(s=>s.onchange=()=>{snap();const k=s.dataset.font,def=k==="hf"?"Lilita One":"Nunito";if(s.value===def)delete S.design[k];else S.design[k]=s.value;applyDesign();commit()});
 body.querySelectorAll("[data-r]").forEach(x=>x.onclick=()=>{snap();S.design.r=+x.dataset.r;applyDesign();commit();designBox()});
 body.querySelectorAll("[data-bw]").forEach(x=>x.onclick=()=>{snap();S.design.b=+x.dataset.bw;applyDesign();commit();designBox()});
 body.querySelectorAll("[data-sh]").forEach(x=>x.onclick=()=>{snap();S.design.sh=x.dataset.sh==="1";applyDesign();commit();designBox()});
 body.querySelectorAll("[data-u]").forEach(i=>{i.oninput=()=>{pre();S.unitBg[i.dataset.u]=i.value;applyData();document.querySelectorAll(`[data-go="u${i.dataset.u}"].utile`).forEach(t=>t.style.background=i.value)};i.onchange=()=>{snapped=false;commit(true);designBox()}});
 const ru=body.querySelector("[data-ru]");if(ru)ru.onclick=()=>{snap();S.unitBg={};commit(true);designBox()};
 $("#ych-dreset").onclick=()=>{snap();S.design={};S.unitBg={};applyDesign();commit(true);designBox()};
}

/* ---------- settings box ---------- */
function setBox(){
 const b=makeBox("ych-set","Settings",Math.max(10,innerWidth-370),110),body=b.querySelector(".ych-body");
 b.querySelector('[data-y="close"]').onclick=()=>b.remove();
 const own=lget("ghToken",""),borrowed=!own&&token();
 body.innerHTML=`<div class="ych-h4">Save to the live site</div>
 <p>${own?"Your GitHub key is saved on this device.":borrowed?"Using the GitHub key you saved for made4u. If saving fails, add a key here that includes "+esc(REPO)+".":"Without a key, edits stay on this device only."} A key works for this device. Make one here: <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">https://github.com/settings/personal-access-tokens/new</a> and give it <b>Contents: Read and write</b> for the <b>${esc(REPO)}</b> repo.</p>
 <input class="ych-in" id="ych-tok" type="password" autocomplete="off" placeholder="${own?"Key saved. Paste a new one to replace it":"Paste your GitHub key"}">
 <div class="ych-row"><button class="ych-b main" id="ych-toksave">Save key and publish</button>${own?'<button class="ych-b" id="ych-tokdel">Remove key from this device</button>':""}</div>
 <div class="ych-h4">Director profiles</div>
 <p>${S.api?"On. Directors can sign in, make a profile and use the Directors board.":"Off. Paste this copy's web app link to turn on director sign in and profiles."} Each copy of the site uses its own Google Sheet (see apps-script/Code.gs in the repo).</p>
 <input class="ych-in" id="ych-api" value="${esc(S.api||"")}" placeholder="https://script.google.com/macros/s/.../exec">
 <div class="ych-row"><button class="ych-b main" id="ych-apisave">${S.api?"Save link":"Turn on profiles"}</button>${S.api?'<button class="ych-b" id="ych-apioff">Turn off</button><button class="ych-b" id="ych-apiopen">Open Directors admin</button>':""}</div>
 <div class="ych-h4">Admin button</div>
 <div class="ych-row"><button class="ych-b ${S.showPill!==false?"on":""}" data-pill="1">Show it to everyone</button><button class="ych-b ${S.showPill===false?"on":""}" data-pill="0">Hide it from visitors</button></div>
 <p>Hidden, you can still get in by adding <b>#admin</b> to the end of the address.</p>
 <div class="ych-h4">PIN</div>
 <div class="ych-row"><button class="ych-b" id="ych-newpin">Change PIN</button><button class="ych-b" id="ych-lock">Lock this device</button></div>
 <div class="ych-h4">Start over</div>
 <div class="ych-row"><button class="ych-b warn" id="ych-wipe">Undo every edit</button></div><div id="ych-wipe2"></div>`;
 $("#ych-toksave").onclick=()=>{const v=$("#ych-tok").value.trim();if(v)lset("ghToken",v);publish();setBox()};
 const del=$("#ych-tokdel");if(del)del.onclick=()=>{try{localStorage.removeItem(LSK("ghToken"))}catch(e){}setBox();setStatus("dev")};
 $("#ych-apisave").onclick=()=>{const v=$("#ych-api").value.trim();if(v&&!/^https:\/\/script\.google\.com\/.+\/exec/.test(v)){$("#ych-api").style.borderColor="#c0392b";$("#ych-api").value=v;$("#ych-api").placeholder="Paste the link that ends in /exec";return}snap();S.api=v;commit();setBox();if(window.YCH_DIR)window.YCH_DIR.refresh()};
 const off=$("#ych-apioff");if(off)off.onclick=()=>{snap();S.api="";commit();setBox();if(window.YCH_DIR)window.YCH_DIR.refresh()};
 const op=$("#ych-apiopen");if(op)op.onclick=()=>{stopEdit();location.hash="dir-admin"};
 body.querySelectorAll("[data-pill]").forEach(x=>x.onclick=()=>{snap();S.showPill=x.dataset.pill==="1";commit();setBox()});
 $("#ych-newpin").onclick=()=>{snap();S.pinH="";b.remove();pinBox()};
 $("#ych-lock").onclick=()=>{ADMIN=false;lset("admin",false);closeTool();b.remove();pill()};
 $("#ych-wipe").onclick=()=>{$("#ych-wipe2").innerHTML=`<p>This puts back every original word, order and color. Your PIN stays. You can still Undo right after.</p><div class="ych-row"><button class="ych-b warn" id="ych-wipeyes">Yes, undo every edit</button><button class="ych-b" id="ych-wipeno">Keep my edits</button></div>`;
  $("#ych-wipeyes").onclick=()=>{snap();const pin=S.pinH,sp=S.showPill;S=blank();S.pinH=pin;S.showPill=sp;applyDesign();commit(true);setBox()};$("#ych-wipeno").onclick=()=>{$("#ych-wipe2").innerHTML=""}};
}

/* ---------- editing words in place ---------- */
let ed=null;
function textAt(x,y){let n=null;
 if(document.caretPositionFromPoint){const p=document.caretPositionFromPoint(x,y);if(p)n=p.offsetNode}
 else if(document.caretRangeFromPoint){const r=document.caretRangeFromPoint(x,y);if(r)n=r.startContainer}
 if(!n||n.nodeType!==3||!n.nodeValue.trim()||inUI(n))return null;
 const r=document.createRange();r.selectNodeContents(n);const rs=[...r.getClientRects()];
 return rs.some(b=>x>=b.left-4&&x<=b.right+4&&y>=b.top-4&&y<=b.bottom+4)?n:null}
function beginEdit(node){
 finishEdit(true);
 const key=ORIG.has(node)?ORIG.get(node):trimKey(node.nodeValue);
 const m=node.nodeValue.match(/^(\s*)[\s\S]*?(\s*)$/);
 const sp=document.createElement("span");sp.className="ych-editing";
 try{sp.contentEditable="plaintext-only";if(sp.contentEditable!=="plaintext-only")sp.contentEditable="true"}catch(e){sp.contentEditable="true"}
 sp.textContent=trimKey(node.nodeValue);
 obs.disconnect();
 const parent=node.parentNode;parent.insertBefore(sp,node);parent.removeChild(node);
 if(m[1])parent.insertBefore(document.createTextNode(m[1]),sp);
 if(m[2])parent.insertBefore(document.createTextNode(m[2]),sp.nextSibling);
 ed={sp,key,before:sp.textContent};
 obs.observe(document.body,{childList:true,subtree:true,characterData:true});
 sp.focus();const r=document.createRange();r.selectNodeContents(sp);const s=getSelection();s.removeAllRanges();s.addRange(r);
 sp.addEventListener("blur",()=>setTimeout(()=>finishEdit(true),0),{once:true});
}
function finishEdit(save){
 if(!ed)return;const {sp,key,before}=ed;ed=null;
 const val=trimKey(sp.textContent||"");
 obs.disconnect();
 const t=document.createTextNode(save&&val?val:before);if(sp.parentNode)sp.parentNode.replaceChild(t,sp);
 if(save&&val&&val!==before){
  snap();const T=S.text;
  if(val===key)delete T[key];else T[key]=val;
  ORIG.set(t,key);
  const isData=dataOriginals().has(key);
  commit(isData);
 }else{ORIG.set(t,key);applyPage()}
}
/* clicks while editing is on: handles, words; nothing navigates */
function onDown(e){
 if(!ADMIN||!EDIT)return;
 const g=e.target.closest&&e.target.closest(".ych-grip");
 if(g){e.preventDefault();e.stopPropagation();dragStart(e,g.closest(".ych-blk"));}
}
function onClick(e){
 if(!ADMIN||!EDIT)return;const t=e.target;
 if(t.closest(".ych-ui,.ych-free"))return;
 if(t.closest(".ych-editing")||(ed&&e.detail===0&&t.contains(ed.sp))){e.preventDefault();e.stopPropagation();return}
 if(t.closest("input,select,textarea,.sv,.svbtn"))return;
 e.preventDefault();e.stopPropagation();
 const x=t.closest(".ych-x");if(x){const el=x.closest(".ych-blk"),k=el&&el.dataset.ychk;if(!k)return;snap();const i=S.hide.indexOf(k);if(i<0)S.hide.push(k);else S.hide.splice(i,1);commit();return}
 if(t.closest(".ych-grip"))return;
 const n=textAt(e.clientX,e.clientY);if(n)beginEdit(n);else finishEdit(true);
}
function onKey(e){
 if(!ed||!e.target.closest||!e.target.closest(".ych-editing"))return;
 e.stopPropagation();
 if(e.key===" "&&e.type==="keydown"){e.preventDefault();document.execCommand("insertText",false," ");return}
 if(e.key==="Enter"){e.preventDefault();ed.sp.blur()}
 else if(e.key==="Escape"){e.preventDefault();finishEdit(false)}
}
/* ---------- drag to move ---------- */
function dragStart(e,el){
 if(!el)return;const ty=el.dataset.ychk.split(":")[0],par=el.parentElement;
 const sib=()=>[...par.children].filter(c=>c.dataset&&c.dataset.ychk&&c.dataset.ychk.split(":")[0]===ty);
 const before=JSON.stringify(sib().map(c=>c.dataset.ychk));
 el.classList.add("ych-drag");document.documentElement.style.userSelect="none";
 obs.disconnect();
 let scroller=0,lastY=e.clientY,lastX=e.clientX;
 const place=()=>{const list=sib();let tgt=null;
  for(const c of list){if(c===el)continue;const r=c.getBoundingClientRect();if(lastX>=r.left&&lastX<=r.right&&lastY>=r.top&&lastY<=r.bottom){tgt=c;break}}
  if(!tgt)return;const a=list.indexOf(el),b=list.indexOf(tgt);if(a<b)tgt.after(el);else tgt.before(el)};
 const move=ev=>{ev.preventDefault();lastX=ev.clientX;lastY=ev.clientY;cancelAnimationFrame(scroller);
  if(lastY<60||lastY>innerHeight-60){const dy=lastY<60?-12:12;const loop=()=>{scrollBy(0,dy);place();scroller=requestAnimationFrame(loop)};scroller=requestAnimationFrame(loop)}
  place()};
 const up=()=>{cancelAnimationFrame(scroller);document.removeEventListener("pointermove",move,true);document.removeEventListener("pointerup",up,true);document.removeEventListener("pointercancel",up,true);
  el.classList.remove("ych-drag");document.documentElement.style.userSelect="";obs.observe(document.body,{childList:true,subtree:true,characterData:true});
  const items=sib(),now=JSON.stringify(items.map(c=>c.dataset.ychk));
  if(now!==before){snap();S.order[setKey(ty,items)]=items.map(c=>c.dataset.ychk);commit()}};
 document.addEventListener("pointermove",move,true);document.addEventListener("pointerup",up,true);document.addEventListener("pointercancel",up,true);
}

/* ---------- start ---------- */
window.addEventListener("pointerdown",onDown,true);
window.addEventListener("click",onClick,true);
window.addEventListener("keydown",onKey,true);window.addEventListener("keyup",e=>{if(ed&&e.target.closest&&e.target.closest(".ych-editing")){e.stopPropagation();if(e.key===" ")e.preventDefault()}},true);
window.addEventListener("hashchange",e=>{if(location.hash==="#admin"){history.replaceState(null,"",location.pathname+location.search);try{route()}catch(_){}ADMIN?startEdit():pinBox()}else finishEdit(true)},true);
function boot(){
 prepCSS();applyDesign();applyData();
 try{route()}catch(e){}
 applyPage();pill();
 if(location.hash==="#admin"){history.replaceState(null,"",location.pathname+location.search);try{route()}catch(_){}ADMIN?startEdit():pinBox()}
 else if(ADMIN&&lget("toolOpen",false))drawTool();
}
window.addEventListener("beforeunload",()=>lset("toolOpen",!!$("#ych-tool")));
window.YCH_EDIT={get site(){return S}};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
})();
