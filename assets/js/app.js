/* Steven Miori's Family Tree. Data-driven static site: everything renders from /data/*.json. */
(function(){
"use strict";
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const srcLinks=h=>h.replace(/\(((?:[SC]\d{1,3}[a-z]?)(?:\s*[,;]\s*(?:and\s+)?[SC]\d{1,3}[a-z]?)*)\)/g,(m,ids)=>'<span class="srcref">('+ids.split(/\s*[,;]\s*(?:and\s+)?/).map(i=>`<a href="#/sources/${i}" title="Source ${i}">${i}</a>`).join(", ")+")</span>");
const md=t=>{ if(!t) return ""; t=Array.isArray(t)?t.join("\n\n"):String(t); try{ return srcLinks(DOMPurify.sanitize(marked.parse(t))); }catch(e){ return "<p>"+esc(t)+"</p>"; } };
const slug=s=>String(s||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const BR={miori:"Miori",swindler:"Swindler",patterson:"Patterson",thomas:"Thomas",other:"Other"};
const BRCOL={miori:"#46795f",swindler:"#a65f27",patterson:"#41709c",thomas:"#85599a",other:"#756e60",center:"#8a6d1f"};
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
const life=p=>{ if(p.living) return "Living"; const by=p.birth.year, dy=p.death.year; if(by||dy) return `${by??"?"} to ${dy??(p.living?"present":"?")}`; const b=p.birth.date||"", d=p.death.date||""; return b||d?`${fdate(b)}${d?" to "+fdate(d):""}`:(p.living?"Living":""); };
const plink=(p,label)=>p?`<a href="#/person/${encodeURIComponent(p.id)}">${esc(label||p.name)}</a>`:"";
const SKIP_WORD=/^(rev|dr|mr|mrs|ms|miss|sgt|capt|col|lt|gen|hon|sir|st|jr|sr|ii|iii|iv)\.?$/i;
/* the people someone had children with or married, with the right word for each: notMarriedTo in people.json lists
   a parent of their child when the records show no marriage */
const partners=p=>{ const no=p.spouses.filter(s=>p.unwed.includes(s.id)), yes=p.spouses.filter(s=>!no.includes(s)); return [[yes.length>1?"Spouses":"Spouse",yes],["Had a child with",no]].filter(g=>g[1].length); };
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

const KNOWN=new Set("id pid key name full_name fullName display_name given given_name givenName first first_name firstName surname last last_name lastName family_name maiden maiden_name nickname aka birth born birth_date birthDate born_date birth_place birthPlace death died death_date deathDate died_date death_place deathPlace burial buried burial_place burialPlace confidence status certainty parents father mother father_id mother_id fatherId motherId parent_ids parentIds spouse spouses spouse_id spouse_ids spouseIds married_to children child_ids childIds sex gender branch line side sources source source_ids sourceIds bio summary notes story description about fun_facts fun_fact facts highlights photo image portrait living generation gen occupation military marriage marriages knownAs known_as ahnentafel relationToKids side directAncestor parentLinkConfidence photos siblingOrder sibling_order birthOrder avatar notMarriedTo".split(" "));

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
function normStoryImages(s){ const raw=asArr(s.images); return normPhotos({photos:raw}).map((ph,i)=>{ const r=raw.find(x=>x&&String(x.id)===ph.id)||{}; return {...ph,license:text(r.license),scope:text(r.scope),large:r.large||null,after:Math.min(+r.after||0,asArr(s.paragraphs).length)}; }); }
/* `large`: a bigger copy that only the photo viewer opens, so small print can be read when zoomed in */
function storyImageItem(ph){ const L=ph.large||ph; return {src:L.src,preview:ph.src,id:ph.id,width:L.width,height:L.height,caption:ph.caption||"",alt:ph.caption||"Historical photograph",credit:ph.credit||"",extSource:ph.source||"",license:ph.license||"",dateHTML:"",dateNote:"",source:"",people:[]}; }
function storyCreditHTML(ph){ return `<span class="photo-credit">${/^https?:\/\//i.test(ph.source||ph.extSource||"")?`<a class="story-img-credit" href="${esc(ph.source||ph.extSource)}" rel="noopener" target="_blank">${esc(photoCredit(ph))}</a>`:esc(photoCredit(ph))}</span>${ph.license?` <span class="story-img-license">${esc(ph.license)}</span>`:""}`; }
function storyLeadHTML(s){
  const ph=(s.images&&s.images[0])||(s.image?{src:s.image,caption:s.title,width:0,height:0}:null);
  if(!ph||!ph.src) return "";
  const dim=(ph.width&&ph.height)?` width="${ph.width}" height="${ph.height}"`:"";
  const maxSt=ph.width?` style="max-width:min(calc(100% - 1.3rem),${ph.width}px)"`:"";
  return `<a class="story-lead-plate" href="#/stories/${encodeURIComponent(s.id)}" aria-label="Read story: ${esc(s.title)}"><img src="${esc(ph.src)}" alt="${esc(ph.caption||s.title)}" loading="lazy" decoding="async"${dim}${maxSt}></a>`;
}
function storyFigHTML(ph,i,cls=""){ const alt=ph.caption||"Historical photograph"; const ar=(ph.width&&ph.height)?`aspect-ratio:${ph.width}/${ph.height};`:"";
    return `<figure class="story-fig${cls}"><button type="button" class="photo-open" data-photo-index="${i}" aria-label="Open photograph: ${esc(alt)}" style="${ph.width?`max-width:${ph.width}px;`:""}"><img src="${esc(ph.src)}" alt="${esc(alt)}" loading="lazy" decoding="async"${ph.width&&ph.height?` width="${ph.width}" height="${ph.height}"`:""} style="${ar}"></button>
    <figcaption class="photo-cap">${ph.caption?`<div class="photo-caption">${esc(ph.caption)}</div>`:""}<div class="photo-meta">${storyCreditHTML(ph)}</div></figcaption></figure>`; }
/* the first picture opens the story; the rest follow the text */
const storyLead=s=>s.id!=="sylvan-vampire"&&s.images&&s.images[0]&&(s.images[0].width||0)/(s.images[0].height||1)<4;
function storyGalleryHTML(s){ const from=storyLead(s)?1:0; const rest=(s.images||[]).map((ph,i)=>({ph,i})).slice(from).filter(x=>!x.ph.after); if(!rest.length) return "";
  return `<div class="story-gallery-head"><h2>${from?"More photos":"Photos"}</h2></div>
  <section class="story-gallery ${rest.length>1?"multi-plate":""}" data-gallery="story" aria-label="Photographs">${rest.map(x=>storyFigHTML(x.ph,x.i)).join("")}</section>`; }
/* a picture with "after: n" sits right below the nth paragraph; the lead picture never does */
function storyBodyHTML(s){ const from=storyLead(s)?1:0, inl=(s.images||[]).map((ph,i)=>({ph,i})).filter(x=>x.i>=from&&x.ph.after);
  if(!inl.length||!Array.isArray(s.body)) return md(s.body||s.summary);
  return s.body.map((p,n)=>{ const f=inl.filter(x=>x.ph.after===n+1); return md(p)+(f.length?`<div class="story-inline${f.length>1?" pair":""}">${f.map(x=>storyFigHTML(x.ph,x.i)).join("")}</div>`:""); }).join(""); }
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
    father:null,mother:null,parents:[],spouses:[],children:[],extra:[],unwed:asArr(p.notMarriedTo)};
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
    place:text(first(e,["place","location","where"])),kind:String(first(e,["type","category","kind"])||(/ marries |\bget married$/.test(text(e.title))?"marriage":"event")).toLowerCase(),confidence:normConf(text(first(e,["confidence","status"]))),
    people:refIds(first(e,["people","person_ids","persons","person","who"])).map(resolve).filter(Boolean),branch:normBranch(first(e,["branch","side","line"])),
    sources:asArr(first(e,["sources","source","source_ids"])),raw:e};
}
function normStory(s,i){ return {images:normStoryImages(s),id:String(s.id||slug(s.title)||"s"+i),title:text(first(s,["title","name","headline"]))||"A family story",body:first(s,["body","paragraphs","text","content","story","markdown","description"]),quote:s.quote&&typeof s.quote==="object"?s.quote:(s.quote?{text:String(s.quote)}:null),link:text(s.link),
  summary:text(first(s,["summary","teaser","kid_version","short"])),year:text(first(s,["year","date","era"])),confidence:normConf(text(first(s,["confidence","status"]))),
  people:refIds(first(s,["people","person_ids","persons","person"])).map(resolve).filter(Boolean),branch:normBranch(first(s,["branch","side","line"])),allLines:s.side==="all",
  tags:asArr(first(s,["tags","tag","category"])).map(text),image:text(first(s,["image","photo"])),sources:asArr(first(s,["sources","source","source_ids"])),funFact:text(first(s,["fun_fact","did_you_know"]))}; }
function normSource(s,i){ if(typeof s==="string") return {id:"S"+(i+1),title:s}; return {id:String(first(s,["id","key","ref"])??"S"+(i+1)),title:text(first(s,["title","name","citation","label"]))||"Source",url:text(first(s,["url","link","href"]))||text(asArr(s.urls)[0]),urls:asArr(s.urls).map(String),
  type:text(first(s,["kind","type","category"])),repo:text(first(s,["repository","publisher","site","archive"])),notes:first(s,["notes","note","detail","description","summary"]),accessed:text(first(s,["accessed","date_accessed","retrieved"])),date:text(first(s,["date","year"]))}; }

