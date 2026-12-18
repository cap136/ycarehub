/* Roles and Positions chart v1.0 (Dec 18 2026). Shared by Control Center (private master chart)
   and ycarehub (public chart). Data lives in the "Roles and Positions" Google Sheet through its
   Apps Script web app; every change sends only the rows it touched.
   Use: ROLES.mount(element,{api,chart,title,sites,pinKey}) */
(function(){
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const COLORS=["#0b7ec7","#0d8f8a","#7e2081","#e8542f","#d99a00","#3b8f3b","#c2185b","#5e5e5e"];
const I=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC={grip:I('<circle cx="9" cy="6" r="1"/><circle cx="15" cy="6" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="9" cy="18" r="1"/><circle cx="15" cy="18" r="1"/>'),
 x:I('<path d="M6 6l12 12M18 6L6 18"/>'),plus:I('<path d="M12 5v14M5 12h14"/>'),more:I('<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'),
 user:I('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>'),undo:I('<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 010 10h-3"/>'),lock:I('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>'),
 zin:I('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4-4M8 11h6M11 8v6"/>'),zout:I('<circle cx="11" cy="11" r="7"/><path d="M21 21l-4-4M8 11h6"/>')};

function mount(root,cfg){
 const LS="roles-"+cfg.chart,pinKey=cfg.pinKey||"roles-pin";
 const st={roles:[],people:[],admin:false,edit:false,view:"anyone",contact:"admin",filter:"",zoom:+(lsGet(LS+"-zoom")||1),undo:[],msg:"",locked:false,loading:true};
 let PIN=lsGet(pinKey)||"",panel=null,drag=null,typing=null;
 function lsGet(k){try{return localStorage.getItem(k)}catch(e){return null}}
 function lsSet(k,v){try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch(e){}}
 root.classList.add("rl");
 async function call(body){const r=await fetch(cfg.api,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(Object.assign({chart:cfg.chart,code:PIN},body))});return r.json()}
 async function load(){st.loading=true;draw();
  if(!cfg.api){st.loading=false;st.msg="The roles sheet isn't connected yet.";draw();return}
  try{const j=await call({action:"get"});st.loading=false;
   if(!j.ok){st.locked=!!j.locked;st.msg=j.error||"Couldn't load the chart.";if(PIN&&!j.locked){}draw();return}
   st.locked=false;st.msg="";st.roles=j.roles||[];st.people=j.people||[];st.admin=!!j.admin;st.view=j.view;st.contact=j.contact;
   if(!st.admin&&PIN){PIN="";lsSet(pinKey,null)}
   st.edit=st.admin&&lsGet(LS+"-edit")!=="0";draw()}
  catch(e){st.loading=false;st.msg="Couldn't reach the roles sheet. Check the internet connection and try again.";draw()}}
 /* ---------- saving: only the rows that changed ---------- */
 let saving=0;
 function say(m){const s=root.querySelector(".rl-say");if(s){s.textContent=m;s.classList.add("on");clearTimeout(say.t);say.t=setTimeout(()=>s.classList.remove("on"),2500)}}
 async function send(ch){saving++;say("Saving...");
  try{const j=await call({action:"put",roles:ch.roles||[],people:ch.people||[],delRoles:ch.delRoles||[],delPeople:ch.delPeople||[]});saving--;
   say(j.ok?"Saved":"Not saved: "+(j.error||"try again"));if(!j.ok)load()}catch(e){saving--;say("Not saved: no connection");}}
 /* apply a change locally, remember how to undo it, then save it */
 function commit(ch,label){const before={roles:[],people:[],delRoles:[],delPeople:[]};
  (ch.roles||[]).forEach(r=>{const o=st.roles.find(x=>x.id===r.id);if(o)before.roles.push({...o});else before.delRoles.push(r.id)});
  (ch.people||[]).forEach(p=>{const o=st.people.find(x=>x.id===p.id);if(o)before.people.push({...o});else before.delPeople.push(p.id)});
  (ch.delRoles||[]).forEach(id=>{const o=st.roles.find(x=>x.id===id);if(o)before.roles.push({...o})});
  (ch.delPeople||[]).forEach(id=>{const o=st.people.find(x=>x.id===id);if(o)before.people.push({...o})});
  st.undo.push({ch:before,label});if(st.undo.length>40)st.undo.shift();
  apply(ch);draw();send(ch)}
 function apply(ch){
  (ch.roles||[]).forEach(r=>{const i=st.roles.findIndex(x=>x.id===r.id);if(i>=0)st.roles[i]={...r};else st.roles.push({...r})});
  (ch.people||[]).forEach(p=>{const i=st.people.findIndex(x=>x.id===p.id);if(i>=0)st.people[i]={...p};else st.people.push({...p})});
  st.roles=st.roles.filter(r=>!(ch.delRoles||[]).includes(r.id));st.people=st.people.filter(p=>!(ch.delPeople||[]).includes(p.id))}
 function undo(){const u=st.undo.pop();if(!u){say("Nothing to undo");return}apply(u.ch);draw();send(u.ch);say("Undid: "+u.label)}
 /* ---------- tree helpers ---------- */
 const R=id=>st.roles.find(r=>r.id===id);
 const kids=id=>st.roles.filter(r=>(R(r.parent)?r.parent:"")===id).sort((a,b)=>a.order-b.order);
 const inRole=id=>st.people.filter(p=>(R(p.role)?p.role:"")===id).sort((a,b)=>a.order-b.order||a.name.localeCompare(b.name));
 const under=id=>{const out=[];const go=x=>kids(x).forEach(k=>{out.push(k.id);go(k.id)});go(id);return out};
 const sitesOf=r=>String(r.sites||"").split(",").map(s=>s.trim()).filter(Boolean);
 const shows=r=>!st.filter||sitesOf(r).includes(st.filter)||under(r.id).some(i=>sitesOf(R(i)).includes(st.filter));
 /* ---------- drawing ---------- */
 function draw(){const ed=st.edit;
  const top=`<div class="rl-top"><h2 class="rl-h">${esc(cfg.title||"Roles and positions")}</h2><span class="rl-say" role="status"></span>
   <div class="rl-tools">${st.admin?`<button type="button" class="rl-b${ed?" on":""}" data-a="edit">${ed?"Done editing":"Edit"}</button>${ed?`<button type="button" class="rl-b" data-a="addtop">${IC.plus}Add position</button><button type="button" class="rl-b" data-a="addperson">${IC.user}Add person</button><button type="button" class="rl-b" data-a="undo" title="Undo the last change">${IC.undo}Undo</button>`:""}`:`<button type="button" class="rl-b" data-a="pin">${IC.lock}Admin</button>`}
   <button type="button" class="rl-b rl-ib" data-a="zout" title="Smaller" aria-label="Smaller">${IC.zout}</button><button type="button" class="rl-b rl-ib" data-a="zin" title="Bigger" aria-label="Bigger">${IC.zin}</button>
   ${(cfg.sites||[]).length?`<select class="rl-sel" data-a="filter" aria-label="Show roles for"><option value="">All sites</option>${cfg.sites.map(s=>`<option${s===st.filter?" selected":""}>${esc(s)}</option>`).join("")}</select>`:""}
   ${st.admin&&cfg.chart!=="master"?`<button type="button" class="rl-b" data-a="share">Who can see this</button>`:""}${st.admin?`<button type="button" class="rl-b" data-a="lock" title="Lock this device">Lock</button>`:""}</div></div>`;
  if(st.loading){root.innerHTML=top+`<p class="rl-note">Loading the chart...</p>`;return}
  if(st.msg&&!st.roles.length&&!st.people.length){root.innerHTML=top+`<div class="rl-empty"><p>${esc(st.msg)}</p>${st.locked||!st.admin?`<button type="button" class="rl-b main" data-a="pin">Type the admin PIN</button>`:""}</div>`;wire();return}
  const loose=inRole("");
  const tray=ed||loose.length?`<div class="rl-tray" data-drop="tray"><b>Not in a position yet</b><div class="rl-chips">${loose.map(chip).join("")||`<span class="rl-note">Drag a name here to take it out of a position.</span>`}</div></div>`:"";
  const tops=kids("").filter(shows);
  const tree=tops.length?`<ul class="rl-tree">${tops.map(node).join("")}</ul>`:`<div class="rl-empty"><p>${ed?"No positions yet. Tap Add position to make the first box.":"No positions yet."}</p></div>`;
  root.innerHTML=top+(ed?`<p class="rl-note rl-help">Drag a box by its dots: drop it in the middle of another box to put it under that one, or on a box's left or right edge to put it beside. Drag a name into any box. Tap words to change them. Tap a name for its details.</p>`:"")+tray+`<div class="rl-scroll${ed?" rl-ed":""}"><div class="rl-zoom" style="zoom:${st.zoom}"><div class="rl-droptop" data-drop="top">${ed?"Drop a box here to make it a top position":""}</div>${tree}</div></div>`;
  wire()}
 function chip(p){const ed=st.edit;return `<div class="rl-chip" data-p="${esc(p.id)}" tabindex="0"><span class="rl-name"${ed?` data-edit="p:${esc(p.id)}"`:""}>${esc(p.name)||"Name"}</span>${p.location?`<small>${esc(p.location)}</small>`:""}${ed?`<button type="button" class="rl-pi" data-pi="${esc(p.id)}" title="Details" aria-label="Details for ${esc(p.name)}">${IC.more}</button>`:""}</div>`}
 function node(r){const ed=st.edit,c=r.color||COLORS[0],ks=kids(r.id).filter(shows),ps=inRole(r.id);
  return `<li><div class="rl-box" data-r="${esc(r.id)}" style="--c:${esc(c)}">${ed?`<span class="rl-grip" data-grip="${esc(r.id)}" title="Drag to move" aria-label="Drag to move">${IC.grip}</span><button type="button" class="rl-x" data-a="del" data-id="${esc(r.id)}" title="Delete this position" aria-label="Delete this position">${IC.x}</button>`:""}
   <div class="rl-title"${ed?` data-edit="r:${esc(r.id)}"`:""}>${esc(r.title)||"Position"}</div>${sitesOf(r).length&&(cfg.sites||[]).length?`<div class="rl-tags">${sitesOf(r).map(s=>`<span>${esc(s)}</span>`).join("")}</div>`:""}
   <div class="rl-chips">${ps.map(chip).join("")}</div>
   ${ed?`<div class="rl-acts"><button type="button" class="rl-mini" data-a="addin" data-id="${esc(r.id)}">${IC.user}Name</button><button type="button" class="rl-mini" data-a="addunder" data-id="${esc(r.id)}">${IC.plus}Under</button><button type="button" class="rl-mini" data-a="rinfo" data-id="${esc(r.id)}" aria-label="More about this position">${IC.more}</button></div>`:r.notes?`<button type="button" class="rl-mini" data-a="rinfo" data-id="${esc(r.id)}">About</button>`:""}</div>
   ${ks.length?`<ul>${ks.map(node).join("")}</ul>`:""}</li>`}
 /* ---------- actions ---------- */
 const nextOrder=(list)=>list.reduce((m,x)=>Math.max(m,x.order||0),0)+1;
 function addRole(parent){const r={id:uid(),title:"New position",parent:parent||"",order:nextOrder(kids(parent||"")),sites:st.filter||"",color:parent&&R(parent)?R(parent).color:COLORS[0],notes:""};commit({roles:[r]},"add position");setTimeout(()=>startEdit(root.querySelector(`[data-edit="r:${CSS.escape(r.id)}"]`)),30)}
 function addPerson(role){const p={id:uid(),name:"New name",role:role||"",order:nextOrder(inRole(role||"")),location:"",email:"",phone:"",notes:""};commit({people:[p]},"add name");setTimeout(()=>startEdit(root.querySelector(`[data-edit="p:${CSS.escape(p.id)}"]`)),30)}
 function wire(){
  root.querySelectorAll("[data-a]").forEach(b=>{const a=b.dataset.a;if(a==="filter"){b.onchange=()=>{st.filter=b.value;draw()};return}b.onclick=e=>{e.stopPropagation();act(a,b.dataset.id)}});
  root.querySelectorAll("[data-edit]").forEach(n=>n.addEventListener("click",e=>{if(Date.now()-dropT<300)return;e.stopPropagation();startEdit(n)}));
  root.querySelectorAll(".rl-chip").forEach(c=>{c.addEventListener("click",e=>{if((e.target.closest("[data-edit]")&&!e.target.closest(".rl-pi"))||Date.now()-dropT<300)return;e.stopPropagation();personPanel(c.dataset.p)});c.addEventListener("keydown",e=>{if(e.key==="Enter"&&!typing)personPanel(c.dataset.p)})});
  if(st.edit){root.querySelectorAll("[data-grip]").forEach(g=>g.addEventListener("pointerdown",e=>startDrag(e,"r",g.dataset.grip,g.closest(".rl-box"))));
   root.querySelectorAll(".rl-chip").forEach(c=>c.addEventListener("pointerdown",e=>{if(typing&&typing.n.closest(".rl-chip")===c)return;if(e.target.closest(".rl-pi"))return;startDrag(e,"p",c.dataset.p,c)}))}}
 function act(a,id){
  if(a==="edit"){st.edit=!st.edit;lsSet(LS+"-edit",st.edit?"1":"0");closePanel();draw();return}
  if(a==="addtop")return addRole("");if(a==="addunder")return addRole(id);if(a==="addin")return addPerson(id);if(a==="addperson")return addPerson("");
  if(a==="undo")return undo();
  if(a==="zin"||a==="zout"){st.zoom=Math.max(.5,Math.min(1.5,Math.round((st.zoom+(a==="zin"?.1:-.1))*10)/10));lsSet(LS+"-zoom",st.zoom);const z=root.querySelector(".rl-zoom");if(z)z.style.zoom=st.zoom;return}
  if(a==="pin")return pinPanel();if(a==="lock"){PIN="";lsSet(pinKey,null);st.admin=false;st.edit=false;closePanel();load();return}
  if(a==="del")return delPanel(id);if(a==="rinfo")return rolePanel(id);if(a==="share")return sharePanel()}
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
 /* fields save when you tap off them */
 function fields(b,obj,keys,save){keys.forEach(([k])=>{const f=b.querySelector(`[data-f="${k}"]`);if(!f)return;f.addEventListener("change",()=>{const v=f.value.trim();if(v===String(obj[k]||""))return;obj=save({...obj,[k]:v})||obj})})}
 function personPanel(id){const p=st.people.find(x=>x.id===id);if(!p)return;const ro=!st.edit,roleName=R(p.role)?R(p.role).title:"Not in a position yet";
  const locs=[...new Set(st.people.map(x=>x.location).filter(Boolean))];
  const f=(k,l,type,ph)=>ro?(p[k]?`<p><b>${l}</b><br>${k==="email"?`<a href="mailto:${esc(p[k])}">${esc(p[k])}</a>`:k==="phone"?`<a href="tel:${esc(p[k])}">${esc(p[k])}</a>`:esc(p[k]).replace(/\n/g,"<br>")}</p>`:""):`<label>${l}${type==="area"?`<textarea data-f="${k}" rows="3">${esc(p[k])}</textarea>`:`<input data-f="${k}" type="${type}" value="${esc(p[k])}" placeholder="${esc(ph||"")}"${k==="location"?' list="rl-locs"':""}>`}</label>`;
  const b=openPanel(p.name||"Person",`<p class="rl-note">Position: ${esc(roleName)}</p>${f("name","Name","text")}${f("location","Location or site","text","Lake Primary")}${f("email","Email","email","name@example.org")}${f("phone","Phone","tel","330-555-0100")}${f("notes","Notes","area")}
   ${ro&&!p.email&&!p.phone&&st.contact!=="anyone"&&!st.admin?`<p class="rl-note">Emails and phones show with the admin PIN.</p>`:""}<datalist id="rl-locs">${locs.map(l=>`<option value="${esc(l)}">`).join("")}</datalist>
   ${ro?"":`<div class="rl-row"><button type="button" class="rl-b warn" data-x="delp">Remove this name</button></div>`}`);
  fields(b,p,[["name"],["location"],["email"],["phone"],["notes"]],o=>{if(!o.name)return;commit({people:[o]},"change details");return o});
  const dp=b.querySelector('[data-x="delp"]');if(dp)dp.onclick=()=>{if(!dp.dataset.sure){dp.dataset.sure=1;dp.textContent="Tap again to remove "+(p.name||"this name");return}commit({delPeople:[p.id]},"remove name");closePanel()}}
 function rolePanel(id){const r=R(id);if(!r)return;const ro=!st.edit;
  if(ro){const b=openPanel(r.title,`${r.notes?`<p>${esc(r.notes).replace(/\n/g,"<br>")}</p>`:`<p class="rl-note">No notes for this position.</p>`}`);return}
  const S=cfg.sites||[],on=sitesOf(r);
  const b=openPanel("Position: "+(r.title||""),`<label>Name of the position<input data-f="title" value="${esc(r.title)}"></label>
   <b class="rl-lab">Color</b><div class="rl-sw">${COLORS.map(c=>`<button type="button" data-c="${c}" style="background:${c}" aria-label="Color ${c}" aria-pressed="${(r.color||COLORS[0])===c}"></button>`).join("")}</div>
   ${S.length?`<b class="rl-lab">Sites this position covers</b><div class="rl-sitepick">${S.map(s=>`<label><input type="checkbox" data-s="${esc(s)}"${on.includes(s)?" checked":""}> ${esc(s)}</label>`).join("")}</div>`:""}
   <label>Notes (what this position does)<textarea data-f="notes" rows="4">${esc(r.notes)}</textarea></label>
   <p class="rl-note">${inRole(id).length} name${inRole(id).length===1?"":"s"} and ${under(id).length} position${under(id).length===1?"":"s"} under it.</p>
   <div class="rl-row"><button type="button" class="rl-b warn" data-x="del">Delete this position</button></div>`);
  let cur=r;const save=o=>{commit({roles:[o]},"change position");cur=o;return o};
  fields(b,r,[["title"],["notes"]],o=>{if(!o.title)return;return save(o)});
  b.querySelectorAll("[data-c]").forEach(x=>x.onclick=()=>{b.querySelectorAll("[data-c]").forEach(y=>y.setAttribute("aria-pressed",y===x));save({...R(id),color:x.dataset.c})});
  b.querySelectorAll("[data-s]").forEach(x=>x.onchange=()=>save({...R(id),sites:[...b.querySelectorAll("[data-s]:checked")].map(y=>y.dataset.s).join(", ")}));
  b.querySelector('[data-x="del"]').onclick=()=>delPanel(id)}
 /* deleting a position asks every time what happens to what's under it */
 function delPanel(id){const r=R(id);if(!r)return;const ps=inRole(id),ks=kids(id),all=under(id),allP=st.people.filter(p=>all.concat(id).includes(p.role));
  const up=R(r.parent)?R(r.parent).title:"the top";
  if(!ps.length&&!ks.length){commit({delRoles:[id]},"delete position");closePanel();say("Position deleted. Undo brings it back.");return}
  const b=openPanel("Delete "+(r.title||"this position")+"?",`<p>It has ${ps.length} name${ps.length===1?"":"s"} and ${ks.length} position${ks.length===1?"":"s"} right under it. What should happen to them?</p>
   <div class="rl-col"><button type="button" class="rl-b" data-d="up">Move them up to ${esc(up)}</button><button type="button" class="rl-b" data-d="tray">Names go to "Not in a position yet", positions move up</button><button type="button" class="rl-b warn" data-d="all">Delete everything under it too (${all.length+1} position${all.length?"s":""}, ${allP.length} name${allP.length===1?"":"s"})</button><button type="button" class="rl-b" data-d="no">Keep it</button></div>`);
  b.querySelectorAll("[data-d]").forEach(x=>x.onclick=()=>{const d=x.dataset.d;if(d==="no"){closePanel();return}
   if(d==="all"&&!x.dataset.sure){x.dataset.sure=1;x.textContent="Tap again to delete all of it";return}
   const par=R(r.parent)?r.parent:"",base=nextOrder(kids(par));
   if(d==="all")commit({delRoles:all.concat(id),delPeople:allP.map(p=>p.id)},"delete position and everything under it");
   else commit({delRoles:[id],roles:ks.map((k,i)=>({...k,parent:par,order:base+i})),people:ps.map((p,i)=>({...p,role:d==="up"?par:"",order:nextOrder(inRole(d==="up"?par:""))+i}))},"delete position");
   closePanel();say("Deleted. Undo brings it back.")})}
 function sharePanel(){const b=openPanel("Who can see this chart",`<b class="rl-lab">The chart</b><div class="rl-col"><label><input type="radio" name="rv" value="anyone"${st.view==="anyone"?" checked":""}> Anyone with the link</label><label><input type="radio" name="rv" value="admin"${st.view==="admin"?" checked":""}> Only with the admin PIN</label></div>
   <b class="rl-lab">Emails and phones</b><div class="rl-col"><label><input type="radio" name="rc" value="anyone"${st.contact==="anyone"?" checked":""}> Anyone who can see the chart</label><label><input type="radio" name="rc" value="admin"${st.contact==="admin"?" checked":""}> Only with the admin PIN</label></div><p class="rl-note">Saves as soon as you pick.</p>`);
  b.querySelectorAll("input[type=radio]").forEach(x=>x.onchange=async()=>{const key=x.name==="rv"?"view":"contact";say("Saving...");try{const j=await call({action:"setting",key,value:x.value});if(j.ok){st[key]=x.value;say("Saved")}else say("Not saved: "+(j.error||""))}catch(e){say("Not saved: no connection")}})}
 function pinPanel(){const b=openPanel("Admin PIN",`<label>Type the admin PIN<input data-pin type="password" inputmode="numeric" autocomplete="off"></label><p class="rl-note">It's in the Settings tab of the Roles and Positions sheet.</p><div class="rl-row"><button type="button" class="rl-b main" data-go>Open</button></div><p class="rl-note rl-pinmsg"></p>`);
  const i=b.querySelector("[data-pin]"),m=b.querySelector(".rl-pinmsg"),go=async()=>{const v=i.value.trim();if(!v)return;m.textContent="Checking...";
   try{const j=await fetch(cfg.api,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({action:"check",code:v})}).then(r=>r.json());
    if(j.ok){PIN=v;lsSet(pinKey,v);closePanel();load()}else m.textContent="That PIN doesn't match."}catch(e){m.textContent="Couldn't reach the sheet."}};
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
 document.addEventListener("pointerdown",e=>{if(panel&&!panel.contains(e.target)&&!e.target.closest(".rl-chip,[data-a],.rl-pi"))closePanel()},true);
 load();return {reload:load}}
window.ROLES={mount};
})();
