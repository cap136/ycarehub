/* ycarehub video popup (Dec 16 2026): any YouTube link on the site plays in a popup instead of leaving the page.
   Works on links people add later too. Channel, playlist and search links still open YouTube.
   In edit mode, links on the page itself stay put so they can be picked and changed. */
(function(){
"use strict";
const RE=/(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})(?![\w-])/;
const secs=u=>{const m=/[?&#](?:t|start)=(?:(\d+)h)?(?:(\d+)m)?(\d+)?s?/.exec(u);return m?(+m[1]||0)*3600+(+m[2]||0)*60+(+m[3]||0):0};
/* links copied from a Google search page while a video is open there: the video's id is inside, after the # */
function fix(u){u=String(u||"");let x;try{x=new URL(u)}catch(e){return u}if(!/(^|\.)google\.[a-z.]+$/i.test(x.hostname))return u;
 if(x.pathname==="/url"){const t=x.searchParams.get("url")||x.searchParams.get("q")||"";return /^https?:/i.test(t)?fix(t):u}
 if(x.pathname!=="/search")return u;let h=x.hash;try{h=decodeURIComponent(h)}catch(e){}
 let m=/vid:([\w-]{11})(?![\w-])/.exec(h);if(!m){const s=/[#&]sv=([\w+\/=-]+)/.exec(h);if(s)try{m=/\x12\x0b([\w-]{11})/.exec(atob(s[1].replace(/-/g,"+").replace(/_/g,"/").replace(/=+$/,"")))}catch(e){}}
 return m?"https://www.youtube.com/watch?v="+m[1]:u}
let box=null,from=null;
function make(){box=document.createElement("dialog");box.className="yv";box.innerHTML='<div class="yv-top"><b></b><button type="button" class="yv-x" aria-label="Close video">Close</button></div><div class="yv-scr"></div><p>Not playing? <a data-yt-out target="_blank" rel="noopener">Open it on YouTube</a></p>';
 document.body.appendChild(box);box.querySelector(".yv-x").onclick=()=>box.close();
 box.addEventListener("click",e=>{if(e.target===box)box.close()});
 box.addEventListener("close",()=>{if(box.open)return;box.querySelector(".yv-scr").innerHTML="";document.documentElement.style.overflow="";if(from&&from.isConnected)from.focus({preventScroll:true});from=null})}
function play(url,title,el){url=fix(url);const m=RE.exec(url||"");if(!m)return false;if(!box)make();const s=secs(url),id=m[1];from=el||document.activeElement;
 title=(title||"").replace(/\s+/g," ").trim()||"Video";box.setAttribute("aria-label",title);box.querySelector("b").textContent=title;
 box.classList.toggle("tall",/\/shorts\//.test(url));box.querySelector("a").href="https://www.youtube.com/watch?v="+id+(s?"&t="+s+"s":"");
 const f=document.createElement("iframe");f.src="https://www.youtube-nocookie.com/embed/"+id+"?autoplay=1&rel=0&playsinline=1"+(s?"&start="+s:"");f.title=title;f.allow="autoplay; encrypted-media; fullscreen; picture-in-picture";f.allowFullscreen=true;f.referrerPolicy="strict-origin-when-cross-origin";
 box.querySelector(".yv-scr").replaceChildren(f);if(!box.open)box.showModal();document.documentElement.style.overflow="hidden";return true}
document.addEventListener("click",e=>{if(e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;const a=e.target.closest&&e.target.closest("a[href]");if(!a||a.hasAttribute("data-yt-out")||a.isContentEditable)return;
 if(document.documentElement.classList.contains("pe-on")&&!a.closest(".pe-free"))return;
 if(play(a.href,a.dataset.title||a.textContent,a)){e.preventDefault();e.stopPropagation()}},true);
window.addEventListener("hashchange",()=>{if(box&&box.open)box.close()});
window.YCH_VIDEO={play,fix};
const st=document.createElement("style");st.textContent=`
.yv{border:4px solid #13201f;border-radius:18px;background:#13201f;color:#fff;padding:10px 14px 12px;width:min(960px,calc(100vw - 20px),calc((100dvh - 150px)*16/9));max-width:none;max-height:none;margin:auto;font-family:Nunito,system-ui,sans-serif;box-sizing:border-box}
.yv.tall{width:min(420px,calc(100vw - 20px),calc((100dvh - 150px)*9/16))}.yv::backdrop{background:rgba(10,20,20,.75)}
.yv-top{display:flex;gap:12px;align-items:center;margin-bottom:10px}.yv-top b{flex:1;font-size:18px;line-height:1.25;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.yv-x{flex:none;min-height:44px;padding:6px 18px;border:2px solid #fff;border-radius:12px;background:#ffd60a;color:#13201f;font:900 16px Nunito,system-ui,sans-serif;cursor:pointer}
.yv-scr{aspect-ratio:16/9;background:#000;border-radius:10px;overflow:hidden}.yv.tall .yv-scr{aspect-ratio:9/16}.yv-scr iframe{width:100%;height:100%;border:0;display:block}.yv p{margin:10px 0 0;font-weight:700;font-size:15px}.yv a{color:#ffd60a}`;
document.head.appendChild(st);
})();
