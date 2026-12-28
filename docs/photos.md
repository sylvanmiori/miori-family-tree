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
- Photos (`#/album`): every photo once on a wall of uncropped pictures, oldest first, with a year slider and filters by person, family line and decade.
- Person cards (Everyone), the tree page portrait list and the Family Tree cards: a small thumbnail only when `role` is `portrait`. The thumbnail loads a 240 px copy from `media/thumbs/` (same file name as the original), made by `tools/thumbs.py`, which `tools/stamp.py` runs. If the copy is missing the card falls back to the full photo, so nothing breaks; it is only slower.
- Person cards (Everyone) and the Family Tree cards, for someone with no portrait: a round face picture when the person has an `avatar` (see below). The tree page portrait list stays portraits only.

## Lines from the records

A person's page shows the actual line about them from each record page they are on (ship list, census, court paper), under Records. It comes from `data/records.json` by itself: every entry in `lines` with a `person` gets a strip, and maps are left out. `tools/thumbs.py` cuts the strip into `media/strips/<record id>-<box>.jpg`; the box is in the file name, so moving it makes a new file. The page itself is never changed, and the text above the strips says each one is cut from the full page. A tap opens the record on that line (`#/records/<id>?line=2`, counted from 0). `stripSrc` in `records.js` and `strip_name` in `thumbs.py` must make the same name.

## Face pictures (`avatar`)

The photo wall, home strip, story cards and record cards load a copy about 520 px high from `media/small/` (made by the same tool, never cropped). Tapping one opens the full picture: the small copy shows first and the full one replaces it. In code use `smallAttrs(src)`; it falls back to the full picture when the copy is missing.

Most relatives have no solo portrait, so their card can show a small round face cut from a family photo they are already in. This is the one crop the site allows (style guide: small round thumbnails); the photo itself is never changed and still shows in full everywhere else.

- Data: on the person, `"avatar": {"photo": "<photo id>", "x": 412, "y": 118, "size": 150}`. `photo` must be one of that person's own `photos` (not a context photo), and `x`, `y`, `size` are a square in pixels of that file. `tools/check_data.py` checks both.
- File: `tools/thumbs.py` (run by `stamp.py`) writes `media/thumbs/faces/<person id>-<x>-<y>-<size>.jpg`, at most 160 px, no metadata. The box is in the file name, so moving it makes a new file and no cache shows the old one. Files no one uses are deleted.
- Only use a face when the caption names the person in a way that places them (left to right, "holding", "back row", the only man, and so on). If the caption does not say which face is whose, leave the card with initials. Faces of other people's young children (nieces, nephews, cousins' children) are left off; Steven and Emmalie's own children have faces.
- A face that is too small or blurry to recognize (under about 50 px in the photo) is not worth showing.
- Prefer a recent, clear, front-facing photo. A childhood photo is fine when it is the clearest one there is.
- A person who later gets a real `portrait` photo shows that instead; the `avatar` is then unused and can be removed.


## Sibling order

On a person record, optional `siblingOrder` is a 1-based number for birth order among brothers and sisters (for example Debbie 1, Ronnie 2, Marsha 3, Michelle 4). Use it when a birth year is not on file yet, or when you want a stable order. Do not invent a birth date just to sort the list.

Children lists follow these rules:

- If every child in the list has `siblingOrder`, the list is sorted by `siblingOrder` only. That is how E.J. and Marilyn's children stay Debbie, Ronnie, Marsha, Michelle even though only Michelle has a recorded birth date.
- Otherwise the list is sorted by birth date. `siblingOrder` breaks ties and orders children who have no date relative to each other.

Families with no `siblingOrder` keep their previous birth-date order.

Context photos (role "context", media/history/) are documented in docs/story-images.md; they are never used as a portrait or in the album.
