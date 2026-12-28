import json, os, sys
from PIL import Image
os.chdir(sys.argv[1] if len(sys.argv) > 1 else ".")
L = lambda f, k: json.load(open(f"data/{f}.json"))[k]
people, stories, events, sources = L("people", "people"), L("stories", "stories"), L("timeline", "events"), L("sources", "sources")
by, src, errs = {p["id"]: p for p in people}, {s["id"] for s in sources}, []
def need(kind, ref, ids, pool):
    for i in ids or []:
        if i not in pool: errs.append(f"{kind} {ref}: unknown id {i}")
for p in people:
    need("person sources", p["id"], p["sources"], src)
    need("parent", p["id"], [x for x in (p["fatherId"], p["motherId"]) if x], by)
    need("spouse", p["id"], p.get("spouseIds"), by)
    for s in p.get("spouseIds") or []:
        if s in by and p["id"] not in (by[s].get("spouseIds") or []): errs.append(f"spouse not reciprocal {p['id']} {s}")
for s in stories:
    need("story people", s["id"], s["people"], by); need("story sources", s["id"], s["sources"], src)
for e in events:
    need("event people", e["date"], e["people"], by); need("event sources", e["date"], e["sources"], src)
images = [(p["id"], ph) for p in people for ph in p.get("photos") or []] + [(s["id"], ph) for s in stories for ph in s.get("images") or []]
larges = [(o, {**ph["large"], "id": ph["id"] + " (large)", "caption": "-"}) for o, ph in images if ph.get("large")]
for owner, ph in images + larges:
    with Image.open(ph["src"]) as im:
        if im.size != (ph["width"], ph["height"]): errs.append(f"{owner} {ph['id']}: size {im.size} != data")
        if im.getexif() or any(k in im.info for k in ("exif", "xmp", "photoshop", "iptc")): errs.append(f"{owner} {ph['id']}: metadata present")
    if not ph.get("caption"): errs.append(f"{owner} {ph['id']}: no caption")
# Face pictures (avatar): a square inside one of the person's own photos (see docs/photos.md).
for p in people:
    a = p.get("avatar")
    if not a: continue
    ph = next((x for x in p.get("photos") or [] if x["id"] == a.get("photo")), None)
    if not ph: errs.append(f"{p['id']}: avatar photo {a.get('photo')!r} is not one of their photos"); continue
    x, y, s = (a.get(k) for k in ("x", "y", "size"))
    if not all(isinstance(v, int) and v >= 0 for v in (x, y, s)) or s < 32 or x + s > ph["width"] or y + s > ph["height"]:
        errs.append(f"{p['id']}: avatar box {x},{y},{s} does not fit inside {ph['id']} ({ph['width']}x{ph['height']}) or is under 32 px")
    if ph.get("role") == "context": errs.append(f"{p['id']}: avatar comes from a context photo")
# Public copy must not carry internal research chatter (see docs/style-guide.md, "Public copy").
import re
CHATTER = re.compile(r"Steven (thinks|believes|guess|has not said|did not say)|Steven's guess|\bnot (yet )?in the file\b|\bDo not (mix|add|attach|publish|take|reply)|\bLeave off\b|\btreated as living\b|\bnot a child of\b|\bt\d+u\b|(artifacts|documents|site-content)/|\bsources/[\w-]+\.(txt|csv|png)|must (not|never) be (published|deployed)|research artifact|private research|(?<![\w.])/home/|\bTODO\b|\bFIXME\b")
def scan(where, text):
    m = isinstance(text, str) and CHATTER.search(text)
    if m: errs.append(f"internal chatter in {where}: {m.group(0)!r}")
for p in people:
    for k in ("bio", "notes", "knownAs"): scan(f"{p['id']}.{k}", p.get(k))
    if p.get("living") and p.get("notes"): errs.append(f"{p['id']}: living people carry no research notes (move them to the private notes)")
for owner, ph in images:
    for k in ("caption", "dateNote"): scan(f"{owner} {ph['id']}.{k}", ph.get(k))
for s in stories: scan(f"story {s['id']}", json.dumps(s, ensure_ascii=False))
for e in events: scan(f"event {e['date']}", (e.get("title") or "") + " " + (e.get("detail") or ""))
for s in sources:
    for k in ("title", "detail", "notes"): scan(f"{s['id']}.{k}", s.get(k))
site = json.load(open("data/site.json"))
stories_by_id = {story["id"]: story for story in stories}
for pid, items in site.get("biographyIllustrations", {}).items():
    person = by.get(pid, {})
    chapters = re.split(r"\n\n(?=### )", person.get("bio") or "")
    if not person or len(chapters) != len(items):
        errs.append(f"check biography chapters for {pid}")
    for item in items:
        if "photo" in item:
            need("biography image", pid, [item["photo"]], {ph["id"] for ph in person.get("photos", [])})
        elif item.get("quote") and item.get("attribution"):
            need("biography quote", pid, [item.get("source")], person.get("sources", []))
        elif item:
            errs.append(f"invalid illustration for {pid}")
        scan(pid, json.dumps(item, ensure_ascii=False))
for r in json.load(open("data/records.json"))["records"]:
    for l in r["lines"]:
        # the strip a person's page shows for this line (tools/thumbs.py makes it; run tools/stamp.py if it is missing)
        strip = "media/strips/" + r["id"] + "-" + "-".join(str(int(v * 10000 + 0.5)) for v in l["box"]) + ".jpg"
        if l.get("person") and r.get("kind") != "map" and not os.path.exists(strip):
            errs.append(f"record {r['id']}: no strip for {l['title']} ({strip})")
    rid = r["id"]
    need("record people", rid, r["people"] + [l["person"] for l in r["lines"] if l.get("person")], by)
    need("record sources", rid, r["sources"], src)
    for pg in r["pages"]:
        with Image.open(pg["src"]) as im:
            if im.size != (pg["width"], pg["height"]): errs.append(f"record {rid}: {pg['src']} size {im.size} != data")
        if pg.get("thumb") and not os.path.isfile(pg["thumb"]): errs.append(f"record {rid}: missing {pg['thumb']}")
    for l in r["lines"]:
        x, y, w, h = l["box"]
        if min(x, y) < 0 or min(w, h) <= 0 or x + w > 1.001 or y + h > 1.001: errs.append(f"record {rid}: box outside the page: {l['title']}")
    scan(f"record {rid}", json.dumps(r, ensure_ascii=False))
seen = set()
for card in site.get("discoveries", []):
    sid = card["story"]
    if sid in seen: errs.append(f"duplicate discovery: {sid}")
    seen.add(sid)
    story = stories_by_id.get(sid, {})
    if card["image"] not in {ph["id"] for ph in story.get("images", [])}:
        errs.append(f"discovery {sid}: missing story or photograph {card['image']}")
    if not card.get("sources"): errs.append(f"discovery {sid}: no sources")
    need("discovery", sid, card.get("sources"), story.get("sources", []))
    scan(f"discovery {sid}", json.dumps(card, ensure_ascii=False))
rates = site.get("selmaRates")
if rates:
    need("directory", "selmaRates", [rates["source"]], src)
    for city, row in rates["cities"].items():
        if len(row) != 4 or not all(type(x) is int and x > 0 for x in row):
            errs.append(f"invalid rate table row: {city}")
print(f"people {len(people)} living {sum(p['living'] for p in people)} | stories {len(stories)} | events {len(events)} | sources {len(sources)} | images {len(images)}")
print("OK" if not errs else "\n".join(errs)); sys.exit(1 if errs else 0)
