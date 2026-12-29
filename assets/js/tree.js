/* The fan chart (#/tree and #/tree/<person id>): a full-screen half circle you can drag and zoom.
   Room is shared so that the names on the outside edge all get about the same width, and each name has
   two versions: a big one without years for when the chart is small, and the full one for up close. Uses the helpers app.js shares on window.MFT. */
(function(){
"use strict";
const {D,V,Panel,store,esc,life,toKids,avatarHTML,smallAttrs,md,fdate,badge,plink,orderedPhotos,personPhotoItems,openPhotoLb,isContext,partners,BR,setTitle,emptyState,$,$$}=window.MFT;
const NS="http://www.w3.org/2000/svg";
const TINT={miori:["#c3dccb","#46705a"],swindler:["#efd2b8","#8d5527"],patterson:["#c4d6e6","#3f6486"],thomas:["#dccbe2","#74517f"]};
const SURE={confirmed:"#bcd8c4",probable:"#f0dea6",unproven:"#ecc4bb"};
const PAPER=[247,245,239];
/* the flags: the first person on each line who came to America (cameFrom in people.json). Drawn 30 by 20, because Windows has no flag emoji */
const bars=(a,b,c,o="v")=>[a,b,c].map((k,i)=>o==="v"?`<rect x="${i*10}" width="10" height="20" fill="${k}"/>`:`<rect y="${i*20/3}" width="30" height="${20/3}" fill="${k}"/>`).join("");
const FLAGS={it:bars("#1f8a4c","#fff","#ce2b37"),ie:bars("#169b62","#fff","#f58a3c"),fr:bars("#24408e","#fff","#d8343f"),de:bars("#1d1d1b","#cf2a27","#f6c83c","h"),
  ch:'<rect width="30" height="20" fill="#d52b1e"/><path d="M15 4v12M9 10h12" stroke="#fff" stroke-width="4"/>',eng:'<rect width="30" height="20" fill="#fff"/><path d="M15 0v20M0 10h30" stroke="#ce1124" stroke-width="4.4"/>',
  sct:'<rect width="30" height="20" fill="#1f5fa8"/><path d="M0 0L30 20M30 0L0 20" stroke="#fff" stroke-width="4"/>',"?":'<rect width="30" height="20" fill="#fffdf7"/><text x="15" y="15.5" text-anchor="middle" font-size="16" font-weight="600">?</text>'};
const flagArt=f=>`${f.confidence==="unproven"?`<g opacity=".55">${FLAGS[f.flag]}</g>`:FLAGS[f.flag]}<rect class="edge${f.confidence==="confirmed"?"":" un"}" width="30" height="20"/>`;
const flagSVG=f=>`<svg class="flag-ic" viewBox="-1.5 -1.5 33 23" aria-hidden="true">${flagArt(f)}</svg>`;
const came=p=>{ const f=p.raw.cameFrom; return f&&FLAGS[f.flag]?f:null; };
const LINES=["miori","swindler","patterson","thomas"];
const lineOf=n=>{ const g=Math.floor(Math.log2(n)); return g<2?(n===2?"miori":"patterson"):LINES[(n>>(g-2))-4]; };
const shortName=n=>n.replace(/\s*\([^)]*\)/g,"").replace(/\s*"[^"]*"/g,"").replace(/\s+/g," ").trim();
const years=p=>{ if(p.living) return "Living"; const b=p.birth.year, d=p.death.year; return b&&d?`${b} to ${d}`:b?`Born ${b}`:d?`Died ${d}`:""; };
/* rings get shallower past the ninth, where only two long branches go, so they do not shrink everyone else */
const rad=g=>g<3?92+(g-1)*112:316+Math.min(6,g-3)*122+Math.max(0,g-9)*94;
const SWEEP=214*Math.PI/180;
let F=null; /* the chart on screen */
let mode=store.get("fanMode","branch")==="confidence"?"confidence":"branch";

function layout(){
  const cells=[], bySlot=new Map();
  /* the angle a person's branch needs, if every cell is to be equally wide on its own ring */
  const need=(n,g)=>D.slots.has(n)?Math.max((g<4?1.5:1)/(rad(g)+rad(g+1)),need(2*n,g+1)+need(2*n+1,g+1)):0;
  const lay=(n,g,a0,a1)=>{ const p=D.slots.get(n); if(!p) return; const c={n,p,g,a0,a1,r0:rad(g),r1:rad(g+1),line:lineOf(n)}; cells.push(c); bySlot.set(n,c);
    const f=need(2*n,g+1), m=need(2*n+1,g+1), mid=a0+(a1-a0)*(f+m?f/(f+m):1);
    lay(2*n,g+1,a0,mid); lay(2*n+1,g+1,mid,a1);
    /* a flag sits past the end of its line, or, when the line goes on, in a strip kept free at the outer end of the cell */
    if(came(p)){ c.end=!bySlot.has(2*n)&&!bySlot.has(2*n+1); if(!c.end) c.res=34; } };
  const top=-Math.PI/2; lay(2,1,top-SWEEP/2,top); lay(3,1,top,top+SWEEP/2);
  return {cells,bySlot};
}
const mix=(h,t)=>`rgb(${[1,3,5].map((i,k)=>{ const v=parseInt(h.slice(i,i+2),16); return Math.round(v+(PAPER[k]-v)*t); })})`;
const fillOf=c=>mode==="confidence"?SURE[c.p.confidence]||"#e6e1d5":mix(TINT[c.line][0],Math.min(.55,(c.g-1)*.035)+(c.p.confidence==="confirmed"?0:.18));
const pt=(r,a)=>`${(r*Math.cos(a)).toFixed(2)} ${(r*Math.sin(a)).toFixed(2)}`;

V.tree=()=>{ setTitle("Family tree"); if(!D.slots.size) return `<h1>Family tree</h1>${emptyState()}`;
  return `<h1 class="sr-only">Steven and Emmalie's family, back ${Math.max(...[...D.slots.keys()].map(n=>Math.floor(Math.log2(n))))} generations</h1>
  <div class="fan-stage" id="fan"><svg role="group" aria-label="Fan chart. Press Tab to move between close relatives, or use Find someone."><g></g></svg></div>
  <div class="pill canvas-left"><a href="#/tree" class="on" aria-current="page">Fan</a><a href="#/family">Cousins</a><button type="button" id="fanKey" aria-expanded="false" aria-controls="fanKeyBox">Key</button></div>
  <div class="popover key-box" id="fanKeyBox" hidden>
    <div class="seg" role="group" aria-label="Color by"><button type="button" data-mode="branch">Family lines</button><button type="button" data-mode="confidence">How sure we are</button></div>
    <div data-key="branch">${LINES.map(b=>`<button type="button" class="key-row" data-line="${b}"><i style="background:${TINT[b][0]}"></i>${BR[b]}<small>Show me</small></button>`).join("")}<p>Paler: we are less sure. Dashed edge: not proven yet.</p></div>
    <div data-key="confidence"><p class="key-row"><i style="background:${SURE.confirmed}"></i>Confirmed by records</p><p class="key-row"><i style="background:${SURE.probable}"></i>Probable</p><p class="key-row"><i style="background:${SURE.unproven}"></i>Not proven yet</p></div>
    <p class="key-flags">${["it","eng"].map((f,i)=>flagSVG({flag:f,confidence:i?"probable":"confirmed"})).join("")}<span>The first on each line to come to America. Dashed: not certain yet.</span></p>
  </div>
  <div class="pill canvas-right"><button type="button" data-z="out" aria-label="Zoom out">−</button><output id="fanPct" aria-hidden="true"></output><button type="button" data-z="in" aria-label="Zoom in">+</button><button type="button" data-z="fit">Fit</button></div>`; };

V.treeAfter=id=>{
  const stage=$("#fan"); if(!stage) return;
  const {cells,bySlot}=layout(), W=stage.querySelector("svg > g");
  const el=(n,a,p=W)=>{ const e=document.createElementNS(NS,n); for(const k in a) e.setAttribute(k,a[k]); p.append(e); return e; };
  F={stage,W,cells,bySlot,T:{x:0,y:0,k:1},base:1,sel:null,moved:false};
  for(const c of cells){ const {a0,a1,r0,r1}=c, big=a1-a0>Math.PI?1:0;
    c.el=el("path",{d:`M${pt(r0,a0)}A${r0} ${r0} 0 ${big} 1 ${pt(r0,a1)}L${pt(r1,a1)}A${r1} ${r1} 0 ${big} 0 ${pt(r1,a0)}Z`,fill:fillOf(c),class:"cell"+(c.p.confidence==="unproven"?" un":""),tabindex:c.g<4?0:-1,role:"button","aria-label":[c.p.name,toKids(c.p),years(c.p),came(c.p)?.text].filter(Boolean).join(", ")}); c.el._c=c; }
  center(el); F.ring=el("path",{class:"ring","aria-hidden":"true"});
  F.fg=el("g",{"aria-hidden":"true"}); F.flags=cells.filter(c=>came(c.p)).sort((a,b)=>a.g-b.g||a.a0-b.a0).map(c=>{ c.stalk=el("line",{class:"stalk"},F.fg); return c; });
  F.flags.forEach(c=>{ c.flag=el("g",{class:"flag"},F.fg); c.flag.innerHTML=`<rect x="-3" y="-3" width="36" height="26" fill="transparent"/>${flagArt(came(c.p))}`; c.flag.querySelectorAll("*").forEach(e=>e._c=c); });
  labels(el); if(document.fonts&&document.fonts.load) document.fonts.load('400 20px "Source Serif 4"').then(()=>{ if(F&&F.W===W&&document.contains(W)){ labels(el); draw(); if(F.sel) mark(F.sel); } });
  const xs=[0], ys=[90]; cells.forEach(c=>[c.a0,(c.a0+c.a1)/2,c.a1].forEach(a=>{ xs.push(c.r1*Math.cos(a)); ys.push(c.r1*Math.sin(a)); })); F.box=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
  bind(); F.T=start(); draw();
  if(id) select(decodeURIComponent(id),false);
};
/* called by the router when only the person in the address changes (Back button, links inside the panel) */
V.treeUpdate=id=>{ if(!F||!document.contains(F.stage)) return false; if(id){ if(select(decodeURIComponent(id),false)===false) return false; } else { Panel.close(true); clear(); } return true; };

/* every name is measured, then turned and sized to fit its own cell, twice: with years (c.lab) and,
   for when the chart is small, as large as it will go without them (c.mini) */
const cv=document.createElement("canvas").getContext("2d");
/* "Edgar Joseph Swindler Jr." to "Edgar Swindler Jr." */
const firstLast=n=>{ const w=n.split(" "), tail=/^(jr|sr|ii|iii|iv)\.?$/i.test(w[w.length-1])?w.splice(-1):[], head=/^(rev|dr)\.?$/i.test(w[0])?w.splice(0,1):[]; return w.length>2?[...head,w[0],w[w.length-1],...tail].join(" "):n; };
/* when two people would shorten to the same name, a middle initial tells them apart: "Seth S. Cole" */
const withInitial=n=>{ const w=n.split(" "); return w.length===3&&/^\w/.test(w[1])?`${w[0]} ${w[1][0]}. ${w[2]}`:n; };
/* every way to break a name into one, two or three lines */
const breaks=n=>{ const w=n.split(" "), out=[[n]], j=(a,b)=>w.slice(a,b).join(" "); for(let i=1;i<w.length;i++){ out.push([j(0,i),j(i)]); for(let k=i+1;k<w.length;k++) out.push([j(0,i),j(i,k),j(k)]); } return out; };
function labels(el){
  F.W.querySelectorAll(".lab").forEach(e=>e.remove()); cv.font='400 16px "Source Serif 4", Georgia, serif'; const w=t=>cv.measureText(t).width/16; /* near the drawn size: the font is wider when small */
  const short={}; F.cells.forEach(c=>{ const s=firstLast(shortName(c.p.name)); short[s]=(short[s]||0)+1; });
  for(const c of F.cells){ const r1=c.r1-(c.res||0), am=(c.a0+c.a1)/2, rm=(c.r0+r1)/2, arc=(c.a1-c.a0)*rm, dep=r1-c.r0, tan=arc>dep*1.25, y=years(c.p), nm=shortName(c.p.name);
    let deg=am*180/Math.PI+(tan?90:0); deg=((deg+180)%360+360)%360-180; if(deg>90||deg<-90) deg+=180; const [x,Y]=pt(rm,am).split(" ");
    /* the largest size at which these lines fit; a turned name also has to clear the narrow, inner end of its cell */
    const fit=(l,max,yr,pad)=>{ const h=l.length*1.1+(yr?.95:0), len=Math.max(...l.map(w)); if(tan){ const half=Math.min(Math.PI/2,(c.a1-c.a0)/2); let f=Math.min(max,dep*pad/h); for(let k=0;k<4;k++) f=Math.min(f,2*(rm-h*f/2)*Math.sin(half)*pad/len,(dep*pad-(rm-rm*Math.cos(Math.min(half,len*f/2/rm))))/h); return f; }
      let f=Math.min(max,dep*pad/len); for(let k=0;k<4;k++) f=Math.min(f,(c.a1-c.a0)*(rm-len*f/2)*pad/h); return f; };
    const best=(names,max,yr,pad)=>names.flatMap((n,i)=>breaks(n).map(l=>({l,f:fit(l,max,yr,pad),s:i?.87:1}))).map(o=>({...o,v:o.f*o.s*(1-.04*o.l.length)*(o.l.length===2&&!/ /.test(o.l[0])&&/ /.test(o.l[1])?.88:1)})).sort((a,b)=>b.v-a.v)[0];
    const put=(o,yr,cls)=>{ if(!o||o.f<1.2) return null; const {l,f}=o, g=el("g",{class:"lab"+cls,transform:`translate(${x} ${Y}) rotate(${deg.toFixed(2)})`,"aria-hidden":"true"}); let yy=-(l.length*1.1+(yr?.95:0))*f/2+f*.83;
      l.forEach(t=>{ el("text",{y:yy.toFixed(2),"font-size":f.toFixed(2)},g).textContent=t; yy+=f*1.1; }); if(yr) el("text",{y:(yy+f*.03).toFixed(2),"font-size":(f*.68).toFixed(2),class:"yr"},g).textContent=y; return g; };
    const top={1:21,2:21,3:19}[c.g]||16, full=best([nm],top,!!y,.8), mini=best([...new Set([nm,short[firstLast(nm)]>1?withInitial(nm):firstLast(nm)])],24,false,.88);
    c.lab=put(full,!!y,""); c.fs=c.lab?full.f:0; c.mini=put(mini,false," mini"); c.fm=c.mini?mini.f:0; if(c.mini) c.at=c.mini.getAttribute("transform"); }
  F.W.append(F.fg);
}
/* flags stay upright and keep nearly the same size on the screen; where several would overlap, the later ones move further out on a thin line */
function placeFlags(k){ const w=Math.max(narrow()?14:19,Math.min(30,34*k)), h=w*2/3, put=[];
  for(const c of F.flags){ const am=(c.a0+c.a1)/2, cx=Math.cos(am), cy=Math.sin(am), half=Math.abs(cx)*w/2+Math.abs(cy)*h/2, from=(c.end?c.r1:c.r1-c.res/2)*k; let r=c.end?from+half+3:from, n=0;
    while(n++<80&&put.some(q=>Math.abs(q[0]-r*cx)<w+2.5&&Math.abs(q[1]-r*cy)<h+2.5)) r+=2; const x=r*cx, y=r*cy; put.push([x,y]);
    c.flag.setAttribute("transform",`translate(${((x-w/2)/k).toFixed(2)} ${((y-h/2)/k).toFixed(2)}) scale(${(w/30/k).toFixed(4)})`);
    const far=r-from>half+7; c.stalk.style.display=far?"":"none"; if(far){ const a=[["x1",from/k*cx],["y1",from/k*cy],["x2",x/k],["y2",y/k]]; for(const [n,v] of a) c.stalk.setAttribute(n,v.toFixed(2)); } } }
/* the middle: the four children, from a whole family photograph (never cropped) */
function center(el){
  const kid=D.kids[0], ph=kid&&(kid.photos.find(p=>/^miori-family-bryce/.test(p.id))||kid.photos.find(p=>!isContext(p)&&p.width)); const g=el("g",{class:"fan-mid",role:"button",tabindex:0,"aria-label":"Steven and Emmalie's children: "+D.kids.map(k=>k.given).join(", ")+". Open the photograph."});
  if(ph){ const s=Math.min(88/ph.height,104/ph.width), h=ph.height*s, w=ph.width*s; el("rect",{x:-w/2-4,y:-62,width:w+8,height:h+8,fill:"#fff",rx:1.5},g); el("image",{href:ph.src,x:-w/2,y:-58,width:w,height:h},g);
    const open=()=>{ if(!F.moved) openPhotoLb(personPhotoItems(kid),orderedPhotos(kid).indexOf(ph),g); }; g.addEventListener("click",open); g.addEventListener("keydown",e=>{ if(e.key==="Enter"){ e.preventDefault(); F.moved=false; open(); } }); }
  const n=D.kids.map(k=>k.given); [n.slice(0,2).join(", "),n.slice(2).join(", ")].forEach((t,i)=>{ el("text",{y:52+i*15,"font-size":12.5},g).textContent=t; });
}

/* ---------- camera ---------- */
const vw=()=>F.stage.clientWidth, vh=()=>F.stage.clientHeight, narrow=()=>vw()<760;
function draw(){ const {T,box}=F, m=Math.min(160,vw()*.3); T.x=Math.min(vw()-m-box[0]*T.k,Math.max(m-box[2]*T.k,T.x)); T.y=Math.min(vh()-m-box[1]*T.k,Math.max(m-box[3]*T.k,T.y));
  F.W.setAttribute("transform",`translate(${T.x} ${T.y}) scale(${T.k})`); for(const c of F.cells){ const near=c.lab&&c.fs*T.k>=11.5; if(c.lab) c.lab.style.display=near?"":"none"; if(c.mini){ const on=!near&&c.fm*T.k>=6.2; c.mini.style.display=on?"":"none"; if(on) c.mini.setAttribute("transform",`${c.at} scale(${Math.min(1,14/(c.fm*T.k)).toFixed(3)})`); } } /* short names stop growing at 14px, so the change to the full name is not a jump */ if(F.flagK!==T.k){ F.flagK=T.k; placeFlags(T.k); } $("#fanPct").textContent=Math.round(T.k/F.base*100)+"%"; }
function fit(){ const b=F.box, pad=narrow()?12:40, t=80, bot=narrow()?150:78, k=Math.min((vw()-2*pad)/(b[2]-b[0]),(vh()-t-bot)/(b[3]-b[1])); F.base=k; return {k,x:vw()/2-(b[0]+b[2])/2*k,y:t+(vh()-t-bot)/2-(b[1]+b[3])/2*k}; }
const start=()=>{ const f=fit(); return vh()<480?{k:.46,x:vw()/2,y:vh()-(narrow()?92:48)}:narrow()?{k:vw()/2/425,x:vw()/2,y:vh()*.67}:f; }; /* phones, upright or sideways, open on the close family */
function go(to,ms=850){ cancelAnimationFrame(F.anim); if(document.hidden||matchMedia("(prefers-reduced-motion:reduce)").matches){ F.T=to; return draw(); }
  const f={...F.T}, t0=performance.now(), cx=vw()/2, cy=vh()/2, me=F, wx=(cx-f.x)/f.k, wy=(cy-f.y)/f.k, zx=(cx-to.x)/to.k, zy=(cy-to.y)/to.k;
  (function step(now){ if(F!==me||!document.contains(me.stage)) return; const u=Math.min(1,Math.max(0,(now-t0)/ms)), e=u<.5?4*u**3:1-(-2*u+2)**3/2, k=f.k*(to.k/f.k)**e, q=Math.abs(to.k-f.k)<1e-6?e:(1/f.k-1/k)/(1/f.k-1/to.k); F.T={k,x:cx-(wx+(zx-wx)*q)*k,y:cy-(wy+(zy-wy)*q)*k}; draw(); if(u<1) F.anim=requestAnimationFrame(step); })(t0); }
function zoomAt(f,x,y,soft){ const T=F.T, k=Math.min(F.base*30,Math.max(F.base*.8,T.k*f)), r=k/T.k, to={k,x:x-(x-T.x)*r,y:y-(y-T.y)*r}; if(soft) go(to,380); else { F.T=to; draw(); } }
function see(c){ const am=(c.a0+c.a1)/2, rm=(c.r0+c.r1)/2, k=Math.min(4.2,Math.max(1.05,c.fs?15/c.fs:3)), low=vh()<480, cx=low?(vw()-Math.min(400,vw()*.46)-40)/2:narrow()?vw()/2:(vw()-476)/2, cy=narrow()&&!low?vh()*.17+20:vh()/2; go({k,x:cx-rm*Math.cos(am)*k,y:cy-rm*Math.sin(am)*k},1000); }

function bind(){
  const st=F.stage, pts=new Map(), tip=$("#tip"), me=F; let last=null;
  const hint=(c,e)=>{ tip.hidden=!c; if(c){ const r=MFT.relOf(c.p); tip.classList.toggle("two",!!r); const f=came(c.p); tip.innerHTML=`<b>${esc(c.p.name)}</b>${r?`<small>${esc(r)}</small>`:""}${f?`<small>${esc(f.text.replace(/\.$/,""))}</small>`:""}`; tip.style.left=Math.min(innerWidth-90,Math.max(90,e.clientX))+"px"; tip.style.top=e.clientY+"px"; } };
  st.addEventListener("pointerdown",e=>{ if(e.button) return; cancelAnimationFrame(F.anim); pts.set(e.pointerId,e); if(pts.size===1) F.moved=false; last=null; keyBox(false); });
  const move=e=>{ if(F!==me||!document.contains(st)){ window.removeEventListener("pointermove",move); window.removeEventListener("pointerup",up); window.removeEventListener("pointercancel",up); return; }
    if(!pts.has(e.pointerId)){ if(e.pointerType==="mouse") hint(e.target._c,e); return; }
    const o=pts.get(e.pointerId);
    if(pts.size===1){ if(!F.moved&&Math.hypot(e.clientX-o.clientX,e.clientY-o.clientY)<5) return; F.moved=true; st.classList.add("drag"); F.T.x+=e.clientX-o.clientX; F.T.y+=e.clientY-o.clientY; draw(); pts.set(e.pointerId,e); hint(); }
    else { pts.set(e.pointerId,e); F.moved=true; const [a,b]=[...pts.values()], d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY), x=(a.clientX+b.clientX)/2, y=(a.clientY+b.clientY)/2; if(last){ F.T.x+=x-last.x; F.T.y+=y-last.y; zoomAt(d/last.d,x,y); } last={d,x,y}; } };
  const up=e=>{ pts.delete(e.pointerId); last=null; st.classList.remove("drag"); };
  window.addEventListener("pointermove",move); window.addEventListener("pointerup",up); window.addEventListener("pointercancel",up);
  st.addEventListener("wheel",e=>{ e.preventDefault(); cancelAnimationFrame(F.anim); hint(); if(e.ctrlKey||e.metaKey||(!e.deltaX&&Math.abs(e.deltaY)>=100)) zoomAt(Math.exp(-e.deltaY*(e.ctrlKey?.012:.0022)),e.clientX,e.clientY); else { F.T.x-=e.deltaX; F.T.y-=e.deltaY; draw(); } },{passive:false});
  F.W.addEventListener("click",e=>{ const c=e.target._c; if(c&&!F.moved) select(c.p.id,true,c); });
  F.W.addEventListener("keydown",e=>{ const c=e.target._c; if(c&&(e.key==="Enter"||e.key===" ")){ e.preventDefault(); select(c.p.id,true,c); F.back=c.el; $("#panel-close").focus({preventScroll:true}); } });
  /* the focus outline is drawn on top, so neighbouring cells cannot hide it */
  F.W.addEventListener("focusin",e=>F.ring.setAttribute("d",e.target._c&&e.target.matches(":focus-visible")?e.target.getAttribute("d"):"")); F.W.addEventListener("focusout",()=>F.ring.setAttribute("d",""));
  $$("[data-z]").forEach(b=>b.onclick=()=>{ if(b.dataset.z==="fit"){ Panel.close(); go(start()); } else zoomAt(b.dataset.z==="in"?1.43:.7,vw()/2,vh()/2,true); });
  $("#fanKey").onclick=()=>keyBox($("#fanKeyBox").hidden);
  $$("#fanKeyBox [data-mode]").forEach(b=>b.onclick=()=>{ mode=b.dataset.mode; store.set("fanMode",mode); F.cells.forEach(c=>c.el.setAttribute("fill",fillOf(c))); showMode(); }); showMode();
  $$("#fanKeyBox [data-line]").forEach(b=>b.onclick=()=>{ const cs=F.cells.filter(c=>c.g>1&&c.g<(narrow()?5:99)&&c.line===b.dataset.line), xs=[], ys=[]; cs.forEach(c=>[c.a0,c.a1].forEach(a=>[c.r0,c.r1].forEach(r=>{ xs.push(r*Math.cos(a)); ys.push(r*Math.sin(a)); })));
    const x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),left=narrow()?0:350,k=Math.min((vw()-left-60)/(x1-x0),(vh()-180)/(y1-y0)); Panel.close(); go({k,x:left+(vw()-left)/2-(x0+x1)/2*k,y:vh()/2-(y0+y1)/2*k},1000); if(narrow()) keyBox(false); });
  new ResizeObserver(()=>{ if(F!==me||!document.contains(st)) return; if(!F.sel) F.T=start(); draw(); }).observe(st);
}
function keyBox(on){ const b=$("#fanKeyBox"); if(!b) return; b.hidden=!on; $("#fanKey").setAttribute("aria-expanded",on); }
function showMode(){ $$("#fanKeyBox [data-mode]").forEach(b=>{ b.classList.toggle("on",b.dataset.mode===mode); b.setAttribute("aria-pressed",b.dataset.mode===mode); }); $$("#fanKeyBox [data-key]").forEach(b=>b.hidden=b.dataset.key!==mode); }

