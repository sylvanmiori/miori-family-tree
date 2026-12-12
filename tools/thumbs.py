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

Needs Pillow. Without it this prints a warning and does nothing.
"""
import json, os, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT = os.path.join(ROOT, "media", "thumbs")
EDGE = 240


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
    return 0


if __name__ == "__main__":
    sys.exit(main())
