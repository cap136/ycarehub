/* Coordinator sign-in for each location's site (Dec 21 2026).
   Every location site loads this file from ycarehub, so a fix here reaches all of them.
   - Off until data/sites-api.js has the web app link.
   - A coordinator signs in with a name and PIN, then edits with the same page editor. Changes go to the
     Y Care Sites script (apps-script/sites/Code.gs), which publishes them. No GitHub key is on their device.
   - ?as=owner: Caitlin edits this site with her owner sign-in from the All sites tab.
   - ?cc=visitor&as=coord: a look at what a coordinator sees. Nothing is saved. */
(function(){
"use strict";
const CFG=window.YCS_CFG||{},API=CFG.api||"";if(!API)return;
const SITE=(location.pathname.split("/")[1]||"").toLowerCase(),AS=new URLSearchParams(location.search).get("as")||"";
const PREVIEW=AS==="coord"&&!!(window.CC&&CC.mode==="visitor"),VISITOR=!PREVIEW&&!!(window.CC&&CC.mode==="visitor");
const OWNER=AS==="owner"&&!PREVIEW&&!VISITOR;
const K=OWNER?"ycs-owner-token":"ycs-"+SITE+"-token",QK="ycs-"+SITE+(OWNER?"-owner":"")+"-queue";
const jg=(k,d)=>{try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},js=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v));return true}catch(e){return false}};
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
let ME=VISITOR?null:PREVIEW?{name:"Coordinator",token:""}:jg(K,null),INFO=null,BASE=null,AFTER=null,Q=jg(QK,{}),T=0,BUSY=false;
if(ME&&ME.mustChange)ME=null;
const Y=()=>window.YCH_EDIT||{};
async function call(action,body){
 const r=await fetch(API,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(Object.assign({action,site:SITE,token:ME&&ME.token},body||{}))}),j=await r.json();
 if(!j.ok){const e=new Error(j.error||"That didn't work.");e.signin=j.signin;throw e}return j}

/* ---------- what changed, piece by piece ---------- */
const PARTS=["text","hide","order","design","unitBg","themes","plans","calendar","visuals","shopping","training","connect","lanyard.tpl","lanyard.sites","lanyard.squares"];
const pick=(s,p)=>{const m=p.split("."),a=(s||{})[m[0]];return m.length<2?a:(a||{})[m[1]]},J=v=>JSON.stringify(v===undefined?null:v);
function put(s,p,v){const m=p.split(".");if(m.length<2){if(v==null)delete s[m[0]];else s[m[0]]=v}else{s[m[0]]=s[m[0]]||{v:1};if(v==null)delete s[m[0]][m[1]];else s[m[0]][m[1]]=v}}
function groupOf(file,part){const k=(file==="pages"?"p:":"s:")+part;return ((INFO&&INFO.groups)||[]).find(g=>g.match.some(m=>new RegExp(m).test(k)))}
const shared=(file,part)=>{const g=groupOf(file,part);return !!g&&!OWNER&&INFO.shared.includes(g.id)};

function queue(list,pics){if(PREVIEW){note("This is only a look. Nothing here is saved.");return}
 list.forEach(p=>Q[p.file+":"+p.part]=p);(pics||[]).forEach(p=>(Q._pics=Q._pics||[]).push(p));js(QK,Q);clearTimeout(T);T=setTimeout(send,1600);note("Saving...")}
async function send(){
 if(BUSY||!ME||PREVIEW)return;const keys=Object.keys(Q).filter(k=>k!=="_pics"),pics=Q._pics||[];if(!keys.length&&!pics.length)return;
 BUSY=true;const sent=keys.map(k=>Q[k]);let again=0;
 try{const r=await call("save",{parts:sent.map(p=>({file:p.file,part:p.part,value:p.value})),pics});
  keys.forEach((k,i)=>{if(Q[k]===sent[i])delete Q[k]});if(Q._pics)Q._pics=Q._pics.filter(p=>!pics.includes(p));if(Q._pics&&!Q._pics.length)delete Q._pics;js(QK,Q);
  sent.forEach(p=>{if(p.file==="site"&&BASE)put(BASE,p.part,p.value==null?null:JSON.parse(J(p.value)))});
  note(r.waiting?(r.live?"Saved. The shared part was sent to "+owner()+" to approve.":"Sent to "+owner()+" to approve. Other people don't see it yet."):"Live. Other devices update in a minute or two.");
  if(Object.keys(Q).length)again=1500;
 }catch(e){note(e.message&&!/fetch/i.test(e.message)?"Not saved yet: "+e.message:"Not saved yet. Can't reach the internet, so I'll keep trying.");if(e.signin){out(true);signIn()}else if(/fetch/i.test(e.message||""))again=15000}
 BUSY=false;if(again){clearTimeout(T);T=setTimeout(send,again)}}
const owner=()=>CFG.owner||"Caitlin";
window.addEventListener("beforeunload",e=>{if(ME&&!PREVIEW&&Object.keys(Q).length){send();e.preventDefault();e.returnValue=""}});