let _ready=false;
async function load(){
  const [pp,tl,st,sr,fa,pl,si,rc]=await Promise.all(["people","timeline","stories","sources","facts","places","site","records"].map(n=>getJSON(`data/${n}.json`))); D.overrides=await getJSON("data/overrides.json").catch(()=>null)||{};
  D.site=si||(pp&&!Array.isArray(pp)&&pp.site)||{}; if(pp&&pp.fanChart){ D.fan=pp.fanChart; if(!D.site.center_ids&&pp.fanChart.center) D.site.center_ids=pp.fanChart.center.ids; } if(pp&&pp.title&&!D.site.title) D.site.title=pp.title; D.confKey=(pp&&pp.confidenceKey)||{}; D.lines=(D.fan&&D.fan.lines)||{}; D.unknownSlots=new Set(((D.fan&&D.fan.unknownSlots)||[]).map(x=>x.ahnentafel));
  D.people=listFrom(pp,["people","persons","individuals"]).map(normPerson);
  const seen=new Set(); for(const p of D.people){ while(seen.has(p.id)) p.id+="-x"; seen.add(p.id); D.byId.set(p.id,p); if(!D.byId.has(slug(p.id))) D.byId.set(slug(p.id),p); }
  linkAll(); findCenter();
  D.sources=listFrom(sr,["sources"]).map(normSource); for(const s of D.sources){ D.srcById.set(s.id,s); D.srcById.set(s.id.toLowerCase(),s); }
  D.stories=listFrom(st,["stories"]).map(normStory);
  D.timeline=listFrom(tl,["events","timeline"]).map(normEvent);
  D.facts=listFrom(fa,["facts"]).map(f=>({t:text(f),p:f&&typeof f==="object"&&f.person?D.byId.get(f.person)||null:null,l:f&&typeof f==="object"?text(f.label):""})).filter(f=>f.t);
  D.places=listFrom(pl,["places"]); D.route=pl&&!Array.isArray(pl)?(pl.michele1903Route||null):null;
  D.records=listFrom(rc,["records"]);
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
  if(a.spouses.includes(b)) return {label:a.unwed.includes(b.id)?g3(a.sex,"child's father","child's mother","child's other parent"):g3(a.sex,"husband","wife","spouse"),path:[a,b]};
  if(depth) return null;
  for(const s of a.spouses){ if(a.unwed.includes(s.id)) continue; const r=relate(s,b,1); if(r&&r.da!=null) return {label:`${g3(a.sex,"Husband","Wife","Spouse")} of ${b.given}'s ${r.label} ${inlawCallName(s)}`.trim(),path:[a,...r.path],inlaw:true,through:s}; }
  for(const s of b.spouses){ if(b.unwed.includes(s.id)) continue; const r=relate(a,s,1); if(r&&r.da!=null) return {label:`${r.label} of ${b.given}'s ${g3(s.sex,"husband","wife","spouse")}`,path:[...r.path,b],inlaw:true,through:s}; }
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
  if(/\b(steven|emmalie)'s /i.test(s)) return s; /* no parent link to work it out from, so the data says it in full */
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
  for(const ph of (D.album||[])) SI.push({label:ph.caption||ph.id||"Photograph",sub:"Family photos",href:"#/album",t:[ph.caption,ph.credit,(ph.people||[]).map(x=>x.name).join(" "),ph.date].join(" ").toLowerCase()});
  for(const s of D.stories) SI.push({label:s.title,sub:"Story",href:`#/stories/${encodeURIComponent(s.id)}`,t:[s.title,s.summary,text(s.body)].join(" ").toLowerCase()});
  for(const r of D.records) SI.push({label:r.title,sub:"Record",href:`#/records/${encodeURIComponent(r.id)}`,t:[r.title,r.place,r.date,r.intro,...r.lines.map(l=>l.title+" "+l.text)].join(" ").toLowerCase()});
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
  if(yrs[0]) out.push({t:`The earliest recorded birth year on the tree is ${yrs[0].birth.year}, more than ${new Date().getFullYear()-yrs[0].birth.year} years ago.`,p:yrs[0]});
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
    ? D.kids.map(k=>plink(k,k.given)).join('<span class="home-kids-sep" aria-hidden="true">·</span><wbr>')
    : kidsNames().map(esc).join('<span class="home-kids-sep" aria-hidden="true">·</span>');

  const directory=[
    ["#/records","Records","Ship lists and census pages with our names on them."],
    ["#/map","Map","Every town in the records, and how the family moved."],
    ["#/related","How are we related?","Pick any two people and see the path between them."],
    ["#/play","Quiz and passport","Guess who, and collect a stamp for every place."]
  ];

  return `
  <section class="home-hero">
    <div class="home-hero-copy">
      <span class="eyebrow">Four family lines</span>
      <h1>${esc(D.site.title||"Steven Miori's Family Tree")}</h1>
      <p class="lede">${esc(D.site.tagline||"From the mountains of Trentino to the Texas coast, from England and Ireland to the pine woods of Alabama. This is where we come from.")}</p>
      <div class="home-dedication">
        <span class="home-dedication-label">For</span>
        <span class="home-kids-links">${kidsMarkup}</span>
      </div>
      <div class="home-ctas">
        <a class="btn" href="#/tree">See the family tree</a>
        <a class="btn ghost" href="#/album">See the photos</a>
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

  <nav class="ledger" aria-label="Archive totals">
    <a class="ledger-item" href="#/people"><b>${D.people.length||"..."}</b><span>People</span></a>
    <a class="ledger-item" href="#/tree"><b>${maxGen()||"..."}</b><span>Generations</span></a>
    <a class="ledger-item" href="#/timeline"><b>${D.events.length?D.events[0].year:"..."}</b><span>Earliest year</span></a>
    <a class="ledger-item" href="#/map"><b>${pg.length||"..."}</b><span>Places</span></a>
    <a class="ledger-item" href="#/album"><b>${album.length||"..."}</b><span>Photographs</span></a>
    <a class="ledger-item" href="#/stories"><b>${D.stories.length||"..."}</b><span>Family Stories</span></a>
  </nav>

  <a class="exhibit-spread" href="michele-1903/">
    <div class="exhibit-copy">
      <span class="eyebrow">1903</span>
      <h2>Michele Miori: The Journey to America, <em>1903</em></h2>
      <p>Step aboard the SS La Bretagne and follow the winter crossing from Mori and Le Havre to Ellis Island and Victoria, Texas, documented through original passenger manifests, route maps, and 1903 Library of Congress film.</p>
      <span class="link-arrow">See the 1903 journey →</span>
    </div>
    <figure class="exhibit-plate">
      <img data-exhibit-img alt="Archival photograph of the steamship SS La Bretagne" loading="lazy" decoding="async">
      <figcaption>SS La Bretagne · Compagnie Générale Transatlantique</figcaption>
    </figure>
  </a>

  <section class="section">
    <div class="section-head">
      <div>
        
        <h2>The four family lines</h2>
      </div>
      <a class="link-arrow" href="#/tree">See the family tree →</a>
    </div>
    <div class="branches-editorial">
      ${branches.map(x=>`
      <a class="branch-col b-${x.b}" href="#/people?branch=${x.b}">
        <div>
          <div class="branch-num"><i class="branch-dot dot-${x.b}"></i><span>${x.ps.length} ${x.ps.length===1?"person":"people"}</span></div>
          <h3>${BR[x.b]}</h3>
          <p class="branch-origin">${esc(BRORIGIN[x.b]||"")}</p>
        </div>
        <div class="branch-meta">
          ${x.old?`Back to ${esc(x.old.name)}, ${x.old.birth.year}`:""}
        </div>
      </a>`).join("")}
    </div>
  </section>

  ${featuredStories.length?`
  <section class="section"><div class="section-head"><h2>Stories</h2><a class="link-arrow" href="#/stories">All ${D.stories.length} stories →</a></div>
    <div class="doc-wall doc-three">${featuredStories.slice(0,3).map(storyCardHTML).join("")}</div></section>`:""}

  ${stripPh.length?`
  <section class="section"><div class="section-head"><h2>Photos</h2><a class="link-arrow" href="#/album">All ${album.length} photographs →</a></div>
    <div class="wall wall-fill">${stripPh.map(ph=>{ const r=(ph.width||4)/(ph.height||3); return `<button type="button" class="photo-open wall-ph" data-album-index="${album.indexOf(ph)}" style="flex:${r.toFixed(3)} 1 ${(r*230).toFixed(0)}px" aria-label="Open photograph: ${esc(ph.alt)}"><img ${smallAttrs(ph.src)} alt="" loading="lazy" decoding="async" style="aspect-ratio:${r.toFixed(3)}"></button>`; }).join("")}</div></section>`:""}

  <section class="section section-rule">
    <div class="home-almanac-grid">
      <div>
        <div class="section-head">
          <div>
            
            <h2>${otd.today?"On this day":"Coming up in our history"}</h2>
          </div>
          <a class="link-arrow" href="#/timeline">Whole timeline →</a>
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
        <span class="eyebrow">Did you know?</span>
        <blockquote id="dykText"></blockquote>
        <button type="button" class="btn ghost" id="dykNext">Show me another</button>
      </aside>`:""}
    </div>
  </section>

  <section class="section section-rule">
    <div class="section-head">
      <div>
        
        <h2>More to explore</h2>
      </div>
      <a class="link-arrow" href="#/sources">${D.sources.length} sources →</a>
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

/* the fan chart (#/tree) is in assets/js/tree.js; the records page (#/records) is in assets/js/records.js */

/* ----- people ----- */
V.people=(q)=>{ setTitle("Everyone"); const params=new URLSearchParams(q||"");
 return `<header class="page-header"><h1>Everyone</h1><p class="lede">All ${D.people.length} people on the tree.</p></header>
 <search class="toolbar" aria-label="Filter relatives">
   <input type="search" id="pf" placeholder="Search by name or place..." aria-label="Filter people" value="${esc(params.get("q")||"")}">
   <select id="pb" aria-label="Family line"><option value="">All family lines</option>${["miori","swindler","patterson","thomas"].map(k=>`<option value="${k}" ${params.get("branch")===k?"selected":""}>${BR[k]} line</option>`).join("")}</select>
   <select id="pc" aria-label="Certainty"><option value="">Any certainty</option><option value="confirmed">Confirmed</option><option value="probable">Probable</option><option value="unproven">Unproven</option></select>
   <select id="ps" aria-label="Sort order"><option value="gen">Sort by generation</option><option value="birth">Sort by birth year</option><option value="name">Sort by surname</option></select>
 </search>
 <p class="directory-count" id="pcount"></p>
 <div class="people-grid" id="plist"></div>
 <section class="section"><h2>How far back we have traced</h2><p class="muted">Each generation back doubles the number of ancestors. This is how many we have found so far.</p><div class="gen-ledger">${genRows()}</div></section>`; };
function genRows(){ const labels=["Steven and Emmalie's children","Parents","Grandparents","Great-grandparents"]; let out="";
  for(let g=0;g<=maxGen();g++){ let c=0,tot=2**g; if(g===0){ c=D.kids.length; tot=Math.max(c,4); } else for(let n=2**g;n<2**(g+1);n++) if(D.slots.has(n)) c++;
    out+=`<div class="gen-row"><div class="gen-row-head"><span>${esc(labels[g]||greats(g-2)+"grandparents")}</span><span class="muted">${c} of ${tot}</span></div><div class="gen-bar"><div style="width:${100*c/tot}%"></div></div></div>`; }
  return out; }
const portraitOf=p=>(p.photos||[]).find(ph=>ph.role==="portrait"&&String(ph.role)!=="context")||null;
/* round face picture cut from one of the person's own family photos (data: avatar; file made by tools/thumbs.py).
   Used only when there is no portrait. The photo itself is never cropped. */
const faceOf=p=>{ const a=p.avatar; if(!a||!(p.photos||[]).some(ph=>ph.id===a.photo)) return null;
  return `media/thumbs/faces/${encodeURIComponent(p.id)}-${a.x|0}-${a.y|0}-${a.size|0}.jpg`; };
/* small avatar copy made by tools/thumbs.py; falls back to the full photo if the copy is missing */
/* small copy for walls of pictures, also made by tools/thumbs.py; tapping still opens the full picture */
const smallSrc=src=>/^https?:|^\//.test(src)?src:"media/small/"+String(src).replace(/^media\//,"");
const smallAttrs=src=>`src="${esc(smallSrc(src))}" data-full="${esc(src)}" onerror="this.onerror=null;this.src=this.dataset.full"`;
const thumbAttrs=ph=>`src="${esc(String(ph.src).replace(/^media\/people\//,"media/thumbs/"))}" data-full="${esc(ph.src)}" onerror="this.onerror=null;this.src=this.dataset.full"`;
const pcard=p=>`<a class="pcard" href="#/person/${encodeURIComponent(p.id)}">${avatarHTML(p)}<span><b>${esc(p.name)}</b><small>${esc([toKids(p),p.living?"Living":life(p)].filter(Boolean).join(" · "))}</small>${p.birth.place&&!p.living?`<small>${esc(p.birth.place)}</small>`:""}${p.confidence&&p.confidence!=="confirmed"?badge(p.confidence):""}</span></a>`;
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
  const famSec=fam.length?`<section class="section photos-section"><h2>Photos</h2><div class="photo-grid ${fam.length===1?"single-photo":""}" data-gallery="person">${fam.map((ph,i)=>photoFigure(ph,p.name,i)).join("")}</div></section>`:"";
  const ctxSec=ctx.length?`<section class="section photos-section context-section"><h2>Places and Records</h2><p class="muted small context-intro">Historical places, maps, and parish records illustrating the era and region, not likenesses of the individual.</p><div class="photo-grid ${ctx.length===1?"single-photo":""}" data-gallery="person">${ctx.map((ph,i)=>contextFigure(ph,fam.length+i)).join("")}</div></section>`:"";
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
function photoSortYear(ph){
  const y=parseYear(ph.date);
  if(y) return y;
  const dec=String(ph.decade||"").match(/(\d{4})/);
  return dec?+dec[1]:null;
}
V.album=(q)=>{ setTitle("Family Photos");
  const params=new URLSearchParams(q||"");
  const all=D.album||[];
  const uniq=[...new Map(all.flatMap(ph=>ph.people||[]).map(p=>[p.id,p])).values()].sort((a,b)=>a.name.localeCompare(b.name));
  const decades=[...new Set(all.map(ph=>ph.decade).filter(Boolean))].sort();
  const g=k=>params.get(k)||"", sortSel=g("sort")||"oldest";
  const opt=(v,l,sel)=>`<option value="${esc(v)}"${sel===v?" selected":""}>${esc(l)}</option>`;
  return `<header class="page-header wall-head"><h1>Family photos</h1><div class="wall-bar"><p class="album-count" id="album-count" aria-live="polite"></p>
    <button type="button" class="btn ghost" id="album-toggle" aria-expanded="false" aria-controls="album-tools">Choose who or when</button>
    <button type="button" class="album-reset" id="album-reset" hidden>Show all photos</button></div></header>
  <search class="album-tools" id="album-tools" aria-label="Filter photographs" hidden>
    <label>Person<select id="album-person">${opt("","Everyone",g("person"))}${uniq.map(p=>opt(p.id,p.name,g("person"))).join("")}</select></label>
    <label>Family line<select id="album-branch">${opt("","All four",g("branch"))}${["miori","swindler","patterson","thomas"].map(b=>opt(b,BR[b],g("branch"))).join("")}</select></label>
    <label>Decade<select id="album-decade">${opt("","Any time",g("decade"))}${decades.map(d=>opt(d,d,g("decade"))).join("")}</select></label>
    <label>Order<select id="album-sort">${opt("oldest","Oldest first",sortSel)}${opt("newest","Newest first",sortSel)}${opt("added","Just added first",sortSel)}</select></label>
  </search>
  <div class="wall" id="album-grid" data-gallery="album"></div>
  <div class="pill year-pill" id="year-pill" hidden><output id="year-out"></output><input type="range" id="year-range" aria-label="Jump to a year"></div>`; };
let _wallCleanup=null;
V.albumAfter=(q)=>{
  const params=new URLSearchParams(q||"");
  const ids=["person","branch","decade","sort"], sel=Object.fromEntries(ids.map(k=>[k,$("#album-"+k)])), grid=$("#album-grid"), reset=$("#album-reset"), tools=$("#album-tools"), toggle=$("#album-toggle");
  if(!grid) return;
  const setTools=on=>{ tools.hidden=!on; toggle.setAttribute("aria-expanded",on); };
  setTools(["person","branch","decade"].some(k=>params.get(k)));
  toggle.onclick=()=>setTools(tools.hidden);
  const pill=$("#year-pill"), range=$("#year-range"), out=$("#year-out");
  let tiles=[], dragging=0;
  const draw=()=>{
    const {person:pid,branch:br,decade:dec,sort:so}=Object.fromEntries(ids.map(k=>[k,sel[k].value]));
    const items=(D.album||[]).filter(ph=>(!pid||(ph.people||[]).some(p=>p.id===pid))&&(!br||(ph.people||[]).some(p=>p.branch===br))&&(!dec||ph.decade===dec)).slice();
    /* an "AI Enhanced" copy always sits right after its original, whatever the order */
    const ai=ph=>/^AI Enhanced/.test(ph.caption), key=new Map(items.map(ph=>[ph,photoSortYear(ph)]));
    if(so!=="added"){ const dir=so==="newest"?-1:1; items.sort((a,b)=>{ const x=key.get(a),y=key.get(b); if(!x!==!y) return x?-1:1; return dir*((x||0)-(y||0))||dir*String(a.date).localeCompare(String(b.date))||a.sourceIndex-b.sourceIndex; }); }
    for(const c of items.filter(ai)){ const o=items.find(x=>!ai(x)&&c.id===x.id+"-ai-enhanced"); if(o){ items.splice(items.indexOf(c),1); items.splice(items.indexOf(o)+1,0,c); } }
    $("#album-count").textContent=items.length?`${items.length} photograph${items.length===1?"":"s"}, ${so==="newest"?"newest first":so==="added"?"just added first":"oldest first"}`:"No photographs match.";
    reset.hidden=!(pid||br||dec||so!=="oldest");
    const h=innerWidth<760?118:215; let undated=false;
    grid.innerHTML=items.length?items.map((ph,i)=>{ const r=(ph.width||4)/(ph.height||3), y=key.get(ph)||""; let head="";
      if(!y&&!undated&&so!=="added"){ undated=true; head=`<h2 class="wall-break">Date not known yet</h2>`; }
      return `${head}<button type="button" class="photo-open wall-ph" data-photo-index="${i}" data-y="${y}" style="flex:${r.toFixed(4)} 1 ${(r*h).toFixed(1)}px;max-width:${(r*h*(innerWidth<=860?2.3:1.6)).toFixed(1)}px" aria-label="Open photograph: ${esc(ph.alt)}"><img ${smallAttrs(ph.src)} alt="" loading="lazy" decoding="async" style="aspect-ratio:${r.toFixed(4)}">${ai(ph)?'<span class="wall-tag">AI Enhanced</span>':""}</button>`; }).join(""):emptyState("No photographs match those choices.");
    grid._items=items; bindPhotoLightbox(items);
    const usp=new URLSearchParams(); if(pid) usp.set("person",pid); if(br) usp.set("branch",br); if(dec) usp.set("decade",dec); if(so!=="oldest") usp.set("sort",so);
    const qs=usp.toString(), next="#/album"+(qs?"?"+qs:""); if(location.hash!==next) history.replaceState(null,"",next);
    tiles=$$(".wall-ph[data-y]",grid).filter(t=>t.dataset.y); const ys=tiles.map(t=>+t.dataset.y);
    pill.hidden=so!=="oldest"||new Set(ys).size<4; if(!pill.hidden){ range.min=ys[0]; range.max=ys[ys.length-1]; range.value=ys[0]; out.textContent=ys[0]; }
  };
  const onScroll=()=>{ if(pill.hidden||Date.now()-dragging<500) return; const t=tiles.find(t=>t.getBoundingClientRect().bottom>150); if(t){ range.value=t.dataset.y; out.textContent=t.dataset.y; } };
  range.oninput=()=>{ dragging=Date.now(); const t=tiles.find(t=>+t.dataset.y>=+range.value); out.textContent=t?t.dataset.y:range.value; if(t) window.scrollTo({top:t.getBoundingClientRect().top+scrollY-110,behavior:"instant"}); };
  window.addEventListener("scroll",onScroll,{passive:true}); _wallCleanup=()=>window.removeEventListener("scroll",onScroll);
  ids.forEach(k=>sel[k].addEventListener("change",draw));
  reset.onclick=()=>{ sel.person.value=sel.branch.value=sel.decade.value=""; sel.sort.value="oldest"; setTools(false); draw(); };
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
    
    <h2>Life story</h2>
    ${sections.join("")}
    ${p.moreNotes?`<details class="archival-notes"><summary>More notes</summary><div class="prose">${md(p.moreNotes)}</div></details>`:""}
  </section>`;
}

V.person=(id)=>{ const p=D.byId.get(decodeURIComponent(id||"")); if(!p) return `<h1>Person not found</h1>${emptyState('We could not find that relative. <a href="#/people">Browse everyone</a>.')}`; setTitle(p.name); stampVisit(p);
  const rel=toKids(p);
  const srcs=p.sourcesRaw.map(s=>{ const sid=typeof s==="object"?String(first(s,["id","ref"])||""):String(s); const S=D.srcById.get(sid)||D.srcById.get(sid.toLowerCase()); return S?`<li><a href="#/sources/${encodeURIComponent(S.id)}">${esc(S.id)}</a> · ${esc(S.title)}</li>`:`<li>${esc(typeof s==="object"?text(s):s)}</li>`; });
  const stories=D.stories.filter(s=>s.people.includes(p));
  const recs=D.records.filter(r=>(r.people||[]).includes(p.id)), lined=new Set((window.MFT.linesOf?window.MFT.linesOf(p):[]).map(x=>x.r.id)), pages=recs.filter(r=>!lined.has(r.id));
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
  if(p.parents.length&&p.parentConf) facts.push(["How sure we are of the parents",p.parentConf[0].toUpperCase()+p.parentConf.slice(1)]);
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
  const spouseFact=partners(p).map(([t,l])=>`<div class="vital-item spouse-line"><dt>${t}</dt><dd>${l.map(s=>plink(s)).join(", ")}</dd></div>`).join("");

  return `
  <nav class="breadcrumb" aria-label="Breadcrumb">
    <a href="#/people">← Everyone</a>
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
      <span class="eyebrow">1903</span>
      <h2>Michele Miori: The Journey to America, <em>1903</em></h2>
      <p>Follow his documented crossing aboard the SS La Bretagne from Le Havre to Ellis Island and onward to Victoria, Texas.</p>
      <span class="link-arrow">See the 1903 journey →</span>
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

  ${recs.length?`
  <section class="section section-rule">
    <h2>Records</h2>
    ${window.MFT.recLines?window.MFT.recLines(p):""}
    ${pages.length?`<div class="doc-wall doc-few">${pages.map(r=>`<a class="doc-card" href="#/records/${encodeURIComponent(r.id)}"><span class="doc-thumb"><img ${smallAttrs(r.pages[0].src)} alt="" loading="lazy" decoding="async" width="${r.pages[0].width}" height="${r.pages[0].height}"></span><span class="doc-name">${esc(r.title)}</span><small>${esc([fdate(r.date),r.place].filter(Boolean).join(" \u00b7 "))}</small></a>`).join("")}</div>`:""}
  </section>`:""}

  ${p.funFacts.length?`
  <aside class="marginalia">
    
    <h3>Notes</h3>
    <ul>${p.funFacts.map(f=>`<li>${esc(f)}</li>`).join("")}</ul>
  </aside>`:""}

  <section class="section section-rule">
    
    <h2>Family</h2>
    <div class="family-links">
      ${p.parents.length?fam("Parents",p.parents):`<div class="fam-group"><h3>Parents</h3><p class="muted small">Not yet identified in surviving records.</p></div>`}
      ${partners(p).map(([t,l])=>fam(t,l)).join("")}
      ${fam("Children",p.children)}
      ${fam("Brothers & Sisters",sibs)}
    </div>
  </section>

  ${p.parents.length?`
  <section class="section section-rule">
    
    <h2>Parents and Grandparents</h2>
    <div class="mini-ped">${miniPed(p)}</div>
  </section>`:""}

  ${evs.length?`
  <section class="section section-rule">
    
    <h2>Timeline</h2>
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
    
    <h2>Stories</h2>
    <div class="story-grid">
      ${stories.map(s=>`
      <article class="story-card">
        <h3><a href="#/stories/${encodeURIComponent(s.id)}">${esc(s.title)}</a></h3>
        <div class="prose"><p>${esc(s.summary||truncate(text(s.body),160))}</p></div>
        <a class="link-arrow" href="#/stories/${encodeURIComponent(s.id)}">Read the story →</a>
      </article>`).join("")}
    </div>
  </section>`:""}

  <section class="section section-rule">
    
    <h2>Sources</h2>
    ${srcs.length?`<ul class="small" style="padding-left:1.2rem;line-height:1.8">${srcs.join("")}</ul>`:'<p class="muted">No individual sources listed yet for this entry.</p>'}
    ${ext.length?`<p class="small">${ext.map(([k,v])=>/^https?:/.test(v)?`<a href="${esc(v)}" target="_blank" rel="noopener">${esc(k.replace(/_/g," "))}</a>`:`${esc(k.replace(/_/g," "))}: ${esc(v)}`).join(" · ")}</p>`:""}
  </section>

  <div class="person-actions">
    <a class="btn ghost" href="#/family/${encodeURIComponent(p.id)}">See ${esc(p.nickname||p.given||p.name.split(" ")[0])} in the Family Tree →</a>
    <a class="btn ghost" href="#/related?a=${encodeURIComponent(p.id)}">How are we related? →</a>
    <button type="button" class="btn ghost" data-print-page>Print this page</button>
  </div>`; };

const personPhotoItems=p=>orderedPhotos(p).map(ph=>{ if(isContext(ph)) return storyImageItem(ph); const al=(D.album||[]).find(x=>x.src===ph.src); return photoItem(ph, al&&al.people&&al.people.length?al.people:[p]); });
V.personAfter=()=>{
  const jump=$("#jump-cbs"), video=$("#sylvan-cbs");
  if(jump&&video) jump.onclick=()=>{
    video.scrollIntoView({block:"center"});
    video.focus({preventScroll:true});
    video.play().catch(()=>{ /* Native controls remain available. */ });
  };
  exhibitThumb($("[data-exhibit-img]")); const id=decodeURIComponent((location.hash.split("/")[2]||"").split("?")[0]||""); const p=D.byId.get(id); bindPhotoLightbox(p?personPhotoItems(p):[]); $$("[data-print-page]").forEach(b=>b.onclick=()=>window.print()); };
function miniPed(p){
  const heads=["Parents","Grandparents","Great-Grandparents"];
  const cols=[[p]];
  for(let i=0;i<3;i++) cols.push(cols[i].flatMap(x=>x?[x.father||null,x.mother||null]:[null,null]));
  return cols.slice(1).map((c,idx)=>`<div class="mini-col"><div class="mini-col-head">${heads[idx]}</div>${c.map(x=>x?plink(x,x.name):`<span class="unk">Unrecorded</span>`).join("")}</div>`).join("");
}
function truncate(t,n){ t=String(t||""); return t.length>n?t.slice(0,Math.max(0,t.lastIndexOf(" ",n))).replace(/[.,;:]+$/,"")+"...":t; }

/* ----- timeline ----- */
const faceDot=p=>{ const th=portraitOf(p), f=!th&&faceOf(p); return th?`<img class="face-dot" ${thumbAttrs(th)} alt="" loading="lazy" decoding="async">`:f?`<img class="face-dot" src="${esc(f)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">`:""; };
V.timeline=()=>{ setTitle("Timeline"); if(!D.events.length) return `<h1>Timeline</h1>${emptyState()}`;
 return `<header class="page-header"><h1>Family timeline</h1><p class="lede" id="tlSum" aria-live="polite"></p></header>
 <search class="toolbar tl-tools" aria-label="Filter the timeline">
   <div class="chips" id="tlb">${["all","miori","swindler","patterson","thomas"].map(b=>`<button type="button" data-b="${b}" class="${b==="all"?"on":""}" aria-pressed="${b==="all"}">${b==="all"?"Everyone":BR[b]}</button>`).join("")}</div>
   <select id="tlk" aria-label="Kind of moment">${[["all","Every kind"],["event","Big moments"],["birth","Births"],["marriage","Marriages"],["death","Deaths"]].map(([k,l])=>`<option value="${k}">${l}</option>`).join("")}</select>
   <input type="search" id="tlq" placeholder="Search the timeline" aria-label="Search the timeline">
 </search>
 <div class="tl" id="tl"></div>
 <nav class="pill era-pill" id="tlEra" aria-label="Jump to a century" hidden></nav>`; };
V.timelineAfter=()=>{ if(!$("#tl")) return; let b="all",k="all"; const draw=()=>{ const q=$("#tlq").value.toLowerCase(); let last=null; const out=[], eras=[];
  let n=0, y0=null, y1=null; for(const e of D.events){ if(b!=="all"&&e.branch!==b) continue; const kind=["birth","death","marriage"].includes(e.kind)?e.kind:"event"; if(k!=="all"&&kind!==k) continue; if(q&&!(e.year+" "+e.title+" "+(e.place||"")+" "+text(e.desc)).toLowerCase().includes(q)) continue;
    n++; y0=y0??e.year; y1=e.year; const newYear=e.year!==last; last=e.year; const era=Math.floor(e.year/100)*100; let id=""; if(!eras.includes(era)){ eras.push(era); id=` id="era-${era}"`; }
    const faces=(e.people||[]).slice(0,3).map(faceDot).join("");
    const dated=e.date&&!/^\d{4}$/.test(String(e.date).trim())?fdate(e.date):"";
    const plain=(e.kind==="birth"||e.kind==="death"||e.kind==="marriage")&&!e.desc;
    out.push(`<article class="tl-item${plain?" plain":""}"${id} style="--c:${BRCOL[e.branch]||BRCOL.other}">
      <div class="tl-year">${newYear?esc(e.year):""}</div>
      <div class="tl-body"><h3>${esc(e.title)}</h3>
        ${dated||e.place?`<p class="tl-when">${[dated,e.place].filter(Boolean).map(esc).join(" · ")}</p>`:""}
        ${e.desc?`<div class="tl-desc">${md(e.desc)}</div>`:""}
        ${(e.kind==="birth"||/\bborn\b/i.test(e.title))&&(e.people||[]).some(p=>CONF(p,"birth"))?`<p class="small conflict-flag">Records differ: ${esc(CONF((e.people||[]).find(p=>CONF(p,"birth")),"birth").values.map(v=>fdate(v.date)+" ("+v.sources.join(", ")+")").join(" or "))}</p>`:""}
        ${(e.people||[]).length||(e.confidence&&e.confidence!=="confirmed")?`<p class="tl-people">${(e.people||[]).map(p=>plink(p)).join(", ")} ${e.confidence&&e.confidence!=="confirmed"?badge(e.confidence):""}</p>`:""}
      </div>
      ${faces?`<div class="tl-faces" aria-hidden="true">${faces}</div>`:""}
    </article>`); }
  $("#tl").innerHTML=out.join("")||emptyState("Nothing on the timeline matches that.");
  const rail=$("#tlEra"); rail.hidden=eras.length<2; $("#tlSum").textContent=n?`${n} ${n===1?"moment":"moments"}${y0===y1?` in ${y0}`:` from ${y0} to ${y1}`}.`:"Nothing matches.";
  rail.innerHTML=eras.map(x=>`<button type="button" data-era="${x}">${x}s</button>`).join("");
  $$("[data-era]",rail).forEach(btn=>btn.onclick=()=>{ const el=document.getElementById("era-"+btn.dataset.era); if(el) window.scrollTo({top:el.getBoundingClientRect().top+scrollY-110,behavior:"smooth"}); }); };
  $$("#tlb button").forEach(x=>x.onclick=()=>{ b=x.dataset.b; $$("#tlb button").forEach(y=>{ y.classList.toggle("on",y===x); y.setAttribute("aria-pressed",y===x); }); draw(); });
  $("#tlk").onchange=e=>{ k=e.target.value; draw(); };
  $("#tlq").oninput=draw; draw(); };

/* ----- map ----- */
V.map=()=>{ setTitle("Map"); return `<h1 class="sr-only">Where we come from</h1><div id="map" role="region" aria-label="Map of family places"></div>
 <div class="pill map-pill" id="mapLegend" role="group" aria-label="Show or hide family lines">${["miori","swindler","patterson","thomas"].map(b=>`<button type="button" class="map-tog" data-layer="${b}" aria-pressed="true" title="Show or hide the ${BR[b]} line"><i class="dot-${b}"></i>${BR[b]}</button>`).join("")}<button type="button" class="map-tog" data-layer="route" aria-pressed="true" title="Show or hide Michele's 1903 route"><i style="background:${BRCOL.center}"></i>1903 route</button></div>
 <p class="map-now" id="mapNow" aria-live="off" hidden></p><div class="pill map-acts"><button type="button" id="mapPlay">Play the moves</button><button type="button" id="mapList">All places</button></div>`; };
V.mapAfter=(focus)=>{ if(typeof L==="undefined"){ $("#map").innerHTML=emptyState("The map library could not load."); return; } const groups=placeGroups(); const m=L.map("map",{worldCopyJump:true,zoomControl:false,zoomSnap:0.25,zoomDelta:0.5}).setView([38,-40],3); const narrow=()=>m.getSize().x<640; const fitMin=()=>{ const w=m.getSize().x; if(w>0) m.setMinZoom(Math.max(0,Math.log2(w/256))); }; fitMin(); m.on("resize",fitMin);
  fetch("assets/land-110m.geojson?v=849110c35f").then(r=>r.json()).then(g=>{ m.createPane("land"); m.getPane("land").style.zIndex=150; L.geoJSON(g,{pane:"land",interactive:false,style:{color:"#d8d1c0",weight:.6,fillColor:"#fbfaf6",fillOpacity:1}}).addTo(m); }).catch(()=>{});
  setTimeout(()=>m.invalidateSize(),60); setTimeout(()=>m.invalidateSize(),600); if("ResizeObserver" in window) new ResizeObserver(()=>m.invalidateSize()).observe($("#map"));
  L.tileLayer("https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}",{attribution:"Tiles &copy; Esri, HERE, Garmin, &copy; OpenStreetMap contributors · Land outline: Natural Earth",maxZoom:16,crossOrigin:true}).addTo(m);
  L.tileLayer("https://services.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}",{maxZoom:16,pane:"overlayPane",opacity:.8}).addTo(m);
  L.control.zoom({position:"bottomright"}).addTo(m);
  const mk={}; const bounds=[];
  const pinIcon=(gp,b)=>{ const n=gp.items.length, d=n>40?44:n>15?37:n>4?31:n>1?26:17; return L.divIcon({className:"",html:`<div class="pin" style="--c:${BRCOL[b]||BRCOL.other}">${n>1?n:""}</div>`,iconSize:[d,d],iconAnchor:[d/2,d/2]}); };
  const kidsRow=it=>it.p?`<a class="kin" href="#/person/${encodeURIComponent(it.p.id)}">${avatarHTML(it.p)}<span>${esc(it.p.name)}<small>${esc(it.lab)}${it.year?` ${it.year}`:""}</small></span></a>`:`<div class="kin"><span>${esc(it.lab)}<small>${it.year||""}</small></span></div>`;
  const showPlace=(gp,fly)=>{ const items=gp.items.slice().sort((a,c)=>(a.year||0)-(c.year||0));
    Panel.open(`<h1>${esc(gp.name)}</h1><p class="sub">${items.length} ${items.length===1?"moment":"moments"} in our records</p>${gp.note?`<p class="panel-note">${esc(gp.note)}</p>`:""}<div class="kin-list">${items.map(kidsRow).join("")}</div>`,{label:gp.name});
    if(fly){ const z=Math.max(m.getZoom(),6), s=m.getSize(), pt=m.project([gp.lat,gp.lng],z); pt.x+=s.x<760?0:230; pt.y+=s.x<760?s.y*.33:0; m.setView(m.unproject(pt,z),z,{animate:true}); } };
  for(const gp of groups){ const b=Object.entries(gp.branches).sort((a,c)=>c[1]-a[1])[0]?.[0]||"other";
    mk[gp.name]=L.marker([gp.lat,gp.lng],{icon:pinIcon(gp,b),title:gp.name,alt:`${gp.name}, ${gp.items.length}`}).addTo(m).on("click",()=>{ showPlace(gp,false); if(m.getSize().x<760){ const c=m.latLngToContainerPoint([gp.lat,gp.lng]), s=m.getSize(); m.panBy([c.x-s.x/2,c.y-s.y*.19]); } else { const c=m.latLngToContainerPoint([gp.lat,gp.lng]), edge=m.getSize().x-520; if(c.x>edge) m.panBy([c.x-edge+60,0]); } }); bounds.push([gp.lat,gp.lng]); }
  const lines=[]; for(const p of D.people){ const a=geocode(p.birth.place),b=geocode(p.death.place); if(a&&b&&a.name!==b.name) lines.push({a,b,p}); }
  const layer=L.layerGroup().addTo(m); for(const l of lines) l.pl=L.polyline(curve(l.a,l.b),{color:BRCOL[l.p.branch]||BRCOL.other,weight:1.8,opacity:.55,dashArray:"4 6"}).addTo(layer).bindTooltip(`${l.p.name}: ${l.a.name} to ${l.b.name}`);
  const routeLayer=L.layerGroup().addTo(m);
  if(D.route&&D.route.order){ const pts=D.route.order.map(id=>D.places.find(x=>x.id===id)).filter(x=>x&&x.lat!=null).map(x=>[+x.lat,+(x.lng??x.lon)]); if(pts.length>1){ const seg=[]; for(let i=1;i<pts.length;i++) seg.push(...curve({lat:pts[i-1][0],lng:pts[i-1][1]},{lat:pts[i][0],lng:pts[i][1]})); L.polyline(seg,{color:BRCOL.center,weight:2.8,opacity:.9}).addTo(routeLayer).bindTooltip("Michele Miori's 1903 route. The ocean crossing, Le Havre to New York, is documented; the overland leg to Le Havre is a reconstruction. Click to open the exhibit.").on("click",()=>location.href="michele-1903/"); } }
  if(bounds.length>1) m.fitBounds(bounds,{paddingTopLeft:[narrow()?14:50,90],paddingBottomRight:[narrow()?14:50,90]}); else if(bounds.length) m.setView(bounds[0],6);
  /* layer toggles: each family line and Michele's route can be shown or hidden; the choice is remembered on this device */
  const TOG=["miori","swindler","patterson","thomas"]; let vis={}; try{ vis=JSON.parse(localStorage.getItem("mapLayers")||"{}")||{}; }catch(e){ vis={}; }
  const isOn=k=>vis[k]!==false; const brOn=b=>!TOG.includes(b)||isOn(b);
  const gpByName=new Map(groups.map(g=>[g.name,g]));
  let timer=null;
  const applyLayers=()=>{ for(const [name,k] of Object.entries(mk)){ const gp=gpByName.get(name); const own=Object.entries(gp.branches).filter(([b])=>TOG.includes(b)); const shown=own.length?own.some(([b])=>isOn(b)):(/^(route|ship)$/.test(gp.group||"")?isOn("route"):true);
      if(shown){ const top=own.filter(([b])=>isOn(b)).sort((a,c)=>c[1]-a[1])[0]?.[0]||Object.entries(gp.branches).sort((a,c)=>c[1]-a[1])[0]?.[0]||"other"; k.setIcon(pinIcon(gp,top)); if(!m.hasLayer(k)) k.addTo(m); } else if(m.hasLayer(k)) m.removeLayer(k); }
    clearInterval(timer); $("#mapNow").hidden=true; layer.clearLayers(); for(const l of lines) if(brOn(l.p.branch)) l.pl.addTo(layer);
    if(isOn("route")){ if(!m.hasLayer(routeLayer)) routeLayer.addTo(m); } else m.removeLayer(routeLayer);
    $$("#mapLegend .map-tog").forEach(b=>{ const on=isOn(b.dataset.layer); b.classList.toggle("off",!on); b.setAttribute("aria-pressed",on?"true":"false"); }); };
  $$("#mapLegend .map-tog").forEach(b=>b.onclick=()=>{ vis[b.dataset.layer]=!isOn(b.dataset.layer); try{ localStorage.setItem("mapLayers",JSON.stringify(vis)); }catch(e){} applyLayers(); });
  applyLayers();
  $("#mapPlay").onclick=()=>{ Panel.close(); const now=$("#mapNow"); clearInterval(timer); layer.clearLayers(); const ls=lines.filter(l=>brOn(l.p.branch)).slice().sort((x,y)=>(x.p.birth.year||0)-(y.p.birth.year||0)); let i=0;
    const step=()=>{ if(!document.getElementById("map")) return; if(i>=ls.length){ now.hidden=true; return; } const l=ls[i++]; now.hidden=false; now.innerHTML=`<b>${esc(l.p.name)}</b>${l.p.birth.year&&!l.p.living?`, born ${l.p.birth.year}`:""}<small>${esc(l.a.name)} to ${esc(l.b.name)}</small>`; const pts=curve(l.a,l.b); const pl=L.polyline([pts[0]],{color:BRCOL[l.p.branch]||BRCOL.other,weight:2.8,opacity:.92}).addTo(layer).bindTooltip(`${l.p.name}${l.p.birth.year?" ("+l.p.birth.year+")":""}: ${l.a.name} to ${l.b.name}`); let j=1; timer=setInterval(()=>{ if(j>=pts.length){ clearInterval(timer); step(); return;} pl.addLatLng(pts[j++]); },22); }; step(); };
  $("#mapList").onclick=()=>{ Panel.open(`<h1>All places</h1><p class="sub">${groups.length} places named in our records</p><div class="kin-list">${groups.slice().sort((a,b)=>b.items.length-a.items.length).map(gp=>`<button type="button" class="place-row" data-pl="${esc(gp.name)}"><span class="place-row-name">${esc(gp.name)}</span><span class="place-row-count">${gp.items.length}</span></button>`).join("")}</div>`,{label:"All places"});
    $$("#panel [data-pl]").forEach(b=>b.onclick=()=>{ const gp=gpByName.get(b.dataset.pl), k=mk[gp.name]; if(!m.hasLayer(k)){ for(const br of Object.keys(gp.branches)) if(TOG.includes(br)) vis[br]=true; try{ localStorage.setItem("mapLayers",JSON.stringify(vis)); }catch(e){} applyLayers(); } showPlace(gp,true); }); };
  if(focus){ const gp=gpByName.get(decodeURIComponent(focus)); if(gp) setTimeout(()=>showPlace(gp,true),300); } };
function curve(a,b){ const pts=[]; const mx=(a.lat+b.lat)/2+Math.abs(a.lng-b.lng)*0.12, my=(a.lng+b.lng)/2; for(let i=0;i<=40;i++){ const t=i/40; pts.push([(1-t)*(1-t)*a.lat+2*(1-t)*t*mx+t*t*b.lat,(1-t)*(1-t)*a.lng+2*(1-t)*t*my+t*t*b.lng]); } return pts; }

/* ----- stories ----- */
const STORY_ALIAS={"grandpa-baptized-dad":"louis-baptizes-steven","people-our-families-enslaved":"slavery"};
V.stories=(id)=>{ setTitle("Family Stories"); if(!D.stories.length) return `<h1>Family Stories</h1>${emptyState()}`;
 if(id){ const raw=decodeURIComponent(id); const sid=STORY_ALIAS[raw]||raw;
  if(sid!==raw&&location.hash!=="#/stories/"+encodeURIComponent(sid)) history.replaceState(null,"","#/stories/"+encodeURIComponent(sid));
  const s=D.stories.find(x=>x.id===sid); if(s){ setTitle(s.title); return storyEssayHTML(s); } }
 return `<header class="page-header"><h1>Stories</h1><p class="lede">Stories about the people on the tree, each with its sources and how sure we are.</p></header>
  <search class="toolbar" aria-label="Filter stories"><div class="chips" id="stb">${["all","miori","swindler","patterson","thomas"].map(b=>`<button type="button" data-b="${b}" class="${b==="all"?"on":""}">${b==="all"?"Everyone":BR[b]}</button>`).join("")}</div>${surpriseLink()}</search>
  <div class="doc-wall" id="stl"></div>`; };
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
  if($(".story-fig")){ const sid=decodeURIComponent((location.hash.split("/")[2]||"").split("?")[0]||""); const s=D.stories.find(x=>x.id===sid); if(s) bindPhotoLightbox(s.images.map(storyImageItem)); }
  if($("#essayProg")) bindReadingProgress();
  $$("[data-print-page]").forEach(b=>b.onclick=()=>window.print());
  if(!$("#stl")) return;
  const draw=b=>{ $("#stl").innerHTML=D.stories.filter(s=>b==="all"||s.branch===b||s.people.some(p=>p.branch===b)).map(s=>`<div class="doc-cell">${storyCardHTML(s)}</div>`).join("")||emptyState("No stories recorded for this line yet."); };
  $$("#stb button").forEach(x=>x.onclick=()=>{ $$("#stb button").forEach(y=>y.classList.toggle("on",y===x)); draw(x.dataset.b); }); draw("all"); };
function storyCardHTML(s){
  const ph=(s.images&&s.images[0])||null, br=s.branch||s.people[0]?.branch||"other";
  const blurb=s.summary||truncate(text(s.body).replace(/\s*\((?:[SC]\d{1,3}(?:,\s*)?)+\)[;,]?/g,"").replace(/[*#>\[\]]/g,"").split(/\n/)[0],150);
  return `<a class="doc-card story-tile" href="#/stories/${encodeURIComponent(s.id)}">${ph?`<span class="doc-thumb"><img ${smallAttrs(ph.src)} alt="" loading="lazy" decoding="async" style="aspect-ratio:${ph.width||4}/${ph.height||3}"></span>`:""}
    <span class="doc-name">${esc(s.title)}</span><span class="tile-blurb">${esc(blurb)}</span><small>${s.allLines?"":`<i class="branch-dot dot-${br}"></i>`}${esc(s.allLines?"All four lines":BR[br]||"Family")}${s.confidence&&s.confidence!=="confirmed"?` ${badge(s.confidence)}`:""}</small></a>`;
}
/* a story marked side "all" belongs to every line on the tree */
const storyLines=(s,br)=>s.allLines?"All four family lines":(BR[br]||"Family")+" line";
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
    <nav class="breadcrumb" aria-label="Breadcrumb"><a href="#/stories">← All stories</a></nav>
    <header class="essay-header">
      <div class="story-card-kicker">${s.allLines?"":`<i class="branch-dot dot-${br}"></i>`}<span>${esc(storyLines(s,br))}</span>${s.year?`<span>· ${esc(s.year)}</span>`:""} ${badge(s.confidence)}</div>
      <h1>${esc(s.title)}</h1>
      <div class="essay-meta-line">${mins} min read${s.images&&s.images.length?` · ${s.images.length} ${s.images.length===1?"photo":"photos"}`:""}${srcl.length?` · ${srcl.length} ${srcl.length===1?"source":"sources"} cited`:""}</div>
    </header>
    ${s.image?`<img src="${esc(s.image)}" alt="" loading="lazy" style="margin:0 0 1.75rem;border:1px solid var(--line)">`:""}
    ${s.id==="sylvan-vampire"?broadcastReference()+tapsPhotograph():""}
    ${storyLead(s)?storyFigHTML(s.images[0],0," lead"):""}
    <div class="prose">${storyBodyHTML(s)}</div>
    ${storyGalleryHTML(s)}
    ${s.quote&&s.quote.text?`<blockquote class="quote">"${esc(s.quote.text)}"${s.quote.cite?`<cite>${md(s.quote.cite).replace(/^<p>|<\/p>\s*$/g,"")}</cite>`:""}</blockquote>`:""}
    <div class="essay-actions">
      ${s.link?`<a class="btn" href="${esc(s.link)}">${/michele/.test(s.link)?"See the 1903 journey":"Read more"} →</a>`:""}
      <button type="button" class="btn ghost" data-print-page>Print this story</button>
    </div>
    <footer class="essay-footer">
      ${s.people.length?`<p><b>Relatives mentioned:</b> ${s.people.map(p=>plink(p)).join(", ")}</p>`:""}
      ${srcl.length?`<p><b>Sources cited:</b> ${srcl.join(", ")}</p>`:""}
      ${(prevS||nextS)?`<nav class="essay-nav" aria-label="More family stories">${prevS?`<a class="prev" href="#/stories/${encodeURIComponent(prevS.id)}"><small>← Previous story</small><b>${esc(prevS.title)}</b></a>`:`<span></span>`}${nextS?`<a class="next" href="#/stories/${encodeURIComponent(nextS.id)}"><small>Next story →</small><b>${esc(nextS.title)}</b></a>`:""}</nav>`:""}
    </footer>
  </article>`;
}

/* ----- related ----- */
V.related=()=>{ setTitle("How are we related?"); if(D.people.length<2) return `<h1>Kinship</h1>${emptyState()}`;
  const opts=D.people.slice().sort((a,b)=>a.name.localeCompare(b.name)).map(p=>`<option value="${esc(p.id)}">${esc(p.name)}${p.birth.year?` (${p.birth.year})`:""}</option>`).join("");
  return `<header class="page-header"><h1>How are we related?</h1><p class="lede">Pick any two people to see how they connect.</p></header>
  <div class="kinship-panel">
    <div class="rel-pick">
      <label>First person<select id="ra">${opts}</select></label>
      <button type="button" class="btn ghost" id="rswap" aria-label="Swap the two people">⇄ Swap</button>
      <label>Second person<select id="rb">${opts}</select></label>
    </div>
    <div class="rel-result" id="rres" aria-live="polite"></div>
  </div>
  <section class="section"><h2>What the words mean</h2>
    <div class="glossary-grid">
      <div class="glossary-item"><h3>Great-grandparents</h3><p>A grandparent's parents. Add one "great" for each generation further back; a 2x-great-grandfather is a grandparent's grandfather.</p></div>
      <div class="glossary-item"><h3>First cousins</h3><p>Relatives who share grandparents. Their parents are brothers or sisters.</p></div>
      <div class="glossary-item"><h3>Second and third cousins</h3><p>Second cousins share great-grandparents; third cousins share 2x-great-grandparents, and so forth.</p></div>
      <div class="glossary-item"><h3>"Once removed"</h3><p>"Removed" counts generations apart. A parent's first cousin is your first cousin once removed.</p></div>
      <div class="glossary-item"><h3>Grandaunts and granduncles</h3><p>The brothers and sisters of a grandparent, often called great-aunts and great-uncles in family conversation.</p></div>
      <div class="glossary-item"><h3>In-laws</h3><p>Relatives joined through marriage rather than blood descent, such as an aunt's husband or a brother's wife.</p></div>
    </div>
  </section>`; };
V.relatedAfter=(q)=>{ const params=new URLSearchParams(q||""); const a=$("#ra"),b=$("#rb"); if(!a) return;
  const mich=D.people.find(p=>/michele/i.test(p.name)&&/miori/i.test(p.name)); const has=v=>v&&D.byId.has(v);
  a.value=has(params.get("a"))?params.get("a"):(D.kids[0]?.id||D.people[0].id);
  b.value=has(params.get("b"))?params.get("b"):(params.get("a")?(D.kids[0]?.id||D.people[1].id):(mich?.id||D.people[1].id));
  if(a.value===b.value) b.value=(D.kids[1]||D.people.find(p=>p.id!==a.value)).id;
  const go=()=>{ const A=D.byId.get(a.value),B=D.byId.get(b.value); const r=relate(A,B);
   $("#rres").innerHTML=r?`<p class="muted" style="margin-bottom:.1rem">${esc(A.name)} is ${esc(B.given)}'s</p><div class="big">${esc(r.label)}</div><div class="path">${r.path.map((p,i)=>`${i?'<span class="arrow" aria-hidden="true">→</span>':""}${plink(p)}`).join("")}</div>${r.da>0&&r.db>0?`<p class="muted small" style="margin-top:.75rem">Closest shared ancestor: <strong>${esc(r.path[r.da].name)}</strong> (${r.da} generation${r.da>1?"s":""} above ${esc(A.given)}, ${r.db} above ${esc(B.given)}).</p>`:""}`:(()=>{ const t=[stevenOf(),emmalieOf(),D.kids[0]].find(x=>{ if(!x) return false; const m=ancestorsOf(x); return m.has(A.id)&&m.has(B.id); }); return t?`<p class="muted" style="margin-bottom:.1rem">${esc(A.name)} and ${esc(B.name)}</p><div class="big">both ancestors of ${esc(t.given)}</div><p class="muted">They come from different sides of the family.</p>`:`<p class="muted">We have not found a link between these two people yet.</p>`; })(); };
  a.onchange=b.onchange=go; $("#rswap").onclick=()=>{ const t=a.value; a.value=b.value; b.value=t; go(); }; go(); };

/* ----- play ----- */
function stampVisit(p){ const s=store.get("passport",{}); for(const k of ["birth","death","burial"]){ const g=geocode(p[k].place); if(g) s[g.name]=true; } store.set("passport",s); }
V.play=()=>{ setTitle("Quiz and passport"); return `<header class="page-header"><h1>Quiz and passport</h1><p class="lede">Guess who said it, then collect a stamp for every place as you read about people.</p></header>
 <section class="section parlour-box"><h2 style="text-align:center">Who am I?</h2><div class="quiz" id="quiz"></div></section>
 <section class="section parlour-box"><h2>Passport</h2><p class="muted">Read about someone to collect a stamp for the places they were born and buried.</p><div class="passport" id="pass"></div></section>`; };
V.playAfter=()=>{
  const all=placeGroups().map(g=>g.name); const got=store.get("passport",{});
  $("#pass").innerHTML=all.length?`<p class="score" style="grid-column:1/-1;margin:0 0 .5rem">${all.filter(n=>got[n]).length} of ${all.length} stamps collected</p>`+all.map(n=>`<div class="stamp ${got[n]?"got":""}"><div><b>${got[n]?"Visited":"Not yet"}</b>${esc(n)}</div></div>`).join(""):emptyState();
  let score=store.get("score",0); const pool=D.people.filter(p=>p.birth.year&&!D.kids.includes(p));
  const ask=()=>{ if(pool.length<3){ $("#quiz").innerHTML=emptyState("More biographical details are needed before the quiz can begin."); return; } const p=pool[Math.floor(Math.random()*pool.length)];
    const clues=[p.birth.place?`I was born in ${p.birth.place} in ${p.birth.year}.`:`I was born in ${p.birth.year}.`]; if(p.occupation) clues.push(`My occupation: ${p.occupation}.`); else if(p.death.place&&p.death.place!==p.birth.place) clues.push(`I died in ${p.death.place}.`);
    const opts=[p,...pool.filter(x=>x!==p).sort(()=>Math.random()-.5).slice(0,2)].sort(()=>Math.random()-.5);
    $("#quiz").innerHTML=`<p class="score">Correct answers: ${score}</p><p class="q">"${esc(clues.join(" "))}"</p><div class="opts">${opts.map(o=>`<button type="button" data-id="${esc(o.id)}">${esc(o.name)}</button>`).join("")}</div><p id="qr" aria-live="polite" style="margin-top:1rem"></p>`;
    $$("#quiz .opts button").forEach(b=>b.onclick=()=>{ const ok=b.dataset.id===p.id; $$("#quiz .opts button").forEach(x=>{ x.disabled=true; if(x.dataset.id===p.id) x.classList.add("right"); else if(x===b) x.classList.add("wrong"); }); if(ok){ score++; store.set("score",score); }
      $("#qr").innerHTML=`${ok?"Correct.":"Not quite."} That was ${plink(p)}. <button type="button" class="btn ghost" id="qn" style="margin-left:.6rem;padding:.38rem .85rem">Next Riddle</button>`; $("#qn").onclick=ask; }); };
  ask(); };

/* ----- sources ----- */
/* a bare web address in a source becomes a short link that names the site */
const SITES={"familysearch.org":"FamilySearch","findagrave.com":"Find a Grave","wikitree.com":"WikiTree","archive.org":"Internet Archive","web.archive.org":"Internet Archive","tshaonline.org":"Handbook of Texas","commons.wikimedia.org":"Wikimedia Commons"};
const shortLinks=h=>h.replace(/(<a [^>]*>)https?:\/\/([^\/<]+)[^<]*<\/a>/g,(m,a,host)=>{ const k=host.replace(/^www\./,""); return `${a}${SITES[k]||k} ↗</a>`; }).replace(/(↗<\/a>)\s*[;,]\s*(?=<a )/g,"$1 · ");
V.sources=()=>{ setTitle("Sources"); if(!D.sources.length) return `<h1>Sources</h1>${emptyState()}`;
 return `<header class="page-header"><h1>Sources</h1><p class="lede">${D.sources.length} records, censuses, ship lists, obituaries, family trees and photos behind what this site says.</p></header>
  <search class="toolbar" aria-label="Filter sources"><input type="search" id="sq" placeholder="Search the sources" aria-label="Filter sources" style="width:min(440px,100%)"></search>
  <div id="sl" class="sources-ledger"></div>`; };
V.sourcesAfter=(id)=>{ if(!$("#sl")) return; const targetId=id?decodeURIComponent(id).toLowerCase():""; const draw=()=>{ const q=$("#sq").value.toLowerCase(); $("#sl").innerHTML=D.sources.filter(s=>!q||[s.id,s.title,s.repo,s.type,text(s.notes)].join(" ").toLowerCase().includes(q)).map(s=>{ const who=D.people.filter(p=>p.sourcesRaw.some(x=>String(typeof x==="object"?x.id:x)===s.id)); const hi=targetId&&s.id.toLowerCase()===targetId?" highlighted":"";
   return `<div class="src${hi}" id="src-${esc(s.id)}"><code>${esc(s.id)}</code><div class="src-body"><div><b>${s.url?`<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.title)}</a>`:esc(s.title)}</b>${s.type?` <span class="chip" style="margin-left:.4rem">${esc(s.type)}</span>`:""}</div><div class="small muted">${esc([s.repo,s.date,s.accessed?"accessed "+s.accessed:""].filter(Boolean).join(" · "))}</div>${s.notes?`<div class="small">${shortLinks(md(s.notes))}</div>`:""}${who.length?`<div class="small muted">Cited for: ${who.map(p=>plink(p)).join(", ")}</div>`:""}</div></div>`; }).join("")||emptyState("No sources match that filter."); };
  $("#sq").oninput=draw; draw(); if(id){ const scrollSrc=()=>{ const el=document.getElementById("src-"+decodeURIComponent(id))||$(".src.highlighted"); if(el) el.scrollIntoView({block:"center",behavior:"instant"}); }; requestAnimationFrame(scrollSrc); setTimeout(scrollSrc,150); if(document.fonts&&document.fonts.ready) document.fonts.ready.then(scrollSrc); } };

