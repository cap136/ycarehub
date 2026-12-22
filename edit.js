/* ycarehub admin edit mode  (v2 Dec 13 2026: one bottom edit bar + one edit box, like Staff Training / SchoolHub)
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
const blank=()=>({v:1,t:0,text:{},hide:[],order:{},design:{},unitBg:{},pinH:"",showPill:true,api:"",themes:{},plans:{}});
const norm=o=>Object.assign(blank(),clone(o||{}));
const PUB=norm(window.YCH_SITE);
const DRAFT=lget("siteDraft",null);
let S=(DRAFT&&(DRAFT.t||0)>=(PUB.t||0))?norm(DRAFT):PUB;
/* coordinator sign-in (coord.js): saves go to the Y Care Sites script, not GitHub */
const CO=()=>window.YCS&&window.YCS.on()?window.YCS:null;
if(CO())S=PUB;
let ADMIN=!!CO()||(!window.YCS&&!!lget("admin",false)&&!!S.pinH), EDIT=false, hist=[], pubTimer=null, status="", applying=false;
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
 undo:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/></svg>',
 pal:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-1.2-1-1.5-1-2.6 0-.9.7-1.6 1.6-1.6H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"/><circle cx="7.5" cy="11" r="1.2"/><circle cx="10" cy="7" r="1.2"/><circle cx="15" cy="7" r="1.2"/></svg>',
 gear:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></svg>',
 pen:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>',
 look:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
 x:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>'
};

