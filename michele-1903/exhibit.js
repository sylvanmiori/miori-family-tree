/* Michele Miori: The Journey to America, 1903. Renders from data/*.json, data/editorial.md and ../data/*.json */
(function(){
"use strict";
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const asArr=v=>v==null?[]:Array.isArray(v)?v:[v];
async function J(u){ try{ const r=await fetch(u,{cache:"no-cache"}); return r.ok?await r.json():null; }catch(e){ return null; } }
async function T(u){ try{ const r=await fetch(u,{cache:"no-cache"}); return r.ok?await r.text():null; }catch(e){ return null; } }
const X={};
const MARKS={verified:"verified",documented:"verified",record:"verified","family":"family","family-provided":"family","family account":"family","family story":"family",inference:"inference","historical inference":"inference",context:"context","historical context":"context"};
const MARKLABEL={verified:"Documented",family:"Family-provided",inference:"Historical inference",context:"Historical context"};
function srcLinks(h){ return h.replace(/\(((?:[SC]\d{1,3}[a-z]?|FST)(?:\s*[,;]\s*(?:and\s+)?(?:[SC]\d{1,3}[a-z]?|FST))*)\)/g,(m,ids)=>'<span class="srcref">('+ids.split(/\s*[,;]\s*(?:and\s+)?/).map(i=>`<a href="#src-${i}">${i}</a>`).join(", ")+")</span>"); }
function marks(h){
  const K="verified|documented|record|family-provided|family account|family story|family|historical inference|inference|historical context|context";
  const re=new RegExp("<(p|blockquote|li)>(\\s*(?:<p>)?\\s*)(?:\\[("+K+")\\]|<strong>\\s*("+K+")\\s*:?\\s*</strong>|<em>\\s*("+K+")\\s*:?\\s*</em>|("+K+")\\s*:)\\s*:?\\s*","gi");
  h=h.replace(re,(m,tag,pre,a,b,c,d)=>{ const k=(a||b||c||d||"").toLowerCase(); const cl=MARKS[k]; if(!cl) return m; return `<${tag} class="p-${cl}">${pre}<span class="mark ${cl}">${MARKLABEL[cl]}</span> `; });
  h=h.replace(new RegExp("\\[("+K+")\\]","gi"),(m,k)=>{ const cl=MARKS[k.toLowerCase()]; return cl?`<span class="mark ${cl}">${MARKLABEL[cl]}</span>`:m; });
  return h; }
const md=t=>{ if(!t) return ""; try{ return marks(srcLinks(DOMPurify.sanitize(marked.parse((Array.isArray(t)?t.join("\n\n"):String(t)).replace(/; grade: (\w+)([^)]*)\)/g,(m,g)=>g==="confirmed"?")":`) (${g})`))))); }catch(e){ return `<p>${esc(t)}</p>`; } };

/* images */
let IMGS=[];
function pic(im,{sizes="100vw",eager=false,cls=""}={}){ const fs=asArr(im.files).slice().sort((a,b)=>b.width-a.width); if(!fs.length) return "";
  const big=fs[0], mid=fs.find(f=>f.width<=1600)||fs[fs.length-1];
  const ws=fs.filter(f=>f.webp).map(f=>`${f.webp} ${f.width}w`).join(", "), js=fs.filter(f=>f.jpg).map(f=>`${f.jpg} ${f.width}w`).join(", ");
  return `<picture>${ws?`<source type="image/webp" srcset="${ws}" sizes="${sizes}">`:""}<img class="${cls}" src="${esc(mid.jpg||mid.webp)}" ${js?`srcset="${js}" sizes="${sizes}"`:""} width="${big.width}" height="${big.height}" alt="${esc(im.title||"")}" ${eager?'fetchpriority="high"':'loading="lazy"'} decoding="async"></picture>`; }
const isModern=im=>/modern|present-day/i.test(String(im.flag||"")+" "+String(im.date||""));
function credit(im){ const links=[im.sourceUrl&&`<a href="${esc(im.sourceUrl)}" target="_blank" rel="noopener">source</a>`,im.archiveUrl&&im.archiveUrl!==im.sourceUrl&&`<a href="${esc(im.archiveUrl)}" target="_blank" rel="noopener">archive record</a>`].filter(Boolean).join(" · ");
  return `<span class="credit">${esc([im.creator,im.date].filter(Boolean).join(", "))}${im.attribution?`. ${esc(im.attribution)}`:""}${im.license?`. ${esc(im.license)}`:""}${links?`. ${links}`:""}</span>`; }
function fig(im,{bleed=false,sizes}={}){ if(!im) return ""; const i=IMGS.indexOf(im);
  return `<figure class="fig rv ${bleed?"bleed":""}"><button class="zoom" data-lb="${i}" aria-label="Enlarge: ${esc(im.title)}">${pic(im,{sizes:sizes||(bleed?"100vw":"(max-width:760px) 100vw, 720px")})}</button>
   <figcaption>${isModern(im)?'<span class="flag">Present-day photo, not archival</span>':""}<b>${esc(im.title)}.</b> ${esc(im.caption||"")}${credit(im)}</figcaption></figure>`; }
const bySection=s=>IMGS.filter(im=>(im.section||im.role)===s);

/* ---------- components ---------- */
const C={};
C.mori=()=>{ const ims=bySection("mori"); if(!ims.length) return ""; const arch=ims.filter(i=>!isModern(i)), mod=ims.filter(isModern);
  return arch.map((im,i)=>fig(im,{bleed:i===0})).join("")+(mod.length?`<div class="fig-row">${mod.map(im=>fig(im)).join("")}</div>`:""); };
