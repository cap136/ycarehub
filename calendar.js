/* Calendar (Dec 21 2026): school dates and Y Care dates in one month view. Used by LPYCare and ycarehub.
   Built-in dates: data/calendar.js. The school's own events: data/school-feed.js (refreshed by a GitHub job in LPYCare).
   Admin: tap a day to add a date, tap a date to change it. Saved in data/site.js (calendar) through edit.js. */
(function(){
"use strict";
const B=window.YCH_CAL||{ev:[],links:[]};
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const YE=()=>window.YCH_EDIT||{},ADMIN=()=>!!(YE().isAdmin&&YE().isAdmin()&&YE().setCalendar);
const W={off:["No school","School"],school:["School date","School"],sdo:["School Days Out","Y Care"],closed:["Y Care closed","Y Care"],y:["Y Care date","Y Care"]},isY=w=>w==="sdo"||w==="closed"||w==="y";
const iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"),at=s=>new Date(s+"T12:00"),plus=(s,n)=>{const d=at(s);d.setDate(d.getDate()+n);return iso(d)};
const today=()=>iso(new Date()),fmt=(s,o)=>at(s).toLocaleDateString("en-US",o||{weekday:"short",month:"short",day:"numeric"});
const span=x=>x.e&&x.e>x.s?fmt(x.s)+" to "+fmt(x.e):fmt(x.s);
const load=()=>{const c=((YE().site||window.YCH_SITE||{}).calendar)||{};return {add:(c.add||[]).map(x=>Object.assign({},x)),over:JSON.parse(JSON.stringify(c.over||{})),off:(c.off||[]).slice()}};
const save=o=>YE().setCalendar(o);
function base(){const L=B.ev.map(([id,w,s,e,t,n])=>({id,w,s,e,t,n:n||(w==="sdo"?B.sdo:"")}));((window.YCH_FEED||{}).ev||[]).forEach(([id,s,e,t,n])=>L.push({id,w:/no school|no students/i.test(t)?"off":"school",s,e,t,n}));return L}
function all(){const o=load();return base().filter(x=>!o.off.includes(x.id)).map(x=>Object.assign(x,o.over[x.id])).concat(o.add).sort((a,b)=>a.s<b.s?-1:a.s>b.s?1:ord(a)-ord(b))}
const ord=x=>["off","closed","sdo","school","y"].indexOf(x.w);
let M="",SHOW="",ID="",T;
const view=()=>document.getElementById("view");
function toast(m,undo){let t=document.getElementById("cal-toast");if(!t){t=document.createElement("div");t.id="cal-toast";t.className="lan-toast";t.setAttribute("role","status");document.body.appendChild(t)}t.textContent=m;if(undo){const b=document.createElement("button");b.type="button";b.textContent="Undo";b.onclick=()=>{undo();t.classList.remove("on")};t.append(" ",b)}t.classList.add("on");clearTimeout(T);T=setTimeout(()=>t.classList.remove("on"),undo?8000:3400)}
const chip=x=>`<button type="button" class="cal-e k-${x.w}" data-ev="${esc(x.id)}">${esc(x.t||"New date")}</button>`;
function page(V){
 if(!M)M=today().slice(0,7);const L=all().filter(x=>!SHOW||(SHOW==="y")===isY(x.w)),ad=ADMIN(),[y,m]=M.split("-").map(Number),first=M+"-01",lead=at(first).getDay(),n=new Date(y,m,0).getDate(),now=today();
 let g="";for(let i=0;i<Math.ceil((lead+n)/7)*7;i++){const d=plus(first,i-lead),out=d.slice(0,7)!==M,E=out?[]:L.filter(x=>x.s<=d&&(x.e||x.s)>=d&&(x.s===x.e||!x.e||x.w==="y"||x.id[0]==="a"||!/^(0|6)$/.test(at(d).getDay())));
  g+=`<div class="cal-d${out?" out":""}${d===now?" now":""}${E.some(x=>x.w==="off")?" none":""}"${out?' aria-hidden="true"':""}><span class="cal-n">${ad&&!out?`<button type="button" data-day="${d}" aria-label="Add a date on ${esc(fmt(d,{month:"long",day:"numeric"}))}">${+d.slice(8)}</button>`:+d.slice(8)}</span>${E.map(chip).join("")}</div>`}
 const mine=L.filter(x=>x.s<=plus(first,n-1)&&(x.e||x.s)>=first),next=L.filter(x=>(x.e||x.s)>=now).slice(0,10);
 const row=x=>`<li class="k-${x.w}"><button type="button" data-ev="${esc(x.id)}"><b>${esc(span(x))}</b><span>${esc(x.t||"New date")}${x.n&&x.w!=="sdo"?`<small>${esc(x.n)}</small>`:""}</span></button></li>`;
 V.innerHTML=`<section class="ucover noprint" style="background:var(--soft,#e6f3fb)"><div class="unum long">Calendar</div><h2>School and Y Care dates</h2><p>${esc(B.school)} days off, school events, and when Y Care is open.</p></section>
 <div class="pe-free cal"><div class="cal-bar noprint"><div class="row"><button type="button" class="btn ghost" data-c="prev" aria-label="Month before">Back</button><button type="button" class="btn ghost" data-c="today">Today</button><button type="button" class="btn ghost" data-c="next" aria-label="Month after">Next</button></div>
 <div class="row" role="group" aria-label="Show">${[["","Everything"],["s","School"],["y","Y Care"]].map(([k,t])=>`<button type="button" class="btn ${SHOW===k?"":"ghost"}" data-show="${k}" aria-pressed="${SHOW===k}">${t}</button>`).join("")}</div>
 <div class="row">${ad?`<button type="button" class="btn" data-c="add">Add a date</button>`:""}<button type="button" class="btn ghost" data-c="print">Print this month</button></div></div>
 <h3 class="lsec cal-m" aria-live="polite">${esc(at(first).toLocaleDateString("en-US",{month:"long",year:"numeric"}))}</h3>
 <p class="cal-key">${Object.keys(W).filter(k=>k!=="y"||L.some(x=>x.w==="y")).filter(k=>!SHOW||(SHOW==="y")===isY(k)).map(k=>`<span class="k-${k}">${W[k][0]}</span>`).join("")}</p>
 <div class="cal-g"><div class="cal-h">${["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(d=>`<span>${d}</span>`).join("")}</div><div class="cal-ds">${g}</div></div>
 <ul class="cal-l cal-phone">${mine.map(row).join("")||"<li>Nothing this month.</li>"}</ul>
 <section class="noprint"><h3 class="lsec">Coming up</h3><ul class="cal-l">${next.map(row).join("")||"<li>Nothing coming up.</li>"}</ul>
 <p class="note">${esc(B.note)}</p><p class="cal-src">${B.links.map(([t,u])=>`<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`).join("")}</p>${ad?`<p class="note">Tap a day's number to add a date, or tap any date to change it.${load().off.length?` <button type="button" class="cal-a" data-c="back">Bring back ${load().off.length} removed</button>`:""}</p>`:""}</section></div>`;
}
function redraw(){if(location.hash!=="#calendar")return;const y=scrollY;page(view());scrollTo(0,y)}
/* ---------- one date ---------- */
function put(id,k,v){const o=load(),a=o.add.find(x=>x.id===id);if(a)a[k]=v;else(o.over[id]=o.over[id]||{})[k]=v;const x=all().find(y=>y.id===id)||{},s=k==="s"?v:x.s,e=k==="e"?v:x.e;if(e&&e<=s){if(a)a.e="";else o.over[id].e=""}save(o)}
function box(id){const x=all().find(y=>y.id===id);if(!x)return;ID=id;const ad=ADMIN();let d=document.getElementById("cal-dlg");
 if(!d){d=document.createElement("dialog");d.id="cal-dlg";document.body.appendChild(d);d.addEventListener("click",e=>{if(e.target===d||e.target.closest("[data-x]"))d.close();else act(e)});d.addEventListener("change",e=>{const k=e.target.dataset.k;if(!k)return;const v=e.target.value.trim();if((k==="t"||k==="s")&&!v){box(ID);return}put(ID,k,v);if(k==="s"||k==="e"||k==="w")box(ID);redraw()});
  d.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.matches("input"))e.target.blur()});
  d.addEventListener("close",()=>{const a=document.activeElement;if(a&&d.contains(a))a.blur();const o=load(),n=o.add.find(y=>y.id===ID);if(n&&!n.t){o.add=o.add.filter(y=>y!==n);save(o)}ID="";redraw()})}
 d.className="pe-free cal";d.innerHTML=ad?`<div class="cal-top"><span class="k-${x.w}">${W[x.w][0]}</span><button type="button" class="btn ghost" data-x>Close</button></div>
 <label>Name<input data-k="t" value="${esc(x.t)}" autocomplete="off"></label><div class="cal-2"><label>First day<input type="date" data-k="s" value="${esc(x.s)}"></label><label>Last day<input type="date" data-k="e" min="${esc(x.s)}" value="${esc(x.e||x.s)}"></label></div>
 <label>Kind<select data-k="w">${Object.keys(W).map(k=>`<option value="${k}"${k===x.w?" selected":""}>${W[k][0]}</option>`).join("")}</select></label><label>Details<textarea data-k="n" rows="3">${esc(x.n)}</textarea></label><button type="button" class="btn ghost" data-c="del">Remove this date</button>`
 :`<div class="cal-top"><span class="k-${x.w}">${W[x.w][0]}</span><button type="button" class="btn ghost" data-x>Close</button></div><h3>${esc(x.t)}</h3><p><b>${esc(span(x))}</b></p>${x.n?`<p>${esc(x.n)}</p>`:""}`;
 if(!d.open)d.showModal();if(ad&&!x.t)d.querySelector("[data-k=t]").focus()}