/* called by edit.js and pe-editor.js */
function saveSite(S){if(!BASE)return;const L=PARTS.filter(p=>J(pick(S,p))!==J(pick(BASE,p))||Q["site:"+p]).map(p=>({file:"site",part:p,value:pick(S,p)===undefined?null:JSON.parse(J(pick(S,p)))}));if(L.length)queue(L)}
function savePages(map,pics){queue(Object.keys(map).map(k=>({file:"pages",part:k,value:map[k]===undefined?null:JSON.parse(J(map[k]))})),pics)}
let GET=null;
function get(fresh){
 if(PREVIEW){INFO=INFO||{groups:[],shared:[]};return Promise.resolve(null)}
 if(fresh||!GET)GET=call("get").then(j=>{INFO=j;const w=j.waiting||[];w.forEach(c=>{if(c.file==="pages"){if(c.after==null)delete j.pages.pages[c.part];else j.pages.pages[c.part]=c.after}else put(j.site,c.part,c.after)});
  Object.keys(Q).forEach(k=>{const p=Q[k];if(k==="_pics")return;if(p.file==="pages"){if(p.value==null)delete j.pages.pages[p.part];else j.pages.pages[p.part]=p.value}else put(j.site,p.part,p.value)});
  BASE=JSON.parse(J(j.site));ribbon();return j}).catch(e=>{GET=null;if(e.signin){out(true);note(e.message)}else note("Can't reach the saving service right now. Refresh before you edit.");return null});
 return GET}

/* ---------- little message + bar ---------- */
const css=document.createElement("style");css.textContent=`
.ycs-note{position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:1200;background:#13201f;color:#fff;border-radius:12px;padding:10px 16px;font:800 15px/1.35 Nunito,system-ui,sans-serif;max-width:min(520px,calc(100vw - 24px));box-shadow:0 6px 20px #0006}
.ycs-bar{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;justify-content:center;background:#13201f;color:#fff;padding:7px 14px;font:800 14px/1.35 Nunito,system-ui,sans-serif}
.ycs-bar button{border:2px solid #fff;background:transparent;color:#fff;border-radius:9px;padding:4px 12px;font:inherit;min-height:34px;cursor:pointer}.ycs-bar .w{background:#ffd60a;color:#13201f;border-radius:8px;padding:3px 10px}
.ycs-back{position:fixed;inset:0;z-index:1100;background:#13201f99;display:grid;place-items:center;padding:14px}
.ycs-box{background:#fff;color:#13201f;border:3px solid #13201f;border-radius:16px;box-shadow:6px 6px 0 #13201f;padding:18px;width:min(400px,100%);max-height:88vh;overflow:auto;font:700 16px/1.45 Nunito,system-ui,sans-serif}
.ycs-box h2{font-size:22px;margin:0 0 6px}.ycs-box label{display:block;margin:12px 0 0;font-weight:900}.ycs-box input{display:block;width:100%;box-sizing:border-box;border:2px solid #13201f;border-radius:10px;padding:10px;font:inherit;margin-top:4px;min-height:44px}
.ycs-box .r{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}.ycs-box .r button{border:2px solid #13201f;border-radius:10px;padding:9px 16px;font:900 16px Nunito,system-ui,sans-serif;background:#fff;color:#13201f;min-height:44px;cursor:pointer}.ycs-box .r .m{background:#13201f;color:#fff}
.ycs-box .e{color:#a51d12;font-weight:800;min-height:1.4em;margin:10px 0 0}.ycs-box ul{padding-left:20px;margin:8px 0}@media print{.ycs-bar,.ycs-note,.ycs-back{display:none!important}}`;
document.head.appendChild(css);
let nT;function note(m){let n=document.getElementById("ycs-note");if(!n){n=document.createElement("div");n.id="ycs-note";n.className="ycs-note ych-ui ych-free";n.setAttribute("role","status");document.body.appendChild(n)}n.textContent=m;n.hidden=false;clearTimeout(nT);nT=setTimeout(()=>n.hidden=true,5200)}
function ribbon(){if(!document.body)return;let b=document.getElementById("ycs-bar");if(!ME){if(b)b.remove();return}
 if(!b){b=document.createElement("div");b.id="ycs-bar";b.className="ycs-bar ych-ui ych-free noprint";document.body.prepend(b);b.addEventListener("click",e=>{const a=e.target.dataset.a;if(a==="me")box();if(a==="out")leave()})}
 const pg=(location.hash||"").slice(1)||"home",sh=INFO&&shared("pages",pg);
 b.innerHTML=PREVIEW?`<span>This is what a coordinator sees. Nothing you do here is saved.</span>`:`<span>${OWNER?"Editing as the owner":"Signed in as "+esc(ME.name)}</span>${sh?`<span class="w">This page is shared by every site. Your changes go to ${esc(owner())} first.</span>`:""}${OWNER?"":`<button type="button" data-a="me">My changes</button><button type="button" data-a="out">Sign out</button>`}`}