C.road=()=>`<div class="mapbox rv"><svg id="route" viewBox="0 0 1000 560" role="img" aria-label="Map of the route from Mori, Trentino, overland to Le Havre, France, then across the Atlantic to New York"></svg>
  <div class="map-legend"><span><i></i>Ocean crossing on La Bretagne, Le Havre to New York</span><span><i class="dash"></i>Overland route to the port: a reconstruction (historical inference)</span></div></div>
  <div class="route-facts rv" id="routeFacts"></div>${bySection("road-to-le-havre").length?`<div class="fig-row">${bySection("road-to-le-havre").map(im=>fig(im)).join("")}</div>`:""}`;
C.ship=()=>{ const S=X.specs; if(!S) return ""; const rows=asArr(S.specs).map(r=>`<tr><th scope="row">${esc(r.label)}</th><td>${esc(r.value)}${r.alternate?`<span class="alt">Another source: ${esc(r.alternate)}</span>`:""} ${srcLinks("("+asArr(r.sources).join(", ")+")")}</td></tr>`).join("");
  const post=IMGS.filter(im=>(im.section||im.role)==="ship"&&/postcard/i.test(im.id+im.title));
  return `<table class="specs rv"><caption class="eyebrow" style="text-align:left">${esc(S.ship||"The ship")}: specifications</caption>${rows}</table>${S.note?`<p class="credits">${esc(S.note.replace(/data\/sources\.json/,"the source list at the end of this page"))}</p>`:""}
   ${S.route?`<p class="rv"><b>Route:</b> ${esc(S.route.value)} ${srcLinks("("+asArr(S.route.sources).join(", ")+")")}</p>`:""}
   ${asArr(S.notableMoments).length?`<h3 class="rv">Moments in her life</h3><div class="moments">${S.notableMoments.map(m=>`<div class="moment rv"><b>${esc(m.year)}</b>${esc(m.text)} ${srcLinks("("+asArr(m.sources).join(", ")+")")}</div>`).join("")}</div>`:""}
   ${S.fate?`<h3 class="rv">Her fate</h3><p class="rv">${esc(S.fate.value)} ${srcLinks("("+asArr(S.fate.sources).join(", ")+")")}${S.fate.alternate?` <em>${esc(S.fate.alternate)}</em>`:""}</p>`:""}`; };
C.refit=(ids)=>{ const [ia,ib]=String(ids||"").split("|").map(x=>x.trim()); const before=IMGS.find(im=>im.id===ia)||IMGS.find(im=>/1890-1895|before/i.test(im.id)), after=IMGS.find(im=>im.id===ib)||IMGS.find(im=>/1900-1915/.test(im.id)); const R=X.specs&&X.specs.refit1895;
  const cap=(im,t)=>`<figcaption><span class="tag">${t}</span>${isModern(im)?'<span class="flag">Present-day photo, not archival</span>':""}<b>${esc(im.title)}.</b> ${esc(im.caption||"")}${credit(im)} <button class="enl" data-lb="${IMGS.indexOf(im)}">Enlarge</button></figcaption>`;
  const cmp=before&&after?`<div class="cmp rv" style="--x:50%"><div class="cmp-l cmp-after">${pic(after,{sizes:"(max-width:1180px) 100vw, 1100px"})}</div><div class="cmp-l cmp-before">${pic(before,{sizes:"(max-width:1180px) 100vw, 1100px"})}</div><span class="cmp-lab l">Before 1895</span><span class="cmp-lab r">After 1895</span><span class="cmp-bar" aria-hidden="true"><i></i></span><input type="range" min="0" max="100" value="50" step="1" aria-label="Before and after comparison. Move left to show more of the after photo, right to show more of the before photo." aria-valuetext="50 percent before"></div><p class="cmp-hint">Drag the handle, or focus it and use the arrow keys. These are two different photographs of the same ship, not a matched pair; both are shown whole.</p>`:"";
  return `${cmp}<div class="compare cmp-caps">${before?`<div>${cmp?cap(before,"Before: as built, 1886 to 1895"):`<span class="tag">Before: as built, 1886 to 1895</span>${fig(before,{sizes:"(max-width:760px) 100vw, 560px"})}`}</div>`:""}${after?`<div>${cmp?cap(after,"After: rebuilt in 1895"):`<span class="tag">After: rebuilt in 1895</span>${fig(after,{sizes:"(max-width:760px) 100vw, 560px"})}`}</div>`:""}</div>
   ${R?`<p class="rv"><b>The refit.</b> ${esc(R.dates||"")} ${srcLinks("("+asArr(R.sources).join(", ")+")")}</p><ul class="changes rv">${asArr(R.changes).map(c=>`<li>${esc(c)}</li>`).join("")}</ul>${R.why?`<p class="rv">${esc(R.why)}</p>`:""}${R.relevanceToMichele?`<p class="rv p-inference" style="border-left:4px dotted var(--sepia);padding-left:1rem;font-style:italic"><span class="mark inference">Historical inference</span> ${esc(R.relevanceToMichele.replace(/\s*\(historical inference\)\.?$/i,"."))}</p>`:""}`:""}`; };
C.crossing=()=>{ const ims=bySection("crossing"); return ims.length?`<div class="fig-row">${ims.map(im=>fig(im)).join("")}</div>`:""; };
C.arrival=()=>{ const ims=bySection("arrival"); if(!ims.length) return ""; const lead=ims.find(i=>/ellis-island-1903/.test(i.id))||ims[0]; const rest=ims.filter(i=>i!==lead);
  return fig(lead,{bleed:true})+`<div class="fig-row">${rest.map(im=>fig(im)).join("")}</div>`; };
