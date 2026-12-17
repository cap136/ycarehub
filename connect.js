/* ycarehub Connection tab (Dec 16 2026).
   #connect = connecting with kids, #connect-community = building community, #connect-staff = Staff board, #connect-mine = admin only.
   - Starting ideas: data/connect.js. Changes made in edit mode save in data/site.js (connect) through edit.js.
   - Staff board and private notes live in the Y Care County Supplies sheet (apps-script/supplies/Code.gs v1.1) and use the
     same staff code as Supplies. Posts need the staff code to read; private notes need the coordinator code. */
(function(){
"use strict";
const D=window.YCH_CONNECT_DATA||{groups:[],ideas:[],qs:[],tools:[]};
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const clone=o=>JSON.parse(JSON.stringify(o)),uid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
const YE=()=>window.YCH_EDIT||{},ADMIN=()=>!!(YE().isAdmin&&YE().isAdmin()),EDITING=()=>ADMIN()&&document.documentElement.classList.contains("pe-on");
const GRIP='<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.8"/><circle cx="15" cy="6" r="1.8"/><circle cx="9" cy="12" r="1.8"/><circle cx="15" cy="12" r="1.8"/><circle cx="9" cy="18" r="1.8"/><circle cx="15" cy="18" r="1.8"/></svg>';
const mins=m=>m<60?m+" min":Math.floor(m/60)+" hr"+(m%60?" "+m%60+" min":"");
const ago=t=>{if(!t)return "";const m=Math.round((Date.now()-t)/6e4);if(m<1)return "just now";if(m<60)return m+" min ago";const h=Math.floor(m/60);if(h<24)return h+" hr"+(m%60?" "+m%60+" min":"")+" ago";return new Date(t).toLocaleDateString([],{month:"short",day:"numeric"})};

/* ---------- ideas: saved for everyone ---------- */
function load(){const S=((YE().site||window.YCH_SITE||{}).connect)||{},o={groups:clone(S.groups||D.groups),ideas:clone(S.ideas||D.ideas),off:clone(S.off||[]),qs:clone(S.qs||D.qs)};
 if(S.ideas){D.groups.forEach(g=>{if(!o.off.includes(g.id)&&!o.groups.some(x=>x.id===g.id))o.groups.push(clone(g))});D.ideas.forEach(i=>{if(!o.off.includes(i.id)&&!o.ideas.some(x=>x.id===i.id)&&o.groups.some(g=>g.id===i.g))o.ideas.push(clone(i))})}return o}
function save(o,msg){if(!ADMIN()||!YE().setConnect){toast("Sign in with Admin to change this.");return false}YE().setConnect(o);if(msg)toast(msg);return true}
let T;function toast(m){let t=document.getElementById("cn-toast");if(!t){t=document.createElement("div");t.id="cn-toast";t.className="lan-toast";t.setAttribute("role","status");document.body.appendChild(t)}t.textContent=m;t.classList.add("on");clearTimeout(T);T=setTimeout(()=>t.classList.remove("on"),3600)}

/* ---------- staff board: the supply sheet ---------- */
const API=()=>(window.YCH_SUP_CFG||{}).api||"",SUP=()=>window.YCH_SUP||{};
const ID=()=>SUP().id?SUP().id():null;
let B=null,BERR="",OLD=false,BUSY=0,BK="";
let chain=Promise.resolve();
function call(action,body,msg){const id=ID();if(!id)return Promise.resolve(null);BUSY++;const run=async()=>{try{const r=await fetch(API(),{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(Object.assign({},body,{action,code:id.code,name:id.name,site:id.site}))}),j=await r.json();BUSY--;
   if(!j.ok){if(/unknown action/i.test(j.error||"")){OLD=true;redraw(true);return null}if(j.signin){BERR=j.error;B=null;redraw(true);return null}toast(j.error||"That didn't save.");return null}
   B=j;BERR="";OLD=false;if(msg)toast(msg);if(onBoard()&&!typing())redraw();return j}
  catch(e){BUSY--;const m="Can't reach the Staff board right now. Check your internet and try again.";if(B)toast(m);else{BERR=m;redraw(true)}return null}};
 chain=chain.then(run,run);return chain}

/* ---------- the page ---------- */
const view=()=>document.getElementById("view"),onBoard=()=>/^#connect-(staff|mine)/.test(location.hash);
let SURE="",PEND=false,Q="",MAX=0,ASK=-1,NK="Idea",PK="Idea",DONE=false;
const typing=()=>{const a=document.activeElement,v=view();return a&&v&&v.contains(a)&&(a.isContentEditable||(/INPUT|TEXTAREA/.test(a.tagName)&&a.type!=="checkbox"))};
function redraw(){if(!/^#connect/.test(location.hash)||!view())return;const y=scrollY;page(view(),location.hash.slice(1));scrollTo(0,y)}
const later=()=>{if(PEND)return;PEND=true;setTimeout(()=>{PEND=false;if(!typing())redraw()},220)};
const HEAD={kids:["Connection","Building connection with kids","Small things that help every child feel known. Pick one and try it today."],community:["Connection","Building community and belonging","Ways to help kids, families and staff feel like one group."],staff:["Staff board","Staff connecting with staff","Share an idea, ask a question or thank someone at any Y Care location."],mine:["Just for me","Drafts, plans and private notes","Visitors and staff can't open this page."]};
function page(V,h){const tab=(h.split("-")[1]||"kids"),o=load(),ad=ADMIN(),H=HEAD[tab]||HEAD.kids;
 V.innerHTML=`<section class="ucover noprint" style="background:var(--soft,#e6f3fb)"><div class="unum long">${H[0]}</div><h2>${H[1]}</h2><p>${H[2]}</p></section>
 <div class="pe-free sup tr cn"><nav class="sup-tabs noprint" aria-label="Connection">${[["kids","","With kids"],["community","-community","Build community"],["staff","-staff","Staff board"]].concat(ad?[["mine","-mine","Just for me"]]:[]).map(([k,x,l])=>`<button type="button" data-go="connect${x}" class="${tab===k?"on":""}"${tab===k?' aria-current="page"':""}>${l}</button>`).join("")}</nav>
 ${tab==="staff"?board(o):tab==="mine"?mine(o):ideas(o,tab)}</div>`;wire(V)}

/* ---------- ideas ---------- */
function card(o,x,ed){const on=k=>ed?` class="shop-ed" contenteditable="true" spellcheck="true" data-f="${k}"`:"";
 return `<article class="tr-c${x.star?" cn-star":""}" data-i="${x.id}"><div class="tr-ch">${ed?`<span class="shop-grip" data-grip="i" title="Drag to move">${GRIP}</span>`:""}${x.star?'<em class="cn-wk">Try this week</em>':""}${x.draft?'<em class="lo">Draft</em>':""}${ed?`<label class="cn-m"><input data-min inputmode="numeric" value="${x.m||""}" aria-label="Minutes"> min</label>`:x.m?`<small>About ${mins(x.m)}</small>`:""}</div>
 <h4${on("t")}>${esc(x.t)}</h4><p${on("d")}${ed?' data-ph="How to do it"':""}>${esc(x.d)}</p>${ed||x.say?`<p class="cn-say"><b>Try saying:</b> <span${on("say")}${ed?' data-ph="Words to try"':""}>${esc(x.say)}</span></p>`:""}
 ${ed?`<div class="row"><button type="button" class="btn ghost" data-c="star">${x.star?"Take off this week":"Try this week"}</button><button type="button" class="btn ghost" data-c="draft">${x.draft?"Share it":"Make it a draft"}</button><button type="button" class="btn ghost" data-c="rm">${SURE===x.id?"Tap again to remove":"Remove"}</button></div>`:""}</article>`}
const shows=(x,ed)=>(ed||!x.draft)&&(!MAX||(x.m&&x.m<=MAX))&&Q.trim().toLowerCase().split(/\s+/).filter(Boolean).every(w=>(x.t+" "+x.d+" "+(x.say||"")).toLowerCase().includes(w));
function list(o,tab){const ed=EDITING(),filt=Q.trim()||MAX;const out=o.groups.filter(g=>g.tab===tab).map(g=>{const L=o.ideas.filter(x=>x.g===g.id&&shows(x,ed));if(!L.length&&(filt||!ed))return "";
  return `<section class="tr-g" data-g="${g.id}"><div class="tr-gh">${ed?`<span class="shop-grip" data-grip="g" title="Drag to move this section">${GRIP}</span><h3 class="lsec shop-ed" contenteditable="true" spellcheck="true" data-gt="t">${esc(g.t)}</h3><button type="button" class="btn ghost" data-c="add">Add an idea</button><button type="button" class="btn ghost" data-c="grm">${SURE===g.id?"Tap again: removes its ideas too":"Remove section"}</button>`:`<h3 class="lsec">${esc(g.t)}</h3>`}</div>${ed||g.d?`<p${ed?' class="shop-ed" contenteditable="true" spellcheck="true" data-gt="d" data-ph="Add a few words"':""}>${esc(g.d)}</p>`:""}<div class="tr-grid">${L.map(x=>card(o,x,ed)).join("")}</div></section>`}).join("");
 return out||`<p class="lede">Nothing matches. <button type="button" class="btn ghost" data-c="clear">Show everything</button></p>`}
function ideas(o,tab){const ed=EDITING(),wk=o.ideas.filter(x=>x.star&&!x.draft&&(o.groups.find(g=>g.id===x.g)||{}).tab===tab);
 const ask=tab==="kids"?`<section class="sup-form cn-ask"><h3 class="lsec">Circle question</h3><p class="cn-q" aria-live="polite">${esc(o.qs[ASK<0?(ASK=Math.floor(Math.random()*o.qs.length)):ASK%o.qs.length]||"Add some questions in edit mode.")}</p><div class="row noprint"><button type="button" class="btn" data-c="ask">Another question</button><button type="button" class="btn ghost" data-c="qall">Print all the questions</button></div><p class="note">Let kids pass, point, draw or use their talker to answer. Skip any question that could be hard for someone in your group.</p>${ed?`<label class="sup-nl" style="max-width:none"><span>Change the questions (one on each line)</span><textarea data-qs rows="8">${esc(o.qs.join("\n"))}</textarea></label>`:""}</section>`:"";
 return `${!ed&&wk.length?`<section class="cn-week"><h3 class="lsec">Try this week</h3><div class="tr-grid">${wk.map(x=>card(o,x,false)).join("")}</div></section>`:""}${ask}
 <div class="sup-find noprint"><label style="flex:2 1 240px;max-width:none"><span>Find an idea</span><input type="search" data-q value="${esc(Q)}" placeholder="Like greeting, buddy or sorry"></label><label><span>Time you have</span><select data-max>${[[0,"Any amount"],[2,"2 min or less"],[5,"5 min or less"],[15,"15 min or less"],[30,"30 min or less"]].map(([k,l])=>`<option value="${k}"${MAX===k?" selected":""}>${l}</option>`).join("")}</select></label><button type="button" class="btn ghost" style="flex:0 0 auto" data-c="print">Print this page</button></div>
 <div id="cn-list">${list(o,tab)}</div>
 ${ed?`<div class="row" style="margin:16px 0"><button type="button" class="btn" data-c="gadd">Add a section</button></div>`:""}
 ${tab==="kids"?`<section class="sup-form noprint"><h3 class="lsec">More that goes with this</h3><div class="row">${D.tools.map(([n,u])=>`<a class="btn ghost" href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join("")}<button type="button" class="btn ghost" data-go="day"><span data-tn="day">Daily schedule</span></button><button type="button" class="btn ghost" data-go="visuals"><span data-tn="visuals">Visuals</span></button></div></section>`:`<p class="note">Got one that worked? <button type="button" class="tr-a" data-go="connect-staff">Share it on the Staff board</button></p>`}`}

/* ---------- staff board ---------- */
const off=t=>`<section class="card"><h3 class="lsec">Almost ready</h3><p>${t}</p></section>`;
function gate(){const id=ID();if(!API())return off("This isn't connected to its Google Sheet yet.");
 if(OLD)return off(ADMIN()?"The Staff board and private notes are built. They turn on once your Supplies sheet's script is updated.":"The Staff board isn't open yet. Check back soon.");
 if(!id||(!B&&BERR)){const L=window.YCH_SUP_SITES||[];return `<section class="card sup-in"><h3 class="lsec">Staff sign in</h3><p>Use the same staff code as <span data-tn="supplies">Supplies</span>. You only do this once on this phone or computer.</p>${BERR?`<p class="sup-err" role="alert">${esc(BERR)}</p>`:""}<form data-in><label><b>Your name</b><input name="n" required maxlength="40" autocomplete="name" value="${esc(id?id.name:"")}"></label><label><b>Your location</b><select name="s" required><option value="">Pick one</option>${L.map(g=>`<optgroup label="${esc(g[0])}">${g[1].map(s=>`<option${id&&id.site===s?" selected":""}>${esc(s)}</option>`).join("")}</optgroup>`).join("")}</select></label><label><b>Staff code</b><input name="c" required autocomplete="off" autocapitalize="none" spellcheck="false" value="${esc(id?id.code:"")}"></label><button class="btn">Open</button></form><p class="note">Don't have a code? Ask your Y Care coordinator.</p></section>`}
 if(!B){if(!BUSY)call("board",{});return `<section class="card"><p class="lede" role="status">Opening...</p></section>`}return ""}
const KINDS=["Idea","Shout-out","Question","Win"],own=x=>B.me.admin||(x.site===B.me.site&&x.by===B.me.name);
function board(){const g=gate();if(g)return g;const me=B.me,L=B.posts.filter(p=>!BK||p.kind===BK).sort((a,b)=>b.pin-a.pin||b.ts-a.ts);
 return `<div class="sup-who"><span><b>${esc(me.name)}</b>, ${esc(me.site)}</span><button type="button" class="btn ghost" data-c="fresh" style="margin-left:auto">Check for new posts</button></div>
 <form class="sup-form" data-post><h3 class="lsec">Share with every site</h3><div class="row" role="group" aria-label="What kind">${KINDS.map(k=>`<button type="button" class="btn ${PK===k?"":"ghost"}" data-c="pk" data-v="${k}" aria-pressed="${PK===k}">${k}</button>`).join("")}</div><label class="sup-nl" style="max-width:none"><span>${{Idea:"What's your idea?","Shout-out":"Who do you want to thank, and for what?",Question:"What do you want to ask?",Win:"What went well?"}[PK]}</span><textarea name="t" rows="3" required maxlength="1500"></textarea></label><button class="btn">Post</button><p class="note">Please don't use children's names or private details. Everyone with the staff code can read this.</p></form>
 <div class="row tr-bk" role="group" aria-label="Show">${[""].concat(KINDS).map(k=>`<button type="button" class="btn ${BK===k?"":"ghost"}" data-c="bk" data-v="${k}" aria-pressed="${BK===k}">${k?{Idea:"Ideas","Shout-out":"Shout-outs",Question:"Questions",Win:"Wins"}[k]:"Everything"}</button>`).join("")}</div>
 ${L.length?L.map(p=>{const R=B.replies.filter(r=>r.ref===p.id).sort((a,b)=>a.ts-b.ts);return `<article class="sup-c cn-p" data-p="${p.id}"><div class="sup-ch"><em>${esc(p.kind)}</em>${p.pin?'<em class="cn-wk">Pinned</em>':""}<b>${esc(p.by)}</b><small>${esc(p.site)}, ${esc(ago(p.ts))}</small></div><p class="cn-tx">${esc(p.text)}</p>
  <div class="row"><button type="button" class="btn ${p.mine?"":"ghost"}" data-c="thx" aria-pressed="${p.mine}">${p.mine?"You said thanks":"Say thanks"}${p.thanks?" ("+p.thanks+")":""}</button>${me.admin?`<button type="button" class="btn ghost" data-c="pin">${p.pin?"Unpin":"Pin to top"}</button>`:""}${own(p)?`<button type="button" class="btn ghost" data-c="pdel">${SURE===p.id?"Tap again to delete":"Delete"}</button>`:""}</div>
  ${R.length?`<ul class="sup-th">${R.map(r=>`<li><b>${esc(r.by)}</b> (${esc(r.site)}, ${esc(ago(r.ts))}): ${esc(r.text)}${own(r)?` <button type="button" class="sup-x" data-c="rdel" data-v="${r.id}" aria-label="Delete this reply">x</button>`:""}</li>`).join("")}</ul>`:""}<form class="sup-re" data-re><input name="t" maxlength="500" required aria-label="Write back" placeholder="Write back"><button class="btn ghost">Send</button></form></article>`}).join(""):`<p class="lede">${BK?"Nothing here yet.":"No posts yet. Be the first to share."}</p>`}`}

/* ---------- just for me ---------- */
function mine(o){if(!ADMIN())return `<section class="card"><h3 class="lsec">This page is for the site's admin</h3><button type="button" class="btn" data-c="pin2">Admin sign in</button></section>`;
 const dr=o.ideas.filter(x=>x.draft),g=gate(),NK_=["Idea","To do","Follow up","Plan"];
 const notes=g?g:!B.me.admin?`<section class="card"><h3 class="lsec">Private notes</h3><p>You're signed in with the staff code. Private notes open with your coordinator code, which is in the Settings tab of your Supplies sheet.</p><button type="button" class="btn" data-c="recode">Type my coordinator code</button></section>`:`<form class="sup-form" data-note><h3 class="lsec">Private notes</h3><div class="row" role="group" aria-label="What kind">${NK_.map(k=>`<button type="button" class="btn ${NK===k?"":"ghost"}" data-c="nk" data-v="${k}" aria-pressed="${NK===k}">${k}</button>`).join("")}</div><label class="sup-nl" style="max-width:none"><span>Write a note</span><textarea name="t" rows="3" required maxlength="3000"></textarea></label><button class="btn">Save note</button><p class="note">These save in your Google Sheet and only open with your coordinator code. Still, leave out children's names.</p></form>
  ${(N=>N.length?N.map(n=>`<div class="sup-c cn-n${n.done?" got":""}" data-n="${n.id}"><label class="shop-ck"><input type="checkbox" data-nd${n.done?" checked":""} aria-label="Done"></label><div><em>${esc(n.kind)}</em><small>${esc(ago(n.ts))}</small><p class="cn-tx" contenteditable="true" spellcheck="true" data-nt>${esc(n.text)}</p></div><button type="button" class="btn ghost" data-c="ndel">${SURE===n.id?"Tap again to delete":"Delete"}</button></div>`).join(""):`<p class="lede">No notes here yet.</p>`)((B.notes||[]).filter(n=>DONE||!n.done).sort((a,b)=>a.done-b.done||b.ts-a.ts))}${(B.notes||[]).some(n=>n.done)?`<div class="row"><button type="button" class="btn ghost" data-c="done">${DONE?"Hide what's done":"Show what's done"}</button></div>`:""}`;
 return `${notes}<section class="tr-g"><div class="tr-gh"><h3 class="lsec">Draft ideas</h3><span>${dr.length}</span><button type="button" class="btn ghost" data-c="newdraft">Start a draft</button></div><p>Ideas you're still working on. They stay off the Connection pages until you share them. (Your site's code is public, so use private notes for anything sensitive.)</p><div class="tr-grid">${dr.map(x=>card(o,x,true).replace(/<span class="shop-grip"[\s\S]*?<\/span>/,"").replace('<div class="row">',`<label class="sup-nl"><span>Goes in</span><select data-dg>${[["kids","With kids"],["community","Build community"]].map(([k,l])=>`<optgroup label="${l}">${o.groups.filter(g=>g.tab===k).map(g=>`<option value="${g.id}"${g.id===x.g?" selected":""}>${esc(g.t)}</option>`).join("")}</optgroup>`).join("")}</select></label><div class="row">`)).join("")}</div></section>`}

/* ---------- taps and typing ---------- */
const textOf=el=>el.innerText.replace(/\u00a0/g," ").replace(/\n{3,}/g,"\n\n").trim();
const sure=k=>{if(SURE===k){SURE="";return true}SURE=k;redraw();setTimeout(()=>{if(SURE===k){SURE="";if(!typing())redraw()}},5000);return false};
const focusOn=s=>setTimeout(()=>{const e=view().querySelector(s);if(e){e.scrollIntoView({block:"center"});e.focus();getSelection().selectAllChildren(e)}},60);
function tap(b){const a=b.dataset.c,v=b.dataset.v||"",o=load(),ie=b.closest("[data-i]"),ge=b.closest("[data-g]"),pe=b.closest("[data-p]"),ne=b.closest("[data-n]"),x=ie&&o.ideas.find(i=>i.id===ie.dataset.i);
 if(a==="clear"){Q="";MAX=0;return redraw()}if(a==="print")return window.print();
 if(a==="ask"){const n=o.qs.length;if(n>1){let k;do k=Math.floor(Math.random()*n);while(k===ASK%n);ASK=k}view().querySelector(".cn-q").textContent=o.qs[ASK%n]||"";return}
 if(a==="qall"){const w=window.open("","_blank");if(!w){toast("Allow pop-ups to print.");return}w.document.write(`<!doctype html><meta charset="utf-8"><title>Circle questions</title><style>body{font:700 17px Nunito,Arial,sans-serif;margin:.4in;color:#13201f}h1{font-size:26px;margin:0 0 12px}div{display:grid;grid-template-columns:1fr 1fr 1fr}p{border:1.5px dashed #777;margin:0;padding:16px 12px;min-height:74px;display:grid;place-items:center;text-align:center;break-inside:avoid}</style><h1>Circle questions</h1><div>${o.qs.map(q=>`<p>${esc(q)}</p>`).join("")}</div>`);w.document.close();setTimeout(()=>w.print(),300);return}
 if(a==="pin2")return YE().askPin&&YE().askPin(()=>redraw());
 if(a==="bk"){BK=v;return redraw()}if(a==="pk"||a==="nk"){const t=view().querySelector("textarea[name=t]"),k=t?t.value:"";if(a==="pk")PK=v;else NK=v;redraw();const n=view().querySelector("textarea[name=t]");if(n){n.value=k;n.focus()}return}
 if(a==="fresh")return call("board",{},"Up to date.");
 if(a==="done"){DONE=!DONE;return redraw()}
 if(a==="recode"){B=null;BERR="Type your coordinator code in the Staff code box.";return redraw()}
 if(a==="thx")return call("postThanks",{id:pe.dataset.p});
 if(a==="pin")return call("postPin",{id:pe.dataset.p,on:!B.posts.find(p=>p.id===pe.dataset.p).pin});
 if(a==="pdel"){if(sure(pe.dataset.p))call("postDelete",{id:pe.dataset.p},"Deleted.");return}
 if(a==="rdel"){if(sure("r"+v))call("postReplyDelete",{id:v},"Deleted.");else toast("Tap x again to delete that reply.");return}
 if(a==="ndel"){if(sure(ne.dataset.n))call("noteDelete",{id:ne.dataset.n},"Deleted.");return}
 if(!ADMIN())return;
 if(a==="star"&&x){x.star=x.star?0:1;if(x.star)x.draft=0;save(o,x.star?"Added to Try this week at the top.":"Taken off.");return redraw()}
 if(a==="draft"&&x){x.draft=x.draft?0:1;if(x.draft)x.star=0;save(o,x.draft?"It's a draft now. Find it in Just for me.":"Shared. Everyone can see it.");return redraw()}
 if(a==="rm"&&x){if(sure(x.id)){o.ideas=o.ideas.filter(i=>i!==x);o.off.push(x.id);save(o,"Removed.");redraw()}return}
 if(a==="add"||a==="newdraft"){const n={id:uid("i"),g:a==="add"?ge.dataset.g:(o.groups[0]||{}).id,t:"New idea",m:5,d:"",say:"",draft:a==="newdraft"?1:0};if(!n.g)return toast("Add a section first.");o.ideas.push(n);save(o);redraw();return focusOn(`[data-i="${n.id}"] h4`)}
 if(a==="gadd"){const n={id:uid("g"),tab:/community/.test(location.hash)?"community":"kids",t:"New section",d:""};o.groups.push(n);save(o);redraw();return focusOn(`[data-g="${n.id}"] [data-gt="t"]`)}
 if(a==="grm"){const id=ge.dataset.g;if(sure(id)){o.ideas.filter(i=>i.g===id).forEach(i=>o.off.push(i.id));o.ideas=o.ideas.filter(i=>i.g!==id);o.groups=o.groups.filter(g=>g.id!==id);o.off.push(id);save(o,"Section removed.");redraw()}}}
function wire(V){const R=V.querySelector(".cn");if(!R)return;const one=s=>R.querySelector(s),tab=()=>/community/.test(location.hash)?"community":"kids";
 R.addEventListener("click",e=>{const b=e.target.closest("[data-c]");if(b&&R.contains(b)){e.preventDefault();tap(b)}});
 const q=one("[data-q]");if(q)q.addEventListener("input",()=>{Q=q.value;const l=one("#cn-list");l.innerHTML=list(load(),tab());grips(l)});
 R.addEventListener("change",e=>{const t=e.target;if(t.matches("[data-max]")){MAX=+t.value;return redraw()}if(t.matches("[data-nd]"))return call("noteSave",{id:t.closest("[data-n]").dataset.n,done:t.checked});
  if(t.matches("[data-dg]")){const o=load(),x=o.ideas.find(i=>i.id===t.closest("[data-i]").dataset.i);if(x){x.g=t.value;save(o,"Moved.")}}});
 R.addEventListener("submit",e=>{e.preventDefault();const f=e.target,t=f.elements.t&&f.elements.t.value.trim(),b=f.querySelector("button.btn:not([type=button])");
  if(f.matches("[data-in]")){const el=f.elements;SUP().setId&&SUP().setId({name:el.n.value.trim(),site:el.s.value,code:el.c.value.trim()});B=null;BERR="";if(document.activeElement)document.activeElement.blur();return redraw()}
  if(!t)return;if(b)b.disabled=true;const done=j=>{if(b)b.disabled=false;if(j){if(document.activeElement)document.activeElement.blur();redraw()}};
  if(f.matches("[data-post]"))call("postAdd",{kind:PK,text:t},"Posted.").then(done);else if(f.matches("[data-re]"))call("postReply",{ref:f.closest("[data-p]").dataset.p,text:t},"Sent.").then(done);else if(f.matches("[data-note]"))call("noteAdd",{kind:NK,text:t},"Saved.").then(done)});
 R.addEventListener("keydown",e=>{if(e.key==="Escape"&&(e.target.isContentEditable||/INPUT|TEXTAREA/.test(e.target.tagName)))e.target.blur()});
 R.addEventListener("paste",e=>{if(e.target.closest&&e.target.closest("[contenteditable]")){e.preventDefault();document.execCommand("insertText",false,(e.clipboardData||window.clipboardData).getData("text/plain"))}});
 R.addEventListener("focusout",e=>{const t=e.target;if(!t.matches)return;
  if(t.matches("[data-nt]")){const id=t.closest("[data-n]").dataset.n,n=(B&&B.notes||[]).find(x=>x.id===id),v=textOf(t);if(n&&v&&v!==n.text)call("noteSave",{id,text:v},"Saved.");return}
  if(!ADMIN())return;const o=load(),v=t.isContentEditable?textOf(t):String(t.value||"").trim();
  if(t.matches("[data-qs]")){const L=v.split(/\n+/).map(x=>x.trim()).filter(Boolean);if(L.join("\n")!==o.qs.join("\n")){o.qs=L;ASK=-1;save(o,"Questions saved.")}return later()}
  if(t.dataset.gt){const g=o.groups.find(x=>x.id===t.closest("[data-g]").dataset.g),k=t.dataset.gt;if(!g||g[k]===v||(k==="t"&&!v))return later();g[k]=v;save(o);return later()}
  const ie=t.closest("[data-i]"),x=ie&&o.ideas.find(i=>i.id===ie.dataset.i);if(!x)return;
  if(t.matches("[data-min]")){const n=Math.max(0,Math.min(600,Math.round(Number(v)||0)));if(n!==(x.m||0)){x.m=n;save(o)}return}
  const k=t.dataset.f;if(!k||(x[k]||"")===v||(k==="t"&&!v))return k&&later();x[k]=v;save(o);later()});
 grips(R)}
/* drag an idea to another spot or section, or a section by its own grip */
function grips(R){R.querySelectorAll("[data-grip]").forEach(g=>g.addEventListener("pointerdown",e=>{e.preventDefault();if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();PEND=true;
 const grp=g.dataset.grip==="g",el=g.closest(grp?".tr-g":".tr-c"),root=g.closest(".cn"),fold=v=>{const y=g.getBoundingClientRect().top;root.classList.toggle(grp?"foldg":"foldc",v);scrollBy(0,g.getBoundingClientRect().top-y)};el.classList.add("drag");fold(true);
 let x=e.clientX,y=e.clientY,moved=false,raf=0;
 const move=()=>{const at=document.elementFromPoint(x,y);if(!at)return;if(grp){const o=at.closest(".tr-g");if(o&&o!==el){const r=o.getBoundingClientRect();if(y>r.top+r.height/2)o.after(el);else o.before(el)}return}
  const c=at.closest(".tr-c"),G=at.closest(".tr-g");if(c&&c!==el){const r=c.getBoundingClientRect(),one=r.width>c.parentNode.clientWidth*.7;if(one?y>r.top+r.height/2:x>r.left+r.width/2)c.after(el);else c.before(el)}else if(G&&!G.contains(el))G.querySelector(".tr-grid").append(el)};
 const tick=()=>{const d=y<80?-14:y>innerHeight-120?14:0;if(d){scrollBy(0,d);move()}raf=requestAnimationFrame(tick)};raf=requestAnimationFrame(tick);
 const mv=v=>{x=v.clientX;y=v.clientY;moved=true;move()};
 const up=()=>{cancelAnimationFrame(raf);removeEventListener("pointermove",mv);removeEventListener("pointerup",up);removeEventListener("pointercancel",up);el.classList.remove("drag");fold(false);const top=g.getBoundingClientRect().top+scrollY;PEND=false;
  if(moved){const o=load(),slots=(L,ids)=>{const by=new Map(L.map(i=>[i.id,i]));let k=0;return L.map(i=>ids.includes(i.id)?by.get(ids[k++]):i)};if(grp)o.groups=slots(o.groups,[...root.querySelectorAll(".tr-g")].map(n=>n.dataset.g));else{o.ideas.find(i=>i.id===el.dataset.i).g=el.closest(".tr-g").dataset.g;o.ideas=slots(o.ideas,[...root.querySelectorAll("#cn-list .tr-c")].map(n=>n.dataset.i))}save(o)}redraw();if(moved)scrollTo(0,top-innerHeight/3)};
 addEventListener("pointermove",mv);addEventListener("pointerup",up);addEventListener("pointercancel",up)}))}

window.YCH_CONNECT={page,redraw};
let was=EDITING()+"|"+ADMIN();new MutationObserver(()=>{const n=EDITING()+"|"+ADMIN();if(n!==was){was=n;redraw()}}).observe(document.documentElement,{attributes:true,attributeFilter:["class"]});
const st=document.createElement("style");st.textContent=`
.cn-say{border-left:5px solid #ffd60a;padding-left:10px}.cn-say .shop-ed{display:block;margin-top:4px}.cn em.cn-wk{background:#ffd60a}.cn-star{border-width:4px}.cn-week{background:light-dark(#fff7c2,#33301a);border:3px solid #13201f;border-radius:18px;padding:14px 16px 18px;margin:18px 0}.cn-week .lsec{margin:0}
.cn-ask{text-align:center}.cn-ask .row{justify-content:center}.cn-q{font-weight:900;font-size:clamp(22px,4vw,32px);line-height:1.25;margin:10px auto 14px;max-width:24ch;min-height:2.4em;display:grid;place-items:center}.cn .cn-m{display:flex;align-items:center;gap:6px;font-weight:800}.cn .cn-m input{width:64px!important;min-height:36px!important}
.cn .sup-in,.cn .sup-in form{max-width:560px}.cn .sup-in label{display:block;margin:10px 0}.cn-tx{white-space:pre-wrap;overflow-wrap:anywhere}.cn-p .sup-ch b{font-size:17px}.cn-p small,.cn-n small{font-weight:700;opacity:.8}.cn-n{display:flex;gap:10px;align-items:flex-start}.cn-n>div{flex:1;min-width:0}.cn-n .cn-tx{padding:4px;border-radius:6px}.cn-n .cn-tx:focus{outline:2px solid #ff4fa3}.cn-n.got .cn-tx{text-decoration:line-through;opacity:.65}
@media(max-width:600px){.cn-n{flex-wrap:wrap}}
@media print{.cn .tr-grid{grid-template-columns:1fr 1fr}.cn .tr-c{break-inside:avoid}.cn-ask .note{display:none}}`;
document.head.appendChild(st);
if(/^#connect/.test(location.hash))redraw();
})();
