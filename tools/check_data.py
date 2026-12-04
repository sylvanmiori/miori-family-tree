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
for owner, ph in images:
    with Image.open(ph["src"]) as im:
        if im.size != (ph["width"], ph["height"]): errs.append(f"{owner} {ph['id']}: size {im.size} != data")
        if im.getexif() or any(k in im.info for k in ("exif", "xmp", "photoshop", "iptc")): errs.append(f"{owner} {ph['id']}: metadata present")
    if not ph.get("caption"): errs.append(f"{owner} {ph['id']}: no caption")
print(f"people {len(people)} living {sum(p['living'] for p in people)} | stories {len(stories)} | events {len(events)} | sources {len(sources)} | images {len(images)}")
print("OK" if not errs else "\n".join(errs)); sys.exit(1 if errs else 0)