C.film=()=>{ const f=X.media&&asArr(X.media.films)[0]; if(!f) return "";
  const src=f.localFile&&f.localFile.path?f.localFile.path:(f.originalMp4&&f.originalMp4.url);
  return `<figure class="film rv"><video controls preload="metadata" playsinline ${f.poster?`poster="${esc(f.poster)}"`:""} aria-label="${esc(f.title)}">${/\.mp4$/.test(src||"")&&f.localFile?`<source src="${esc(src.replace(/\.mp4$/,".webm"))}" type='video/webm; codecs="vp9"'>`:""}<source src="${esc(src)}" type="video/mp4">${f.originalMp4?`<source src="${esc(f.originalMp4.url)}" type="video/mp4">`:""}This browser cannot play this video. <a href="${esc(f.locPage)}">Watch it at the Library of Congress</a>.</video>
   <figcaption><b>${esc(f.title)}.</b> ${esc(f.caption||"")}<br>${esc([f.producer,f.date,f.camera?"camera: "+f.camera:"",f.duration].filter(Boolean).join(" · "))}.<br>${esc(f.summary||"")}<br>${esc(f.creditLine||"")} <a href="${esc(f.locPage)}" target="_blank" rel="noopener">View at the Library of Congress</a>${f.lccnPermalink?` · <a href="${esc(f.lccnPermalink)}" target="_blank" rel="noopener">LCCN permalink</a>`:""}. ${esc(f.rights||"")} ${f.localFile&&f.localFile.note?`<br><em>${esc(f.localFile.note)}</em>`:""}</figcaption></figure>`; };
C.manifest=()=>{ const ev=asArr(X.timeline).find(e=>/^1903-02/.test(String(e.date))&&/arriv/i.test(e.title)); const src=ev?asArr(ev.sources).map(id=>X.srcById[id]).filter(Boolean):[];
  return `<div class="manifest"><div class="awaiting rv" role="img" aria-label="Placeholder: original manifest image not yet obtained"><div><span>Awaiting the original</span><b>Passenger manifest, SS La Bretagne</b><span>Arrived New York ${ev?esc(ev.date):"1903"}</span></div></div>
   <div class="rv">${ev?`<p><span class="mark verified">Documented</span> ${esc(ev.text)}</p>`:""}${src.length?`<dl class="transcript">${src.map(s=>`<dt>Index entry ${esc(s.id)}</dt><dd>${esc(s.title)} ${asArr(s.urls).map(u=>`<a href="${esc(u)}" target="_blank" rel="noopener">record</a>`).join(" ")}</dd>`).join("")}</dl>`:""}
   <p class="credits">${esc((asArr(X.credits&&X.credits.gaps).find(g=>/manifest/i.test(g))||"The original manifest page has not yet been obtained.").replace(/\s*No placeholder image is supplied;.*$/i,""))} When the page image is found, it will appear here, with a line-by-line reading of Michele's entry.</p></div></div>`; };
C.onward=()=>{ const ims=bySection("onward"); return ims.length?`<div class="fig-row">${ims.map(im=>fig(im)).join("")}</div>`:""; };
const STAT={verified:"verified",record:"verified",documented:"verified",family:"family","family-provided":"family",inference:"inference",context:"context"};
const fmtDate=d=>{ d=String(d||""); const M=["January","February","March","April","May","June","July","August","September","October","November","December"]; let m;
  if((m=d.match(/^(\d{4})-(\d{2})-(\d{2})$/))) return `${+m[3]} ${M[+m[2]-1]} ${m[1]}`; if((m=d.match(/^(\d{4})-(\d{2})$/))) return `${M[+m[2]-1]} ${m[1]}`; return d; };
C.timeline=()=>{ const ev=asArr(X.timeline); if(!ev.length) return "";
  return `<div class="tl-filter" role="group" aria-label="Filter timeline">${[["all","Everything"],["verified","Documented"],["family","Family-provided"],["inference","Inference"],["context","Historical context"]].filter(([k])=>k==="all"||ev.some(e=>STAT[String(e.status).toLowerCase()]===k)).map(([k,l],i)=>`<button data-f="${k}" class="${i?"":"on"}">${l}</button>`).join("")}</div>
  <div class="xtl" id="xtl">${ev.map(e=>{ const st=STAT[String(e.status||"").toLowerCase()]||"context"; const mich=/michel|miori|angela|james/i.test(e.title);
    return `<div class="xtl-item rv ${st} ${mich?"michele":""}" data-s="${st}"><div class="d">${esc(fmtDate(e.date))}</div><h4>${esc(e.title)}</h4><p><span class="mark ${st}">${MARKLABEL[st]}</span>${e.confidence?` <span class="mark context">${esc(e.confidence)}</span>`:""} ${esc(e.text||e.detail||"")} ${asArr(e.sources).length?srcLinks("("+asArr(e.sources).join(", ")+")"):""}</p></div>`; }).join("")}</div>`; };
function lineage(){ const P=X.people; if(!P) return null; const by={}; for(const p of P) by[p.id]=p; const kids={}; for(const p of P) for(const k of [p.fatherId,p.motherId]) if(k) (kids[k]=kids[k]||[]).push(p);
  const start=P.find(p=>p.id==="michele")||P.find(p=>/^michele/i.test(p.name)&&/miori/i.test(p.name)); if(!start) return null;
  const centerIds=(X.peopleMeta&&X.peopleMeta.fanChart&&X.peopleMeta.fanChart.center&&X.peopleMeta.fanChart.center.ids)||["gibson","pearson","jamesyn","ellisyn"];
  const q=[[start]]; const seen=new Set([start.id]); while(q.length){ const path=q.shift(); const last=path[path.length-1]; if(centerIds.includes(last.id)) return {path,center:centerIds.map(i=>by[i]).filter(Boolean),all:P,kids};
    for(const c of kids[last.id]||[]) if(!seen.has(c.id)){ seen.add(c.id); q.push([...path,c]); } } return {path:[start],center:[],all:P,kids}; }
