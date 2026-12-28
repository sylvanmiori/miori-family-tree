# Miori Family Tree: guide for AI coding agents

Read this file first, then the files in `docs/`. You are assumed to have no earlier context.

## What this is

A static, data-driven family history website for Steven Miori's family, hosted on GitHub Pages from the `main` branch (root folder, `.nojekyll`). It was first published at `https://sylvanmiori.github.io/miori-family-tree/` and is moving to the custom domain `miorifamily.com`. There is no framework, no bundler and no package.json. The site is plain HTML, CSS and vanilla JavaScript that reads `data/*.json` in the browser.

- Main app: `index.html`, `assets/js/app.js`, `assets/js/tree.js` (fan chart), `assets/js/family.js` (cousins view), `assets/js/records.js` (records) and `assets/js/names.js` (the label that says how someone is related when a name is pointed at, and the links on full names inside stories and captions), which all use helpers app.js shares on `window.MFT`, `assets/css/site.css` (page content), `assets/css/shell.css` (header, full-screen views, side panel, walls, photo viewer), `assets/js/places.js`. Routes use the URL hash: `#/tree` (fan chart), `#/tree/<id>` (fan chart with that person's panel open), `#/family/<id>` (family tree with cousins), `#/people`, `#/person/<id>`, `#/album`, `#/records/<id>`, `#/stories/<id>`, `#/timeline`, `#/map`, `#/related`, `#/play`, `#/sources/<id>`.
- Exhibit: `michele-1903/` ("Michele Miori: The Journey to America, 1903"), its own page with its own `data/`, `images/`, `manifest/`, `video/`.
- Data: `data/people.json`, `stories.json`, `timeline.json`, `sources.json`, `places.json`, `records.json`, plus small `facts.json`, `site.json` and `overrides.json`.
- Tools: `tools/sanitize.py` (privacy rules and image checks), `tools/check_data.py` (id, link and image integrity; blocks the commit on failure), `tools/stamp.py` (cache-busting; it also runs `tools/thumbs.py`, which makes the small avatar copies in `media/thumbs/` the wall and card copies in `media/small/`, and the lines cut from record pages in `media/strips/`), `tools/sync.sh`, `tools/overrides.json`. Person-specific privacy rules live in a private config outside the repo (see `docs/privacy.md`).
- Third-party scripts load from CDNs (d3, Leaflet, marked, DOMPurify) and fonts from Google Fonts. Do not add a build step.

## Who it is for

The Miori family: Steven Miori and his wife Emmalie, their four children (Gibson, Pearson, Jamesyn and Ellisyn), and extended relatives. The kids and relatives are the readers, so the writing is warm and plain. The tree is framed around Steven and Emmalie: relationships read "Steven's great-grandfather" or "Emmalie's uncle", and the fan chart has the four children at the center (ahnentafel number 1), Steven as 2 and Emmalie as 3.

Steven is the decision maker. When a rule here does not cover a case, ask him through the person who gave you the task. Do not guess about living people.

## Golden rules

1. Cite a source for every fact, and grade it: confirmed, probable or unproven. See `docs/research-standards.md`.
2. Never invent a person, date, place, link or relationship. Family legends stay unproven until records support them.
3. When sources disagree, keep both values and say so in the text. Do not silently pick one.
4. Privacy first. No home addresses, phone numbers, Social Security numbers or Army serial numbers. No causes of death. No scans of private documents. Living people are minimal. See `docs/privacy.md`.
5. The site must stay unlisted: `noindex` meta tags and `robots.txt` stay as they are.
6. No em dashes anywhere (copy, code comments, docs). Write ranges as "1902 to 1970".
7. Voice: plain, warm, third person. Never write from a child's point of view ("Mom's", "Grandpa"). See `docs/style-guide.md`.
8. Real images only. No AI-generated historical images. The one exception is an "AI Enhanced" copy of a real family photo, added only when Steven asks: its caption starts with "AI Enhanced", it sits right after the original, and it is never a portrait or face picture. Every outside image needs a verified license and a credit, and its caption must say whether it shows the actual person or place or is only background.
9. Photos are never cropped (small round thumbnails are the one exception) and every story should carry photos when we have them.
10. Do not contact relatives, post anywhere, or edit any outside family tree (for example FamilySearch) without Steven's explicit OK.

## Workflow in one paragraph

Facts are researched and written down first in a private research file (not in this repo), then staged as site data, then `tools/sanitize.py` copies the staged data into this repo and enforces the privacy rules, then you QA, then you commit and deploy. If you do not have the private research file, you edit `data/*.json` here directly and skip `sanitize.py`; `docs/workflow.md` explains both modes and the traps in each.

## Before every commit

Run `python3 tools/stamp.py` (cache-busting and `version.json`), then the QA checklist in `docs/workflow.md`. Commit on a branch and fast-forward `main`; `main` is the live site, so do not push half-finished work to it.

## Where to read next

- `docs/data-model.md`: every field in every data file.
- `docs/research-standards.md`: grading, sources, conflicts, fan chart colors.
- `docs/privacy.md`: what must never be published.
- `docs/style-guide.md`: voice, design, images, captions.
- `docs/workflow.md`: how changes flow, how to add things, the QA checklist, deploy.
- Older topic notes: `docs/photos.md`, `docs/story-images.md`, `docs/spouse-ids.md`, `docs/caching.md`.

## Quirks worth knowing

- The family tree (`#/family`) is drawn from `fatherId`, `motherId` and `spouseIds` only, like everything else. The father's relatives go left and the mother's go right; aunts, uncles and cousins appear on the outer sides only (the inner side of each marriage shows just the direct parents, with a tab saying there is more), and each pair of direct parents is pulled together above their own child, so the direct line reads as a straight spine and no line crosses another family. A half brother or sister, or one whose other parent is not recorded, hangs from the one known parent alone, so leave `motherId` or `fatherId` empty rather than guess. Tapping someone re-centers on them.
- Relationship labels on the site are computed in `app.js` from the parent links (`fatherId`, `motherId`) and `spouseIds`, anchored on Steven or Emmalie. The `relationToKids` field in the data is only a fallback, shown when it says "Steven's ..." or "Emmalie's ..." in full and there is no parent link to work from.
- A full name written in a story, bio, timeline note or caption turns into a link by itself (`names.js`). Names shared by two people on the tree are left plain, and so is any name after "a", "another" or "named". To keep a name from linking, add it to `SKIP` there.
- An id that does not resolve (a typo in a story's `people`, a timeline event's `people`, or a `fatherId`) is dropped silently by the browser code. Only `spouseIds` is checked by the build. Check ids yourself.
- `birth.note` and `death.note` are stored but not displayed. To make a conflict visible, say it in `bio` or `notes`.
- Source ids written like `(S12, S34)` in prose become links automatically, but only for one to three digits after the S or C.
- Renaming a person id breaks links people have already shared and there is no alias list for people, so do not rename them. For a story, add the old id to `STORY_ALIAS` in `app.js`.
