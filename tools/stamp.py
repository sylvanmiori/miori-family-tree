#!/usr/bin/env python3
"""Cache-busting stamp step (run by sync.sh before every commit; idempotent).

- Rewrites local asset references in index.html and michele-1903/index.html to ?v=<short sha256 of the file content>.
- Stamps the land-110m.geojson fetch in assets/js/app.js the same way (done before hashing app.js).
- Writes version.json {build, builtAt}: build = short sha256 over all stamped assets + data/*.json + michele-1903/data/*.json.
  builtAt only changes when build changes.
- Embeds the build in index.html as <meta name="site-build" content="..."> (index.html is not part of the build hash).
- Fails if either page still references a local file without ?v=.
- First runs tools/thumbs.py (small portrait copies in media/thumbs/; skipped without Pillow).
"""
import hashlib, json, os, re, sys, datetime
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
PAGES = ["index.html", "michele-1903/index.html"]
REF = re.compile(r'((?:src|href)=")([^"#:?]+?\.(?:css|js|jpg|jpeg|png|webp|svg|geojson|json))(?:\?v=[0-9a-f]+)?(")')

def h(path, n=10):
    return hashlib.sha256(open(path, "rb").read()).hexdigest()[:n]

def write_if_changed(path, text):
    old = open(path, encoding="utf-8").read()
    if old != text:
        open(path, "w", encoding="utf-8").write(text)
        return True
    return False

def stamp_js_fetches():
    js = os.path.join(ROOT, "assets/js/app.js")
    geo = os.path.join(ROOT, "assets/land-110m.geojson")
    if not os.path.isfile(geo):
        return []
    t = open(js, encoding="utf-8").read()
    t2 = re.sub(r'fetch\("assets/land-110m\.geojson(?:\?v=[0-9a-f]+)?"\)', f'fetch("assets/land-110m.geojson?v={h(geo)}")', t)
    write_if_changed(js, t2)
    return [geo]

def stamp_page(rel):
    page = os.path.join(ROOT, rel); base = os.path.dirname(page)
    t = open(page, encoding="utf-8").read(); used = []
    def rep(m):
        f = os.path.normpath(os.path.join(base, m.group(2)))
        if not os.path.isfile(f):
            return m.group(0)
        used.append(f)
        return f"{m.group(1)}{m.group(2)}?v={h(f)}{m.group(3)}"
    t = REF.sub(rep, t)
    write_if_changed(page, t)
    return used

def check_page(rel):
    page = os.path.join(ROOT, rel); base = os.path.dirname(page); bad = []
    for m in re.finditer(r'(?:src|href)="([^"]+)"', open(page, encoding="utf-8").read()):
        u = m.group(1)
        if re.match(r"^(?:[a-z]+:|//|#|data:)", u, re.I):
            continue
        path = u.split("#")[0]
        if not path or path.endswith("/"):
            continue
        f = os.path.normpath(os.path.join(base, path.split("?")[0]))
        if os.path.isfile(f) and not re.search(r"\?v=[0-9a-f]{6,}$", path):
            bad.append(f"{rel}: {u}")
    return bad

def main():
    assets = stamp_js_fetches()
    for rel in PAGES:
        if os.path.isfile(os.path.join(ROOT, rel)):
            assets += stamp_page(rel)
    data = []
    for d in ("data", "michele-1903/data"):
        dd = os.path.join(ROOT, d)
        if os.path.isdir(dd):
            data += [os.path.join(dd, f) for f in sorted(os.listdir(dd)) if f.endswith(".json")]
    hs = hashlib.sha256()
    for f in sorted(set(assets)) + data:
        hs.update(os.path.relpath(f, ROOT).encode() + b"\0" + open(f, "rb").read() + b"\0")
    build = hs.hexdigest()[:12]
    vp = os.path.join(ROOT, "version.json")
    old = json.load(open(vp)) if os.path.isfile(vp) else {}
    if old.get("build") != build:
        json.dump({"build": build, "builtAt": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")},
                  open(vp, "w"), indent=1); open(vp, "a").write("\n")
    ip = os.path.join(ROOT, "index.html"); t = open(ip, encoding="utf-8").read()
    meta = f'<meta name="site-build" content="{build}">'
    t = re.sub(r'<meta name="site-build" content="[0-9a-f]*">', meta, t) if 'name="site-build"' in t else t.replace("</head>", meta + "\n</head>", 1)
    write_if_changed(ip, t)
    bad = [b for rel in PAGES if os.path.isfile(os.path.join(ROOT, rel)) for b in check_page(rel)]
    if bad:
        sys.exit("unstamped local asset references: " + "; ".join(bad))
    print("stamp: build", build, "assets", len(set(assets)))

if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import thumbs  # small portrait copies for avatars; optional, never fails the stamp
    try:
        thumbs.main()
    except Exception as e:
        print("thumbs: skipped,", e)
    main()
