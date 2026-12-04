# Workflow

## The pieces

- A **private research file** (kept outside this repo) is the source of truth for facts. It holds the people list, the numbered source list, open questions, family legends, a changelog of site updates, and the original photos and documents (`artifacts/`), which are never published.
- A **staging copy of the site data and images** (`site-content/`, also private) holds the JSON and the JPEGs that are ready to publish.
- `tools/sanitize.py` copies staging into this repo and enforces the privacy rules. `tools/stamp.py` adds cache-busting. Then you commit and deploy.

```
research notes  ->  staged site data  ->  sanitize.py  ->  QA  ->  stamp.py  ->  commit  ->  main (live)
```

## Two ways to work

**Mode A: you have the private workspace.** Edit the staged files, then run:

```
python3 tools/sanitize.py [SOURCE_DIR] [DEST_DIR]   # defaults: the private staging folder, and the repo root
python3 tools/stamp.py
```

`sanitize.py` overwrites `data/*.json`, `michele-1903/data/`, `media/people/` and `media/history/` in the repo from staging. Anything you changed by hand in those places and did not also change in staging is lost on the next run.

**Mode B: you only have this repo (for example a fresh clone on a laptop).** Edit `data/*.json` and add images directly. Do **not** run `sanitize.py` against a source folder that might hold older content, because it would overwrite your work. If the default source folder does not exist, the script prints `no source yet`, runs its read-only checks (spouse links and the serial-number scan) and copies `tools/overrides.json` to `data/overrides.json`, which is safe. Because the copy-time rules (em dash replacement, sentence scrubbing, image metadata stripping, size and caption checks) do not run in Mode B, you must do them yourself with the checklist below. Then tell Steven what you changed so the private research file and staging copy can be updated, otherwise the next Mode A run will undo it.

If you edit `data/*.json` by hand in either mode, make the same edit in staging, or ask for it to be made. This has already happened for small privacy fixes.

## Branches and deploy

- GitHub Pages serves `main` from the repo root (`.nojekyll` is present). Whatever is on `main` goes live shortly after the push, and GitHub caches files for about 10 minutes.
- Work on a short-lived branch, run QA, then fast-forward `main` (`git merge --ff-only`). Do not force-push, do not rewrite pushed history.
- Commit messages say what changed in plain words, with the source numbers: `Data: Betty's parents confirmed (S279)`, `Story images: 8 historical images on robert-purple-heart (S300), gallery + lightbox, build validation`. Keep data-only changes and code changes in separate commits when you can.
- `tools/sync.sh` sets `MIORI_PRIVATE_EXCLUSIONS`, runs sanitize, `tools/check_data.py` (a failure blocks the commit), stamp, then commits and pushes straight to `main` if anything changed (and refuses if it finds self-harm words in the data). Run it only if you mean to deploy in one step.
- Custom domain: the site is moving to `miorifamily.com`. Check for a `CNAME` file in the repo root before changing anything about URLs. Keep old `github.io` links working. Links use hash routes, so they survive moves.

## Cache busting

See `docs/caching.md`. In short: `tools/stamp.py` appends `?v=<hash>` to local CSS and JS in both pages, writes `version.json`, and writes `<meta name="site-build">` into `index.html`. Open tabs show "Updated, tap to refresh" when `version.json` differs from the page's build meta. Run `stamp.py` before every commit; it is idempotent and fails if a local asset reference lacks `?v=`. Data JSON is fetched with `cache: "no-cache"`, so data changes appear without a stamp, but the stamp still changes `version.json` because it hashes the data files.

## QA checklist

Run all of this before merging to `main`, in a scratch copy or the branch.

1. **Counts.** Note people, living, sources, events and stories before and after your change. A person added should raise people by one; living should only change when you intended it. At the time of writing: 189 people, 44 living.
2. **Data integrity.** Run `python3 tools/check_data.py <repo path>` (the same script is reproduced at the end of this file). It checks that every id in `sources`, `fatherId`, `motherId`, `spouseIds`, story `people` and event `people` exists, that spouse links are reciprocal, that every image's stored `width` and `height` match the file, that no JPEG carries metadata, and that every image has a caption.
3. **Privacy greps** (all must return nothing):
   ```
   grep -rInE "\(?[0-9]{3}\)?[-. ][0-9]{3}[-. ][0-9]{4}|[0-9]{3}-[0-9]{2}-[0-9]{4}" data michele-1903/data
   grep -rInEi "route [0-9]|rfd|p\.?o\.? box|[0-9]{2,5} [A-Za-z]+ (street|st|road|rd|lane|ln|drive|dr|avenue|ave|blvd)\b" data
   grep -rIniE "cause of death|died of|suicid|overdose" data
   ```
   Also search for anything on the private exclusion list (the researcher holds it), the serial scan (`python3 tools/sanitize.py` runs it and prints `private terms: 0 hits`), and the word "artifacts" or "labeled" in image paths. Read each hit; a few existing source notes legitimately say that a cause is kept off the site.
