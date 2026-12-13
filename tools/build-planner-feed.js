// Builds planner/paths-lessons.json from PATHS Extended's data files.
const fs=require('fs'),vm=require('vm'),path=require('path');
const dir=process.argv[2],out=process.argv[3];
const ctx={PE:[],console};vm.createContext(ctx);
vm.runInContext(`var UP='';var DN='';function S(id,t,d,bins,items){return {id:id,ty:"sort",t:t,d:d,bins:bins,items:items}}
function Q(id,t,d,items){return {id:id,ty:"quiz",t:t,d:d,items:items}}var OKB=[];var GOODB=[];`,ctx);
const files=fs.readdirSync(path.join(dir,'data')).filter(f=>/^unit\d+\.js$/.test(f)).sort();
for(const f of files)vm.runInContext(fs.readFileSync(path.join(dir,'data',f),'utf8'),ctx);
vm.runInContext(fs.readFileSync(path.join(dir,'data','resources.js'),'utf8')+';this.__R={DECKS,DECKNAME,SLIDE,RES};',ctx);
const R=ctx.__R,SITE='https://cap136.github.io/ycarehub/';
const units=ctx.PE.sort((a,b)=>a.n-b.n).map(u=>({unit:u.n,title:u.t,about:u.d,deck:R.DECKS[u.n]||'',deckName:R.DECKNAME[u.n]||'',
 lessons:u.lessons.map(l=>({lesson:l.n,title:l.t,question:l.q||'',link:SITE+'#l'+l.n,
  slide:(R.SLIDE[l.n]||[])[1]||null,
  games:l.g.map(g=>({id:g.id,type:g.ty,title:g.t,about:g.d||'',link:SITE+'#l'+l.n+'-'+g.id})),
  extras:[['move','Stand or Sit','Whole-class game for the big screen'],['sheet','Printable worksheet','Turn the lesson games into a worksheet'],['cards','Cue and response cards','Laminate-ready cards'],['res','Lesson resources','Read-alouds, videos and links from the slides']]
    .map(([id,t,d])=>({id,title:t,about:d,link:SITE+'#l'+l.n+'-'+id})),
  books:((R.RES[l.n]||{}).books||[]).map(b=>({title:b[0],author:b[1]||'',video:b[2]?'https://www.youtube.com/watch?v='+b[2]:''})),
  links:((R.RES[l.n]||{}).links||[]).map(k=>({label:k[0],url:k[1]}))}))}));
const n=units.reduce((s,u)=>s+u.lessons.length,0);
fs.mkdirSync(path.dirname(out),{recursive:true});
fs.writeFileSync(out,JSON.stringify({name:'PATHS Extended',site:SITE,updated:new Date().toISOString().slice(0,10),lessons:n,units},null,1));
console.log('units',units.length,'lessons',n,'bytes',fs.statSync(out).size);
