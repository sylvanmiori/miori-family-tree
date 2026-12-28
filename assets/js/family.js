/* Family tree view (#/family/<person id>).
   An hourglass centered on one person: their parents and grandparents above, brothers and sisters beside them,
   children below, and aunts, uncles and cousins hanging under their own parents. The father's relatives fan out
   to the left and the mother's to the right, so no line ever crosses another family.
   Uses the helpers app.js shares on window.MFT, so it must load right after app.js. */
(()=>{
"use strict";
if(!window.MFT) return;
const {D,V,store,esc,life,toKids,portraitOf,faceOf,thumbAttrs,sortChildrenList,BR,BRCOL,setTitle,emptyState,$,$$}=window.MFT;
const W=220,H=112,CG=16,SG=26,VG=60,RH=H+VG,PAD=60,MAXROW=2,DUR=420;
const UPS=[[1,"Parents"],[2,"Grandparents"],[3,"Great-grandparents"]];
let up=Math.min(3,Math.max(1,+store.get("ftUp",2)||2));

/* ---------- layout ---------- */
let placed, peds;
const newF=()=>({items:[],fams:[],couples:[]});
function add(F,p,row){ placed.add(p.id); const it={p,row,x:0}; F.items.push(it); return it; }
function merge(a,b){ a.items.push(...b.items); a.fams.push(...b.fams); a.couples.push(...b.couples); return a; }
function shift(F,d){ if(d) for(const i of F.items) i.x+=d; }
function contour(F){ const L={},R={}; for(const i of F.items){ if(!(i.row in L)||i.x<L[i.row]) L[i.row]=i.x; if(!(i.row in R)||i.x+W>R[i.row]) R[i.row]=i.x+W; } return {L,R}; }
/* how far B must move right so that, in every row both use, it starts at least `gap` after A ends */
function need(A,B,gap,gapAt){ const a=contour(A),b=contour(B); let d=-Infinity; for(const r in b.L) if(r in a.R) d=Math.max(d,a.R[r]+(gapAt&&gapAt.row==r?gapAt.gap:gap)-b.L[r]); return d; }
function packAll(fs){ let acc=null; for(const f of fs){ if(!acc){ acc=f; continue; } const d=need(acc,f,SG); shift(f,d===-Infinity?0:d); merge(acc,f); } return acc||newF(); }

/* a person with their spouses, and (when allowed) their descendants down to MAXROW */
function down(p,row,allow){
  const F=newF(); const me=add(F,p,row);
  const unit=[me,...p.spouses.filter(s=>!placed.has(s.id)).map(s=>add(F,s,row))];
  unit.forEach((it,i)=>it.x=i*(W+CG));
  for(let i=1;i<unit.length;i++) F.couples.push([unit[i-1],unit[i]]);
  if(!allow||row+1>MAXROW) return F;
  const kids=p.children.filter(c=>!placed.has(c.id)); if(!kids.length) return F;
  const subs=kids.map(c=>down(c,row+1,true)); const kidItems=subs.map(s=>s.items[0]);
  const C=packAll(subs);
  const cc=(kidItems[0].x+kidItems[kidItems.length-1].x+W)/2, uw=unit.length*W+(unit.length-1)*CG;
  unit.forEach((it,i)=>it.x=cc-uw/2+i*(W+CG));
  merge(F,C);
  const groups=new Map();
  for(const k of kidItems){ const other=k.p.father===p?k.p.mother:k.p.mother===p?k.p.father:null; const oi=other&&unit.find(u=>u.p===other); const key=oi?oi.p.id:"";
    if(!groups.has(key)) groups.set(key,{parents:oi?[me,oi]:[me],kids:[]}); groups.get(key).kids.push(k); }
  F.fams.push(...[...groups.values()].map((g,i)=>({...g,lift:i})));
  return F;
}
/* adds X's parents above X, X's brothers and sisters beside X, and (recursively) the parents' own families.
   side "L": X is a husband, so his family goes left and X sits at its right edge; "R" is the mirror image.
   allow=false hides brothers and sisters on the inner side of a marriage, where they would sit between the two
   families; a tab on the parents' card shows they are there, and tapping that person brings them into view. */
function block(X,r,DX,side,allow){
  const f=X.father&&!placed.has(X.father.id)?X.father:null, m=X.mother&&!placed.has(X.mother.id)?X.mother:null;
  if(r<=0||(!f&&!m)) return DX;
  const xi=DX.items.find(i=>i.p===X), row=xi.row;
  const S=newF(); const fi=f?add(S,f,row-1):null, mi=m?add(S,m,row-1):null;
  const sibs=allow?[...new Set([...(f?f.children:[]),...(m?m.children:[])])].filter(s=>s!==X&&!placed.has(s.id)):[];
  /* half brothers and sisters stand on the side of the parent they share, and hang from that parent alone */
  const both=s=>!f||!m||s===X||(s.father===f&&s.mother===m), byDad=s=>!both(s)&&s.father===f, byMom=s=>!both(s)&&s.father!==f;
  const row3=list=>{ const l=sortChildrenList(list); return [...l.filter(byDad),...l.filter(both),...l.filter(byMom)]; };
  const order=side==="L"?[...row3(sibs),X]:side==="R"?[X,...row3(sibs)]:row3([...sibs,X]);
  const subs=order.map(s=>s===X?DX:down(s,row,true));
  const kidItems=subs.map(s=>s===DX?xi:s.items[0]);
  const M=packAll(subs);
  const c0=Math.min(...kidItems.map(k=>k.x)), c1=Math.max(...kidItems.map(k=>k.x))+W, cc=(c0+c1)/2;
  const FB=fi?(()=>{ const B=newF(); B.items.push(fi); return block(f,r-1,B,"L",allow&&side!=="R"); })():null;
  const MB=mi?(()=>{ const B=newF(); B.items.push(mi); return block(m,r-1,B,"R",allow&&side!=="L"); })():null;
  if(FB&&MB){ shift(FB,cc-CG/2-W-fi.x); shift(MB,cc+CG/2-mi.x); }
  else if(FB) shift(FB,cc-W/2-fi.x); else shift(MB,cc-W/2-mi.x);
  if(FB){ const d=need(FB,M,SG); if(d>0) shift(FB,-d); merge(M,FB); }
  if(MB){ const d=need(M,MB,SG,FB?{row:row-1,gap:CG}:null); if(d>0) shift(MB,d); merge(M,MB); }
  if(fi&&mi) M.couples.push([fi,mi]);
  M.fams.push({parents:[fi,mi].filter(Boolean),kids:kidItems.filter(k=>both(k.p))},{parents:[fi],kids:kidItems.filter(k=>byDad(k.p)),lift:1},{parents:[mi],kids:kidItems.filter(k=>byMom(k.p)),lift:2}); peds.push({fi,mi,kids:kidItems,child:xi,row:row-1});
  return M;
}
/* Packing can push a parent far from their spouse when one side has many cousins. Pull each pair of direct
   parents back together, centered over their children but always above the direct-line child, lowest
   generation first, without moving anyone else. */
function relax(F){
  const byRow=new Map(); for(const i of F.items){ if(!byRow.has(i.row)) byRow.set(i.row,[]); byRow.get(i.row).push(i); }
  const rows=[...new Set(peds.map(p=>p.row))].sort((a,b)=>b-a);
  for(const row of rows){
    const cs=peds.filter(p=>p.row===row), mine=new Set(cs.flatMap(c=>[c.fi,c.mi].filter(Boolean)));
    const others=(byRow.get(row)||[]).filter(i=>!mine.has(i));
    for(const c of cs){ c.a=c.fi||c.mi; c.b=c.mi||c.fi; c.span=c.fi&&c.mi?2*W+CG:W;
      let lo=-Infinity, hi=Infinity; for(const i of others){ if(i.x<c.a.x) lo=Math.max(lo,i.x+W+SG); else if(i.x>c.b.x) hi=Math.min(hi,i.x-SG); }
      const k0=Math.min(...c.kids.map(k=>k.x)), k1=Math.max(...c.kids.map(k=>k.x))+W, xc=c.child.x+W/2;
      let x=Math.min(Math.max((k0+k1)/2-c.span/2,xc-c.span+W/2),xc-W/2); /* keep the direct-line child under one of the parents */
      if(lo+c.span>hi){ lo=hi=x=c.a.x; hi+=c.span; } else x=Math.min(Math.max(x,lo),hi-c.span);
      c.x=x; c.lo=lo; c.hi=hi; }
    /* neighbouring parent pairs share any overlap evenly */
    cs.sort((a,b)=>a.x-b.x);
    for(let pass=0;pass<80;pass++) for(let n=1;n<cs.length;n++){ const A=cs[n-1],B=cs[n]; const o=A.x+A.span+SG-B.x; if(o<=0) continue;
      let l=Math.min(o/2,A.x-A.lo), r=Math.min(o-l,B.hi-B.x-B.span); l=Math.min(o-r,A.x-A.lo); A.x-=l; B.x+=r; }
    for(const c of cs){ c.a.x=c.x; if(c.fi&&c.mi) c.b.x=c.x+W+CG; }
  }
  return F;
}
function layout(focus){ placed=new Set(); peds=[]; return relax(block(focus,up,down(focus,0,true),null,true)); }

/* ---------- drawing ---------- */
let S=null; /* live view state */
const nameOf=p=>p.name.replace(/"([^"]+)"/g,"“$1”");
const colorOf=p=>BRCOL[p.branch]||(D.kids.includes(p)||p===D.father||p===D.mother?BRCOL.center:BRCOL.other);
const initials=p=>(p.name.replace(/\([^)]*\)|"[^"]*"/g," ").trim().split(/\s+/).filter(w=>/^[A-Za-z]/.test(w)&&!/^(Jr|Sr|II|III)\.?$/.test(w)).map(w=>w[0]).filter((c,i,a)=>i===0||i===a.length-1).join("")||"?").toUpperCase();
function cardHTML(p){ const th=portraitOf(p), face=!th&&faceOf(p); const rel=toKids(p), yrs=p.living?"Living":life(p);
  const ini=hide=>`<span class="ft-ini" aria-hidden="true"${hide?" hidden":""}>${esc(initials(p))}</span>`;
  return `${th?`<img class="ft-th" ${thumbAttrs(th)} alt="" loading="lazy" decoding="async">`:face?`<img class="ft-th" src="${esc(face)}" alt="" loading="lazy" decoding="async" onerror="this.nextElementSibling.hidden=false;this.remove()">${ini(true)}`:ini(false)}<span class="ft-txt"><span class="ft-name${p.name.length>40?" long":""}">${esc(nameOf(p))}</span>${yrs?`<span class="ft-yrs">${esc(yrs)}</span>`:""}${rel?`<span class="ft-rel">${esc(rel)}</span>`:""}</span>`; }
function makeCard(p){ const b=document.createElement("button"); b.type="button"; b.className="ft-card"+(p.confidence==="probable"||p.confidence==="unproven"?" unc":""); b.dataset.id=p.id; b.style.setProperty("--bc",colorOf(p)); b.innerHTML=cardHTML(p); b.dataset.who=p.id; return b; }

function draw(focus,animate){
  const F=layout(focus); const shown=new Set(F.items.map(i=>i.p.id));
  let minX=Infinity,maxX=-Infinity,minR=Infinity,maxR=-Infinity;
  for(const i of F.items){ minX=Math.min(minX,i.x); maxX=Math.max(maxX,i.x+W); minR=Math.min(minR,i.row); maxR=Math.max(maxR,i.row); }
  for(const i of F.items){ i.px=i.x-minX+PAD; i.py=(i.row-minR)*RH+PAD; }
  const bw=maxX-minX+2*PAD, bh=(maxR-minR)*RH+H+2*PAD;
  /* direct line: the focus, their ancestors and descendants */
  const direct=new Set([focus.id]); const upw=p=>{ for(const q of p.parents) if(!direct.has(q.id)){ direct.add(q.id); upw(q); } }; const dnw=p=>{ for(const c of p.children) if(!direct.has(c.id)){ direct.add(c.id); dnw(c); } }; upw(focus); dnw(focus);
  /* cards: reuse by id so they glide to their new places */
  const seen=new Set(); const frag=document.createDocumentFragment();
  for(const it of F.items){ const p=it.p; seen.add(p.id); let el=S.cards.get(p.id); const fresh=!el;
    if(fresh){ el=makeCard(p); S.cards.set(p.id,el); if(animate) el.classList.add("ft-new"); }
    el.classList.remove("ft-gone"); el.style.transform=`translate(${it.px}px,${it.py}px)`;
    el.classList.toggle("focus",p===focus); el.classList.toggle("direct",direct.has(p.id)&&p!==focus);
    el.classList.toggle("more-up",p.parents.some(q=>!shown.has(q.id))); el.classList.toggle("more-down",p.children.some(c=>!shown.has(c.id)));
    el.setAttribute("aria-label",p===focus?`${p.name}, in the middle. Open their page.`:`${p.name}${life(p)?", "+life(p):""}. Put them in the middle.`);
    if(fresh) frag.appendChild(el); }
  S.stage.appendChild(frag);
  if(animate) requestAnimationFrame(()=>requestAnimationFrame(()=>S.stage.querySelectorAll(".ft-new").forEach(e=>e.classList.remove("ft-new"))));
  for(const [id,el] of S.cards) if(!seen.has(id)){ S.cards.delete(id); if(animate){ el.classList.add("ft-gone"); setTimeout(()=>el.remove(),DUR); } else el.remove(); }
  /* lines */
  const n=v=>Math.round(v*10)/10; let dl="",dh="";
  const seg=(hl,s)=>{ if(hl) dh+=s; else dl+=s; };
  for(const [a0,b0] of F.couples){ const [a,b]=a0.px<b0.px?[a0,b0]:[b0,a0]; seg(direct.has(a.p.id)&&direct.has(b.p.id),`M${n(a.px+W)} ${n(a.py+H/2)}H${n(b.px)}`); }
  for(const f of F.fams){ if(!f.kids.length) continue; const ps=[...f.parents].sort((a,b)=>a.px-b.px), py=ps[0].py, by=py+H+VG/2-10*Math.min(f.lift||0,2); /* a second marriage or a half brother gets a bar of its own, a little higher */
    const kx=f.kids.map(k=>k.px+W/2), cc=(Math.min(...kx)+Math.max(...kx))/2;
    let dx,dy; if(ps.length===2){ const aR=ps[0].px+W,bL=ps[1].px; dx=bL-aR>24?Math.min(bL-10,Math.max(aR+10,cc)):(aR+bL)/2; dy=py+H/2; } else { dx=ps[0].px+W/2; dy=py+H; }
    const pd=ps.every(q=>direct.has(q.p.id)), lo=Math.min(dx,...kx), hi=Math.max(dx,...kx);
    seg(false,`M${n(dx)} ${n(dy)}V${n(by)}M${n(lo)} ${n(by)}H${n(hi)}`);
    for(const k of f.kids){ const x=k.px+W/2; seg(false,`M${n(x)} ${n(by)}V${n(k.py)}`); if(pd&&direct.has(k.p.id)) seg(true,`M${n(dx)} ${n(dy)}V${n(by)}H${n(x)}V${n(k.py)}`); } }
  const setLines=()=>{ S.svg.setAttribute("width",bw); S.svg.setAttribute("height",bh); S.svg.style.width=bw+"px"; S.svg.style.height=bh+"px"; S.stage.style.width=bw+"px"; S.stage.style.height=bh+"px"; S.pl.setAttribute("d",dl); S.ph.setAttribute("d",dh); S.svg.classList.remove("fading"); };
  clearTimeout(S.lineT); if(animate){ S.svg.classList.add("fading"); S.lineT=setTimeout(setLines,DUR-60); } else setLines();
  /* the open-page link travels with the focus card */
  const fi=F.items.find(i=>i.p===focus); S.open.href=`#/person/${encodeURIComponent(focus.id)}`; S.open.style.transform=`translate(${fi.px}px,${fi.py+H+5}px)`; S.open.innerHTML=`<span>Read ${esc(focus.nickname||focus.given||focus.name.split(" ")[0])}'s story →</span>`;
  S.zoom.translateExtent([[-600,-450],[bw+600,bh+450]]); /* so the family can never be scrolled out of sight */
  S.box={w:bw,h:bh}; S.focusPt={x:fi.px+W/2,y:fi.py+H/2}; S.focus=focus;
  const cap=$("#ftCap"); if(cap) cap.textContent=`${F.items.length} relatives shown`;
  setTitle(focus.name);
}

/* ---------- camera ---------- */
const small=()=>S.view.clientWidth<640;
function centerOn(pt,k,ms){ const vw=S.view.clientWidth, vh=S.view.clientHeight; const ty=S.box.h*k<=vh*0.94?(vh-S.box.h*k)/2:vh*(small()?0.42:0.45)-pt.y*k; const t=d3.zoomIdentity.translate(vw/2-pt.x*k,ty).scale(k);
  const sel=d3.select(S.view); if(ms) sel.transition().duration(ms).ease(d3.easeCubicInOut).call(S.zoom.transform,t); else sel.call(S.zoom.transform,t); }
function fitK(){ const vw=S.view.clientWidth, vh=S.view.clientHeight; return Math.min(1.1,Math.max(0.12,Math.min(vw/S.box.w,(vh-(small()?230:170))/S.box.h)*0.96)); }
function fit(ms){ const k=fitK(); const vw=S.view.clientWidth, vh=S.view.clientHeight; const t=d3.zoomIdentity.translate((vw-S.box.w*k)/2,(vh-S.box.h*k)/2).scale(k); const sel=d3.select(S.view); (ms?sel.transition().duration(ms).ease(d3.easeCubicInOut):sel).call(S.zoom.transform,t); }
function startK(){ const fk=fitK(); if(small()) return Math.max(fk,0.72); return fk>=0.68?fk:0.8; }

function focusOn(p,push){ if(!p||!S) return; if(p===S.focus){ return; } const k=S.k||startK();
  if(push) history.pushState(null,"",`#/family/${encodeURIComponent(p.id)}`);
  draw(p,true); centerOn(S.focusPt,k,DUR); }

function defaultFocus(){ return D.kids[0]||D.father||D.people[0]; }

V.family=(id)=>{ setTitle("Family Tree"); if(!D.people.length) return `<h1>Family Tree</h1>${emptyState()}`;
  const names=D.people.map(p=>`<option value="${esc(p.name)}">${esc(life(p)||"")}</option>`).join("");
  return `<h1 class="sr-only">Steven and Emmalie's family, with aunts, uncles and cousins</h1>
  <div class="ft-view" id="ftView" aria-label="Family tree"><div class="ft-stage" id="ftStage"><svg class="ft-lines" aria-hidden="true"><path class="l"/><path class="hl"/></svg><a class="ft-open" id="ftOpen" href="#/people"></a></div></div>
  <div class="pill canvas-left"><a href="#/tree">Fan</a><a href="#/family" class="on" aria-current="page">Cousins</a><button type="button" id="ftKey" aria-expanded="false" aria-controls="ftKeyBox">Options</button></div>
  <div class="popover key-box" id="ftKeyBox" hidden>
    <p class="key-title">Show</p>
    <div class="seg ft-gen" role="group" aria-label="Generations shown above">${UPS.map(([n,l])=>`<button type="button" data-up="${n}" class="${n===up?"on":""}" aria-pressed="${n===up}">${l}</button>`).join("")}</div>
    <input class="ft-find" id="ftFind" type="search" list="ftNames" placeholder="Put someone in the middle" aria-label="Find a relative and put them in the middle" autocomplete="off"><datalist id="ftNames">${names}</datalist>
    ${["miori","swindler","patterson","thomas"].map(b=>`<p class="key-row"><i style="background:${BRCOL[b]}"></i>${BR[b]}</p>`).join("")}
    <p>Tap anyone to put them in the middle. Tap the person in the middle to read their story. Green lines run straight up and down the family. A dashed card means we are less sure. A small tab means there are more relatives that way.</p>
    <p id="ftCap" aria-live="polite"></p>
  </div>
  <div class="pill canvas-right"><button type="button" id="ftOut" aria-label="Zoom out">−</button><button type="button" id="ftIn" aria-label="Zoom in">+</button><button type="button" id="ftFit" title="Show the whole tree">Fit</button><button type="button" id="ftHome" title="Back to Steven and Emmalie's children">Home</button></div>`; };

V.familyAfter=(id)=>{ const view=$("#ftView"); if(!view) return;
  const stage=$("#ftStage"), svg=stage.querySelector("svg");
  S={view,stage,svg,pl:svg.querySelector(".l"),ph:svg.querySelector(".hl"),open:$("#ftOpen"),cards:new Map(),k:null};
  const zoom=d3.zoom().scaleExtent([0.12,2.2]).filter(e=>(e.type==="wheel"?e.ctrlKey:!e.ctrlKey)&&!e.button&&!(e.target.closest&&e.target.closest(".ft-ctrl"))).on("zoom",e=>{ const t=e.transform; S.k=t.k; stage.style.transform=`translate(${t.x}px,${t.y}px) scale(${t.k})`; });
  S.zoom=zoom; d3.select(view).call(zoom).on("dblclick.zoom",null);
  /* two-finger scroll moves around the tree; pinch (which browsers report as ctrl + wheel) zooms */
  view.addEventListener("wheel",e=>{ if(e.ctrlKey) return; e.preventDefault(); const m=e.deltaMode===1?16:e.deltaMode===2?view.clientHeight:1; d3.select(view).call(zoom.translateBy,-e.deltaX*m/S.k,-e.deltaY*m/S.k); },{passive:false});
  stage.addEventListener("click",e=>{ const c=e.target.closest(".ft-card"); if(!c) return; const p=D.byId.get(c.dataset.id); if(!p) return; if(p===S.focus) location.hash=`#/person/${encodeURIComponent(p.id)}`; else focusOn(p,true); });
  $$("[data-up]").forEach(b=>b.onclick=()=>{ up=+b.dataset.up; store.set("ftUp",up); $$("[data-up]").forEach(x=>{ const on=+x.dataset.up===up; x.classList.toggle("on",on); x.setAttribute("aria-pressed",on); }); const k=S.k; draw(S.focus,true); centerOn(S.focusPt,k,DUR); });
  $("#ftHome").onclick=()=>{ const p=defaultFocus(); if(p===S.focus) centerOn(S.focusPt,startK(),DUR); else focusOn(p,true); };
  $("#ftFit").onclick=()=>fit(450);
  $("#ftKey").onclick=()=>{ const b=$("#ftKeyBox"); b.hidden=!b.hidden; $("#ftKey").setAttribute("aria-expanded",!b.hidden); };
  view.addEventListener("pointerdown",()=>{ $("#ftKeyBox").hidden=true; $("#ftKey").setAttribute("aria-expanded","false"); });
  $("#ftIn").onclick=()=>d3.select(view).transition().duration(250).call(zoom.scaleBy,1.3);
  $("#ftOut").onclick=()=>d3.select(view).transition().duration(250).call(zoom.scaleBy,1/1.3);
  const find=$("#ftFind"); const go=()=>{ const v=find.value.trim().toLowerCase(); if(!v) return; const p=D.people.find(x=>x.name.toLowerCase()===v)||D.people.find(x=>x.name.toLowerCase().includes(v)); if(p){ focusOn(p,true); find.value=""; find.blur(); } };
  find.addEventListener("change",go); find.addEventListener("keydown",e=>{ if(e.key==="Enter"){ e.preventDefault(); go(); } });
  const p=(id&&D.byId.get(decodeURIComponent(id)))||defaultFocus();
  draw(p,false); centerOn(S.focusPt,startK(),0); };
})();
