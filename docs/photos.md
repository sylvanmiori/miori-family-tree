# Family photographs

Photographs are listed on person records in `data/people.json` and stored as JPEGs in `site-content/media/people/`. Adding a new photo should take a data edit and a JPEG only. Do not change site code for an ordinary new picture, and never point `src` at `artifacts/`.

## The `photos` array

On a person object, `photos` is an optional array. Omit it when that person has no photograph. Each entry uses this shape:

- `id`: stable id for the picture (shared when the same file appears on more than one person, for example `ej-family-078`).
- `src`: path from the site-content root, always under `media/people/` and ending in `.jpg` or `.jpeg`.
- `width`, `height`: pixel size of the published file.
- `mime`: usually `image/jpeg`.
- `caption` (required): the text shown under the picture and used as alt text. Do not put a school or place name in the caption.
- `credit`: use `family-provided` for family pictures. The site displays this as "Family-provided".
- `source`: the source id (for example `S246`).
- `date`: a human date or range, such as `late 1920s` or `about 1935 to 1938`.
- `dateConfidence`: `family-provided`, `inference`, `derived`, or `probable`. An inference date is shown as an estimate, for example "about 1935 to 1938". A derived date is labeled Derived. A probable date is labeled Probable.
- `dateNote` (optional): a short note about how the date was judged. Do not name a school or place here.
- `role`: a short label such as `portrait`, `family`, `childhood`, `military`, `wedding`, or `career`. Only `portrait` is used as the small thumbnail on person cards and on the tree page portrait list. Any other value, including new or unknown roles like `career`, still appears as a normal gallery photograph (caption, credit, date, and lightbox). It is not treated as a portrait thumbnail. Future photos can use new role names without a code change. The fan chart stays text-only.
- `added`: `YYYY-MM-DD`, the date the photo was added to the site data. The Family Album lists each file once, sorted by `added` newest first. When two photos share the same `added` date, the Album keeps a stable tie-break: the order they first appear when walking `people.json`.

The same file may be listed on more than one person. Publish the JPEG once. The Album tags every person who has that `src`.

## Build rules

`tools/sanitize.py` reads every `photos[]` entry in `people.json`, copies only the referenced JPEGs from `site-content/media/people/`, and strips EXIF, GPS, XMP, and IPTC. The build fails with a clear error if a file is missing or a caption is empty. Files sitting in `media/people/` that no person lists are not published. Nothing is copied from `artifacts/`.

## Where photos appear

- Person pages: a responsive gallery with caption, credit, and date confidence. Tap or click to open a lightbox (arrows and Esc on desktop, swipe on a phone).
- Family Album (`#/album`): every photo once, with filters by person and by decade, and links to everyone in the picture.
- Person cards (Everyone), the tree page portrait list and the Family Tree cards: a small thumbnail only when `role` is `portrait`. The thumbnail loads a 240 px copy from `media/thumbs/` (same file name as the original), made by `tools/thumbs.py`, which `tools/stamp.py` runs. If the copy is missing the card falls back to the full photo, so nothing breaks; it is only slower.


## Sibling order

On a person record, optional `siblingOrder` is a 1-based number for birth order among brothers and sisters (for example Debbie 1, Ronnie 2, Marsha 3, Michelle 4). Use it when a birth year is not on file yet, or when you want a stable order. Do not invent a birth date just to sort the list.

Children lists follow these rules:

- If every child in the list has `siblingOrder`, the list is sorted by `siblingOrder` only. That is how E.J. and Marilyn's children stay Debbie, Ronnie, Marsha, Michelle even though only Michelle has a recorded birth date.
- Otherwise the list is sorted by birth date. `siblingOrder` breaks ties and orders children who have no date relative to each other.

Families with no `siblingOrder` keep their previous birth-date order.

Context photos (role "context", media/history/) are documented in docs/story-images.md; they are never used as a portrait or in the album.