window.addEventListener("hashchange",ribbon);

/* ---------- sign in ---------- */
function modal(html){const o=document.getElementById("ycs-back");if(o)o.remove();const d=document.createElement("div");d.id="ycs-back";d.className="ycs-back ych-ui ych-free";d.innerHTML=`<div class="ycs-box" role="dialog" aria-modal="true" aria-label="Site coordinator">${html}</div>`;document.body.appendChild(d);
 const shut=()=>d.remove();d.addEventListener("click",e=>{if(e.target===d||e.target.dataset.x!=null)shut()});d.addEventListener("keydown",e=>{e.stopPropagation();if(e.key==="Escape")shut()});const i=d.querySelector("input,button");if(i)i.focus();return d}
function signIn(cb){AFTER=cb||null;if(OWNER){note("Sign in on the All sites tab of ycarehub first, then open this again.");return}if(VISITOR)return;
 const d=modal(`<h2>Site coordinator sign in</h2><p style="margin:0">For the person who looks after this site.</p><form><label>Your name<input name="n" autocomplete="username" required></label><label>PIN<input name="p" type="password" inputmode="numeric" autocomplete="current-password" required></label><p class="e" role="alert"></p><div class="r"><button class="m">Sign in</button><button type="button" data-x>Cancel</button></div></form>`);
 d.querySelector("form").onsubmit=async e=>{e.preventDefault();const f=e.target,er=d.querySelector(".e"),b=f.querySelector(".m");er.textContent="";b.disabled=true;b.textContent="Checking...";
  try{const j=await call("login",{name:f.n.value,pin:f.p.value});if(j.mustChange)newPin(j);else done(j)}catch(x){er.textContent=/fetch/i.test(x.message)?"Can't reach the internet. Try again.":x.message;b.disabled=false;b.textContent="Sign in"}}}
function newPin(j){ME={name:j.name,token:j.token,mustChange:true};
 const d=modal(`<h2>Pick your own PIN</h2><p style="margin:0">Use 6 to 10 numbers that only you know.</p><form><label>New PIN<input name="a" type="password" inputmode="numeric" autocomplete="new-password" required></label><label>Type it again<input name="b" type="password" inputmode="numeric" autocomplete="new-password" required></label><p class="e" role="alert"></p><div class="r"><button class="m">Save my PIN</button></div></form>`);
 d.querySelector("form").onsubmit=async e=>{e.preventDefault();const f=e.target,er=d.querySelector(".e");if(f.a.value!==f.b.value){er.textContent="Those don't match. Try again.";return}try{done(await call("changePin",{pin:f.a.value}))}catch(x){er.textContent=x.message}}}
function done(j){ME={name:j.name,token:j.token};js(K,ME);const o=document.getElementById("ycs-back");if(o)o.remove();start().then(()=>{const f=AFTER;AFTER=null;if(Y().begin)Y().begin(f)})}
async function start(){const j=await get(true);if(!j)return;if(Y().setSite)Y().setSite(j.site);if(window.PageEditor&&PageEditor.reload)await PageEditor.reload()}
function out(quiet){ME=null;GET=null;BASE=null;js(K,null);if(Y().lock)Y().lock();ribbon();if(!quiet)location.reload()}
function leave(){if(Object.keys(Q).length&&!confirmed){confirmed=true;note("Some changes haven't saved yet. Tap Sign out again to leave them behind.");setTimeout(()=>confirmed=false,5000);return}Q={};js(QK,null);out()}let confirmed=false;
async function box(){const d=modal(`<h2>My changes</h2><div class="l"><p>Loading...</p></div><div class="r"><button type="button" class="m" data-x>Close</button></div>`),l=d.querySelector(".l");
 try{const j=await call("mine"),W={live:"Live",waiting:"Waiting for "+owner(),declined:"Not approved",undone:"Undone by "+owner()};
  l.innerHTML=j.changes.length?`<ul>${j.changes.map(c=>`<li><b>${esc(name(c))}</b><br>${esc(W[c.status]||c.status)}, ${esc(new Date(c.time).toLocaleString([],{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}))}${c.status==="declined"&&c.note?`<br>${esc(c.note)}`:""}</li>`).join("")}</ul>`:"<p>No changes yet.</p>"}catch(e){l.innerHTML=`<p class="e">${esc(e.message)}</p>`}}
const name=c=>{const g=groupOf(c.file,c.part);return (g?g.name:c.part)};

window.YCS={on:()=>!!ME&&!ME.mustChange,preview:PREVIEW,visitor:VISITOR,signIn,saveSite,savePages,get,note,box};
document.addEventListener("DOMContentLoaded",()=>{if(window.YCS.on()){ribbon();if(PREVIEW)get();else start().then(()=>{if(Object.keys(Q).length)send()})}else if(OWNER)signIn()});
})();
