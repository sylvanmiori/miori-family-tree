#!/usr/bin/env python3
"""Small copies of portrait photos for avatars (run by stamp.py; idempotent).

Cards in the People directory, the fan chart page and the Family Tree show a
portrait at about 44 to 58 px. Loading the 1600 px original for that costs
hundreds of KB per face, so this writes media/thumbs/<file>.jpg
(longest edge 240 px, the whole frame, nothing cropped, no metadata) for every
people.json photo with role "portrait", under the same file name as the
original in media/people/ (originals are never overwritten with new pixels, so
the name is safe to cache). The site falls back to the original when a thumb
is missing, so a skipped run only costs speed.

It also writes the round face pictures for people who have no portrait: a
person's optional `avatar` ({"photo": <one of their own photo ids>, "x", "y",
"size"}, a square in pixels of that photo) becomes
media/thumbs/faces/<person id>-<x>-<y>-<size>.jpg, at most 160 px square. The
box is in the name, so moving it makes a new file and no cache serves the old
one. This is the one crop the site allows (small round thumbnails); the
photo itself is never changed.

It also writes media/small/, a small copy of every picture shown on a wall of
pictures (photo wall, home page, story and record cards, places and history):
the same path as the original without the leading "media/", the whole frame,
nothing cropped, no metadata. Tapping a picture still opens the original.
Copies that are no longer used are only counted, never deleted.

It also writes media/strips/: for every line on a record page that has a
`person` (maps left out), the part of the page with that line on it, for the
Records part of that person's page. The box is in the file name, as with the
faces. A tap opens the whole page.

Needs Pillow. Without it this prints a warning and does nothing.
"""
import json, os, re, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT = os.path.join(ROOT, "media", "thumbs")
FACES = os.path.join(OUT, "faces")
EDGE = 240
FACE = 160
SMALL = os.path.join(ROOT, "media", "small")
WALL_H = 520   # tall enough for a wall row on a sharp screen
STRIPS = os.path.join(ROOT, "media", "strips")
CARD_W = 760   # wide enough for a story or record card on a sharp screen


def main():
    try:
        from PIL import Image
    except Exception:
        print("thumbs: Pillow not installed, skipped (the site uses the full photos)")
        return 0
    people = json.load(open(os.path.join(ROOT, "data", "people.json"), encoding="utf-8"))
    people = people.get("people", people) if isinstance(people, dict) else people
    want = {}
    for p in people:
        for ph in p.get("photos") or []:
            if ph.get("role") == "portrait" and ph.get("id") and str(ph.get("src", "")).startswith("media/people/"):
                want[os.path.basename(ph["src"])] = os.path.join(ROOT, ph["src"])
    os.makedirs(OUT, exist_ok=True)
    made = 0
    for name, src in want.items():
        dst = os.path.join(OUT, name)
        if not os.path.isfile(src):
            print(f"thumbs: missing original {os.path.relpath(src, ROOT)}")
            continue
        if os.path.isfile(dst) and os.path.getmtime(dst) >= os.path.getmtime(src):
            continue
        with Image.open(src) as im:
            im = im.convert("RGB")
            im.thumbnail((EDGE, EDGE), Image.LANCZOS)
            im.save(dst, "JPEG", quality=84, optimize=True, progressive=True)  # Pillow writes no EXIF unless asked
        made += 1
    stale = [f for f in os.listdir(OUT) if f.endswith(".jpg") and f not in want]
    for f in stale:
        os.remove(os.path.join(OUT, f))
    print(f"thumbs: {len(want)} portraits, {made} written, {len(stale)} removed")
    faces(people, Image)
    small(people, Image)
    strips(Image)
    return 0


def strip_name(rec, box):
    """The same name as stripSrc() in assets/js/records.js."""
    return rec["id"] + "-" + "-".join(str(int(v * 10000 + 0.5)) for v in box) + ".jpg"


