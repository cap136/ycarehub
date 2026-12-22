/* Roles and Positions chart v2.0 (Dec 21 2026). Shared by Control Center (private master chart)
   and ycarehub (public chart). Data lives in the "Roles and Positions" Google Sheet through its
   Apps Script web app; every change sends only the rows it touched.
   v2: the chart is a picture of the tables in the Settings popup (Positions, People, Locations).
   Locations are rows of the sheet's Roles tab whose parent is "__location" (sites = district or group).
   Use: ROLES.mount(element,{api,chart,title,sites,siteGroups,pinKey}) */
(function(){
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const LOC="__location";let live=Promise.resolve();/* the save in progress, if any */
const COLORS=["#0b7ec7","#0d8f8a","#7e2081","#e8542f","#d99a00","#3b8f3b","#c2185b","#5e5e5e"];
const I=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC={grip:I('<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>'),
 x:I('<path d="M6 6l12 12M18 6L6 18"/>'),plus:I('<path d="M12 5v14M5 12h14"/>'),more:I('<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'),
 user:I('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>'),undo:I('<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 010 10h-3"/>'),lock:I('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>'),
 gear:I('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>'),
 zin:I('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4-4M8 11h6M11 8v6"/>'),zout:I('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4-4M8 11h6"/>')};

function mount(root,cfg){
 const LS="roles-"+cfg.chart,pinKey=cfg.pinKey||"roles-pin";
 const st={roles:[],people:[],admin:false,edit:false,view:"anyone",contact:"admin",filter:"",zoom:+(lsGet(LS+"-zoom")||1),by:lsGet(LS+"-by")==="loc"?"loc":"pos",tab:"roles",ask:null,undo:[],msg:"",locked:false,loading:true};
 let PIN=lsGet(pinKey)||"",panel=null,drag=null,typing=null,sheet=null,pop=null,down=false,later=0;
 function lsGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
 function lsSet(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}}
 root.classList.add("rl");
 async function call(body){const r=await fetch(cfg.api,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(Object.assign({chart:cfg.chart,code:PIN},body))});return r.json()}
 async function load(){st.loading=true;draw();try{await live}catch(e){}
  if(!cfg.api){st.loading=false;st.msg="The roles sheet isn't connected yet.";draw();return}
  try{const j=await call({action:"get"});st.loading=false;
   if(!j.ok){st.locked=!!j.locked;st.msg=j.error||"Couldn't load the chart.";if(PIN&&!j.locked){}draw();return}
   st.locked=false;st.msg="";st.roles=j.roles||[];st.people=j.people||[];st.admin=!!j.admin;st.view=j.view;st.contact=j.contact;
   if(!st.admin&&PIN){PIN="";lsSet(pinKey,null)}
   st.edit=st.admin&&lsGet(LS+"-drag")==="1";if(!st.admin)closeSheet();draw();drawSheet()}
  catch(e){st.loading=false;st.msg="Couldn't reach the roles sheet. Check the internet connection and try again.";draw()}}
/* ---------- saving: only the rows that changed, one save at a time, tried again if the connection drops ---------- */
 let q=[],busy=false;
 function say(m,keep){[root,sheet].forEach(h=>{const s=h&&h.querySelector(".rl-say");if(s){s.textContent=m;s.classList.add("on")}});clearTimeout(say.t);if(!keep)say.t=setTimeout(()=>[root,sheet].forEach(h=>{const s=h&&h.querySelector(".rl-say");if(s)s.classList.remove("on")}),2500)}
 function merge(list){const o={};[["roles","delRoles"],["people","delPeople"]].forEach(([a,d])=>{const m=new Map(),x=new Set();list.forEach(c=>{(c[a]||[]).forEach(r=>{m.set(r.id,r);x.delete(r.id)});(c[d]||[]).forEach(i=>{m.delete(i);x.add(i)})});o[a]=[...m.values()];o[d]=[...x]});return o}
 function send(ch){q.push(ch);if(!busy)live=flush()}
 async function flush(){busy=true;clearTimeout(flush.t);
  while(q.length){const n=q.length,body=merge(q);say("Saving...",true);
   try{const j=await call(Object.assign({action:"put"},body));q.splice(0,n);
    if(!j.ok){q=[];busy=false;say("Not saved: "+(j.error||"try again"),true);setTimeout(load,1500);return}
    if(!q.length)say("Saved")}
   catch(e){say("Not saved yet: no connection. Trying again...",true);flush.t=setTimeout(()=>{if(!busy)live=flush()},8000);break}}
  busy=false}
 addEventListener("beforeunload",e=>{if(q.length)e.preventDefault()});
 /* apply a change locally, remember how to undo it, then save it */
 function commit(ch,label){const before={roles:[],people:[],delRoles:[],delPeople:[]};
  (ch.roles||[]).forEach(r=>{const o=st.roles.find(x=>x.id===r.id);if(o)before.roles.push({...o});else before.delRoles.push(r.id)});
  (ch.people||[]).forEach(p=>{const o=st.people.find(x=>x.id===p.id);if(o)before.people.push({...o});else before.delPeople.push(p.id)});
  (ch.delRoles||[]).forEach(id=>{const o=st.roles.find(x=>x.id===id);if(o)before.roles.push({...o})});
  (ch.delPeople||[]).forEach(id=>{const o=st.people.find(x=>x.id===id);if(o)before.people.push({...o})});
  st.undo.push({ch:before,label});if(st.undo.length>40)st.undo.shift();
  apply(ch);refresh();send(ch)}
 function apply(ch){
  (ch.roles||[]).forEach(r=>{const i=st.roles.findIndex(x=>x.id===r.id);if(i>=0)st.roles[i]={...r};else st.roles.push({...r})});
  (ch.people||[]).forEach(p=>{const i=st.people.findIndex(x=>x.id===p.id);if(i>=0)st.people[i]={...p};else st.people.push({...p})});
  st.roles=st.roles.filter(r=>!(ch.delRoles||[]).includes(r.id));st.people=st.people.filter(p=>!(ch.delPeople||[]).includes(p.id))}
 function undo(){const u=st.undo.pop();if(!u){say("Nothing to undo");return}apply(u.ch);refresh();send(u.ch);say("Undid: "+u.label)}
 /* redraw after the tap that caused the change has finished, so that tap is never lost */
 function refresh(){clearTimeout(later);if(!sheet){draw();return}later=setTimeout(()=>{if(down){refresh();return}draw();drawSheet()},down?60:0)}
 /* ---------- tree helpers ---------- */
 const R=id=>st.roles.find(r=>r.id===id);
 const isLoc=r=>r.parent===LOC;
 const roles=()=>st.roles.filter(r=>!isLoc(r)),locs=()=>st.roles.filter(isLoc).sort((a,b)=>a.order-b.order);
 const kids=id=>roles().filter(r=>(R(r.parent)?r.parent:"")===id).sort((a,b)=>a.order-b.order);
 const inRole=id=>st.people.filter(p=>(R(p.role)?p.role:"")===id).sort((a,b)=>a.order-b.order||a.name.localeCompare(b.name));
 const under=id=>{const out=[];const go=x=>kids(x).forEach(k=>{out.push(k.id);go(k.id)});go(id);return out};
const split=v=>String(v||"").split(",").map(s=>s.trim()).filter(Boolean);
 const sitesOf=r=>split(r.sites);
 const siteList=()=>[...new Set([...locs().map(l=>l.title),...(cfg.sites||[]),...roles().flatMap(sitesOf),...st.people.flatMap(p=>split(p.location))])];
 const hits=r=>sitesOf(r).includes(st.filter)||inRole(r.id).some(p=>split(p.location).includes(st.filter));
 const shows=r=>!st.filter||hits(r)||under(r.id).some(i=>hits(R(i)));
 const showsP=p=>!st.filter||!p.location||split(p.location).includes(st.filter);
 /* ---------- drawing ---------- */
 function draw(){const ed=st.edit;
  const SL=siteList();if(st.filter&&!SL.includes(st.filter))st.filter="";
  const top=`<div class="rl-top"><h2 class="rl-h">${esc(cfg.title||"Roles and positions")}</h2><span class="rl-say" role="status"></span>
   <div class="rl-tools"><select class="rl-sel" data-a="by" aria-label="Show the chart"><option value="pos">By position</option><option value="loc"${st.by==="loc"?" selected":""}>By location</option></select>
   ${SL.length?`<select class="rl-sel" data-a="filter" aria-label="Show one location"><option value="">All locations</option>${SL.map(s=>`<option${s===st.filter?" selected":""}>${esc(s)}</option>`).join("")}</select>`:""}
   <button type="button" class="rl-b rl-ib" data-a="zout" title="Smaller" aria-label="Smaller">${IC.zout}</button><button type="button" class="rl-b rl-ib" data-a="zin" title="Bigger" aria-label="Bigger">${IC.zin}</button>
   <button type="button" class="rl-b${st.admin?" main":""}" data-a="settings">${st.admin?IC.gear:IC.lock}Settings</button></div></div>`;
  if(st.loading){root.innerHTML=top+`<p class="rl-note">Loading the chart...</p>`;return}
  if(st.msg&&!st.roles.length&&!st.people.length){root.innerHTML=top+`<div class="rl-empty"><p>${esc(st.msg)}</p>${st.locked||!st.admin?`<button type="button" class="rl-b main" data-a="pin">Type the admin PIN</button>`:""}</div>`;wire();return}
  const loose=inRole("").filter(showsP);
  const tray=ed||(loose.length&&st.by==="pos")?`<div class="rl-tray" data-drop="tray"><b>Not in a position yet</b><div class="rl-chips">${loose.map(chip).join("")||`<span class="rl-note">Drag a name here to take it out of a position.</span>`}</div></div>`:"";
  const tops=kids("").filter(shows);
  const tree=tops.length?`<ul class="rl-tree">${tops.map(node).join("")}</ul>`:`<div class="rl-empty"><p>${st.admin?"No positions yet. Open Settings and type them into the table. The chart draws itself.":"No positions yet."}</p>${st.admin?`<button type="button" class="rl-b main" data-a="settings">${IC.gear}Open Settings</button>`:""}</div>`;
  if(st.by==="loc"){root.innerHTML=top+byLocation(SL);wire();return}
  root.innerHTML=top+(ed?`<p class="rl-note rl-help">Drag a box by its dots: drop it in the middle of another box to put it under that one, or on a box's left or right edge to put it beside. Drag a name into any box. Tap words to change them. Tap a name for its details.</p>`:"")+(ed?tray:"")+`<div class="rl-scroll${ed?" rl-ed":""}"><div class="rl-zoom" style="zoom:${st.zoom}"><div class="rl-droptop" data-drop="top">${ed?"Drop a box here to make it a top position":""}</div>${tree}</div></div>`+(ed?"":tray);
  wire()}
 function chip(p){const ed=st.edit;return `<div class="rl-chip" data-p="${esc(p.id)}" tabindex="0" role="button"><span class="rl-name"${ed?` data-edit="p:${esc(p.id)}"`:""}>${esc(p.name)||"Name"}</span>${p.location?`<small>${esc(p.location)}</small>`:""}${ed?`<button type="button" class="rl-pi" data-pi="${esc(p.id)}" title="Details" aria-label="Details for ${esc(p.name)}">${IC.more}</button>`:""}</div>`}
 /* the same rows, grouped by location */
 function byLocation(SL){const list=SL.filter(s=>!st.filter||s===st.filter),z=h=>`<div class="rl-scroll"><div style="zoom:${st.zoom}"><div class="rl-locs">${h}</div></div></div>`;
  const card=(name,sub,note,rs,ps)=>{const groups=rs.map(r=>[r,ps.filter(p=>p.role===r.id)]),rest=ps.filter(p=>!rs.some(r=>r.id===p.role));
   return `<div class="rl-loc"><div class="rl-title">${esc(name)}</div>${sub?`<div class="rl-tags"><span>${esc(sub)}</span></div>`:""}${note?`<p class="rl-note">${esc(note)}</p>`:""}${groups.map(([r,g])=>`<div class="rl-lr" style="--c:${esc(r.color||COLORS[0])}"><b data-r="${esc(r.id)}">${esc(r.title)}</b><div class="rl-chips">${g.map(p=>chip({...p,location:""})).join("")||`<span class="rl-note">No name yet</span>`}</div></div>`).join("")}${rest.length?`<div class="rl-lr"><b>No position yet</b><div class="rl-chips">${rest.map(p=>chip({...p,location:""})).join("")}</div></div>`:""}${!groups.length&&!rest.length?`<p class="rl-note">Nobody here yet.</p>`:""}</div>`};
  const order=treeRows().map(x=>x.o);
  const cards=list.map(s=>{const l=locs().find(x=>x.title===s)||{},ps=st.people.filter(p=>split(p.location).includes(s));return card(s,l.sites,l.notes,order.filter(r=>sitesOf(r).includes(s)||ps.some(p=>p.role===r.id)),ps)});
  const none=st.filter?[]:st.people.filter(p=>!split(p.location).length);
  if(none.length)cards.push(card("No location yet","","",order.filter(r=>none.some(p=>p.role===r.id)),none));
  return cards.length?z(cards.join("")):`<div class="rl-empty"><p>${st.admin?"No locations yet. Open Settings, then the Locations table.":"No locations yet."}</p>${st.admin?`<button type="button" class="rl-b main" data-a="settings" data-id="locs">${IC.gear}Open Settings</button>`:""}</div>`}
 function treeRows(){const out=[];const go=(id,d)=>kids(id).forEach(o=>{out.push({o,d});go(o.id,d+1)});go("",0);
  /* anything caught in a loop still shows, at the end */roles().forEach(o=>{if(!out.some(x=>x.o.id===o.id))out.push({o,d:0})});return out}
 function node(r){const ed=st.edit,c=r.color||COLORS[0],ks=kids(r.id).filter(shows),ps=inRole(r.id).filter(showsP);
  return `<li><div class="rl-box" data-r="${esc(r.id)}" style="--c:${esc(c)}">${ed?`<span class="rl-grip" data-grip="${esc(r.id)}" title="Drag to move" aria-label="Drag to move">${IC.grip}</span><button type="button" class="rl-x" data-a="del" data-id="${esc(r.id)}" title="Delete this position" aria-label="Delete this position">${IC.x}</button>`:""}
   <div class="rl-title"${ed?` data-edit="r:${esc(r.id)}"`:""}>${esc(r.title)||"Position"}</div>${sitesOf(r).length?`<div class="rl-tags">${sitesOf(r).map(s=>`<span>${esc(s)}</span>`).join("")}</div>`:""}
   <div class="rl-chips">${ps.map(chip).join("")}</div>
   ${ed?`<div class="rl-acts"><button type="button" class="rl-mini" data-a="addin" data-id="${esc(r.id)}">${IC.user}Name</button><button type="button" class="rl-mini" data-a="addunder" data-id="${esc(r.id)}">${IC.plus}Under</button><button type="button" class="rl-mini" data-a="rinfo" data-id="${esc(r.id)}" aria-label="More about this position">${IC.more}</button></div>`:r.notes?`<button type="button" class="rl-mini" data-a="rinfo" data-id="${esc(r.id)}">About</button>`:""}</div>
   ${ks.length?`<ul>${ks.map(node).join("")}</ul>`:""}</li>`}
 /* ---------- actions ---------- */
 const nextOrder=(list)=>list.reduce((m,x)=>Math.max(m,x.order||0),0)+1;
 function addRole(parent){const r={id:uid(),title:"New position",parent:parent||"",order:nextOrder(kids(parent||"")),sites:st.filter||"",color:parent&&R(parent)?R(parent).color:COLORS[0],notes:""};commit({roles:[r]},"add position");setTimeout(()=>startEdit(root.querySelector(`[data-edit="r:${CSS.escape(r.id)}"]`)),30)}
 function addPerson(role){const p={...fresh("people",uid()),name:"New name",role:role||"",order:nextOrder(inRole(role||""))};commit({people:[p]},"add name");setTimeout(()=>startEdit(root.querySelector(`[data-edit="p:${CSS.escape(p.id)}"]`)),30)}
 function wire(){
  root.querySelectorAll("[data-a]").forEach(b=>{const a=b.dataset.a;if(a==="filter"||a==="by"){b.onchange=()=>{st[a]=b.value;if(a==="by")lsSet(LS+"-by",b.value);draw()};return}b.onclick=e=>{e.stopPropagation();act(a,b.dataset.id)}});
  root.querySelectorAll("[data-edit]").forEach(n=>n.addEventListener("click",e=>{if(Date.now()-dropT<300)return;e.stopPropagation();startEdit(n)}));
  root.querySelectorAll(".rl-chip").forEach(c=>{c.addEventListener("click",e=>{if((e.target.closest("[data-edit]")&&!e.target.closest(".rl-pi"))||Date.now()-dropT<300)return;e.stopPropagation();st.admin?openSheet("people",c.dataset.p):personPanel(c.dataset.p)});c.addEventListener("keydown",e=>{if(e.key==="Enter"&&!typing)st.admin?openSheet("people",c.dataset.p):personPanel(c.dataset.p)})});
  if(st.admin&&!st.edit)root.querySelectorAll("[data-r]").forEach(b=>{b.classList.add("rl-tap");b.addEventListener("click",e=>{if(e.target.closest("button,.rl-chip"))return;openSheet("roles",b.dataset.r)})});
  if(st.edit){root.querySelectorAll("[data-grip]").forEach(g=>g.addEventListener("pointerdown",e=>startDrag(e,"r",g.dataset.grip,g.closest(".rl-box"))));
   root.querySelectorAll(".rl-chip").forEach(c=>c.addEventListener("pointerdown",e=>{if(typing&&typing.n.closest(".rl-chip")===c)return;if(e.target.closest(".rl-pi"))return;startDrag(e,"p",c.dataset.p,c)}))}}
 function act(a,id){
  if(a==="settings"){if(st.admin)openSheet(id||st.tab);else pinPanel(true);return}
  if(a==="addunder")return addRole(id);if(a==="addin")return addPerson(id);
  if(a==="zin"||a==="zout"){st.zoom=Math.max(.5,Math.min(1.5,Math.round((st.zoom+(a==="zin"?.1:-.1))*10)/10));lsSet(LS+"-zoom",st.zoom);const z=root.querySelector(".rl-zoom");if(z)z.style.zoom=st.zoom;return}
  if(a==="pin")return pinPanel();
  if(a==="del")return askDelete("roles",id);if(a==="rinfo")return st.admin?openSheet("roles",id):rolePanel(id)}
 /* ---------- typing right on the chart: Enter makes a new line, tap off or Esc finishes ---------- */
 function startEdit(n){if(!n||!st.edit)return;if(typing)endEdit();closePanel();const [k,id]=n.dataset.edit.split(":");typing={n,k,id,was:n.textContent};
  n.contentEditable="true";n.classList.add("rl-typing");n.focus();const s=getSelection(),rg=document.createRange();rg.selectNodeContents(n);s.removeAllRanges();s.addRange(rg);
  n.onkeydown=e=>{e.stopPropagation();if(e.key==="Escape"){e.preventDefault();n.blur()}else if(e.key==="Enter"){e.preventDefault();document.execCommand("insertLineBreak")}else if(e.key===" "){e.preventDefault();document.execCommand("insertText",false," ")}};
  n.onblur=()=>endEdit()}
 function endEdit(){const T=typing;if(!T)return;typing=null;const n=T.n;n.contentEditable="false";n.classList.remove("rl-typing");n.onblur=n.onkeydown=null;
  const t=(n.innerText||"").replace(/\u00a0/g," ").replace(/\n{2,}/g,"\n").trim();
  if(T.k==="r"){const r=R(T.id);if(r&&t&&t!==r.title)commit({roles:[{...r,title:t}]},"rename position");else draw()}
  else{const p=st.people.find(x=>x.id===T.id);if(p&&t&&t!==p.name)commit({people:[{...p,name:t}]},"rename");else draw()}}
 /* ---------- one floating box at a time: drag its top bar, shrink it ---------- */
 function closePanel(){if(panel){const f=document.activeElement;if(f&&panel.contains(f))f.blur();panel.remove();panel=null}}
 function openPanel(title,html){closePanel();const d=document.createElement("div");d.className="rl-panel";d.setAttribute("role","dialog");d.setAttribute("aria-label",title);
  d.innerHTML=`<div class="rl-ph"><b>${esc(title)}</b><button type="button" data-p="min" aria-label="Shrink">&#8722;</button><button type="button" data-p="x" aria-label="Close">${IC.x}</button></div><div class="rl-pb">${html}</div>`;
  document.body.appendChild(d);panel=d;const pos=JSON.parse(lsGet("roles-panel")||"null");const w=Math.min(340,innerWidth-16);d.style.width=w+"px";
  d.style.left=(pos?Math.min(pos.x,innerWidth-w-8):innerWidth-w-16)+"px";d.style.top=(pos?Math.min(pos.y,innerHeight-120):90)+"px";
  d.querySelector('[data-p="x"]').onclick=closePanel;d.querySelector('[data-p="min"]').onclick=()=>d.classList.toggle("small");
  const h=d.querySelector(".rl-ph");h.addEventListener("pointerdown",e=>{if(e.target.closest("button"))return;e.preventDefault();h.setPointerCapture(e.pointerId);const ox=e.clientX-d.offsetLeft,oy=e.clientY-d.offsetTop;
   const mv=v=>{d.style.left=Math.max(0,Math.min(innerWidth-60,v.clientX-ox))+"px";d.style.top=Math.max(0,Math.min(innerHeight-40,v.clientY-oy))+"px"},up=()=>{h.removeEventListener("pointermove",mv);h.removeEventListener("pointerup",up);lsSet("roles-panel",JSON.stringify({x:d.offsetLeft,y:d.offsetTop}))};
   h.addEventListener("pointermove",mv);h.addEventListener("pointerup",up)});
  d.addEventListener("keydown",e=>{if(e.key==="Escape"&&!e.target.matches("textarea"))closePanel()});return d.querySelector(".rl-pb")}
 function personPanel(id){const p=st.people.find(x=>x.id===id);if(!p)return;
  const f=(k,l)=>p[k]?`<p><b>${l}</b><br>${k==="email"?`<a href="mailto:${esc(p[k])}">${esc(p[k])}</a>`:k==="phone"?`<a href="tel:${esc(p[k])}">${esc(p[k])}</a>`:esc(p[k]).replace(/\n/g,"<br>")}</p>`:"";
  openPanel(p.name||"Person",`<p class="rl-note">Position: ${esc(R(p.role)?R(p.role).title:"Not in a position yet")}</p>${f("location","Location")}${f("email","Email")}${f("phone","Phone")}${f("notes","Notes")}
   ${!p.email&&!p.phone&&st.contact!=="anyone"?`<p class="rl-note">Emails and phones show with the admin PIN.</p>`:""}`)}
 function rolePanel(id){const r=R(id);if(r)openPanel(r.title,r.notes?`<p>${esc(r.notes).replace(/\n/g,"<br>")}</p>`:`<p class="rl-note">No notes for this position.</p>`)}
 /* ---------- Settings: one popup with the tables the chart is drawn from ----------
    Tap a cell and type; tap off saves. The last row is always blank: type in it to add one.
    Rows copied from Google Sheets or Excel paste straight in. */
 const T={roles:{l:"Positions",one:"position",key:"title",cols:[["title","Position","text"],["parent","Reports to","role"],["sites","Locations","locs"],["notes","Notes","text"]]},
  people:{l:"People",one:"name",key:"name",cols:[["name","Name","text"],["role","Position","role"],["location","Locations","locs"],["email","Email","line"],["phone","Phone","line"],["notes","Notes","text"]]},
  locs:{l:"Locations",one:"location",key:"title",cols:[["title","Location","line"],["sites","District or group","group"],["notes","Notes","text"]]}};
 const store=t=>t==="people"?"people":"roles",delStore=t=>t==="people"?"delPeople":"delRoles";
 const blank={roles:uid(),people:uid(),locs:uid()};
 const get=(t,id)=>st[store(t)].find(x=>x.id===id);
 const clean=v=>String(v||"").replace(/\s*,\s*/g," ").replace(/\s+/g," ").trim();/* a location name can't hold a comma: commas separate locations */
 function fresh(t,id,n){n=n||0;return t==="people"?{id,name:"",role:"",order:nextOrder(inRole(""))+n,location:"",email:"",phone:"",notes:""}:
  t==="locs"?{id,title:"",parent:LOC,order:nextOrder(locs())+n,sites:"",color:"",notes:""}:{id,title:"",parent:"",order:nextOrder(kids(""))+n,sites:"",color:COLORS[0],notes:""}}
 const tableRows=t=>t==="roles"?treeRows():(t==="people"?st.people:locs()).map(o=>({o,d:0}));
 function closeSheet(){if(!sheet)return;const f=document.activeElement;if(f&&sheet.contains(f))f.blur();closePop();sheet.remove();sheet=null;root.style.paddingBottom=root.style.minHeight="";st.ask=null;draw()}
 function openSheet(tab,id){closePanel();closePop();if(T[tab]||tab==="see")st.tab=tab;
  if(!sheet){const d=document.createElement("div");d.className="rl-panel rl-sheet";d.setAttribute("role","dialog");d.setAttribute("aria-label","Settings");
   d.innerHTML=`<div class="rl-ph"><b>Settings</b><span class="rl-say" role="status"></span><button type="button" data-u title="Undo the last change" aria-label="Undo the last change">${IC.undo}</button><button type="button" data-m aria-label="Shrink">&#8722;</button><button type="button" data-x aria-label="Close">${IC.x}</button></div><div class="rl-tabs" role="tablist"></div><div class="rl-sb"></div>`;
   document.body.appendChild(d);sheet=d;const small=innerWidth<700,w=small?innerWidth-8:Math.min(1120,innerWidth-32),h=Math.round(innerHeight*(small?.7:.55));
   d.style.width=w+"px";d.style.height=h+"px";d.style.left=(innerWidth-w)/2+"px";d.style.top=innerHeight-h-(small?4:16)+"px";
   d.querySelector("[data-x]").onclick=closeSheet;d.querySelector("[data-m]").onclick=()=>d.classList.toggle("small");d.querySelector("[data-u]").onclick=()=>{st.ask=null;undo()};
   dragBar(d,d.querySelector(".rl-ph"));wireSheet(d);
   /* keep the chart in view above the table, so it can be watched changing */
   root.style.paddingBottom=h+"px";root.style.minHeight="100vh";root.scrollIntoView({block:"start"})}
  sheet.classList.remove("small");drawSheet();
  if(id){const c=sheet.querySelector(`tr[data-id="${CSS.escape(id)}"]`);if(c){c.scrollIntoView({block:"center"});c.classList.add("rl-find");setTimeout(()=>c.classList.remove("rl-find"),1800);const f=c.querySelector("[data-cell]");if(f&&matchMedia("(pointer:fine)").matches)f.focus({preventScroll:true})}}}
 function dragBar(d,h){h.addEventListener("pointerdown",e=>{if(e.target.closest("button"))return;e.preventDefault();if(document.activeElement)document.activeElement.blur();h.setPointerCapture(e.pointerId);const ox=e.clientX-d.offsetLeft,oy=e.clientY-d.offsetTop;
   const mv=v=>{d.style.left=Math.max(80-d.offsetWidth,Math.min(innerWidth-80,v.clientX-ox))+"px";d.style.top=Math.max(0,Math.min(innerHeight-44,v.clientY-oy))+"px"},up=()=>{h.removeEventListener("pointermove",mv);h.removeEventListener("pointerup",up);h.removeEventListener("pointercancel",up)};
   h.addEventListener("pointermove",mv);h.addEventListener("pointerup",up);h.addEventListener("pointercancel",up)})}
 const seen=()=>cfg.chart!=="master"&&st.view==="anyone";
 function cell(t,o,[k,l,type],isNew,d){const v=String(o[k]||""),lab=`${l}${isNew?" (new row)":", "+(o[T[t].key]||"row")}`,at=`data-cell="${k}" aria-label="${esc(lab)}"`,pad=k==="title"&&t==="roles"&&d?` style="padding-left:${8+Math.min(d,8)*20}px"`:"";
  if(type==="text"){const ph=isNew&&k===T[t].key?` placeholder="Type to add a ${T[t].one}"`:"";return `<td${pad}><textarea rows="1" ${at}${ph}>${esc(v)}</textarea></td>`}
  if(type==="line")return `<td><input type="text" ${at} value="${esc(v)}"${isNew&&k===T[t].key?` placeholder="Type to add a ${T[t].one}"`:""}></td>`;
  let show="";if(type==="role")show=R(v)?esc(R(v).title):t==="roles"&&!isNew?`<i>Top of the chart</i>`:"";else if(type==="locs")show=split(v).map(s=>`<span class="rl-pill">${esc(s)}</span>`).join("");else show=esc(v);
  return `<td><button type="button" class="rl-pick" data-rlpick="${type}" ${at}>${show||"&nbsp;"}</button></td>`}
 function drawSheet(){if(!sheet)return;const t=st.tab,B=sheet.querySelector(".rl-sb"),a=document.activeElement,ac=a&&B.contains(a)&&a.closest("[data-cell]");
  const keep=ac?{id:ac.closest("tr").dataset.id,k:ac.dataset.cell,v:ac.value,s:ac.selectionStart,e:ac.selectionEnd,dirty:ac.value!==ac.defaultValue}:null,sc=B.querySelector(".rl-grid"),pos=sc&&sc.dataset.t===t?[sc.scrollLeft,sc.scrollTop]:null;
  if(keep)drawSheet.quiet=true;
  sheet.querySelector(".rl-tabs").innerHTML=Object.keys(T).map(k=>`<button type="button" role="tab" data-tab="${k}" aria-selected="${k===t}">${T[k].l} <small>${(k==="people"?st.people:k==="locs"?locs():roles()).length}</small></button>`).join("")+`<button type="button" role="tab" data-tab="see" aria-selected="${t==="see"}">Viewing and access</button>`;
  if(t==="see"){B.innerHTML=seeTab();drawSheet.quiet=false;return}
  const X=T[t],rows=tableRows(t),nr=fresh(t,blank[t]),grip=t!=="people";
  const row=({o,d},isNew)=>`<tr data-id="${esc(o.id)}"${isNew?' class="rl-new"':""}><td class="rl-tg">${grip&&!isNew?`<button type="button" class="rl-tgrip" data-tgrip title="Drag to reorder, or use the up and down arrow keys" aria-label="Move ${esc(o[X.key])}">${IC.grip}</button>`:isNew?IC.plus:""}${t==="roles"&&!isNew?`<button type="button" class="rl-dot" data-rlpick="color" data-cell="color" style="background:${esc(o.color||COLORS[0])}" title="Color" aria-label="Color of ${esc(o.title)}"></button>`:""}</td>${X.cols.map(c=>cell(t,o,c,isNew,d)).join("")}<td class="rl-td">${isNew?"":`<button type="button" class="rl-del" data-del title="Delete this row" aria-label="Delete ${esc(o[X.key])}">${IC.x}</button>`}</td></tr>${st.ask===o.id&&!isNew?askRow(t,o,X.cols.length+2):""}`;
  const missing=t==="locs"?siteSeed():[];
  B.innerHTML=`<p class="rl-note">${t==="roles"?"Pick who each position reports to and the chart draws the lines.":t==="people"?`Pick a position to put the name in that box.${seen()?" Names, locations and notes can be seen by anyone with the link"+(st.contact==="anyone"?", and so can emails and phones.":". Emails and phones need the PIN."):""}`:"These are the choices in the Locations dropdowns. Renaming one here renames it everywhere."} You can paste rows copied from Google Sheets.</p>
   ${missing.length?`<div class="rl-row"><button type="button" class="rl-b" data-seed>${IC.plus}Add the ${missing.length} sites from the Supplies tab</button></div>`:""}
   <div class="rl-grid" data-t="${t}"><table class="rl-t rl-t-${t}"><thead><tr><th><span class="rl-sr">Move</span></th>${X.cols.map(c=>`<th>${c[1]}</th>`).join("")}<th><span class="rl-sr">Delete</span></th></tr></thead><tbody>${rows.map(r=>row(r)).join("")}${row({o:nr,d:0},true)}</tbody></table></div>`;
  B.querySelectorAll("textarea").forEach(grow);const g=B.querySelector(".rl-grid");if(pos){g.scrollLeft=pos[0];g.scrollTop=pos[1]}
  if(keep){const n=B.querySelector(`tr[data-id="${CSS.escape(keep.id)}"] [data-cell="${keep.k}"]`);if(n){n.focus({preventScroll:true});if(n.value!==undefined&&n.matches("input,textarea")){if(keep.dirty)n.value=keep.v;try{n.setSelectionRange(keep.s,keep.e)}catch(e){}grow(n)}}}
  drawSheet.quiet=false}
 function grow(n){if(n.tagName!=="TEXTAREA")return;n.style.height="auto";n.style.height=n.scrollHeight+"px"}
 const siteSeed=()=>{const have=new Set(locs().map(l=>l.title.toLowerCase()));return (cfg.siteGroups||[]).flatMap(([g,l])=>l.map(s=>[clean(s),g])).filter(([s])=>!have.has(s.toLowerCase()))};
 function seeTab(){const rb=(n,v,l)=>`<label><input type="radio" name="${n}" value="${v}"${st[n==="rv"?"view":"contact"]===v?" checked":""}> ${l}</label>`;
  return `<div class="rl-see">${cfg.chart==="master"?"":`<b class="rl-lab">Who can see the chart</b><div class="rl-col">${rb("rv","anyone","Anyone with the link")}${rb("rv","admin","Only with the admin PIN")}</div><b class="rl-lab">Who can see emails and phones</b><div class="rl-col">${rb("rc","anyone","Anyone who can see the chart")}${rb("rc","admin","Only with the admin PIN")}</div>`}
   <b class="rl-lab">Moving things on the chart</b><div class="rl-col"><label><input type="checkbox" data-drag${st.edit?" checked":""}> Also let me drag boxes and names on the chart (this device). Moves are saved to the tables.</label></div>
   <div class="rl-row"><button type="button" class="rl-b" data-lock>${IC.lock}Lock this device</button></div></div>`}
 /* one cell changed: save the row, plus anything that has to follow it */
 function setCell(t,id,k,v){const was=get(t,id),o=was?{...was}:fresh(t,id),X=T[t];
  if(t==="locs"&&k==="title")v=clean(v);if(String(o[k]||"")===v)return true;if(was&&k===X.key&&!v)return false;
  const ch={roles:[],people:[]};o[k]=v;
  if(t==="locs"&&k==="title"){if(locs().some(l=>l.id!==id&&l.title.toLowerCase()===v.toLowerCase())){say(v+" is already on the list");return false}if(was)Object.assign(ch,swapLoc(was.title,v))}
  if(!was&&!o[X.key])o[X.key]="New "+X.one;
  if(t==="roles"&&k==="parent")o.order=nextOrder(kids(v));if(t==="people"&&k==="role")o.order=nextOrder(inRole(v));
  ch[store(t)]=[...ch[store(t)],o];if(!was)blank[t]=uid();commit(ch,was?"change "+X.one:"add "+X.one);return true}
 /* rename (or, with no new name, take out) a location on every row that uses it */
 function swapLoc(a,b){const f=v=>[...new Set(split(v).map(s=>s===a?b:s).filter(Boolean))].join(", ");if(st.filter===a)st.filter=b||"";
  return {roles:roles().filter(r=>sitesOf(r).includes(a)).map(r=>({...r,sites:f(r.sites)})),people:st.people.filter(p=>split(p.location).includes(a)).map(p=>({...p,location:f(p.location)}))}}
 /* ---------- deleting: a row with things attached asks, right under the row ---------- */
 const usedBy=l=>roles().filter(r=>sitesOf(r).includes(l.title)).length+st.people.filter(p=>split(p.location).includes(l.title)).length;
 function askDelete(t,id){const o=get(t,id);if(!o)return;
  if(t==="roles"?inRole(id).length||kids(id).length:t==="locs"?usedBy(o):0){st.ask=id;openSheet(t);const n=sheet.querySelector(".rl-ask");if(n)n.scrollIntoView({block:"nearest"});return}
  commit({[delStore(t)]:[id]},"delete "+T[t].one);say("Deleted. Undo brings it back.")}
 function askRow(t,o,span){const pl=(n,w)=>`${n} ${w}${n===1?"":"s"}`,B=(m,l,w)=>`<button type="button" class="rl-b${w?" warn":""}" data-d="${m}">${l}</button>`;let h;
  if(t==="locs"){const n=usedBy(o);h=`<p>${esc(o.title)} is on ${pl(n,"row")}. Deleting it takes it off ${n===1?"that row":"those rows"} too.</p><div class="rl-row">${B("loc","Delete it",1)}${B("no","Keep it")}</div>`}
  else{const all=under(o.id),n=st.people.filter(p=>all.concat(o.id).includes(p.role)).length;
   h=`<p>${esc(o.title)} has ${pl(inRole(o.id).length,"name")} and ${pl(kids(o.id).length,"position")} right under it. What should happen to them?</p><div class="rl-row">${B("up","Move them up to "+esc(R(o.parent)?R(o.parent).title:"the top"))}${B("tray","Positions move up, names have no position")}${B("all",`Delete all of it (${pl(all.length+1,"position")}, ${pl(n,"name")})`,1)}${B("no","Keep it")}</div>`}
  return `<tr class="rl-ask" data-id="${esc(o.id)}"><td colspan="${span}">${h}</td></tr>`}
 function doDelete(id,m){const r=R(id);st.ask=null;if(!r||m==="no"){drawSheet();return}
  if(m==="loc")commit({...swapLoc(r.title,""),delRoles:[id]},"delete location");
  else{const all=under(id),ks=kids(id),ps=inRole(id),par=R(r.parent)?r.parent:"",to=m==="up"?par:"";
   if(m==="all")commit({delRoles:all.concat(id),delPeople:st.people.filter(p=>all.concat(id).includes(p.role)).map(p=>p.id)},"delete position and everything under it");
   else commit({delRoles:[id],roles:ks.map((k,i)=>({...k,parent:par,order:nextOrder(kids(par))+i})),people:ps.map((p,i)=>({...p,role:to,order:nextOrder(inRole(to))+i}))},"delete position")}
  say("Deleted. Undo brings it back.")}
 /* ---------- dropdowns: see what's already there, search it, or add a new one ---------- */
 function closePop(){if(!pop)return;const p=pop;pop=null;p.el.remove();if(p.done)p.done()}
 function openPick(btn){closePop();const type=btn.dataset.rlpick,t=st.tab,id=btn.closest("tr").dataset.id,k=btn.dataset.cell,o=get(t,id)||fresh(t,id),cur=String(o[k]||"");
  const el=document.createElement("div");el.className="rl-pop";own(el);document.body.appendChild(el);pop={el};
  const place=()=>{const b=btn.isConnected?btn.getBoundingClientRect():place.b;place.b=b;const w=Math.min(Math.max(b.width,250),innerWidth-16);el.style.width=w+"px";el.style.left=Math.max(8,Math.min(b.left,innerWidth-w-8))+"px";const h=el.offsetHeight;el.style.top=(b.bottom+h+8<innerHeight?b.bottom+2:Math.max(8,b.top-h-2))+"px"};
  const back=()=>setTimeout(()=>{const n=sheet&&sheet.querySelector(`tr[data-id="${CSS.escape(id)}"] [data-cell="${k}"]`);if(n&&(document.activeElement===document.body||!document.activeElement))n.focus({preventScroll:true})},90);
  if(type==="color"){el.innerHTML=`<div class="rl-sw">${COLORS.map(c=>`<button type="button" data-c="${c}" style="background:${c}" aria-label="Color ${c}" aria-pressed="${(cur||COLORS[0])===c}"></button>`).join("")}</div>`;place();el.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{closePop();setCell(t,id,k,b.dataset.c);back()});el.onkeydown=e=>{if(e.key==="Escape"){closePop();back()}};el.querySelector("button").focus();return}
  const multi=type==="locs",picked=new Set(multi?split(cur):[]),added=[];
  const no=type==="role"&&t==="roles"?new Set([id,...under(id)]):new Set();
  const opts=()=>type==="role"?treeRows().filter(x=>!no.has(x.o.id)).map(x=>({v:x.o.id,l:x.o.title.replace(/\n/g," "),d:x.d})):(multi?[...siteList(),...added]:[...new Set(locs().map(l=>l.sites).filter(Boolean))]).map(s=>({v:s,l:s,d:0}));
  el.innerHTML=`<input type="text" aria-label="Search or add" placeholder="${type==="role"?"Search or add a position":multi?"Search or add a location":"Search or add a group"}"><div class="rl-opts" role="listbox"${multi?' aria-multiselectable="true"':""}></div>${multi?`<p class="rl-note">Pick as many as you need, then tap off.</p>`:""}`;
  const inp=el.querySelector("input"),L=el.querySelector(".rl-opts");
  const pick=v=>{if(multi){picked.has(v)?picked.delete(v):picked.add(v);list();return}closePop();setCell(t,id,k,v);back()};
  const add=()=>{const v=multi?clean(inp.value):inp.value.trim();if(!v)return;if(multi){if(!added.includes(v))added.push(v);picked.add(v);inp.value="";list();return}
   if(type==="group"){pick(v);return}closePop();const r={...fresh("roles",uid()),title:v},row={...o,[k]:r.id,order:1};if(!row[T[t].key])row[T[t].key]="New "+T[t].one;if(!get(t,id))blank[t]=uid();commit(t==="people"?{roles:[r],people:[row]}:{roles:[r,row]},"add position");back()};
  function list(){const s=inp.value.trim().toLowerCase(),A=opts(),F=A.filter(x=>x.l.toLowerCase().includes(s)),exact=A.some(x=>x.l.toLowerCase()===s);
   L.innerHTML=(!multi&&!s?`<button type="button" role="option" data-v="" aria-selected="${!cur}"><i>${type==="role"?(t==="roles"?"Top of the chart":"No position yet"):"None"}</i></button>`:"")+F.map(x=>{const on=multi?picked.has(x.v):x.v===cur;return `<button type="button" role="option" data-v="${esc(x.v)}" aria-selected="${on}" style="padding-left:${10+(s?0:x.d*16)}px">${multi?`<span class="rl-ck">${on?"&#10003;":""}</span>`:""}${esc(x.l)}</button>`}).join("")+(s&&!exact?`<button type="button" class="rl-add" data-add>${IC.plus}Add "${esc(inp.value.trim())}"</button>`:"");
   L.querySelectorAll("[data-v]").forEach(b=>b.onclick=()=>pick(b.dataset.v));const n=L.querySelector("[data-add]");if(n)n.onclick=add;place()}
  if(multi)pop.done=()=>{const v=[...picked].join(", ");if(v===split(cur).join(", "))return;const have=new Set(locs().map(l=>l.title)),nl=added.filter(a=>picked.has(a)&&!have.has(a)).map((a,i)=>({...fresh("locs",uid(),i),title:a}));
   const row={...o,[k]:v};if(!row[T[t].key])row[T[t].key]="New "+T[t].one;if(!get(t,id))blank[t]=uid();const ch={roles:nl,people:[]};ch[store(t)]=[...ch[store(t)],row];commit(ch,"change locations")};
  inp.oninput=list;el.onkeydown=e=>{if(e.key==="Escape"||e.key==="Tab"){e.preventDefault();closePop();back()}else if(e.key==="Enter"&&e.target===inp){e.preventDefault();const s=inp.value.trim().toLowerCase(),m=opts().filter(x=>x.l.toLowerCase().includes(s)),x=m.find(y=>y.l.toLowerCase()===s)||(m.length===1?m[0]:null);if(!s)return;if(x){inp.value="";pick(x.v)}else add()}
   else if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();const b=[...L.querySelectorAll("button")],i=b.indexOf(document.activeElement)+(e.key==="ArrowDown"?1:-1);(b[i]||inp).focus()}};
  list();inp.focus({preventScroll:true})}
 /* ---------- pasting rows from Google Sheets or Excel ---------- */
 function parseGrid(s){const R=[[""]];let quo=false;s=s.replace(/\r\n?/g,"\n").replace(/\n$/,"");for(let i=0;i<s.length;i++){const c=s[i],r=R[R.length-1];
   if(quo){if(c==='"'){if(s[i+1]==='"'){r[r.length-1]+='"';i++}else quo=false}else r[r.length-1]+=c}else if(c==='"'&&r[r.length-1]==="")quo=true;else if(c==="\t")r.push("");else if(c==="\n")R.push([""]);else r[r.length-1]+=c}
  return R.map(r=>r.map(x=>x.trim()))}
 function pasteGrid(t,id,k,G){const X=T[t],cols=X.cols.slice(X.cols.findIndex(c=>c[0]===k)),low=s=>s.toLowerCase();
  if(G.length&&cols.some((c,i)=>i<2&&low(G[0][i]||"")===low(c[1])))G.shift();G=G.filter(r=>r.some(Boolean));if(!G.length)return;
  const rows=tableRows(t).map(x=>x.o),at=rows.findIndex(o=>o.id===id),start=at<0?rows.length:at,out=[],refs=[],newR=[],newL=[],ch={roles:[],people:[]};
  G.forEach((g,i)=>{const was=rows[start+i],o=was?{...was}:fresh(t,uid(),i);cols.forEach(([c,,type],j)=>{if(g[j]===undefined)return;const v=g[j];
    if(type==="role")refs.push([o,c,v]);else if(type==="locs")o[c]=[...new Set(v.split(/[,;\n]/).map(clean).filter(Boolean).map(s=>{const m=siteList().concat(newL.map(l=>l.title)).find(x=>low(x)===low(s));if(!m)newL.push({...fresh("locs",uid(),newL.length),title:s});return m||s}))].join(", ");
    else if(c===X.key){if(v)o[c]=t==="locs"?clean(v):v}else o[c]=v});if(!o[X.key])o[X.key]="New "+X.one;out.push(o)});
  let list=out;if(t==="locs"){/* a location already on the list is updated, not doubled */const by=new Map();out.forEach(o=>{const m=locs().find(l=>l.id!==o.id&&low(l.title)===low(o.title)&&!out.some(x=>x.id===l.id));const n=m&&!get(t,o.id)?{...m,sites:o.sites||m.sites,notes:o.notes||m.notes}:o;by.has(low(n.title))||by.set(low(n.title),n)});list=[...by.values()];
   list.forEach(o=>{const w=get(t,o.id);if(w&&w.title!==o.title){const s=swapLoc(w.title,o.title);ch.roles.push(...s.roles);ch.people.push(...s.people)}})}
  const pool=()=>[...(t==="roles"?out:[]),...roles().filter(r=>t!=="roles"||!out.some(o=>o.id===r.id)),...newR];
  refs.forEach(([o,c,v])=>{if(!v||(t==="roles"&&/^(top|top of the chart|none)$/i.test(v))){o[c]="";return}let m=pool().find(r=>r!==o&&low(r.title)===low(v));if(!m){m={...fresh("roles",uid(),G.length+newR.length),title:v};newR.push(m)}o[c]=m.id});
  if(t==="roles"){const P=new Map(pool().map(r=>[r.id,r]));out.forEach(o=>{const s=new Set([o.id]);let p=P.get(o.parent);while(p){if(s.has(p.id)){o.parent="";break}s.add(p.id);p=P.get(p.parent)}})}
  ch.roles.push(...newL,...newR);ch[store(t)].push(...list);commit(ch,"paste "+list.length+" row"+(list.length===1?"":"s"));say("Added "+list.length+" row"+(list.length===1?"":"s"))}
 /* ---------- the table's taps, keys and row dragging ---------- */
 function move(t,id,other,after){const r=R(id),o=R(other);if(!r||!o||r===o||(t==="roles"&&under(id).includes(other)))return;const par=t==="locs"?LOC:R(o.parent)?o.parent:"",row=(t==="locs"?locs():kids(par)).filter(x=>x.id!==id);
  row.splice(row.findIndex(x=>x.id===other)+(after?1:0),0,r);commit({roles:row.map((x,n)=>({...x,parent:par,order:n+1})).filter(x=>{const w=R(x.id);return w.order!==x.order||w.parent!==x.parent})},"move row")}
 /* the rest of the site listens for taps on the whole page; keep the popup's own taps to itself */
 const own=el=>["click","input","change","keydown","focusin","paste"].forEach(t=>el.addEventListener(t,e=>e.stopPropagation()));
 function wireSheet(d){own(d);
  d.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const tr=b.closest("tr"),id=tr&&tr.dataset.id;
   if(b.dataset.tab){st.tab=b.dataset.tab;st.ask=null;drawSheet()}else if(b.dataset.rlpick)openPick(b);else if("del"in b.dataset)askDelete(st.tab,id);else if(b.dataset.d)doDelete(id,b.dataset.d);
   else if("seed"in b.dataset)commit({roles:siteSeed().map(([s,g],i)=>({...fresh("locs",uid(),i),title:s,sites:g}))},"add sites");
   else if("lock"in b.dataset){PIN="";lsSet(pinKey,null);st.admin=false;st.edit=false;closeSheet();load()}});
  d.addEventListener("change",async e=>{const n=e.target;if(drawSheet.quiet)return;
   if("drag"in n.dataset){st.edit=n.checked;if(n.checked){st.by="pos";lsSet(LS+"-by","pos")}lsSet(LS+"-drag",n.checked?"1":"0");draw();return}
   if(n.type==="radio"){const key=n.name==="rv"?"view":"contact",v=n.value;say("Saving...",true);try{const j=await call({action:"setting",key,value:v});if(j.ok){st[key]=v;say("Saved")}else{say("Not saved: "+(j.error||""),true);drawSheet()}}catch(x){say("Not saved: no connection",true);drawSheet()}return}
   if(n.dataset.cell&&n.matches("input,textarea")){const id=n.closest("tr").dataset.id;if(!setCell(st.tab,id,n.dataset.cell,n.value.trim()))n.value=(get(st.tab,id)||{})[n.dataset.cell]||""}});
  d.addEventListener("input",e=>grow(e.target));
  d.addEventListener("paste",e=>{const n=e.target.closest&&e.target.closest("[data-cell]");if(!n||n.dataset.cell==="color")return;const s=e.clipboardData.getData("text/plain");
   if(!s.includes("\t")&&!(s.trim().includes("\n")&&n.dataset.cell===T[st.tab].key))return;e.preventDefault();if("defaultValue"in n)n.value=n.defaultValue;pasteGrid(st.tab,n.closest("tr").dataset.id,n.dataset.cell,parseGrid(s))});
  d.addEventListener("keydown",e=>{e.stopPropagation();const n=e.target;
   if(e.key==="Escape"){if(n.dataset.cell)n.blur();else closeSheet();return}
   if(e.key==="Enter"&&n.matches("input[data-cell]")){e.preventDefault();const all=[...d.querySelectorAll(`input[data-cell="${n.dataset.cell}"]`)],x=all[all.indexOf(n)+1];if(x)x.focus();else n.blur();return}
   if("tgrip"in n.dataset&&(e.key==="ArrowUp"||e.key==="ArrowDown")){e.preventDefault();const id=n.closest("tr").dataset.id,r=R(id),s=st.tab==="locs"?locs():kids(R(r.parent)?r.parent:""),i=s.findIndex(x=>x.id===id),o=s[i+(e.key==="ArrowUp"?-1:1)];if(o){move(st.tab,id,o.id,e.key==="ArrowDown");setTimeout(()=>{const g=sheet&&sheet.querySelector(`tr[data-id="${CSS.escape(id)}"] [data-tgrip]`);if(g)g.focus()},30)}}});
  d.addEventListener("pointerdown",e=>{const g=e.target.closest("[data-tgrip]");if(!g||e.button)return;e.preventDefault();const tr=g.closest("tr"),id=tr.dataset.id,t=st.tab;let to=null;tr.classList.add("rl-moving");
   const clear=()=>d.querySelectorAll(".rl-above,.rl-below").forEach(n=>n.classList.remove("rl-above","rl-below"));
   const mv=v=>{v.preventDefault();clear();to=null;const el=document.elementFromPoint(v.clientX,v.clientY),r=el&&el.closest("tr[data-id]"),G=d.querySelector(".rl-grid"),b=G.getBoundingClientRect();if(v.clientY>b.bottom-24)G.scrollTop+=10;if(v.clientY<b.top+44)G.scrollTop-=10;
    if(!r||!d.contains(r)||r===tr||r.matches(".rl-new,.rl-ask")||(t==="roles"&&under(id).includes(r.dataset.id)))return;const q=r.getBoundingClientRect(),a=v.clientY>q.top+q.height/2;to=[r.dataset.id,a];r.classList.add(a?"rl-below":"rl-above")};
   const end=v=>{document.removeEventListener("pointermove",mv);document.removeEventListener("pointerup",end);document.removeEventListener("pointercancel",end);clear();tr.classList.remove("rl-moving");if(v.type==="pointerup"&&to)move(t,id,to[0],to[1])};
   document.addEventListener("pointermove",mv,{passive:false});document.addEventListener("pointerup",end);document.addEventListener("pointercancel",end)})}
 function pinPanel(then){const b=openPanel("Admin PIN",`<label>Type the admin PIN<input data-pin type="password" inputmode="numeric" autocomplete="off"></label><p class="rl-note">It's in the Settings tab of the Roles and Positions sheet.</p><div class="rl-row"><button type="button" class="rl-b main" data-go>Open</button></div><p class="rl-note rl-pinmsg"></p>`);
  const i=b.querySelector("[data-pin]"),m=b.querySelector(".rl-pinmsg"),go=async()=>{const v=i.value.trim();if(!v)return;m.textContent="Checking...";
   try{const j=await fetch(cfg.api,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({action:"check",code:v})}).then(r=>r.json());
    if(j.ok){PIN=v;lsSet(pinKey,v);closePanel();load().then(()=>{if(then&&st.admin)openSheet(st.tab)})}else m.textContent="That PIN doesn't match."}catch(e){m.textContent="Couldn't reach the sheet."}};
  b.querySelector("[data-go]").onclick=go;i.onkeydown=e=>{if(e.key==="Enter")go()};setTimeout(()=>i.focus(),30)}
 /* ---------- dragging boxes and names ---------- */
 let dropT=0;
 function startDrag(e,kind,id,el){if(e.button||!st.edit)return;if(kind==="r")e.preventDefault();const x0=e.clientX,y0=e.clientY;let on=false,ghost,tgt=null;
  const mv=v=>{if(!on){if(Math.hypot(v.clientX-x0,v.clientY-y0)<6)return;on=true;closePanel();const r=el.getBoundingClientRect();ghost=el.cloneNode(true);ghost.classList.add("rl-ghost");ghost.style.width=r.width+"px";document.body.appendChild(ghost);el.classList.add("rl-moving");drag={kind,id,ox:x0-r.left,oy:y0-r.top}}
   v.preventDefault();ghost.style.left=v.clientX-drag.ox+"px";ghost.style.top=v.clientY-drag.oy+"px";
   root.querySelectorAll(".rl-hov,.rl-hl,.rl-hr").forEach(n=>n.classList.remove("rl-hov","rl-hl","rl-hr"));tgt=target(v);if(tgt)tgt.n.classList.add(tgt.z==="l"?"rl-hl":tgt.z==="r"?"rl-hr":"rl-hov");
   const sc=root.querySelector(".rl-scroll");if(sc){const b=sc.getBoundingClientRect();if(v.clientX>b.right-40)sc.scrollLeft+=12;if(v.clientX<b.left+40)sc.scrollLeft-=12}if(v.clientY>innerHeight-50)scrollBy(0,12);if(v.clientY<50)scrollBy(0,-12)};
  const end=(v,cancel)=>{document.removeEventListener("pointermove",mv);document.removeEventListener("pointerup",up);document.removeEventListener("pointercancel",cx);document.removeEventListener("keydown",esc_,true);
   if(!on)return;dropT=Date.now();ghost.remove();el.classList.remove("rl-moving");root.querySelectorAll(".rl-hov,.rl-hl,.rl-hr").forEach(n=>n.classList.remove("rl-hov","rl-hl","rl-hr"));drag=null;if(!cancel&&tgt)drop(kind,id,tgt)},
   up=v=>end(v),cx=v=>end(v,true),esc_=k=>{if(k.key==="Escape"){k.preventDefault();end(null,true)}};
  document.addEventListener("pointermove",mv,{passive:false});document.addEventListener("pointerup",up);document.addEventListener("pointercancel",cx);document.addEventListener("keydown",esc_,true)}
 function target(v){const el=document.elementFromPoint(v.clientX,v.clientY);if(!el||!root.contains(el))return null;
  const tray=el.closest('[data-drop="tray"]'),topz=el.closest('[data-drop="top"]'),box=el.closest(".rl-box");
  if(drag.kind==="p"){if(tray)return {n:tray,t:"tray"};if(box)return {n:box,t:"role",id:box.dataset.r};return null}
  if(topz)return {n:topz,t:"top"};if(!box||box.dataset.r===drag.id||under(drag.id).includes(box.dataset.r))return null;
  const b=box.getBoundingClientRect(),fx=(v.clientX-b.left)/b.width;return {n:box,t:"role",id:box.dataset.r,z:fx<.25?"l":fx>.75?"r":"m"}}
 function drop(kind,id,t){
  if(kind==="p"){const p=st.people.find(x=>x.id===id),to=t.t==="tray"?"":t.id;if(!p||(R(p.role)?p.role:"")===to)return;commit({people:[{...p,role:to,order:nextOrder(inRole(to))}]},"move name");return}
  const r=R(id);if(!r)return;
  if(t.t==="top"){commit({roles:[{...r,parent:"",order:nextOrder(kids(""))}]},"move position");return}
  const o=R(t.id);if(t.z==="m"){if(r.parent===o.id)return;commit({roles:[{...r,parent:o.id,order:nextOrder(kids(o.id))}]},"move position");return}
  /* beside: renumber the row it lands in */
  const par=R(o.parent)?o.parent:"",row=kids(par).filter(x=>x.id!==id),i=row.findIndex(x=>x.id===o.id)+(t.z==="r"?1:0);row.splice(i,0,r);
  const ch=row.map((x,n)=>({...x,parent:par,order:n+1})).filter(x=>{const was=R(x.id);return was.order!==x.order||was.parent!==x.parent||x.id===id});commit({roles:ch},"move position")}
 document.addEventListener("pointerdown",()=>{down=true},true);["pointerup","pointercancel"].forEach(t=>document.addEventListener(t,()=>{down=false},true));
 document.addEventListener("pointerdown",e=>{if(pop&&!pop.el.contains(e.target))closePop()},true);
 addEventListener("hashchange",()=>{if(!root.isConnected){closePop();closePanel();closeSheet()}});
 document.addEventListener("pointerdown",e=>{if(panel&&!panel.contains(e.target)&&!e.target.closest(".rl-chip,[data-a],.rl-pi"))closePanel()},true);
 load();return {reload:load}}
window.ROLES={mount};
})();
