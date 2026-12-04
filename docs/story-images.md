# Story images

Stories can carry an `images` array in `data/stories.json` (first used on `robert-purple-heart`, 2026-12-04). Each item:

`{id, src: "media/history/<file>.jpg", width, height, caption, credit, source (http(s) URL), license, scope, date?}`

## Build (tools/sanitize.py, `publish_story_images`)
- Copies only the listed files from `site-content/media/history/` to `media/history/`. Never from `artifacts/`; any other path fails the build.
- Fails if a file is missing, if `width`/`height` do not match the actual file, or if `caption`, `credit` or an http(s) `source` is missing.
- Strips EXIF/XMP/IPTC/GPS with exiftool, then fails if any JPEG in `media/history/` still carries metadata or changed size.

## UI (assets/js/app.js, assets/css/site.css)
- `normStoryImages` / `storyGalleryHTML`: figures after the story prose, in list order, uncropped (`height:auto`, no object-fit cover), `width`/`height` attributes plus `aspect-ratio`, `loading="lazy"`, alt text from the caption.
- Each image button has `max-width` equal to its natural width, so small images (e.g. 400x450) are never upscaled.
- Caption, credit (linked to `source`, `rel="noopener" target="_blank"`) and a license tag show under each image.
- Clicking opens the shared photo lightbox (`bindPhotoLightbox`) with prev/next, arrow keys, swipe and Escape, showing caption, credit link and license. Person and album lightboxes are unchanged.
- The old single `image` field on stories is left as it was and is not used for this.

# Person context photos (role "context")

First used on `eustace-gates` (S301, 2026-12-04). Person `photos[]` items with `role: "context"` are places and records, not likenesses.

## Build
- `publish_people_photos` skips context items; `publish_context_photos` validates them with the same rules as story images (shared `publish_history_images`): file under `site-content/media/history/` only, never `artifacts/`; stored width/height must match the file; caption, credit and an http(s) `source` required; EXIF/XMP/IPTC/GPS stripped and the build fails if any remain.

## UI
- A context photo is never a hero, portrait, avatar or thumbnail: the person hero uses only non-context photos (else the placeholder), `portraitOf` ignores them, and they are left out of `D.album`, so the album, home plates, tree portrait wall and album search entries never show them.
- Person page: non-context photos stay under "Archival & Family Plates"; context photos render in a separate "Places and records" section after them (the only section when all photos are context). Uncropped, natural aspect, width/height and aspect-ratio, lazy, max-width at natural width; caption, credit linked to `source` (noopener, new tab) and license.
- Lightbox order is family plates then context photos, with prev/next, arrows, swipe and Escape; context items show caption, credit link and license.

# Family-scope story images (scope "family")

Story `images[]` items with `scope: "family"` reuse an already-published people photo (first: louis-baptizes-steven; then coach-ej, arthur-rudwick-ireland, nick-million-pines, germantown-bauers). `validate_family_story_images` allows `source: null` only when the src is `media/people/<file>`, that file is listed in some person's `photos[]` (non-context), exists in the published tree, matches the stored width/height, and has no metadata. Anything else fails the build. Nothing is copied for them. The UI shows their credit as plain text (no link, no empty href) in the gallery and lightbox. All other story images (background, stalag-ivb) still need media/history/ and an http(s) source.
