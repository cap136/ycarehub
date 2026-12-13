/* ycarehub director profiles (works on every copy of the site)
   Sign in / Ask to join (Girls Hub style: you get a PIN once, then change it).
   #me        My page: my profile (tap to change), private notes, saved lessons and my week
   #directors Directors board: share with the other directors on this copy, plus who's here
   #dir-ID    another director's page
   #dir-admin Admin: join requests, people, posts waiting, settings, and (main site owner) every copy
   Data: this copy's Google Sheet through its Apps Script web app (Admin > Settings > Director profiles).
   No student information anywhere. */
(function(){
"use strict";
const LS=k=>"ych-dir-"+k;
const lget=(k,d)=>{try{const v=localStorage.getItem(LS(k));return v?JSON.parse(v):d}catch(e){return d}};
const lset=(k,v)=>{try{localStorage.setItem(LS(k),JSON.stringify(v))}catch(e){}};
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const $=s=>document.querySelector(s);
const API=()=>{try{const s=window.YCH_EDIT&&window.YCH_EDIT.site;return (s&&s.api)||(window.YCH_SITE&&window.YCH_SITE.api)||""}catch(e){return ""}};
const pic=id=>id?"https://lh3.googleusercontent.com/d/"+encodeURIComponent(id)+"=w800":"";
const ago=t=>{if(!t)return "";const m=Math.round((Date.now()-t)/60000);if(m<1)return "just now";if(m<60)return m+" min ago";const h=Math.floor(m/60);if(h<24)return h+" hr"+(m%60?" "+(m%60)+" min":"")+" ago";const d=Math.floor(h/24);return d<7?d+" day"+(d>1?"s":"")+" ago":new Date(t).toLocaleDateString()};
let TOKEN=lget("token",""),ME=null,MINE=null,BOARD=null,ADMINV=null,COPIES=null,MANAGE=null;
const V=()=>document.getElementById("view");

/* ---------- styles ---------- */
const st=document.createElement("style");st.textContent=`
.yd-av{display:inline-grid;place-items:center;border-radius:50%;border:3px solid var(--line);background:var(--c,#0d8f8a);color:#fff;font-weight:900;overflow:hidden;flex:none;font-family:"Lilita One",sans-serif}
.yd-av img{width:100%;height:100%;object-fit:cover}
.mastbtns .yd-mbtn{display:inline-flex;align-items:center;gap:8px}
.mastbtns .yd-mbtn .yd-av{width:28px;height:28px;font-size:13px;border-width:2px}
.yd-page{margin:8px 0 30px}
.yd-tabs{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 14px}
.yd-tabs button{border:3px solid var(--line);background:var(--card);color:var(--ink);border-radius:12px;padding:8px 14px;font-weight:900;min-height:44px;cursor:pointer}
.yd-tabs button.on{background:var(--teal);color:#fff}
.yd-card{background:var(--card);border:3px solid var(--line);border-radius:16px;padding:14px 16px;margin:0 0 14px;box-shadow:4px 4px 0 var(--line)}
.yd-hero{border:3px solid var(--line);border-radius:18px;overflow:hidden;background:var(--card);box-shadow:5px 5px 0 var(--line);margin-bottom:16px}
.yd-banner{height:110px;background:var(--c,#0d8f8a)}
.yd-banner.dots{background-image:radial-gradient(rgba(255,255,255,.35) 3px,transparent 3.5px);background-size:22px 22px}
.yd-banner.stripes{background-image:repeating-linear-gradient(45deg,rgba(255,255,255,.25) 0 12px,transparent 12px 24px)}
.yd-banner.waves{background-image:radial-gradient(circle at 50% 120%,rgba(255,255,255,.3) 30%,transparent 31%);background-size:60px 40px}
.yd-banner.grid{background-image:linear-gradient(rgba(255,255,255,.25) 2px,transparent 2px),linear-gradient(90deg,rgba(255,255,255,.25) 2px,transparent 2px);background-size:26px 26px}
.yd-herobody{display:flex;gap:16px;align-items:flex-end;padding:0 18px 16px;margin-top:-46px;flex-wrap:wrap}
.yd-herobody .yd-av{width:104px;height:104px;font-size:40px;border-width:4px}
.yd-who{flex:1;min-width:200px}
.yd-who h2{font-size:32px;margin:50px 0 2px}
.yd-who .yd-sub{font-weight:800;color:var(--mute)}
.yd-ed{border-radius:6px;padding:0 3px;outline:2px dashed transparent;min-width:2ch;display:inline-block}
.yd-ed[contenteditable=true]:hover{outline-color:rgba(13,143,138,.5)}
.yd-ed[contenteditable=true]:focus{outline:3px solid var(--yel);background:light-dark(#fffbe0,#33301a)}
.yd-ed:empty:before{content:attr(data-ph);color:var(--mute);font-weight:700}
.yd-block{display:block;white-space:pre-wrap}
.yd-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:12px}
.yd-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.yd-mute{color:var(--mute);font-weight:700;font-size:14px}
.yd-note{background:light-dark(#fffdf0,#2a2a1c);border:3px solid var(--line);border-radius:14px;padding:10px 12px;display:flex;flex-direction:column;gap:6px;min-height:150px}
.yd-note.pin{background:light-dark(#fff3b0,#3a3518)}
.yd-note h4{font-size:19px;margin:0}
.yd-note .yd-ed{font-weight:700}
.yd-note .yd-foot{margin-top:auto;display:flex;gap:6px;align-items:center;justify-content:space-between}
.yd-small{border:2px solid var(--line);background:var(--card);color:var(--ink);border-radius:9px;padding:4px 10px;font-weight:900;font-size:13px;min-height:34px;cursor:pointer}
.yd-small.on{background:var(--teal);color:#fff}.yd-small.warn{background:var(--no)}
.yd-week{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.yd-day{border:3px solid var(--line);border-radius:14px;background:var(--card);padding:8px;min-height:120px}
.yd-day h4{margin:0 0 6px;font-size:18px}
.yd-day.drop{outline:4px solid var(--yel)}
.yd-item{border:2px solid var(--line);border-radius:10px;padding:6px 8px;margin:0 0 6px;background:var(--soft);font-weight:800;font-size:14px;display:flex;flex-direction:column;gap:4px;cursor:grab;touch-action:none}
.yd-item a,.yd-item button.lnk{font-weight:900}
.yd-item.drag{opacity:.6}
.yd-post{display:flex;gap:12px}
.yd-post .yd-av{width:46px;height:46px;font-size:18px}
.yd-post .yd-main{flex:1;min-width:0}
.yd-post .yd-text{white-space:pre-wrap;font-weight:700;margin:4px 0 8px;overflow-wrap:anywhere}
.yd-post img.yd-ph{max-width:100%;max-height:420px;border:3px solid var(--line);border-radius:12px;display:block;margin:6px 0}
.yd-cm{border-top:2px dashed var(--line);margin-top:8px;padding-top:6px}
.yd-cm p{margin:4px 0;font-weight:700}
.yd-in,.yd-ta{width:100%;border:3px solid var(--line);border-radius:12px;padding:10px;font:inherit;font-weight:700;background:var(--card);color:var(--ink)}
.yd-ta{min-height:90px;resize:vertical}
.yd-pend{background:var(--soft);border:2px dashed var(--line);border-radius:10px;padding:2px 8px;font-size:12px;font-weight:900}
.yd-people{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:10px}
.yd-person{display:flex;gap:10px;align-items:center;border:3px solid var(--line);border-radius:14px;padding:8px 10px;background:var(--card);cursor:pointer;text-align:left;color:var(--ink);font:inherit}
.yd-person .yd-av{width:44px;height:44px;font-size:18px}
.yd-person b{display:block}
.yd-tbl{width:100%;border-collapse:collapse;font-weight:700}
.yd-tbl th,.yd-tbl td{border:2px solid var(--line);padding:6px 8px;text-align:left;vertical-align:middle}
.yd-tbl th{background:var(--soft)}
.yd-wrap{overflow-x:auto}
.yd-pinmsg{background:var(--ok);border:3px solid var(--line);border-radius:12px;padding:10px 12px;margin:10px 0;font-weight:800}
.yd-pinmsg textarea{width:100%;min-height:70px;margin-top:6px;border:2px solid var(--line);border-radius:8px;padding:6px;font:inherit}
.yd-err{color:#c0392b;font-weight:800}
.yd-modal{position:fixed;inset:0;background:rgba(10,20,20,.55);z-index:990;display:grid;place-items:center;padding:14px}
.yd-mbox{background:var(--card);color:var(--ink);border:4px solid var(--line);border-radius:18px;box-shadow:6px 6px 0 var(--line);padding:16px 18px;width:min(420px,100%);max-height:calc(100vh - 28px);overflow:auto}
.yd-mbox h2{font-size:28px;margin:0 0 8px}
.yd-mbox label{display:block;font-weight:900;margin:8px 0 4px}
.yd-crop{position:relative;width:240px;height:240px;margin:8px auto;border-radius:50%;overflow:hidden;border:4px solid var(--line);touch-action:none;cursor:grab;background:#ddd}
.yd-crop img{position:absolute;left:0;top:0;transform-origin:0 0;user-select:none;pointer-events:none;max-width:none}
.yd-save{display:inline-flex;align-items:center;gap:6px}
.yd-save svg{width:18px;height:18px}
@media print{.yd-mbtn,.yd-savebtn{display:none!important}}
`;document.head.appendChild(st);

const IC={star:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>',
 starOn:'<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/></svg>'};

/* ---------- API ---------- */
async function api(action,data={},opt={}){
 const url=opt.url||API();if(!url)throw new Error("Director profiles aren't set up on this site yet.");
 const body={action,...data};if(opt.key)body.ownerKey=opt.key;else body.token=TOKEN;
 const r=await fetch(url,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(body)});
 const j=await r.json();
 if(!j.ok){if(j.signin&&!opt.key){signOut(true)}throw new Error(j.error||"Something went wrong.")}
 return j;
}
function toast(msg,bad){let t=$("#yd-toast");if(!t){t=document.createElement("div");t.id="yd-toast";t.className="ych-free";t.style.cssText="position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:995;border:3px solid var(--line);border-radius:12px;padding:10px 16px;font-weight:900;box-shadow:4px 4px 0 var(--line);max-width:90vw";document.body.appendChild(t)}
 t.style.background=bad?"var(--no)":"var(--ok)";t.style.color="var(--ink)";t.textContent=msg;t.style.display="";clearTimeout(t._h);t._h=setTimeout(()=>t.style.display="none",bad?6000:2600)}
const av=(p,size)=>{const n=(p&&p.name||"?").trim(),ini=n.split(/\s+/).map(w=>w[0]).slice(0,2).join("").toUpperCase();return `<span class="yd-av" style="--c:${esc(p&&p.color||"#0d8f8a")}${size?`;width:${size}px;height:${size}px`:""}">${p&&p.photoId?`<img src="${esc(pic(p.photoId))}" alt="">`:esc(ini)}</span>`};

/* ---------- top bar button ---------- */
function mastBtn(){
 const box=document.querySelector(".mast .mastbtns");if(!box)return;
 let b=box.querySelector(".yd-mbtn");
 if(!API()){if(b)b.remove();return}
 if(!b){b=document.createElement("button");b.className="btn ghost yd-mbtn ych-free";box.appendChild(b);b.onclick=()=>{TOKEN?location.hash="me":gate()}}
 b.innerHTML=TOKEN&&ME?`${av(ME)}<span>My page</span>`:TOKEN?"My page":"Director sign in";
}

/* ---------- sign in / join / change PIN ---------- */
function modal(html){closeModal();const m=document.createElement("div");m.className="yd-modal ych-free";m.id="yd-modal";m.innerHTML=`<div class="yd-mbox" role="dialog" aria-modal="true">${html}</div>`;document.body.appendChild(m);m.addEventListener("click",e=>{if(e.target===m)closeModal()});return m}
function closeModal(){const m=$("#yd-modal");if(m)m.remove()}
async function gate(tab){
 let needs=false,title="Directors";try{const h=await api("hello");needs=h.needsCode;title=h.title||title}catch(e){if(!API())return toast(e.message,true)}
 const t=tab||"in";
 const m=modal(`<h2>${t==="in"?"Sign in":"Ask to join"}</h2><p class="yd-mute">${esc(title)} on this site. ${t==="in"?"Use the name and PIN you were given.":"Your request goes to the person who runs this site. They'll send you a PIN."}</p>
 <label for="yd-n">Your name</label><input class="yd-in" id="yd-n" autocomplete="name">
 ${t==="in"?`<label for="yd-p">PIN</label><input class="yd-in" id="yd-p" type="password" inputmode="numeric" autocomplete="current-password">`:`<label for="yd-s">Your site</label><input class="yd-in" id="yd-s" placeholder="Site or program name"><label for="yd-note">Note (optional)</label><input class="yd-in" id="yd-note" placeholder="Who you are, how you know us">${needs?`<label for="yd-c">Join code</label><input class="yd-in" id="yd-c">`:""}`}
 <p class="yd-err" id="yd-e"></p>
 <div class="yd-row"><button class="btn" id="yd-go">${t==="in"?"Sign in":"Send my request"}</button><button class="btn ghost" id="yd-sw">${t==="in"?"New? Ask to join":"I have a PIN"}</button></div>`);
 m.querySelector("#yd-sw").onclick=()=>gate(t==="in"?"join":"in");
 const go=async()=>{const e=m.querySelector("#yd-e");e.textContent="";const name=m.querySelector("#yd-n").value.trim();
  try{if(t==="in"){const j=await api("login",{name,pin:m.querySelector("#yd-p").value});TOKEN=j.token;lset("token",TOKEN);closeModal();await loadMe(true);if(j.mustChange)pinBox(true);else{toast("Signed in.");if(!/^#(me|directors|dir-)/.test(location.hash))location.hash="me";else route()}}
   else{const c=m.querySelector("#yd-c");await api("join",{name,site:m.querySelector("#yd-s").value,note:m.querySelector("#yd-note").value,code:c?c.value:""});m.querySelector(".yd-mbox").innerHTML=`<h2>Request sent</h2><p>The person who runs this site will send you a PIN. Then tap <b>Director sign in</b> and use your name and that PIN.</p><button class="btn" id="yd-ok">OK</button>`;m.querySelector("#yd-ok").onclick=closeModal}}
  catch(err){e.textContent=err.message}};
 m.querySelector("#yd-go").onclick=go;m.querySelectorAll("input").forEach(i=>i.onkeydown=ev=>{if(ev.key==="Enter")go()});
 setTimeout(()=>m.querySelector("#yd-n").focus(),30);
}
function pinBox(must){
 const m=modal(`<h2>${must?"Make your own PIN":"Change my PIN"}</h2><p class="yd-mute">${must?"The PIN you were sent works once. Pick your own (4 to 8 numbers).":"4 to 8 numbers."}</p>
 ${must?"":`<label for="yd-o">Current PIN</label><input class="yd-in" id="yd-o" type="password" inputmode="numeric">`}
 <label for="yd-p1">New PIN</label><input class="yd-in" id="yd-p1" type="password" inputmode="numeric"><label for="yd-p2">New PIN again</label><input class="yd-in" id="yd-p2" type="password" inputmode="numeric">
 <p class="yd-err" id="yd-e"></p><button class="btn" id="yd-go">Save my PIN</button>`);
 m.querySelector("#yd-go").onclick=async()=>{const e=m.querySelector("#yd-e"),a=m.querySelector("#yd-p1").value.trim();if(a!==m.querySelector("#yd-p2").value.trim()){e.textContent="Those don't match.";return}
  try{await api("changePin",{pin:a,oldPin:must?"":m.querySelector("#yd-o").value});closeModal();toast("PIN saved.");if(must)location.hash="me";await loadMe()}catch(err){e.textContent=err.message}};
}
function signOut(quiet){TOKEN="";ME=null;MINE=null;BOARD=null;lset("token","");mastBtn();if(!quiet)toast("Signed out.");if(/^#(me|directors|dir-)/.test(location.hash))route()}

/* ---------- settings that follow you (Adapt, answer ways, scores, saved bag...) ---------- */
const SKIP=/^ych-(dir-|siteDraft|ghToken|admin|box-|toolOpen|lastPub)/;
function snapPrefs(){const o={};for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k&&k.startsWith("ych-")&&!SKIP.test(k))o[k]=localStorage.getItem(k)}return o}
let lastPush="";
function applyServerPrefs(p){
 if(!p||typeof p!=="object"||!Object.keys(p).length){return false}
 const cur=snapPrefs();let changed=false;
 Object.keys(p).forEach(k=>{if(!k.startsWith("ych-")||SKIP.test(k))return;if(cur[k]!==p[k]){try{localStorage.setItem(k,p[k]);changed=true}catch(e){}}});
 lastPush=JSON.stringify(Object.assign(snapPrefs()));
 return changed;
}
async function pushPrefs(beacon){
 if(!TOKEN||!API()||!ME)return;const s=JSON.stringify(snapPrefs());if(s===lastPush)return;lastPush=s;
 const body=JSON.stringify({action:"prefs",token:TOKEN,prefs:JSON.parse(s)});
 try{await fetch(API(),{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body,keepalive:!!beacon&&body.length<60000})}catch(e){}
}
setInterval(()=>pushPrefs(),20000);
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")pushPrefs(true)});

async function loadMe(fromSignIn){
 if(!TOKEN||!API())return null;
 try{const j=await api("me");ME=j.me;MINE=j;lset("me",{name:ME.name,color:ME.color,photoId:ME.photoId});
  const p=j.me.prefs||{};
  if(Object.keys(p).length){if(applyServerPrefs(p)&&fromSignIn){toast("Your settings are here. Reloading...");setTimeout(()=>location.reload(),900)}}
  else{lastPush="";pushPrefs()}
  mastBtn();saveBtn();return j}catch(e){mastBtn();return null}
}

/* ---------- save lessons and games from their pages ---------- */
function pageLabel(){const h=document.querySelector("#view .ucover h2, #view .card h2, #view h2");const k=document.querySelector("#view .ucover .chip");return ((k?k.textContent.trim()+": ":"")+(h?h.textContent.trim():location.hash.slice(1))).slice(0,150)}
function saveBtn(){
 const cr=document.getElementById("crumbs");if(!cr)return;let b=cr.querySelector(".yd-savebtn");
 const ref=location.hash.slice(1),ok=TOKEN&&ME&&MINE&&/^(l\d+(-[\w]+)*|u\d+)$/.test(ref)&&!/-r-/.test(ref);
 if(!ok){if(b)b.remove();return}
 const saved=MINE.saves.some(s=>s.ref===ref);
 if(!b){b=document.createElement("button");b.className="yd-savebtn ych-free";b.style.cssText="border:2px solid var(--line);background:var(--card);color:var(--ink);border-radius:10px;padding:6px 12px;min-height:44px;font-weight:900;cursor:pointer";cr.appendChild(b)}
 b.innerHTML=`<span class="yd-save">${saved?IC.starOn:IC.star}${saved?"Saved":"Save to my lessons"}</span>`;b.setAttribute("aria-pressed",saved);
 b.onclick=async()=>{try{const j=saved?await api("unsave",{ref}):await api("save",{ref,label:pageLabel()});MINE=j;saveBtn();toast(saved?"Removed from your lessons.":"Saved to your lessons. Find it on My page.")}catch(e){toast(e.message,true)}};
}

/* ---------- photo crop (zoom + drag) ---------- */
function cropper(file,done){
 const url=URL.createObjectURL(file);
 const m=modal(`<h2>Your picture</h2><p class="yd-mute">Drag to move it. Use the slider to zoom.</p><div class="yd-crop" id="yd-crop"><img id="yd-ci" src="${url}" alt=""></div><input type="range" id="yd-z" min="1" max="4" step="0.01" value="1" style="width:100%" aria-label="Zoom"><div class="yd-row" style="margin-top:8px"><button class="btn" id="yd-use">Use this picture</button><button class="btn ghost" id="yd-cx">Cancel</button></div>`);
 const img=m.querySelector("#yd-ci"),box=m.querySelector("#yd-crop"),Z=m.querySelector("#yd-z");let base=1,z=1,x=0,y=0,d=null;const S=240;
 const draw=()=>{const w=img.naturalWidth*base*z,h=img.naturalHeight*base*z;x=Math.min(0,Math.max(S-w,x));y=Math.min(0,Math.max(S-h,y));img.style.transform=`translate(${x}px,${y}px) scale(${base*z})`};
 img.onload=()=>{base=S/Math.min(img.naturalWidth,img.naturalHeight);x=(S-img.naturalWidth*base)/2;y=(S-img.naturalHeight*base)/2;draw()};
 Z.oninput=()=>{const nz=+Z.value,cx=S/2,cy=S/2;x=cx-(cx-x)*nz/z;y=cy-(cy-y)*nz/z;z=nz;draw()};
 box.onpointerdown=e=>{d={x:e.clientX-x,y:e.clientY-y};box.setPointerCapture(e.pointerId)};
 box.onpointermove=e=>{if(!d)return;x=e.clientX-d.x;y=e.clientY-d.y;draw()};box.onpointerup=box.onpointercancel=()=>d=null;
 box.onwheel=e=>{e.preventDefault();Z.value=Math.min(4,Math.max(1,z*(e.deltaY<0?1.08:.92)));Z.oninput()};
 m.querySelector("#yd-cx").onclick=()=>{closeModal();URL.revokeObjectURL(url)};
 m.querySelector("#yd-use").onclick=()=>{const c=document.createElement("canvas");c.width=c.height=480;const k=480/S,s=base*z;c.getContext("2d").drawImage(img,-x/s,-y/s,S/s,S/s,0,0,480,480);closeModal();URL.revokeObjectURL(url);done(c.toDataURL("image/jpeg",.86))};
}
async function shrink(file,max){const img=await createImageBitmap(file);const k=Math.min(1,max/Math.max(img.width,img.height));const c=document.createElement("canvas");c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext("2d").drawImage(img,0,0,c.width,c.height);return c.toDataURL("image/jpeg",.85)}

/* ---------- pages ---------- */
function shell(active,inner){
 const admin=MINE&&MINE.admin;
 return `<div class="yd-page ych-free"><div class="yd-tabs" role="tablist">${[["me","My page"],["directors","Directors"]].concat(admin?[["dir-admin","Admin"]]:[]).map(([h,t])=>`<button data-yd-go="${h}" class="${active===h?"on":""}" ${active===h?'aria-current="page"':""}>${t}</button>`).join("")}<button data-yd-act="out" style="margin-left:auto">Sign out</button></div>${inner}</div>`}
function crumbsTo(t){try{crumbs()}catch(e){}const c=document.getElementById("crumbs");if(c&&!c.querySelector(".yd-crumb")){const s=document.createElement("b");s.className="yd-crumb ych-free";s.textContent=t;c.appendChild(s)}}
function notReady(){V().innerHTML=`<div class="yd-page ych-free"><div class="yd-card"><h2>Director profiles</h2><p>${API()?"Sign in to see your page and the Directors board.":"Director profiles aren't turned on for this site yet. The site's admin can turn them on in Admin, Settings."}</p>${API()?`<div class="yd-row"><button class="btn" data-yd-act="signin">Director sign in</button><button class="btn ghost" data-yd-act="join">Ask to join</button></div>`:""}</div></div>`}
let myTab=lget("myTab","page");
async function myPage(){
 crumbsTo("My page");
 if(!TOKEN||!API())return notReady();
 if(!MINE){V().innerHTML=shell("me",`<p class="yd-mute">Loading your page...</p>`);await loadMe();if(!MINE)return notReady()}
 const p=MINE.me;
 const banners=["","dots","stripes","waves","grid"];
 const hero=`<section class="yd-hero" style="--c:${esc(p.color)}"><div class="yd-banner ${esc(p.banner)}"></div><div class="yd-herobody">
  <button class="yd-small" id="yd-photo" style="padding:0;border:0;background:none;border-radius:50%" aria-label="Change my picture">${av(p)}</button>
  <div class="yd-who"><h2><span class="yd-ed" contenteditable="true" data-f="name" data-ph="Your name">${esc(p.name)}</span></h2>
  <div class="yd-sub"><span class="yd-ed" contenteditable="true" data-f="job" data-ph="Your title (Site Director)">${esc(p.job)}</span> at <span class="yd-ed" contenteditable="true" data-f="site" data-ph="Your site">${esc(p.site)}</span></div></div>
  <div class="yd-row"><label class="yd-small" style="display:inline-flex;align-items:center;gap:6px">Color <input type="color" id="yd-col" value="${esc(p.color)}" style="width:34px;height:24px;border:0;padding:0;background:none"></label><select class="yd-small" id="yd-ban" aria-label="Banner pattern">${banners.map(b=>`<option value="${b}" ${b===p.banner?"selected":""}>${b?b[0].toUpperCase()+b.slice(1):"Plain banner"}</option>`).join("")}</select></div>
 </div></section><input type="file" accept="image/*" id="yd-file" hidden>`;
 const tabs=`<div class="yd-tabs">${[["page","About me"],["notes","My notes"],["saved","My lessons and week"]].map(([k,t])=>`<button data-yd-my="${k}" class="${myTab===k?"on":""}">${t}</button>`).join("")}</div>`;
 let body="";
 if(myTab==="page")body=`<div class="yd-card"><h3>About me</h3><span class="yd-ed yd-block" contenteditable="true" data-f="bio" data-ph="Tap to write a little about you and your site.">${esc(p.bio)}</span></div>
  <div class="yd-card"><h3>What I'm working on</h3><span class="yd-ed yd-block" contenteditable="true" data-f="working" data-ph="Tap to share a goal or what you're trying this month.">${esc(p.working)}</span></div>
  <div class="yd-card"><h3>My account</h3><p class="yd-mute">Your Adapt choices, answer ways and other site settings follow you to any device you sign in on. Your notes are private: only you can see them.</p><div class="yd-row"><button class="yd-small" data-yd-act="pin">Change my PIN</button><button class="yd-small" data-yd-act="out">Sign out</button><button class="yd-small warn" data-yd-act="leave">Leave and delete my profile</button></div><div id="yd-leave"></div></div>`;
 else if(myTab==="notes"){const ns=MINE.notes.slice().sort((a,b)=>(b.pinned-a.pinned)||(b.updated-a.updated));
  body=`<div class="yd-row" style="margin-bottom:10px"><button class="btn" data-yd-act="newnote">New note</button><span class="yd-mute">Only you can see your notes. Tap to write, tap off to save.</span></div><div class="yd-grid">${ns.map(n=>`<div class="yd-note ${n.pinned?"pin":""}" data-note="${esc(n.id)}"><h4><span class="yd-ed" contenteditable="true" data-nf="title" data-ph="Title">${esc(n.title)}</span></h4><span class="yd-ed yd-block" contenteditable="true" data-nf="text" data-ph="Tap to write...">${esc(n.text)}</span><div class="yd-foot"><span class="yd-mute">${esc(ago(n.updated))}</span><span class="yd-row"><button class="yd-small ${n.pinned?"on":""}" data-yd-act="pinnote">${n.pinned?"Pinned":"Pin"}</button><button class="yd-small warn" data-yd-act="delnote">Delete</button></span></div></div>`).join("")||`<p class="yd-mute">No notes yet.</p>`}</div>`}
 else{const days=["Mon","Tue","Wed","Thu","Fri"],by=d=>MINE.saves.filter(s=>(s.day||"")===d);
  const item=s=>`<div class="yd-item" data-save="${esc(s.id)}"><span>${esc(s.label||s.ref)}</span><span class="yd-row"><button class="yd-small" data-yd-open="${esc(s.ref)}">Open</button><select class="yd-small" data-yd-day="${esc(s.id)}" aria-label="Day">${[""].concat(days,["Sat","Sun"]).map(d=>`<option value="${d}" ${d===(s.day||"")?"selected":""}>${d||"No day"}</option>`).join("")}</select><button class="yd-small warn" data-yd-unsave="${esc(s.ref)}" aria-label="Remove">Remove</button></span></div>`;
  body=`<div class="yd-card"><h3>My week</h3><p class="yd-mute">Drag a lesson onto a day, or pick the day on it. Save lessons and games with the star button at the top of their pages.</p><div class="yd-week">${days.map(d=>`<div class="yd-day" data-dday="${d}"><h4>${d}</h4>${by(d).map(item).join("")}</div>`).join("")}</div></div>
  <div class="yd-card"><h3>Saved, no day yet</h3><div class="yd-day" data-dday="" style="min-height:70px">${by("").concat(MINE.saves.filter(s=>s.day==="Sat"||s.day==="Sun")).map(item).join("")||`<p class="yd-mute">Nothing here. Open a lesson or game and tap <b>Save to my lessons</b>.</p>`}</div></div>`}
 V().innerHTML=shell("me",hero+tabs+body);
 wireEd(V(),async(f,v)=>{try{MINE=await api("profile",{[f]:v});ME=MINE.me;mastBtn();toast("Saved.")}catch(e){toast(e.message,true);myPage()}});
 const col=$("#yd-col");col.oninput=()=>{document.querySelector(".yd-hero").style.setProperty("--c",col.value)};col.onchange=async()=>{try{MINE=await api("profile",{color:col.value});ME=MINE.me;mastBtn();myPage()}catch(e){toast(e.message,true)}};
 $("#yd-ban").onchange=async e=>{try{MINE=await api("profile",{banner:e.target.value});myPage()}catch(er){toast(er.message,true)}};
 $("#yd-photo").onclick=()=>$("#yd-file").click();
 $("#yd-file").onchange=e=>{const f=e.target.files[0];if(!f)return;cropper(f,async data=>{toast("Saving your picture...");try{const u=await api("upload",{photo:data});MINE=await api("profile",{photoId:u.photoId});ME=MINE.me;mastBtn();myPage()}catch(er){toast(er.message,true)}})};
 V().querySelectorAll("[data-note]").forEach(card=>wireEd(card,async()=>{const id=card.dataset.note,n=MINE.notes.find(x=>x.id===id);try{MINE=await api("noteSave",{id,title:card.querySelector('[data-nf="title"]').innerText.trim(),text:card.querySelector('[data-nf="text"]').innerText.trim(),pinned:n&&n.pinned})}catch(e){toast(e.message,true)}},"nf"));
 V().querySelectorAll("[data-yd-day]").forEach(s=>s.onchange=async()=>{try{MINE=await api("day",{id:s.dataset.ydDay,day:s.value});myPage()}catch(e){toast(e.message,true)}});
 dragDays();
}
function wireEd(root,save,attr){attr=attr||"f";root.querySelectorAll(`[data-${attr}]`).forEach(el=>{let before=el.innerText.trim();
 el.addEventListener("keydown",e=>{e.stopPropagation();if(e.key==="Enter"&&!el.classList.contains("yd-block")){e.preventDefault();el.blur()}if(e.key==="Escape"){el.innerText=before;el.blur()}});
 el.addEventListener("keyup",e=>e.stopPropagation());
 el.addEventListener("paste",e=>{e.preventDefault();document.execCommand("insertText",false,(e.clipboardData||window.clipboardData).getData("text"))});
 el.addEventListener("blur",()=>{const v=el.innerText.trim();if(v===before)return;before=v;save(el.dataset[attr],v)})})}
function dragDays(){
 V().querySelectorAll(".yd-item").forEach(it=>it.addEventListener("pointerdown",e=>{if(e.target.closest("button,select,a"))return;e.preventDefault();
  it.classList.add("drag");const ghost=it.cloneNode(true);ghost.style.cssText=`position:fixed;z-index:999;pointer-events:none;width:${it.offsetWidth}px;left:${e.clientX-20}px;top:${e.clientY-14}px;opacity:.9`;document.body.appendChild(ghost);let over=null;
  const mv=ev=>{ghost.style.left=(ev.clientX-20)+"px";ghost.style.top=(ev.clientY-14)+"px";const el=document.elementFromPoint(ev.clientX,ev.clientY),d=el&&el.closest(".yd-day");if(over&&over!==d)over.classList.remove("drop");over=d;if(d)d.classList.add("drop")};
  const up=async()=>{document.removeEventListener("pointermove",mv);document.removeEventListener("pointerup",up);ghost.remove();it.classList.remove("drag");if(!over)return;over.classList.remove("drop");const day=over.dataset.dday;const s=MINE.saves.find(x=>x.id===it.dataset.save);if(!s||(s.day||"")===day)return;s.day=day;myPage();try{MINE=await api("day",{id:s.id,day});myPage()}catch(er){toast(er.message,true)}};
  document.addEventListener("pointermove",mv);document.addEventListener("pointerup",up)}))}

function postHtml(p,people,canAdmin){const a=people.find(x=>x.id===p.uid)||{name:"Someone"};
 return `<article class="yd-card" data-post="${esc(p.id)}"><div class="yd-post">${av(a)}<div class="yd-main"><div class="yd-row" style="justify-content:space-between"><span><button class="lnk" data-yd-go="dir-${esc(a.id||"")}" style="font-weight:900;background:none;border:0;padding:0;color:var(--ink);cursor:pointer;text-decoration:underline">${esc(a.name)}</button> <span class="yd-mute">${esc(a.site||"")}${a.site?" · ":""}${esc(ago(p.ts))}</span></span>${p.status==="pending"?'<span class="yd-pend">Waiting for approval</span>':""}</div>
 ${p.text?`<p class="yd-text">${esc(p.text)}</p>`:""}${p.photoId?`<img class="yd-ph" src="${esc(pic(p.photoId))}" alt="">`:""}
 ${p.ref?`<p><button class="yd-small" data-yd-open="${esc(p.ref)}">Open: ${esc(p.refLabel||p.ref)}</button></p>`:""}
 <div class="yd-row"><button class="yd-small ${p.mine?"on":""}" data-yd-thanks="${esc(p.id)}" aria-pressed="${!!p.mine}">Thanks${p.thanks?" · "+p.thanks:""}</button>${p.uid===(ME&&ME.id)||canAdmin?`<button class="yd-small warn" data-yd-delpost="${esc(p.id)}">Remove</button>`:""}${canAdmin&&p.status==="pending"?`<button class="yd-small on" data-yd-okpost="${esc(p.id)}">Approve</button>`:""}</div>
 <div class="yd-cm">${(p.comments||[]).map(c=>{const ca=people.find(x=>x.id===c.uid)||{name:"Someone"};return `<p><b>${esc(ca.name)}</b> ${esc(c.text)} <span class="yd-mute">${esc(ago(c.ts))}</span>${c.uid===(ME&&ME.id)||canAdmin?` <button class="yd-small" data-yd-delcm="${esc(c.id)}" aria-label="Remove reply">Remove</button>`:""}</p>`}).join("")}
 <div class="yd-row"><input class="yd-in" data-yd-reply="${esc(p.id)}" placeholder="Reply..." style="flex:1;padding:6px 10px"></div></div></div></div></article>`}
async function board(){
 crumbsTo("Directors");
 if(!TOKEN||!API())return notReady();
 if(!MINE)await loadMe();
 V().innerHTML=shell("directors",`<p class="yd-mute">Loading...</p>`);
 try{BOARD=await api("board")}catch(e){V().innerHTML=shell("directors",`<p class="yd-err">${esc(e.message)}</p>`);return}
 const B=BOARD,saves=(MINE&&MINE.saves)||[];
 V().innerHTML=shell("directors",`<div class="yd-card"><h2 style="margin:0">${esc(B.title)}</h2>${B.welcome?`<p class="yd-mute">${esc(B.welcome)}</p>`:""}
  <textarea class="yd-ta" id="yd-pt" placeholder="Share an idea, a win, a question..."></textarea>
  <div class="yd-row" style="margin-top:8px"><select class="yd-small" id="yd-pref" aria-label="Link a lesson"><option value="">Link one of my saved lessons (optional)</option>${saves.map(s=>`<option value="${esc(s.ref)}">${esc(s.label||s.ref)}</option>`).join("")}</select><label class="yd-small" style="cursor:pointer">Add a picture <input type="file" accept="image/*" id="yd-pf" hidden></label><span id="yd-pfn" class="yd-mute"></span><button class="btn" id="yd-send" style="margin-left:auto">Share</button></div>${B.approval&&!B.admin?'<p class="yd-mute">Posts show for everyone after the site admin approves them.</p>':""}</div>
  <div class="yd-card"><h3>Who's here</h3><div class="yd-people">${B.people.map(p=>`<button class="yd-person" data-yd-go="dir-${esc(p.id)}">${av(p)}<span><b>${esc(p.name)}</b><span class="yd-mute">${esc([p.job,p.site].filter(Boolean).join(", ")||(p.role==="director"?"Director":p.role[0].toUpperCase()+p.role.slice(1)))}</span></span></button>`).join("")}</div></div>
  ${B.posts.map(p=>postHtml(p,B.people,B.admin)).join("")||'<p class="yd-mute">No posts yet. Be the first to share.</p>'}`);
 let photo=null;$("#yd-pf").onchange=async e=>{const f=e.target.files[0];if(!f)return;photo=await shrink(f,1600);$("#yd-pfn").textContent=f.name};
 $("#yd-send").onclick=async()=>{const t=$("#yd-pt").value.trim(),r=$("#yd-pref").value;if(!t&&!photo)return toast("Write something or add a picture.",true);
  $("#yd-send").disabled=true;try{let pid="";if(photo){pid=(await api("upload",{photo})).photoId}const s=saves.find(x=>x.ref===r);BOARD=await api("post",{text:t,ref:r,refLabel:s?s.label:"",photoId:pid});toast("Shared.");board()}catch(e){toast(e.message,true);$("#yd-send").disabled=false}};
 V().querySelectorAll("[data-yd-reply]").forEach(i=>i.onkeydown=async e=>{e.stopPropagation();if(e.key!=="Enter"||!i.value.trim())return;try{BOARD=await api("comment",{postId:i.dataset.ydReply,text:i.value});board()}catch(er){toast(er.message,true)}});
}
async function person(id){
 crumbsTo("Director");
 if(!TOKEN||!API())return notReady();
 if(!MINE)await loadMe();
 V().innerHTML=shell("directors",`<p class="yd-mute">Loading...</p>`);
 try{const j=await api("person",{id}),p=j.person;
  V().innerHTML=shell("directors",`<section class="yd-hero" style="--c:${esc(p.color)}"><div class="yd-banner ${esc(p.banner)}"></div><div class="yd-herobody">${av(p)}<div class="yd-who"><h2>${esc(p.name)}</h2><div class="yd-sub">${esc([p.job,p.site].filter(Boolean).join(" at "))}</div></div></div></section>
  ${p.bio?`<div class="yd-card"><h3>About</h3><p class="yd-text" style="white-space:pre-wrap;font-weight:700">${esc(p.bio)}</p></div>`:""}${p.working?`<div class="yd-card"><h3>Working on</h3><p style="white-space:pre-wrap;font-weight:700">${esc(p.working)}</p></div>`:""}
  <h3>Posts</h3>${j.posts.map(x=>postHtml(Object.assign({uid:p.id,comments:[],thanks:0},x),[p],false)).join("")||'<p class="yd-mute">No posts yet.</p>'}`);
 }catch(e){V().innerHTML=shell("directors",`<p class="yd-err">${esc(e.message)}</p>`)}
}

/* ---------- admin ---------- */
function pinNote(pf){if(!pf)return "";const url=location.origin+location.pathname;const msg=`Hi ${pf.name}! You're in. Go to ${url} , tap "Director sign in", and use your name (${pf.name}) and this PIN: ${pf.pin}. You'll make your own PIN after that.`;
 return `<div class="yd-pinmsg">PIN for ${esc(pf.name)}: <span style="font-size:22px">${esc(pf.pin)}</span>. Send them this message (it shows once):<textarea readonly>${esc(msg)}</textarea><button class="yd-small" data-yd-copy>Copy message</button></div>`}
function peopleAdmin(A,ctx){
 const req=A.people.filter(p=>p.status==="pending"),act=A.people.filter(p=>p.status!=="pending");
 return `${req.length?`<div class="yd-card"><h3>Asking to join (${req.length})</h3>${req.map(p=>`<div class="yd-row" style="border-bottom:2px dashed var(--line);padding:6px 0"><b>${esc(p.name)}</b><span class="yd-mute">${esc(p.site)} ${p.note?"· "+esc(p.note):""} · ${esc(ago(p.joined))}</span><span style="margin-left:auto" class="yd-row"><button class="yd-small on" data-yd-ap="${esc(p.id)}" data-role="director">Let in</button><button class="yd-small" data-yd-ap="${esc(p.id)}" data-role="admin">Let in as admin</button><button class="yd-small warn" data-yd-rm="${esc(p.id)}">Say no</button></span></div>`).join("")}</div>`:""}
 <div class="yd-card"><h3>People (${act.length})</h3><div class="yd-wrap"><table class="yd-tbl"><thead><tr><th>Name</th><th>Site</th><th>Role</th><th>Last on</th><th>Posts</th><th>Saved</th><th></th></tr></thead><tbody>${act.map(p=>`<tr><td>${esc(p.name)}${p.mustChange?' <span class="yd-pend">PIN not changed yet</span>':""}</td><td>${esc(p.site)}</td><td><select class="yd-small" data-yd-role="${esc(p.id)}">${["director","admin","owner"].map(r=>`<option ${r===p.role?"selected":""}>${r}</option>`).join("")}</select></td><td>${esc(ago(p.last)||"never")}</td><td>${p.posts}</td><td>${p.saves}</td><td><span class="yd-row"><button class="yd-small" data-yd-np="${esc(p.id)}">New PIN</button><button class="yd-small warn" data-yd-rm="${esc(p.id)}">Remove</button></span></td></tr>`).join("")}</tbody></table></div><p class="yd-mute">Removing someone deletes their profile, notes, saved lessons, posts and replies.</p></div>
 ${A.pendingPosts&&A.pendingPosts.length?`<div class="yd-card"><h3>Posts waiting (${A.pendingPosts.length})</h3>${A.pendingPosts.map(p=>`<div class="yd-row" style="padding:4px 0"><span style="flex:1">${esc((A.people.find(x=>x.id===p.uid)||{}).name||"")}: ${esc(p.text.slice(0,140))}</span>${ctx.key?"":`<button class="yd-small on" data-yd-okpost="${esc(p.id)}">Approve</button>`}<button class="yd-small warn" data-yd-delpost="${esc(p.id)}">Remove</button></div>`).join("")}</div>`:""}
 <div class="yd-card"><h3>Settings</h3><label class="yd-mute" for="yd-st">Board title</label><input class="yd-in" id="yd-st" value="${esc(A.settings.title)}"><label class="yd-mute" for="yd-sw">Welcome line</label><input class="yd-in" id="yd-sw" value="${esc(A.settings.welcome)}"><label class="yd-mute" for="yd-sj">Join code (blank = anyone with the link can ask to join)</label><input class="yd-in" id="yd-sj" value="${esc(A.settings.joinCode)}">
 <div class="yd-row" style="margin-top:8px"><span class="yd-mute">Approve posts before everyone sees them:</span><button class="yd-small ${A.settings.approval?"on":""}" data-yd-appr="true">Yes</button><button class="yd-small ${!A.settings.approval?"on":""}" data-yd-appr="false">No</button></div></div>`}
async function adminPage(){
 crumbsTo("Directors admin");
 if(!TOKEN||!API())return notReady();
 if(!MINE)await loadMe();
 if(!MINE||!MINE.admin){V().innerHTML=shell("directors",`<p class="yd-err">Only admins can open this page.</p>`);return}
 V().innerHTML=shell("dir-admin",`<p class="yd-mute">Loading...</p>`);
 let ctx=MANAGE?{url:MANAGE.api,key:MANAGE.key,name:MANAGE.name}:{};
 try{ADMINV=await api("adminLoad",{},ctx)}catch(e){V().innerHTML=shell("dir-admin",`<p class="yd-err">${esc(e.message)}</p>${MANAGE?'<button class="yd-small" data-yd-act="unmanage">Back to this site</button>':""}`);return}
 if(MINE.me.role==="owner"&&!MANAGE){try{COPIES=(await api("copies")).copies}catch(e){COPIES=null}}
 const copies=MINE.me.role==="owner"?`<div class="yd-card"><h3>Every copy of this site</h3><p class="yd-mute">See and manage the directors on each copy. For each copy, paste its web app link and the Owner key from the Settings tab of that copy's sheet.</p>
  ${MANAGE?`<p class="yd-pinmsg" style="background:var(--soft)">Managing <b>${esc(MANAGE.name)}</b>. <button class="yd-small" data-yd-act="unmanage">Back to this site</button></p>`:""}
  ${(COPIES||[]).map(c=>`<div class="yd-row" style="border-bottom:2px dashed var(--line);padding:6px 0"><b>${esc(c.name)}</b>${c.siteUrl?`<a class="yd-mute" href="${esc(c.siteUrl)}" target="_blank" rel="noopener">${esc(c.siteUrl)}</a>`:""}<span style="margin-left:auto" class="yd-row"><button class="yd-small on" data-yd-manage="${esc(c.id)}">Manage directors</button><button class="yd-small" data-yd-editcopy="${esc(c.id)}">Change</button><button class="yd-small warn" data-yd-delcopy="${esc(c.id)}">Remove</button></span></div>`).join("")||(MANAGE?"":'<p class="yd-mute">No copies added yet.</p>')}
  ${MANAGE?"":`<details style="margin-top:8px" id="yd-cpd"><summary style="font-weight:900;cursor:pointer">Add a copy</summary><input type="hidden" id="yd-cid"><label class="yd-mute" for="yd-cn">Name</label><input class="yd-in" id="yd-cn" placeholder="LPYCare"><label class="yd-mute" for="yd-cs">Site link</label><input class="yd-in" id="yd-cs" placeholder="https://cap136.github.io/LPYCare/"><label class="yd-mute" for="yd-ca">Web app link</label><input class="yd-in" id="yd-ca" placeholder="https://script.google.com/macros/s/.../exec"><label class="yd-mute" for="yd-ck">Owner key</label><input class="yd-in" id="yd-ck"><div class="yd-row" style="margin-top:8px"><button class="btn" id="yd-csave">Save copy</button></div></details>`}</div>`:"";
 V().innerHTML=shell("dir-admin",`${MANAGE?`<h2>${esc(MANAGE.name)} directors</h2>`:""}${pinNote(ADMINV.pinFor)}${peopleAdmin(ADMINV,ctx)}${copies}`);
 V().querySelectorAll("#yd-st,#yd-sw,#yd-sj").forEach(i=>i.onchange=async()=>{try{ADMINV=await api("settings",{title:$("#yd-st").value,welcome:$("#yd-sw").value,joinCode:$("#yd-sj").value},ctx);toast("Saved.")}catch(e){toast(e.message,true)}});
 const cs=$("#yd-csave");if(cs)cs.onclick=async()=>{try{COPIES=(await api("copySave",{id:$("#yd-cid").value,name:$("#yd-cn").value,siteUrl:$("#yd-cs").value,api:$("#yd-ca").value,key:$("#yd-ck").value})).copies;toast("Copy saved.");adminPage()}catch(e){toast(e.message,true)}};
}

/* ---------- clicks ---------- */
document.addEventListener("click",async e=>{
 const t=e.target.closest("[data-yd-go],[data-yd-act],[data-yd-my],[data-yd-open],[data-yd-unsave],[data-yd-thanks],[data-yd-delpost],[data-yd-okpost],[data-yd-delcm],[data-yd-ap],[data-yd-rm],[data-yd-np],[data-yd-appr],[data-yd-copy],[data-yd-manage],[data-yd-editcopy],[data-yd-delcopy]");
 if(!t)return;const d=t.dataset;const ctx=MANAGE?{url:MANAGE.api,key:MANAGE.key}:{};
 try{
  if(d.ydGo!==undefined){location.hash=d.ydGo;return}
  if(d.ydMy){myTab=d.ydMy;lset("myTab",myTab);myPage();return}
  if(d.ydOpen){location.hash=d.ydOpen;return}
  if(d.ydUnsave){MINE=await api("unsave",{ref:d.ydUnsave});myPage();return}
  if(d.ydThanks){BOARD=await api("thanks",{postId:d.ydThanks});board();return}
  if(d.ydOkpost){await api("approvePost",{postId:d.ydOkpost});/^#dir-admin/.test(location.hash)?adminPage():board();return}
  if(d.ydDelpost){if(t.dataset.sure!=="1"){t.dataset.sure="1";t.textContent="Tap again to remove";setTimeout(()=>{t.dataset.sure="";t.textContent="Remove"},4000);return}await api("removePost",{postId:d.ydDelpost},/^#dir-admin/.test(location.hash)?ctx:{});/^#dir-admin/.test(location.hash)?adminPage():board();return}
  if(d.ydDelcm){await api("removeComment",{id:d.ydDelcm});board();return}
  if(d.ydAp){const j=await api("approve",{id:d.ydAp,role:d.role},ctx);ADMINV=j;await adminPageWith(j);return}
  if(d.ydNp){const j=await api("resetPin",{id:d.ydNp},ctx);await adminPageWith(j);return}
  if(d.ydRm){if(t.dataset.sure!=="1"){t.dataset.sure="1";t.textContent="Tap again: deletes everything of theirs";setTimeout(()=>{t.dataset.sure="";t.textContent=t.closest("tr")?"Remove":"Say no"},5000);return}await api("removePerson",{id:d.ydRm},ctx);adminPage();return}
  if(d.ydAppr){await api("settings",{approval:d.ydAppr},ctx);adminPage();return}
  if(d.ydCopy!==undefined){const ta=t.parentNode.querySelector("textarea");try{await navigator.clipboard.writeText(ta.value);toast("Copied.")}catch(_){ta.select();document.execCommand("copy");toast("Copied.")}return}
  if(d.ydManage){const c=(COPIES||[]).find(x=>x.id===d.ydManage);if(c){MANAGE={api:c.api,key:c.key,name:c.name};adminPage()}return}
  if(d.ydEditcopy){const c=(COPIES||[]).find(x=>x.id===d.ydEditcopy);if(!c)return;$("#yd-cpd").open=true;$("#yd-cid").value=c.id;$("#yd-cn").value=c.name;$("#yd-cs").value=c.siteUrl;$("#yd-ca").value=c.api;$("#yd-ck").value=c.key;$("#yd-cn").focus();return}
  if(d.ydDelcopy){if(t.dataset.sure!=="1"){t.dataset.sure="1";t.textContent="Tap again to remove from this list";return}COPIES=(await api("copyDelete",{id:d.ydDelcopy})).copies;adminPage();return}
  const a=d.ydAct;
  if(a==="signin")return gate("in");if(a==="join")return gate("join");
  if(a==="out")return signOut();
  if(a==="pin")return pinBox(false);
  if(a==="unmanage"){MANAGE=null;adminPage();return}
  if(a==="newnote"){MINE=await api("noteSave",{title:"",text:""});myPage();const c=V().querySelector(`[data-note="${MINE.savedId}"] [data-nf="title"]`);if(c)c.focus();return}
  if(a==="pinnote"||a==="delnote"){const card=t.closest("[data-note]"),id=card.dataset.note,n=MINE.notes.find(x=>x.id===id);
   if(a==="pinnote"){MINE=await api("noteSave",{id,title:n.title,text:n.text,pinned:!n.pinned});myPage();return}
   if(t.dataset.sure!=="1"){t.dataset.sure="1";t.textContent="Tap again to delete";setTimeout(()=>{t.dataset.sure="";t.textContent="Delete"},4000);return}
   MINE=await api("noteDelete",{id});myPage();return}
  if(a==="leave"){$("#yd-leave").innerHTML=`<p class="yd-err">This deletes your profile, notes, saved lessons, posts and replies on this site. It can't be undone.</p><div class="yd-row"><button class="yd-small warn" data-yd-act="leaveyes">Yes, delete my profile</button><button class="yd-small" data-yd-act="leaveno">Keep it</button></div>`;return}
  if(a==="leaveno"){$("#yd-leave").innerHTML="";return}
  if(a==="leaveyes"){await api("leave");signOut(true);toast("Your profile was deleted.");location.hash="";return}
 }catch(err){toast(err.message,true)}
});
async function adminPageWith(j){await adminPage();if(j.pinFor){const v=V().querySelector(".yd-page");const box=document.createElement("div");box.innerHTML=pinNote(j.pinFor);v.insertBefore(box.firstChild,v.children[1]);window.scrollTo(0,0)}}

/* ---------- routing alongside the site ---------- */
function route(){
 const h=location.hash.slice(1);
 if(h==="me")return myPage();
 if(h==="directors")return board();
 if(h==="dir-admin")return adminPage();
 const m=h.match(/^dir-([\w]+)$/);if(m)return person(m[1]);
}
const isMine=()=>/^#(me|directors|dir-)/.test(location.hash);
window.addEventListener("hashchange",()=>{closeModal();pushPrefs();if(isMine())setTimeout(route,0);else setTimeout(saveBtn,0)});
/* keep the Save button and top bar button in place when the site redraws */
let mo=0;new MutationObserver(()=>{cancelAnimationFrame(mo);mo=requestAnimationFrame(()=>{mastBtn();if(!isMine())saveBtn()})}).observe(document.body,{childList:true,subtree:true});
window.YCH_DIR={api:()=>API(),refresh:()=>{mastBtn();if(isMine())route()}};
function boot(){mastBtn();if(TOKEN&&API())loadMe().then(()=>{if(isMine())route()});else if(isMine())route()}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",boot);else boot();
})();
