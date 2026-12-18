/* Roles and Positions v1.0 (Dec 18 2026)
   One sheet holds every roles chart. Each row has a Chart column:
   "master" = Caitlin's private chart for all her sites (needs the admin code to see),
   "ycarehub" = the Y Care chart (anyone can view unless Settings say otherwise).
   Tabs: Roles, People, Settings. Every change saves only the rows it touched, so
   adding or deleting one position never undoes anything else. */
const ROLE_COLS=["id","chart","title","parent","order","sites","color","notes","updated"];
const PEOPLE_COLS=["id","chart","name","role","order","location","email","phone","notes","updated"];
const CHARTS={master:{private:true},ycarehub:{private:false}};

function setup(){const ss=SpreadsheetApp.getActive();
  tab_(ss,"Roles",ROLE_COLS);tab_(ss,"People",PEOPLE_COLS);
  const s=tab_(ss,"Settings",["key","value","what it does"]);
  if(s.getLastRow()<2)s.getRange(2,1,5,3).setValues([
    ["adminCode",String(Math.floor(100000+Math.random()*900000)),"PIN to edit any chart and see the private master chart. Change it here."],
    ["ycarehub.view","anyone","Who can see the ycarehub chart: anyone or admin"],
    ["ycarehub.contact","admin","Who can see emails and phones on the ycarehub chart: anyone or admin"],
    ["master.view","admin","The master chart is always private"],
    ["version","1.0",""]]);
  s.setColumnWidth(3,520);return "ok"}
function tab_(ss,name,cols){let sh=ss.getSheetByName(name);if(!sh)sh=ss.insertSheet(name);
  if(sh.getLastRow()<1){sh.getRange(1,1,1,cols.length).setValues([cols]).setFontWeight("bold");sh.setFrozenRows(1)}return sh}
function settings_(){const sh=SpreadsheetApp.getActive().getSheetByName("Settings"),o={};
  if(sh&&sh.getLastRow()>1)sh.getRange(2,1,sh.getLastRow()-1,2).getValues().forEach(r=>{if(r[0])o[String(r[0]).trim()]=String(r[1]).trim()});return o}
function setSetting_(k,v){const sh=SpreadsheetApp.getActive().getSheetByName("Settings"),n=sh.getLastRow();
  const ks=n>1?sh.getRange(2,1,n-1,1).getValues().map(r=>String(r[0]).trim()):[];const i=ks.indexOf(k);
  if(i>=0)sh.getRange(i+2,2).setValue(v);else sh.appendRow([k,v,""])}
function rows_(name,cols,chart){const sh=SpreadsheetApp.getActive().getSheetByName(name);if(!sh||sh.getLastRow()<2)return [];
  return sh.getRange(2,1,sh.getLastRow()-1,cols.length).getValues().map(r=>{const o={};cols.forEach((c,i)=>o[c]=r[i]instanceof Date?r[i].toISOString():String(r[i]));o.order=Number(o.order)||0;return o}).filter(o=>o.id&&o.chart===chart)}
function out_(o){return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON)}

function doGet(e){return out_(handle_(e.parameter||{}))}
function doPost(e){let p={};try{p=JSON.parse(e.postData.contents)}catch(x){}return out_(handle_(p))}

function handle_(p){try{
  const S=settings_(),chart=String(p.chart||""),admin=!!p.code&&String(p.code)===S.adminCode;
  if(p.action==="hello")return {ok:true,charts:Object.keys(CHARTS)};
  if(p.action==="check")return {ok:admin};
  if(!CHARTS[chart])return {ok:false,error:"Unknown chart"};
  const view=CHARTS[chart].private?"admin":(S[chart+".view"]||"anyone"),contact=CHARTS[chart].private?"admin":(S[chart+".contact"]||"admin");
  if(p.action==="get"){
    if(view!=="anyone"&&!admin)return {ok:false,locked:true,error:"This chart is private. Type the admin PIN."};
    let people=rows_("People",PEOPLE_COLS,chart);
    if(contact!=="anyone"&&!admin)people=people.map(x=>Object.assign({},x,{email:"",phone:""}));
    return {ok:true,admin,view,contact,roles:rows_("Roles",ROLE_COLS,chart),people}}
  if(!admin)return {ok:false,error:"That PIN doesn't match. Check the Settings tab of the Roles and Positions sheet."};
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    if(p.action==="put"){
      put_("Roles",ROLE_COLS,chart,p.roles||[],p.delRoles||[]);
      put_("People",PEOPLE_COLS,chart,p.people||[],p.delPeople||[]);
      return {ok:true}}
    if(p.action==="setting"){
      if(!/^(view|contact)$/.test(p.key)||!/^(anyone|admin)$/.test(p.value)||CHARTS[chart].private)return {ok:false,error:"Can't change that"};
      setSetting_(chart+"."+p.key,p.value);return {ok:true}}
  }finally{lock.releaseLock()}
  return {ok:false,error:"Unknown action"}
 }catch(err){return {ok:false,error:String(err&&err.message||err)}}}

/* add or change only the rows sent; delete only the ids sent */
function put_(name,cols,chart,list,dels){const sh=SpreadsheetApp.getActive().getSheetByName(name);if(!list.length&&!dels.length)return;
  const n=sh.getLastRow(),ids=n>1?sh.getRange(2,1,n-1,2).getValues().map(r=>r[1]===chart?String(r[0]):""):[],now=new Date().toISOString();
  /* everything is stored as plain text, so a phone number stays a phone number and nothing typed runs as a formula */
  const txt=v=>{v=v==null?"":String(v).slice(0,2000);return /^[=+@-]/.test(v)?"'"+v:v};
  list.forEach(o=>{const row=cols.map(c=>c==="chart"?chart:c==="updated"?now:c==="order"?(Number(o[c])||0):txt(o[c]));
    let i=ids.indexOf(String(o.id));if(i<0){ids.push(String(o.id));i=ids.length-1}
    sh.getRange(i+2,1,1,cols.length).setNumberFormat("@").setValues([row])});
  dels.map(String).map(id=>ids.indexOf(id)).filter(i=>i>=0).sort((a,b)=>b-a).forEach(i=>sh.deleteRow(i+2))}
