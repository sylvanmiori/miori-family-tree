# Caching and update notice

GitHub Pages serves everything with `Cache-Control: max-age=600`. To make deploys show up without stale CSS/JS:

## tools/stamp.py (run by tools/sync.sh after sanitize.py, before every commit)
- Rewrites local asset references in `index.html` and `michele-1903/index.html` to `?v=<first 10 hex of sha256 of the file content>` (site.css, places.js, app.js; michele style.css, exhibit.js and its icon). An unchanged file keeps its URL and stays cached. Commit SHAs are not used (a commit cannot reference itself).
- Stamps `fetch("assets/land-110m.geojson?v=<hash>")` in app.js before hashing app.js, so the map outline stays cacheable.
- People photos and media/history images are not stamped: their URLs come straight from data JSON, and the filenames are treated as immutable (a changed image gets a new filename).
- Before stamping it runs `tools/thumbs.py`, which writes 240 px copies of `role: "portrait"` photos to `media/thumbs/` under the original file name (so they are just as cacheable) and removes copies nobody uses. It also writes `media/small/`, a small copy of every picture shown on the photo wall, the home page, story and record cards and the "Places and history" wall (same path as the original without `media/`; whole frame; unused copies are only counted). Without Pillow it prints a note and skips; the cards then load the full photo.
- Writes `version.json` `{build, builtAt}`. `build` = sha256 over all stamped assets plus `data/*.json` and `michele-1903/data/*.json`; `builtAt` (UTC) changes only when `build` changes.
- Embeds the same build in `index.html` as `<meta name="site-build" content="...">` (index.html is not part of the hash).
- Idempotent: running it twice changes nothing. It exits non-zero if either page still references a local file without `?v=`.

## Update note (assets/js/app.js `updateCheck`)
- On load, on `visibilitychange` to visible, and on `focus` (at most once every 5 minutes) it fetches `version.json` with `cache: "no-store"`.
- If `build` differs from the page's `site-build` meta, a small dismissible "Updated, tap to refresh" note appears (bottom center). Tapping calls `location.reload()` once; nothing reloads automatically, it is shown at most once per page load, and there is no service worker.

Manual deploys: run `python3 tools/sanitize.py && python3 tools/stamp.py` before committing.

## Custom domain
The site is served at https://miorifamily.com/ (repo-root `CNAME` file, Pages custom domain). All paths are relative, so it works at the domain root and at the old /miori-family-tree/ path. sanitize.py, stamp.py and sync.sh never touch `CNAME`, `robots.txt` or the noindex meta.