const yrs=p=>{ const b=p.birth&&p.birth.date?String(p.birth.date).slice(0,4):"", d=p.death&&p.death.date?String(p.death.date).slice(0,4):""; return b||d?`${b||"?"}${d?" to "+d:p.living?"":" to ?"}`:""; };
C.legacy=()=>{ const L=lineage(); if(!L) return ""; const chain=L.path.filter(p=>!L.center.includes(p)); const gens=L.path.length-1;
  let count=0; const seen=new Set(); const walk=id=>{ for(const c of L.kids[id]||[]) if(!seen.has(c.id)){ seen.add(c.id); count++; walk(c.id);} }; walk(L.path[0].id);
  return `${L.center.length?`<p class="rv">${gens} generations separate Michele from Steven and Emmalie's children at the center of the family tree. Here is the line, one parent to the next.</p>`:""}
  <div class="lineage rv">${chain.map((p,i)=>`${i?'<span class="arr" aria-hidden="true">→</span>':""}<a href="../#/person/${encodeURIComponent(p.id)}"><b>${esc(p.name.replace(/\s*"[^"]*"\s*/," "))}</b><small>${esc(yrs(p))}</small></a>`).join("")}${L.center.length?`<span class="arr" aria-hidden="true">→</span>${L.center.map(p=>`<a href="../#/person/${encodeURIComponent(p.id)}"><b>${esc(p.name.split(" ")[0])}</b><small>${esc(p.name)}</small></a>`).join("")}`:""}</div>
  <p class="rv credits" style="text-align:center;color:inherit;opacity:.8">${count} of Michele's descendants are recorded so far on <a href="../#/tree">the family tree</a>.</p>`; };
C.credits=()=>{ const cr=X.credits||{}; const f=X.media&&asArr(X.media.films)[0]; const used=new Set();
  const all=[...$$("#story .srcref a")].map(a=>a.textContent); all.forEach(i=>used.add(i)); asArr(X.specs&&X.specs.specs).forEach(r=>asArr(r.sources).forEach(i=>used.add(i))); asArr(X.timeline).forEach(e=>asArr(e.sources).forEach(i=>used.add(i))); if(f) asArr(f.sources).forEach(i=>used.add(i));
  (X.usedIds||new Set()).forEach(i=>used.add(i)); const srcs=[...used].map(i=>X.srcById[i]).filter(Boolean).sort((a,b)=>a.id.localeCompare(b.id,undefined,{numeric:true}));
  return `<h3 class="rv">Gallery</h3><p class="rv">Every image in this exhibit is a genuine historical photograph, print or record, except one present-day photo that is clearly marked. The manifest images are the real 1903 record of Michele\'s crossing; none of the photographs shows Michele himself or his exact voyage.</p>
   <div class="gallery collapsed rv" id="gal">${IMGS.map((im,i)=>{ const sm=asArr(im.files).slice().sort((a,b)=>a.width-b.width)[0]; return `<button data-lb="${i}" aria-label="Open ${esc(im.title)}" class="${/manifest/i.test(im.id)?"doc":""} ${sm.width/sm.height>3?"strip":""}"><span class="thumb"><img src="${esc(sm.webp||sm.jpg)}" alt="" loading="lazy" width="${sm.width}" height="${sm.height}"></span><span class="gcap"><b>${esc(im.title)}</b>${esc(im.date||"")}</span></button>`; }).join("")}</div>
   ${IMGS.length>8?`<p style="text-align:center;margin-top:1.4rem"><button class="btn" id="galMore">Show all ${IMGS.length} images</button></p>`:""}
   <h3 class="rv">Image credits</h3><div class="credits">${IMGS.map(im=>`<details><summary>${esc(im.title)}</summary><dl><dt>Date</dt><dd>${esc(im.date||"")}</dd><dt>Creator</dt><dd>${esc(im.creator||"")}</dd>${im.archiveId?`<dt>Archive ID</dt><dd>${esc(im.archiveId)}</dd>`:""}<dt>License</dt><dd>${im.licenseUrl?`<a href="${esc(im.licenseUrl)}" target="_blank" rel="noopener">${esc(im.license)}</a>`:esc(im.license||"")}${im.attribution?`<br>${esc(im.attribution)}`:""}</dd><dt>Source</dt><dd>${im.sourceUrl?`<a href="${esc(im.sourceUrl)}" target="_blank" rel="noopener">${esc(im.sourceUrl)}</a>`:""}${im.archiveUrl&&im.archiveUrl!==im.sourceUrl?`<br><a href="${esc(im.archiveUrl)}" target="_blank" rel="noopener">${esc(im.archiveUrl)}</a>`:""}</dd>${im.originalPixels?`<dt>Original size</dt><dd>${esc(asArr(im.originalPixels).join(" × "))} pixels; shown at its original proportions</dd>`:""}${im.verifyNote?`<dt>Note</dt><dd>${esc(im.verifyNote)}</dd>`:""}${im.processing?`<dt>Processing</dt><dd>${esc(im.processing)}</dd>`:""}</dl></details>`).join("")}
    ${f?`<details><summary>Film: ${esc(f.title)}</summary><dl><dt>Producer</dt><dd>${esc(f.producer)}</dd><dt>Date</dt><dd>${esc(f.date)}</dd><dt>Copyright</dt><dd>${esc(f.copyrightRegistration||"")}</dd><dt>Rights</dt><dd>${esc(f.rights||"")}</dd><dt>Library of Congress</dt><dd><a href="${esc(f.locPage)}" target="_blank" rel="noopener">${esc(f.locPage)}</a><br><a href="${esc(f.digitalId)}" target="_blank" rel="noopener">${esc(f.digitalId)}</a></dd></dl></details>`:""}</div>
   ${srcs.length?`<h3 class="rv">Sources</h3><div class="credits">${srcs.map(s=>`<p id="src-${esc(s.id)}"><b>${esc(s.id)}</b>. ${esc(s.title)} ${asArr(s.urls).map(u=>`<a href="${esc(u)}" target="_blank" rel="noopener">link</a>`).join(" ")}</p>`).join("")}</div>`:""}
   ${asArr(cr.gaps).length?`<h3 class="rv">Still searching for</h3><ul class="credits gaps">${cr.gaps.map(g=>`<li>${esc(g.replace(/\s*No placeholder image is supplied;.*$/i,"").replace(/ Use only if.*$/i,""))}</li>`).join("")}</ul>`:""}`; };

/* manifest: shows real image(s) from manifest/index.json once Family adds them */
const manifestPlaceholder=C.manifest;
const LEG={clear:"verified",faint:"family",ditto:"context",unclear:"inference",blank:"context"};
C.manifest=()=>{ const M=X.manifest; if(M&&asArr(M.columns).length){ const H=M.sheetHeader||{}, Rr=M.record||{};
  const legTag=l=>{ const k=String(l||"").split(/[ (]/)[0].toLowerCase(); return l?`<span class="leg leg-${esc(k)}" title="${esc((M.legibilityKey||{})[k]||"")}">${esc(l)}</span>`:""; };
  const hdr=[["Ship",H.ship],["Sailing from",H.sailingFrom],["Sailing date",H.sailingDate],["Arriving at",H.arrivingAt],["Arrival date",H.arrivalDate]].filter(x=>x[1]);
  return `<div class="transcription rv"><p class="eyebrow">${esc(M.title||"Transcription")}</p>
   <dl class="sheet">${hdr.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(v.value)}</dd></div>`).join("")}</dl>
   <div class="tablewrap"><table class="mtable"><caption>Line 30, column by column. Legibility: ${Object.entries(M.legibilityKey||{}).map(([k,v])=>`${legTag(k)} ${esc(v)}`).join(" ")}</caption><thead><tr><th>Col.</th><th>Printed heading</th><th>What it says</th><th>Legibility</th></tr></thead><tbody>
   ${M.columns.map(c=>`<tr><td>${esc(c.col)}</td><td>${esc(c.header)}</td><td><b>${c.value==null?"<em>not read</em>":esc(c.value)}</b>${c.note?`<small>${esc(c.note)}</small>`:""}</td><td>${legTag(c.legibility)}</td></tr>`).join("")}</tbody></table></div>
   ${asArr(M.neighbors).length?`<h3>The neighbors on the page</h3>${M.neighbors.map(n=>`<div class="neighbor"><b>Line ${esc(n.line)}: ${esc(n.name)}</b>${n.age?`, ${esc(n.age)}`:""}${n.lastResidence?`, from ${esc(n.lastResidence)}`:""}${n.finalDestination?`, bound for ${esc(n.finalDestination)}`:""}. ${n.previouslyInUS?`Earlier visits: ${esc(n.previouslyInUS)}. `:""}${n.marginNote?`Margin note: ${esc(n.marginNote)} `:""}${n.note?esc(n.note)+" ":""}${n.interpretation?`<span class="mark inference">Historical inference</span> ${esc(n.interpretation)}`:""}</div>`).join("")}`:""}
   ${M.otherTrentinoPassengersOnSheet?`<h3>Others from Trentino on the same sheet</h3><p class="credits">${esc(M.otherTrentinoPassengersOnSheet.note||"")}</p><ul class="credits">${asArr(M.otherTrentinoPassengersOnSheet.passengers).map(p=>`<li>Line ${esc(p.line)}: <b>${esc(p.name)}</b>${p.age?`, ${esc(p.age)}`:""}${p.lastResidence?`, from ${esc(p.lastResidence)}`:""}${p.finalDestination?`, to ${esc(p.finalDestination)}`:""}${p.note?`. ${esc(p.note)}`:""}</li>`).join("")}</ul>`:""}
   <p class="credits">${esc([Rr.collection,Rr.nara,Rr.sheet?"sheet "+Rr.sheet:"",Rr.credit,Rr.rights].filter(Boolean).join(". "))}. ${Rr.familySearchImage?`<a href="${esc(Rr.familySearchImage)}" target="_blank" rel="noopener">Original image on FamilySearch</a>`:""}${Rr.familySearchIndex?` · <a href="${esc(Rr.familySearchIndex)}" target="_blank" rel="noopener">Index entry</a>`:""}${Rr.transcribedBy?`. Transcribed by ${esc(Rr.transcribedBy)}.`:""} ${Rr.sourceId?srcLinks("("+Rr.sourceId+")"):""}</p></div>`; }
  const files=M?asArr(M.images||M.files).filter(f=>!/\.webp$/.test(typeof f==="string"?f:"")):[]; if(!files.length) return manifestPlaceholder();
  return files.map(f=>{ const src=typeof f==="string"?f:(f.file||f.src); const cap=typeof f==="object"?(f.caption||""):""; return `<figure class="fig rv"><a href="manifest/${esc(src)}" target="_blank" rel="noopener"><img src="manifest/${esc(src)}" alt="Passenger manifest page, SS La Bretagne, arriving New York, February 1903" loading="lazy"></a><figcaption><span class="mark verified">Documented</span> <b>Passenger manifest, SS La Bretagne.</b> ${esc(cap||M.caption||"")} ${esc(M.credit||"")}</figcaption></figure>`; }).join(""); };

/* ---------- editorial-driven build ---------- */
const SEC={hero:{n:"Prologue",eyebrow:"Prologue"},mori:{n:"Mori",eyebrow:"Chapter I"},"road-to-le-havre":{n:"Route",eyebrow:"Chapter II",cls:"dark"},ship:{n:"The ship",eyebrow:"Chapter III",cls:"alt"},crossing:{n:"Crossing",eyebrow:"Chapter IV"},arrival:{n:"Arrival",eyebrow:"Chapter V",cls:"alt"},manifest:{n:"Manifest",eyebrow:"The record"},onward:{n:"Texas",eyebrow:"Chapter VI",cls:"alt"},"quirino-to-james":{n:"James",eyebrow:"Chapter VII"},timeline:{n:"Timeline",eyebrow:"Chronology"},legacy:{n:"Legacy",eyebrow:"Legacy",cls:"dark"},sources:{n:"Credits",eyebrow:"Sources and credits"}};
function slot(type,arg){ type=type.toLowerCase(); arg=(arg||"").trim();
  if(type==="image"){ const im=IMGS.find(i=>i.id===arg); if(!im) return ""; const big=asArr(im.files).reduce((a,f)=>Math.max(a,f.width),0); const ar=im.aspectRatio||(im.files&&im.files[0]?im.files[0].width/im.files[0].height:1.3);
    if(ar>1.15&&big>=1500) return fig(im,{bleed:true}); if(ar<1) return `<div class="portrait">${fig(im,{sizes:"(max-width:600px) 100vw, 520px"})}</div>`; return fig(im); }
  if(type==="film") return C.film(arg); if(type==="compare") return C.refit(arg); if(type==="map") return C.road(arg); if(type==="specs") return C.ship(); if(type==="timeline") return C.timeline(); if(type==="manifest") return C.manifest();
  return ""; }
function renderBody(body){ const parts=body.split(/^\s*\{\{\s*([a-z]+)\s*:\s*([^}]*)\}\}\s*$/mi); let h="";
  for(let i=0;i<parts.length;i+=3){ const t=parts[i].trim(); if(t) h+=`<div class="wrap prose rv">${md(t)}</div>`; if(parts[i+1]){ const sh=slot(parts[i+1],parts[i+2]); const wide=/^(map|specs|compare|film|timeline|manifest)$/i.test(parts[i+1]); h+=wide?`<div class="wide">${sh}</div>`:(/class="fig rv bleed/.test(sh)?sh:`<div class="wrap">${sh}</div>`); } }
  return h; }
function build(){
  let E=X.editorial||""; let fm={}; const m=E.match(/^---\n([\s\S]*?)\n---\n/); if(m){ for(const l of m[1].split("\n")){ const mm=l.match(/^(\w+):\s*"?(.*?)"?\s*$/); if(mm) fm[mm[1]]=mm[2]; } E=E.slice(m[0].length); }
  E=E.replace(/<!--[\s\S]*?-->/g,"");
  X.fm=fm; if(fm.subtitle) $(".hero .sub").textContent=fm.subtitle;
  const chunks=E.split(/<a id="([^"]+)"><\/a>/); const out=[];
  for(let i=1;i<chunks.length;i+=2){ const id=chunks[i]; let body=chunks[i+1]||""; const S=SEC[id]||{n:id,eyebrow:""};
    let title=""; body=body.replace(/^\s*#{1,2}\s+(.+)$/m,(mm,t)=>{ title=t.trim(); return ""; });
    if(id==="hero"){ title=""; body=body.replace(new RegExp("\\{\\{\\s*image\\s*:\\s*"+(fm.hero_image||"la-bretagne-1900-1915")+"\\s*\\}\\}"),""); }
    let extra=""; if(id==="legacy") extra=`<div class="wide">${C.legacy()}</div>`; if(id==="sources") extra="__CREDITS__";
    out.push({id,html:`<section class="chapter ${S.cls||""}" id="${esc(id==="hero"?"prologue":id)}" data-nav="${esc(S.n)}"><div class="wrap">${S.eyebrow?`<p class="eyebrow rv">${esc(S.eyebrow)}</p>`:""}${title?`<h2 class="rv">${esc(title)}</h2>`:""}</div>${renderBody(body)}${extra}</section>`}); }
  if(!out.length){ out.push({id:"fallback",html:["road","ship","refit","crossing","film","manifest","timeline","legacy"].map(k=>`<section class="chapter"><div class="wide">${C[k]()}</div></section>`).join("")+"__CREDITS__"}); }
  let html=out.map(o=>o.html).join(""); X.usedIds=new Set([...html.matchAll(/href="#src-([^"]+)"/g)].map(m=>m[1]));
  if(!html.includes("__CREDITS__")) html+=`<section class="chapter" id="sources" data-nav="Credits"><div class="wrap"><h2>Sources and credits</h2></div>__CREDITS__</section>`;
  html=html.replace("__CREDITS__",`<div class="wide" id="credits">${C.credits()}</div>`);
  $("#story").innerHTML=html;
}

/* ---------- route map ---------- */
async function drawRoute(){ const svg=d3.select("#route"); if(svg.empty()) return; const W=1000,H=560;
  const land=await J("vendor/land-50m.json"); const P=X.placesAll||{}; const pl=asArr(P.places); const R=P.michele1903Route||{}; const get=id=>pl.find(p=>p.id===id);
  const order=asArr(R.order).map(get).filter(Boolean); if(!order.length) return;
  const proj=d3.geoConicConformal().rotate([30,0]).center([0,46]).parallels([35,55]).fitExtent([[40,30],[W-40,H-30]],{type:"MultiPoint",coordinates:[[-80,38],[17,46],[-30,59],[-30,33]]});
  const path=d3.geoPath(proj);
  svg.append("path").attr("class","grat").attr("d",path(d3.geoGraticule().step([10,10])()));
  if(land&&window.topojson) svg.append("path").attr("class","land").attr("d",path(topojson.feature(land,land.objects.land)));
  svg.append("text").attr("class","sea-label").attr("x",proj([-38,42])[0]).attr("y",proj([-38,42])[1]).attr("text-anchor","middle").text("ATLANTIC OCEAN");
  const legs=asArr(R.legs).length?R.legs:order.slice(1).map((p,i)=>({from:order[i].id,to:p.id,status:"inference"}));
  const coord=p=>[+(p.lon??p.lng),+p.lat]; const gl=svg.append("g");
  const drawn=[];
  for(const L of legs){ const a=get(L.from),b=get(L.to),v=L.via&&get(L.via); if(!a||!b) continue; const coords=[coord(a)].concat(v?[coord(v)]:[],[coord(b)]); const sea=/sea|ocean|ship|steam/i.test(L.mode||"")||L.to==="ellis-island";
    const el=gl.append("path").attr("class",sea?"leg-ocean":"leg-land").attr("d",path({type:"LineString",coordinates:coords})); el.append("title").text(`${a.name.replace(/\s*\(.*\)/,"")} to ${b.name.replace(/\s*\(.*\)/,"")}: ${L.mode||""} (${L.status||""})`); drawn.push({el,sea,L}); }
  const label=new Set(["mori","basel","paris","le-havre","ellis-island","innsbruck"]);
  const cities=svg.append("g").selectAll("g").data(order).enter().append("g").attr("class","city").attr("transform",d=>`translate(${proj(coord(d))})`);
  cities.append("circle").attr("r",d=>label.has(d.id)?5:3);
  const OFF={"le-havre":[-14,-30,"end"],paris:[-6,38,"end"],basel:[2,46,"middle"],innsbruck:[-6,-40,"middle"],mori:[36,32,"start"],"ellis-island":[8,20,"start"]};
  const lab=cities.filter(d=>label.has(d.id)); lab.filter(d=>d.id!=="ellis-island").append("line").attr("class","leader").attr("x1",0).attr("y1",0).attr("x2",d=>(OFF[d.id]||[8,-8])[0]*.82).attr("y2",d=>(OFF[d.id]||[8,-8])[1]*.72);
  lab.append("text").attr("x",d=>(OFF[d.id]||[8,-8])[0]).attr("y",d=>(OFF[d.id]||[8,-8])[1]+4).attr("text-anchor",d=>(OFF[d.id]||[0,0,"start"])[2]).text(d=>d.id==="ellis-island"?"New York (Ellis Island)":d.name.replace(/\s*\(.*\)/,"").split(",")[0]);
  const ocean=drawn.find(d=>d.sea); const ship=svg.append("g").attr("opacity",0); ship.append("path").attr("class","ship").attr("d","M-9,-2 L9,-2 L6,4 L-6,4 Z M-3,-7 L-3,-2 M2,-8 L2,-2").attr("stroke","#f4efe6").attr("stroke-width",1.6);
  // animate when visible
  const run=()=>{ drawn.forEach(({el,sea},i)=>{ const len=el.node().getTotalLength(); if(sea){ el.attr("stroke-dasharray",`${len} ${len}`).attr("stroke-dashoffset",len).transition().delay(1400).duration(3800).ease(d3.easeCubicInOut).attr("stroke-dashoffset",0); }
      else el.attr("opacity",0).transition().delay(i*220).duration(600).attr("opacity",1); });
    if(ocean){ const n=ocean.el.node(), len=n.getTotalLength(); ship.transition().delay(1400).duration(3800).ease(d3.easeCubicInOut).attr("opacity",1).attrTween("transform",()=>t=>{ const p=n.getPointAtLength(t*len); return `translate(${p.x},${p.y-6})`; }); } };
  if(matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  drawn.forEach(({el,sea})=>{ if(sea){ const len=el.node().getTotalLength(); el.attr("stroke-dasharray",`${len} ${len}`).attr("stroke-dashoffset",len);} else el.attr("opacity",0); });
  const io=new IntersectionObserver(es=>{ if(es.some(e=>e.isIntersecting)){ io.disconnect(); run(); } },{threshold:.35}); io.observe(svg.node());
  // facts
  const tl=asArr(X.timeline); const dep=tl.find(e=>/^1903-01/.test(e.date)), arr=tl.find(e=>/^1903-02/.test(e.date));
  const lh=get("le-havre"), ny=get("ellis-island"); const km=lh&&ny?Math.round(d3.geoDistance(coord(lh),coord(ny))*6371/100)*100:null;
  const SH=X.manifest&&X.manifest.sheetHeader; const dD=SH&&SH.sailingDate?SH.sailingDate.value:null, aD=SH&&SH.arrivalDate?SH.arrivalDate.value:null; const days=dD&&aD?Math.round((new Date(aD)-new Date(dD))/864e5):null;
  $("#routeFacts").innerHTML=[dD?["Departed Le Havre (manifest)",dD]:(dep&&[/inference/i.test(dep.status)?"Likely departure (inference)":"Departed Le Havre",fmtDate(dep.date)]),aD?["Arrived New York (manifest)",aD]:(arr&&["Arrival at New York (record)",fmtDate(arr.date)]),days&&days>0&&["Crossing",`${days} days`],["Ship","La Bretagne, French Line"],km&&["Le Havre to New York, straight line",`About ${km.toLocaleString()} km (${Math.round(km*0.621371/100)*100} mi)`]].filter(Boolean).map(([a,b])=>`<div><small>${esc(a)}</small><b>${esc(b)}</b></div>`).join(""); }

/* ---------- lightbox ---------- */
let LBi=0; const lb=()=>$("#lightbox");
function openLB(i){ LBi=(i+IMGS.length)%IMGS.length; const im=IMGS[LBi]; const d=lb();
  d.querySelector(".lb-img").innerHTML=pic(im,{sizes:"100vw"}); d.querySelector("figcaption").innerHTML=`${isModern(im)?'<span class="flag">Present-day photo, not archival</span>':""}<b>${esc(im.title)}.</b> ${esc(im.caption||"")} ${credit(im)} <span class="credit">${LBi+1} of ${IMGS.length}</span>`;
  if(!d.open) d.showModal(); }
function wireLB(){ document.addEventListener("click",e=>{ const b=e.target.closest("[data-lb]"); if(b){ e.preventDefault(); openLB(+b.dataset.lb); } });
  const d=lb(); d.querySelector(".lb-close").onclick=()=>d.close(); d.querySelector(".lb-prev").onclick=()=>openLB(LBi-1); d.querySelector(".lb-next").onclick=()=>openLB(LBi+1);
  d.addEventListener("click",e=>{ if(e.target===d||e.target.classList.contains("lb-img")) d.close(); });
  d.addEventListener("keydown",e=>{ if(e.key==="ArrowRight") openLB(LBi+1); if(e.key==="ArrowLeft") openLB(LBi-1); }); }

/* ---------- init ---------- */
async function init(){
  const [cr,sp,tl,me,ed,pa,so,pe,mf]=await Promise.all([J("data/credits.json"),J("data/specs.json"),J("data/timeline.json"),J("data/media.json"),T("data/editorial.md"),J("../data/places.json"),J("../data/sources.json"),J("../data/people.json"),J("manifest/index.json")]);
  X.credits=cr; X.specs=sp; X.timeline=tl?(Array.isArray(tl)?tl:tl.events):[]; X.media=me; X.editorial=ed; X.placesAll=pa; X.peopleMeta=pe; X.people=pe?(Array.isArray(pe)?pe:pe.people):null; X.manifest=mf;
  X.srcById={}; for(const s of asArr(so&&(so.sources||so))) X.srcById[s.id]=s;
  IMGS=asArr(cr&&cr.images);
  const hero=IMGS.find(i=>(i.role||i.section)==="hero");
  if(hero){ const hf=asArr(hero.files).slice().sort((a,b)=>b.width-a.width)[0]; if(hf) document.documentElement.style.setProperty("--hr",(hf.height/hf.width).toFixed(4)); const sm=asArr(hero.files).slice().sort((a,b)=>a.width-b.width)[0]; $("#heroFig").innerHTML=(sm?`<img class="hero-bg" src="${esc(sm.webp||sm.jpg)}" alt="" aria-hidden="true">`:"")+pic(hero,{eager:true,sizes:"100vw",cls:"hero-img"}); $("#heroCap").innerHTML=`<b>${esc(hero.title)}.</b> ${esc(hero.caption||"")} ${credit(hero)}`; }
  build(); drawRoute(); wireLB();
  // toc + scroll effects
  const secs=$$("#story section[data-nav]"); $("#toc").innerHTML=secs.map(s=>`<a href="#${s.id}">${esc(s.dataset.nav)}</a>`).join("");
  const RM=matchMedia("(prefers-reduced-motion: reduce)").matches; const showAll=els=>els.forEach(e=>e.classList.add("in"));
  if(RM||!("IntersectionObserver" in window)) showAll($$(".rv")); else { const vh=innerHeight; $$(".rv").forEach(e=>{ const r=e.getBoundingClientRect(); if(r.top<vh*1.25&&r.bottom>-100) e.classList.add("in"); });
    const io=new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting){ e.target.classList.add("in"); io.unobserve(e.target);} }),{rootMargin:"0px 0px 30% 0px",threshold:0}); $$(".rv:not(.in)").forEach(el=>io.observe(el)); }
  const jump=(id,smooth)=>{ const t=document.getElementById(id); if(!t) return; showAll($$(".rv",t)); const sec=t.closest("section"); if(sec) showAll($$(".rv",sec)); t.scrollIntoView({behavior:smooth&&!RM?"smooth":"auto",block:"start"}); [500,1200].forEach(ms=>setTimeout(()=>{ const top=t.getBoundingClientRect().top, want=parseFloat(getComputedStyle(t).scrollMarginTop)||0; if(Math.abs(top-want)>6&&Math.abs(top)<innerHeight*3) t.scrollIntoView({behavior:"auto",block:"start"}); },ms)); };
  document.addEventListener("click",e=>{ const a=e.target.closest('a[href^="#"]'); if(!a||a.getAttribute("href").length<2) return; const id=decodeURIComponent(a.getAttribute("href").slice(1)); if(!document.getElementById(id)) return; e.preventDefault(); history.pushState(null,"","#"+id); jump(id,true); });
  addEventListener("hashchange",()=>jump(decodeURIComponent(location.hash.slice(1)),false));
  const setVW=()=>document.documentElement.style.setProperty("--vw",document.documentElement.clientWidth+"px"); setVW(); addEventListener("resize",setVW);
  $$(".cmp input").forEach(r=>{ const c=r.closest(".cmp"); const up=()=>{ c.style.setProperty("--x",r.value+"%"); r.setAttribute("aria-valuetext",r.value+" percent before"); }; r.addEventListener("input",up); up(); });
  const nav=new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting){ $$("#toc a").forEach(a=>{ const on=a.getAttribute("href")==="#"+e.target.id; a.classList.toggle("on",on); if(on){ a.setAttribute("aria-current","true"); const tc=$("#toc"); if(tc.scrollWidth>tc.clientWidth) tc.scrollTo({left:a.offsetLeft-tc.clientWidth/2+a.offsetWidth/2,behavior:"auto"}); } else a.removeAttribute("aria-current"); }); } }),{rootMargin:"-45% 0px -50% 0px"}); secs.forEach(s=>nav.observe(s));
  const onScroll=()=>{ const h=document.documentElement; $("#prog").style.width=(100*h.scrollTop/Math.max(1,h.scrollHeight-h.clientHeight))+"%"; $(".bar").classList.toggle("solid",h.scrollTop>window.innerHeight*0.5); }; addEventListener("scroll",onScroll,{passive:true}); onScroll();
  $$(".tl-filter button").forEach(b=>b.onclick=()=>{ $$(".tl-filter button").forEach(x=>x.classList.toggle("on",x===b)); $$("#xtl .xtl-item").forEach(it=>it.style.display=b.dataset.f==="all"||it.dataset.s===b.dataset.f?"":"none"); });
  const more=$("#galMore"); if(more) more.onclick=()=>{ $("#gal").classList.remove("collapsed"); more.remove(); };
  if(location.hash) setTimeout(()=>jump(decodeURIComponent(location.hash.slice(1)),false),60);
}
init();
})();