/* ---------- styles for the edit tools ---------- */
const css=document.createElement("style");css.id="ych-css";
css.textContent=`
.ych-ui,.ych-ui *{box-sizing:border-box;font-family:Nunito,system-ui,sans-serif;letter-spacing:0}
.ych-pill{position:fixed;left:14px;bottom:16px;z-index:960;border:2px solid #13201f;background:#fff;color:#13201f;border-radius:999px;padding:6px 14px;font-weight:900;font-size:14px;min-height:36px;cursor:pointer;opacity:.75}
.ych-pill:hover,.ych-pill:focus-visible{opacity:1}
.ych-panel{position:fixed;z-index:980;right:14px;top:70px;background:#fff;color:#13201f;border:3px solid #13201f;border-radius:16px;box-shadow:6px 6px 0 #13201f;width:min(340px,calc(100vw - 20px));max-height:calc(100vh - 170px);display:flex;flex-direction:column;overflow:hidden;resize:both;min-width:240px;min-height:52px}
.ych-panel.mini{height:auto!important;resize:none}.ych-panel.mini .ych-body,.ych-panel.mini .ych-tabs{display:none}
.ych-top{display:flex;align-items:center;gap:6px;padding:6px 6px 6px 12px;background:#ffd60a;border-bottom:3px solid #13201f;cursor:grab;touch-action:none;user-select:none}
.ych-top b{flex:1;font-weight:900;font-size:16px}
.ych-tabs{display:flex;gap:4px;padding:6px 8px 0;border-bottom:2px solid #13201f22}
.ych-tabs button{border:0;background:none;font-weight:900;font-size:14px;padding:8px 12px;border-radius:10px 10px 0 0;color:#3d5250;cursor:pointer}
.ych-tabs button[aria-selected="true"]{background:#13201f;color:#fff}
.ych-ib{border:2px solid #13201f;background:#fff;border-radius:8px;width:32px;height:32px;display:grid;place-items:center;padding:0;cursor:pointer;color:#13201f}
.ych-ib svg{width:18px;height:18px}
.ych-body{padding:10px 12px 12px;overflow:auto;flex:1}
.ych-bar{position:fixed;left:50%;bottom:10px;transform:translateX(-50%);z-index:990;display:flex;align-items:center;gap:4px;padding:6px;background:#13201f;color:#fff;border-radius:16px;box-shadow:0 6px 20px #0007;max-width:calc(100vw - 12px);overflow-x:auto}
.ych-bar button{border:0;background:transparent;color:#fff;border-radius:10px;min-width:52px;height:50px;padding:2px 10px;display:grid;place-items:center;gap:2px;font:800 11px/1 Nunito,system-ui,sans-serif;cursor:pointer}
.ych-bar button svg{width:22px;height:22px}
.ych-bar button:hover{background:#ffffff22}.ych-bar button:disabled{opacity:.35;cursor:default}
.ych-bar button[aria-pressed="true"]{background:#ff4fa3}
.ych-bar .done{background:#ffd60a;color:#13201f;padding:2px 16px}.ych-bar .done:hover{background:#ffe55c}
.ych-bar .sep{width:1px;height:34px;background:#ffffff33;margin:0 2px;flex:none}
.ych-dot{display:flex;align-items:center;gap:6px;font:800 12px Nunito,system-ui,sans-serif;padding:0 8px;white-space:nowrap;cursor:pointer}
.ych-dot i{width:10px;height:10px;border-radius:50%;background:#ffd60a;flex:none}
.ych-dot.ok i{background:#5be37d}.ych-dot.err i{background:#ff6b5b}.ych-dot.pub i{background:#7fd3ff}
.ych-tip{position:fixed;left:50%;bottom:76px;transform:translateX(-50%);z-index:989;background:#fff;color:#13201f;border:3px solid #13201f;border-radius:12px;padding:8px 12px;font:800 14px/1.3 Nunito,system-ui,sans-serif;max-width:min(560px,calc(100vw - 20px));box-shadow:4px 4px 0 #13201f;display:flex;gap:8px;align-items:center}
.ych-tip button{border:2px solid #13201f;border-radius:8px;background:#ffd60a;font-weight:900;padding:2px 10px;cursor:pointer}
html.ych-on body{padding-bottom:96px}
html.ych-bar-up .svbtn{bottom:80px!important}
@media (max-width:560px){
 .ych-panel{left:8px!important;right:8px!important;top:auto!important;bottom:74px!important;width:auto!important;max-height:52vh;resize:none}
 .ych-bar{gap:0;padding:4px;bottom:6px}.ych-bar button{min-width:44px;padding:2px 6px;height:46px;font-size:10px}
 .ych-bar .sep{display:none}.ych-dot span{display:none}.ych-tip{bottom:64px;width:calc(100vw - 20px)}
}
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
html.ych-on .ych-hov:not(.ych-pick){outline:2px dashed rgba(13,143,138,.7);outline-offset:2px}
html.ych-on .ych-pick{outline:3px solid #ff4fa3!important;outline-offset:3px}
.ych-rel{position:relative}
.ych-hd{position:absolute;top:-18px;right:-6px;z-index:31;display:none;gap:2px;padding:3px;background:#13201f;border-radius:10px;box-shadow:0 3px 10px #0005}
html.ych-on .ych-hov>.ych-hd,html.ych-on .ych-hov>summary>.ych-hd,html.ych-on .ych-pick>.ych-hd,html.ych-on .ych-pick>summary>.ych-hd{display:flex}
html.ych-on .ych-hov:not(.ych-pick) .ych-pick .ych-hd{display:flex}
.ych-hd i{display:grid;place-items:center;width:32px;height:32px;border:0;border-radius:8px;background:transparent;color:#fff;font-style:normal;cursor:pointer;box-shadow:none}
.ych-hd i:hover{background:#ffffff26}
.ych-hd i svg{width:18px;height:18px;fill:#fff}.ych-hd i.ych-x svg{fill:none;stroke:#fff}
.ych-hd i.ych-grip{cursor:grab;touch-action:none}
html.ych-on .ych-hid{opacity:.35;outline:3px dashed #c0392b!important}
html.ych-on .ych-hid>.ych-hd{opacity:1}
html:not(.ych-on) .ych-hid{display:none!important}
.ych-drag{opacity:.7;outline:3px solid #ffd60a!important;z-index:40}
html.ych-on body{cursor:text}
html.ych-on .ych-ui{cursor:auto}
.ych-editing{outline:3px solid #ffd60a;background:#fffbe0;color:#13201f;border-radius:4px;cursor:text;-webkit-user-select:text;user-select:text;padding:0 2px;min-width:1ch;display:inline-block}
html.ych-on [data-ych-hover]{background:rgba(255,214,10,.35);border-radius:3px}
html.ych-noshadow body :not(.ych-ui):not(.ych-bar):not(.ych-bar *):not(.ych-ui *):not(.ych-hd):not(.ych-hd *){box-shadow:none!important}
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
   /* text on highlight-colored buttons/chips follows --ych-on-yel so it stays readable on a dark highlight */
   const bgv=(st.background||"")+(st.backgroundColor||"");if(/var\(--yel\)/.test(bgv)&&/^(#13201f|rgb\(19, 32, 31\))$/i.test((st.color||"").trim()))st.color="var(--ych-on-yel,#13201f)";
   if(/var\(--teal\)/.test(bgv)&&/^(#fff|#ffffff|white|rgb\(255, 255, 255\))$/i.test((st.color||"").trim()))st.color="var(--ych-on-teal,#fff)";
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
 const dark=h=>{const m=/^#([0-9a-f]{6})$/i.exec(h||"");if(!m)return false;const n=parseInt(m[1],16),r=(n>>16)/255,g=((n>>8)&255)/255,b=(n&255)/255;return 0.2126*r+0.7152*g+0.0722*b<0.55};
 v+=`--ych-on-yel:${dark(d.yel)?"#ffffff":"#13201f"};--ych-on-teal:${d.teal&&!dark(d.teal)?"#13201f":"#ffffff"};`;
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
  el.dataset.ychk=k;el.classList.add("ych-blk");el.classList.toggle("ych-hid",hide.has(k));el.classList.toggle("ych-pick",!!PICK&&k===PICK&&EDIT);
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
 S.t=Date.now();if(CO())CO().saveSite(S);else lset("siteDraft",S);
 if(redraw)rerender();else applyPage();
 if(CO()){drawBar();return}
 setStatus("dev");clearTimeout(pubTimer);if(token())pubTimer=setTimeout(publish,2500);
 drawBar();
}
function snap(){hist.push(JSON.stringify(S));if(hist.length>60)hist.shift()}
function undo(){if(!hist.length)return;S=norm(JSON.parse(hist.pop()));applyDesign();commit(true)}
function rerender(){applyData();const y=scrollY;if(/^#(me|directors|dir-)/.test(location.hash)&&window.YCH_DIR){window.YCH_DIR.refresh();applyPage();return}try{const rd=APP().redraw||route;rd()}catch(e){try{route()}catch(_){}}scrollTo(0,y);applyPage()}
function token(){if(window.YCS)return "";return lget("ghToken","")||(()=>{try{const v=localStorage.getItem("m4u-ghToken");return v?JSON.parse(v):""}catch(e){return ""}})()}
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
function setStatus(s,msg){status=s;statusMsg=msg||"";
 const t=new Date(lget("lastPub",0)).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"});
 const long=s==="pub"?"Saving to the live site...":s==="live"?`Live for everyone (saved ${t}). Other devices update in a few minutes.`:s==="err"?statusMsg:token()?"Saved on this device. Saving to the live site...":"Saved on this device only. Add your GitHub key below so your phone, computer and visitors match.";
 const short=s==="pub"?"Saving":s==="live"?"Live":s==="err"?"Not saved":token()?"Saving":"This device";
 const el=$("#ych-stat");if(el){el.className="ych-dot"+(s==="err"?" err":s==="live"?" ok":s==="pub"?" pub":"");el.title=long;el.innerHTML=`<i></i><span>${short}</span>`}
 const L=$("#ych-statlong");if(L){L.className="ych-stat"+(s==="err"?" err":s==="live"?" ok":"");L.textContent=long}
}


/* ---------- one edit box (drag the top bar, shrink, resize). Design, Settings and PIN all open
   inside it, so boxes never pile on top of each other. ---------- */
let TAB="";
function panel(tab,title){
 let b=document.getElementById("ych-panel");
 if(!b){
  b=document.createElement("div");b.id="ych-panel";b.className="ych-ui ych-panel";b.setAttribute("role","dialog");
  b.innerHTML=`<div class="ych-top"><b></b><button class="ych-ib" data-y="min" aria-label="Shrink">${IC.min}</button><button class="ych-ib" data-y="close" aria-label="Close">${IC.x}</button></div><div class="ych-tabs" role="tablist"></div><div class="ych-body"></div>`;
  document.body.appendChild(b);
  const pos=lget("panelPos",null);
  if(pos&&innerWidth>560){b.style.left=Math.max(4,Math.min(pos.x,innerWidth-250))+"px";b.style.top=Math.max(4,Math.min(pos.y,innerHeight-80))+"px";b.style.right="auto"}
  const top=b.querySelector(".ych-top");let d=null;
  top.addEventListener("pointerdown",e=>{if(e.target.closest("button")||innerWidth<=560)return;const r=b.getBoundingClientRect();d={dx:e.clientX-r.left,dy:e.clientY-r.top};top.setPointerCapture(e.pointerId)});
  top.addEventListener("pointermove",e=>{if(!d)return;b.style.right="auto";b.style.left=Math.max(0,Math.min(e.clientX-d.dx,innerWidth-80))+"px";b.style.top=Math.max(0,Math.min(e.clientY-d.dy,innerHeight-44))+"px"});
  const end=()=>{if(!d)return;d=null;const r=b.getBoundingClientRect();lset("panelPos",{x:r.left,y:r.top})};top.addEventListener("pointerup",end);top.addEventListener("pointercancel",end);
  b.querySelector('[data-y="min"]').onclick=()=>{b.classList.toggle("mini");b.querySelector('[data-y="min"]').innerHTML=b.classList.contains("mini")?IC.max:IC.min};
  b.querySelector('[data-y="close"]').onclick=closePanel;
 }
 const same=TAB===tab,body=b.querySelector(".ych-body"),keep=same?body.scrollTop:0;
 TAB=tab;b.classList.remove("mini");b.querySelector('[data-y="min"]').innerHTML=IC.min;
 b.querySelector(".ych-top b").textContent=title;b.setAttribute("aria-label",title);
 const tabs=b.querySelector(".ych-tabs");
 if(tab==="pin"){tabs.style.display="none";tabs.innerHTML=""}
 else{tabs.style.display="";tabs.innerHTML=[["design","Design"],["settings","Settings"]].map(([k,t])=>`<button role="tab" aria-selected="${k===tab}" data-tab="${k}">${t}</button>`).join("");
  tabs.querySelectorAll("[data-tab]").forEach(x=>x.onclick=()=>x.dataset.tab==="design"?designBox():setBox())}
 requestAnimationFrame(()=>{body.scrollTop=keep});
 drawBar();tipVis();
 return body;
}
function tipVis(){const t=$("#ych-tip");if(t)t.style.display=$("#ych-panel")?"none":""}
function closePanel(){const b=document.getElementById("ych-panel");if(b)b.remove();TAB="";drawBar();tipVis()}

/* ---------- admin button, PIN ---------- */
async function hash(s){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode("ych:"+s));return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("")}
let pillObs=null;
function pill(){
 let p=$("#ych-pill");
 const show=ADMIN||!!window.YCS||S.showPill!==false;
 if(!show){if(p)p.remove();return}
 if(!p){p=document.createElement("button");p.id="ych-pill";p.className="ych-ui ych-pill noprint";document.body.appendChild(p);p.onclick=()=>ADMIN?startEdit():pinBox()}
 if(!pillObs){pillObs=new MutationObserver(()=>pill());pillObs.observe(document.documentElement,{attributes:true,attributeFilter:["class"]})}
 p.textContent=ADMIN?"Edit site":window.YCS?"Coordinator sign in":"Admin";p.style.display=document.documentElement.classList.contains("pe-on")||TAB==="pin"?"none":"";
}
function pinBox(){
 if(window.YCS){window.YCS.signIn(AFTERPIN);AFTERPIN=null;return}
 const body=panel("pin","Admin");const b={remove:closePanel};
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

/* ---------- the bottom edit bar (like Staff Training and SchoolHub) ---------- */
let PICK="";
let AFTERPIN=null;
function startEdit(){closePanel();BAR=false;drawBar();const f=AFTERPIN;AFTERPIN=null;if(f)f();else if(window.PageEditor)window.PageEditor.setOn(true);if(window.PageEditor)window.PageEditor.toggleBtn();pill()}
function stopEdit(){EDIT=false;document.documentElement.classList.remove("ych-on");finishEdit(true);setPick("");setHov(null);applyPage();drawBar()}
let BAR=false;
function closeTool(){stopEdit();BAR=false;closePanel();const t=$("#ych-tip");if(t)t.remove();drawBar();pill()}
function drawTool(){}
function drawBar(){
 let b=$("#ych-bar");
 document.documentElement.classList.toggle("ych-bar-up",!!(ADMIN&&BAR));
 if(!ADMIN||!BAR){if(b)b.remove();pill();return}
 if(!b){b=document.createElement("div");b.id="ych-bar";b.className="ych-ui ych-bar noprint";b.setAttribute("role","toolbar");b.setAttribute("aria-label","Edit "+REPO);document.body.appendChild(b)}
 b.innerHTML=`<button data-b="tog" aria-pressed="${EDIT}" title="${EDIT?"Editing is on. Tap to look at the site like a visitor":"Turn editing on"}">${EDIT?IC.pen:IC.look}<span>${EDIT?"Editing":"Look"}</span></button>
 <button data-b="undo" ${hist.length?"":"disabled"} title="Undo">${IC.undo}<span>Undo</span></button>
 <span class="sep"></span>
 <button data-b="design" aria-pressed="${TAB==="design"}" title="Colors, fonts, corners">${IC.pal}<span>Design</span></button>
 <button data-b="settings" aria-pressed="${TAB==="settings"}" title="Saving, PIN, admin button">${IC.gear}<span>Settings</span></button>
 <span class="sep"></span>
 <span class="ych-dot" id="ych-stat" role="status" title=""></span>
 <button class="done" data-b="done" title="Close the edit bar">Done</button>`;
 b.querySelector('[data-b="tog"]').onclick=()=>EDIT?stopEdit():startEdit();
 b.querySelector('[data-b="undo"]').onclick=undo;
 b.querySelector('[data-b="design"]').onclick=()=>TAB==="design"?closePanel():designBox();
 b.querySelector('[data-b="settings"]').onclick=()=>TAB==="settings"?closePanel():setBox();
 b.querySelector('[data-b="done"]').onclick=closeTool;
 b.querySelector("#ych-stat").onclick=()=>setBox();
 setStatus(status||"dev",statusMsg);pill();
}
function tip(){if(lget("tipSeen",false)||$("#ych-tip"))return;const t=document.createElement("div");t.id="ych-tip";t.className="ych-ui ych-tip";
 t.innerHTML=`<span>Tap words to change them. Tap a card or button to pick it, then use its little bar to drag it or hide it.</span><button>Got it</button>`;
 document.body.appendChild(t);t.querySelector("button").onclick=()=>{lset("tipSeen",true);t.remove()}}
/* only the thing under the pointer, or the picked thing, shows its handles */
let HOV=null;
function setHov(el){if(HOV===el)return;if(HOV)HOV.classList.remove("ych-hov");HOV=el;if(el)el.classList.add("ych-hov")}
function setPick(k){PICK=k;document.querySelectorAll(".ych-pick").forEach(e=>{if(e.dataset.ychk!==k)e.classList.remove("ych-pick")});if(k)document.querySelectorAll(".ych-blk").forEach(e=>{if(e.dataset.ychk===k)e.classList.add("ych-pick")})}

/* ---------- design box ---------- */
function designBox(){
 const body=panel("design","Design");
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
 if(CO()){CO().box();return}
 const body=panel("settings","Settings");const b={remove:closePanel};
 const own=lget("ghToken",""),borrowed=!own&&token();
 body.innerHTML=`<div class="ych-h4">Save to the live site</div><div id="ych-statlong" class="ych-stat"></div>
 <p>${own?"Your GitHub key is saved on this device.":borrowed?"Using the GitHub key you saved for made4u. If saving fails, add a key here that includes "+esc(REPO)+".":"Without a key, edits stay on this device only."} A key works for this device. Make one here: <a href="https://github.com/settings/personal-access-tokens/new?name=${esc(REPO)}-site&expires_in=365&contents=write" target="_blank" rel="noopener">Make a GitHub key</a> and give it <b>Contents: Read and write</b> for the <b>${esc(REPO)}</b> repo.</p>
 <input class="ych-in" id="ych-tok" type="text" name="gh-site-key" autocomplete="off" autocapitalize="none" spellcheck="false" data-1p-ignore data-lpignore="true" style="-webkit-text-security:disc" placeholder="${own?"Key saved. Paste a new one to replace it":"Paste your GitHub key"}">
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
 setStatus(status||"dev",statusMsg);
 $("#ych-toksave").onclick=()=>{const v=$("#ych-tok").value.trim();if(!v&&!token()){setStatus("err","Paste your GitHub key in the box first.");return}if(v&&!/^(github_pat_|gh[a-z]_)\w{20,}$/.test(v)){setStatus("err","That isn't a GitHub key. Copy the whole key from GitHub. It starts with github_pat_");return}if(v)lset("ghToken",v);const go=publish();setBox();Promise.resolve(go).then(()=>{if(window.PageEditor&&PageEditor.push)PageEditor.push()})};
 const del=$("#ych-tokdel");if(del)del.onclick=()=>{try{localStorage.removeItem(LSK("ghToken"))}catch(e){}setBox();setStatus("dev")};
 $("#ych-apisave").onclick=()=>{const v=$("#ych-api").value.trim();if(v&&!/^https:\/\/script\.google\.com\/.+\/exec/.test(v)){$("#ych-api").style.borderColor="#c0392b";$("#ych-api").value=v;$("#ych-api").placeholder="Paste the link that ends in /exec";return}snap();S.api=v;commit();setBox();if(window.YCH_DIR)window.YCH_DIR.refresh()};
 const off=$("#ych-apioff");if(off)off.onclick=()=>{snap();S.api="";commit();setBox();if(window.YCH_DIR)window.YCH_DIR.refresh()};
 const op=$("#ych-apiopen");if(op)op.onclick=()=>{stopEdit();location.hash="dir-admin"};
 body.querySelectorAll("[data-pill]").forEach(x=>x.onclick=()=>{snap();S.showPill=x.dataset.pill==="1";commit();setBox()});
 $("#ych-newpin").onclick=()=>{snap();S.pinH="";b.remove();pinBox()};
 $("#ych-lock").onclick=()=>{lock();b.remove()};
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
 if(t.closest(".ych-ui,.ych-free,.ych-bar"))return;
 if(t.closest(".ych-editing")||(ed&&e.detail===0&&t.contains(ed.sp))){e.preventDefault();e.stopPropagation();return}
 if(t.closest("input,select,textarea,.sv,.svbtn"))return;
 e.preventDefault();e.stopPropagation();
 const x=t.closest(".ych-x");if(x){const el=x.closest(".ych-blk"),k=el&&el.dataset.ychk;if(!k)return;snap();const i=S.hide.indexOf(k);if(i<0)S.hide.push(k);else S.hide.splice(i,1);commit();return}
 if(t.closest(".ych-grip"))return;
 const blk=t.closest(".ych-blk");setPick(blk?blk.dataset.ychk:"");
 const n=textAt(e.clientX,e.clientY);if(n)beginEdit(n);else finishEdit(true);
}
function onMove(e){if(!ADMIN||!EDIT||e.pointerType==="touch")return;const t=e.target;if(!t.closest||t.closest(".ych-ui,.ych-bar"))return;const h=t.closest(".ych-hd");setHov(h?h.closest(".ych-blk"):t.closest(".ych-blk"))}
function onKey(e){
 if(e.key==="Escape"&&EDIT&&!ed&&PICK){setPick("");return}
 if(!ed||!e.target.closest||!e.target.closest(".ych-editing"))return;
 e.stopPropagation();
 if(e.key===" "&&e.type==="keydown"){e.preventDefault();document.execCommand("insertText",false," ");return}
 if(e.key==="Enter"){e.preventDefault();document.execCommand("insertLineBreak")}
 else if(e.key==="Escape"){e.preventDefault();finishEdit(false)}
}
/* ---------- drag to move ---------- */
function dragStart(e,el){
 if(!el)return;const ty=el.dataset.ychk.split(":")[0],par=el.parentElement;
 const sib=()=>[...par.children].filter(c=>c.dataset&&c.dataset.ychk&&c.dataset.ychk.split(":")[0]===ty);
 const before=JSON.stringify(sib().map(c=>c.dataset.ychk));
 setPick(el.dataset.ychk);el.classList.add("ych-drag");document.documentElement.style.userSelect="none";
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
window.addEventListener("pointermove",onMove,{passive:true});
window.addEventListener("keydown",onKey,true);window.addEventListener("keyup",e=>{if(ed&&e.target.closest&&e.target.closest(".ych-editing")){e.stopPropagation();if(e.key===" ")e.preventDefault()}},true);
window.addEventListener("hashchange",e=>{if(location.hash==="#admin"){history.replaceState(null,"",location.pathname+location.search);try{route()}catch(_){}ADMIN?startEdit():pinBox()}else finishEdit(true)},true);
function boot(){
 prepCSS();applyDesign();applyData();
 try{route()}catch(e){}
 applyPage();pill();
 if(location.hash==="#admin"){history.replaceState(null,"",location.pathname+location.search);try{route()}catch(_){}ADMIN?startEdit():pinBox()}
 else if(ADMIN&&lget("toolOpen",false))drawTool();
}
window.addEventListener("beforeunload",()=>lset("toolOpen",!!$("#ych-bar")));
function lock(){ADMIN=false;lset("admin",false);if(window.PageEditor)window.PageEditor.setOn(false);closeTool();if(window.PageEditor)window.PageEditor.toggleBtn();pill()}
function designColors(){const cs=getComputedStyle(document.documentElement);return COLORS.map(([k,l,def])=>{let v=(S.design||{})[k]||cs.getPropertyValue("--"+k).trim()||def;try{const c=document.createElement("canvas").getContext("2d");c.fillStyle=v;v=c.fillStyle}catch(e){}return [k,l,String(v).toLowerCase()]})}
function setDesignColor(k,v){snap();S.design[k]=v;applyDesign();commit()}
function setMeta(kind,n,key,val){if(!ADMIN)return;S[kind]=S[kind]||{};const own=(S[kind][n]||{}),sm=kind==="plans"&&!own.nosample&&((window.YCH_SAMPLES||{})[n]||{})[key]||"";const cur=own[key]!=null?own[key]:sm;if(cur===(val||""))return;snap();const o=S[kind][n]=S[kind][n]||{};if(val)o[key]=val;else if(sm)o[key]="";else delete o[key];if(!Object.keys(o).length)delete S[kind][n];commit(false)}
function bindText(bind,val){if(!ADMIN)return;const [kind,n,key]=String(bind).split(":");val=(val||"").trim();snap();
 if(kind==="pf"||kind==="tf"){const box=kind==="pf"?"plans":"themes";S[box]=S[box]||{};const o=S[box][n]=S[box][n]||{};if(val&&!/^(Add a subtitle|Add a short description|Lesson plan)$/.test(val))o[key]=val;else delete o[key];if(!Object.keys(o).length)delete S[box][n]}
 else if(kind==="tn"||kind==="pn"){const box=kind==="tn"?"themes":"plans";S[box]=S[box]||{};const o=S[box][n]=S[box][n]||{};if(val)o.name=val;else delete o.name;if(!Object.keys(o).length)delete S[box][n]}
 else{let obj=null;(window.PE||[]).forEach(u=>{if(kind==="u"&&String(u.n)===n)obj=u;if(kind==="l")(u.lessons||[]).forEach(l=>{if(String(l.n)===n)obj=l})});if(!obj)return;
  const orig=(obj.__o&&obj.__o[key]!=null)?obj.__o[key]:obj[key];S.text=S.text||{};if(!val||val===orig)delete S.text[orig];else S.text[orig]=val}
 commit(true)}
function setLanyard(o){if(!ADMIN)return;snap();S.lanyard=o;commit(false)}
function setShopping(o){if(!ADMIN)return;snap();S.shopping=o;commit(false)}
function setTraining(o){if(!ADMIN)return;snap();S.training=o;commit(false)}
function setConnect(o){if(!ADMIN)return;snap();S.connect=o;commit(false)}
function setVisuals(o){if(!ADMIN)return;snap();S.visuals=o;commit(false)}
function addPlan(o){if(!ADMIN)return 0;snap();S.plans=S.plans||{};let n=1000;while(S.plans[n])n++;const c={};Object.keys(o||{}).forEach(k=>{if(o[k])c[k]=o[k]});c.cat=String((o||{}).cat||"");S.plans[n]=c;commit(false);return n}
function delPlan(n){if(!ADMIN||!S.plans||!S.plans[n])return;snap();delete S.plans[n];commit(false)}
function setCalendar(o){if(!ADMIN)return;snap();S.calendar=o;commit(false)}
window.YCH_EDIT={get site(){return S},setCalendar,setMeta,addPlan,delPlan,setLanyard,setVisuals,setShopping,setTraining,setConnect,bindText,designColors,setDesignColor,token,isAdmin:()=>ADMIN,askPin:cb=>{AFTERPIN=cb||null;pinBox()},design:()=>designBox(),settings:()=>setBox(),lock,
 setSite(s){const pin=S.pinH;S=norm(s);S.pinH=pin;hist=[];applyDesign();rerender()},begin(cb){ADMIN=true;AFTERPIN=cb||null;startEdit()}};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
})();