def strips(Image):
    records = json.load(open(os.path.join(ROOT, "data", "records.json"), encoding="utf-8"))["records"]
    want = {}
    for r in records:
        if r.get("kind") != "map":
            for l in r["lines"]:
                if l.get("person"):
                    want[strip_name(r, l["box"])] = (r["pages"], l["box"])
    os.makedirs(STRIPS, exist_ok=True)
    made = 0
    for name, (pages, box) in want.items():
        dst = os.path.join(STRIPS, name)
        srcs = [os.path.join(ROOT, p["src"]) for p in pages]
        if not all(os.path.isfile(s) for s in srcs):
            print(f"thumbs: missing page for {name}")
            continue
        if os.path.isfile(dst) and os.path.getmtime(dst) >= max(os.path.getmtime(s) for s in srcs):
            continue
        # the pages stand side by side at the same height, as on the record page
        h = max(p["height"] for p in pages)
        widths = [round(p["width"] * h / p["height"]) for p in pages]
        w = sum(widths)
        pad = min(box[3] * h * 0.4, 18)
        x0, x1 = max(0, box[0] * w - 6), min(w, (box[0] + box[2]) * w + 6)
        y0, y1 = max(0, box[1] * h - pad), min(h, (box[1] + box[3]) * h + pad)
        x0, x1, y0, y1 = (round(v) for v in (x0, x1, y0, y1))
        out, left = Image.new("RGB", (x1 - x0, y1 - y0), (239, 236, 227)), 0
        for p, src, pw in zip(pages, srcs, widths):
            if left < x1 and left + pw > x0:
                with Image.open(src) as im:
                    im = im.convert("RGB")
                    if im.size != (pw, h):
                        im = im.resize((pw, h), Image.LANCZOS)
                    out.paste(im, (left - x0, -y0))
            left += pw
        out.save(dst, "JPEG", quality=84, optimize=True, progressive=True)
        made += 1
    unused = [f for f in os.listdir(STRIPS) if f.endswith(".jpg") and f not in want]
    print(f"thumbs: {len(want)} record strips, {made} written, {len(unused)} no longer used")


def small(people, Image):
    def load(name):
        d = json.load(open(os.path.join(ROOT, "data", name + ".json"), encoding="utf-8"))
        return d.get(name, d) if isinstance(d, dict) else d
    stories = load("stories")
    wall = {ph["src"] for x in people for ph in x.get("photos") or [] if ph.get("src")}
    wall |= {ph["src"] for s in stories for ph in s.get("images") or [] if ph.get("src")}
    card = {s["images"][0]["src"] for s in stories if s.get("images")}
    card |= {pg["src"] for r in load("records") for pg in r["pages"]}
    want = {}
    for s in sorted(wall | card):
        if not s.startswith(("http", "/", "..")):
            want[os.path.normpath(os.path.join(SMALL, re.sub(r"^media/", "", s)))] = s
    made = 0
    for dst, rel in want.items():
        src = os.path.join(ROOT, rel)
        if not os.path.isfile(src):
            print(f"thumbs: missing original {rel}")
            continue
        if os.path.isfile(dst) and os.path.getmtime(dst) >= os.path.getmtime(src):
            continue
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        with Image.open(src) as im:
            im = im.convert("RGB")
            k = WALL_H / im.height
            if rel in card:
                k = max(k, CARD_W / im.width)
            if k < 1:
                im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
            im.save(dst, "JPEG", quality=80, optimize=True, progressive=True)
        made += 1
    unused = [f for d, _, fs in os.walk(SMALL) for f in fs if os.path.join(d, f) not in want]
    size = sum(os.path.getsize(f) for f in want if os.path.isfile(f)) / 1e6
    print(f"thumbs: {len(want)} small copies ({size:.1f} MB), {made} written, {len(unused)} no longer used")


def face_name(p):
    a = p["avatar"]
    return f"{p['id']}-{int(a['x'])}-{int(a['y'])}-{int(a['size'])}.jpg"


def faces(people, Image):
    want = {}
    for p in people:
        a = p.get("avatar")
        if not a:
            continue
        ph = next((x for x in p.get("photos") or [] if x.get("id") == a.get("photo")), None)
        if not ph:
            print(f"thumbs: {p['id']} avatar photo {a.get('photo')} is not one of their photos")
            continue
        x, y, s = int(a["x"]), int(a["y"]), int(a["size"])
        want[face_name(p)] = (os.path.join(ROOT, ph["src"]), (x, y, x + s, y + s))
    os.makedirs(FACES, exist_ok=True)
    made = 0
    for name, (src, box) in want.items():
        dst = os.path.join(FACES, name)
        if not os.path.isfile(src):
            print(f"thumbs: missing original {os.path.relpath(src, ROOT)}")
            continue
        if os.path.isfile(dst) and os.path.getmtime(dst) >= os.path.getmtime(src):
            continue
        with Image.open(src) as im:
            im = im.convert("RGB").crop(box)
            edge = min(FACE, im.width)
            im = im.resize((edge, edge), Image.LANCZOS)
            im.save(dst, "JPEG", quality=84, optimize=True, progressive=True)
        made += 1
    stale = [f for f in os.listdir(FACES) if f.endswith(".jpg") and f not in want]
    for f in stale:
        os.remove(os.path.join(FACES, f))
    print(f"thumbs: {len(want)} faces, {made} written, {len(stale)} removed")


if __name__ == "__main__":
    sys.exit(main())
