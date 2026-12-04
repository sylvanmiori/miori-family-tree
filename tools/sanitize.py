#!/usr/bin/env python3
"""Copy Family's site-content into the public site, applying privacy rules.

Generic rules (public):
- Full names and dates are shown as written in the content files.
- Keys that look like addresses are dropped.
- Sentences about self-harm or a cause or manner of death are scrubbed, except sentences that only say a source gives no cause.
- Sentences saying a cause of death is kept in the private research file are scrubbed too.
- Em dashes are replaced in all copy. Files marked SENSITIVE are never copied.
- The internal changelog `note` on the people.json package is not published.

Person-specific rules (identifiers to strip, people whose cause fields are dropped, exact replacements,
and terms that must never be published) live in a private JSON config outside this repo. Its path comes
from MIORI_PRIVATE_EXCLUSIONS (set by tools/sync.sh). The build fails closed if it is missing or unreadable,
and fails if any configured identifier or term survives in the published tree.
"""
import json, os, re, shutil, sys

PRIVATE_PATH = os.environ.get("MIORI_PRIVATE_EXCLUSIONS", "")

def load_private():
    """Load the private exclusions config. Fail closed: no config, no build."""
    if not PRIVATE_PATH:
        raise SystemExit("MIORI_PRIVATE_EXCLUSIONS is not set; refusing to build without the private exclusions config")
    try:
        cfg = json.load(open(PRIVATE_PATH, encoding="utf-8"))
        cfg["_scrub"] = [re.compile(x) for x in cfg.get("scrub_patterns", [])]
        cfg["_repl"] = [(re.compile(r["pattern"]), r["repl"]) for r in cfg.get("replacements", [])]
        cfg["_forbid"] = [re.compile(re.escape(x), re.I) for x in cfg.get("forbidden_terms", [])] + \
                         [re.compile(x) for x in cfg.get("forbidden_patterns", [])]
        cfg["_serials"] = [str(s) for s in cfg.get("serials", [])]
        if not isinstance(cfg.get("cause_fields_drop_people", []), list):
            raise ValueError("cause_fields_drop_people must be a list")
    except SystemExit:
        raise
    except Exception as e:
        raise SystemExit(f"private exclusions config unreadable ({type(e).__name__}); refusing to build")
    return cfg

PRIV = load_private()

SRC = sys.argv[1] if len(sys.argv) > 1 else "/home/box/agent-data/shared/family-history/site-content"
DST = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), "..")
DST = os.path.abspath(DST)

ADDR_KEYS = re.compile(r"(^|_)(address|street|addr|home_address|residence_address|zip|postal)($|_)", re.I)
CAUSE_KEYS = re.compile(r"cause|manner|death_note|deathnote|how_died", re.I)
SENSITIVE_SENT = re.compile(r"[^.!?\n]*(suicid|own life|took her life|killed herself|self-inflicted|gunshot|hang(ed|ing) herself|poison|overdose|cause of death|manner of death)[^.!?\n]*[.!?]?", re.I)
report = {"dropped_keys": [], "scrubbed": 0, "files": []}

DENIAL_COD = re.compile(
    r"does not (give|state|name|include|mention).{0,40}cause of death"
    r"|no cause of death",
    re.I,
)

def serial_regex():
    """Match any configured identifier with or without common separators."""
    pieces = []
    for d in PRIV["_serials"]:
        pieces += [
            re.escape(d),
            re.escape(d[:3] + "-" + d[3:5] + "-" + d[5:]),
            re.escape(d[:3] + " " + d[3:5] + " " + d[5:]),
            re.escape(d[:3] + "." + d[3:5] + "." + d[5:]),
            re.escape(d[:4]) + r"[\s.\-]*" + re.escape(d[4:]),
            re.escape(d[:3]) + r"[\s.\-]*" + re.escape(d[3:5]) + r"[\s.\-]*" + re.escape(d[5:]),
            r"".join(re.escape(ch) + r"[\s.\-]*" for ch in d[:-1]) + re.escape(d[-1]),
        ]
    return re.compile("(?:%s)" % "|".join(pieces), re.I) if pieces else re.compile(r"(?!x)x")