/* ---------- side panel (fan chart, map, records): slides in from the right, up from the bottom on phones ---------- */
const avatarHTML=(p,cls="",label="")=>{ const th=portraitOf(p), f=!th&&faceOf(p); const ini=(label||p.name).replace(/"[^"]*"|\([^)]*\)/g,"").split(/\s+/).filter(w=>w&&!/^(rev|dr|jr|sr|ii|iii|iv)\.?$/i.test(w)); const it=esc((ini[0]||"?")[0]+(ini.length>1?ini[ini.length-1][0]:""));
  return `<span class="avatar b-${p.branch||"other"} ${cls}" aria-hidden="true">${th?`<img ${thumbAttrs(th)} alt="" decoding="async">`:f?`<img src="${esc(f)}" alt="" decoding="async" onerror="this.replaceWith('${it}')">`:it}</span>`; };
const Panel={ onclose:null, isOpen:()=>$("#panel").classList.contains("open"),
  open(html,{label="Details",onclose=null}={}){ const el=$("#panel"); this.onclose=onclose; $("#panel-body").innerHTML=html; $("#panel-body").scrollTop=0; el.setAttribute("aria-label",label); el.classList.add("open"); document.body.classList.add("panel-open"); },
  close(silent){ const el=$("#panel"); if(!el.classList.contains("open")) return; el.classList.remove("open"); document.body.classList.remove("panel-open"); const f=this.onclose; this.onclose=null; if(f&&!silent) f(); } };