function add(day){const o=load(),id="a"+Date.now().toString(36);o.add.push({id,w:"y",s:day,e:"",t:"",n:""});save(o);box(id)}
const move=n=>{const [y,m]=M.split("-").map(Number);M=iso(new Date(y,m-1+n,1)).slice(0,7);redraw()};
function act(e){const b=e.target.closest("[data-ev],[data-day],[data-c],[data-show]");if(!b)return;const D=b.dataset;
 if(D.ev!=null)return box(D.ev);if(D.day)return add(D.day);if(D.show!=null){SHOW=D.show;return redraw()}
 if(D.c==="prev")return move(-1);if(D.c==="next")return move(1);if(D.c==="today"){M=today().slice(0,7);return redraw()}
 if(D.c==="print")return print();if(D.c==="add")return add(M===today().slice(0,7)?today():M+"-01");
 if(D.c==="back"){const o=load();o.off=[];save(o);redraw();return toast("Dates are back.")}
 if(D.c==="del"){const was=load(),o=load(),id=ID;if(o.add.some(x=>x.id===id))o.add=o.add.filter(x=>x.id!==id);else{o.off.push(id);delete o.over[id]}save(o);document.getElementById("cal-dlg").close();toast("Date removed.",()=>{save(was);redraw()})}}
document.addEventListener("click",e=>{if(location.hash==="#calendar"&&e.target.closest&&e.target.closest("#view .cal"))act(e)});
const css=document.createElement("style");css.textContent=`.cal .row{display:flex;gap:8px;flex-wrap:wrap}.cal-bar{display:flex;gap:10px 22px;flex-wrap:wrap;justify-content:space-between;margin:16px 0 0}.cal .cal-m{margin:18px 0 8px;font-size:32px}
.cal .k-off{--k:#ffd9d2;--b:#b3261e}.cal .k-closed{--k:#13201f;--b:#13201f;--t:#fff}.cal .k-sdo{--k:#c9efd3;--b:#1b7a3a}.cal .k-school{--k:#cfe6fb;--b:#0b5fa5}.cal .k-y{--k:#ead4f3;--b:#7a1f86}
.cal-key{display:flex;gap:8px;flex-wrap:wrap;margin:0 0 10px}.cal-key span,.cal-top span{background:var(--k);color:var(--t,#13201f);border:2px solid var(--b);border-radius:8px;padding:3px 10px;font-weight:800;font-size:14px}
.cal-g{border:3px solid var(--line);border-radius:14px;overflow:hidden;background:var(--card)}.cal-h,.cal-ds{display:grid;grid-template-columns:repeat(7,minmax(0,1fr))}.cal-h span{padding:8px;font-weight:900;text-align:center;border-bottom:3px solid var(--line)}
.cal-d{min-height:112px;padding:5px;border-right:1px solid #8889;border-bottom:1px solid #8889;display:flex;flex-direction:column;gap:4px}.cal-d:nth-child(7n){border-right:0}.cal-d.out{opacity:.4}.cal-d.none{background:light-dark(#fff3f0,#3a2320)}
.cal-n{font-weight:900;align-self:flex-start}.cal-n button{font:inherit;color:inherit;background:none;border:2px solid transparent;border-radius:8px;min-width:32px;min-height:32px;cursor:pointer}.cal-n button:hover{border-color:var(--line)}.cal-d.now .cal-n{background:var(--yel,#027dc7);color:#fff;border-radius:8px;min-width:30px;text-align:center}
.cal-e{background:var(--k);color:var(--t,#13201f);border:0;border-left:5px solid var(--b);border-radius:6px;padding:5px 6px;font:800 13px/1.25 Nunito,sans-serif;text-align:left;cursor:pointer;overflow-wrap:anywhere}.cal-e.k-closed{border-left-color:#ff9d8f}
.cal-l{list-style:none;padding:0;margin:0;display:grid;gap:8px}.cal-l li button{display:flex;gap:4px 16px;width:100%;text-align:left;background:var(--card);color:var(--ink);border:2px solid var(--line);border-left:12px solid var(--b);border-radius:10px;padding:10px 14px;font:700 16px/1.35 Nunito,sans-serif;cursor:pointer;min-height:44px}.cal-l li b{flex:0 0 250px}.cal-l small{display:block;color:var(--mute)}.cal-phone{display:none}
.cal-src{display:flex;gap:8px 20px;flex-wrap:wrap}.cal-src a,.cal-a{color:var(--ink);font-weight:800;text-decoration:underline;padding:8px 0}.cal-a{background:none;border:0;font:inherit;font-weight:800;cursor:pointer}
#cal-dlg{border:4px solid var(--line);border-radius:18px;background:var(--card);color:var(--ink);padding:18px;width:min(480px,94vw)}#cal-dlg::backdrop{background:#0009}.cal-top{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}#cal-dlg h3{margin:0 0 6px;font-size:26px}#cal-dlg label{display:block;font-weight:800;margin:0 0 12px}#cal-dlg input,#cal-dlg select,#cal-dlg textarea{display:block;width:100%;box-sizing:border-box;margin-top:4px;min-height:44px;font:700 16px Nunito,sans-serif;border:2px solid var(--line);border-radius:10px;padding:8px 10px;background:var(--bg);color:var(--ink)}.cal-2{display:grid;grid-template-columns:1fr 1fr;gap:12px}
#cal-toast.on{pointer-events:auto}#cal-toast button{font:inherit;color:inherit;background:none;border:0;text-decoration:underline;cursor:pointer;min-height:36px}
@media(max-width:640px){.cal-d{min-height:52px;padding:3px;align-items:center}.cal-e{font-size:0;padding:0;width:80%;height:10px;border:1px solid var(--b)}.cal-h span{padding:6px 0;font-size:13px}.cal-phone{display:grid;margin-top:12px}.cal-l li button{flex-direction:column}.cal-l li b{flex:none}}
@media print{@page{size:landscape}.cal-d{min-height:96px}.cal-g,.cal-e,.cal-key span,.cal-d{-webkit-print-color-adjust:exact;print-color-adjust:exact}.cal-phone{display:none!important}#cal-toast{display:none}}`;document.head.appendChild(css);
window.YCH_CALP={page};
})();