def strip_army_serial(s):
    """Remove configured identifiers from published prose, leaving grammatical sentences."""
    if not isinstance(s, str) or not s:
        return s
    rx = serial_regex()
    if not rx.search(s):
        return s
    form = rx.pattern
    s = re.sub(
        r"(?i)share(?:\s+the(?:\s+same)?)?\s+(?:U\.?S\.?\s+)?(?:Army\s+)?serial(?:\s+number)?\s+" + form + r"\s*\.",
        "share the same Army serial number, which is omitted from this site.",
        s,
    )
    s = re.sub(
        r"(?i)the\s+(?:U\.?S\.?\s+)?(?:Army\s+)?serial(?:\s+number)?\s+" + form + r"(?=\s+and\b)",
        "the serial number (omitted from this site)",
        s,
    )
    s = re.sub(
        r"(?i)(?:,\s*|\s+)?(?:the\s+)?(?:U\.?S\.?\s+)?(?:Army\s+)?serial(?:\s+number)?\s+" + form + r"\s*,?",
        "",
        s,
    )
    s = rx.sub("", s)
    s = re.sub(r"[ \t]{2,}", " ", s)
    s = re.sub(r" +([.,;:])", r"\1", s)
    s = re.sub(r",\s*,", ",", s)
    s = re.sub(r"\(\s*,\s*", "(", s)
    s = re.sub(r"\(\s+", "(", s)
    s = re.sub(r",\s*\)", ")", s)
    s = re.sub(r"\(\s+\)", "", s)
    s = re.sub(r",\s*\.", ".", s)
    return s


def clean_text(s):
    if not isinstance(s, str):
        return s
    def scrub(m):
        t = m.group(0)
        # Keep sentences that only say a source does not give a cause of death.
        if DENIAL_COD.search(t):
            return t
        report["scrubbed"] += 1
        lead = re.match(r'^["\u201d\')\]]+', t)  # keep a closing quote or bracket that belongs to the previous sentence
        return lead.group(0) if lead else ""
    s = SENSITIVE_SENT.sub(scrub, s)
    for rx in PRIV["_scrub"]:
        s = rx.sub("", s)
    for rx, repl in PRIV["_repl"]:
        s = rx.sub(repl, s)
    s = s.replace(" \u2014 ", ", ").replace("\u2014", ", ")
    s = strip_army_serial(s)
    s = re.sub(r"[ \t]{2,}", " ", s)
    return s

def drops_cause_fields(obj):
    """True for a record matched by a cause_fields_drop_people rule in the private config."""
    if not isinstance(obj, dict):
        return False
    name = " ".join(str(obj.get(k, "")) for k in ("name", "full_name", "fullName", "given", "given_name", "surname", "id")).lower()
    for r in PRIV.get("cause_fields_drop_people", []):
        if all(w in name for w in r.get("all", [])) and (not r.get("any") or any(w in name for w in r["any"])):
            return True
    return False

def walk(o, path="", drop_cause=False):
    if isinstance(o, dict):
        g = drop_cause or drops_cause_fields(o)
        out = {}
        for k, v in o.items():
            if ADDR_KEYS.search(k):
                report["dropped_keys"].append(path + "." + k); continue
            if g and CAUSE_KEYS.search(k):
                report["dropped_keys"].append(path + "." + k); continue
            out[k] = walk(v, path + "." + k, g)
        return out
    if isinstance(o, list):
        return [walk(v, path + "[]", drop_cause) for v in o]
    return clean_text(o)