/* ---------- choosing a person ---------- */
function clear(){ F.sel=null; F.W.classList.remove("focus"); F.W.querySelectorAll(".on,.sel").forEach(e=>e.classList.remove("on","sel")); setTitle("Family tree"); }
function mark(c){ clear(); F.sel=c; F.W.classList.add("focus"); for(let n=c.n;n>=2;n>>=1){ const k=F.bySlot.get(n); if(k){ k.el.classList.add("on"); for(const l of [k.lab,k.mini,k.flag,k.stalk]) if(l) l.classList.add("on"); } } c.el.classList.add("sel"); F.W.insertBefore(c.el,F.W.querySelector(".fan-mid")); }
function select(id,push,cell){ const p=D.byId.get(id); if(!p) return false; $("#tip").hidden=true; keyBox(false);
  const c=cell||F.bySlot.get(D.slotOf.get(p.id)), url="#/tree/"+encodeURIComponent(p.id);
  if(push&&location.hash!==url) history[/^#\/tree\/./.test(location.hash)?"replaceState":"pushState"](null,"",url);
  if(c){ mark(c); see(c); } else clear();
  setTitle(p.name); personPanel(p,c); }

function personPanel(p,c){
  const tint=c?TINT[c.line]:["#ebe5d6","#665f4d"], first=x=>shortName(x.name).split(" ").filter(w=>!/^(rev|dr)\.?$/i.test(w))[0];
  let tab="story";
  const events=()=>{ if(p.living) return ""; const ev=[]; if(p.birth.date||p.birth.place) ev.push([p.birth.date,"Born",p.birth.place]);
    D.timeline.filter(e=>(e.people||[]).includes(p)&&!/ (is born|dies)\b/.test(e.title)).sort((a,b)=>(a.year||0)-(b.year||0)||(a.md?.m||0)-(b.md?.m||0)||(a.md?.d||0)-(b.md?.d||0)).forEach(e=>ev.push([e.date||e.year,e.title,""]));
    if(p.death.date||p.death.place) ev.push([p.death.date,"Died",p.death.place]);
    return ev.length?`<h2>Life events</h2><ul class="life" style="--c:${tint[1]}">${ev.map(e=>`<li><time>${esc(fdate(e[0]))}</time><b>${esc(e[1])}${e[2]?", "+esc(e[2]):""}</b></li>`).join("")}</ul>`:""; };
  const kin=x=>`<a class="kin" href="#/tree/${encodeURIComponent(x.id)}">${avatarHTML(x)}<span>${esc(x.name)}<small>${esc([toKids(x),years(x)].filter(Boolean).join(" · "))}</small></span></a>`;
  const sec=(t,l)=>l.length?`<h2>${t}</h2><div class="kin-list">${l.map(kin).join("")}</div>`:"";
  const body=()=>{
    if(tab==="family"){ const sibs=[...new Set(p.parents.flatMap(x=>x.children))].filter(x=>x!==p); return sec("Parents",p.parents)+partners(p).map(([t,l])=>sec(t,l)).join("")+sec("Children",p.children)+sec("Brothers and sisters",sibs)||`<p class="sub">We have not found the rest of this family yet.</p>`; }
    if(tab==="sources") return p.sourcesRaw.map(s=>D.srcById.get(String(typeof s==="object"?s.id:s))).filter(Boolean).map(s=>`<a class="panel-src" href="#/sources/${encodeURIComponent(s.id)}"><small>${esc(s.id)}</small>${esc(s.title)}</a>`).join("")||`<p class="sub">No sources listed yet.</p>`;
    let h=""; if(c&&c.n>=4){ const names=[]; for(let n=c.n;n>=2;n>>=1) names.push(first(D.slots.get(n))); h+=`<p class="descent" style="background:${tint[0]}66;color:${tint[1]}">${names.map(esc).join(" → ")} → the children</p>`; }
    const f=came(p); if(f) h+=`<p class="came">${flagSVG(f)}<span>${esc(f.text)}</span></p>`;
    const bio=md(p.notes||""), long=bio.replace(/<[^>]+>/g,"").length>900; h+=`<div class="panel-bio${long?" short":""}">${bio||"<p>We are still looking for this story.</p>"}</div>${long?'<button type="button" class="panel-more" data-more>Read the whole story</button>':""}`;
    const ph=orderedPhotos(p); if(ph.length) h+=`<h2>Photos and records <small>${ph.length}</small></h2><div class="strip">${ph.map((x,i)=>`<button type="button" data-ph="${i}" aria-label="Open photograph: ${esc(x.caption||p.name)}"><img loading="lazy" decoding="async" ${smallAttrs(x.src)} alt="" style="aspect-ratio:${x.width||4}/${x.height||3};width:${Math.round(Math.min(360,150*(x.width||4)/(x.height||3)))}px"></button>`).join("")}</div>`;
    const st=D.stories.filter(s=>s.people.includes(p)); if(st.length) h+=`<h2>Stories</h2>${st.map(s=>`<a class="panel-story" href="#/stories/${encodeURIComponent(s.id)}">${esc(s.title)}</a>`).join("")}`;
    return h+events(); };
  const show=()=>{ $("#panel-tab").innerHTML=body(); $$("#panel [data-tab]").forEach(b=>b.setAttribute("aria-selected",b.dataset.tab===tab)); };
  Panel.open(`<header class="panel-head">${avatarHTML(p,"big")}<div><h1>${esc(p.name)}</h1><p class="sub">${esc([toKids(p),years(p)].filter(Boolean).join(" · "))}</p>${p.confidence&&p.confidence!=="confirmed"?badge(p.confidence):""}</div></header>
    <div class="seg panel-tabs" role="tablist">${[["story","Story"],["family","Family"],["sources","Sources"]].map(([k,l])=>`<button type="button" role="tab" data-tab="${k}">${l}</button>`).join("")}</div><div id="panel-tab" role="tabpanel"></div>
    <a class="btn ghost panel-full" href="#/person/${encodeURIComponent(p.id)}">Open ${esc(first(p))}'s full page</a>`,
    {label:p.name,onclose:()=>{ if(!F||!document.contains(F.stage)) return; clear(); if(F.back){ F.back.focus({preventScroll:true}); F.back=null; } if(/^#\/tree\/./.test(location.hash)) history.replaceState(null,"","#/tree"); }});
  show();
  $("#panel-body").onclick=e=>{ const b=e.target.closest("button"); if(!b) return; if(b.dataset.tab){ tab=b.dataset.tab; show(); } else if(b.dataset.ph) openPhotoLb(personPhotoItems(p),+b.dataset.ph,b); else if("more" in b.dataset){ $(".panel-bio").classList.remove("short"); b.remove(); } };
}
})();
