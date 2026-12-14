/* Steven Miori's Family Tree. Data-driven static site: everything renders from /data/*.json. */
(function(){
"use strict";
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const srcLinks=h=>h.replace(/\(((?:[SC]\d{1,3}[a-z]?)(?:\s*[,;]\s*(?:and\s+)?[SC]\d{1,3}[a-z]?)*)\)/g,(m,ids)=>'<span class="srcref">('+ids.split(/\s*[,;]\s*(?:and\s+)?/).map(i=>`<a href="#/sources/${i}" title="Source ${i}">${i}</a>`).join(", ")+")</span>");
const md=t=>{ if(!t) return ""; t=Array.isArray(t)?t.join("\n\n"):String(t); try{ return srcLinks(DOMPurify.sanitize(marked.parse(t))); }catch(e){ return "<p>"+esc(t)+"</p>"; } };
const slug=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const BR={miori:"Miori",swindler:"Swindler",patterson:"Patterson",thomas:"Thomas",other:"Other"};
const BRCOL={miori:"#6eb39b",swindler:"#d8955b",patterson:"#7ba3cc",thomas:"#b392c8",other:"#928a7c",center:"#d4af72"};
const BRORIGIN={
  miori:"Alpine parishes of Mori, Trentino to Victoria and the Texas coastal plain.",
  swindler:"Pointe Coupee Parish, Louisiana, Ireland, Galveston, and San Antonio.",
  patterson:"Suffolk and New England, Germany, the Tennessee mountains, and the hills of Alabama.",
  thomas:"Bibb and Tuscaloosa Counties, Alabama, with older roots in Mississippi and North Carolina."
};
const KIDS=["gibson","pearson","jamesyn","ellisyn"];
const MONTHS=["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];
const store={get:(k,d)=>{try{return JSON.parse(localStorage.getItem("mft:"+k))??d}catch(e){return d}},set:(k,v)=>{try{localStorage.setItem("mft:"+k,JSON.stringify(v))}catch(e){}}};

const D={people:[],byId:new Map(),timeline:[],stories:[],sources:[],srcById:new Map(),facts:[],places:[],site:{},kids:[],father:null,mother:null,slots:new Map(),slotOf:new Map(),loaded:{}};

/* ---------- helpers ---------- */
const first=(o,keys)=>{for(const k of keys){const v=o&&o[k]; if(v!==undefined&&v!==null&&v!==""&&!(Array.isArray(v)&&!v.length)) return v;} return undefined;};
const asArr=v=>v==null?[]:Array.isArray(v)?v:[v];
const text=v=>v==null?"":Array.isArray(v)?v.map(text).filter(Boolean).join("; "):typeof v==="object"?(v.text||v.name||v.title||v.value||v.date||v.place||""):String(v);
function parseYear(s){ const m=String(s??"").match(/\b(1[0-9]{3}|20[0-9]{2})\b/); return m?+m[1]:null; }
function parseMD(s){ s=String(s??"").trim(); let m;
  if((m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return {m:+m[2],d:+m[3]};
  if((m=s.match(/\b(\d{1,2})\s+([A-Za-z]{3,})\.?,?\s+\d{4}/))){const i=MONTHS.indexOf(m[2].slice(0,3).toLowerCase()); if(i>=0) return {m:i+1,d:+m[1]};}
  if((m=s.match(/\b([A-Za-z]{3,})\.?\s+(\d{1,2}),?\s+\d{4}/))){const i=MONTHS.indexOf(m[1].slice(0,3).toLowerCase()); if(i>=0) return {m:i+1,d:+m[2]};}
  return null; }
function evt(v,dateKeys,placeKeys,o){ let r={}; if(v&&typeof v==="object"&&!Array.isArray(v)){ r.date=text(first(v,["date","when","year","on"])); r.place=text(first(v,["place","location","where","city"])); r.note=text(first(v,["note","notes","details"])); } else if(v) r.date=String(v);
  if(!r.date) r.date=text(first(o,dateKeys)); if(!r.place) r.place=text(first(o,placeKeys)); r.year=parseYear(r.date); return r; }
function normConf(c){ c=String(c||"").toLowerCase(); if(!c) return ""; if(/confirm|proven|verified|record/.test(c)&&!/unproven|unverified|not/.test(c)) return "confirmed"; if(/probab|likely|strong/.test(c)) return "probable"; if(/unprov|unverif|legend|hint|possib|specul|tree|family|uncertain|tentative/.test(c)) return "unproven"; return ""; }
function normBranch(b){ b=String(b||"").toLowerCase(); for(const k of ["miori","swindler","patterson","thomas"]) if(b.includes(k)) return k; return ""; }
function normSex(s){ s=String(s||"").toLowerCase(); if(/^(m|male|man|boy)$/.test(s)) return "M"; if(/^(f|female|woman|girl)$/.test(s)) return "F"; return ""; }
const confTitle=c=>(D.confKey&&D.confKey[c])||({confirmed:"Backed by original records",probable:"Strong evidence, still checking",unproven:"From other trees or family stories; not yet proven"}[c]||"");
const badge=c=>c?`<span class="badge ${c}" title="${esc(confTitle(c))}">${c}</span>`:"";
const branchChip=b=>b?`<span class="chip"><i class="dot-${b}"></i>${BR[b]||b} line</span>`:"";
const MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const fdate=(v,withYear=true)=>{ const t=String(v??"").trim(); const m=t.match(/^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/); if(!m) return t; const [,y,mo,d]=m; if(!mo) return y; const ms=MON[+mo-1]; if(!d) return withYear?`${ms} ${y}`:ms; return withYear?`${+d} ${ms} ${y}`:`${+d} ${ms}`; };
const life=p=>{ const by=p.birth.year, dy=p.death.year; if(by||dy) return `${by??"?"} to ${dy??(p.living?"present":"?")}`; const b=p.birth.date||"", d=p.death.date||""; return b||d?`${fdate(b)}${d?" to "+fdate(d):""}`:(p.living?"Living":""); };
const plink=(p,label)=>p?`<a href="#/person/${encodeURIComponent(p.id)}">${esc(label||p.name)}</a>`:"";
const SKIP_WORD=/^(rev|dr|mr|mrs|ms|miss|sgt|capt|col|lt|gen|hon|sir|st|jr|sr|ii|iii|iv)\.?$/i;
const initials=n=>{
  const ws=String(n||"?").replace(/"[^"]*"|\([^)]*\)/g,"").split(/\s+/).filter(w=>/^[A-Za-z]/.test(w)&&!SKIP_WORD.test(w));
  if(!ws.length) return "?";
  if(ws.length===1) return ws[0].slice(0,2).toUpperCase();
  return (ws[0][0]+ws[ws.length-1][0]).toUpperCase();
};
const cleanResearchNote=s=>String(s||"").replace(/\s*Do not add a child named [^.!?\n]*[.!?]?/gi,"").trim();

/* ---------- load + normalize ---------- */
async function getJSON(u){ try{ const r=await fetch(u,{cache:"no-cache"}); if(!r.ok) return null; return await r.json(); }catch(e){ return null; } }
function listFrom(j,keys){ if(!j) return []; if(Array.isArray(j)) return j; for(const k of keys) if(Array.isArray(j[k])) return j[k];
  if(typeof j==="object"){ const vals=Object.entries(j).filter(([k,v])=>v&&typeof v==="object"&&!Array.isArray(v)); if(vals.length&&vals.length===Object.keys(j).length) return vals.map(([k,v])=>({id:k,...v})); } return []; }

const KNOWN=new Set("id pid key name full_name fullName display_name given given_name givenName first first_name firstName surname last last_name lastName family_name maiden maiden_name nickname aka birth born birth_date birthDate born_date birth_place birthPlace death died death_date deathDate died_date death_place deathPlace burial buried burial_place burialPlace confidence status certainty parents father mother father_id mother_id fatherId motherId parent_ids parentIds spouse spouses spouse_id spouse_ids spouseIds married_to children child_ids childIds sex gender branch line side sources source source_ids sourceIds bio summary notes story description about fun_facts fun_fact facts highlights photo image portrait living generation gen occupation military marriage marriages knownAs known_as ahnentafel relationToKids side directAncestor parentLinkConfidence photos siblingOrder sibling_order birthOrder avatar".split(" "));

function normPhotos(p){
  return asArr(p.photos).map((ph,i)=>{
    if(!ph||typeof ph!=="object") return null;
    const src=text(ph.src); if(!src) return null;
    return {id:String(ph.id||("photo-"+i)),src,width:+ph.width||0,height:+ph.height||0,mime:text(ph.mime)||"image/jpeg",
      caption:text(ph.caption),credit:text(ph.credit)||"family-provided",source:text(ph.source),
      date:text(ph.date),dateConfidence:String(ph.dateConfidence||"").toLowerCase(),dateNote:text(ph.dateNote),role:text(ph.role),
      added:text(first(ph,["added","addedDate","dateAdded","added_at"])),license:text(ph.license)};
  }).filter(Boolean);
}
function normStoryImages(s){ const raw=asArr(s.images); return normPhotos({photos:raw}).map((ph,i)=>{ const r=raw.find(x=>x&&String(x.id)===ph.id)||{}; return {...ph,license:text(r.license),scope:text(r.scope)}; }); }
function storyImageItem(ph){ return {src:ph.src,id:ph.id,width:ph.width,height:ph.height,caption:ph.caption||"",alt:ph.caption||"Historical photograph",credit:ph.credit||"",extSource:ph.source||"",license:ph.license||"",dateHTML:"",dateNote:"",source:"",people:[]}; }
function storyCreditHTML(ph){ return `<span class="photo-credit">${/^https?:\/\//i.test(ph.source||ph.extSource||"")?`<a class="story-img-credit" href="${esc(ph.source||ph.extSource)}" rel="noopener" target="_blank">${esc(photoCredit(ph))}</a>`:esc(photoCredit(ph))}</span>${ph.license?` <span class="story-img-license">${esc(ph.license)}</span>`:""}`; }
function storyLeadHTML(s){
  const ph=(s.images&&s.images[0])||(s.image?{src:s.image,caption:s.title,width:0,height:0}:null);
  if(!ph||!ph.src) return "";
  const dim=(ph.width&&ph.height)?` width="${ph.width}" height="${ph.height}"`:"";
  const maxSt=ph.width?` style="max-width:min(calc(100% - 1.3rem),${ph.width}px)"`:"";
  return `<a class="story-lead-plate" href="#/stories/${encodeURIComponent(s.id)}" aria-label="Read story: ${esc(s.title)}"><img src="${esc(ph.src)}" alt="${esc(ph.caption||s.title)}" loading="lazy" decoding="async"${dim}${maxSt}></a>`;
}
function storyGalleryHTML(s){ if(!s.images||!s.images.length) return "";
  const multi=s.images.length>=2;
  return `<div class="story-gallery-head"><span class="eyebrow">${s.images.length} ${s.images.length===1?"Photo":"Photos"}</span><h2>Photographs &amp; Context</h2></div>
  <section class="story-gallery ${multi?"multi-plate":""}" data-gallery="story" aria-label="Historical photographs">${s.images.map((ph,i)=>{ const alt=ph.caption||"Historical photograph"; const ar=(ph.width&&ph.height)?`aspect-ratio:${ph.width}/${ph.height};`:"";
    return `<figure class="story-fig"><button type="button" class="photo-open" data-photo-index="${i}" aria-label="Open photograph: ${esc(alt)}" style="${ph.width?`max-width:${ph.width}px;`:""}"><img src="${esc(ph.src)}" alt="${esc(alt)}" loading="lazy" decoding="async"${ph.width&&ph.height?` width="${ph.width}" height="${ph.height}"`:""} style="${ar}"></button>
    <figcaption class="photo-cap">${ph.caption?`<div class="photo-caption">${esc(ph.caption)}</div>`:""}<div class="photo-meta">${storyCreditHTML(ph)}</div></figcaption></figure>`; }).join("")}</section>`; }
function normPerson(p,i){
  const given=text(first(p,["given","given_name","givenName","first","first_name","firstName"]));
  const sur=text(first(p,["surname","last","last_name","lastName","family_name"]));
  const name=text(first(p,["name","full_name","fullName","display_name"]))||[given,sur].filter(Boolean).join(" ")||"Unknown";
  const id=String(first(p,["id","pid","key"])??(slug(name)||"p"+i));
  const o={raw:p,id,name,given:given||name.split(/\s+/)[0],surname:sur||name.split(/\s+/).slice(-1)[0],
    nickname:text(first(p,["nickname","aka","knownAs","known_as"])),maiden:text(first(p,["maiden","maiden_name"])),
    birth:evt(first(p,["birth","born"]),["birth_date","birthDate","born_date"],["birth_place","birthPlace"],p),
    death:evt(first(p,["death","died"]),["death_date","deathDate","died_date"],["death_place","deathPlace"],p),
    burial:evt(first(p,["burial","buried"]),[],["burial_place","burialPlace"],p),
    confidence:normConf(text(first(p,["confidence","status","certainty"]))),confRaw:text(first(p,["confidence","status","certainty"])),
    sex:normSex(first(p,["sex","gender"])),branch:/^(kids|parents|center)$/i.test(String(p.side||""))?"":(normBranch(p.branch)||normBranch(p.side)||normBranch(p.line)),line:text(p.line),relToKids:text(p.relationToKids),parentConf:normConf(text(p.parentLinkConfidence)),
    notes:first(p,["bio","summary","notes","story","description","about"]),
    moreNotes:(()=>{ const bio=first(p,["bio","summary"]); const n=p.notes; return (bio&&n&&String(n)!==String(bio))?cleanResearchNote(n):""; })(),
    funFacts:asArr(first(p,["fun_facts","fun_fact","highlights"])).map(text).filter(Boolean),
    facts:first(p,["facts"]),photo:text(first(p,["photo","image","portrait"])),photos:normPhotos(p),avatar:(p.avatar&&typeof p.avatar==="object"&&!Array.isArray(p.avatar))?p.avatar:null,
    occupation:text(first(p,["occupation"])),military:text(first(p,["military"])),
    marriage:first(p,["marriage","marriages"]),
    living:p.living===true||String(p.living).toLowerCase()==="true",
    siblingOrder:(()=>{ const v=first(p,["siblingOrder","sibling_order","birthOrder"]); const n=Number(v); return v!==undefined&&v!==null&&v!==""&&Number.isFinite(n)?n:null; })(),
    sourcesRaw:asArr(first(p,["sources","source","source_ids","sourceIds"])),
    _fatherRef:first(p,["father","father_id","fatherId"]),_motherRef:first(p,["mother","mother_id","motherId"]),
    _parentsRef:first(p,["parents","parent_ids","parentIds"]),_spouseRef:first(p,["spouses","spouse","spouse_ids","spouseIds","married_to"]),
    _childRef:first(p,["children","child_ids","childIds"]),
    father:null,mother:null,parents:[],spouses:[],children:[],extra:[]};
  for(const [k,v] of Object.entries(p)){ if(KNOWN.has(k)||v==null||v==="") continue; if(typeof v!=="object") o.extra.push([k,String(v)]); else if(Array.isArray(v)&&v.every(x=>typeof x!=="object")) o.extra.push([k,v.join(", ")]); }
  if(!o.funFacts.length&&Array.isArray(o.facts)&&o.facts.every(x=>typeof x==="string")){ o.funFacts=o.facts; o.facts=null; }
  return o;
}
function refIds(v){ const out=[]; for(const x of asArr(v)){ if(x==null) continue; if(typeof x==="object"){ const id=first(x,["id","pid","key"]); if(id!=null) out.push(String(id)); else if(x.name) out.push(String(x.name)); else { for(const k of ["father","mother"]) if(x[k]) out.push(...refIds(x[k])); } } else out.push(String(x)); } return out; }
function resolve(ref){ if(ref==null) return null; const s=String(ref); if(D.byId.has(s)) return D.byId.get(s); const l=s.toLowerCase(); return D.people.find(p=>p.name.toLowerCase()===l)||D.byId.get(slug(s))||null; }

function sortChildrenList(kids){
  if(!kids||kids.length<2) return kids;
  const all=kids.every(c=>c.siblingOrder!=null);
  kids.sort((a,b)=>{
    const ao=a.siblingOrder, bo=b.siblingOrder;
    const ay=a.birth&&a.birth.year, by=b.birth&&b.birth.year;
    if(all) return (ao-bo) || a.name.localeCompare(b.name);
    if(ay&&by&&ay!==by) return ay-by;
    if(ay&&by){ if(ao!=null&&bo!=null&&ao!==bo) return ao-bo; return a.name.localeCompare(b.name); }
    if(ao!=null&&bo!=null&&ao!==bo) return ao-bo;
    if(ay&&!by) return -1;
    if(!ay&&by) return 1;
    if(ao!=null&&bo==null) return -1;
    if(ao==null&&bo!=null) return 1;
    return a.name.localeCompare(b.name);
  });
  return kids;
}
function linkAll(){
  for(const p of D.people){
    let f=null,m=null;
    for(const r of refIds(p._fatherRef)) f=f||resolve(r);
    for(const r of refIds(p._motherRef)) m=m||resolve(r);
    const pr=p._parentsRef;
    if(pr&&typeof pr==="object"&&!Array.isArray(pr)){ f=f||resolve(refIds(pr.father)[0]); m=m||resolve(refIds(pr.mother)[0]); }
    else for(const r of refIds(pr)){ const q=resolve(r); if(!q||q===f||q===m) continue; if(q.sex==="F"&&!m) m=q; else if(q.sex==="M"&&!f) f=q; else if(!f) f=q; else if(!m) m=q; }
    p.father=f; p.mother=m; p.parents=[f,m].filter(Boolean);
  }
  for(const p of D.people){
    p.spouses=[];
    for(const r of refIds(p._spouseRef)){
      const q=resolve(r);
      if(!q){ console.warn("spouseIds: missing id "+r+" on "+p.id); continue; }
      if(q!==p&&!p.spouses.includes(q)) p.spouses.push(q);
    }
    for(const r of refIds(p._childRef)){ const c=resolve(r); if(c&&!c.parents.includes(p)){ if(p.sex==="F"){ if(!c.mother) c.mother=p; } else if(p.sex==="M"){ if(!c.father) c.father=p; } else if(!c.father) c.father=p; else if(!c.mother) c.mother=p; c.parents=[c.father,c.mother].filter(Boolean);} }
  }
  for(const p of D.people) for(const q of p.parents) if(!q.children.includes(p)) q.children.push(p);
  for(const p of D.people){ if(p.father&&p.mother){ if(!p.father.spouses.includes(p.mother)) p.father.spouses.push(p.mother); if(!p.mother.spouses.includes(p.father)) p.mother.spouses.push(p.father);} }
  for(const p of D.people){ if(!p.sex){ if(p.children.some(c=>c.father===p)) p.sex="M"; else if(p.children.some(c=>c.mother===p)) p.sex="F"; } }
  for(const p of D.people) sortChildrenList(p.children);
}
function findCenter(){
  let kids=asArr(D.site.center_ids||D.site.kids).map(resolve).filter(Boolean);
  if(!kids.length) kids=KIDS.map(k=>D.people.find(p=>p.given.toLowerCase()===k||p.name.toLowerCase().split(/\s+/)[0]===k)).filter(Boolean);
  D.kids=kids;
  const k=kids.find(x=>x.father||x.mother);
  D.father=k?.father||D.people.find(p=>/^steven\b/i.test(p.name)&&/miori/i.test(p.name))||null;
  D.mother=k?.mother||D.people.find(p=>/^emmalie\b/i.test(p.name))||null;
  D.slots=new Map(); D.slotOf=new Map();
  const put=(n,p,g)=>{ if(!p||g>12) return; D.slots.set(n,p); if(!D.slotOf.has(p.id)) D.slotOf.set(p.id,n); put(2*n,p.father,g+1); put(2*n+1,p.mother,g+1); };
  put(2,D.father,1); put(3,D.mother,1);
  const brByQuad={4:"miori",5:"swindler",6:"patterson",7:"thomas"};
  for(const [n,p] of D.slots){ const g=Math.floor(Math.log2(n)); if(g>=2&&!p.branch) p.branch=brByQuad[n>>(g-2)]; }
  for(let pass=0;pass<4;pass++) for(const p of D.people){ if(p.branch||D.kids.includes(p)||p===D.father||p===D.mother) continue; const q=p.parents.find(x=>x.branch)||p.children.find(x=>x.branch); if(q) p.branch=q.branch; }
}
function genFromKids(p){ const n=D.slotOf.get(p.id); return n?Math.floor(Math.log2(n)):null; }

function normEvent(e,i){
  const date=text(first(e,["date","when","year"])); const year=parseYear(date)||parseYear(e.year)||parseYear(e.start);
  return {id:e.id||"e"+i,year,date:date||(year?String(year):""),md:parseMD(date),title:text(first(e,["title","event","label","name","headline"])),desc:first(e,["description","detail","text","details","summary","body"]),
    place:text(first(e,["place","location","where"])),kind:String(first(e,["type","category","kind"])||"event").toLowerCase(),confidence:normConf(text(first(e,["confidence","status"]))),
    people:refIds(first(e,["people","person_ids","persons","person","who"])).map(resolve).filter(Boolean),branch:normBranch(first(e,["branch","side","line"])),
    sources:asArr(first(e,["sources","source","source_ids"])),raw:e};
}
function normStory(s,i){ return {images:normStoryImages(s),id:String(s.id||slug(s.title)||"s"+i),title:text(first(s,["title","name","headline"]))||"A family story",body:first(s,["body","paragraphs","text","content","story","markdown","description"]),quote:s.quote&&typeof s.quote==="object"?s.quote:(s.quote?{text:String(s.quote)}:null),link:text(s.link),
  summary:text(first(s,["summary","teaser","kid_version","short"])),year:text(first(s,["year","date","era"])),confidence:normConf(text(first(s,["confidence","status"]))),
  people:refIds(first(s,["people","person_ids","persons","person"])).map(resolve).filter(Boolean),branch:normBranch(first(s,["branch","side","line"])),
  tags:asArr(first(s,["tags","tag","category"])).map(text),image:text(first(s,["image","photo"])),sources:asArr(first(s,["sources","source","source_ids"])),funFact:text(first(s,["fun_fact","did_you_know"]))}; }
function normSource(s,i){ if(typeof s==="string") return {id:"S"+(i+1),title:s}; return {id:String(first(s,["id","key","ref"])??"S"+(i+1)),title:text(first(s,["title","name","citation","label"]))||"Source",url:text(first(s,["url","link","href"]))||text(asArr(s.urls)[0]),urls:asArr(s.urls).map(String),
  type:text(first(s,["kind","type","category"])),repo:text(first(s,["repository","publisher","site","archive"])),notes:first(s,["notes","note","detail","description","summary"]),accessed:text(first(s,["accessed","date_accessed","retrieved"])),date:text(first(s,["date","year"]))}; }

let _ready=false;
async function load(){
  const [pp,tl,st,sr,fa,pl,si]=await Promise.all(["people","timeline","stories","sources","facts","places","site"].map(n=>getJSON(`data/${n}.json`))); D.overrides=await getJSON("data/overrides.json").catch(()=>null)||{};
  D.site=si||(pp&&!Array.isArray(pp)&&pp.site)||{}; if(pp&&pp.fanChart){ D.fan=pp.fanChart; if(!D.site.center_ids&&pp.fanChart.center) D.site.center_ids=pp.fanChart.center.ids; } if(pp&&pp.title&&!D.site.title) D.site.title=pp.title; D.confKey=(pp&&pp.confidenceKey)||{}; D.lines=(D.fan&&D.fan.lines)||{}; D.unknownSlots=new Set(((D.fan&&D.fan.unknownSlots)||[]).map(x=>x.ahnentafel));
  D.people=listFrom(pp,["people","persons","individuals"]).map(normPerson);
  const seen=new Set(); for(const p of D.people){ while(seen.has(p.id)) p.id+="-x"; seen.add(p.id); D.byId.set(p.id,p); if(!D.byId.has(slug(p.id))) D.byId.set(slug(p.id),p); }
  linkAll(); findCenter();
  D.sources=listFrom(sr,["sources"]).map(normSource); for(const s of D.sources){ D.srcById.set(s.id,s); D.srcById.set(s.id.toLowerCase(),s); }
  D.stories=listFrom(st,["stories"]).map(normStory);
  D.timeline=listFrom(tl,["events","timeline"]).map(normEvent);
  D.facts=listFrom(fa,["facts"]).map(f=>({t:text(f),p:f&&typeof f==="object"&&f.person?D.byId.get(f.person)||null:null,l:f&&typeof f==="object"?text(f.label):""})).filter(f=>f.t);
  D.places=listFrom(pl,["places"]); D.route=pl&&!Array.isArray(pl)?(pl.michele1903Route||null):null;
  buildEvents(); buildAlbum(); buildSearch();
  _ready=true;
}
function buildEvents(){
  const ev=[...D.timeline];
  const hasCurated=(p,yr,re)=>D.timeline.some(e=>e.year===yr&&(e.people||[]).includes(p)&&re.test(e.title+" "+e.kind));
  for(const p of D.people){
    if(p.birth.year&&!hasCurated(p,p.birth.year,/\b(born|birth|baptiz)/i)) ev.push({year:p.birth.year,date:p.birth.date,md:parseMD(p.birth.date),title:`${p.name} is born`,place:p.birth.place,kind:"birth",people:[p],branch:p.branch,confidence:p.confidence});
    if(p.death.year&&!hasCurated(p,p.death.year,/\b(die[sd]?|death|buried|pass(ed|es))/i)) ev.push({year:p.death.year,date:p.death.date,md:parseMD(p.death.date),title:`${p.name} dies`,place:p.death.place,kind:"death",people:[p],branch:p.branch,confidence:p.confidence});
    if(p.sex!=="F") for(const m of asArr(p.marriage)){ const e=evt(m,[],[],{}); const sp=m&&typeof m==="object"&&m.spouse?text(m.spouse):(p.spouses[0]?.name||""); if(e.year&&!hasCurated(p,e.year,/\b(marr(ies|ied|iage)|wed)/i)) ev.push({year:e.year,date:e.date,md:parseMD(e.date),title:`${p.name} marries${sp?" "+sp:""}`,place:e.place,kind:"marriage",people:[p,...p.spouses.slice(0,1)],branch:p.branch,confidence:(m&&typeof m==="object"&&m.confidence)||p.confidence}); }
  }
  for(const e of ev){ if(!e.branch) e.branch=(e.people||[]).map(p=>p.branch).find(Boolean)||""; }
  D.events=ev.filter(e=>e.year).sort((a,b)=>a.year-b.year||(a.md?.m||0)-(b.md?.m||0)||(a.md?.d||0)-(b.md?.d||0));
}

/* ---------- relationships ---------- */
function ancestorsOf(p){ const m=new Map([[p.id,{d:0,path:[p]}]]); const q=[p]; while(q.length){ const x=q.shift(); const cur=m.get(x.id); for(const y of x.parents){ if(!m.has(y.id)){ m.set(y.id,{d:cur.d+1,path:[...cur.path,y]}); q.push(y);} } } return m; }
const ord=n=>{ const s=["th","st","nd","rd"], v=n%100; return n+(s[(v-20)%10]||s[v]||s[0]); };
/* up to three greats are spelled out; past that the usual genealogy form reads better: "4th great-grandfather" = great-great-great-great-grandfather */
const greats=n=>n<=0?"":n<=3?"great-".repeat(n):`${ord(n)} great-`;
const g3=(sex,m,f,n)=>sex==="M"?m:sex==="F"?f:n;
function relName(da,db,a){ const s=a.sex;
  if(da===0&&db===0) return "the same person";
  if(da===0){ if(db===1) return g3(s,"father","mother","parent"); return greats(db-2)+g3(s,"grandfather","grandmother","grandparent"); }
  if(db===0){ if(da===1) return g3(s,"son","daughter","child"); return greats(da-2)+g3(s,"grandson","granddaughter","grandchild"); }
  if(da===1&&db===1) return g3(s,"brother","sister","sibling");
  if(da===1) return greats(db-2)+g3(s,"uncle","aunt","aunt or uncle");
  if(db===1) return greats(da-2)+g3(s,"nephew","niece","niece or nephew");
  const deg=Math.min(da,db)-1, rem=Math.abs(da-db);
  return `${ord(deg)} cousin${rem?` ${rem===1?"once":rem===2?"twice":rem+" times"} removed`:""}`;
}
/* describes A as B's ___ */
function relate(a,b,depth){
  if(!a||!b) return null; if(a===b) return {label:"the same person",path:[a],da:0,db:0};
  const A=ancestorsOf(a),B=ancestorsOf(b); let best=null;
  for(const [id,x] of A){ const y=B.get(id); if(y&&(!best||x.d+y.d<best.x.d+best.y.d)) best={x,y}; }
  if(best){ const path=[...best.x.path,...best.y.path.slice(0,-1).reverse()]; return {label:relName(best.x.d,best.y.d,a),path,da:best.x.d,db:best.y.d}; }
  if(a.spouses.includes(b)) return {label:g3(a.sex,"husband","wife","spouse"),path:[a,b]};
  if(depth) return null;
  for(const s of a.spouses){ const r=relate(s,b,1); if(r&&r.da!=null) return {label:`${g3(a.sex,"Husband","Wife","Spouse")} of ${b.given}'s ${r.label} ${inlawCallName(s)}`.trim(),path:[a,...r.path],inlaw:true,through:s}; }
  for(const s of b.spouses){ const r=relate(a,s,1); if(r&&r.da!=null) return {label:`${r.label} of ${b.given}'s ${g3(s.sex,"husband","wife","spouse")}`,path:[...r.path,b],inlaw:true,through:s}; }
  return null;
}
function kidsNames(){ return D.kids.length?D.kids.map(k=>k.given):["Gibson","Pearson","Jamesyn","Ellisyn"]; }
function stevenOf(){ return D.father||D.people.find(p=>p.id==="steven")||null; }
function emmalieOf(){ return D.mother||D.people.find(p=>p.id==="emmalie")||null; }
function relDist(r){ if(!r) return Infinity; return (r.da??99)+(r.db??99); }
function relNeutralFallback(s){
  s=String(s||"").trim();
  if(!s) return "";
  if(/\b(the kids|to the kids|your|you|dad|mom)\b/i.test(s)) return "";
  if(/^(steven|emmalie)\b/i.test(s)) return s;
  return "";
}
function throughSlot(p){
  const n=D.slotOf.get(p.id);
  if(!n||n<2) return null;
  let x=n; while(x>3) x>>=1;
  if(x===2) return "Steven";
  if(x===3) return "Emmalie";
  return null;
}
function pickRelAnchor(p){
  const st=stevenOf(), em=emmalieOf();
  const rs=st?relate(p,st):null, re=em?relate(p,em):null;
  const slot=throughSlot(p);
  if(slot==="Steven"&&rs&&!rs.inlaw) return {who:"Steven",rel:rs,why:"fan-slot-steven"};
  if(slot==="Emmalie"&&re&&!re.inlaw) return {who:"Emmalie",rel:re,why:"fan-slot-emmalie"};
  const opts=[];
  if(rs) opts.push({who:"Steven",rel:rs,inlaw:!!rs.inlaw,dist:relDist(rs)});
  if(re) opts.push({who:"Emmalie",rel:re,inlaw:!!re.inlaw,dist:relDist(re)});
  if(!opts.length) return null;
  if(opts.length===1) return {...opts[0],why:opts[0].inlaw?"only-inlaw":"only-blood"};
  opts.sort((a,b)=> (a.inlaw-b.inlaw)||(a.dist-b.dist)||a.who.localeCompare(b.who));
  const tied=opts[0].inlaw===opts[1].inlaw&&opts[0].dist===opts[1].dist;
  return {...opts[0],why:tied?"tied-shorter-or-name": (opts[0].inlaw!==opts[1].inlaw?"prefer-blood":"shorter-path"),alt:opts[1]};
}
function firstGiven(p){
  if(!p) return "";
  const skip=/^(mr|mrs|ms|miss|dr|rev)\.?$/i;
  const raw=String(p.given||"").trim();
  if(raw&&!skip.test(raw)) return raw.split(/\s+/)[0];
  const n=String(p.name||"").replace(/"[^"]*"/g,"").replace(/\([^)]*\)/g,"");
  const parts=n.split(/\s+/).filter(w=>w&&!skip.test(w));
  return parts[0]||"";
}
function inlawCallName(p){
  if(!p) return "";
  const nick=String(p.nickname||"").trim();
  if(nick) return nick;
  return firstGiven(p);
}
function parentCallName(p){
  if(!p) return "";
  const nick=String(p.nickname||"").trim();
  const first=nick||firstGiven(p);
  const sur=String(p.surname||"").trim();
  if(first&&sur&&!new RegExp("\\b"+sur.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")+"$","i").test(first)) return (first+" "+sur).trim();
  return first||p.name||"";
}
function parentLinkLabel(p){
  if(!p) return "";
  if((p.mother&&p.mother.id==="marsha-miori")||(p.father&&p.father.id==="marsha-miori")) return "";
  const par=p.father||p.mother;
  if(!par) return "";
  const child=p.sex==="F"?"daughter":p.sex==="M"?"son":"child";
  const name=parentCallName(par);
  return name?name+"'s "+child:"";
}
function formatAnchoredRel(who, label){
  label=String(label||"").trim();
  if(!label) return "";
  const poss=who+"'s ";
  if(label.toLowerCase().includes(poss.toLowerCase())) return label;
  return poss+label;
}
function toKids(p){
  if(!p) return "";
  if(D.kids.includes(p)){
    const child=p.sex==="F"?"daughter":p.sex==="M"?"son":"child";
    return "Steven and Emmalie's "+child;
  }
  if(p===stevenOf()||p===emmalieOf()||p.id==="steven"||p.id==="emmalie") return "";
  const pick=pickRelAnchor(p);
  if(pick) return formatAnchoredRel(pick.who, pick.rel.label);
  const viaParent=parentLinkLabel(p);
  if(viaParent) return viaParent;
  return relNeutralFallback(p.relToKids);
}

/* ---------- search ---------- */
let SI=[];
/* search text: lowercase, no accents, no periods or quotes, so "ej" finds E.J. and "jose" finds José */
const snorm=s=>String(s??"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[."'\u2018\u2019\u201c\u201d]/g,"");
function buildSearch(){ SI=[];
  for(const p of D.people) SI.push({person:1,label:p.name,sub:life(p)||toKids(p)||"Relative",href:`#/person/${encodeURIComponent(p.id)}`,t:[p.name,p.nickname,p.maiden,p.birth.place,p.death.place,p.occupation,text(p.notes)].join(" ").toLowerCase()});
  for(const ph of (D.album||[])) SI.push({label:ph.caption||ph.id||"Photograph",sub:"Family Album",href:"#/album",t:[ph.caption,ph.credit,(ph.people||[]).map(x=>x.name).join(" "),ph.date].join(" ").toLowerCase()});
  for(const s of D.stories) SI.push({label:s.title,sub:"Story",href:`#/stories/${encodeURIComponent(s.id)}`,t:[s.title,s.summary,text(s.body)].join(" ").toLowerCase()});
  for(const s of D.sources) SI.push({label:s.title,sub:"Source "+s.id,href:`#/sources/${encodeURIComponent(s.id)}`,t:[s.id,s.title,s.repo,text(s.notes)].join(" ").toLowerCase()});
  for(const e of D.timeline) SI.push({label:e.title,sub:(e.date||"")+" · Chronology",href:`#/timeline`,t:[e.title,text(e.desc),e.place].join(" ").toLowerCase()});
  for(const g of placeGroups()) SI.push({label:g.name,sub:"Place",href:`#/map/${encodeURIComponent(g.name)}`,t:g.name.toLowerCase()});
  SI.push({label:"Michele Miori: The Journey to America, 1903",sub:"Exhibition",href:"michele-1903/",t:"michele miori journey america 1903 la bretagne ellis island ship exhibit"});
}
let _searchReturn=null;
function openSearch(){ _searchReturn=document.activeElement; const s=$("#search"); s.hidden=false; const i=$("#searchInput"); i.value=""; renderSearch(""); i.focus(); }
function closeSearch(){ const s=$("#search"); if(s.hidden) return; s.hidden=true; if(_searchReturn&&typeof _searchReturn.focus==="function") try{ _searchReturn.focus(); }catch(e){} _searchReturn=null; }
function renderSearch(q){ q=snorm(q.trim()); const box=$("#searchResults");
  if(SI.length&&SI[0].l===undefined) for(const x of SI){ x.l=snorm(x.label); x.t=snorm(x.t); }
  const words=q.split(/\s+/).filter(Boolean);
  const score=x=>{ const s=x.l.startsWith(q)?3:x.l.includes(q)?2:words.every(w=>x.t.includes(w))?1:0; return s&&x.person?s+1.5:s; }; /* people rank above photos and sources that match as well */
  const res=q?SI.map(x=>({x,s:score(x)})).filter(r=>r.s).sort((a,b)=>b.s-a.s).slice(0,30).map(r=>r.x):SI.slice(0,8);
  box.innerHTML=res.length?res.map((r,i)=>`<a href="${r.href}" role="option" class="${i===0?"sel":""}"><span>${esc(r.label)}</span><small>${esc(r.sub)}</small></a>`).join(""):`<p class="muted small" style="padding:.85rem .5rem;margin:0">Nothing found for "${esc(q)}".</p>`;
}

/* ---------- places ---------- */
let _pg=null;
const reEsc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
let _pal=null;
const pjName=pj=>String(pj.name).replace(/\s*\(.*?\)\s*/g," ").replace(/\s+,/g,",").trim();
function palias(){ if(_pal) return _pal; _pal=[]; for(const pj of D.places){ if(!pj||!pj.name||pj.lat==null) continue; const full=pjName(pj).toLowerCase(); const seg=full.split(",")[0].trim(); _pal.push({pj,full,seg}); } _pal.sort((a,b)=>b.full.length-a.full.length); return _pal; }
function geocode(s){ s=String(s||"").toLowerCase().replace(/^\s*(near|probably|possibly|likely)\s+/,"").trim(); if(!s) return null;
  for(const a of palias()){ if(s.includes(a.full)||new RegExp("^"+reEsc(a.seg)+"($|[^a-z])").test(s)) return {name:pjName(a.pj),lat:+a.pj.lat,lng:+(a.pj.lng??a.pj.lon),id:a.pj.id}; }
  for(const [name,lat,lng,al] of window.GAZETTEER){ for(const a of al){ if(new RegExp("(^|[^a-z])"+reEsc(a.trim())+"($|[^a-z])").test(s)) return {name,lat,lng}; } } return null; }
function placeGroups(){ if(_pg) return _pg; const m=new Map();
  const add=(str,item)=>{ const g=geocode(str); if(!g) return; if(!m.has(g.name)) m.set(g.name,{...g,items:[],branches:{}}); const G=m.get(g.name); G.items.push(item); if(item.branch) G.branches[item.branch]=(G.branches[item.branch]||0)+1; };
  for(const p of D.people){ for(const [k,lab] of [["birth","Born"],["death","Died"],["burial","Buried"]]) if(p[k].place) add(p[k].place,{p,lab,year:p[k].year,branch:p.branch}); }
  for(const e of D.timeline) if(e.place) add(e.place,{e,lab:e.title,year:e.year,branch:e.branch});
  for(const pj of D.places) if(pj&&pj.name&&pj.lat!=null){ const nm=pjName(pj); const G=m.get(nm)||{name:nm,lat:+pj.lat,lng:+(pj.lng??pj.lon),items:[],branches:{}}; G.full=pj.name; G.note=text(pj.note||pj.description||pj.why); G.group=String(pj.group||pj.branch||""); const b=normBranch(G.group); if(b) G.branches[b]=(G.branches[b]||0)+0.5; m.set(nm,G); }
  _pg=[...m.values()]; return _pg; }

/* ---------- archival desk notes / almanac / exhibit thumb ---------- */
function maxGen(){ let m=0; for(const n of D.slots.keys()) m=Math.max(m,Math.floor(Math.log2(n))); return m; }
function dykList(){ const out=D.facts.map(f=>f.p?{t:f.t,p:f.p,l:f.l}:{t:f.t});
  for(const p of D.people) for(const f of p.funFacts) out.push({t:f,p});
  for(const s of D.stories) if(s.funFact) out.push({t:s.funFact});
  const yrs=D.people.filter(p=>p.birth.year).sort((a,b)=>a.birth.year-b.birth.year);
  if(yrs[0]) out.push({t:`The earliest recorded birth year in the archive is ${yrs[0].birth.year}, more than ${new Date().getFullYear()-yrs[0].birth.year} years ago.`,p:yrs[0]});
  const pg=placeGroups(); if(pg.length>2) out.push({t:`Family records map to ${pg.length} distinct towns, parishes, and counties, including ${pg.slice(0,3).map(g=>g.name).join(", ")}.`});
  const mg=maxGen(); if(mg>2) out.push({t:`The ancestral fan chart reaches back ${mg} generations. Because each generation doubles in size, generation ${mg} alone holds ${2**mg} ancestral places.`});
  return out; }
function onThisDay(){ const t=new Date(), m=t.getMonth()+1, d=t.getDate(); const today=D.events.filter(e=>e.md&&e.md.m===m&&e.md.d===d);
  if(today.length) return {today:true,items:today.slice(0,5)};
  const doy=(mm,dd)=>Math.round((new Date(2001,mm-1,dd)-new Date(2001,0,1))/864e5); const now=doy(m,d);
  const up=D.events.filter(e=>e.md).map(e=>({e,dist:(doy(e.md.m,e.md.d)-now+365)%365})).sort((a,b)=>a.dist-b.dist).slice(0,5).map(x=>x.e);
  return {today:false,items:up}; }
function exhibitThumb(el){
  if(!el) return;
  getJSON("michele-1903/data/credits.json").then(c=>{
    const l=listFrom(c,["images","credits","items"]);
    const h=l.find(x=>/la-bretagne-1900-1915/.test(JSON.stringify(x)))||l.find(x=>/hero/i.test(JSON.stringify(x)))||l.find(x=>/bretagne/i.test(JSON.stringify(x)))||l[0];
    const fl=h&&Array.isArray(h.files)?(h.files.find(x=>x.width<=1400)||h.files[h.files.length-1]):null;
    const f=fl?(fl.jpg||fl.webp):(h&&text(first(h,["file","filename","src","path","image","local"])));
    if(!f) return;
    const url=`michele-1903/images/${f.replace(/^.*images\//,"")}`;
    if(el.tagName==="IMG"){
      el.src=url;
      if(fl&&fl.width&&fl.height){ el.width=fl.width; el.height=fl.height; }
    } else {
      el.style.backgroundImage=`url("${url}")`;
    }
  });
}

/* ---------- views ---------- */
const V={};
function setTitle(t){ document.title=t?`${t} | Steven Miori's Family Tree`:"Steven Miori's Family Tree"; }
function emptyState(msg){ return `<div class="empty-state">${msg||"The family researchers are still compiling this section."}</div>`; }

function pickHomeStories(){
  const preferred=["miori-mountain-town-to-texas","coach-ej","robert-purple-heart","cora-selma","nick-million-pines","arthur-rudwick-ireland"];
  const picked=[];
  const usedBranches=new Set();
  for(const id of preferred){
    const s=D.stories.find(x=>x.id===id);
    if(s&&!picked.includes(s)&&(!s.branch||!usedBranches.has(s.branch))){
      picked.push(s);
      if(s.branch) usedBranches.add(s.branch);
    }
    if(picked.length===4) return picked;
  }
  for(const s of D.stories){
    if(!picked.includes(s)) picked.push(s);
    if(picked.length===4) break;
  }
  return picked;
}

function pickHomePhotos(){
  const album=D.album||[];
  if(!album.length) return {hero:null,strip:[]};
  const findPh=pat=>album.find(ph=>pat.test(ph.id+" "+ph.src));
  const hero=findPh(/ej-marilyn-car/)||findPh(/ej-family-078/)||album[0];
  const stripPats=[/sylvan-boxing-1949/,/edgar-swindler-sr/,/genevieve-lee-miori/,/patterson-extended-family/];
  const strip=[];
  for(const pat of stripPats){
    const hit=findPh(pat);
    if(hit&&hit!==hero&&!strip.includes(hit)) strip.push(hit);
  }
  for(const ph of album){
    if(strip.length>=4) break;
    if(ph!==hero&&!strip.includes(ph)) strip.push(ph);
  }
  return {hero,strip};
}

function homeHeroHTML(h){
  const dim=h.width&&h.height?` width="${+h.width}" height="${+h.height}"`:"";
  const set=(big,small)=>small?`${esc(small)} 1200w, ${esc(big)} ${+h.width||2400}w`:esc(big);
  const img=`<picture>${h.webp?`<source type="image/webp" srcset="${set(h.webp,h.webpSmall)}" sizes="(max-width: 920px) 100vw, 50vw">`:""}<img src="${esc(h.srcSmall||h.src)}" srcset="${set(h.src,h.srcSmall)}" sizes="(max-width: 920px) 100vw, 50vw" alt="${esc(h.caption||"")}" fetchpriority="high" decoding="async"${dim}></picture>`;
  const credit=h.credit?(/^https?:/.test(h.source||"")?`<a href="${esc(h.source)}" target="_blank" rel="noopener">${esc(h.credit)}</a>`:esc(h.credit))+(h.license?`, ${esc(h.license.toLowerCase())}`:""):"";
  return `
    <figure class="home-hero-photo">
      ${h.link?`<a class="home-hero-photo-link" href="${esc(h.link)}" aria-label="${esc(h.linkLabel||"Open")}">${img}</a>`:img}
      <figcaption>
        <span class="home-hero-photo-caption">${esc(h.caption||"")}</span>
        <span class="home-hero-photo-meta">${credit?`<span class="home-hero-photo-credit">${credit}</span>`:""}${h.link?`<a class="home-hero-photo-more" href="${esc(h.link)}">${esc(h.linkLabel||"Read more")} &rarr;</a>`:""}</span>
      </figcaption>
    </figure>`;
}

const ROMAN=["I","II","III","IV"];

// Discovery links use permanent story IDs so a favorite can be bookmarked.
function discoveries(){
  return (D.site.discoveries||[]).flatMap(card=>{
    const story=D.stories.find(s=>s.id===card.story);
    const photo=story?.images.find(ph=>ph.id===card.image);
    return photo?[{...card,story,photo}]:[];
  });
}
function surpriseLink(){
  const deck=discoveries();
  if(!deck.length) return "";
  const card=deck[Math.floor(Math.random()*deck.length)];
  return `<a class="btn ghost" href="#/discover/${esc(card.story.id)}">Surprise me</a>`;
}
V.discover=id=>{
  const deck=discoveries();
  if(!deck.length) return V.stories();
  const pos=Math.max(0,deck.findIndex(c=>c.story.id===id));
  const {question,answer,story,photo,sources}=deck[pos];
  const next=deck[(pos+1)%deck.length];
  const credit=photo.license&&photo.credit.toLowerCase().includes(photo.license.toLowerCase())
    ? {...photo,license:""} : photo;
  setTitle(question);
  return `<nav class="breadcrumb"><a href="#/">← Home</a> / <a href="#/stories">All stories</a></nav>
  <article class="discovery">
    <div>
      <span class="eyebrow">${esc(BR[story.branch])} line · Discovery ${pos+1} of ${deck.length}</span>
      <h1>${esc(question)}</h1>
      <details>
        <summary>Reveal the answer</summary>
        <p>${esc(answer)} ${srcLinks("("+sources.join(", ")+")")}</p>
        <a class="link-arrow" href="#/stories/${esc(story.id)}">${esc(story.title)} →</a>
      </details>
      <a class="btn ghost" href="#/discover/${esc(next.story.id)}">Next discovery →</a>
    </div>
    <figure>
      <button class="photo-open" data-photo-index="0" aria-label="Enlarge photograph">
        <img src="${esc(photo.src)}" width="${photo.width}" height="${photo.height}" alt="${esc(photo.caption)}">
      </button>
      <figcaption class="photo-meta">${storyCreditHTML(credit)}</figcaption>
    </figure>
  </article>`;
};
V.discoverAfter=id=>{
  const deck=discoveries();
  const card=deck.find(c=>c.story.id===id)||deck[0];
  if(!card) return V.storiesAfter();
  bindPhotoLightbox([storyImageItem(card.photo)]);
};

function mountSelmaRates(){
  const table=D.site.selmaRates, anchor=$(".essay .prose details");
  if(!table||!anchor) return;
  const cities=Object.keys(table.cities);
  const panel=document.createElement("section");
  panel.className="selma-rates";
  panel.innerHTML=`<span class="eyebrow">Selma, Alabama · March 1949</span>
    <h2>What would a call cost?</h2>
    <label>From Selma to<select id="call-city">${cities.map(city=>`<option>${esc(city)}</option>`).join("")}</select></label>
    <label>Who can answer?<select id="call-type"><option>Anyone at the number</option><option>One particular person</option></select></label>
    <output aria-live="polite" for="call-city call-type"></output>
    <p class="small">Initial charge before federal tax. Night rates ran from 6 p.m. to 4:30 a.m. and all day Sunday.
    <a target="_blank" rel="noopener" href="${esc(table.scan)}">See the original rate sheet</a> ${srcLinks("("+table.source+")")}</p>`;
  anchor.after(panel);
  const price=n=>n<100?n+"¢":"$"+(n/100).toFixed(2);
  function update(){
    const row=table.cities[$("#call-city",panel).value];
    const i=$("#call-type",panel).selectedIndex*2;
    $("output",panel).innerHTML=`<span>Weekday<strong>${price(row[i])}</strong></span><span>Night or Sunday<strong>${price(row[i+1])}</strong></span>`;
  }
  panel.addEventListener("change",update);
  update();
}

V.home=()=>{
  setTitle("");
  const pg=placeGroups();
  const dyk=dykList();
  const otd=onThisDay();
  const branches=["miori","swindler","patterson","thomas"].map((b,idx)=>{
    const ps=D.people.filter(p=>p.branch===b);
    const old=ps.filter(p=>p.birth.year).sort((a,c)=>a.birth.year-c.birth.year)[0];
    return {b,roman:ROMAN[idx],ps,old};
  });
  const featuredStories=pickHomeStories();
  const {hero:heroPh,strip:stripPh}=pickHomePhotos();
  const album=D.album||[];
  const heroIdx=heroPh?album.indexOf(heroPh):-1;

  const kidsMarkup=D.kids.length
    ? D.kids.map(k=>plink(k,k.given)).join('<span class="home-kids-sep" aria-hidden="true">·</span>')
    : kidsNames().map(esc).join('<span class="home-kids-sep" aria-hidden="true">·</span>');

  const directory=[
    ["#/tree","Ancestral Fan Chart",`${maxGen()||"Many"} generations radiating outward from Steven and Emmalie's children.`],
    ["#/family","Family Tree","Parents, children, aunts, uncles and cousins around anyone you tap."],
    ["#/people","Directory of Relatives","Search and filter every recorded person by family line, birth year, or certainty."],
    ["#/album","Family Album","Every family photograph, with who is in it and when it was taken."],
    ["#/stories","Family Stories","Short true stories about the people in the tree, each tied to its records."],
    ["#/timeline","Family Chronology","Centuries of births, marriages, crossings, and milestones arranged in sequence."],
    ["#/map","Atlas of Places","Every town, parish, and county named in the records, with migration arcs."],
    ["#/related","Kinship Calculator","Select any two relatives to trace their blood or marriage connection."],
    ["#/play","Parlour Quiz & Passport","Test your knowledge of family history and collect stamps from ancestral places."]
  ];

  return `
  <section class="home-hero reveal">
    <div class="home-hero-copy">
      <span class="eyebrow">Four Lines, One Family Archive</span>
      <h1>${esc(D.site.title||"Steven Miori's Family Tree")}</h1>
      <p class="lede">${esc(D.site.tagline||"From the mountains of Trentino to the Texas coast, from England and Ireland to the pine woods of Alabama. This is where we come from.")}</p>
      <div class="home-dedication">
        <span class="home-dedication-label">Centered on Steven &amp; Emmalie's children</span>
        <span class="home-kids-links">${kidsMarkup}</span>
      </div>
      <div class="home-ctas">
        <a class="btn" href="#/tree">Explore the Fan Chart</a>
        <a class="btn ghost" href="#/album">Open the Family Album</a>
        ${surpriseLink()}
      </div>
    </div>
    ${D.site.homeHero&&D.site.homeHero.src?homeHeroHTML(D.site.homeHero):heroPh?`
    <figure class="home-frontispiece">
      <button type="button" class="photo-open" data-album-index="${heroIdx}" aria-label="Enlarge photograph: ${esc(heroPh.alt)}">
        <img src="${esc(heroPh.src)}" alt="${esc(heroPh.alt)}" fetchpriority="high" decoding="async"${heroPh.width&&heroPh.height?` width="${heroPh.width}" height="${heroPh.height}"`:""}>
      </button>
      <figcaption>
        <span>${esc(truncate(heroPh.caption,96))}</span>
        ${heroPh.date?`<span class="plate-tag">${esc(fdate(heroPh.date))}</span>`:""}
      </figcaption>
    </figure>`:""}
  </section>

  <nav class="ledger reveal" aria-label="Archive totals">
    <a class="ledger-item" href="#/people"><b>${D.people.length||"..."}</b><span>Relatives on File</span></a>
    <a class="ledger-item" href="#/tree"><b>${maxGen()||"..."}</b><span>Generations Traced</span></a>
    <a class="ledger-item" href="#/timeline"><b>${D.events.length?D.events[0].year:"..."}</b><span>Earliest Record</span></a>
    <a class="ledger-item" href="#/map"><b>${pg.length||"..."}</b><span>Mapped Places</span></a>
    <a class="ledger-item" href="#/album"><b>${album.length||"..."}</b><span>Photographs</span></a>
    <a class="ledger-item" href="#/stories"><b>${D.stories.length||"..."}</b><span>Family Stories</span></a>
  </nav>

  <a class="exhibit-spread reveal" href="michele-1903/">
    <div class="exhibit-copy">
      <span class="eyebrow">Featured Archival Exhibition</span>
      <h2>Michele Miori: The Journey to America, <em>1903</em></h2>
      <p>Step aboard the SS La Bretagne and follow the winter crossing from Mori and Le Havre to Ellis Island and Victoria, Texas, documented through original passenger manifests, route maps, and 1903 Library of Congress film.</p>
      <span class="link-arrow">Enter the 1903 Exhibition →</span>
    </div>
    <figure class="exhibit-plate">
      <img data-exhibit-img alt="Archival photograph of the steamship SS La Bretagne" loading="lazy" decoding="async">
      <figcaption>SS La Bretagne · Compagnie Générale Transatlantique</figcaption>
    </figure>
  </a>

  <section class="section reveal">
    <div class="section-head">
      <div>
        <span class="eyebrow">Ancestral Quarters</span>
        <h2>The Four Family Lines</h2>
      </div>
      <a class="link-arrow" href="#/tree">View on the Fan Chart →</a>
    </div>
    <div class="branches-editorial">
      ${branches.map(x=>`
      <a class="branch-col" href="#/people?branch=${x.b}">
        <div>
          <div class="branch-num"><i class="branch-dot dot-${x.b}"></i><span>Line ${x.roman}</span></div>
          <h3>${BR[x.b]}</h3>
          <p class="branch-origin">${esc(BRORIGIN[x.b]||"")}</p>
        </div>
        <div class="branch-meta">
          <strong>${x.ps.length} ${x.ps.length===1?"relative":"relatives"}</strong> recorded${x.old?`<br>Earliest: ${esc(x.old.name)} (${x.old.birth.year})`:""}
        </div>
      </a>`).join("")}
    </div>
  </section>

  ${featuredStories.length?`
  <section class="section section-rule reveal">
    <div class="section-head">
      <div>
        <span class="eyebrow">Chronicles &amp; Biographies</span>
        <h2>Selected Family Stories</h2>
      </div>
      <a class="link-arrow" href="#/stories">All ${D.stories.length} Stories →</a>
    </div>
    <div class="home-stories">
      ${featuredStories.map(s=>`
      <article class="home-story">
        <span class="eyebrow"><i class="branch-dot dot-${s.branch||s.people[0]?.branch||"other"}" style="display:inline-block;vertical-align:middle;margin-right:.4rem"></i>${esc(BR[s.branch||s.people[0]?.branch]||"Family")} Line${s.images&&s.images.length?` · ${s.images.length} ${s.images.length===1?"Photo":"Photos"}`:""}</span>
        ${storyLeadHTML(s)}
        <h3><a href="#/stories/${encodeURIComponent(s.id)}">${esc(s.title)}</a></h3>
        <p>${esc(s.summary||truncate(text(s.body),190))}</p>
        <a class="link-arrow" href="#/stories/${encodeURIComponent(s.id)}">Read Story →</a>
      </article>`).join("")}
    </div>
  </section>`:""}

  ${stripPh.length?`
  <section class="section section-rule reveal">
    <div class="section-head">
      <div>
        <span class="eyebrow">Visual Archive</span>
        <h2>From the Family Album</h2>
      </div>
      <a class="link-arrow" href="#/album">All ${album.length} Photographs →</a>
    </div>
    <div class="home-album-strip">
      ${stripPh.map(ph=>{
        const idx=album.indexOf(ph);
        return `
        <figure class="home-plate">
          <button type="button" class="photo-open" data-album-index="${idx}" aria-label="Enlarge photograph: ${esc(ph.alt)}">
            <img src="${esc(ph.src)}" alt="${esc(ph.alt)}" loading="lazy" decoding="async"${ph.width&&ph.height?` width="${ph.width}" height="${ph.height}"`:""}>
          </button>
          <figcaption>
            ${esc(truncate(ph.caption,88))}
            ${ph.date?`<span class="plate-date">${esc(fdate(ph.date))}</span>`:""}
          </figcaption>
        </figure>`;
      }).join("")}
    </div>
  </section>`:""}

  <section class="section section-rule reveal">
    <div class="home-almanac-grid">
      <div>
        <div class="section-head">
          <div>
            <span class="eyebrow">Family Almanac</span>
            <h2>${otd.today?"On This Day in Our History":"Upcoming Anniversaries"}</h2>
          </div>
          <a class="link-arrow" href="#/timeline">Full Chronology →</a>
        </div>
        ${otd.items.length?`
        <div class="almanac-list">
          ${otd.items.map(e=>`
          <div class="almanac-row">
            <div class="almanac-date">${esc(fdate(e.date,false))}${e.year?` · ${esc(e.year)}`:""}</div>
            <div class="almanac-event">
              ${esc(e.title)}${e.place?` <span class="muted">in ${esc(e.place)}</span>`:""}
              ${e.people?.[0]?` ${plink(e.people[0],"→")}`:""}
            </div>
          </div>`).join("")}
        </div>`:emptyState("Anniversaries and exact dates appear here as records are transcribed.")}
      </div>

      ${dyk.length?`
      <aside class="research-desk" aria-label="From the Research Desk">
        <span class="eyebrow">From the Research Desk</span>
        <blockquote id="dykText"></blockquote>
        <button type="button" class="btn ghost" id="dykNext">Another Note</button>
      </aside>`:""}
    </div>
  </section>

  <section class="section section-rule reveal">
    <div class="section-head">
      <div>
        <span class="eyebrow">Departments</span>
        <h2>Explore the Archive</h2>
      </div>
      <a class="link-arrow" href="#/sources">${D.sources.length} Cited Sources →</a>
    </div>
    <div class="archive-index">
      ${directory.map(([h,t,d])=>`
      <a class="index-entry" href="${h}">
        <div>
          <h3>${t}</h3>
          <p>${d}</p>
        </div>
        <span class="index-arrow" aria-hidden="true">→</span>
      </a>`).join("")}
    </div>
  </section>`;
};

V.homeAfter=()=>{
  const list=dykList();
  let i=Math.floor(Math.random()*Math.max(1,list.length));
  const show=()=>{
    const x=list[i%list.length]; if(!x) return;
    $("#dykText").innerHTML=srcLinks(esc(x.t))+(x.p?` <span class="small" style="font-style:normal;margin-left:.35rem">${plink(x.p,"Meet "+(x.l||(x.p.name.match(/"([^"]{1,12})"/)||[])[1]||x.p.given)+" →")}</span>`:"");
  };
  if($("#dykText")){ show(); $("#dykNext").onclick=()=>{ i++; show(); }; }
  exhibitThumb($("[data-exhibit-img]"));
  const album=D.album||[];
  $$("[data-album-index]").forEach(btn=>{
    btn.addEventListener("click",()=>{
      const idx=+(btn.getAttribute("data-album-index")||0);
      if(album.length&&idx>=0) openPhotoLb(album,idx,btn);
    });
  });
};

/* ----- fan chart ----- */
let fanMode=store.get("fanMode","branch");
let fanFocusBranch="";
V.tree=()=>{ setTitle("Steven and Emmalie's family"); if(!D.slots.size) return `<h1>Steven and Emmalie's family</h1>${emptyState()}`;
 return `<header class="page-header"><span class="eyebrow">Ancestral Pedigree</span><h1>Steven and Emmalie's Family</h1><p class="lede">Centered on Steven and Emmalie's four children, each outward ring steps back one generation. Select any ancestor to read their biography, click a family line below to spotlight a quarter, or zoom in to inspect outer generations.</p></header>
 <nav class="tree-tabs" aria-label="Tree views"><a href="#/tree" class="on" aria-current="page">Fan Chart</a><a href="#/family">Family Tree</a></nav>
 <div class="legend">${["miori","swindler","patterson","thomas"].map(b=>`<button type="button" class="chip${fanFocusBranch===b?" on":""}" data-fan-branch="${b}" aria-pressed="${fanFocusBranch===b?"true":"false"}"><i class="dot-${b}"></i>${BR[b]} line</button>`).join("")}<span class="chip">Translucent = probable or unproven</span><span class="chip">? = not yet identified</span></div>
 <div class="tree-wrap"><div class="tree-tools"><div class="seg" role="group" aria-label="Color by"><button type="button" data-mode="branch">By Family Line</button><button type="button" data-mode="confidence">By Certainty</button></div><div class="seg" role="group" aria-label="Zoom controls"><button type="button" id="fanZoomOut" aria-label="Zoom out">−</button><button type="button" id="fanZoomIn" aria-label="Zoom in">+</button><button type="button" id="fanReset">Reset View</button></div></div><svg id="fan" role="img" aria-label="Fan chart of ancestors"></svg></div>
 ${D.people.some(portraitOf)?`<section class="section tree-portraits"><div class="section-head"><div><span class="eyebrow">Archival Likenesses</span><h2>Relatives with Portraits</h2></div><a class="link-arrow" href="#/album">Open Full Album →</a></div><p class="muted">Portrait photographs linked to relatives on the tree. The fan chart itself remains typographic so every name stays legible.</p><div class="people-grid">${D.people.filter(portraitOf).map(pcard).join("")}</div></section>`:""}
 <section class="section"><span class="eyebrow">Completeness by Ring</span><h2>Generations Recorded</h2><p class="muted">Each generation back doubles the number of ancestors. Here is what the family research has documented so far.</p><div id="genCounter" class="gen-ledger"></div></section>`; };
V.treeAfter=()=>{ if(!$("#fan")) return; drawFan(); $$(".seg button[data-mode]").forEach(b=>{ b.classList.toggle("on",b.dataset.mode===fanMode); b.onclick=()=>{ fanMode=b.dataset.mode; store.set("fanMode",fanMode); $$(".seg button[data-mode]").forEach(x=>x.classList.toggle("on",x.dataset.mode===fanMode)); drawFan(); }; });
  $$("[data-fan-branch]").forEach(b=>{ b.onclick=()=>{ const br=b.dataset.fanBranch; fanFocusBranch=fanFocusBranch===br?"":br; $$("[data-fan-branch]").forEach(x=>{ const on=x.dataset.fanBranch===fanFocusBranch; x.classList.toggle("on",on); x.setAttribute("aria-pressed",on?"true":"false"); }); drawFan(); }; });
  const mg=maxGen(); const rows=[]; const labels=["Steven and Emmalie's children","Parents","Grandparents","Great-grandparents"];
  for(let g=0;g<=mg;g++){ let c=0,tot=0; if(g===0){ c=D.kids.length; tot=Math.max(c,4); } else { for(let n=2**g;n<2**(g+1);n++) if(D.slots.has(n)) c++; tot=2**g; } rows.push(`<div class="gen-row"><div class="gen-row-head"><span>Generation ${g} · ${esc(labels[g]||greats(g-2)+"grandparents")}</span><span class="muted">${c} of ${tot} recorded</span></div><div class="gen-bar"><div style="width:${Math.max(2,100*c/tot)}%"></div></div></div>`); }
  $("#genCounter").innerHTML=rows.join(""); };
const confColor=c=>({confirmed:"#7ec495",probable:"#d9b468",unproven:"#cf867c"}[c]||"#928a7c");
/* ----- fan chart: every label is measured and fitted inside its own wedge ----- */
const FAN={minPx:8,minDatePx:7.5,minInitPx:6.5,maxPx:15,padPx:1.6,ink:[0.80,0.25]};
const FANFONT='Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const _fmc=document.createElement("canvas").getContext("2d"); const _fmCache=new Map();
function fanTextW(s,fs,wt){ const k=(wt||600)+"|"+s; let v=_fmCache.get(k); if(v==null){ _fmc.font=`${wt||600} 100px ${FANFONT}`; v=_fmc.measureText(s).width/100; _fmCache.set(k,v); } return v*fs; }
const fanPolar=(a,r)=>[Math.sin(a)*r,-Math.cos(a)*r];
function fanAng(x,y){ let a=Math.atan2(x,-y); if(a<0) a+=2*Math.PI; return a; }
function fanRect(cx,cy,rotDeg,x0,y0,x1,y1){ const t=rotDeg*Math.PI/180,c=Math.cos(t),s=Math.sin(t); return [[x0,y0],[x1,y0],[x1,y1],[x0,y1]].map(([x,y])=>[cx+x*c-y*s,cy+x*s+y*c]); }
function fanSegDist(p,q){ const dx=q[0]-p[0],dy=q[1]-p[1],L=dx*dx+dy*dy; let t=L?-(p[0]*dx+p[1]*dy)/L:0; t=Math.max(0,Math.min(1,t)); return Math.hypot(p[0]+t*dx,p[1]+t*dy); }
function fanInWedge(pts,w,pad){
  for(const p of pts) if(Math.hypot(p[0],p[1])>w.rOut-pad) return false;
  if(w.rIn>0) for(let i=0;i<pts.length;i++) if(fanSegDist(pts[i],pts[(i+1)%pts.length])<w.rIn+pad) return false;
  const span=w.a1-w.a0; if(span<2*Math.PI-1e-9){ for(const p of pts){ const r=Math.hypot(p[0],p[1]); const a=fanAng(p[0],p[1]); const da=((a-w.a0)%(2*Math.PI)+2*Math.PI)%(2*Math.PI); if(da>span) return false; const d0=da<Math.PI/2?r*Math.sin(da):r, d1=(span-da)<Math.PI/2?r*Math.sin(span-da):r; if(d0<pad||d1<pad) return false; } }
  return true; }
function fanBlock(lines,fs){ const out=[]; let b=0,prev=null; for(const L of lines){ const f=fs*L.rel; if(prev) b+=FAN.ink[1]*prev+fs*0.14+FAN.ink[0]*f; out.push({...L,f,base:b,w:fanTextW(L.t,f,L.wt)}); prev=f; }
  const top=-FAN.ink[0]*out[0].f, bot=out[out.length-1].base+FAN.ink[1]*out[out.length-1].f, sh=-(top+bot)/2; out.forEach(o=>o.base+=sh); return out; }
function fanFits(w,lines,fs,cx,cy,rot,pad){ const bl=fanBlock(lines,fs); for(const o of bl){ if(!fanInWedge(fanRect(cx,cy,rot,-o.w/2,o.base-FAN.ink[0]*o.f,o.w/2,o.base+FAN.ink[1]*o.f),w,pad)) return null; } return bl; }
function fanMaxFs(w,lines,lo,hi,cx,cy,rot,pad){ if(!fanFits(w,lines,lo,cx,cy,rot,pad)) return 0; if(fanFits(w,lines,hi,cx,cy,rot,pad)) return hi; let a=lo,b=hi; for(let i=0;i<12;i++){ const m=(a+b)/2; if(fanFits(w,lines,m,cx,cy,rot,pad)) a=m; else b=m; } return a; }
function fanArcFits(w,lines,fs,pad){ const bl=fanBlock(lines,fs); const mid=(w.a0+w.a1)/2, rm=(w.rIn+w.rOut)/2; const md=((mid%(2*Math.PI))+2*Math.PI)%(2*Math.PI); const top=md<=Math.PI/2+1e-9||md>=1.5*Math.PI-1e-9;
  const out=[]; for(const o of bl){ const r=top?rm-o.base:rm+o.base; const lo=top?r-FAN.ink[1]*o.f:r-FAN.ink[0]*o.f, hi=top?r+FAN.ink[0]*o.f:r+FAN.ink[1]*o.f;
    if(lo<w.rIn+pad||hi>w.rOut-pad) return null; const half=o.w/(2*r)+pad/lo; if(mid-half<w.a0||mid+half>w.a1) return null; out.push({...o,r}); } return {lines:out,top}; }
function fanArcMax(w,lines,lo,hi,pad){ if(!fanArcFits(w,lines,lo,pad)) return 0; if(fanArcFits(w,lines,hi,pad)) return hi; let a=lo,b=hi; for(let i=0;i<12;i++){ const m=(a+b)/2; if(fanArcFits(w,lines,m,pad)) a=m; else b=m; } return a; }
function fanSplits(name){ const ws=name.split(/\s+/).filter(Boolean); const out=[[name]]; for(let i=1;i<ws.length;i++) out.push([ws.slice(0,i).join(" "),ws.slice(i).join(" ")]); return out; }
const FANTITLE=/^(rev|dr|mr|mrs|ms|sgt|capt|col|lt|gen|hon|sir|st)\.?$/i;
function fanFirst(p){ const ws=p.name.replace(/"[^"]*"/g,"").split(/\s+/).filter(w=>w&&!FANTITLE.test(w)); const k=String(p.nickname||p.knownAs||"").trim(); return k&&k.length<=10&&!/^(aunt|uncle|grand|granny|nana|papa|mama|mom|dad|pop)\b/i.test(k)?k:(ws[0]||p.name); }
function fanInitials(p){ const ws=p.name.replace(/"[^"]*"|\([^)]*\)/g,"").split(/\s+/).filter(w=>w&&!FANTITLE.test(w)&&!/^(jr|sr|ii|iii|iv)\.?$/i.test(w)); return ws.length>1?ws[0][0]+ws[ws.length-1][0]:(ws[0]||"?").slice(0,2); }
function fanLayout(d,w,u){ const pad=FAN.padPx*u; const mid=(w.a0+w.a1)/2, deg=mid*180/Math.PI, rm=(w.rIn+w.rOut)/2; const [cx,cy]=fanPolar(mid,rm);
  const rots=w.a1-w.a0>=2*Math.PI-1e-9?[0]:[(deg>90&&deg<270)?deg+180:deg,(deg>180)?deg+90:deg-90];
  const arcPx=(w.a1-w.a0)*rm/u;
  const arcOK=w.a1-w.a0<2*Math.PI-1e-9&&w.a1-w.a0>0.12; const upArc=Math.abs(Math.cos(mid));
  const best=(lineSets,minPx,maxPx)=>{ const hi=(maxPx||FAN.maxPx)*u; let bestR=null; for(const ls of lineSets){ for(const rot of rots){ const fs=fanMaxFs(w,ls,minPx*u,hi,cx,cy,rot,pad); if(!fs) continue; const up=Math.abs(Math.cos(rot*Math.PI/180)); const sc=fs*(1+0.25*up)*(ls.length===1?1.04:1); if(!bestR||sc>bestR.sc) bestR={sc,fs,rot,ls,mode:"straight"}; }
      if(arcOK){ const fs=fanArcMax(w,ls,minPx*u,hi,pad); if(fs){ const sc=fs*(1+0.25*upArc)*(ls.length===1?1.04:1)*1.02; if(!bestR||sc>bestR.sc) bestR={sc,fs,ls,mode:"arc"}; } } } return bestR; };
  const fin=(r,kind)=>{ if(r.mode==="arc"){ const A=fanArcFits(w,r.ls,r.fs,pad); return {...r,kind,mode:"arc",top:A.top,lines:A.lines}; } return {...r,cx,cy,kind,lines:fanBlock(r.ls,r.fs)}; };
  const N=t=>({t,wt:600,rel:1});
  if(!d.p) { const r=best([[N("?")]],FAN.minInitPx,11); return r&&fin(r,"unknown"); }
  const p=d.p, yrs=life(p), name=p.name; const splits=fanSplits(name);
  const tries=[];
  if(yrs&&arcPx>=56&&d.gen<=7) tries.push({kind:"full+dates",min:FAN.minDatePx/0.78,sets:splits.map(s=>[...s.map(N),{t:yrs,wt:500,rel:0.78}])});
  tries.push({kind:"full",min:FAN.minPx,sets:splits.map(s=>s.map(N))});
  const ws=name.replace(/"[^"]*"|\([^)]*\)/g,"").split(/\s+/).filter(w=>w&&!FANTITLE.test(w)); const SUF=/^(jr|sr|ii|iii|iv)\.?$/i; const sfx=ws.length>1&&SUF.test(ws[ws.length-1])?ws[ws.length-1]:""; const core=sfx?ws.slice(0,-1):ws;
  const shorts=[...new Set([core.length>1?[core[0],core[core.length-1],sfx].filter(Boolean).join(" "):null, core.length>1?core[0]+" "+core[core.length-1]:null].filter(x=>x&&x!==name))];
  for(const fl of shorts) tries.push({kind:"short",min:FAN.minPx,sets:fanSplits(fl).map(s=>s.map(N))});
  tries.push({kind:"first",min:FAN.minPx,max:12,sets:[[N(fanFirst(p))]]});
  tries.push({kind:"initials",min:FAN.minInitPx,max:10,sets:[[N(fanInitials(p))]]});
  for(const T of tries){ const r=best(T.sets,T.min,T.max); if(r) return fin(r,T.kind); }
  return null; }
function fanCenter(names,R0,u){ const w={a0:0,a1:2*Math.PI,rIn:0,rOut:R0}; const pad=FAN.padPx*u*1.5; const N=t=>({t,wt:600,rel:1});
  const sets=[names.map(N)]; if(names.length===4) sets.push([N(names[0]+" · "+names[1]),N(names[2]+" · "+names[3])]);
  let bestR=null; for(const ls of sets){ const fs=fanMaxFs(w,ls,6*u,Math.min(16*u,R0/2.2),0,0,0,pad); if(fs&&(!bestR||fs>bestR.fs)) bestR={fs,ls}; }
  if(!bestR){ const ls=[N(names.map(n=>n[0]).join(" "))]; const fs=fanMaxFs(w,ls,4*u,16*u,0,0,0,pad); if(fs) bestR={fs,ls}; }
  return bestR&&{lines:fanBlock(bestR.ls,bestR.fs),fs:bestR.fs}; }

let fanView=null;
function fanUnits(svgEl,k){ const r=svgEl.getBoundingClientRect(); const px=Math.min(r.width,r.height)||r.width||1000; return 1000/px/(k||1); }
function drawFan(){
  const svgEl=$("#fan"); if(!svgEl) return; const svg=d3.select(svgEl); svg.selectAll("*").remove(); const W=1000,H=1000; svg.attr("viewBox",`${-W/2} ${-H/2} ${W} ${H}`);
  const u0=fanUnits(svgEl,1);
  const g=svg.append("g"); const z=d3.zoom().scaleExtent([.5,10]).on("zoom",e=>g.attr("transform",e.transform)).on("end",e=>{ fanView=e.transform; const k=e.transform.k; if(Math.abs(k-labK)/labK>0.12){ labK=k; drawLabels(k); } });
  svg.call(z);
  $("#fanReset").onclick=()=>svg.transition().duration(450).call(z.transform,d3.zoomIdentity);
  if($("#fanZoomIn")) $("#fanZoomIn").onclick=()=>svg.transition().duration(260).call(z.scaleBy,1.4);
  if($("#fanZoomOut")) $("#fanZoomOut").onclick=()=>svg.transition().duration(260).call(z.scaleBy,1/1.4);
  const mg=maxGen(); const G=Math.max(2,Math.min(mg,12));
  const ws=[]; let w=95; for(let i=1;i<=G;i++){ ws.push(w); w=Math.max(26,w*0.84); }
  const R0=Math.min(150,Math.max(70*490/(70+ws.reduce((a,b)=>a+b,0)),46*u0)); const sc=(490-R0)/ws.reduce((a,b)=>a+b,0); const R=[R0]; ws.forEach((x,i)=>R.push(R[i]+x*sc));
  const arc=d3.arc();
  g.append("circle").attr("class","fan-center").attr("r",R0).attr("fill",BRCOL.center);
  const data=[]; for(let gen=1;gen<=G;gen++){ const cnt=2**gen; for(let k=0;k<cnt;k++){ const n=cnt+k; const p=D.slots.get(n); const listed=D.unknownSlots&&D.unknownSlots.has(n); const childKnown=gen===1||listed||(gen<=5&&D.slots.has(n>>1)); if(!p&&!childKnown) continue;
    data.push({n,gen,k,cnt,p,w:{a0:2*Math.PI*k/cnt,a1:2*Math.PI*(k+1)/cnt,rIn:R[gen-1]+1,rOut:R[gen]-1}}); } }
  const brOf=n=>{ const gen=Math.floor(Math.log2(n)); if(gen<2) return "center"; return ["miori","swindler","patterson","thomas"][(n>>(gen-2))-4]; };
  const go=d=>{ if(d.p) location.hash=`#/person/${encodeURIComponent(d.p.id)}`; };
  const wedgePath=d=>arc({innerRadius:d.w.rIn,outerRadius:d.w.rOut,startAngle:d.w.a0,endAngle:d.w.a1});
  const defs=svg.append("defs"); defs.selectAll("clipPath").data(data).enter().append("clipPath").attr("id",d=>"fw"+d.n).append("path").attr("d",wedgePath);
  const nodes=g.selectAll("path.arc").data(data).enter().append("path").attr("class",d=>{ const br=d.gen>=2?((d.p&&d.p.branch)||brOf(d.n)):""; const dimBr=fanFocusBranch&&d.gen>=2&&br!==fanFocusBranch?" dim":""; return "arc"+(d.p?"":" empty")+dimBr; })
    .attr("d",wedgePath)
    .attr("fill",d=>{ if(!d.p) return null; if(fanMode==="confidence") return confColor(d.p.confidence); return BRCOL[d.gen>=2?(d.p.branch||brOf(d.n)):"center"]||BRCOL.other; })
    .attr("fill-opacity",d=>!d.p?1:fanMode==="confidence"?.92:({confirmed:1,probable:.78,unproven:.52}[d.p.confidence]??.82))
    .attr("tabindex",d=>d.p?0:null).attr("role",d=>d.p?"link":null).attr("aria-label",d=>d.p?`${d.p.name} ${life(d.p)}`:null)
    .on("click",(e,d)=>go(d)).on("keydown",(e,d)=>{ if(e.key==="Enter") go(d); })
    .on("mousemove",(e,d)=>{
      const chain=new Set(); let x=d.n; while(x>=2){chain.add(x); x=x>>1;} nodes.classed("dim",o=>!chain.has(o.n)); })
    .on("mouseleave",()=>{ nodes.classed("dim",o=>!!(fanFocusBranch&&o.gen>=2&&((o.p&&o.p.branch)||brOf(o.n))!==fanFocusBranch)); });
  const labG=g.append("g").attr("class","fan-labels");
  const put=(sel,L,cx,cy,rot,fill)=>{ const t=sel.append("text").attr("class","lab").attr("transform",`translate(${cx.toFixed(2)},${cy.toFixed(2)}) rotate(${rot.toFixed(2)})`).attr("text-anchor","middle").attr("fill",fill);
    L.forEach(o=>t.append("tspan").attr("x",0).attr("y",o.base.toFixed(2)).attr("font-size",o.f.toFixed(2)).attr("font-weight",o.wt).text(o.t)); return t; };
  let labK=fanView?fanView.k:1;
  const labDefs=svg.append("defs").attr("class","fan-paths");
  function drawLabels(k){ labG.selectAll("*").remove(); labDefs.selectAll("*").remove(); const u=u0/k; const stats={full:0,"full+dates":0,short:0,first:0,initials:0,unknown:0,none:0};
    const c=fanCenter(kidsNames(),R0,u); if(c){ const cg=labG.append("g").attr("class","fan-lab center").attr("data-a0",0).attr("data-a1",2*Math.PI).attr("data-rin",0).attr("data-rout",R0); put(cg,c.lines,0,0,0,"#0e0d0b"); }
    for(const d of data){ const L=fanLayout(d,d.w,u); if(!L){ stats.none++; continue; } stats[L.kind]++;
      const lg=labG.append("g").attr("class","fan-lab").attr("clip-path",`url(#fw${d.n})`).attr("data-n",d.n).attr("data-kind",L.kind).attr("data-a0",d.w.a0).attr("data-a1",d.w.a1).attr("data-rin",d.w.rIn).attr("data-rout",d.w.rOut);
      if(L.mode==="arc"){ L.lines.forEach((o,i)=>{ const id=`fp${d.n}_${i}`; const p0=fanPolar(L.top?d.w.a0:d.w.a1,o.r), p1=fanPolar(L.top?d.w.a1:d.w.a0,o.r); const large=(d.w.a1-d.w.a0)>Math.PI?1:0;
          labDefs.append("path").attr("id",id).attr("d",`M${p0[0].toFixed(2)},${p0[1].toFixed(2)}A${o.r.toFixed(2)},${o.r.toFixed(2)} 0 ${large} ${L.top?1:0} ${p1[0].toFixed(2)},${p1[0+1].toFixed(2)}`);
          lg.append("text").attr("class","lab").attr("fill",d.p?"#0e0d0b":"#7a7162").attr("font-size",o.f.toFixed(2)).attr("font-weight",o.wt).attr("text-anchor","middle").append("textPath").attr("href","#"+id).attr("startOffset","50%").attr("text-anchor","middle").text(o.t); }); }
      else put(lg,L.lines,L.cx,L.cy,L.rot,d.p?"#0e0d0b":"#7a7162"); }
    svgEl.dataset.labelStats=JSON.stringify(stats); svgEl.dataset.unitsPerPx=u.toFixed(4); }
  drawLabels(labK);
  if(fanView) svg.call(z.transform,fanView);
  if(!svgEl._ro&&"ResizeObserver" in window){ let lastW=svgEl.getBoundingClientRect().width, tm=0; svgEl._ro=new ResizeObserver(()=>{ const nw=svgEl.getBoundingClientRect().width; if(Math.abs(nw-lastW)<2) return; lastW=nw; clearTimeout(tm); tm=setTimeout(()=>{ if(document.contains(svgEl)) drawFan(); },150); }); svgEl._ro.observe(svgEl); }
}
if(document.fonts&&document.fonts.ready) document.fonts.ready.then(()=>{ _fmCache.clear(); if($("#fan")) drawFan(); });

/* ----- people ----- */
V.people=(q)=>{ setTitle("Directory of Relatives"); const params=new URLSearchParams(q||"");
 return `<header class="page-header"><span class="eyebrow">Index of Individuals</span><h1>Everyone on the Tree</h1><p class="lede">Browse all ${D.people.length} recorded relatives across the Miori, Swindler, Patterson, and Thomas lines.</p></header>
 <search class="toolbar" aria-label="Filter relatives">
   <input type="search" id="pf" placeholder="Search by name or place..." aria-label="Filter people" value="${esc(params.get("q")||"")}">
   <select id="pb" aria-label="Family line"><option value="">All family lines</option>${["miori","swindler","patterson","thomas"].map(k=>`<option value="${k}" ${params.get("branch")===k?"selected":""}>${BR[k]} line</option>`).join("")}</select>
   <select id="pc" aria-label="Certainty"><option value="">Any certainty</option><option value="confirmed">Confirmed</option><option value="probable">Probable</option><option value="unproven">Unproven</option></select>
   <select id="ps" aria-label="Sort order"><option value="gen">Sort by generation</option><option value="birth">Sort by birth year</option><option value="name">Sort by surname</option></select>
 </search>
 <p class="directory-count" id="pcount"></p>
 <div class="people-grid" id="plist"></div>`; };
const portraitOf=p=>(p.photos||[]).find(ph=>ph.role==="portrait"&&String(ph.role)!=="context")||null;
/* round face picture cut from one of the person's own family photos (data: avatar; file made by tools/thumbs.py).
   Used only when there is no portrait. The photo itself is never cropped. */
const faceOf=p=>{ const a=p.avatar; if(!a||!(p.photos||[]).some(ph=>ph.id===a.photo)) return null;
  return `media/thumbs/faces/${encodeURIComponent(p.id)}-${a.x|0}-${a.y|0}-${a.size|0}.jpg`; };
/* small avatar copy made by tools/thumbs.py; falls back to the full photo if the copy is missing */
const thumbAttrs=ph=>`src="${esc(String(ph.src).replace(/^media\/people\//,"media/thumbs/"))}" data-full="${esc(ph.src)}" onerror="this.onerror=null;this.src=this.dataset.full"`;
const pcard=p=>{ const th=portraitOf(p), face=!th&&faceOf(p); const rel=toKids(p); const dim=(th&&th.width&&th.height)?` width="${th.width}" height="${th.height}"`:"";
  return `<a class="pcard b-${p.branch||"other"}" href="#/person/${encodeURIComponent(p.id)}">${th?`<span class="pcard-th-wrap"><img class="pcard-th" ${thumbAttrs(th)} alt=""${dim} loading="lazy" decoding="async"></span>`:face?`<img class="pcard-face" src="${esc(face)}" alt="" width="58" height="58" loading="lazy" decoding="async" onerror="this.remove()">`:""}<div class="pcard-body"><div class="pcard-head"><b>${esc(p.name)}</b> ${badge(p.confidence)}</div>${rel?`<div class="rel-line">${esc(rel)}</div>`:""}<div class="meta">${esc(life(p))}${p.birth.place?` · ${esc(p.birth.place)}`:""}</div></div></a>`; };
V.peopleAfter=()=>{ const f=()=>{ const q=$("#pf").value.toLowerCase(), b=$("#pb").value, c=$("#pc").value, s=$("#ps").value;
  const l=D.people.filter(p=>(!b||p.branch===b)&&(!c||p.confidence===c)&&(!q||[p.name,p.birth.place,p.death.place,p.nickname,p.maiden].join(" ").toLowerCase().includes(q)));
  l.sort(s==="name"?(a,b)=>a.surname.localeCompare(b.surname)||a.name.localeCompare(b.name):s==="birth"?(a,b)=>(a.birth.year||9999)-(b.birth.year||9999):(a,b)=>(genFromKids(a)??(D.kids.includes(a)?0:99))-(genFromKids(b)??(D.kids.includes(b)?0:99))||(D.slotOf.get(a.id)||1e9)-(D.slotOf.get(b.id)||1e9));
  const cnt=$("#pcount"); if(cnt) cnt.textContent=l.length===D.people.length?`${l.length} relatives`:`Showing ${l.length} of ${D.people.length} relatives`;
  $("#plist").innerHTML=l.length?l.map(pcard).join(""):emptyState("No relatives match those filters."); };
  ["pf","pb","pc","ps"].forEach(id=>$("#"+id).addEventListener("input",f)); f(); };

/* ----- person & photographs ----- */
const EXTLINK=/familysearch|wikitree|findagrave|find_a_grave|ancestry|url|link/i;
const CONF=(p,f)=>(D.overrides&&D.overrides.conflicts&&D.overrides.conflicts[p.id]||{})[f];
function conflictNote(p){ const c=CONF(p,"birth"); if(!c) return ""; return `<div class="conflict" role="note"><b>Records differ on the birth date.</b> ${c.values.map(v=>`<div>${esc(fdate(v.date))}: ${esc(v.label)} ${v.sources.map(x=>`<a href="#/sources/${encodeURIComponent(x)}">(${esc(x)})</a>`).join(" ")}</div>`).join("")}${c.note?`<div class="muted small">${esc(c.note)}</div>`:""}</div>`; }
function photoCredit(ph){ const c=(ph.credit||"family-provided").trim(); return c.toLowerCase()==="family-provided"?"Family-provided":c; }
function photoDateLine(ph){
  let d=(ph.date||"").trim();
  const conf=ph.dateConfidence||"";
  if(!d) return "";
  if(/^\d{4}-\d{2}(-\d{2})?$/.test(d)) d=fdate(d)||d;
  /* plain words for readers: an estimate says "about", a likely date says "probably"; a date worked out from a camera stamp or a birth date is shown as is, and its note explains it */
  if(conf==="inference") return `<span class="photo-est">${esc(/^(about|between|before|after|probably)\b/i.test(d)?d:"about "+d)}</span>`;
  if(conf==="probable") return `<span class="photo-est">${esc(/^(about|probably)\b/i.test(d)?d:"probably "+d)}</span>`;
  return `<span class="photo-date">${esc(d)}</span>`;
}
function photoNoteHTML(note){
  if(!note) return "";
  if(note.length>95){
    return `<details class="photo-note-details"><summary>Dating &amp; context note</summary><p>${esc(note)}</p></details>`;
  }
  return `<div class="photo-note">${esc(note)}</div>`;
}
function photoFigure(ph, personName, idx){
  const alt=ph.caption||("Photograph of "+personName);
  const dim=(ph.width&&ph.height)?` width="${ph.width}" height="${ph.height}"`:"";
  const credit=photoCredit(ph);
  return `<figure class="photo-fig">
    <button type="button" class="photo-open" data-photo-index="${idx}" aria-label="Open photograph: ${esc(alt)}">
      <img src="${esc(ph.src)}" alt="${esc(alt)}" loading="lazy" decoding="async"${dim}>
    </button>
    <figcaption class="photo-cap">
      ${ph.caption?`<div class="photo-caption">${esc(ph.caption)}</div>`:""}
      <div class="photo-meta">${photoDateLine(ph)} <span class="photo-credit">${esc(credit)}</span>${ph.source?` <a class="photo-src" href="#/sources/${encodeURIComponent(ph.source)}">${esc(ph.source)}</a>`:""}</div>
      ${photoNoteHTML(ph.dateNote)}
    </figcaption>
  </figure>`;
}
const isContext=ph=>!!ph&&String(ph.role||"").toLowerCase()==="context";
const famPhotos=p=>(p.photos||[]).filter(ph=>!isContext(ph));
const ctxPhotos=p=>(p.photos||[]).filter(isContext);
const orderedPhotos=p=>[...famPhotos(p),...ctxPhotos(p)];
function contextFigure(ph, idx){
  const alt=ph.caption||"Place or record photograph";
  return `<figure class="photo-fig context-fig">
    <button type="button" class="photo-open" data-photo-index="${idx}" aria-label="Open photograph: ${esc(alt)}"${ph.width?` style="max-width:${ph.width}px"`:""}>
      <img src="${esc(ph.src)}" alt="${esc(alt)}" loading="lazy" decoding="async"${ph.width&&ph.height?` width="${ph.width}" height="${ph.height}" style="aspect-ratio:${ph.width}/${ph.height}"`:""}>
    </button>
    <figcaption class="photo-cap">${ph.caption?`<div class="photo-caption">${esc(ph.caption)}</div>`:""}<div class="photo-meta">${storyCreditHTML(ph)}</div></figcaption>
  </figure>`; }
function photosHTML(p){ if(!p.photos||!p.photos.length) return "";
  const fam=famPhotos(p), ctx=ctxPhotos(p);
  const famSec=fam.length?`<section class="section photos-section"><span class="eyebrow">Photographs</span><h2>Family Photographs</h2><div class="photo-grid ${fam.length===1?"single-photo":""}" data-gallery="person">${fam.map((ph,i)=>photoFigure(ph,p.name,i)).join("")}</div></section>`:"";
  const ctxSec=ctx.length?`<section class="section photos-section context-section"><span class="eyebrow">Historical Context</span><h2>Places and Records</h2><p class="muted small context-intro">Historical places, maps, and parish records illustrating the era and region, not likenesses of the individual.</p><div class="photo-grid ${ctx.length===1?"single-photo":""}" data-gallery="person">${ctx.map((ph,i)=>contextFigure(ph,fam.length+i)).join("")}</div></section>`:"";
  return famSec+ctxSec; }

function photoDecade(ph){
  const d=String(ph.date||"");
  const s=d.match(/\b((?:1[0-9]|20)\d)0s\b/);
  if(s) return s[1]+"0s";
  const y=parseYear(d);
  return y?String(Math.floor(y/10)*10)+"s":"";
}
function photoItem(ph, people){
  const names=(people||[]).map(p=>p.name).filter(Boolean);
  return {src:ph.src,id:ph.id,width:ph.width,height:ph.height,caption:ph.caption||"",alt:ph.caption||(names.length?("Photograph of "+names.join(", ")):"Family photograph"),
    credit:photoCredit(ph),dateHTML:photoDateLine(ph),dateNote:ph.dateNote||"",source:ph.source||"",people:people||[],added:ph.added||"",role:ph.role||"",date:ph.date||"",dateConfidence:ph.dateConfidence||"",decade:photoDecade(ph)};
}
function buildAlbum(){
  const seen=new Map();
  let order=0;
  for(const p of D.people){
    for(const ph of (p.photos||[])){
      if(!ph.src||isContext(ph)) continue;
      if(!seen.has(ph.src)){
        seen.set(ph.src, Object.assign(photoItem(ph,[p]), {sourceIndex:order++}));
      } else {
        const e=seen.get(ph.src);
        if(!e.people.some(x=>x.id===p.id)) e.people.push(p);
      }
    }
  }
  D.album=[...seen.values()].sort((a,b)=>{
    const ad=a.added||"", bd=b.added||"";
    if(ad!==bd) return bd.localeCompare(ad);
    return a.sourceIndex-b.sourceIndex;
  });
}
function albumCard(ph, idx){
  const dim=(ph.width&&ph.height)?` width="${ph.width}" height="${ph.height}"`:"";
  const who=(ph.people||[]).map(p=>plink(p)).join(", ");
  return `<figure class="photo-fig album-card">
    <button type="button" class="photo-open" data-photo-index="${idx}" aria-label="Open photograph: ${esc(ph.alt)}">
      <img src="${esc(ph.src)}" alt="${esc(ph.alt)}" loading="lazy" decoding="async"${dim}>
    </button>
    <figcaption class="photo-cap">
      ${ph.caption?`<div class="photo-caption">${esc(ph.caption)}</div>`:""}
      <div class="photo-meta">${ph.dateHTML} <span class="photo-credit">${esc(ph.credit)}</span>${ph.source?` <a class="photo-src" href="#/sources/${encodeURIComponent(ph.source)}">${esc(ph.source)}</a>`:""}</div>
      ${photoNoteHTML(ph.dateNote)}
      ${who?`<div class="album-people">Pictured: ${who}</div>`:""}
    </figcaption>
  </figure>`;
}
function photoSortYear(ph){
  const y=parseYear(ph.date);
  if(y) return y;
  const dec=String(ph.decade||"").match(/(\d{4})/);
  return dec?+dec[1]:null;
}
V.album=(q)=>{ setTitle("Family Album");
  const params=new URLSearchParams(q||"");
  const all=D.album||[];
  const people=all.flatMap(ph=>ph.people||[]);
  const uniq=[]; const seen=new Set();
  for(const p of people){ if(!seen.has(p.id)){ seen.add(p.id); uniq.push(p); } }
  uniq.sort((a,b)=>a.name.localeCompare(b.name));
  const decades=[...new Set(all.map(ph=>ph.decade).filter(Boolean))].sort();
  const personSel=params.get("person")||"";
  const branchSel=params.get("branch")||"";
  const decadeSel=params.get("decade")||"";
  const sortSel=params.get("sort")||"added";
  return `<header class="page-header"><span class="eyebrow">Visual Archive</span><h1>The Family Album</h1><p class="lede">Every family photograph preserved in the archive, presented uncropped at its original proportions and linked to everyone pictured.</p></header>
  <search class="album-tools" aria-label="Filter photographs">
    <label>Filter by relative
      <select id="album-person" aria-label="Filter by person"><option value="">All people</option>${uniq.map(p=>`<option value="${esc(p.id)}" ${personSel===p.id?"selected":""}>${esc(p.name)}</option>`).join("")}</select>
    </label>
    <label>Filter by family line
      <select id="album-branch" aria-label="Filter by family line"><option value="">All lines</option>${["miori","swindler","patterson","thomas"].map(b=>`<option value="${b}" ${branchSel===b?"selected":""}>${BR[b]} line</option>`).join("")}</select>
    </label>
    <label>Filter by decade
      <select id="album-decade" aria-label="Filter by decade"><option value="">All decades</option>${decades.map(d=>`<option value="${esc(d)}" ${decadeSel===d?"selected":""}>${esc(d)}</option>`).join("")}</select>
    </label>
    <label>Sort order
      <select id="album-sort" aria-label="Sort photographs"><option value="added" ${sortSel==="added"?"selected":""}>Recently added</option><option value="oldest" ${sortSel==="oldest"?"selected":""}>Chronological (earliest first)</option><option value="newest" ${sortSel==="newest"?"selected":""}>Chronological (latest first)</option></select>
    </label>
  </search>
  <div class="album-bar"><p class="album-count" id="album-count"></p><button type="button" class="album-reset" id="album-reset" hidden>Reset filters</button></div>
  <div class="photo-grid" id="album-grid" data-gallery="album"></div>`; };
V.albumAfter=(q)=>{
  const params=new URLSearchParams(q||"");
  const person=$("#album-person"), branch=$("#album-branch"), decade=$("#album-decade"), sort=$("#album-sort"), grid=$("#album-grid"), count=$("#album-count"), reset=$("#album-reset");
  if(!grid) return;
  const draw=()=>{
    const pid=person?person.value:"", br=branch?branch.value:"", dec=decade?decade.value:"", so=sort?sort.value:"added";
    const items=(D.album||[]).filter(ph=>(!pid||(ph.people||[]).some(p=>p.id===pid))&&(!br||(ph.people||[]).some(p=>p.branch===br))&&(!dec||ph.decade===dec)).slice();
    if(so==="oldest") items.sort((a,b)=>(photoSortYear(a)||9999)-(photoSortYear(b)||9999)||a.sourceIndex-b.sourceIndex);
    else if(so==="newest") items.sort((a,b)=>(photoSortYear(b)||0)-(photoSortYear(a)||0)||a.sourceIndex-b.sourceIndex);
    grid.dataset.items=String(items.length);
    grid.classList.toggle("single-photo",items.length===1);
    count.textContent=items.length?(items.length===1?"1 photograph":items.length+" photographs"):"No photographs match those filters.";
    if(reset) reset.hidden=!(pid||br||dec||so!=="added");
    grid.innerHTML=items.length?items.map((ph,i)=>albumCard(ph,i)).join(""):emptyState("No photographs match those filters.");
    grid._items=items;
    bindPhotoLightbox(items);
    const usp=new URLSearchParams();
    if(pid) usp.set("person",pid); if(br) usp.set("branch",br); if(dec) usp.set("decade",dec); if(so&&so!=="added") usp.set("sort",so);
    const qs=usp.toString();
    const next="#/album"+(qs?"?"+qs:"");
    if(location.hash!==next) history.replaceState(null,"",next);
  };
  if(person){ person.value=params.get("person")||""; person.addEventListener("change",draw); }
  if(branch){ branch.value=params.get("branch")||""; branch.addEventListener("change",draw); }
  if(decade){ decade.value=params.get("decade")||""; decade.addEventListener("change",draw); }
  if(sort){ sort.value=params.get("sort")||"added"; sort.addEventListener("change",draw); }
  if(reset) reset.onclick=()=>{ if(person) person.value=""; if(branch) branch.value=""; if(decade) decade.value=""; if(sort) sort.value="added"; draw(); };
  draw();
};

function directLineHTML(p){
  const n=D.slotOf.get(p.id);
  if(!n||n<4) return "";
  const chain=[];
  let cur=n;
  while(cur>=2){ const x=D.slots.get(cur); if(x) chain.push(x); cur>>=1; }
  if(chain.length<2) return "";
  return `<nav class="lineage-trail" aria-label="Direct ancestral descent"><span class="lineage-trail-label">Direct Line</span>${chain.map((x,i)=>i===0?`<strong>${esc(x.name)}</strong>`:`<span class="sep" aria-hidden="true">→</span>${plink(x,x.name)}`).join(" ")}</nav>`;
}

function tapsPhotograph(){
  const url=D.srcById.get("S432")?.url;
  if(!url) return "";
  return `<aside class="taps-photo" aria-label="Newspaper photograph">
    <span class="eyebrow">AP Photo · Published 19 October 1999</span>
    <p>Four weeks before the CBS broadcast, the <em>Midland Reporter-Telegram</em> printed a photograph from Boling High School. Look at the top of page 3B. Sylvan stands on the right in his vampire costume, talking with a student.</p>
    <a href="${esc(url)}" target="_blank" rel="noopener">See the photograph at Texas Tech ↗</a> <span class="small muted">PDF page 11 ${srcLinks("(S432)")}</span>
  </aside>`;
}

function broadcastReference(){
  const listing=D.srcById.get("S431")?.url;
  const article=D.srcById.get("S405")?.url;
  if(!listing||!article) return "";
  return `<aside class="broadcast-ref" aria-label="CBS coverage of Sylvan’s blood drives">
    <span class="eyebrow">CBS Evening News · Segment 14</span>
    <strong>Health Watch: Blood Shortage / Miori Crusade</strong>
    <video id="sylvan-cbs" controls playsinline preload="none" width="640" height="480"
      aria-label="Sylvan Miori on the CBS Evening News, 16 November 1999"
      poster="media/video/sylvan-cbs-1999.jpg">
      <source src="media/video/sylvan-cbs-1999.mp4" type="video/mp4">
      <track kind="captions" src="media/video/sylvan-cbs-1999.vtt" srclang="en" label="English">
    </video>
    <p class="broadcast-credit">CBS News · Report by Maureen Maher · 2 min 25 sec<br>Recording courtesy of the Vanderbilt Television News Archive</p>
    <div><a href="${esc(listing)}" target="_blank" rel="noopener">Vanderbilt archive listing ↗</a> <span>Aired 16 November 1999</span></div>
    <div><a href="${esc(article)}" target="_blank" rel="noopener">CBS article by Maureen Maher ↗</a> <span>Published 17 November 1999</span></div>
  </aside>`;
}

function biographyHTML(p){
  if(!p.notes) return "";
  const chapters=text(p.notes).split(/\n\n(?=### )/);
  const illustrations=D.site.biographyIllustrations?.[p.id]||[];
  const photos=orderedPhotos(p);
  const illustrated=illustrations.some(x=>x.quote||photos.some(ph=>ph.id===x.photo));
  const sections=chapters.map((chapter,i)=>{
    const item=illustrations[i]||{};
    const idx=photos.findIndex(ph=>ph.id===item.photo);
    const original=photos[idx];
    const ph=original&&{...original,caption:item.caption||original.caption,dateNote:""};
    const heading=chapter.match(/^### ([^\n]+)\n+/);
    const body=chapter.slice(heading?.[0].length||0);
    const paragraphs=body.split(/\n\n+/);
    const split=(ph||item.quote)?Math.ceil(paragraphs.length/2):paragraphs.length;
    const figure=ph?(isContext(ph)?contextFigure(ph,idx):photoFigure(ph,p.name,idx)):"";
    const quote=item.quote?`<blockquote class="bio-quote">“${esc(item.quote)}”<cite>${esc(item.attribution)} ${srcLinks("("+item.source+")")}</cite></blockquote>`:"";
    return `<div class="bio-chapter${figure||quote?" illustrated":""}">
      <div class="bio-opening">
        ${heading?`<h3>${esc(heading[1])}</h3>`:""}
        <div class="prose${i===0&&body.length>220?" dropcap":""}">${md(paragraphs.slice(0,split))}</div>
      </div>
      ${figure||quote}
      ${split<paragraphs.length?`<div class="prose bio-rest">${md(paragraphs.slice(split))}</div>`:""}
    </div>${p.id==="sylvan"&&chapter.includes("S431")?broadcastReference()+tapsPhotograph():""}`;
  });
  return `<section class="section biography${illustrated?"":" text-only"}">
    <span class="eyebrow">Biography</span>
    <h2>Life &amp; Record</h2>
    ${sections.join("")}
    ${p.moreNotes?`<details class="archival-notes"><summary>Archival &amp; Research Notes</summary><div class="prose">${md(p.moreNotes)}</div></details>`:""}
  </section>`;
}

V.person=(id)=>{ const p=D.byId.get(decodeURIComponent(id||"")); if(!p) return `<h1>Person not found</h1>${emptyState('We could not find that relative. <a href="#/people">Browse everyone</a>.')}`; setTitle(p.name); stampVisit(p);
  const rel=toKids(p);
  const srcs=p.sourcesRaw.map(s=>{ const sid=typeof s==="object"?String(first(s,["id","ref"])||""):String(s); const S=D.srcById.get(sid)||D.srcById.get(sid.toLowerCase()); return S?`<li><a href="#/sources/${encodeURIComponent(S.id)}">${esc(S.id)}</a> · ${esc(S.title)}</li>`:`<li>${esc(typeof s==="object"?text(s):s)}</li>`; });
  const stories=D.stories.filter(s=>s.people.includes(p));
  const evs=D.timeline.filter(e=>e.people.includes(p));
  const sibs=[...new Set(p.parents.flatMap(x=>x.children))].filter(x=>x!==p);
  const isMichele=/michele/i.test(p.name)&&/miori/i.test(p.name);
  const portraitObj=famPhotos(p).find(x=>x.role==="portrait")||famPhotos(p)[0]||null;
  const heroSrc=p.photo||(portraitObj&&portraitObj.src)||"";
  const heroIdx=portraitObj?orderedPhotos(p).indexOf(portraitObj):0;
  const heroDim=(portraitObj&&portraitObj.width&&portraitObj.height)?` width="${portraitObj.width}" height="${portraitObj.height}"`:"";

  const facts=[];
  if(p.birth.date||p.birth.place) facts.push(["Born",[fdate(p.birth.date),p.birth.place].filter(Boolean).join(", ")]);
  if(p.death.date||p.death.place) facts.push(["Died",[fdate(p.death.date),p.death.place].filter(Boolean).join(", ")]);
  if(p.burial.place||p.burial.date) facts.push(["Resting place",[p.burial.place,p.burial.date].filter(Boolean).join(", ")]);
  if(p.parents.length&&p.parentConf) facts.push(["Parent link certainty",p.parentConf[0].toUpperCase()+p.parentConf.slice(1)]);
  if(p.line&&D.lines&&D.lines[p.line]) facts.push(["Family line",D.lines[p.line]]);
  if(p.occupation) facts.push(["Occupation",p.occupation]);
  if(p.military) facts.push(["Military service",p.military]);
  if(p.nickname) facts.push(["Known as",p.nickname]);
  if(p.maiden) facts.push(["Maiden name",p.maiden]);
  for(const m of asArr(p.marriage)){ const e=evt(m,[],[],{}); if(e.date||e.place) facts.push(["Married",[m&&m.spouse?text(m.spouse):"",fdate(e.date),e.place].filter(Boolean).join(", ")]); }
  if(p.facts&&typeof p.facts==="object"){ const ent=Array.isArray(p.facts)?p.facts.map(x=>typeof x==="object"?[text(x.label||x.type||x.key),text(x.value||x.text||x.date)]:["Fact",String(x)]):Object.entries(p.facts).map(([k,v])=>[k,text(v)]); for(const [k,v] of ent) if(k&&v) facts.push([k.replace(/_/g," "),v]); }
  for(const [k,v] of p.extra) if(!EXTLINK.test(k)&&!/^(_|slot|ahnen|ahnentafel|order|sort)/i.test(k)&&!/^https?:/.test(v)) facts.push([k.replace(/_/g," "),v]);
  const ext=p.extra.filter(([k,v])=>/^https?:/.test(v)||EXTLINK.test(k));
  const fam=(t,l)=>l.length?`<div class="fam-group"><h3>${t}</h3>${l.map(x=>`<div class="fam-row">${plink(x)} <span class="muted small">${esc(life(x))}</span></div>`).join("")}</div>`:"";
  const spouseLabel=p.spouses.length>1?"Spouses":"Spouse";
  const spouseFact=p.spouses.length?`<div class="vital-item spouse-line"><dt>${spouseLabel}</dt><dd>${p.spouses.map(s=>plink(s)).join(", ")}</dd></div>`:"";

  return `
  <nav class="breadcrumb" aria-label="Breadcrumb">
    <a href="#/people">← All Relatives</a>
    ${p.branch?`<span>/</span><a href="#/people?branch=${p.branch}">${BR[p.branch]} Line</a>`:""}
  </nav>

  <header class="person-hero ${heroSrc?"":"no-photo"}">
    <div class="person-title-block">
      <h1>${esc(p.name)}</h1>
      ${life(p)?`<div class="person-lifespan">${esc(life(p))}</div>`:""}
      ${rel?`<div class="rel-line">${esc(rel)}</div>`:""}
      <div class="person-tags">
        ${badge(p.confidence)}
        ${branchChip(p.branch)}
      </div>
      ${p.confRaw&&!p.confidence?`<p class="small muted" style="margin-top:.5rem">Certainty: ${esc(p.confRaw)}</p>`:""}
    </div>
    ${heroSrc?`
    <figure class="person-portrait">
      ${portraitObj?`<button type="button" class="photo-open" data-photo-index="${Math.max(0,heroIdx)}" aria-label="Enlarge portrait of ${esc(p.name)}"><img src="${esc(heroSrc)}" alt="${esc(p.name)}"${heroDim}></button>`:`<img src="${esc(heroSrc)}" alt="${esc(p.name)}">`}
    </figure>`:""}
  </header>
  ${stories.length?`<nav class="profile-stories" aria-label="Stories featuring this relative">
    ${p.id==="sylvan"?'<button type="button" class="btn" id="jump-cbs">Watch Sylvan on CBS</button>':""}
    <span class="eyebrow">In the stories</span>
    ${stories.map(s=>`<a href="#/stories/${esc(s.id)}">${esc(s.title)} →</a>`).join("")}
  </nav>`:""}
  ${directLineHTML(p)}

  ${isMichele?`
  <a class="exhibit-spread" href="michele-1903/" style="margin:1.75rem 0">
    <div class="exhibit-copy">
      <span class="eyebrow">Dedicated Exhibition</span>
      <h2>Michele Miori: The Journey to America, <em>1903</em></h2>
      <p>Follow his documented crossing aboard the SS La Bretagne from Le Havre to Ellis Island and onward to Victoria, Texas.</p>
      <span class="link-arrow">Open the Exhibition →</span>
    </div>
    <figure class="exhibit-plate">
      <img data-exhibit-img alt="Archival photograph of the SS La Bretagne" loading="lazy" decoding="async">
    </figure>
  </a>`:""}

  ${(facts.length||spouseFact)?`
  <dl class="vitals">
    ${facts.map(([k,v])=>`<div class="vital-item"><dt>${esc(k)}</dt><dd>${esc(v)}${k==="Born"&&CONF(p,"birth")?`<span class="conflict-flag">Records differ</span>`:""}</dd></div>`).join("")}
    ${spouseFact}
  </dl>`:""}
  ${conflictNote(p)}

  ${biographyHTML(p)}

  ${photosHTML(p)}

  ${p.funFacts.length?`
  <aside class="marginalia">
    <span class="eyebrow">Marginalia</span>
    <h3>Notes &amp; Details</h3>
    <ul>${p.funFacts.map(f=>`<li>${esc(f)}</li>`).join("")}</ul>
  </aside>`:""}

  <section class="section section-rule">
    <span class="eyebrow">Immediate Kin</span>
    <h2>Family Connections</h2>
    <div class="family-links">
      ${p.parents.length?fam("Parents",p.parents):`<div class="fam-group"><h3>Parents</h3><p class="muted small">Not yet identified in surviving records.</p></div>`}
      ${fam(spouseLabel,p.spouses)}
      ${fam("Children",p.children)}
      ${fam("Brothers & Sisters",sibs)}
    </div>
  </section>

  ${p.parents.length?`
  <section class="section section-rule">
    <span class="eyebrow">Lineage</span>
    <h2>Three-Generation Pedigree</h2>
    <div class="mini-ped">${miniPed(p)}</div>
  </section>`:""}

  ${evs.length?`
  <section class="section section-rule">
    <span class="eyebrow">Chronology</span>
    <h2>Recorded Moments</h2>
    <div class="almanac-list">
      ${evs.map(e=>`
      <div class="almanac-row">
        <div class="almanac-date">${esc(fdate(e.date))}</div>
        <div class="almanac-event">
          <b>${esc(e.title)}</b> ${badge(e.confidence)}
          ${e.desc?`<div class="muted small" style="margin-top:.2rem">${md(e.desc)}</div>`:""}
        </div>
      </div>`).join("")}
    </div>
  </section>`:""}

  ${stories.length?`
  <section class="section section-rule">
    <span class="eyebrow">Narratives</span>
    <h2>Featured in Family Stories</h2>
    <div class="story-grid">
      ${stories.map(s=>`
      <article class="story-card">
        <h3><a href="#/stories/${encodeURIComponent(s.id)}">${esc(s.title)}</a></h3>
        <div class="prose"><p>${esc(s.summary||truncate(text(s.body),160))}</p></div>
        <a class="link-arrow" href="#/stories/${encodeURIComponent(s.id)}">Read Story →</a>
      </article>`).join("")}
    </div>
  </section>`:""}

  <section class="section section-rule">
    <span class="eyebrow">Documentation</span>
    <h2>Sources Cited</h2>
    ${srcs.length?`<ul class="small" style="padding-left:1.2rem;line-height:1.8">${srcs.join("")}</ul>`:'<p class="muted">No individual sources listed yet for this entry.</p>'}
    ${ext.length?`<p class="small">${ext.map(([k,v])=>/^https?:/.test(v)?`<a href="${esc(v)}" target="_blank" rel="noopener">${esc(k.replace(/_/g," "))}</a>`:`${esc(k.replace(/_/g," "))}: ${esc(v)}`).join(" · ")}</p>`:""}
  </section>

  <div class="person-actions">
    <a class="btn ghost" href="#/family/${encodeURIComponent(p.id)}">See ${esc(p.nickname||p.given||p.name.split(" ")[0])} in the Family Tree →</a>
    <a class="btn ghost" href="#/related?a=${encodeURIComponent(p.id)}">Trace Kinship with Another Relative →</a>
    <button type="button" class="btn ghost" data-print-page>Print Monograph</button>
  </div>`; };

V.personAfter=()=>{
  const jump=$("#jump-cbs"), video=$("#sylvan-cbs");
  if(jump&&video) jump.onclick=()=>{
    video.scrollIntoView({block:"center"});
    video.focus({preventScroll:true});
    video.play().catch(()=>{ /* Native controls remain available. */ });
  };
  exhibitThumb($("[data-exhibit-img]")); const id=decodeURIComponent((location.hash.split("/")[2]||"").split("?")[0]||""); const p=D.byId.get(id); bindPhotoLightbox(p?orderedPhotos(p).map(ph=>{ if(isContext(ph)) return storyImageItem(ph); const al=(D.album||[]).find(x=>x.src===ph.src); return photoItem(ph, al&&al.people&&al.people.length?al.people:[p]); }):[]); $$("[data-print-page]").forEach(b=>b.onclick=()=>window.print()); };
function miniPed(p){
  const heads=["Parents","Grandparents","Great-Grandparents"];
  const cols=[[p]];
  for(let i=0;i<3;i++) cols.push(cols[i].flatMap(x=>x?[x.father||null,x.mother||null]:[null,null]));
  return cols.slice(1).map((c,idx)=>`<div class="mini-col"><div class="mini-col-head">${heads[idx]}</div>${c.map(x=>x?plink(x,x.name):`<span class="unk">Unrecorded</span>`).join("")}</div>`).join("");
}
function truncate(t,n){ t=String(t||""); return t.length>n?t.slice(0,Math.max(0,t.lastIndexOf(" ",n)))+"...":t; }

/* ----- timeline ----- */
V.timeline=()=>{ setTitle("Chronology"); if(!D.events.length) return `<h1>Chronology</h1>${emptyState()}`;
 return `<header class="page-header"><span class="eyebrow">Historical Sequence</span><h1>Family Chronology</h1><p class="lede">${D.events.length} recorded milestones spanning ${D.events[0].year} to ${D.events[D.events.length-1].year}. Filter by family line or record type.</p></header>
 <search aria-label="Filter chronology">
   <div class="toolbar" style="margin-bottom:.75rem"><div class="chips" id="tlb">${["all","miori","swindler","patterson","thomas"].map(b=>`<button type="button" data-b="${b}" class="${b==="all"?"on":""}">${b==="all"?"All Lines":BR[b]}</button>`).join("")}</div></div>
   <div class="toolbar" style="margin-top:0"><div class="chips" id="tlk">${[["all","All Records"],["event","Historical Moments"],["birth","Births"],["marriage","Marriages"],["death","Deaths"]].map(([k,l])=>`<button type="button" data-k="${k}" class="${k==="all"?"on":""}">${l}</button>`).join("")}</div><input type="search" id="tlq" placeholder="Search dates, places, or names..." aria-label="Search the timeline"></div>
 </search>
 <div class="era-rail" id="tlEra" aria-label="Jump to era" hidden></div>
 <div class="tl" id="tl"></div>`; };
V.timelineAfter=()=>{ if(!$("#tl")) return; let b="all",k="all"; const draw=()=>{ const q=$("#tlq").value.toLowerCase(); let last=null; const out=[]; const decades=[];
  for(const e of D.events){ if(b!=="all"&&e.branch!==b) continue; const kind=["birth","death","marriage"].includes(e.kind)?e.kind:"event"; if(k!=="all"&&kind!==k) continue; if(q&&!(e.title+" "+(e.place||"")+" "+text(e.desc)).toLowerCase().includes(q)) continue;
    const dec=Math.floor(e.year/10)*10; if(dec!==last){ out.push(`<h2 class="tl-decade" id="tl-dec-${dec}">${dec}s</h2>`); decades.push(dec); last=dec; }
    out.push(`<div class="tl-item ${/world|context|history/.test(e.kind)?"world":""}" style="--c:${BRCOL[e.branch]||BRCOL.other}">
      <div class="tl-date-col"><span class="tl-dot" aria-hidden="true"></span><span>${esc(e.date?fdate(e.date):e.year)}</span></div>
      <div class="tl-body">
        <div><b>${esc(e.title)}</b> ${badge(e.confidence)}</div>
        ${e.place?`<div class="tl-kind">${esc(e.place)}</div>`:""}
        ${e.desc?`<div class="tl-desc">${md(e.desc)}</div>`:""}
        ${(e.kind==="birth"||/\bborn\b/i.test(e.title))&&(e.people||[]).some(p=>CONF(p,"birth"))?`<div class="small conflict-flag" style="margin-inline-start:0;margin-top:.3rem">Records differ: ${esc(CONF((e.people||[]).find(p=>CONF(p,"birth")),"birth").values.map(v=>fdate(v.date)+" ("+v.sources.join(", ")+")").join(" or "))}</div>`:""}
        ${(e.people||[]).length?`<div class="tl-people">${e.people.map(p=>plink(p)).join(", ")}</div>`:""}
      </div>
    </div>`); }
  $("#tl").innerHTML=out.join("")||emptyState("No chronological entries match those filters.");
  const rail=$("#tlEra");
  if(rail){
    const picks=[];
    const seenEra=new Set();
    for(const dec of decades){
      const bucket=dec<1800?(Math.floor(dec/100)*100):(Math.floor(dec/50)*50);
      if(!seenEra.has(bucket)){ seenEra.add(bucket); picks.push({label:dec<1800?`${bucket}s`:`${dec}s`,dec}); }
    }
    if(picks.length>2){
      rail.hidden=false;
      rail.innerHTML='<span class="era-rail-label">Jump to Era</span>'+picks.map(x=>`<button type="button" data-jump-dec="${x.dec}">${x.label}</button>`).join("");
      $$("[data-jump-dec]",rail).forEach(btn=>btn.onclick=()=>{ const el=document.getElementById("tl-dec-"+btn.dataset.jumpDec); if(el) el.scrollIntoView({behavior:"smooth",block:"start"}); });
    } else { rail.hidden=true; }
  }
};
  $$("#tlb button").forEach(x=>x.onclick=()=>{ b=x.dataset.b; $$("#tlb button").forEach(y=>y.classList.toggle("on",y===x)); draw(); });
  $$("#tlk button").forEach(x=>x.onclick=()=>{ k=x.dataset.k; $$("#tlk button").forEach(y=>y.classList.toggle("on",y===x)); draw(); });
  $("#tlq").oninput=draw; draw(); };

/* ----- map ----- */
V.map=()=>{ setTitle("Atlas of Places"); return `<header class="page-header"><span class="eyebrow">Geography &amp; Migration</span><h1>Where We Come From</h1><p class="lede">Every marker represents a parish, town, county, or region documented in our family records. Dashed arcs trace movements from birthplace to resting place.</p></header>
 <div class="legend" id="mapLegend" aria-label="Show or hide map layers">${["miori","swindler","patterson","thomas"].map(b=>`<button type="button" class="chip map-tog" data-layer="${b}" aria-pressed="true" title="Show or hide the ${BR[b]} line"><i class="dot-${b}"></i>${BR[b]}</button>`).join("")}<button type="button" class="chip map-tog" data-layer="route" aria-pressed="true" title="Show or hide Michele's 1903 route"><i style="background:${BRCOL.center}"></i>Michele's 1903 route (overland leg inferred)</button><button type="button" class="btn ghost" id="mapPlay" style="padding:.4rem .9rem">Play Migration Arcs</button></div><div id="map" role="region" aria-label="Map of family places"></div>
 <section class="section"><span class="eyebrow">Gazetteer</span><h2>Recorded Locations</h2><div class="place-list" id="plc"></div></section>`; };
V.mapAfter=(focus)=>{ if(typeof L==="undefined"){ $("#map").innerHTML=emptyState("The map library could not load."); return; } const groups=placeGroups(); const m=L.map("map",{worldCopyJump:true,zoomSnap:0.25,zoomDelta:0.5}).setView([38,-40],3); const narrow=()=>m.getSize().x<640; const fitMin=()=>{ const w=m.getSize().x; if(w>0) m.setMinZoom(Math.max(0,Math.log2(w/256))); }; fitMin(); m.on("resize",fitMin);
  fetch("assets/land-110m.geojson?v=849110c35f").then(r=>r.json()).then(g=>{ m.createPane("land"); m.getPane("land").style.zIndex=150; L.geoJSON(g,{pane:"land",interactive:false,style:{color:"#3c362c",weight:.6,fillColor:"#1e1b16",fillOpacity:1}}).addTo(m); }).catch(()=>{});
  setTimeout(()=>m.invalidateSize(),60); setTimeout(()=>m.invalidateSize(),600); if("ResizeObserver" in window) new ResizeObserver(()=>m.invalidateSize()).observe($("#map"));
  L.tileLayer("https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",{attribution:"Tiles &copy; Esri, HERE, Garmin, &copy; OpenStreetMap contributors · Land outline: Natural Earth",maxZoom:16,crossOrigin:true}).addTo(m);
  L.tileLayer("https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}",{maxZoom:16,pane:"overlayPane",opacity:.8}).addTo(m);
  const mk={}; const bounds=[];
  for(const gp of groups){ const b=Object.entries(gp.branches).sort((a,c)=>c[1]-a[1])[0]?.[0]||"other"; const ic=L.divIcon({className:"",html:`<div class="pin" style="color:${BRCOL[b]||BRCOL.other}"></div>`,iconSize:[14,14],iconAnchor:[7,7]});
    const items=gp.items.slice().sort((a,c)=>(a.year||0)-(c.year||0)).map(it=>it.p?`<div>${it.lab}: ${plink(it.p)}${it.year?` (${it.year})`:""}</div>`:`<div>${esc(it.lab)}${it.year?` (${it.year})`:""}</div>`).join("");
    mk[gp.name]=L.marker([gp.lat,gp.lng],{icon:ic,title:gp.name,alt:gp.name}).addTo(m).bindPopup(`<b>${esc(gp.name)}</b>${gp.note?`<p>${esc(gp.note)}</p>`:""}<div style="max-height:200px;overflow:auto;margin-top:.3rem">${items}</div>`,{autoPanPaddingTopLeft:[24,56],autoPanPaddingBottomRight:[24,28],maxWidth:320}); bounds.push([gp.lat,gp.lng]); }
  const lines=[]; for(const p of D.people){ const a=geocode(p.birth.place),b=geocode(p.death.place); if(a&&b&&a.name!==b.name) lines.push({a,b,p}); }
  const layer=L.layerGroup().addTo(m); for(const l of lines) l.pl=L.polyline(curve(l.a,l.b),{color:BRCOL[l.p.branch]||BRCOL.other,weight:1.8,opacity:.55,dashArray:"4 6"}).addTo(layer).bindTooltip(`${l.p.name}: ${l.a.name} to ${l.b.name}`);
  const routeLayer=L.layerGroup().addTo(m);
  if(D.route&&D.route.order){ const pts=D.route.order.map(id=>D.places.find(x=>x.id===id)).filter(x=>x&&x.lat!=null).map(x=>[+x.lat,+(x.lng??x.lon)]); if(pts.length>1){ const seg=[]; for(let i=1;i<pts.length;i++) seg.push(...curve({lat:pts[i-1][0],lng:pts[i-1][1]},{lat:pts[i][0],lng:pts[i][1]})); L.polyline(seg,{color:BRCOL.center,weight:2.8,opacity:.9}).addTo(routeLayer).bindTooltip("Michele Miori's 1903 route. The ocean crossing, Le Havre to New York, is documented; the overland leg to Le Havre is a reconstruction. Click to open the exhibit.").on("click",()=>location.href="michele-1903/"); } }
  if(bounds.length>1) m.fitBounds(bounds,{padding:narrow()?[14,14]:[30,30]}); else if(bounds.length) m.setView(bounds[0],6);
  /* layer toggles: each family line and Michele's route can be shown or hidden; the choice is remembered on this device */
  const TOG=["miori","swindler","patterson","thomas"]; let vis={}; try{ vis=JSON.parse(localStorage.getItem("mapLayers")||"{}")||{}; }catch(e){ vis={}; }
  const isOn=k=>vis[k]!==false; const brOn=b=>!TOG.includes(b)||isOn(b);
  const gpByName=new Map(groups.map(g=>[g.name,g]));
  let timer=null;
  const applyLayers=()=>{ for(const [name,k] of Object.entries(mk)){ const gp=gpByName.get(name); const own=Object.entries(gp.branches).filter(([b])=>TOG.includes(b)); const shown=own.length?own.some(([b])=>isOn(b)):(/^(route|ship)$/.test(gp.group||"")?isOn("route"):true);
      if(shown){ const top=own.filter(([b])=>isOn(b)).sort((a,c)=>c[1]-a[1])[0]?.[0]||Object.entries(gp.branches).sort((a,c)=>c[1]-a[1])[0]?.[0]||"other"; k.setIcon(L.divIcon({className:"",html:`<div class="pin" style="color:${BRCOL[top]||BRCOL.other}"></div>`,iconSize:[14,14],iconAnchor:[7,7]})); if(!m.hasLayer(k)) k.addTo(m); } else if(m.hasLayer(k)){ k.closePopup(); m.removeLayer(k); } }
    clearInterval(timer); layer.clearLayers(); for(const l of lines) if(brOn(l.p.branch)) l.pl.addTo(layer);
    if(isOn("route")){ if(!m.hasLayer(routeLayer)) routeLayer.addTo(m); } else m.removeLayer(routeLayer);
    $$("#mapLegend .map-tog").forEach(b=>{ const on=isOn(b.dataset.layer); b.classList.toggle("off",!on); b.setAttribute("aria-pressed",on?"true":"false"); }); };
  $$("#mapLegend .map-tog").forEach(b=>b.onclick=()=>{ vis[b.dataset.layer]=!isOn(b.dataset.layer); try{ localStorage.setItem("mapLayers",JSON.stringify(vis)); }catch(e){} applyLayers(); });
  applyLayers();
  $("#mapPlay").onclick=()=>{ clearInterval(timer); layer.clearLayers(); const ls=lines.filter(l=>brOn(l.p.branch)).slice().sort((x,y)=>(x.p.birth.year||0)-(y.p.birth.year||0)); let i=0;
    const step=()=>{ if(i>=ls.length||!document.getElementById("map")) return; const l=ls[i++]; const pts=curve(l.a,l.b); const pl=L.polyline([pts[0]],{color:BRCOL[l.p.branch]||BRCOL.other,weight:2.8,opacity:.92}).addTo(layer).bindTooltip(`${l.p.name}${l.p.birth.year?" ("+l.p.birth.year+")":""}: ${l.a.name} to ${l.b.name}`); let j=1; timer=setInterval(()=>{ if(j>=pts.length){ clearInterval(timer); step(); return;} pl.addLatLng(pts[j++]); },22); }; step(); };
  $("#plc").innerHTML=groups.slice().sort((a,b)=>b.items.length-a.items.length).map(gp=>`<button type="button" class="place-row" data-pl="${esc(gp.name)}"><span class="place-row-name">${esc(gp.name)}</span><span class="place-row-count">${gp.items.length} record${gp.items.length===1?"":"s"}</span></button>`).join("")||emptyState("Places will appear as records are added.");
  $$("#plc [data-pl]").forEach(b=>b.onclick=()=>{ const k=mk[b.dataset.pl]; if(k){ if(!m.hasLayer(k)){ for(const br of Object.keys(gpByName.get(b.dataset.pl).branches)) if(TOG.includes(br)) vis[br]=true; try{ localStorage.setItem("mapLayers",JSON.stringify(vis)); }catch(e){} applyLayers(); } scrollTo({top:0,behavior:"instant"}); m.setView(k.getLatLng(),7,{animate:false}); setTimeout(()=>k.openPopup(),40); } });
  if(focus){ const k=mk[decodeURIComponent(focus)]; if(k){ m.setView(k.getLatLng(),7); setTimeout(()=>k.openPopup(),300);} } };
function curve(a,b){ const pts=[]; const mx=(a.lat+b.lat)/2+Math.abs(a.lng-b.lng)*0.12, my=(a.lng+b.lng)/2; for(let i=0;i<=40;i++){ const t=i/40; pts.push([(1-t)*(1-t)*a.lat+2*(1-t)*t*mx+t*t*b.lat,(1-t)*(1-t)*a.lng+2*(1-t)*t*my+t*t*b.lng]); } return pts; }

/* ----- stories ----- */
const STORY_ALIAS={"grandpa-baptized-dad":"louis-baptizes-steven"};
V.stories=(id)=>{ setTitle("Family Stories"); if(!D.stories.length) return `<h1>Family Stories</h1>${emptyState()}`;
 if(id){ const raw=decodeURIComponent(id); const sid=STORY_ALIAS[raw]||raw;
  if(sid!==raw&&location.hash!=="#/stories/"+encodeURIComponent(sid)) history.replaceState(null,"","#/stories/"+encodeURIComponent(sid));
  const s=D.stories.find(x=>x.id===sid); if(s){ setTitle(s.title); return storyEssayHTML(s); } }
 return `<header class="page-header"><span class="eyebrow">Chronicles &amp; Oral Tradition</span><h1>Family Stories</h1><p class="lede">Documented biographies from archival records alongside cherished family accounts, each marked with its level of proof.</p>${surpriseLink()}</header>
  <search class="toolbar" aria-label="Filter stories"><div class="chips" id="stb">${["all","miori","swindler","patterson","thomas"].map(b=>`<button type="button" data-b="${b}" class="${b==="all"?"on":""}">${b==="all"?"All Lines":BR[b]}</button>`).join("")}</div></search>
  <div class="story-grid" id="stl"></div>`; };
let _progCleanup=null;
function bindReadingProgress(){
  if(_progCleanup){ _progCleanup(); _progCleanup=null; }
  const bar=$("#essayProg"); if(!bar) return;
  const upd=()=>{ const max=Math.max(1,document.documentElement.scrollHeight-window.innerHeight); bar.style.width=Math.min(100,Math.max(0,(window.scrollY/max)*100)).toFixed(1)+"%"; };
  window.addEventListener("scroll",upd,{passive:true});
  window.addEventListener("resize",upd,{passive:true});
  upd();
  _progCleanup=()=>{ window.removeEventListener("scroll",upd); window.removeEventListener("resize",upd); };
}
V.storiesAfter=id=>{
  if(id==="cora-selma") mountSelmaRates();
  if($(".story-gallery")){ const sid=decodeURIComponent((location.hash.split("/")[2]||"").split("?")[0]||""); const s=D.stories.find(x=>x.id===sid); if(s) bindPhotoLightbox(s.images.map(storyImageItem)); }
  if($("#essayProg")) bindReadingProgress();
  $$("[data-print-page]").forEach(b=>b.onclick=()=>window.print());
  if(!$("#stl")) return;
  const draw=b=>{ $("#stl").innerHTML=D.stories.filter(s=>b==="all"||s.branch===b||s.people.some(p=>p.branch===b)).map(storyCardHTML).join("")||emptyState("No stories recorded for this line yet."); };
  $$("#stb button").forEach(x=>x.onclick=()=>{ $$("#stb button").forEach(y=>y.classList.toggle("on",y===x)); draw(x.dataset.b); }); draw("all"); };
function storyCardHTML(s){
  const br=s.branch||s.people[0]?.branch||"other";
  const long=text(s.body).length>440;
  const body=s.summary?`<p>${esc(s.summary)}</p>`:md(long?truncate(text(s.body),420):s.body);
  return `<article class="story-card">
    <div class="story-card-kicker"><i class="branch-dot dot-${br}"></i><span>${esc(BR[br]||"Family")} Line</span>${s.year?`<span>· ${esc(s.year)}</span>`:""}${s.images&&s.images.length?`<span>· ${s.images.length} ${s.images.length===1?"Photo":"Photos"}</span>`:""} ${badge(s.confidence)}</div>
    ${storyLeadHTML(s)}
    <h3><a href="#/stories/${encodeURIComponent(s.id)}">${esc(s.title)}</a></h3>
    <div class="prose">${body}</div>
    ${s.quote&&s.quote.text?`<blockquote class="quote" style="font-size:1.25rem;margin:1rem 0">"${esc(s.quote.text)}"${s.quote.cite?`<cite>${md(s.quote.cite).replace(/^<p>|<\/p>\s*$/g,"")}</cite>`:""}</blockquote>`:""}
    ${s.people.length?`<p class="small muted" style="margin:.75rem 0">Relatives: ${s.people.map(p=>plink(p)).join(", ")}</p>`:""}
    <div style="margin-top:.5rem"><a class="link-arrow" href="#/stories/${encodeURIComponent(s.id)}">Read Full Essay →</a></div>
  </article>`;
}
function storyEssayHTML(s){
  const br=s.branch||s.people[0]?.branch||"other";
  const srcl=s.sources.map(x=>{ const sid=String(typeof x==="object"?(x.id||""):x); const S=D.srcById.get(sid)||D.srcById.get(sid.toLowerCase()); return S?`<a href="#/sources/${encodeURIComponent(S.id)}">${esc(S.id)}</a>`:esc(text(x)); });
  const words=text(s.body||s.summary).trim().split(/\s+/).filter(Boolean).length;
  const mins=Math.max(1,Math.round(words/210));
  const idx=D.stories.indexOf(s);
  const prevS=idx>0?D.stories[idx-1]:null;
  const nextS=(idx>=0&&idx<D.stories.length-1)?D.stories[idx+1]:null;
  const hasGal=s.images&&s.images.length>=2;
  return `<div class="reading-progress" aria-hidden="true"><span id="essayProg"></span></div>
  <article class="essay ${hasGal?"has-gallery":""}">
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="#/stories">← All Family Stories</a></nav>
    <header class="essay-header">
      <div class="story-card-kicker"><i class="branch-dot dot-${br}"></i><span>${esc(BR[br]||"Family")} Line</span>${s.year?`<span>· ${esc(s.year)}</span>`:""} ${badge(s.confidence)}</div>
      <h1>${esc(s.title)}</h1>
      <div class="essay-meta-line">${mins} min read${s.images&&s.images.length?` · ${s.images.length} ${s.images.length===1?"photo":"photos"}`:""}${srcl.length?` · ${srcl.length} ${srcl.length===1?"source":"sources"} cited`:""}</div>
    </header>
    ${s.image?`<img src="${esc(s.image)}" alt="" loading="lazy" style="margin:0 0 1.75rem;border:1px solid var(--line)">`:""}
    ${s.id==="sylvan-vampire"?broadcastReference()+tapsPhotograph():""}
    <div class="prose dropcap">${md(s.body||s.summary)}</div>
    ${storyGalleryHTML(s)}
    ${s.quote&&s.quote.text?`<blockquote class="quote">"${esc(s.quote.text)}"${s.quote.cite?`<cite>${md(s.quote.cite).replace(/^<p>|<\/p>\s*$/g,"")}</cite>`:""}</blockquote>`:""}
    <div class="essay-actions">
      ${s.link?`<a class="btn" href="${esc(s.link)}">${/michele/.test(s.link)?"Enter the 1903 Exhibition":"Explore Further"} →</a>`:""}
      <button type="button" class="btn ghost" data-print-page>Print Story</button>
    </div>
    <footer class="essay-footer">
      ${s.people.length?`<p><b>Relatives mentioned:</b> ${s.people.map(p=>plink(p)).join(", ")}</p>`:""}
      ${srcl.length?`<p><b>Sources cited:</b> ${srcl.join(", ")}</p>`:""}
      ${(prevS||nextS)?`<nav class="essay-nav" aria-label="More family stories">${prevS?`<a class="prev" href="#/stories/${encodeURIComponent(prevS.id)}"><small>← Previous Story</small><b>${esc(prevS.title)}</b></a>`:`<span></span>`}${nextS?`<a class="next" href="#/stories/${encodeURIComponent(nextS.id)}"><small>Next Story →</small><b>${esc(nextS.title)}</b></a>`:""}</nav>`:""}
    </footer>
  </article>`;
}

/* ----- related ----- */
V.related=()=>{ setTitle("Kinship Calculator"); if(D.people.length<2) return `<h1>Kinship</h1>${emptyState()}`;
  const opts=D.people.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(p=>`<option value="${esc(p.id)}">${esc(p.name)}${p.birth.year?` (${p.birth.year})`:""}</option>`).join("");
  return `<header class="page-header"><span class="eyebrow">Kinship &amp; Lineage</span><h1>How Are We Related?</h1><p class="lede">Choose any two individuals in the archive to trace their shared ancestor or marriage connection step by step.</p></header>
  <div class="kinship-panel">
    <div class="rel-pick">
      <label>First person<select id="ra">${opts}</select></label>
      <button type="button" class="btn ghost" id="rswap" aria-label="Swap the two people">⇄ Swap</button>
      <label>Second person<select id="rb">${opts}</select></label>
    </div>
    <div class="rel-result" id="rres" aria-live="polite"></div>
  </div>
  <section class="section"><span class="eyebrow">Reference</span><h2>A Brief Guide to Kinship Terms</h2>
    <div class="glossary-grid">
      <div class="glossary-item"><h3>Great-Grandparents</h3><p>A grandparent's parents. Add one "great" for each generation further back; a 2x-great-grandfather is a grandparent's grandfather.</p></div>
      <div class="glossary-item"><h3>First Cousins</h3><p>Relatives who share grandparents. Their parents are brothers or sisters.</p></div>
      <div class="glossary-item"><h3>Second &amp; Third Cousins</h3><p>Second cousins share great-grandparents; third cousins share 2x-great-grandparents, and so forth.</p></div>
      <div class="glossary-item"><h3>"Once Removed"</h3><p>"Removed" counts generations apart. A parent's first cousin is your first cousin once removed.</p></div>
      <div class="glossary-item"><h3>Grandaunts &amp; Granduncles</h3><p>The brothers and sisters of a grandparent, often called great-aunts and great-uncles in family conversation.</p></div>
      <div class="glossary-item"><h3>In-Laws</h3><p>Relatives joined through marriage rather than blood descent, such as an aunt's husband or a brother's wife.</p></div>
    </div>
  </section>`; };
V.relatedAfter=(q)=>{ const params=new URLSearchParams(q||""); const a=$("#ra"),b=$("#rb"); if(!a) return;
  const mich=D.people.find(p=>/michele/i.test(p.name)&&/miori/i.test(p.name)); const has=v=>v&&D.byId.has(v);
  a.value=has(params.get("a"))?params.get("a"):(D.kids[0]?.id||D.people[0].id);
  b.value=has(params.get("b"))?params.get("b"):(params.get("a")?(D.kids[0]?.id||D.people[1].id):(mich?.id||D.people[1].id));
  if(a.value===b.value) b.value=(D.kids[1]||D.people.find(p=>p.id!==a.value)).id;
  const go=()=>{ const A=D.byId.get(a.value),B=D.byId.get(b.value); const r=relate(A,B);
   $("#rres").innerHTML=r?`<p class="muted" style="margin-bottom:.1rem">${esc(A.name)} is ${esc(B.given)}'s</p><div class="big">${esc(r.label)}</div><div class="path">${r.path.map((p,i)=>`${i?'<span class="arrow" aria-hidden="true">→</span>':""}${plink(p)}`).join("")}</div>${r.da>0&&r.db>0?`<p class="muted small" style="margin-top:.75rem">Closest shared ancestor: <strong>${esc(r.path[r.da].name)}</strong> (${r.da} generation${r.da>1?"s":""} above ${esc(A.given)}, ${r.db} above ${esc(B.given)}).</p>`:""}`:`<p class="muted">No documented path links these two individuals yet.</p>`; };
  a.onchange=b.onchange=go; $("#rswap").onclick=()=>{ const t=a.value; a.value=b.value; b.value=t; go(); }; go(); };

/* ----- play ----- */
function stampVisit(p){ const s=store.get("passport",{}); for(const k of ["birth","death","burial"]){ const g=geocode(p[k].place); if(g) s[g.name]=true; } store.set("passport",s); }
V.play=()=>{ setTitle("Parlour Quiz & Passport"); return `<header class="page-header"><span class="eyebrow">Pastimes</span><h1>Parlour Quiz &amp; Family Passport</h1><p class="lede">For curious readers of every generation: test your familiarity with our ancestors and collect postmarks as you explore their biographies.</p></header>
 <section class="section parlour-box"><span class="eyebrow" style="text-align:center">Biographical Riddle</span><h2 style="text-align:center">Who Am I?</h2><div class="quiz" id="quiz"></div></section>
 <section class="section parlour-box"><span class="eyebrow">Travelogue</span><h2>Ancestral Place Passport</h2><p class="muted">Open relatives' biographies across the archive to collect a postmark for each birthplace and resting place.</p><div class="passport" id="pass"></div></section>`; };
V.playAfter=()=>{
  const all=placeGroups().map(g=>g.name); const got=store.get("passport",{});
  $("#pass").innerHTML=all.length?`<p class="score" style="grid-column:1/-1;margin:0 0 .5rem">${all.filter(n=>got[n]).length} of ${all.length} postmarks collected</p>`+all.map(n=>`<div class="stamp ${got[n]?"got":""}"><div><b>${got[n]?"Visited":"Unvisited"}</b>${esc(n)}</div></div>`).join(""):emptyState();
  let score=store.get("score",0); const pool=D.people.filter(p=>p.birth.year&&!D.kids.includes(p));
  const ask=()=>{ if(pool.length<3){ $("#quiz").innerHTML=emptyState("More biographical details are needed before the quiz can begin."); return; } const p=pool[Math.floor(Math.random()*pool.length)];
    const clues=[p.birth.place?`I was born in ${p.birth.place} in ${p.birth.year}.`:`I was born in ${p.birth.year}.`]; if(p.occupation) clues.push(`My occupation: ${p.occupation}.`); else if(p.death.place&&p.death.place!==p.birth.place) clues.push(`I died in ${p.death.place}.`);
    const opts=[p,...pool.filter(x=>x!==p).sort(()=>Math.random()-.5).slice(0,2)].sort(()=>Math.random()-.5);
    $("#quiz").innerHTML=`<p class="score">Correct answers: ${score}</p><p class="q">"${esc(clues.join(" "))}"</p><div class="opts">${opts.map(o=>`<button type="button" data-id="${esc(o.id)}">${esc(o.name)}</button>`).join("")}</div><p id="qr" aria-live="polite" style="margin-top:1rem"></p>`;
    $$("#quiz .opts button").forEach(b=>b.onclick=()=>{ const ok=b.dataset.id===p.id; $$("#quiz .opts button").forEach(x=>{ x.disabled=true; if(x.dataset.id===p.id) x.classList.add("right"); else if(x===b) x.classList.add("wrong"); }); if(ok){ score++; store.set("score",score); }
      $("#qr").innerHTML=`${ok?"Correct.":"Not quite."} That was ${plink(p)}. <button type="button" class="btn ghost" id="qn" style="margin-left:.6rem;padding:.38rem .85rem">Next Riddle</button>`; $("#qn").onclick=ask; }); };
  ask(); };

/* ----- sources ----- */
V.sources=()=>{ setTitle("Sources"); if(!D.sources.length) return `<h1>Sources</h1>${emptyState()}`;
 return `<header class="page-header"><span class="eyebrow">Bibliography &amp; Citations</span><h1>Archival Sources</h1><p class="lede">${D.sources.length} civil records, parish registers, census sheets, ship manifests, obituaries, and reference trees cited across the archive.</p></header>
  <search class="toolbar" aria-label="Filter sources"><input type="search" id="sq" placeholder="Filter by source ID, title, or archive..." aria-label="Filter sources" style="width:min(440px,100%)"></search>
  <div id="sl" class="sources-ledger"></div>`; };
V.sourcesAfter=(id)=>{ if(!$("#sl")) return; const targetId=id?decodeURIComponent(id).toLowerCase():""; const draw=()=>{ const q=$("#sq").value.toLowerCase(); $("#sl").innerHTML=D.sources.filter(s=>!q||[s.id,s.title,s.repo,s.type,text(s.notes)].join(" ").toLowerCase().includes(q)).map(s=>{ const who=D.people.filter(p=>p.sourcesRaw.some(x=>String(typeof x==="object"?x.id:x)===s.id)); const hi=targetId&&s.id.toLowerCase()===targetId?" highlighted":"";
   return `<div class="src${hi}" id="src-${esc(s.id)}"><code>${esc(s.id)}</code><div class="src-body"><div><b>${s.url?`<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>`:esc(s.title)}</b>${s.type?` <span class="chip" style="margin-left:.4rem">${esc(s.type)}</span>`:""}</div><div class="small muted">${esc([s.repo,s.date,s.accessed?"accessed "+s.accessed:""].filter(Boolean).join(" · "))}</div>${s.notes?`<div class="small">${md(s.notes)}</div>`:""}${who.length?`<div class="small muted">Cited for: ${who.map(p=>plink(p)).join(", ")}</div>`:""}</div></div>`; }).join("")||emptyState("No sources match that filter."); };
  $("#sq").oninput=draw; draw(); if(id){ const scrollSrc=()=>{ const el=document.getElementById("src-"+decodeURIComponent(id))||$(".src.highlighted"); if(el) el.scrollIntoView({block:"center",behavior:"instant"}); }; requestAnimationFrame(scrollSrc); setTimeout(scrollSrc,150); if(document.fonts&&document.fonts.ready) document.fonts.ready.then(scrollSrc); } };

/* ---------- router ---------- */
function closeNav(){
  const n=$("#nav"), btn=$(".navtoggle");
  if(n) n.classList.remove("open");
  if(btn) btn.setAttribute("aria-expanded","false");
}
function route(){
  if(!_ready){ $("#main").innerHTML='<div class="loading">Opening the family archive...</div>'; return; }
  if(_progCleanup){ _progCleanup(); _progCleanup=null; }
  const h=location.hash.replace(/^#\/?/,"");
  const [path,query]=h.split("?");
  const [view,arg]=path.split("/");
  const name=({"":"home",discover:"discover",tree:"tree",people:"people",person:"person",album:"album",timeline:"timeline",map:"map",stories:"stories",related:"related",play:"play",sources:"sources",family:"family"})[view]||"home";
  if(typeof closePhotoLb==="function") closePhotoLb();
  closeSearch();
  closeNav();
  const a=(name==="people"||name==="related"||name==="album")?query:arg;
  const main=$("#main");
  main.innerHTML=V[name](a);
  $("#tip").hidden=true;
  $$(".nav a").forEach(x=>x.classList.toggle("active",view!==""&&x.getAttribute("href")==="#/"+(view==="person"?"people":view==="family"?"tree":view)));
  if(!(name==="sources"&&arg)) window.scrollTo({top:0,left:0,behavior:"instant"});
  const after=V[name+"After"];
  if(after) try{ after(a); }catch(e){ console.warn(e); }
  main.focus({preventScroll:true});
}

let _lbReturn=null, _lbItems=[], _lbIndex=0, _lbTouch=null;
function lbFocusables(){
  const lb=$("#photo-lb"); if(!lb||lb.hidden) return [];
  return $$("button, a[href]", lb).filter(el=>!el.hidden && !el.disabled && el.getAttribute("aria-hidden")!=="true");
}
function closePhotoLb(){
  const lb=$("#photo-lb"); if(!lb||lb.hidden) return;
  lb.hidden=true;
  document.body.classList.remove("photo-lb-open");
  const img=$("#photo-lb-img"); if(img){ img.removeAttribute("src"); img.alt=""; }
  const cap=$("#photo-lb-cap"), meta=$("#photo-lb-meta"), who=$("#photo-lb-people"), st=$("#photo-lb-status");
  if(cap) cap.textContent=""; if(meta) meta.innerHTML=""; if(who) who.innerHTML=""; if(st) st.textContent="";
  _lbItems=[]; _lbIndex=0;
  if(_lbReturn&&typeof _lbReturn.focus==="function") try{ _lbReturn.focus(); }catch(e){}
  _lbReturn=null;
}
function renderPhotoLb(){
  const items=_lbItems, i=_lbIndex, ph=items[i]; if(!ph) return;
  const img=$("#photo-lb-img"), cap=$("#photo-lb-cap"), meta=$("#photo-lb-meta"), who=$("#photo-lb-people"), st=$("#photo-lb-status");
  const lb=$("#photo-lb");
  img.src=ph.src; img.alt=ph.alt||"";
  if(cap) cap.textContent=ph.caption||ph.alt||"";
  if(meta&&ph.extSource!==undefined){ meta.innerHTML=storyCreditHTML(ph); } else if(meta) meta.innerHTML=`${ph.dateHTML||""} <span class="photo-credit">${esc(ph.credit||"Family-provided")}</span>${ph.source?` <a class="photo-src" href="#/sources/${encodeURIComponent(ph.source)}">${esc(ph.source)}</a>`:""}${ph.dateNote?`<div class="photo-note">${esc(ph.dateNote)}</div>`:""}`;
  if(who) who.innerHTML=(ph.people&&ph.people.length)?("Pictured: "+ph.people.map(p=>plink(p)).join(", ")):"";
  if(st) st.textContent=items.length>1?(`${i+1} of ${items.length}`):"";
  const prev=$(".photo-lb-prev",lb), next=$(".photo-lb-next",lb);
  const many=items.length>1;
  if(prev) prev.hidden=!many; if(next) next.hidden=!many;
}
function showPhotoLb(i){
  if(!_lbItems.length) return;
  _lbIndex=(i+_lbItems.length)%_lbItems.length;
  renderPhotoLb();
}
function openPhotoLb(items, index, from){
  const lb=$("#photo-lb"); if(!lb||!items||!items.length) return;
  _lbItems=items; _lbIndex=Math.max(0, Math.min(index||0, items.length-1));
  _lbReturn=from||document.activeElement;
  lb.hidden=false;
  document.body.classList.add("photo-lb-open");
  renderPhotoLb();
  const closeBtn=$(".photo-lb-close",lb); if(closeBtn) closeBtn.focus();
}
function bindPhotoLightbox(items){
  const fallback=items;
  $$(".photo-open").forEach(btn=>{
    btn.addEventListener("click",()=>{
      const grid=btn.closest("[data-gallery]");
      const list=fallback||(grid&&grid._items)||null;
      let set=list;
      if(!set){
        const p=D.byId.get(decodeURIComponent((location.hash.split("/")[2]||"").split("?")[0]||""));
        set=(p?orderedPhotos(p):[]).map(ph=>isContext(ph)?storyImageItem(ph):photoItem(ph,[p]));
      }
      const idx=+(btn.getAttribute("data-photo-index")||0);
      openPhotoLb(set, idx, btn);
    });
  });
}
(function initPhotoLb(){
  const lb=$("#photo-lb"); if(!lb) return;
  const closeBtn=$(".photo-lb-close",lb); if(closeBtn) closeBtn.addEventListener("click",closePhotoLb);
  const prev=$(".photo-lb-prev",lb), next=$(".photo-lb-next",lb);
  if(prev) prev.addEventListener("click",()=>showPhotoLb(_lbIndex-1));
  if(next) next.addEventListener("click",()=>showPhotoLb(_lbIndex+1));
  lb.addEventListener("click",e=>{ if(e.target===lb||e.target.classList.contains("photo-lb-stage")) closePhotoLb(); });
  lb.addEventListener("touchstart",e=>{ const t=e.changedTouches[0]; if(t) _lbTouch={x:t.clientX,y:t.clientY}; }, {passive:true});
  lb.addEventListener("touchend",e=>{
    if(!_lbTouch||!_lbItems.length) return;
    const t=e.changedTouches[0]; if(!t) return;
    const dx=t.clientX-_lbTouch.x, dy=t.clientY-_lbTouch.y; _lbTouch=null;
    if(Math.abs(dx)<50||Math.abs(dx)<Math.abs(dy)) return;
    if(dx<0) showPhotoLb(_lbIndex+1); else showPhotoLb(_lbIndex-1);
  }, {passive:true});
})();

document.addEventListener("keydown",e=>{
  const lb=$("#photo-lb");
  if(lb&&!lb.hidden){
    if(e.key==="Escape"){ e.preventDefault(); closePhotoLb(); return; }
    if(e.key==="ArrowLeft"){ e.preventDefault(); showPhotoLb(_lbIndex-1); return; }
    if(e.key==="ArrowRight"){ e.preventDefault(); showPhotoLb(_lbIndex+1); return; }
    if(e.key==="Tab"){
      const f=lbFocusables(); if(!f.length) return;
      const i=f.indexOf(document.activeElement);
      if(e.shiftKey){ if(i<=0){ e.preventDefault(); f[f.length-1].focus(); } }
      else if(i===f.length-1||i<0){ e.preventDefault(); f[0].focus(); }
      return;
    }
  }
  const s=$("#search");
  if(e.key==="Escape"&&$("#nav").classList.contains("open")){ closeNav(); $(".navtoggle")?.focus(); return; }
  if(e.key==="/"&&s.hidden&&!/input|select|textarea/i.test(document.activeElement.tagName)){ e.preventDefault(); openSearch(); }
  else if(e.key==="Escape"&&!s.hidden) closeSearch();
  else if(!s.hidden&&(e.key==="ArrowDown"||e.key==="ArrowUp"||e.key==="Enter")){ const l=$$("#searchResults a"); if(!l.length) return; let i=l.findIndex(a=>a.classList.contains("sel")); if(e.key==="Enter"){ if(l[i]){ e.preventDefault(); location.href=l[i].href; closeSearch(); } return; } e.preventDefault(); l[i]?.classList.remove("sel"); i=(i+(e.key==="ArrowDown"?1:-1)+l.length)%l.length; l[i].classList.add("sel"); l[i].scrollIntoView({block:"nearest"}); }
});
$("#openSearch").onclick=openSearch;
if($("#closeSearchBtn")) $("#closeSearchBtn").onclick=closeSearch;
$("#search").addEventListener("click",e=>{ if(e.target.id==="search"||e.target.closest("#searchResults a")) closeSearch(); });
$("#searchInput").addEventListener("input",e=>renderSearch(e.target.value));
$(".navtoggle").onclick=()=>{ const n=$("#nav"); n.classList.toggle("open"); $(".navtoggle").setAttribute("aria-expanded",n.classList.contains("open")); };
document.addEventListener("click",e=>{ const n=$("#nav"); if(n&&n.classList.contains("open")&&!e.target.closest(".topbar")) closeNav(); });
window.addEventListener("hashchange",route);
/* ----- update check: version.json vs the build stamped into index.html (tools/stamp.py) ----- */
(function updateCheck(){
  const meta=document.querySelector('meta[name="site-build"]'); const mine=meta&&meta.content; if(!mine) return;
  let last=0, shown=false;
  const show=()=>{ if(shown) return; shown=true; const n=document.createElement("div"); n.className="update-note"; n.setAttribute("role","status");
    n.innerHTML='<button type="button" class="update-note-go">Updated, tap to refresh</button><button type="button" class="update-note-x" aria-label="Dismiss">&times;</button>';
    n.querySelector(".update-note-go").onclick=()=>location.reload(); n.querySelector(".update-note-x").onclick=()=>n.remove(); document.body.appendChild(n); };
  const check=()=>{ const now=Date.now(); if(shown||now-last<300000) return; last=now;
    fetch("version.json",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(v=>{ if(v&&v.build&&v.build!==mine) show(); }).catch(()=>{}); };
  check(); document.addEventListener("visibilitychange",()=>{ if(document.visibilityState==="visible") check(); }); window.addEventListener("focus",check);
})();
// The contact address is put together here so it is not written out in the page source for scrapers.
$$(".contact-link").forEach(a=>{ const e=a.dataset.u+"@"+a.dataset.d; a.href="mailto:"+e; a.textContent=e; const l=a.closest(".contact-line"); if(l) l.hidden=false; });
/* shared with assets/js/family.js, which adds the #/family view */
window.MFT={D,V,store,esc,life,toKids,portraitOf,faceOf,thumbAttrs,sortChildrenList,BR,BRCOL,setTitle,emptyState,$,$$};
load().then(route).catch(e=>{ console.error(e); $("#main").innerHTML=emptyState("Something went wrong loading the family archive."); });
})();
