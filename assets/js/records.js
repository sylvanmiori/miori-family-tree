/* Records (#/records): the papers with the family's names on them (data/records.json), then every place and
   history picture used in the stories. #/records/<id> opens one record full screen; tapping a line of the
   text moves to that line on the page. Uses the helpers app.js shares on window.MFT. */
(function(){
"use strict";
const {D,V,Panel,esc,fdate,avatarHTML,plink,srcLinks,isContext,storyImageItem,smallAttrs,openPhotoLb,setTitle,emptyState,$,$$}=window.MFT;
/* pages of one record are shown side by side at the same height */
const sheet=r=>{ const h=Math.max(...r.pages.map(p=>p.height)); let x=0; const pages=r.pages.map(p=>{ const w=p.width*h/p.height, o={...p,x,w,h}; x+=w; return o; }); return {pages,w:x,h}; };
/* the strip of a page with one line on it, cut by tools/thumbs.py (strip_name there makes the same name) */
const stripSrc=(r,l)=>`media/strips/${r.id}-${l.box.map(v=>Math.floor(v*10000+.5)).join("-")}.jpg`;
/* the lines about one person, for their own page */
const linesOf=window.MFT.linesOf=p=>D.records.filter(r=>r.kind!=="map").flatMap(r=>{ const S=sheet(r); return r.lines.map((l,i)=>({r,l,i,a:l.box[2]*S.w/(l.box[3]*S.h)})); }).filter(x=>x.l.person===p.id&&x.a>2).sort((a,b)=>String(a.r.date||"").localeCompare(String(b.r.date||"")));
window.MFT.recLines=p=>{ const L=linesOf(p);
  return L.length?`<p class="muted small">What the papers themselves say. Each strip is cut from the full page, and it opens that page.</p><div class="rec-lines">${L.map(({r,l,i,a})=>`<a class="rec-line" href="#/records/${encodeURIComponent(r.id)}?line=${i}"><span class="rec-from">${esc([r.title,fdate(r.date),r.place].filter(Boolean).join(" \u00b7 "))}</span><span class="rec-strip${a<10?" tall":""}"><img src="${esc(stripSrc(r,l))}" alt="" loading="lazy" decoding="async"></span><span class="rec-says">${esc(l.title)}</span><small>${esc(l.text)}</small></a>`).join("")}</div>`:""; };
function history_(){ const seen=new Map(), own=new Set(D.records.flatMap(r=>r.pages.map(p=>p.src))), fam=new Set((D.album||[]).map(p=>p.src));
  const add=ph=>{ if(ph&&ph.src&&!own.has(ph.src)&&!fam.has(ph.src)&&!seen.has(ph.src)) seen.set(ph.src,ph); };
  D.stories.forEach(s=>(s.images||[]).forEach(add)); D.people.forEach(p=>(p.photos||[]).filter(isContext).forEach(add)); return [...seen.values()]; }

V.records=id=>{
  if(id){ const r=D.records.find(x=>x.id===decodeURIComponent(id)); if(r) return `<h1 class="sr-only">${esc(r.title)}</h1><div class="doc-stage" id="doc" aria-label="${esc(r.title)}. Drag to move, scroll or pinch to zoom."><div class="doc-sheet"></div></div><div class="pill canvas-left"><a href="#/records">← All records</a><button type="button" class="doc-more">Details</button></div><div class="pill canvas-right doc-zoom"><button type="button" data-z="out" aria-label="Zoom out">−</button><button type="button" data-z="in" aria-label="Zoom in">+</button><button type="button" data-z="fit">Fit</button></div>`; }
  setTitle("Records"); const h=history_();
  const wall=list=>`<div class="doc-wall">${list.map(r=>`<div class="doc-cell"><a class="doc-card" href="#/records/${encodeURIComponent(r.id)}"><span class="doc-thumb${r.pages.length>1?" stacked":""}">${r.pages.map(p=>`<img ${smallAttrs(p.src)} alt="" loading="lazy" decoding="async" style="aspect-ratio:${p.width}/${p.height}">`).join("")}</span><span class="doc-name">${esc(r.title)}</span><small>${esc([fdate(r.date),r.place].filter(Boolean).join(" · "))}</small></a></div>`).join("")}</div>`;
  const year=r=>+(/\d{4}/.exec(r.date||"")||[0])[0], maps=D.records.filter(r=>r.kind==="map").sort((a,b)=>year(a)-year(b)), papers=D.records.filter(r=>r.kind!=="map");
  return `<header class="page-header"><h1>Records</h1><p class="lede">Ship lists, census pages and other papers with our family's names on them, and old maps of the places they lived. Open one, then tap a line to find it on the page.</p></header>
  ${papers.length?wall(papers):emptyState()}
  ${maps.length?`<section class="section"><h2>Old maps</h2><p class="muted">Towns and counties where our families lived. The oldest map is from 1575 and the newest is from 1938.</p>${wall(maps)}</section>`:""}
  <section class="section"><h2>Places and history</h2><p class="muted">The towns, buildings, ships and events around our stories. Each caption says whether it shows the real place or is only background.</p>
  <div class="wall wall-small" id="hist">${h.map((x,i)=>{ const r=(x.width||4)/(x.height||3); return `<button type="button" class="photo-open wall-ph" data-photo-index="${i}" style="flex:${r.toFixed(3)} 1 ${(r*150).toFixed(0)}px;max-width:${(r*240).toFixed(0)}px" aria-label="Open picture: ${esc(x.caption)}"><img ${smallAttrs(x.src)} alt="" loading="lazy" decoding="async" style="aspect-ratio:${r.toFixed(3)}"></button>`; }).join("")}</div></section>`; };

V.recordsAfter=id=>{
  const doc=$("#doc");
  if(!doc){ const items=history_().map(storyImageItem); $$("#hist .photo-open").forEach(b=>b.onclick=()=>openPhotoLb(items,+b.dataset.photoIndex,b)); return; }
  const r=D.records.find(x=>x.id===decodeURIComponent(id)), S=sheet(r), box=$(".doc-sheet"); setTitle(r.title);
  box.style.width=S.w+"px"; box.style.height=S.h+"px";
  box.innerHTML=S.pages.map(p=>`<img src="${esc(p.src)}" alt="" draggable="false" style="left:${p.x}px;width:${p.w}px;height:${p.h}px">`).join("")+'<i class="doc-mark" hidden></i>';
  const people=(r.people||[]).map(i=>D.byId.get(i)).filter(Boolean), story=D.stories.find(s=>s.id===r.story);
  const show=()=>Panel.open(`<h1>${esc(r.title)}</h1><p class="sub">${esc([fdate(r.date),r.place].filter(Boolean).join(" · "))}</p><p class="panel-note">${esc(r.intro)}</p>
    ${r.lines.length?`<h2>${r.kind==="map"?"What it shows":"What it says"}</h2><div class="doc-lines">${r.lines.map((l,i)=>{ const p=r.kind!=="map"&&D.byId.get(l.person); return `<button type="button" class="kin" data-line="${i}">${p?avatarHTML(p,"",l.title.replace(/,.*$/,"")):`<span class="avatar plain" aria-hidden="true">${i+1}</span>`}<span>${esc(l.title)}<small>${esc(l.text)}</small></span></button>`; }).join("")}</div>`:""}
    ${people.length?`<h2>People here</h2><p>${people.map(p=>plink(p)).join(", ")}</p>`:""}
    ${story?`<h2>Story</h2><a class="panel-story" href="#/stories/${encodeURIComponent(story.id)}">${esc(story.title)}</a>`:""}${r.link?`<a class="btn ghost panel-full" href="${esc(r.link.href)}">${esc(r.link.label)}</a>`:""}
    <p class="panel-credit">${esc(r.credit)}. ${esc(r.license)}. ${r.url?`<a href="${esc(r.url)}" target="_blank" rel="noopener">See the original</a> `:""}${srcLinks("("+r.sources.join(", ")+")")}</p>`,{label:r.title}); show(); $(".doc-more").onclick=()=>{ show(); bindLines(); };
  /* room not covered by the panel and the pills */
  const free=()=>{ const w=doc.clientWidth, h=doc.clientHeight, open=Panel.isOpen(); if(h<480&&w>h) return open?{x:64,y:12,w:w-84-Math.min(400,w*.46)-64,h:h-24}:{x:20,y:66,w:w-40,h:h-132}; return w<760?{x:10,y:76,w:w-20,h:(open?h*.42:h-150)-76}:{x:30,y:94,w:w-60-(open?476:0),h:h-94-90}; };
  const zoom=d3.zoom().scaleExtent([.02,8]).on("zoom",e=>{ const t=e.transform; box.style.transform=`translate(${t.x}px,${t.y}px) scale(${t.k})`; }), sel=d3.select(doc).call(zoom).on("dblclick.zoom",null);
  zoom.extent(()=>[[0,0],[doc.clientWidth,doc.clientHeight]]).translateExtent([[-S.w*.6,-S.h*2-300],[S.w*1.6,S.h*3+300]]);
  const to=(b,ms,max=3)=>{ const f=free(), k=Math.min(max,f.w/b[2],f.h/b[3]), t=d3.zoomIdentity.translate(f.x+f.w/2-(b[0]+b[2]/2)*k,f.y+f.h/2-(b[1]+b[3]/2)*k).scale(k); (ms&&!document.hidden&&!matchMedia("(prefers-reduced-motion:reduce)").matches?sel.transition().duration(ms).ease(d3.easeCubicInOut):sel).call(zoom.transform,t); };
  const all=ms=>to([0,0,S.w,S.h],ms), mark=$(".doc-mark");
  /* a long strip of a census opens on its left end, where the names are, instead of as a thin ribbon */
  if(S.w>S.h*4&&S.h>100) to([0,0,S.h*3,S.h],0); else all(0);
  const line=i=>{ const l=r.lines[i], b=[l.box[0]*S.w,l.box[1]*S.h,l.box[2]*S.w,l.box[3]*S.h]; mark.hidden=false; Object.assign(mark.style,{left:b[0]+"px",top:b[1]+"px",width:b[2]+"px",height:b[3]+"px"}); $$("[data-line]").forEach((x,j)=>x.classList.toggle("on",j===i));
    /* a census row is far wider than the screen: come in close on the names at its left end */
    const f=free(), full=l.box[2]===1, phone=f.w<500, wide=(full||phone)&&b[2]>b[3]*18; const v=wide?[b[0],b[1]-b[3]*1.5,Math.min(b[2],b[3]*(!full?13:phone?9:15)),b[3]*4]:[b[0]-b[2]*.12,b[1]-b[3]*.6,b[2]*1.24,b[3]*2.2]; to(v,900); };
  const bindLines=()=>$$("#panel [data-line]").forEach((b,i)=>b.onclick=()=>line(i)); bindLines();
  /* #/records/<id>?line=2 opens on that line */
  const at=/[?&]line=(\d+)/.exec(location.hash); if(at&&r.lines[+at[1]]) line(+at[1]);
  $$(".doc-zoom [data-z]").forEach(b=>b.onclick=()=>{ if(b.dataset.z==="fit"){ mark.hidden=true; $$("[data-line]").forEach(x=>x.classList.remove("on")); all(500); } else sel.transition().duration(250).call(zoom.scaleBy,b.dataset.z==="in"?1.5:1/1.5); });
};
})();
