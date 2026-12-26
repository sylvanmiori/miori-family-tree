/* Names: point at a relative's name anywhere on the site and a small label says how they are related
   to Steven or Emmalie ("Steven's grandmother"). Full names written inside stories, life stories,
   timeline notes and captions become links to that person first, so they get the label too.
   Uses the helpers app.js shares on window.MFT, so it must load after app.js. */
(function(){
"use strict";
/* ---------- finding names in text ---------- */
const TITLE=/^(rev|dr|maj|capt|col|gen|lt|sgt|pvt|mr|mrs|ms|miss|sir|hon)\.?$/i, SUFFIX=/^(jr|sr|ii|iii|iv)\.?,?$/i;
/* names that also belong to someone outside the tree, or to a place, so they are never linked on their own */
const SKIP=new Set(["Tacitus Clay"]);
function variants(p){
  let n=String(p.name||""); const nick=[], maiden=[];
  n=n.replace(/["\u201c]([^"\u201d]+)["\u201d]/g,(m,x)=>{ nick.push(x.trim()); return " "; });
  n=n.replace(/\(([^)]*)\)/g,(m,x)=>{ maiden.push(...x.trim().split(/\s+/)); return " \u0001 "; });
  if(p.knownAs) String(p.knownAs).split(/\s*(?:,|;| or )\s*/).forEach(x=>x&&nick.push(x));
  const w=n.split(/\s+/).filter(x=>x&&!TITLE.test(x)&&!SUFFIX.test(x)), cut=w.indexOf("\u0001");
  let given,sur;
  if(cut>=0){ given=w.slice(0,cut); sur=[...maiden,...w.slice(cut+1)].filter(x=>x!=="\u0001"); }
  else { given=w.slice(0,-1); sur=w.slice(-1); }
  sur=sur.filter(x=>/^[A-Z\u00c0-\u00de]/.test(x)&&x.length>2); if(!given.length||!sur.length) return [];
  const g=new Set([given.join(" "),given[0]]); if(given.length>2) g.add(given.slice(0,2).join(" "));
  for(const k of nick) if(/^[A-Z]/.test(k)) g.add(k);
  const out=new Set(); for(const a of g) for(const s of sur) if(a.length>1) out.add(a.endsWith(" "+s)?a:a+" "+s);
  if(sur.length>1) for(const a of g) out.add(a+" "+sur.join(" "));
  return [...out];
}
const rx=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
function build(people){
  const map=new Map(), dropped=new Set(), given=new Set();
  for(const p of people) for(const v of variants(p)){ given.add(v.split(" ")[0]); if(SKIP.has(v)||dropped.has(v)) continue; if(map.has(v)&&map.get(v)!==p.id){ map.delete(v); dropped.add(v); } else map.set(v,p.id); }
  const all=[...map.keys(),...dropped].sort((a,b)=>b.length-a.length);
  return {map,dropped,given,re:all.length?new RegExp("(^|[^\\w\\u00c0-\\u017f])("+all.map(rx).join("|")+")(?![\\w\\u00c0-\\u017f])","g"):null};
}
/* "a Jesse Miller" or "another William Lenoir" is a warning that it may be someone else, so those stay plain */
/* "John Carl Bauer" is not Carl Bauer, "J. Dorsey Swindler" is not Dorsey, and "George Littlefield Cole" is not
   George Littlefield: a first name or initial right in front, or one more name right behind, means someone else */
const LONGER=(N,text,i,end)=>{ const w=(text.slice(Math.max(0,i-30),i).match(/([^\s,;:()"]+) $/)||[])[1]||""; return N.given.has(w)||/^[A-Z]\.$/.test(w)||/^ [A-Z][a-z]/.test(text.slice(end,end+3)); };
const DOUBT=/\b(?:an?|another|other|second|two|named|called|either|younger|older)\s+(?:men |women |people |boys |girls )?(?:named )?$/i;
function scan(N,text,self){
  const out=[]; if(!N.re||!text) return out; N.re.lastIndex=0; let m; const seen=new Set();
  while((m=N.re.exec(text))){ const i=m.index+m[1].length, id=N.map.get(m[2]); N.re.lastIndex=i+m[2].length;
    if(!id||id===self||seen.has(id)||DOUBT.test(text.slice(Math.max(0,i-60),i))||LONGER(N,text,i,i+m[2].length)) continue; seen.add(id); out.push({i,text:m[2],id}); }
  return out;
}
if(typeof module!=="undefined"&&module.exports){ module.exports={build,scan,variants}; return; }
if(!window.MFT) return;
const {D,esc,life,toKids,$}=window.MFT;

/* ---------- names in running text ---------- */
let N=null; const done=new WeakMap();
const IN=".prose,.panel-bio,.tl-desc,.almanac-event,figcaption,#photo-lb-cap,.panel-note";
const pageId=()=>{ const m=location.hash.match(/^#\/(?:person|tree)\/([^?]+)/); return m?decodeURIComponent(m[1]):null; };
function linkNames(root){
  if(!D.people||!D.people.length) return; if(!N) N=build(D.people.map(p=>({id:p.id,name:p.name,knownAs:p.nickname})));
  for(const h of root.querySelectorAll(".tl-item.plain h3")){ if(h.firstElementChild) continue; /* "Betty is born": the row's own people are known, so its name can be a link */
    const ps=[...h.parentElement.querySelectorAll(".tl-people a")].map(a=>personOf(a)).filter(Boolean); let html=esc(h.textContent);
    for(const p of ps) html=html.replace(esc(p.name),m=>`<a class="who" href="#/person/${encodeURIComponent(p.id)}">${m}</a>`); h.innerHTML=html; }
  const self=pageId(), boxes=root.matches&&root.matches(IN)?[root]:[...root.querySelectorAll(IN)];
  for(const box of boxes){ if(done.get(box)===box.textContent||(box.parentElement&&box.parentElement.closest(IN))) continue; done.set(box,box.textContent);
    for(const el of box.querySelectorAll("p,li,blockquote").length?box.querySelectorAll("p,li,blockquote"):[box]){ if(el.closest("a,button")) continue;
      const seen=new Set(), tw=document.createTreeWalker(el,NodeFilter.SHOW_TEXT), nodes=[]; while(tw.nextNode()) nodes.push(tw.currentNode);
      for(const t of nodes){ if(t.parentElement.closest("a,button,h1,h2,h3,cite,.credit")||(t.parentElement.closest("p,li,blockquote")||el)!==el) continue;
        const hits=scan(N,t.data,self).filter(h=>!seen.has(h.id)); if(!hits.length) continue; const f=document.createDocumentFragment(); let at=0;
        for(const h of hits){ seen.add(h.id); f.append(t.data.slice(at,h.i)); const a=document.createElement("a"); a.className="who"; a.href="#/person/"+encodeURIComponent(h.id); a.textContent=h.text; f.append(a); at=h.i+h.text.length; }
        f.append(t.data.slice(at)); t.replaceWith(f); } } } }
for(const id of ["main","panel-body","photo-lb"]){ const r=document.getElementById(id); if(r) new MutationObserver(()=>linkNames(r)).observe(r,{childList:true,subtree:true}); }

/* ---------- the label ---------- */
const tip=$("#tip"), LINK='a[href*="#/person/"],a[href*="#/tree/"],a[href*="#/family/"],[data-who]'; let cur=null, wait=0;
const relOf=p=>p.id==="steven"?"Emmalie's husband":p.id==="emmalie"?"Steven's wife":toKids(p);
const personOf=a=>{ if(a.dataset.who) return D.byId.get(a.dataset.who); const m=(a.getAttribute("href")||"").match(/#\/(?:person|tree|family)\/([^?&]+)/); return m?D.byId.get(decodeURIComponent(m[1])):null; };
/* no label where the relationship is already written next to the name, or on plain buttons */
function wants(a){ if(a.matches(".btn,.link-arrow,.nav a,.pill a")) return null; const p=personOf(a); if(!p) return null; const r=relOf(p); return !r||a.textContent.includes(r)?null:p; }
function hide(){ clearTimeout(wait); if(cur){ cur.removeAttribute("aria-describedby"); cur=null; tip.hidden=true; tip.classList.remove("rel"); } }
function show(a,p,x,y){ const same=a.textContent.trim()===p.name, yrs=p.living?"":[life(p),p.confidence&&p.confidence!=="confirmed"?p.confidence:""].filter(Boolean).join(" · "); cur=a; tip.classList.add("rel");
  tip.innerHTML=`<b>${esc(relOf(p))}</b>${!same||yrs?`<small>${esc([same?"":p.name,yrs].filter(Boolean).join(" · "))}</small>`:""}`; tip.hidden=false; a.setAttribute("aria-describedby","tip");
  const rs=[...a.getClientRects()], r=(x!=null&&rs.find(q=>x>=q.left-2&&x<=q.right+2&&y>=q.top-2&&y<=q.bottom+2))||rs[0]; if(!r) return hide();
  const w=tip.offsetWidth, h=tip.offsetHeight, below=r.top-h-10<8; tip.style.left=Math.max(8,Math.min(innerWidth-w-8,r.left+Math.min(r.width,360)/2-w/2))+"px"; tip.style.top=(below?r.bottom+8:r.top-h-8)+"px"; }
document.addEventListener("pointerover",e=>{ if(e.pointerType==="touch") return; const a=e.target.closest&&e.target.closest(LINK); if(a===cur&&a) return; if(!a){ if(cur) hide(); else clearTimeout(wait); return; }
  hide(); const p=wants(a); if(p) wait=setTimeout(()=>{ if(a.isConnected) show(a,p,e.clientX,e.clientY); },110); });
document.addEventListener("focusin",e=>{ const a=e.target.closest&&e.target.closest(LINK); if(!a||!a.matches(":focus-visible")) return; hide(); const p=wants(a); if(p) show(a,p); });
document.addEventListener("focusout",hide); document.addEventListener("pointerdown",hide); window.addEventListener("scroll",hide,{passive:true,capture:true}); window.addEventListener("hashchange",hide);
document.addEventListener("keydown",e=>{ if(e.key==="Escape") hide(); });
window.MFT.relOf=relOf;
})();