4. **No em or en dashes.** `grep -rIl $'\xe2\x80\x94' --exclude-dir=.git .` and the same with `$'\xe2\x80\x93'` must print nothing.
5. **Unlisted.** `grep -c 'name="robots" content="noindex, nofollow"' index.html michele-1903/index.html` gives 1 for each, and `robots.txt` still says `Disallow: /`.
6. **Images.** Aspect ratio and size match the data (check 2). Nothing is cropped: no `object-fit: cover` on photos, `width`/`height` attributes present. Context photos never appear as a hero or in the Album. No file comes from `artifacts/`.
7. **Voice.** No "Mom's", "Dad's", "Grandpa", "Grandma", "your" or "you" in new copy (a quoted family nickname is fine). Subtitles on the changed people pages read sensibly (open them).
8. **Browser test.** Serve the repo with `python3 -m http.server` and open it in both Chromium and WebKit (Playwright), each at 390 px and 1440 px wide. Visit the home page, tree, people, album, stories, timeline, map, kinship, play and sources pages, every page you changed, and the Michele exhibit. There must be no console errors (the page needs internet access for the CDN scripts and fonts), no horizontal overflow, no overlapping or clipped text, and the fan chart labels must fit. Open the lightbox on a changed photo or story and step through it with the keyboard.
9. **Cache version.** After `stamp.py`, `version.json` has a new `build`, and `<meta name="site-build">` in `index.html` matches it. `git status` shows only files you meant to change.
10. **After deploy.** Wait for Pages, then open the live site and fetch the live `data/people.json` and `version.json` to confirm the new build is served (do a hard refresh; GitHub caches about 10 minutes). Check one changed page on the live URL on a phone-width window.

## Adding things

**A person.** Add one record to `people.json` with every field in `data-model.md`. Pick a permanent kebab-case id. Set `fatherId` and `motherId` only where the link is supported, and grade it in `parentLinkConfidence`. Set `living` honestly and follow `privacy.md` for any living person (no dates unless Steven approved). Add the person's sources to `sources.json` first. If the person fills an empty ancestor slot, remove that entry from `fanChart.unknownSlots`. If they have a spouse, add `spouseIds` on both records. Set `ahnentafel` and `generation` for direct ancestors. If the person appears in a story or event, add the id there. Add a short line to the `note` changelog at the top of `people.json` if you want a trail.

**A source.** Take the next S number (see numbering in `data-model.md`), add `{id, type, kind, title, detail, urls}`, and cite it from every record that relies on it. A research source goes into the private source list first.

**A family photo.** Put the full-frame JPEG (at most 1600 px on the long edge, no metadata) in staging as `media/people/<slug>-<longest edge>.jpg`. Add a `photos[]` entry to each person pictured, with the same `src`, real `width` and `height`, a caption that names who is pictured only as far as Steven identified them, `credit: "family-provided"`, a source id (add one for the batch), `date`, `dateConfidence`, `dateNote` if estimated, `role`, and `added` (today). Do not change code for a normal photo.

**A story.** Add a record to `stories.json` (fields in `data-model.md`) with its people, sources and grade, and photos in `images`. A family photo already on a person can be reused with `scope: "family"`. It appears on the Stories page automatically. Keep the id permanent.

**A historical image (story or person context).** Download from a source with a license you have read. Save as JPEG, strip metadata, record real dimensions. Add `credit`, an http or https `source` page URL, `license`, a caption that says what it is and is not, and `scope` (stories) or `role: "context"` (people). Add or extend one source entry listing each file, its URL and its license. Only the JPEG files that a record points to are published, from `media/history/`.

**A timeline event.** Append to `timeline.json` with `date`, `year`, `title`, one or two plain sentences in `detail`, `side`, `people`, `confidence`, `sources`. A curated event for a person and year replaces the automatic birth, death or marriage event.

**A place.** Add to `places.json` with approximate town-center coordinates and a `coordSource`. Use the same wording the people records use for that place. No street addresses.

**A date conflict to flag on the page.** Add to `tools/overrides.json` under `conflicts.<personId>.birth` (birth only is supported), and mention the conflict in `bio` or `notes`.

**An unknown ancestor.** Add an `unknownSlots` entry so the chart shows a blank wedge, with the ahnentafel number, generation, side, a label such as "Martha's father (not found yet)", and sex.

## Needs Steven's OK first

- Naming a living person, adding any date for a living person, or publishing a photo of a living person.
- Publishing a scan of any document, or an image cropped from a funeral program.
- Contacting any relative, archive or stranger. Drafts only.
- Editing the FamilySearch tree or any other public tree.
- Paid services, subscriptions or trials.
- Anything that changes the domain, hosting or the unlisted setting.
- Changing a rule in these docs.

## Scratch check script (copy outside the repo, run from anywhere)

```python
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
```
