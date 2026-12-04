/* Steven Miori's Family Tree. Data-driven static site: everything renders from /data/*.json. */
(function(){
"use strict";
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const srcLinks=h=>h.replace(/\(((?:[SC]\d{1,3}[a-z]?)(?:\s*[,;]\s*(?:and\s+)?[SC]\d{1,3}[a-z]?)*)\)/g,(m,ids)=>'<span class="srcref">('+ids.split(/\s*[,;]\s*(?:and\s+)?/).map(i=>`<a href="#/sources/${i}" title="Source ${i}">${i}</a>`).join(", ")+")</span>");
const md=t=>{ if(!t) return ""; t=Array.isArray(t)?t.join("\n\n"):String(t); try{ return srcLinks(DOMPurify.sanitize(marked.parse(t))); }catch(e){ return "<p>"+esc(t)+"</p>"; } };
const slug=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const BR={miori:"Miori",swindler:"Swindler",patterson:"Patterson",thomas:"Thomas",other:"Other"};
const BRCOL={miori:"#4fc3a1",swindler:"#f0a35e",patterson:"#6aa8ff",thomas:"#b48cff",other:"#8d98ad",center:"#e8b86d"};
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
const branchChip=b=>b?`<span class="chip"><i class="dot-${b}"></i>${BR[b]||b}</span>`:"";
const MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const fdate=(v,withYear=true)=>{ const t=String(v??"").trim(); const m=t.match(/^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/); if(!m) return t; const [,y,mo,d]=m; if(!mo) return y; const ms=MON[+mo-1]; if(!d) return withYear?`${ms} ${y}`:ms; return withYear?`${+d} ${ms} ${y}`:`${+d} ${ms}`; };
const life=p=>{ const by=p.birth.year, dy=p.death.year; if(by||dy) return `${by??"?"} to ${dy??(p.living?"present":"?")}`; const b=p.birth.date||"", d=p.death.date||""; return b||d?`${fdate(b)}${d?" to "+fdate(d):""}`:(p.living?"Living":""); };
const plink=(p,label)=>p?`<a href="#/person/${encodeURIComponent(p.id)}">${esc(label||p.name)}</a>`:"";
const initials=n=>String(n||"?").split(/\s+/).filter(w=>/^[A-Za-z]/.test(w)).slice(0,2).map(w=>w[0]).join("").toUpperCase();

/* ---------- load + normalize ---------- */
async function getJSON(u){ try{ const r=await fetch(u,{cache:"no-cache"}); if(!r.ok) return null; return await r.json(); }catch(e){ return null; } }
function listFrom(j,keys){ if(!j) return []; if(Array.isArray(j)) return j; for(const k of keys) if(Array.isArray(j[k])) return j[k];
  if(typeof j==="object"){ const vals=Object.entries(j).filter(([k,v])=>v&&typeof v==="object"&&!Array.isArray(v)); if(vals.length&&vals.length===Object.keys(j).length) return vals.map(([k,v])=>({id:k,...v})); } return []; }

const KNOWN=new Set("id pid key name full_name fullName display_name given given_name givenName first first_name firstName surname last last_name lastName family_name maiden maiden_name nickname aka birth born birth_date birthDate born_date birth_place birthPlace death died death_date deathDate died_date death_place deathPlace burial buried burial_place burialPlace confidence status certainty parents father mother father_id mother_id fatherId motherId parent_ids parentIds spouse spouses spouse_id spouse_ids spouseIds married_to children child_ids childIds sex gender branch line side sources source source_ids sourceIds bio summary notes story description about fun_facts fun_fact facts highlights photo image portrait living generation gen occupation military marriage marriages knownAs known_as ahnentafel relationToKids side directAncestor parentLinkConfidence photos siblingOrder sibling_order birthOrder".split(" "));

function normPhotos(p){
  return asArr(p.photos).map((ph,i)=>{
    if(!ph||typeof ph!=="object") return null;
    const src=text(ph.src); if(!src) return null;
    return {id:String(ph.id||("photo-"+i)),src,width:+ph.width||0,height:+ph.height||0,mime:text(ph.mime)||"image/jpeg",
      caption:text(ph.caption),credit:text(ph.credit)||"family-provided",source:text(ph.source),
      date:text(ph.date),dateConfidence:String(ph.dateConfidence||"").toLowerCase(),dateNote:text(ph.dateNote),role:text(ph.role),
      added:text(first(ph,["added","addedDate","dateAdded","added_at"]))};
  }).filter(Boolean);
}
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
    moreNotes:(()=>{ const bio=first(p,["bio","summary"]); const n=p.notes; return (bio&&n&&String(n)!==String(bio))?n:""; })(),
    funFacts:asArr(first(p,["fun_facts","fun_fact","highlights"])).map(text).filter(Boolean),
    facts:first(p,["facts"]),photo:text(first(p,["photo","image","portrait"])),photos:normPhotos(p),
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
    // spouseIds first, in data order. Do not copy a one-way link onto the other person.
    p.spouses=[];
    for(const r of refIds(p._spouseRef)){
      const q=resolve(r);
      if(!q){ console.warn("spouseIds: missing id "+r+" on "+p.id); continue; }
      if(q!==p&&!p.spouses.includes(q)) p.spouses.push(q);
    }
    for(const r of refIds(p._childRef)){ const c=resolve(r); if(c&&!c.parents.includes(p)){ if(p.sex==="F"){ if(!c.mother) c.mother=p; } else if(p.sex==="M"){ if(!c.father) c.father=p; } else if(!c.father) c.father=p; else if(!c.mother) c.mother=p; c.parents=[c.father,c.mother].filter(Boolean);} }
  }
  for(const p of D.people) for(const q of p.parents) if(!q.children.includes(p)) q.children.push(p);
  // Inferred spouses from a shared child, appended after any spouseIds.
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
function normStory(s,i){ return {id:String(s.id||slug(s.title)||"s"+i),title:text(first(s,["title","name","headline"]))||"A family story",body:first(s,["body","paragraphs","text","content","story","markdown","description"]),quote:s.quote&&typeof s.quote==="object"?s.quote:(s.quote?{text:String(s.quote)}:null),link:text(s.link),
  summary:text(first(s,["summary","teaser","kid_version","short"])),year:text(first(s,["year","date","era"])),confidence:normConf(text(first(s,["confidence","status"]))),
  people:refIds(first(s,["people","person_ids","persons","person"])).map(resolve).filter(Boolean),branch:normBranch(first(s,["branch","side","line"])),
  tags:asArr(first(s,["tags","tag","category"])).map(text),image:text(first(s,["image","photo"])),sources:asArr(first(s,["sources","source","source_ids"])),funFact:text(first(s,["fun_fact","did_you_know"]))}; }
function normSource(s,i){ if(typeof s==="string") return {id:"S"+(i+1),title:s}; return {id:String(first(s,["id","key","ref"])??"S"+(i+1)),title:text(first(s,["title","name","citation","label"]))||"Source",url:text(first(s,["url","link","href"]))||text(asArr(s.urls)[0]),urls:asArr(s.urls).map(String),
  type:text(first(s,["kind","type","category"])),repo:text(first(s,["repository","publisher","site","archive"])),notes:first(s,["notes","note","detail","description","summary"]),accessed:text(first(s,["accessed","date_accessed","retrieved"])),date:text(first(s,["date","year"]))}; }

async function load(){
  const [pp,tl,st,sr,fa,pl,si]=await Promise.all(["people","timeline","stories","sources","facts","places","site"].map(n=>getJSON(`data/${n}.json`))); D.overrides=await getJSON("data/overrides.json").catch(()=>null)||{};
  D.site=si||(pp&&!Array.isArray(pp)&&pp.site)||{}; if(pp&&pp.fanChart){ D.fan=pp.fanChart; if(!D.site.center_ids&&pp.fanChart.center) D.site.center_ids=pp.fanChart.center.ids; } if(pp&&pp.title&&!D.site.title) D.site.title=pp.title; D.confKey=(pp&&pp.confidenceKey)||{}; D.lines=(D.fan&&D.fan.lines)||{}; D.unknownSlots=new Set(((D.fan&&D.fan.unknownSlots)||[]).map(x=>x.ahnentafel));
  D.people=listFrom(pp,["people","persons","individuals"]).map(normPerson);
  const seen=new Set(); for(const p of D.people){ while(seen.has(p.id)) p.id+="-x"; seen.add(p.id); D.byId.set(p.id,p); if(!D.byId.has(slug(p.id))) D.byId.set(slug(p.id),p); }
  linkAll(); findCenter();
  D.sources=listFrom(sr,["sources"]).map(normSource); for(const s of D.sources){ D.srcById.set(s.id,s); D.srcById.set(s.id.toLowerCase(),s); }
  D.stories=listFrom(st,["stories"]).map(normStory);
  D.timeline=listFrom(tl,["events","timeline"]).map(normEvent);
  D.facts=listFrom(fa,["facts"]).map(text).filter(Boolean);
  D.places=listFrom(pl,["places"]); D.route=pl&&!Array.isArray(pl)?(pl.michele1903Route||null):null;
  buildEvents(); buildAlbum(); buildSearch();
}
function buildEvents(){
  const ev=[...D.timeline];
  for(const p of D.people){
    if(p.birth.year) ev.push({year:p.birth.year,date:p.birth.date,md:parseMD(p.birth.date),title:`${p.name} is born`,place:p.birth.place,kind:"birth",people:[p],branch:p.branch,confidence:p.confidence});
    if(p.death.year) ev.push({year:p.death.year,date:p.death.date,md:parseMD(p.death.date),title:`${p.name} dies`,place:p.death.place,kind:"death",people:[p],branch:p.branch,confidence:p.confidence});
    if(p.sex!=="F") for(const m of asArr(p.marriage)){ const e=evt(m,[],[],{}); const sp=m&&typeof m==="object"&&m.spouse?text(m.spouse):(p.spouses[0]?.name||""); if(e.year) ev.push({year:e.year,date:e.date,md:parseMD(e.date),title:`${p.name} marries${sp?" "+sp:""}`,place:e.place,kind:"marriage",people:[p,...p.spouses.slice(0,1)],branch:p.branch,confidence:p.confidence}); }
  }
  for(const e of ev){ if(!e.branch) e.branch=(e.people||[]).map(p=>p.branch).find(Boolean)||""; }
  D.events=ev.filter(e=>e.year).sort((a,b)=>a.year-b.year||(a.md?.m||0)-(b.md?.m||0)||(a.md?.d||0)-(b.md?.d||0));
}

/* ---------- relationships ---------- */
function ancestorsOf(p){ const m=new Map([[p.id,{d:0,path:[p]}]]); const q=[p]; while(q.length){ const x=q.shift(); const cur=m.get(x.id); for(const y of x.parents){ if(!m.has(y.id)){ m.set(y.id,{d:cur.d+1,path:[...cur.path,y]}); q.push(y);} } } return m; }
const greats=n=>n<=0?"":"great-".repeat(n);
const ord=n=>{ const s=["th","st","nd","rd"], v=n%100; return n+(s[(v-20)%10]||s[v]||s[0]); };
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
  // Bare kinship words like "great-grandaunt" are incomplete without a possessor, so we do not show them alone.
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
  // Prefer a blood path on the fan side when the person is an ancestor.
  if(slot==="Steven"&&rs&&!rs.inlaw) return {who:"Steven",rel:rs,why:"fan-slot-steven"};
  if(slot==="Emmalie"&&re&&!re.inlaw) return {who:"Emmalie",rel:re,why:"fan-slot-emmalie"};
  const opts=[];
  if(rs) opts.push({who:"Steven",rel:rs,inlaw:!!rs.inlaw,dist:relDist(rs)});
  if(re) opts.push({who:"Emmalie",rel:re,inlaw:!!re.inlaw,dist:relDist(re)});
  if(!opts.length) return null;
  if(opts.length===1) return {...opts[0],why:opts[0].inlaw?"only-inlaw":"only-blood"};
  // Related through both (or an in-law path on one side): prefer blood, then the shorter path.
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
  // Prefer knownAs (mapped onto nickname) when Family provided one, else the first given name.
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
  // D.J. Petter and similar: no path to Steven or Emmalie. Use "Doug Petter's son"
  // unless a parent is Marsha Miori, in which case the blood label should have won.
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
  // In-law labels from relate() already name the anchor, e.g. "Husband of Steven's aunt Marsha".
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
function buildSearch(){ SI=[];
  for(const p of D.people) SI.push({label:p.name,sub:life(p),href:`#/person/${encodeURIComponent(p.id)}`,t:[p.name,p.nickname,p.maiden,p.birth.place,p.death.place,p.occupation,text(p.notes)].join(" ").toLowerCase()});
  for(const ph of (D.album||[])) SI.push({label:ph.caption||ph.id||"Photograph",sub:"Family Album",href:"#/album",t:[ph.caption,ph.credit,(ph.people||[]).map(x=>x.name).join(" "),ph.date].join(" ").toLowerCase()});
  for(const s of D.stories) SI.push({label:s.title,sub:"Story",href:`#/stories/${encodeURIComponent(s.id)}`,t:[s.title,s.summary,text(s.body)].join(" ").toLowerCase()});
  for(const s of D.sources) SI.push({label:s.title,sub:"Source "+s.id,href:`#/sources/${encodeURIComponent(s.id)}`,t:[s.id,s.title,s.repo,text(s.notes)].join(" ").toLowerCase()});
  for(const e of D.timeline) SI.push({label:e.title,sub:(e.date||"")+" timeline",href:`#/timeline`,t:[e.title,text(e.desc),e.place].join(" ").toLowerCase()});
  for(const g of placeGroups()) SI.push({label:g.name,sub:"Place",href:`#/map/${encodeURIComponent(g.name)}`,t:g.name.toLowerCase()});
  SI.push({label:"Michele Miori: The Journey to America, 1903",sub:"Exhibit",href:"michele-1903/",t:"michele miori journey america 1903 la bretagne ellis island ship exhibit"});
}
function openSearch(){ const s=$("#search"); s.hidden=false; const i=$("#searchInput"); i.value=""; renderSearch(""); i.focus(); }
function closeSearch(){ $("#search").hidden=true; }
function renderSearch(q){ q=q.trim().toLowerCase(); const box=$("#searchResults");
  const res=q?SI.map(x=>({x,s:x.label.toLowerCase().startsWith(q)?3:x.label.toLowerCase().includes(q)?2:q.split(/\s+/).every(w=>x.t.includes(w))?1:0})).filter(r=>r.s).sort((a,b)=>b.s-a.s).slice(0,30).map(r=>r.x):SI.slice(0,8);
  box.innerHTML=res.length?res.map((r,i)=>`<a href="${r.href}" class="${i===0?"sel":""}">${esc(r.label)}<small>${esc(r.sub)}</small></a>`).join(""):`<p class="muted" style="padding:.6rem">Nothing found for "${esc(q)}".</p>`;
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

/* ---------- did you know / on this day ---------- */
function maxGen(){ let m=0; for(const n of D.slots.keys()) m=Math.max(m,Math.floor(Math.log2(n))); return m; }
function dykList(){ const out=D.facts.map(t=>({t}));
  for(const p of D.people) for(const f of p.funFacts) out.push({t:f,p});
  for(const s of D.stories) if(s.funFact) out.push({t:s.funFact});
  const yrs=D.people.filter(p=>p.birth.year).sort((a,b)=>a.birth.year-b.birth.year);
  if(yrs[0]) out.push({t:`The earliest birth year on our tree is ${yrs[0].birth.year}. That was ${new Date().getFullYear()-yrs[0].birth.year} years ago!`,p:yrs[0]});
  const pg=placeGroups(); if(pg.length>2) out.push({t:`Our family records point to ${pg.length} different places on the map, including ${pg.slice(0,3).map(g=>g.name).join(", ")}.`});
  const mg=maxGen(); if(mg>2) out.push({t:`Our tree reaches back ${mg} generations. Every generation back doubles the number of ancestors, so generation ${mg} alone has room for ${2**mg} people!`});
  return out; }
function onThisDay(){ const t=new Date(), m=t.getMonth()+1, d=t.getDate(); const today=D.events.filter(e=>e.md&&e.md.m===m&&e.md.d===d);
  if(today.length) return {today:true,items:today};
  const doy=(mm,dd)=>Math.round((new Date(2001,mm-1,dd)-new Date(2001,0,1))/864e5); const now=doy(m,d);
  const up=D.events.filter(e=>e.md).map(e=>({e,dist:(doy(e.md.m,e.md.d)-now+365)%365})).sort((a,b)=>a.dist-b.dist).slice(0,4).map(x=>x.e);
  return {today:false,items:up}; }
function exhibitThumb(el){ if(!el) return; getJSON("michele-1903/data/credits.json").then(c=>{ const l=listFrom(c,["images","credits","items"]); const h=l.find(x=>/hero/i.test(JSON.stringify(x)))||l.find(x=>/bretagne/i.test(JSON.stringify(x)))||l[0]; const fl=h&&Array.isArray(h.files)?(h.files.find(x=>x.width<=1400)||h.files[h.files.length-1]):null; const f=fl?(fl.jpg||fl.webp):(h&&text(first(h,["file","filename","src","path","image","local"]))); if(f) el.style.backgroundImage=`url("michele-1903/images/${f.replace(/^.*images\//,"")}")`; }); }

/* ---------- views ---------- */
const V={};
function setTitle(t){ document.title=t?`${t} | Steven Miori's Family Tree`:"Steven Miori's Family Tree"; }
function emptyState(msg){ return `<div class="empty-state">${msg||"The family researchers are still adding this part. Check back soon!"}</div>`; }

V.home=()=>{ setTitle(""); const pg=placeGroups(); const dyk=dykList(); const otd=onThisDay();
  const branches=["miori","swindler","patterson","thomas"].map(b=>{ const ps=D.people.filter(p=>p.branch===b); const old=ps.filter(p=>p.birth.year).sort((a,c)=>a.birth.year-c.birth.year)[0]; return {b,ps,old}; });
  const explore=[["🌳","#/tree","Steven and Emmalie's family","A giant fan chart of Steven and Emmalie's family."],["🧭","#/related","How are we related?","Pick any two people and find out."],["🗓️","#/timeline","Timeline","Centuries of family history, in order."],["🗺️","#/map","Map","Every place our family has lived."],["📖","#/stories","Stories","The best stories from our records and legends."],["🎮","#/play","Play","Quizzes and a family passport."],["🔎","#/people","Everyone","Browse and filter every person."],["📷","#/album","Family Album","Every family photograph, in one place."],["📜","#/sources","Sources","Where every fact comes from."]];
  return `<section class="hero reveal"><div class="eyebrow">Four branches, one family</div><h1>${esc(D.site.title||"Steven Miori's Family Tree")}</h1>
  <p class="lede">${esc(D.site.tagline||"From the mountains of Trentino to the Texas coast, from County Antrim to the pine woods of Alabama. This is where we come from.")}</p>
  <p class="kids-caption">Steven and Emmalie's children</p>
  <div class="kids">${kidsNames().map(n=>`<span class="kid">${esc(n)}</span>`).join("")}</div>
  <p><a class="btn" href="#/tree">Explore the family tree</a> <a class="btn ghost" href="#/play">Play a game</a></p></section>
  <div class="stats reveal">
   <div class="stat"><b>${D.people.length||"..."}</b><span>people on the tree</span></div>
   <div class="stat"><b>${maxGen()||"..."}</b><span>generations back</span></div>
   <div class="stat"><b>${D.events.length?D.events[0].year:"..."}</b><span>earliest year</span></div>
   <div class="stat"><b>${pg.length||"..."}</b><span>places on the map</span></div>
   <div class="stat"><b>${D.stories.length||"..."}</b><span>family stories</span></div>
  </div>
  ${dyk.length?`<div class="dyk reveal"><div class="bulb" aria-hidden="true">💡</div><div><h3>Did you know?</h3><p id="dykText"></p><p class="small" style="margin-top:.5rem"><button class="btn ghost" id="dykNext" style="padding:.3rem .8rem;font-size:.8rem">Another one</button></p></div></div>`:""}
  <a class="card exhibit-card reveal" href="michele-1903/"><div class="txt"><div class="eyebrow">Special exhibit</div><h2>Michele Miori: The Journey to America, 1903</h2><p style="color:#cdbf9f">Step aboard the SS La Bretagne and follow the crossing from Le Havre to New York, with archival photographs, a route map and real 1903 film of immigrants arriving at Ellis Island.</p><p style="margin-top:1rem"><span class="btn">Enter the exhibit</span></p></div><div class="img" data-exhibit-img></div></a>
  <section class="section reveal"><div class="section-head"><h2>The four branches</h2><a href="#/tree">See them on the fan chart</a></div>
  <div class="grid">${branches.map(x=>`<a class="card" href="#/people?branch=${x.b}" style="border-top:4px solid ${BRCOL[x.b]}"><h3>${BR[x.b]}</h3><p>${x.ps.length?`${x.ps.length} ${x.ps.length===1?"person":"people"} found so far`:"Still a mystery."}${x.old?`<br>Earliest: ${esc(x.old.name)} (${x.old.birth.year})`:""}</p></a>`).join("")}</div></section>
  <section class="section reveal"><h2>${otd.today?"On this day in our family":"Coming up on the family calendar"}</h2>${otd.items.length?otd.items.map(e=>`<div class="otd"><b>${esc(fdate(e.date,false))}</b>${e.year?` ${esc(e.year)}`:""}: ${esc(e.title)}${e.place?` <span class="muted">in ${esc(e.place)}</span>`:""} ${e.people?.[0]?plink(e.people[0],"→"):""}</div>`).join(""):emptyState("No exact dates yet. As records come in, birthdays and anniversaries from our history will show up here.")}</section>
  <section class="section reveal"><h2>Explore</h2><div class="grid">${explore.map(([i,h,t,d])=>`<a class="card" href="${h}"><div class="icon" aria-hidden="true">${i}</div><h3>${t}</h3><p>${d}</p></a>`).join("")}</div></section>`; };
V.homeAfter=()=>{ const list=dykList(); let i=Math.floor(Math.random()*Math.max(1,list.length)); const show=()=>{ const x=list[i%list.length]; if(!x) return; $("#dykText").innerHTML=esc(x.t)+(x.p?` ${plink(x.p,"Meet "+x.p.given+" →")}`:""); }; if($("#dykText")){ show(); $("#dykNext").onclick=()=>{i++;show();}; } exhibitThumb($("[data-exhibit-img]")); };

/* ----- fan chart ----- */
let fanMode=store.get("fanMode","branch");
V.tree=()=>{ setTitle("Steven and Emmalie's family"); if(!D.slots.size) return `<h1>Steven and Emmalie's family</h1>${emptyState()}`;
 return `<div class="section-head"><div><h1>Steven and Emmalie's family</h1><p class="muted">The chart is centered on Steven and Emmalie's children. Each ring outward is one generation further back. Tap anyone to meet them. Drag to move, pinch or scroll to zoom.</p></div></div>
 <div class="legend">${["miori","swindler","patterson","thomas"].map(b=>`<span class="chip"><i class="dot-${b}"></i>${BR[b]} side</span>`).join("")}<span class="chip">Faded = less certain</span><span class="chip">? = not found yet</span></div>
 <div class="tree-wrap"><div class="tree-tools"><div class="seg" role="group" aria-label="Color by"><button data-mode="branch">Color by branch</button><button data-mode="confidence">Color by certainty</button></div><div class="seg"><button id="fanReset">Reset view</button></div></div><svg id="fan" role="img" aria-label="Fan chart of ancestors"></svg></div>
 ${D.people.some(portraitOf)?`<section class="section tree-portraits"><h2>Portraits</h2><p class="muted">A small portrait when Family has marked one. The fan chart itself stays text-only so names keep fitting.</p><div class="people-grid">${D.people.filter(portraitOf).map(pcard).join("")}</div></section>`:""}
 <section class="section"><h2>Generation counter</h2><p class="muted">Every generation back, the number of ancestors doubles. Here is how many we have found so far.</p><div id="genCounter"></div></section>`; };
V.treeAfter=()=>{ if(!$("#fan")) return; drawFan(); $$(".seg button[data-mode]").forEach(b=>{ b.classList.toggle("on",b.dataset.mode===fanMode); b.onclick=()=>{ fanMode=b.dataset.mode; store.set("fanMode",fanMode); $$(".seg button[data-mode]").forEach(x=>x.classList.toggle("on",x.dataset.mode===fanMode)); drawFan(); }; });
  const mg=maxGen(); const rows=[]; const labels=["Steven and Emmalie's children","parents","grandparents","great-grandparents"];
  for(let g=0;g<=mg;g++){ let c=0,tot=0; if(g===0){ c=D.kids.length; tot=Math.max(c,4); } else { for(let n=2**g;n<2**(g+1);n++) if(D.slots.has(n)) c++; tot=2**g; } rows.push(`<div class="gen-row"><div class="gen-row-head"><span>Generation ${g}: ${esc(labels[g]||greats(g-2)+"grandparents")}</span><span class="muted">${c} of ${tot} found</span></div><div class="gen-bar"><div style="width:${Math.max(2,100*c/tot)}%"></div></div></div>`); }
  $("#genCounter").innerHTML=rows.join(""); };
const confColor=c=>({confirmed:"#43d17a",probable:"#f2c14e",unproven:"#ef7a7a"}[c]||"#8d98ad");
/* ----- fan chart: every label is measured and fitted inside its own wedge ----- */
const FAN={minPx:8,minDatePx:7.5,minInitPx:6.5,maxPx:15,padPx:1.6,ink:[0.80,0.25]};
const FANFONT='Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const _fmc=document.createElement("canvas").getContext("2d"); const _fmCache=new Map();
function fanTextW(s,fs,wt){ const k=(wt||600)+"|"+s; let v=_fmCache.get(k); if(v==null){ _fmc.font=`${wt||600} 100px ${FANFONT}`; v=_fmc.measureText(s).width/100; _fmCache.set(k,v); } return v*fs; }
const fanPolar=(a,r)=>[Math.sin(a)*r,-Math.cos(a)*r];
function fanAng(x,y){ let a=Math.atan2(x,-y); if(a<0) a+=2*Math.PI; return a; }
function fanRect(cx,cy,rotDeg,x0,y0,x1,y1){ const t=rotDeg*Math.PI/180,c=Math.cos(t),s=Math.sin(t); return [[x0,y0],[x1,y0],[x1,y1],[x0,y1]].map(([x,y])=>[cx+x*c-y*s,cy+x*s+y*c]); }
function fanSegDist(p,q){ const dx=q[0]-p[0],dy=q[1]-p[1],L=dx*dx+dy*dy; let t=L?-(p[0]*dx+p[1]*dy)/L:0; t=Math.max(0,Math.min(1,t)); return Math.hypot(p[0]+t*dx,p[1]+t*dy); }
/* is a convex polygon inside the annular wedge w={a0,a1,rIn,rOut}? (wedges are at most a half circle, so checking corners is enough for the sides) */
function fanInWedge(pts,w,pad){
  for(const p of pts) if(Math.hypot(p[0],p[1])>w.rOut-pad) return false;
  if(w.rIn>0) for(let i=0;i<pts.length;i++) if(fanSegDist(pts[i],pts[(i+1)%pts.length])<w.rIn+pad) return false;
  const span=w.a1-w.a0; if(span<2*Math.PI-1e-9){ for(const p of pts){ const r=Math.hypot(p[0],p[1]); const a=fanAng(p[0],p[1]); const da=((a-w.a0)%(2*Math.PI)+2*Math.PI)%(2*Math.PI); if(da>span) return false; const d0=da<Math.PI/2?r*Math.sin(da):r, d1=(span-da)<Math.PI/2?r*Math.sin(span-da):r; if(d0<pad||d1<pad) return false; } }
  return true; }
/* lines: [{t,wt,rel}] ; returns placed lines with baselines for font size fs */
function fanBlock(lines,fs){ const out=[]; let b=0,prev=null; for(const L of lines){ const f=fs*L.rel; if(prev) b+=FAN.ink[1]*prev+fs*0.14+FAN.ink[0]*f; out.push({...L,f,base:b,w:fanTextW(L.t,f,L.wt)}); prev=f; }
  const top=-FAN.ink[0]*out[0].f, bot=out[out.length-1].base+FAN.ink[1]*out[out.length-1].f, sh=-(top+bot)/2; out.forEach(o=>o.base+=sh); return out; }
function fanFits(w,lines,fs,cx,cy,rot,pad){ const bl=fanBlock(lines,fs); for(const o of bl){ if(!fanInWedge(fanRect(cx,cy,rot,-o.w/2,o.base-FAN.ink[0]*o.f,o.w/2,o.base+FAN.ink[1]*o.f),w,pad)) return null; } return bl; }
/* largest font (in chart units) at which these lines fit; binary search */
function fanMaxFs(w,lines,lo,hi,cx,cy,rot,pad){ if(!fanFits(w,lines,lo,cx,cy,rot,pad)) return 0; if(fanFits(w,lines,hi,cx,cy,rot,pad)) return hi; let a=lo,b=hi; for(let i=0;i<12;i++){ const m=(a+b)/2; if(fanFits(w,lines,m,cx,cy,rot,pad)) a=m; else b=m; } return a; }
/* curved text along the wedge's arc: lines stacked radially, read upright on the top half (clockwise) and bottom half (counter-clockwise) */
function fanArcFits(w,lines,fs,pad){ const bl=fanBlock(lines,fs); const mid=(w.a0+w.a1)/2, rm=(w.rIn+w.rOut)/2; const md=((mid%(2*Math.PI))+2*Math.PI)%(2*Math.PI); const top=md<=Math.PI/2+1e-9||md>=1.5*Math.PI-1e-9;
  const out=[]; for(const o of bl){ const r=top?rm-o.base:rm+o.base; const lo=top?r-FAN.ink[1]*o.f:r-FAN.ink[0]*o.f, hi=top?r+FAN.ink[0]*o.f:r+FAN.ink[1]*o.f;
    if(lo<w.rIn+pad||hi>w.rOut-pad) return null; const half=o.w/(2*r)+pad/lo; if(mid-half<w.a0||mid+half>w.a1) return null; out.push({...o,r}); } return {lines:out,top}; }
function fanArcMax(w,lines,lo,hi,pad){ if(!fanArcFits(w,lines,lo,pad)) return 0; if(fanArcFits(w,lines,hi,pad)) return hi; let a=lo,b=hi; for(let i=0;i<12;i++){ const m=(a+b)/2; if(fanArcFits(w,lines,m,pad)) a=m; else b=m; } return a; }
function fanSplits(name){ const ws=name.split(/\s+/).filter(Boolean); const out=[[name]]; for(let i=1;i<ws.length;i++) out.push([ws.slice(0,i).join(" "),ws.slice(i).join(" ")]); return out; }
const FANTITLE=/^(rev|dr|mr|mrs|ms|sgt|capt|col|lt|gen|hon|sir|st)\.?$/i;
function fanFirst(p){ const ws=p.name.replace(/"[^"]*"/g,"").split(/\s+/).filter(w=>w&&!FANTITLE.test(w)); return p.knownAs&&p.knownAs.length<=10?p.knownAs:(ws[0]||p.name); }
function fanInitials(p){ const ws=p.name.replace(/"[^"]*"|\([^)]*\)/g,"").split(/\s+/).filter(w=>w&&!FANTITLE.test(w)&&!/^(jr|sr|ii|iii|iv)\.?$/i.test(w)); return ws.length>1?ws[0][0]+ws[ws.length-1][0]:(ws[0]||"?").slice(0,2); }
/* choose the best text + orientation for a wedge. u = chart units per screen px */
function fanLayout(d,w,u){ const pad=FAN.padPx*u; const mid=(w.a0+w.a1)/2, deg=mid*180/Math.PI, rm=(w.rIn+w.rOut)/2; const [cx,cy]=fanPolar(mid,rm);
  const rots=w.a1-w.a0>=2*Math.PI-1e-9?[0]:[(deg>90&&deg<270)?deg+180:deg,(deg>180)?deg+90:deg-90];
  const hi=FAN.maxPx*u; const arcPx=(w.a1-w.a0)*rm/u;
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
  svg.call(z); $("#fanReset").onclick=()=>svg.transition().duration(500).call(z.transform,d3.zoomIdentity);
  const mg=maxGen(); const G=Math.max(2,Math.min(mg,12));
  const ws=[]; let w=95; for(let i=1;i<=G;i++){ ws.push(w); w=Math.max(26,w*0.84); }
  const R0=Math.min(150,Math.max(70*490/(70+ws.reduce((a,b)=>a+b,0)),46*u0)); const sc=(490-R0)/ws.reduce((a,b)=>a+b,0); const R=[R0]; ws.forEach((x,i)=>R.push(R[i]+x*sc));
  const tip=$("#tip"); const arc=d3.arc();
  g.append("circle").attr("class","fan-center").attr("r",R0).attr("fill","#e8b86d").append("title").text(kidsNames().join(", "));
  const data=[]; for(let gen=1;gen<=G;gen++){ const cnt=2**gen; for(let k=0;k<cnt;k++){ const n=cnt+k; const p=D.slots.get(n); const listed=D.unknownSlots&&D.unknownSlots.has(n); const childKnown=gen===1||listed||(gen<=5&&D.slots.has(n>>1)); if(!p&&!childKnown) continue;
    data.push({n,gen,k,cnt,p,w:{a0:2*Math.PI*k/cnt,a1:2*Math.PI*(k+1)/cnt,rIn:R[gen-1]+1,rOut:R[gen]-1}}); } }
  const brOf=n=>{ const gen=Math.floor(Math.log2(n)); if(gen<2) return "center"; return ["miori","swindler","patterson","thomas"][(n>>(gen-2))-4]; };
  const go=d=>{ if(d.p) location.hash=`#/person/${encodeURIComponent(d.p.id)}`; };
  const wedgePath=d=>arc({innerRadius:d.w.rIn,outerRadius:d.w.rOut,startAngle:d.w.a0,endAngle:d.w.a1});
  const defs=svg.append("defs"); defs.selectAll("clipPath").data(data).enter().append("clipPath").attr("id",d=>"fw"+d.n).append("path").attr("d",wedgePath);
  const nodes=g.selectAll("path.arc").data(data).enter().append("path").attr("class",d=>"arc"+(d.p?"":" empty"))
    .attr("d",wedgePath)
    .attr("fill",d=>{ if(!d.p) return null; if(fanMode==="confidence") return confColor(d.p.confidence); return BRCOL[d.gen>=2?(d.p.branch||brOf(d.n)):"center"]||BRCOL.other; })
    .attr("fill-opacity",d=>!d.p?1:fanMode==="confidence"?.9:({confirmed:1,probable:.75,unproven:.48}[d.p.confidence]??.8))
    .attr("tabindex",d=>d.p?0:null).attr("role",d=>d.p?"link":null).attr("aria-label",d=>d.p?`${d.p.name} ${life(d.p)}`:null)
    .on("click",(e,d)=>go(d)).on("keydown",(e,d)=>{ if(e.key==="Enter") go(d); })
    .on("mousemove",(e,d)=>{ tip.hidden=false; tip.style.left=Math.min(innerWidth-300,e.clientX+14)+"px"; tip.style.top=(e.clientY+14)+"px";
      tip.innerHTML=d.p?`<b>${esc(d.p.name)}</b><br>${esc(life(d.p))}${d.p.birth.place?`<br><span class="muted">Born in ${esc(d.p.birth.place)}</span>`:""}<br>${badge(d.p.confidence)}`:`<b>Not found yet</b><br><span class="muted">The ${d.n%2?"mother":"father"} of ${esc(D.slots.get(d.n>>1)?.name||"someone")}. A family mystery to solve!</span>`;
      const chain=new Set(); let x=d.n; while(x>=2){chain.add(x); x=x>>1;} nodes.classed("dim",o=>!chain.has(o.n)); })
    .on("mouseleave",()=>{ tip.hidden=true; nodes.classed("dim",false); });
  nodes.append("title").text(d=>d.p?`${d.p.name}${life(d.p)?", "+life(d.p):""}`:"Not found yet");
  const labG=g.append("g").attr("class","fan-labels");
  const put=(sel,L,cx,cy,rot,fill)=>{ const t=sel.append("text").attr("class","lab").attr("transform",`translate(${cx.toFixed(2)},${cy.toFixed(2)}) rotate(${rot.toFixed(2)})`).attr("text-anchor","middle").attr("fill",fill);
    L.forEach(o=>t.append("tspan").attr("x",0).attr("y",o.base.toFixed(2)).attr("font-size",o.f.toFixed(2)).attr("font-weight",o.wt).text(o.t)); return t; };
  let labK=fanView?fanView.k:1;
  const labDefs=svg.append("defs").attr("class","fan-paths");
  function drawLabels(k){ labG.selectAll("*").remove(); labDefs.selectAll("*").remove(); const u=u0/k; const stats={full:0,"full+dates":0,short:0,first:0,initials:0,unknown:0,none:0};
    const c=fanCenter(kidsNames(),R0,u); if(c){ const cg=labG.append("g").attr("class","fan-lab center").attr("data-a0",0).attr("data-a1",2*Math.PI).attr("data-rin",0).attr("data-rout",R0); put(cg,c.lines,0,0,0,"#0b0f17"); }
    for(const d of data){ const L=fanLayout(d,d.w,u); if(!L){ stats.none++; continue; } stats[L.kind]++;
      const lg=labG.append("g").attr("class","fan-lab").attr("clip-path",`url(#fw${d.n})`).attr("data-n",d.n).attr("data-kind",L.kind).attr("data-a0",d.w.a0).attr("data-a1",d.w.a1).attr("data-rin",d.w.rIn).attr("data-rout",d.w.rOut);
      if(L.mode==="arc"){ L.lines.forEach((o,i)=>{ const id=`fp${d.n}_${i}`; const p0=fanPolar(L.top?d.w.a0:d.w.a1,o.r), p1=fanPolar(L.top?d.w.a1:d.w.a0,o.r); const large=(d.w.a1-d.w.a0)>Math.PI?1:0;
          labDefs.append("path").attr("id",id).attr("d",`M${p0[0].toFixed(2)},${p0[1].toFixed(2)}A${o.r.toFixed(2)},${o.r.toFixed(2)} 0 ${large} ${L.top?1:0} ${p1[0].toFixed(2)},${p1[1].toFixed(2)}`);
          lg.append("text").attr("class","lab").attr("fill",d.p?"#0b0f17":"#5c6a88").attr("font-size",o.f.toFixed(2)).attr("font-weight",o.wt).attr("text-anchor","middle").append("textPath").attr("href","#"+id).attr("startOffset","50%").attr("text-anchor","middle").text(o.t); }); }
      else put(lg,L.lines,L.cx,L.cy,L.rot,d.p?"#0b0f17":"#5c6a88"); }
    svgEl.dataset.labelStats=JSON.stringify(stats); svgEl.dataset.unitsPerPx=u.toFixed(4); }
  drawLabels(labK);
  if(fanView) svg.call(z.transform,fanView);
  if(!svgEl._ro&&"ResizeObserver" in window){ let lastW=svgEl.getBoundingClientRect().width, tm=0; svgEl._ro=new ResizeObserver(()=>{ const nw=svgEl.getBoundingClientRect().width; if(Math.abs(nw-lastW)<2) return; lastW=nw; clearTimeout(tm); tm=setTimeout(()=>{ if(document.contains(svgEl)) drawFan(); },150); }); svgEl._ro.observe(svgEl); }
}
if(document.fonts&&document.fonts.ready) document.fonts.ready.then(()=>{ _fmCache.clear(); if($("#fan")) drawFan(); });

function wrap(s,n){ if(s.length<=n) return [s]; const w=s.split(/\s+/); const out=[""]; for(const x of w){ if((out[out.length-1]+" "+x).trim().length>n&&out[out.length-1]) out.push(x); else out[out.length-1]=(out[out.length-1]+" "+x).trim(); } if(out.length>2) return [out[0],out.slice(1).join(" ")]; return out; }
function shortName(p,n){ const parts=p.name.split(/\s+/); let s=parts[0]+" "+parts[parts.length-1]; if(s.length>n) s=parts[0][0]+". "+parts[parts.length-1]; if(s.length>n) s=s.slice(0,Math.max(1,n-1))+"."; return s; }

/* ----- people ----- */
V.people=(q)=>{ setTitle("Everyone"); const params=new URLSearchParams(q||"");
 return `<h1>Everyone on the tree</h1><p class="muted">${D.people.length} people so far.</p>
 <div class="toolbar"><input type="search" id="pf" placeholder="Filter by name or place" aria-label="Filter people" value="${esc(params.get("q")||"")}">
 <select id="pb" aria-label="Branch"><option value="">All branches</option>${["miori","swindler","patterson","thomas"].map(k=>`<option value="${k}" ${params.get("branch")===k?"selected":""}>${BR[k]}</option>`).join("")}</select>
 <select id="pc" aria-label="Certainty"><option value="">Any certainty</option><option value="confirmed">Confirmed</option><option value="probable">Probable</option><option value="unproven">Unproven</option></select>
 <select id="ps" aria-label="Sort"><option value="gen">Sort by generation</option><option value="birth">Sort by birth year</option><option value="name">Sort by surname</option></select></div><div class="people-grid" id="plist"></div>`; };
const portraitOf=p=>(p.photos||[]).find(ph=>ph.role==="portrait")||null;
const pcard=p=>{ const th=portraitOf(p); const rel=toKids(p);
  return `<a class="pcard b-${p.branch||"other"}" href="#/person/${encodeURIComponent(p.id)}">${th?`<img class="pcard-th" src="${esc(th.src)}" alt="" width="56" height="56" loading="lazy">`:""}<div class="pcard-body"><b>${esc(p.name)}</b> ${badge(p.confidence)}${rel?`<div class="rel-line">${esc(rel)}</div>`:""}<div class="meta">${esc(life(p))}${p.birth.place?` · ${esc(p.birth.place)}`:""}</div></div></a>`; };
V.peopleAfter=()=>{ const f=()=>{ const q=$("#pf").value.toLowerCase(), b=$("#pb").value, c=$("#pc").value, s=$("#ps").value;
  const l=D.people.filter(p=>(!b||p.branch===b)&&(!c||p.confidence===c)&&(!q||[p.name,p.birth.place,p.death.place,p.nickname,p.maiden].join(" ").toLowerCase().includes(q)));
  l.sort(s==="name"?(a,b)=>a.surname.localeCompare(b.surname)||a.name.localeCompare(b.name):s==="birth"?(a,b)=>(a.birth.year||9999)-(b.birth.year||9999):(a,b)=>(genFromKids(a)??(D.kids.includes(a)?0:99))-(genFromKids(b)??(D.kids.includes(b)?0:99))||(D.slotOf.get(a.id)||1e9)-(D.slotOf.get(b.id)||1e9));
  $("#plist").innerHTML=l.length?l.map(pcard).join(""):emptyState("No one matches those filters."); };
  ["pf","pb","pc","ps"].forEach(id=>$("#"+id).addEventListener("input",f)); f(); };

/* ----- person ----- */
const EXTLINK=/familysearch|wikitree|findagrave|find_a_grave|ancestry|url|link/i;
const CONF=(p,f)=>(D.overrides&&D.overrides.conflicts&&D.overrides.conflicts[p.id]||{})[f];
function conflictNote(p){ const c=CONF(p,"birth"); if(!c) return ""; return `<div class="conflict" role="note"><b>Records differ on the birth date.</b> ${c.values.map(v=>`<div>${esc(fdate(v.date))}: ${esc(v.label)} ${v.sources.map(x=>`<a href="#/sources/${encodeURIComponent(x)}">(${esc(x)})</a>`).join(" ")}</div>`).join("")}${c.note?`<div class="muted small">${esc(c.note)}</div>`:""}</div>`; }
function photoCredit(ph){ const c=(ph.credit||"family-provided").trim(); return c.toLowerCase()==="family-provided"?"Family-provided":c; }
function photoDateLine(ph){
  let d=(ph.date||"").trim();
  const conf=ph.dateConfidence||"";
  if(!d) return "";
  if(/^\d{4}-\d{2}-\d{2}/.test(d)) d=fdate(d)||d;
  if(conf==="inference"){
    if(!/^about\b/i.test(d)) d="about "+d;
    return `<span class="photo-est">Estimate: ${esc(d)}</span>`;
  }
  if(conf==="derived"){
    return `<span class="photo-est">Derived: ${esc(d)}</span>`;
  }
  if(conf==="probable"){
    return `<span class="photo-est">Probable: ${esc(d)}</span>`;
  }
  return `<span class="photo-date">${esc(d)}</span>`;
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
      ${ph.dateNote?`<div class="photo-note">${esc(ph.dateNote)}</div>`:""}
    </figcaption>
  </figure>`;
}
function photosHTML(p){ if(!p.photos||!p.photos.length) return "";
  return `<section class="section photos-section"><h2>Photos</h2><div class="photo-grid" data-gallery="person">${p.photos.map((ph,i)=>photoFigure(ph,p.name,i)).join("")}</div></section>`; }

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
      if(!ph.src) continue;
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
      ${ph.dateNote?`<div class="photo-note">${esc(ph.dateNote)}</div>`:""}
      ${who?`<div class="album-people">In this photo: ${who}</div>`:""}
    </figcaption>
  </figure>`;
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
  const decadeSel=params.get("decade")||"";
  return `<h1>Family Album</h1><p class="muted">Every family photograph, once. A picture shared by more than one person is listed once and linked to everyone in it.</p>
  <div class="album-tools">
    <label>Filter by person
      <select id="album-person" aria-label="Filter by person"><option value="">All people</option>${uniq.map(p=>`<option value="${esc(p.id)}" ${personSel===p.id?"selected":""}>${esc(p.name)}</option>`).join("")}</select>
    </label>
    <label>Filter by decade
      <select id="album-decade" aria-label="Filter by decade"><option value="">All decades</option>${decades.map(d=>`<option value="${esc(d)}" ${decadeSel===d?"selected":""}>${esc(d)}</option>`).join("")}</select>
    </label>
  </div>
  <p class="album-count" id="album-count"></p>
  <div class="photo-grid" id="album-grid" data-gallery="album"></div>`; };
V.albumAfter=(q)=>{
  const params=new URLSearchParams(q||"");
  const person=$("#album-person"), decade=$("#album-decade"), grid=$("#album-grid"), count=$("#album-count");
  if(!grid) return;
  const draw=()=>{
    const pid=person?person.value:"", dec=decade?decade.value:"";
    const items=(D.album||[]).filter(ph=>(!pid||(ph.people||[]).some(p=>p.id===pid))&&(!dec||ph.decade===dec));
    grid.dataset.items=String(items.length);
    count.textContent=items.length?(items.length===1?"1 photograph":items.length+" photographs"):"No photographs match those filters.";
    grid.innerHTML=items.length?items.map((ph,i)=>albumCard(ph,i)).join(""):emptyState("No photographs match those filters.");
    grid._items=items;
    bindPhotoLightbox(items);
    const usp=new URLSearchParams();
    if(pid) usp.set("person",pid); if(dec) usp.set("decade",dec);
    const qs=usp.toString();
    const next="#/album"+(qs?"?"+qs:"");
    if(location.hash!==next) history.replaceState(null,"",next);
  };
  if(person){ person.value=params.get("person")||""; person.addEventListener("change",draw); }
  if(decade){ decade.value=params.get("decade")||""; decade.addEventListener("change",draw); }
  draw();
};

V.person=(id)=>{ const p=D.byId.get(decodeURIComponent(id||"")); if(!p) return `<h1>Person not found</h1>${emptyState('We could not find that person. <a href="#/people">Browse everyone</a>.')}`; setTitle(p.name); stampVisit(p);
  const rel=toKids(p);
  const srcs=p.sourcesRaw.map(s=>{ const sid=typeof s==="object"?String(first(s,["id","ref"])||""):String(s); const S=D.srcById.get(sid)||D.srcById.get(sid.toLowerCase()); return S?`<li><a href="#/sources/${encodeURIComponent(S.id)}">${esc(S.id)}</a>: ${esc(S.title)}</li>`:`<li>${esc(typeof s==="object"?text(s):s)}</li>`; });
  const stories=D.stories.filter(s=>s.people.includes(p));
  const evs=D.timeline.filter(e=>e.people.includes(p));
  const sibs=[...new Set(p.parents.flatMap(x=>x.children))].filter(x=>x!==p);
  const col=BRCOL[p.branch]||BRCOL.other; const isMichele=/michele/i.test(p.name)&&/miori/i.test(p.name);
  const heroSrc=p.photo||((p.photos||[]).find(x=>x.role==="portrait")||(p.photos||[])[0]||{}).src||"";
  const facts=[];
  if(p.birth.date||p.birth.place) facts.push(["Born",[fdate(p.birth.date),p.birth.place].filter(Boolean).join(", ")]);
  if(p.death.date||p.death.place) facts.push(["Died",[fdate(p.death.date),p.death.place].filter(Boolean).join(", ")]);
  if(p.burial.place||p.burial.date) facts.push(["Resting place",[p.burial.place,p.burial.date].filter(Boolean).join(", ")]);
  if(p.parents.length&&p.parentConf) facts.push(["How sure we are about the parents",p.parentConf]); if(p.line&&D.lines&&D.lines[p.line]) facts.push(["Family line",D.lines[p.line]]); if(p.occupation) facts.push(["Work",p.occupation]); if(p.military) facts.push(["Military service",p.military]); if(p.nickname) facts.push(["Also known as",p.nickname]); if(p.maiden) facts.push(["Maiden name",p.maiden]);
  for(const m of asArr(p.marriage)){ const e=evt(m,[],[],{}); if(e.date||e.place) facts.push(["Married",[m&&m.spouse?text(m.spouse):"",e.date,e.place].filter(Boolean).join(", ")]); }
  if(p.facts&&typeof p.facts==="object"){ const ent=Array.isArray(p.facts)?p.facts.map(x=>typeof x==="object"?[text(x.label||x.type||x.key),text(x.value||x.text||x.date)]:["Fact",String(x)]):Object.entries(p.facts).map(([k,v])=>[k,text(v)]); for(const [k,v] of ent) if(k&&v) facts.push([k.replace(/_/g," "),v]); }
  for(const [k,v] of p.extra) if(!EXTLINK.test(k)&&!/^(_|slot|ahnen|ahnentafel|order|sort)/i.test(k)&&!/^https?:/.test(v)) facts.push([k.replace(/_/g," "),v]);
  const ext=p.extra.filter(([k,v])=>/^https?:/.test(v)||EXTLINK.test(k));
  const fam=(t,l)=>l.length?`<div class="card"><h3>${t}</h3>${l.map(x=>`<div>${plink(x)} <span class="muted small">${esc(life(x))}</span></div>`).join("")}</div>`:"";
  const spouseLabel=p.spouses.length>1?"Spouses":"Spouse";
  const spouseFact=p.spouses.length?`<div class="fact spouse-line"><small>${spouseLabel}</small>${p.spouses.map(s=>plink(s)).join(", ")}</div>`:"";
  return `<div class="person-hero"><div class="avatar" style="background:${col}">${heroSrc?`<img src="${esc(heroSrc)}" alt="${esc(p.name)}">`:esc(initials(p.name))}</div>
   <div><h1 style="margin:0">${esc(p.name)}</h1>${rel?`<div class="rel-line">${esc(rel)}</div>`:""}<div>${badge(p.confidence)} ${branchChip(p.branch)} ${life(p)?`<span class="chip">${esc(life(p))}</span>`:""}</div>${p.confRaw&&!p.confidence?`<p class="small muted">Certainty: ${esc(p.confRaw)}</p>`:""}</div></div>
   ${isMichele?`<a class="card exhibit-card" href="michele-1903/" style="margin:1rem 0"><div class="txt"><div class="eyebrow">Special exhibit</div><h3 style="color:#f4ead6">Michele Miori: The Journey to America, 1903</h3><p>Follow the crossing from Le Havre to New York.</p></div><div class="img" data-exhibit-img></div></a>`:""}
   ${(facts.length||spouseFact)?`<div class="facts">${facts.map(([k,v])=>`<div class="fact"><small>${esc(k)}</small>${esc(v)}${k==="Born"&&CONF(p,"birth")?` <span class="conflict-flag">Records differ</span>`:""}</div>`).join("")}${spouseFact}</div>`:""}${conflictNote(p)}
   ${photosHTML(p)}
   ${p.notes?`<section class="section"><h2>Life story</h2><div class="prose">${md(p.notes)}${p.moreNotes?md(p.moreNotes):""}</div></section>`:""}
   ${p.funFacts.length?`<div class="dyk"><div class="bulb" aria-hidden="true">⭐</div><div><h3>Fun facts</h3><ul>${p.funFacts.map(f=>`<li>${esc(f)}</li>`).join("")}</ul></div></div>`:""}
   <section class="section"><h2>Family</h2><div class="family-links">${p.parents.length?fam("Parents",p.parents):`<div class="card"><h3>Parents</h3><p>Not found yet. A mystery to solve!</p></div>`}${fam(p.spouses.length>1?"Spouses":"Spouse",p.spouses)}${fam("Children",p.children)}${fam("Brothers and sisters",sibs)}</div></section>
   ${p.parents.length?`<section class="section"><h2>Ancestors</h2><div class="mini-ped">${miniPed(p)}</div></section>`:""}
   ${evs.length?`<section class="section"><h2>Moments</h2>${evs.map(e=>`<div class="otd"><b>${esc(fdate(e.date))}</b>: ${esc(e.title)} ${badge(e.confidence)}${e.desc?`<div class="muted small">${md(e.desc)}</div>`:""}</div>`).join("")}</section>`:""}
   ${stories.length?`<section class="section"><h2>Stories</h2><div class="grid">${stories.map(s=>`<a class="card" href="#/stories/${encodeURIComponent(s.id)}"><h3>${esc(s.title)}</h3><p>${esc(s.summary||truncate(text(s.body),140))}</p></a>`).join("")}</div></section>`:""}
   <section class="section"><h2>Where this comes from</h2>${srcs.length?`<ul>${srcs.join("")}</ul>`:'<p class="muted">No sources listed yet for this person.</p>'}${ext.length?`<p class="small">${ext.map(([k,v])=>/^https?:/.test(v)?`<a href="${esc(v)}" target="_blank" rel="noopener">${esc(k.replace(/_/g," "))}</a>`:`${esc(k.replace(/_/g," "))}: ${esc(v)}`).join(" · ")}</p>`:""}</section>
   <p><a class="btn ghost" href="#/related?a=${encodeURIComponent(p.id)}">How is ${esc(p.given)} related to someone else?</a></p>`; };
V.personAfter=()=>{ exhibitThumb($("[data-exhibit-img]")); const id=decodeURIComponent((location.hash.split("/")[2]||"").split("?")[0]||""); const p=D.byId.get(id); bindPhotoLightbox(p?(p.photos||[]).map(ph=>{ const al=(D.album||[]).find(x=>x.src===ph.src); return photoItem(ph, al&&al.people&&al.people.length?al.people:[p]); }):[]); };
function miniPed(p){ const cols=[[p]]; for(let i=0;i<3;i++) cols.push(cols[i].flatMap(x=>x?[x.father||null,x.mother||null]:[null,null])); return cols.slice(1).map(c=>`<div class="mini-col">${c.map(x=>x?plink(x,x.name):`<span>Unknown</span>`).join("")}</div>`).join(""); }
function truncate(t,n){ t=String(t||""); return t.length>n?t.slice(0,Math.max(0,t.lastIndexOf(" ",n)))+"...":t; }

/* ----- timeline ----- */
V.timeline=()=>{ setTitle("Timeline"); if(!D.events.length) return `<h1>Timeline</h1>${emptyState()}`;
 return `<h1>Family timeline</h1><p class="muted">${D.events.length} moments from ${D.events[0].year} to ${D.events[D.events.length-1].year}. Filter by branch or kind of event.</p>
 <div class="toolbar"><div class="chips" id="tlb">${["all","miori","swindler","patterson","thomas"].map(b=>`<button data-b="${b}" class="${b==="all"?"on":""}">${b==="all"?"All branches":BR[b]}</button>`).join("")}</div></div>
 <div class="toolbar"><div class="chips" id="tlk">${[["all","Everything"],["event","Big moments"],["birth","Births"],["marriage","Marriages"],["death","Deaths"]].map(([k,l])=>`<button data-k="${k}" class="${k==="all"?"on":""}">${l}</button>`).join("")}</div><input type="search" id="tlq" placeholder="Search the timeline" aria-label="Search the timeline"></div><div class="tl" id="tl"></div>`; };
V.timelineAfter=()=>{ if(!$("#tl")) return; let b="all",k="all"; const draw=()=>{ const q=$("#tlq").value.toLowerCase(); let last=null; const out=[];
  for(const e of D.events){ if(b!=="all"&&e.branch!==b) continue; const kind=["birth","death","marriage"].includes(e.kind)?e.kind:"event"; if(k!=="all"&&kind!==k) continue; if(q&&!(e.title+" "+(e.place||"")+" "+text(e.desc)).toLowerCase().includes(q)) continue;
    const dec=Math.floor(e.year/10)*10; if(dec!==last){ out.push(`<div class="tl-decade">${dec}s</div>`); last=dec; }
    const icon={birth:"👶",death:"🕯️",marriage:"💍"}[kind]||(/war|military|battle|army|regiment|navy/i.test(e.title+" "+e.kind)?"🎖️":/ship|sail|voyage|immigra|arriv|emigra/i.test(e.title+" "+e.kind)?"🚢":"⭐");
    out.push(`<div class="tl-item ${/world|context|history/.test(e.kind)?"world":""}" style="--c:${BRCOL[e.branch]||BRCOL.other}"><span class="yr">${esc(e.date?fdate(e.date):e.year)}</span><span aria-hidden="true">${icon}</span> <b>${esc(e.title)}</b> ${badge(e.confidence)}${e.place?`<div class="kind">${esc(e.place)}</div>`:""}${e.desc?`<div class="small">${md(e.desc)}</div>`:""}${(e.kind==="birth"||/\bborn\b/i.test(e.title))&&(e.people||[]).some(p=>CONF(p,"birth"))?`<div class="small conflict-flag">Records differ: ${esc(CONF((e.people||[]).find(p=>CONF(p,"birth")),"birth").values.map(v=>fdate(v.date)+" ("+v.sources.join(", ")+")").join(" or "))}</div>`:""}${(e.people||[]).length?`<div class="small">${e.people.map(p=>plink(p)).join(", ")}</div>`:""}</div>`); }
  $("#tl").innerHTML=out.join("")||emptyState("Nothing matches."); observe($$(".tl-item")); };
  $$("#tlb button").forEach(x=>x.onclick=()=>{ b=x.dataset.b; $$("#tlb button").forEach(y=>y.classList.toggle("on",y===x)); draw(); });
  $$("#tlk button").forEach(x=>x.onclick=()=>{ k=x.dataset.k; $$("#tlk button").forEach(y=>y.classList.toggle("on",y===x)); draw(); });
  $("#tlq").oninput=draw; draw(); };

/* ----- map ----- */
V.map=()=>{ setTitle("Map"); return `<h1>Where we come from</h1><p class="muted">Every pin is a place named in our family records. Dashed lines connect where someone was born to where they died. Pins sit on the town, county or region, not exact spots.</p>
 <div class="legend">${["miori","swindler","patterson","thomas"].map(b=>`<span class="chip"><i class="dot-${b}"></i>${BR[b]}</span>`).join("")}<span class="chip"><i style="background:#e8b86d"></i>Michele's 1903 route (overland leg inferred)</span><button class="btn ghost" id="mapPlay" style="padding:.3rem .9rem">▶ Play the journeys</button></div><div id="map" role="region" aria-label="Map of family places"></div><div class="place-list" id="plc"></div>`; };
V.mapAfter=(focus)=>{ if(typeof L==="undefined"){ $("#map").innerHTML=emptyState("The map could not load."); return; } const groups=placeGroups(); const m=L.map("map",{worldCopyJump:true}).setView([38,-40],3);
  fetch("assets/land-110m.geojson").then(r=>r.json()).then(g=>{ m.createPane("land"); m.getPane("land").style.zIndex=150; L.geoJSON(g,{pane:"land",interactive:false,style:{color:"#3a4152",weight:.6,fillColor:"#222733",fillOpacity:1}}).addTo(m); }).catch(()=>{});
  setTimeout(()=>m.invalidateSize(),60); setTimeout(()=>m.invalidateSize(),600); if("ResizeObserver" in window) new ResizeObserver(()=>m.invalidateSize()).observe($("#map"));
  L.tileLayer("https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",{attribution:"Tiles &copy; Esri, HERE, Garmin, &copy; OpenStreetMap contributors · Land outline: Natural Earth",maxZoom:16,crossOrigin:true}).addTo(m);
  L.tileLayer("https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}",{maxZoom:16,pane:"overlayPane",opacity:.8}).addTo(m);
  const mk={}; const bounds=[];
  for(const gp of groups){ const b=Object.entries(gp.branches).sort((a,c)=>c[1]-a[1])[0]?.[0]||"other"; const ic=L.divIcon({className:"",html:`<div class="pin" style="color:${BRCOL[b]||BRCOL.other}"></div>`,iconSize:[18,18],iconAnchor:[9,9]});
    const items=gp.items.slice().sort((a,c)=>(a.year||0)-(c.year||0)).map(it=>it.p?`<div>${it.lab}: ${plink(it.p)}${it.year?` (${it.year})`:""}</div>`:`<div>${esc(it.lab)}${it.year?` (${it.year})`:""}</div>`).join("");
    mk[gp.name]=L.marker([gp.lat,gp.lng],{icon:ic,title:gp.name,alt:gp.name}).addTo(m).bindPopup(`<b>${esc(gp.name)}</b>${gp.note?`<p>${esc(gp.note)}</p>`:""}<div style="max-height:200px;overflow:auto;margin-top:.3rem">${items}</div>`); bounds.push([gp.lat,gp.lng]); }
  const lines=[]; for(const p of D.people){ const a=geocode(p.birth.place),b=geocode(p.death.place); if(a&&b&&a.name!==b.name) lines.push({a,b,p}); }
  const layer=L.layerGroup().addTo(m); for(const l of lines) L.polyline(curve(l.a,l.b),{color:BRCOL[l.p.branch]||BRCOL.other,weight:2,opacity:.55,dashArray:"4 6"}).addTo(layer).bindTooltip(`${l.p.name}: ${l.a.name} to ${l.b.name}`);
  if(D.route&&D.route.order){ const pts=D.route.order.map(id=>D.places.find(x=>x.id===id)).filter(x=>x&&x.lat!=null).map(x=>[+x.lat,+(x.lng??x.lon)]); if(pts.length>1){ const seg=[]; for(let i=1;i<pts.length;i++) seg.push(...curve({lat:pts[i-1][0],lng:pts[i-1][1]},{lat:pts[i][0],lng:pts[i][1]})); L.polyline(seg,{color:"#e8b86d",weight:3,opacity:.85}).addTo(m).bindTooltip("Michele Miori's 1903 route. The ocean crossing, Le Havre to New York, is documented; the overland leg to Le Havre is a reconstruction. Click to open the exhibit.").on("click",()=>location.href="michele-1903/"); } }
  if(bounds.length>1) m.fitBounds(bounds,{padding:[30,30]}); else if(bounds.length) m.setView(bounds[0],6);
  let timer=null; $("#mapPlay").onclick=()=>{ clearInterval(timer); layer.clearLayers(); const ls=lines.slice().sort((x,y)=>(x.p.birth.year||0)-(y.p.birth.year||0)); let i=0;
    const step=()=>{ if(i>=ls.length||!document.getElementById("map")) return; const l=ls[i++]; const pts=curve(l.a,l.b); const pl=L.polyline([pts[0]],{color:BRCOL[l.p.branch]||BRCOL.other,weight:3,opacity:.9}).addTo(layer).bindTooltip(`${l.p.name}${l.p.birth.year?" ("+l.p.birth.year+")":""}: ${l.a.name} to ${l.b.name}`); let j=1; timer=setInterval(()=>{ if(j>=pts.length){ clearInterval(timer); step(); return;} pl.addLatLng(pts[j++]); },22); }; step(); };
  $("#plc").innerHTML=groups.slice().sort((a,b)=>b.items.length-a.items.length).map(gp=>`<button class="card" data-pl="${esc(gp.name)}" style="text-align:left;cursor:pointer;color:var(--text);font:inherit"><h3 style="margin:0">${esc(gp.name)}</h3><p>${gp.items.length} record${gp.items.length===1?"":"s"}</p></button>`).join("")||emptyState("Places will appear as records are added.");
  $$("#plc [data-pl]").forEach(b=>b.onclick=()=>{ const k=mk[b.dataset.pl]; if(k){ m.setView(k.getLatLng(),7); k.openPopup(); scrollTo({top:0,behavior:"smooth"}); } });
  if(focus){ const k=mk[decodeURIComponent(focus)]; if(k){ m.setView(k.getLatLng(),7); setTimeout(()=>k.openPopup(),300);} } };
function curve(a,b){ const pts=[]; const mx=(a.lat+b.lat)/2+Math.abs(a.lng-b.lng)*0.12, my=(a.lng+b.lng)/2; for(let i=0;i<=40;i++){ const t=i/40; pts.push([(1-t)*(1-t)*a.lat+2*(1-t)*t*mx+t*t*b.lat,(1-t)*(1-t)*a.lng+2*(1-t)*t*my+t*t*b.lng]); } return pts; }

/* ----- stories ----- */
const STORY_ALIAS={"grandpa-baptized-dad":"louis-baptizes-steven"};
V.stories=(id)=>{ setTitle("Stories"); if(!D.stories.length) return `<h1>Family stories</h1>${emptyState()}`;
 if(id){ const raw=decodeURIComponent(id); const sid=STORY_ALIAS[raw]||raw;
  if(sid!==raw&&location.hash!=="#/stories/"+encodeURIComponent(sid)) history.replaceState(null,"","#/stories/"+encodeURIComponent(sid));
  const s=D.stories.find(x=>x.id===sid); if(s){ setTitle(s.title); return `<p><a href="#/stories">← All stories</a></p><div class="prose" style="max-width:820px">${storyHTML(s,true)}</div>`; } }
 return `<h1>Family stories</h1><p class="muted">Real stories from our records, plus family legends. Each one is tagged by how sure we are.</p>
  <div class="toolbar"><div class="chips" id="stb">${["all","miori","swindler","patterson","thomas"].map(b=>`<button data-b="${b}" class="${b==="all"?"on":""}">${b==="all"?"All":BR[b]}</button>`).join("")}</div></div><div class="story-grid" id="stl"></div>`; };
V.storiesAfter=()=>{ if(!$("#stl")) return; const draw=b=>{ $("#stl").innerHTML=D.stories.filter(s=>b==="all"||s.branch===b||s.people.some(p=>p.branch===b)).map(s=>storyHTML(s,false)).join("")||emptyState("No stories for this branch yet."); };
  $$("#stb button").forEach(x=>x.onclick=()=>{ $$("#stb button").forEach(y=>y.classList.toggle("on",y===x)); draw(x.dataset.b); }); draw("all"); };
function storyHTML(s,full){ const long=text(s.body).length>480; const body=full?md(s.body||s.summary):(s.summary?`<p>${esc(s.summary)}</p>`:md(long?truncate(text(s.body),460):s.body));
  const srcl=s.sources.map(x=>{ const sid=String(typeof x==="object"?(x.id||""):x); const S=D.srcById.get(sid)||D.srcById.get(sid.toLowerCase()); return S?`<a href="#/sources/${encodeURIComponent(S.id)}">${esc(S.id)}</a>`:esc(text(x)); });
  return `<article class="story" style="border-top:3px solid ${BRCOL[s.branch||s.people[0]?.branch]||BRCOL.other}">${s.year?`<div class="muted small">${esc(s.year)}</div>`:""}<h3><a href="#/stories/${encodeURIComponent(s.id)}" style="color:inherit;text-decoration:none">${esc(s.title)}</a> ${badge(s.confidence)}</h3>
   ${s.image?`<img src="${esc(s.image)}" alt="" loading="lazy" style="border-radius:10px;margin:.5rem 0">`:""}<div class="prose">${body}</div>${s.quote&&s.quote.text?`<blockquote class="quote">"${esc(s.quote.text)}"${s.quote.cite?`<cite>${md(s.quote.cite).replace(/^<p>|<\/p>\s*$/g,"")}</cite>`:""}</blockquote>`:""}${s.link?`<p><a class="btn" href="${esc(s.link)}">${/michele/.test(s.link)?"Visit the 1903 exhibit":"Learn more"} →</a></p>`:""}
   ${s.people.length?`<p class="small">People: ${s.people.map(p=>plink(p)).join(", ")}</p>`:""}${full&&srcl.length?`<p class="small muted">Sources: ${srcl.join(", ")}</p>`:""}
   ${!full&&(s.summary||long)?`<p><a href="#/stories/${encodeURIComponent(s.id)}">Read the whole story →</a></p>`:""}</article>`; }

/* ----- related ----- */
V.related=()=>{ setTitle("How we're related"); if(D.people.length<2) return `<h1>How are we related?</h1>${emptyState()}`;
  const opts=D.people.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(p=>`<option value="${esc(p.id)}">${esc(p.name)}${p.birth.year?` (${p.birth.year})`:""}</option>`).join("");
  return `<h1>How are we related?</h1><p class="muted">Pick any two people. We will trace the family lines and show how they connect.</p>
  <div class="card"><div class="rel-pick"><label>Person one<br><select id="ra">${opts}</select></label><button class="btn ghost" id="rswap" aria-label="Swap the two people">⇄</button><label>Person two<br><select id="rb">${opts}</select></label></div><div class="rel-result" id="rres" aria-live="polite"></div></div>
  <section class="section"><h2>What do all those words mean?</h2><div class="grid">
   <div class="card"><h3>Great-grandparents</h3><p>A person's grandparents' parents. Add one more "great" for every generation further back. A great-great-grandfather is a grandparent's grandfather.</p></div>
   <div class="card"><h3>First cousins</h3><p>First cousins share grandparents. Their parents are siblings.</p></div>
   <div class="card"><h3>Second cousins</h3><p>Second cousins share great-grandparents. Third cousins share great-great-grandparents, and so on.</p></div>
   <div class="card"><h3>"Once removed"</h3><p>Removed means one generation apart. A parent's first cousin is a first cousin once removed.</p></div>
   <div class="card"><h3>Great-aunts and great-uncles</h3><p>A grandparent's brothers and sisters. Some families call them grand-aunts and grand-uncles.</p></div>
   <div class="card"><h3>In-laws</h3><p>People connected by marriage instead of by blood, like an uncle's wife.</p></div></div></section>`; };
V.relatedAfter=(q)=>{ const params=new URLSearchParams(q||""); const a=$("#ra"),b=$("#rb"); if(!a) return;
  const mich=D.people.find(p=>/michele/i.test(p.name)&&/miori/i.test(p.name)); const has=v=>v&&D.byId.has(v);
  a.value=has(params.get("a"))?params.get("a"):(D.kids[0]?.id||D.people[0].id);
  b.value=has(params.get("b"))?params.get("b"):(params.get("a")?(D.kids[0]?.id||D.people[1].id):(mich?.id||D.people[1].id));
  if(a.value===b.value) b.value=(D.kids[1]||D.people.find(p=>p.id!==a.value)).id;
  const go=()=>{ const A=D.byId.get(a.value),B=D.byId.get(b.value); const r=relate(A,B);
   $("#rres").innerHTML=r?`<p>${esc(A.name)} is ${esc(B.given)}'s</p><div class="big">${esc(r.label)}</div><div class="path">${r.path.map((p,i)=>`${i?'<span class="arrow">→</span>':""}${plink(p)}`).join("")}</div>${r.da>0&&r.db>0?`<p class="muted small">They share ${esc(r.path[r.da].name)} as their closest common ancestor (${r.da} generation${r.da>1?"s":""} up from ${esc(A.given)}, ${r.db} up from ${esc(B.given)}).</p>`:""}`:`<p class="muted">We have not found a connection between these two yet. Maybe the missing link is still waiting in the records!</p>`; };
  a.onchange=b.onchange=go; $("#rswap").onclick=()=>{ const t=a.value; a.value=b.value; b.value=t; go(); }; go(); };

/* ----- play ----- */
function stampVisit(p){ const s=store.get("passport",{}); for(const k of ["birth","death","burial"]){ const g=geocode(p[k].place); if(g) s[g.name]=true; } store.set("passport",s); }
V.play=()=>{ setTitle("Play"); return `<h1>Family games</h1><p class="muted">For explorers of every age.</p>
 <section class="section card"><h2>🎯 Who am I?</h2><div class="quiz" id="quiz"></div></section>
 <section class="section card"><h2>🛂 Family passport</h2><p class="muted">Visit people's pages to collect a stamp for every place they were born, died or rest.</p><div class="passport" id="pass"></div></section>`; };
V.playAfter=()=>{
  const all=placeGroups().map(g=>g.name); const got=store.get("passport",{});
  $("#pass").innerHTML=all.length?all.map(n=>`<div class="stamp ${got[n]?"got":""}"><div><b>${got[n]?"✓":"?"}</b>${esc(n)}</div></div>`).join("")+`<p class="score" style="grid-column:1/-1">${all.filter(n=>got[n]).length} of ${all.length} stamps collected</p>`:emptyState();
  let score=store.get("score",0); const pool=D.people.filter(p=>p.birth.year&&!D.kids.includes(p));
  const ask=()=>{ if(pool.length<3){ $("#quiz").innerHTML=emptyState("Not enough people with details yet for the quiz."); return; } const p=pool[Math.floor(Math.random()*pool.length)];
    const clues=[p.birth.place?`I was born in ${p.birth.place} in ${p.birth.year}.`:`I was born in ${p.birth.year}.`]; if(p.occupation) clues.push(`My work: ${p.occupation}.`); else if(p.death.place&&p.death.place!==p.birth.place) clues.push(`I died in ${p.death.place}.`);
    const opts=[p,...pool.filter(x=>x!==p).sort(()=>Math.random()-.5).slice(0,2)].sort(()=>Math.random()-.5);
    $("#quiz").innerHTML=`<p class="score">Score: ${score}</p><p class="q">${esc(clues.join(" "))}<br>Who am I?</p><div class="opts">${opts.map(o=>`<button data-id="${esc(o.id)}">${esc(o.name)}</button>`).join("")}</div><p id="qr" aria-live="polite"></p>`;
    $$("#quiz .opts button").forEach(b=>b.onclick=()=>{ const ok=b.dataset.id===p.id; $$("#quiz .opts button").forEach(x=>{ x.disabled=true; if(x.dataset.id===p.id) x.classList.add("right"); else if(x===b) x.classList.add("wrong"); }); if(ok){ score++; store.set("score",score); }
      $("#qr").innerHTML=`${ok?"🎉 Yes!":"Not quite!"} It was ${plink(p)}. <button class="btn ghost" id="qn" style="padding:.3rem .8rem">Next question</button>`; $("#qn").onclick=ask; }); };
  ask(); };

/* ----- sources ----- */
V.sources=()=>{ setTitle("Sources"); if(!D.sources.length) return `<h1>Sources</h1>${emptyState()}`;
 return `<h1>Sources</h1><p class="muted">Where our facts come from: certificates, census pages, obituaries, archives and other researchers' trees. Original records count most. Other people's trees are only hints.</p>
  <div class="toolbar"><input type="search" id="sq" placeholder="Filter sources" aria-label="Filter sources"></div><div id="sl"></div>`; };
V.sourcesAfter=(id)=>{ if(!$("#sl")) return; const draw=()=>{ const q=$("#sq").value.toLowerCase(); $("#sl").innerHTML=D.sources.filter(s=>!q||[s.id,s.title,s.repo,s.type,text(s.notes)].join(" ").toLowerCase().includes(q)).map(s=>{ const who=D.people.filter(p=>p.sourcesRaw.some(x=>String(typeof x==="object"?x.id:x)===s.id));
   return `<div class="src" id="src-${esc(s.id)}"><code>${esc(s.id)}</code><b>${s.url?`<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>`:esc(s.title)}</b>${s.type?` <span class="chip">${esc(s.type)}</span>`:""}<div class="small muted">${esc([s.repo,s.date,s.accessed?"accessed "+s.accessed:""].filter(Boolean).join(" · "))}</div>${s.notes?`<div class="small">${md(s.notes)}</div>`:""}${who.length?`<div class="small">Used for: ${who.map(p=>plink(p)).join(", ")}</div>`:""}</div>`; }).join(""); };
  $("#sq").oninput=draw; draw(); if(id){ const el=document.getElementById("src-"+decodeURIComponent(id)); if(el){ el.style.borderColor="var(--gold)"; setTimeout(()=>el.scrollIntoView({block:"center"}),60); } } };

/* ---------- router ---------- */
function observe(els){ const RM=matchMedia("(prefers-reduced-motion: reduce)").matches; if(RM||!("IntersectionObserver" in window)){ els.forEach(e=>e.classList.add("in")); return; }
  const vh=innerHeight; els.forEach(e=>{ const r=e.getBoundingClientRect(); if(r.top<vh*1.1&&r.bottom>-50) e.classList.add("in"); });
  const io=new IntersectionObserver(es=>es.forEach(e=>{ if(e.isIntersecting){ e.target.classList.add("in"); io.unobserve(e.target);} }),{rootMargin:"0px 0px 20% 0px",threshold:0}); els.forEach(e=>{ if(!e.classList.contains("in")) io.observe(e); }); }
function route(){ const h=location.hash.replace(/^#\/?/,""); const [path,query]=h.split("?"); const [view,arg]=path.split("/");
  const name=({"":"home",tree:"tree",people:"people",person:"person",album:"album",timeline:"timeline",map:"map",stories:"stories",related:"related",play:"play",sources:"sources"})[view]||"home";
  if(typeof closePhotoLb==="function") closePhotoLb();
  const a=(name==="people"||name==="related"||name==="album")?query:arg; const main=$("#main"); main.innerHTML=V[name](a); $("#tip").hidden=true;
  $$(".nav a").forEach(x=>x.classList.toggle("active",view!==""&&x.getAttribute("href")==="#/"+(view==="person"?"people":view)));
  $("#nav").classList.remove("open"); $(".navtoggle").setAttribute("aria-expanded","false");
  const after=V[name+"After"]; if(after) try{ after(a); }catch(e){ console.warn(e); }
  observe($$(".reveal",main)); if(!(name==="sources"&&arg)) window.scrollTo(0,0); main.focus({preventScroll:true}); }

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
  if(meta) meta.innerHTML=`${ph.dateHTML||""} <span class="photo-credit">${esc(ph.credit||"Family-provided")}</span>${ph.source?` <a class="photo-src" href="#/sources/${encodeURIComponent(ph.source)}">${esc(ph.source)}</a>`:""}${ph.dateNote?`<div class="photo-note">${esc(ph.dateNote)}</div>`:""}`;
  if(who) who.innerHTML=(ph.people&&ph.people.length)?("In this photo: "+ph.people.map(p=>plink(p)).join(", ")):"";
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
        set=(p&&p.photos||[]).map(ph=>photoItem(ph,[p]));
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
  lb.addEventListener("click",e=>{ if(e.target===lb) closePhotoLb(); });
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
  const s=$("#search"); if(e.key==="/"&&s.hidden&&!/input|select|textarea/i.test(document.activeElement.tagName)){ e.preventDefault(); openSearch(); }
  else if(e.key==="Escape"&&!s.hidden) closeSearch();
  else if(!s.hidden&&(e.key==="ArrowDown"||e.key==="ArrowUp"||e.key==="Enter")){ const l=$$("#searchResults a"); if(!l.length) return; let i=l.findIndex(a=>a.classList.contains("sel")); if(e.key==="Enter"){ if(l[i]){ e.preventDefault(); location.href=l[i].href; closeSearch(); } return; } e.preventDefault(); l[i]?.classList.remove("sel"); i=(i+(e.key==="ArrowDown"?1:-1)+l.length)%l.length; l[i].classList.add("sel"); l[i].scrollIntoView({block:"nearest"}); } });
$("#openSearch").onclick=openSearch; $("#search").addEventListener("click",e=>{ if(e.target.id==="search"||e.target.closest("#searchResults a")) closeSearch(); });
$("#searchInput").addEventListener("input",e=>renderSearch(e.target.value));
$(".navtoggle").onclick=()=>{ const n=$("#nav"); n.classList.toggle("open"); $(".navtoggle").setAttribute("aria-expanded",n.classList.contains("open")); };
window.addEventListener("hashchange",route);
load().then(route).catch(e=>{ console.error(e); $("#main").innerHTML=emptyState("Something went wrong loading the family data."); });
})();