def copy_json(src, dst):
    with open(src, encoding="utf-8") as f:
        try:
            data = json.load(f)
        except Exception as e:
            print("WARN bad json", src, e); return
    data = walk(data, os.path.basename(src))
    if os.path.basename(src) == "people.json" and isinstance(data, dict) and "note" in data:
        data.pop("note"); report["dropped_keys"].append("people.json.note")
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    with open(dst, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    report["files"].append(os.path.relpath(dst, DST))

def copy_text(src, dst):
    with open(src, encoding="utf-8") as f:
        t = f.read()
    t = "\n".join(clean_text(l) for l in t.split("\n"))
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    with open(dst, "w", encoding="utf-8") as f:
        f.write(t)
    report["files"].append(os.path.relpath(dst, DST))

IMG = (".jpg", ".jpeg", ".png", ".webp", ".gif", ".svg", ".avif", ".mp4", ".webm", ".vtt")
def strip_jpeg_metadata(path):
    """Strip EXIF/GPS/XMP/IPTC from a published JPEG. Do not recrop or resize."""
    import subprocess
    try:
        r = subprocess.run(
            ["exiftool", "-overwrite_original", "-all=", path],
            capture_output=True, text=True,
        )
        if r.returncode == 0:
            return
        print("WARN exiftool", path, (r.stderr or r.stdout or "").strip())
    except FileNotFoundError:
        print("WARN exiftool not found; falling back to Pillow re-save")
    try:
        from PIL import Image
        with Image.open(path) as im:
            size = im.size
            data = im.convert("RGB") if im.mode != "RGB" else im.copy()
        data.save(path, "JPEG", quality=95, optimize=True)
        if data.size != size:
            print("WARN size changed", path, size, data.size)
    except Exception as e:
        print("WARN strip metadata failed", path, e)


def publish_people_photos():
    """Copy only JPEGs listed in people.json photos[], from site-content/media/people/. Never artifacts/. Fail on a missing file or caption."""
    people_path = os.path.join(DST, "data", "people.json")
    if not os.path.isfile(people_path):
        return
    data = json.load(open(people_path, encoding="utf-8"))
    people = data if isinstance(data, list) else data.get("people", [])
    errors = []
    refs = []
    seen = set()
    for p in people:
        pid = p.get("id", "?")
        for i, ph in enumerate(p.get("photos") or []):
            label = f"{pid} photo {ph.get('id') if isinstance(ph, dict) and ph.get('id') else i}"
            if not isinstance(ph, dict):
                errors.append(f"{label} is not an object")
                continue
            src = str(ph.get("src") or "").strip().replace("\\", "/")
            cap = str(ph.get("caption") or "").strip()
            if not cap:
                errors.append(f"{label} is missing a caption")
            if not src:
                errors.append(f"{label} is missing src")
                continue
            norm = src.lstrip("/")
            if "artifacts" in norm.split("/") or norm.startswith("artifacts/"):
                errors.append(f"{label} points at artifacts/ and must not be published: {src}")
                continue
            if str(ph.get("role") or "").lower() == "context":
                continue  # validated and published by publish_context_photos() from media/history/
            if not norm.startswith("media/people/") or "/../" in f"/{norm}/":
                errors.append(f"{label} src is not under media/people/: {src}")
                continue
            fn = os.path.basename(norm)
            if not fn.lower().endswith((".jpg", ".jpeg")):
                errors.append(f"{label} is not a JPEG: {src}")
                continue
            srcp = os.path.join(SRC, "media", "people", fn)
            if not os.path.isfile(srcp):
                errors.append(f"Missing photo file for {label}: {src}")
                continue
            if src not in seen:
                seen.add(src)
                refs.append((fn, srcp))
    if errors:
        for e in errors:
            print("ERROR photos:", e)
        raise SystemExit("Photo build failed: " + "; ".join(errors))
    pdst = os.path.join(DST, "media", "people")
    if refs:
        os.makedirs(pdst, exist_ok=True)
    for fn, srcp in refs:
        dstp = os.path.join(pdst, fn)
        shutil.copy2(srcp, dstp)
        strip_jpeg_metadata(dstp)
        report["files"].append(os.path.relpath(dstp, DST))
    print("published people photos:", len(refs))

def jpeg_has_metadata(path):
    """True if the JPEG still carries EXIF, XMP, IPTC, GPS or Photoshop/APP13 metadata."""
    from PIL import Image
    with Image.open(path) as im:
        info = im.info
        if im.getexif():
            return True
        if any(k in info for k in ("exif", "xmp", "XML:com.adobe.xmp", "photoshop", "iptc")):
            return True
        app = getattr(im, "applist", []) or []
        for name, body in app:
            if name == "APP1" or name == "APP13":
                return True
    return False


def publish_story_images():
    """Story images[] from site-content/media/history/ only (never artifacts/)."""
    sp = os.path.join(DST, "data", "stories.json")
    if not os.path.isfile(sp):
        return
    data = json.load(open(sp, encoding="utf-8"))
    stories = data if isinstance(data, list) else data.get("stories", [])
    items = [(f"story {s.get('id','?')} image {ph.get('id', i) if isinstance(ph, dict) else i}", ph)
             for s in stories for i, ph in enumerate(s.get("images") or [])]
    fam = [(l, ph) for l, ph in items if isinstance(ph, dict) and str(ph.get("scope") or "").lower() == "family"]
    publish_history_images([x for x in items if x not in fam], "story images")
    validate_family_story_images(fam)


def validate_family_story_images(items):
    """Story images with scope "family": no source link needed, but only if the file is an already-published,
    metadata-clean people photo in media/people/ (listed in people.json photos[]). Nothing is copied here."""
    from PIL import Image
    pp = os.path.join(DST, "data", "people.json")
    data = json.load(open(pp, encoding="utf-8")) if os.path.isfile(pp) else []
    people = data if isinstance(data, list) else data.get("people", [])
    published = {str(ph.get("src") or "").lstrip("/") for p in people for ph in (p.get("photos") or [])
                 if isinstance(ph, dict) and str(ph.get("role") or "").lower() != "context"}
    errors = []
    for label, ph in items:
        src = str(ph.get("src") or "").strip().replace("\\", "/").lstrip("/")
        for k in ("caption", "credit"):
            if not str(ph.get(k) or "").strip():
                errors.append(f"{label} is missing {k}")
        if "artifacts" in src.split("/") or not src.startswith("media/people/") or "/../" in f"/{src}/" or src.count("/") != 2:
            errors.append(f"{label} family-scope src must be media/people/<file>: {src}"); continue
        if src not in published:
            errors.append(f"{label} is not an already-published people photo: {src}"); continue
        fp = os.path.join(DST, src)
        if not os.path.isfile(fp):
            errors.append(f"{label} file missing in published media/people/: {src}"); continue
        with Image.open(fp) as im:
            w, h = im.size
        if (ph.get("width"), ph.get("height")) != (w, h):
            errors.append(f"{label} width/height {ph.get('width')}x{ph.get('height')} != file {w}x{h}")
        if jpeg_has_metadata(fp):
            errors.append(f"{label} published file still has metadata: {src}")
    if errors:
        for e in errors:
            print("ERROR family story images:", e)
        raise SystemExit("family story images build failed: " + "; ".join(errors))
    print("family story images validated:", len(items))


def publish_context_photos():
    """Person photos[] with role "context": same rules as story images, from site-content/media/history/ only."""
    pp = os.path.join(DST, "data", "people.json")
    if not os.path.isfile(pp):
        return
    data = json.load(open(pp, encoding="utf-8"))
    people = data if isinstance(data, list) else data.get("people", [])
    items = [(f"{p.get('id','?')} context photo {ph.get('id', i)}", ph)
             for p in people for i, ph in enumerate(p.get("photos") or [])
             if isinstance(ph, dict) and str(ph.get("role") or "").lower() == "context"]
    publish_history_images(items, "context photos")


def publish_history_images(items, kind):
    """Validate file under media/history/, dims, caption, credit, http(s) source; copy, strip, and fail on leftover metadata."""
    from PIL import Image
    errors, refs, seen = [], [], set()
    if True:
        for label, ph in items:
            if not isinstance(ph, dict):
                errors.append(f"{label} is not an object"); continue
            src = str(ph.get("src") or "").strip().replace("\\", "/").lstrip("/")
            for k in ("caption", "credit"):
                if not str(ph.get(k) or "").strip():
                    errors.append(f"{label} is missing {k}")
            url = str(ph.get("source") or ph.get("sourceUrl") or "").strip()
            if not re.match(r"^https?://", url):
                errors.append(f"{label} is missing an http(s) source URL")
            if "artifacts" in src.split("/") or not src.startswith("media/history/") or "/../" in f"/{src}/" or src.count("/") != 2:
                errors.append(f"{label} src must be media/history/<file>: {src}"); continue
            fn = os.path.basename(src)
            if not fn.lower().endswith((".jpg", ".jpeg")):
                errors.append(f"{label} is not a JPEG: {src}"); continue
            srcp = os.path.join(SRC, "media", "history", fn)
            if not os.path.isfile(srcp):
                errors.append(f"Missing story image file for {label}: {src}"); continue
            with Image.open(srcp) as im:
                w, h = im.size
            if (ph.get("width"), ph.get("height")) != (w, h):
                errors.append(f"{label} width/height {ph.get('width')}x{ph.get('height')} != file {w}x{h}")
            if src not in seen:
                seen.add(src); refs.append((fn, srcp, (w, h)))
    if errors:
        for e in errors:
            print(f"ERROR {kind}:", e)
        raise SystemExit(f"{kind} build failed: " + "; ".join(errors))
    hdst = os.path.join(DST, "media", "history")
    if refs:
        os.makedirs(hdst, exist_ok=True)
    bad = []
    for fn, srcp, dims in refs:
        dstp = os.path.join(hdst, fn)
        shutil.copy2(srcp, dstp)
        strip_jpeg_metadata(dstp)
        with Image.open(dstp) as im:
            if im.size != dims:
                bad.append(f"{fn} size changed {dims} -> {im.size}")
        if jpeg_has_metadata(dstp):
            bad.append(f"{fn} still has EXIF/XMP/IPTC metadata")
        report["files"].append(os.path.relpath(dstp, DST))
    if os.path.isdir(hdst):
        for fn in os.listdir(hdst):
            fp = os.path.join(hdst, fn)
            if fn.lower().endswith((".jpg", ".jpeg")) and jpeg_has_metadata(fp):
                bad.append(f"{fn} in media/history has metadata")
    if bad:
        raise SystemExit(f"{kind} metadata check failed: " + "; ".join(sorted(set(bad))))
    print(f"published {kind}:", len(refs), "(metadata clean)")

def main():
    if not os.path.isdir(SRC):
        print("no source yet"); return
    for sub, dsub in (("data", "data"), ("michele-1903", "michele-1903/data")):
        d = os.path.join(SRC, sub)
        if not os.path.isdir(d): continue
        for fn in os.listdir(d):
            p = os.path.join(d, fn)
            if "sensitive" in fn.lower() or not os.path.isfile(p): continue
            if fn.endswith(".json"): copy_json(p, os.path.join(DST, dsub, fn))
            elif fn.endswith(".md"): copy_text(p, os.path.join(DST, dsub, fn))
    # images
    for sub, dsub in (("michele-1903/images", "michele-1903/images"), ("michele-1903/video", "michele-1903/video"), ("images", "images"), ("data/images", "images")):
        d = os.path.join(SRC, sub)
        if not os.path.isdir(d): continue
        for root, _, files in os.walk(d):
            for fn in files:
                if "sensitive" in fn.lower() or not fn.lower().endswith(IMG): continue
                rel = os.path.relpath(os.path.join(root, fn), d)
                out = os.path.join(DST, dsub, rel)
                os.makedirs(os.path.dirname(out), exist_ok=True)
                shutil.copy2(os.path.join(root, fn), out)
                report["files"].append(os.path.relpath(out, DST))
    # people photographs: auto-discover from people.json; only media/people/*.jpg (never artifacts/)
    publish_people_photos()
    publish_story_images()
    publish_context_photos()
    # manifest slot: michele-1903/manifest/ (images + optional manifest.json) -> index.json the page reads
    msrc = os.path.join(SRC, "michele-1903", "manifest")
    mdst = os.path.join(DST, "michele-1903", "manifest")
    os.makedirs(mdst, exist_ok=True)
    meta = {}
    imgs = []
    has_meta = os.path.isdir(msrc) and any(f.endswith(".json") for f in os.listdir(msrc))
    if has_meta:  # publish manifest images only once Family adds manifest.json with captions
        for fn in sorted(os.listdir(msrc)):
            fp = os.path.join(msrc, fn)
            if fn.lower().endswith(IMG) and "sensitive" not in fn.lower():
                shutil.copy2(fp, os.path.join(mdst, fn)); imgs.append(fn)
            elif fn.endswith(".json"):
                try: meta = walk(json.load(open(fp, encoding="utf-8")), fn)
                except Exception as e: print("WARN manifest json", e)
    if meta.get("images") or meta.get("files"):
        meta["images"] = [x for x in (meta.get("images") or meta.get("files")) if (x if isinstance(x, str) else x.get("file", x.get("src", ""))) in imgs]
    else:
        meta["images"] = imgs
    dims = {}
    try:
        from PIL import Image
        for fn in imgs:
            with Image.open(os.path.join(mdst, fn)) as im: dims[fn] = list(im.size)
    except Exception as e:
        print("WARN dims", e)
    meta["dims"] = dims
    with open(os.path.join(mdst, "index.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, indent=1)
    report["files"].append("michele-1903/manifest/index.json")
    print(json.dumps({"files": len(report["files"]), "dropped_keys": report["dropped_keys"], "scrubbed_sentences": report["scrubbed"]}, indent=1))


KIN = re.compile(r"\b((?:Great-)*)(Grand(?:pa|ma|father|mother))\s+([A-Z][a-z]+)")
def fix_story_kinship():
    """Disabled during the 2026-12-04 UI voice pass so the build does not rewrite story kinship (for example Great-Grandpa) from relationToKids. Left in place, not reworked, for Family's data voice pass."""
    return
    try:
        P = json.load(open(os.path.join(DST, "data/people.json"), encoding="utf-8"))
        S = json.load(open(os.path.join(DST, "data/stories.json"), encoding="utf-8"))
    except Exception:
        return
    P = P if isinstance(P, list) else P.get("people", [])
    by = {x.get("id"): x for x in P}
    lst = S if isinstance(S, list) else S.get("stories", [])
    changed = []
    for st in lst:
        ppl = [by[i] for i in st.get("people", []) if isinstance(i, str) and i in by]
        def rep(m):
            name = m.group(3)
            hit = [x for x in ppl if name in (x.get("name", "") + " " + (x.get("knownAs") or "")).split() or name in x.get("name", "")]
            if len(hit) != 1: return m.group(0)
            rel = (hit[0].get("relationToKids") or "").lower()
            if "grandparent" not in rel: return m.group(0)
            n = rel.count("great")
            new = "Great-" * n + m.group(2) + " " + name
            return new
        for k in ("title", "summary"):
            if isinstance(st.get(k), str):
                new = KIN.sub(rep, st[k])
                if new != st[k]: changed.append((st.get("id"), k, st[k], new)); st[k] = new
        if isinstance(st.get("paragraphs"), list):
            for i, t in enumerate(st["paragraphs"]):
                if isinstance(t, str):
                    new = KIN.sub(rep, t)
                    if new != t: changed.append((st.get("id"), "paragraph", t[:60], new[:60])); st["paragraphs"][i] = new
    if changed:
        json.dump(S, open(os.path.join(DST, "data/stories.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        report["kinship_fixes"] = changed

def copy_overrides():
    src = os.path.join(DST, "tools", "overrides.json")
    if os.path.isfile(src): shutil.copy2(src, os.path.join(DST, "data", "overrides.json"))

def validate_spouse_ids():
    """Every spouseIds entry must exist. A missing id fails the build. A one-way pair is a warning."""
    path = os.path.join(DST, "data", "people.json")
    if not os.path.isfile(path):
        return
    data = json.load(open(path, encoding="utf-8"))
    people = data if isinstance(data, list) else data.get("people", [])
    by = {str(p.get("id")): p for p in people if p.get("id") is not None}
    missing = []
    nonrecip = []
    for p in people:
        pid = str(p.get("id"))
        ids = p.get("spouseIds")
        if ids is None:
            continue
        if not isinstance(ids, list):
            missing.append(f"{pid}: spouseIds must be an array, got {type(ids).__name__}")
            continue
        for sid in ids:
            sid = str(sid)
            if sid not in by:
                missing.append(f"{pid} lists {sid}, who is not in people.json")
                continue
            other = by[sid].get("spouseIds") or []
            if not isinstance(other, list) or pid not in {str(x) for x in other}:
                nonrecip.append(f"{pid} lists {sid}, but {sid} does not list {pid}")
    if missing:
        for line in missing:
            print("ERROR spouseIds:", line)
        raise SystemExit("spouseIds build failed: " + "; ".join(missing))
    for line in nonrecip:
        print("WARNING spouseIds not reciprocal:", line)
    print("spouseIds: %d people with spouseIds, %d missing, %d not reciprocal" % (
        sum(1 for p in people if p.get("spouseIds") is not None), len(missing), len(nonrecip)))

def validate_private_terms():
    """Fail the build if any configured identifier or forbidden term appears in the published tree."""
    rx = serial_regex()
    skip_dirs = {".git", "tools", "__pycache__", "node_modules", ".cache"}
    text_ext = {".html", ".htm", ".js", ".css", ".json", ".md", ".txt", ".svg", ".xml", ".csv", ".vtt", ".yml", ".yaml", ".toml", ".map", ".py", ".sh"}
    hits = []
    for root, dirs, files in os.walk(DST):
        dirs[:] = [d for d in dirs if d not in skip_dirs and not d.startswith(".")]
        for fn in files:
            ext = os.path.splitext(fn)[1].lower()
            if ext not in text_ext and fn not in {"robots.txt", "CNAME"}:
                continue
            path = os.path.join(root, fn)
            try:
                text = open(path, encoding="utf-8", errors="replace").read()
            except OSError:
                continue
            if rx.search(text) or any(f.search(text) for f in PRIV["_forbid"]):
                hits.append(os.path.relpath(path, DST))
    if hits:
        for rel in hits:
            print("ERROR private term in", rel)
        raise SystemExit("Private identifier or term found in published output: " + ", ".join(hits))
    print("private terms: 0 hits in published output")

main()
validate_spouse_ids()
validate_private_terms()
fix_story_kinship()
copy_overrides()
print("kinship fixes:", report.get("kinship_fixes", []))