$("#panel-close").onclick=()=>Panel.close();
{ /* on phones the panel can be pulled down by its handle */
  const el=$("#panel"), grip=$("#panel-grip"); let y0=null; grip.addEventListener("pointerdown",e=>{ y0=e.clientY; grip.setPointerCapture(e.pointerId); el.style.transition="none"; });
  grip.addEventListener("pointermove",e=>{ if(y0!==null) el.style.transform=`translateY(${Math.max(0,e.clientY-y0)}px)`; });
  const end=e=>{ if(y0===null) return; const d=e.clientY-y0; y0=null; el.style.transition=el.style.transform=""; if(d>90) Panel.close(); }; grip.addEventListener("pointerup",end); grip.addEventListener("pointercancel",end); }

/* ---------- router ---------- */
function closeNav(){ $("#more-menu").hidden=true; $("#more").setAttribute("aria-expanded","false"); }
let _view="";
function route(){
  if(!_ready){ $("#main").innerHTML='<div class="loading">Opening the family tree...</div>'; return; }
  if(_progCleanup){ _progCleanup(); _progCleanup=null; }
  const h=location.hash.replace(/^#\/?/,"");
  const [path,query]=h.split("?");
  const [view,arg]=path.split("/");
  const name=({"":"home",discover:"discover",tree:"tree",people:"people",person:"person",album:"album",timeline:"timeline",map:"map",stories:"stories",related:"related",play:"play",sources:"sources",family:"family",records:"records"})[view]||"home";
  /* moving between people on the fan chart keeps the chart in place */
  if(name===_view&&V[name+"Update"]&&V[name+"Update"](arg)){ closeSearch(); closeNav(); return; }
  if(_wallCleanup){ _wallCleanup(); _wallCleanup=null; }
  Panel.close(true); _view=name;
  const full=name==="tree"||name==="family"||name==="map"||(name==="records"&&!!arg);
  document.body.classList.toggle("full",full); document.body.dataset.view=name;
  if(typeof closePhotoLb==="function") closePhotoLb();
  closeSearch();
  closeNav();
  const a=(name==="people"||name==="related"||name==="album")?query:arg;
  const main=$("#main");
  main.innerHTML=V[name](a);
  $("#tip").hidden=true;
  const tab="#/"+(view==="person"?"people":view==="family"?"tree":view); $$(".nav a").forEach(x=>{ const on=view!==""&&x.getAttribute("href")===tab; x.classList.toggle("active",on); if(on) x.setAttribute("aria-current","page"); else x.removeAttribute("aria-current"); }); $("#more").classList.toggle("active",!!$(innerWidth>860?"#more-menu a.active:not(.slim)":"#more-menu a.active"));
  if(!(name==="sources"&&arg)) window.scrollTo({top:0,left:0,behavior:"instant"});
  const after=V[name+"After"];
  if(after) try{ after(a); }catch(e){ console.warn(e); }
  main.focus({preventScroll:true});
}

let _lbReturn=null, _lbItems=[], _lbIndex=0, _lbReset=()=>{};
function lbFocusables(){
  const lb=$("#photo-lb"); if(!lb||lb.hidden) return [];
  return $$("button, a[href]", lb).filter(el=>!el.hidden && !el.disabled && el.getAttribute("aria-hidden")!=="true");
}
function closePhotoLb(){
  const lb=$("#photo-lb"); if(!lb||lb.hidden) return;
  lb.hidden=true; if(history.state&&history.state.photo) history.back();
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
  _lbReset(); img.alt=ph.alt||"";
  /* the small copy the wall already loaded shows at once, at the full size, until the real picture is here */
  const small=$$(".wall-ph img").find(x=>x.dataset.full===(ph.preview||ph.src)&&x.complete&&x.naturalWidth)||(ph.preview&&ph.preview!==ph.src&&$$(".story-fig img").find(x=>x.getAttribute("src")===ph.preview&&x.complete&&x.naturalWidth)), full=new Image(); full.src=ph.src;
  const size=on=>{ img.style.width=on&&ph.width?ph.width+"px":""; img.style.height=on&&ph.height?ph.height+"px":""; }; size(false);
  if(small&&!full.complete){ const swap=()=>{ if(_lbItems[_lbIndex]===ph&&!lb.hidden){ size(false); img.src=ph.src; } }; size(true); img.src=small.currentSrc||small.src; full.onload=swap; full.onerror=swap; } else img.src=ph.src;
  for(const d of [1,-1]){ const nx=items[(i+d+items.length)%items.length]; if(nx&&nx!==ph) new Image().src=nx.src; }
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
  if(lb.hidden) history.pushState({photo:1},"",location.href); /* so the Back button closes the photo, not the page */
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
  lb.addEventListener("click",e=>{ if(e.target===lb) closePhotoLb(); });
  /* drag down to close, swipe sideways to move on; wheel, pinch or double tap to look closer */
  const stage=$(".photo-lb-stage",lb), img=$("#photo-lb-img"), pts=new Map(); let z={k:1,x:0,y:0}, from=null, last=null, tap=0, moved=false;
  const put=()=>{ img.style.transform=`translate(${z.x}px,${z.y}px) scale(${z.k})`; stage.classList.toggle("zoomed",z.k>1); };
  _lbReset=()=>{ z={k:1,x:0,y:0}; pts.clear(); from=last=null; img.style.transition=""; put(); };
  const zoomAt=(k,cx,cy)=>{ const r=img.getBoundingClientRect(), k2=Math.min(6,Math.max(1,k)), f=k2/z.k; z.x+=(cx-(r.left+r.width/2))*(1-f); z.y+=(cy-(r.top+r.height/2))*(1-f); z.k=k2; if(k2===1) z.x=z.y=0; put(); };
  img.draggable=false;
  stage.addEventListener("pointerdown",e=>{ if(e.button) return; stage.setPointerCapture(e.pointerId); pts.set(e.pointerId,e); if(pts.size===1){ from=e; moved=false; } last=null; img.style.transition="none"; });
  stage.addEventListener("pointermove",e=>{ const o=pts.get(e.pointerId); if(!o) return; pts.set(e.pointerId,e);
    if(pts.size===2){ const [a,b]=[...pts.values()], d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY), cx=(a.clientX+b.clientX)/2, cy=(a.clientY+b.clientY)/2; if(last){ z.x+=cx-last.cx; z.y+=cy-last.cy; zoomAt(z.k*d/last.d,cx,cy); } last={d,cx,cy}; from=null; moved=true; return; }
    if(!from) return; const dx=e.clientX-from.clientX, dy=e.clientY-from.clientY; if(Math.hypot(dx,dy)>6) moved=true;
    if(z.k>1){ z.x+=e.clientX-o.clientX; z.y+=e.clientY-o.clientY; put(); }
    else if(moved){ const down=Math.max(0,dy); img.style.transform=Math.abs(dx)>Math.abs(dy)?`translateX(${dx}px)`:`translateY(${down}px) scale(${1-down/1600})`; } });
  const up=e=>{ if(!pts.delete(e.pointerId)) return; img.style.transition=""; last=null; const f=from; from=null; if(!f||e.type==="pointercancel"){ if(z.k===1) put(); return; }
    const dx=e.clientX-f.clientX, dy=e.clientY-f.clientY;
    if(!moved){ const now=Date.now(); if(e.target!==img&&z.k===1&&!img.contains(document.elementFromPoint(e.clientX,e.clientY))) return closePhotoLb(); if(now-tap<320){ zoomAt(z.k>1?1:2.6,e.clientX,e.clientY); tap=0; } else tap=now; return; }
    if(z.k>1) return;
    if(dy>110&&dy>Math.abs(dx)) closePhotoLb(); else if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)&&_lbItems.length>1) showPhotoLb(_lbIndex+(dx<0?1:-1)); else put(); };
  stage.addEventListener("pointerup",up); stage.addEventListener("pointercancel",up);
  stage.addEventListener("wheel",e=>{ e.preventDefault(); zoomAt(z.k*Math.exp(-e.deltaY*(e.ctrlKey?.012:.0025)),e.clientX,e.clientY); },{passive:false});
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
  if(e.key==="Escape"&&!$("#more-menu").hidden){ closeNav(); $("#more").focus(); return; }
  const pop=$(".key-box:not([hidden])"); if(e.key==="Escape"&&s.hidden&&pop){ const t=$(`[aria-controls="${pop.id}"]`); t.click(); t.focus(); return; }
  if(e.key==="Escape"&&s.hidden&&Panel.isOpen()){ Panel.close(); return; }
  if(e.key==="/"&&s.hidden&&!/input|select|textarea/i.test(document.activeElement.tagName)){ e.preventDefault(); openSearch(); }
  else if(e.key==="Escape"&&!s.hidden) closeSearch();
  else if(!s.hidden&&(e.key==="ArrowDown"||e.key==="ArrowUp"||e.key==="Enter")){ const l=$$("#searchResults a"); if(!l.length) return; let i=l.findIndex(a=>a.classList.contains("sel")); if(e.key==="Enter"){ if(l[i]){ e.preventDefault(); location.href=l[i].href; closeSearch(); } return; } e.preventDefault(); l[i]?.classList.remove("sel"); i=(i+(e.key==="ArrowDown"?1:-1)+l.length)%l.length; l[i].classList.add("sel"); l[i].scrollIntoView({block:"nearest"}); }
});
$("#openSearch").onclick=openSearch;
if($("#closeSearchBtn")) $("#closeSearchBtn").onclick=closeSearch;
$("#search").addEventListener("click",e=>{ if(e.target.id==="search"||e.target.closest("#searchResults a")) closeSearch(); });
$("#searchInput").addEventListener("input",e=>renderSearch(e.target.value));
$("#more").onclick=()=>{ const on=$("#more-menu").hidden; $("#more-menu").hidden=!on; $("#more").setAttribute("aria-expanded",on); };
document.addEventListener("click",e=>{ if(!e.target.closest("#nav")) closeNav(); });
window.addEventListener("hashchange",route); window.addEventListener("popstate",()=>{ if(!(history.state&&history.state.photo)) closePhotoLb(); });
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
window.MFT={Panel,avatarHTML,md,srcLinks,fdate,badge,plink,orderedPhotos,personPhotoItems,isContext,storyImageItem,openPhotoLb,bindPhotoLightbox,D,V,store,esc,life,toKids,portraitOf,faceOf,thumbAttrs,smallAttrs,sortChildrenList,partners,BR,BRCOL,setTitle,emptyState,$,$$};
load().then(route).catch(e=>{ console.error(e); $("#main").innerHTML=emptyState("Something went wrong loading the family tree."); });
})();
