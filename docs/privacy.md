# Privacy

This repository is public, and the site is shared by link with family. Treat everything in `data/`, `media/`, `michele-1903/` and `docs/` as readable by anyone. The site is not listed in search engines, but that is not security.

## Never publish

- Home addresses, street names with numbers, rural route or box numbers, or coordinates that point at a house. Places go no finer than a town or a cemetery.
- Phone numbers, personal email addresses, account names and logins, and Social Security numbers.
- Military service or Army serial numbers. A specific serial is stripped by the build and the build fails if it appears anywhere in the published files.
- Causes of death, for anyone. This includes illnesses and accidents, and especially anything about self-harm, which is also scrubbed by the build. Write that a person died, when and where, not how. Details stay in the private research notes.
- Scans of private documents: obituaries, funeral programs, service records, certificates about recent people. Cite them as sources and use the facts, do not publish the page images. Cropped portraits taken from a funeral program stay unpublished unless Steven says yes for that specific image.
- Anything from the private `artifacts/` originals folder, and any "labeled" reference copy of a photo (a copy where names or numbers have been written on the picture).
- Names of people Steven chose to keep off the site, and records he chose to withhold. A short private exclusion list is kept in a private config file outside this repo (path in `MIORI_PRIVATE_EXCLUSIONS`, set by `tools/sync.sh`) and enforced by `tools/sanitize.py`. Do not name those people or records in docs, commit messages, issues or code comments.
- Names of hospice staff, caregivers or other private individuals who appear in documents.

## Living people

- `living: true` for anyone who may be alive.
- Default for a living person: full name, relationship, and nothing else. No birth date, no birth year, no place, no residence. The page then shows only "Living".
- Dates currently shown by Steven's choice: the four children (full dates), Steven (birth year), and Steven's parents (full dates), and Jim and Rebecca Patterson's wedding date, 16 August 1974 (Steven's OK, 2026-12-12). Do not extend this to anyone else. A new exception needs Steven's explicit OK for that person.
- Children who may be minors (for example great-grandchildren in the extended family) are shown with a name and "Living", nothing more.
- Photos of living people come only from Steven or his family and are added only with his OK.
- Do not publish a living person's cause of anything, health, finances, marital trouble, or anything said in confidence.
- Before adding a new living person, check Steven wants them named. Names from an obituary of someone else are not automatic permission.

## Images

- Only JPEG copies with all metadata removed live in `media/people/` and `media/history/`. The build runs `exiftool -all=` on each (with a Pillow fallback) and then fails if EXIF, XMP, IPTC or GPS data remains.
- Only files that a record in `data/` points at are published. A stray file is not copied by the build.
- Family photographs were provided by Steven for this site. Do not publish photos from other sources of living people without his approval.

## Searching and sharing

- `index.html` and `michele-1903/index.html` contain `<meta name="robots" content="noindex, nofollow">` and `robots.txt` disallows everything. These must stay.


## What the build enforces, and what it does not

`tools/sanitize.py` (when it runs from the private source) does these things:

- Drops any key whose name looks like an address (address, street, zip, postal and similar).
- Removes sentences that mention self-harm, poison, overdose, or "cause of death" or "manner of death", except sentences that only say a source gives no cause. A harmless sentence containing one of those words is deleted too, so read the "scrubbed_sentences" count in the build output.
- Removes sentences saying a cause of death is kept in the private research file.
- Drops cause-like keys on records matched by the private config.
- Applies exact replacements from the private config (for example, reducing a place of death to the city).
- Does not publish the internal changelog `note` on the people.json package.
- Replaces em dashes with commas in all copy.
- Strips identifiers listed in the private config (with or without separators) and fails if any form of them, or any forbidden term from the config, survives in the published tree. It fails closed: no readable config, no build.
- Never copies a file with "sensitive" in its name.
- Validates photo files, sizes, captions, credits and metadata (see `workflow.md`).

It does not detect phone numbers, Social Security numbers, living people's birth dates, minors, or most causes of death. Those depend on review and on the greps in `workflow.md`. If you work without the private source, none of the copy-time rules run, so you are the filter.

## If something private gets published

Remove it from the working tree, tell Steven immediately, and tell him that git history keeps old versions. Removing it from history is a separate, deliberate step for Steven to approve. Do not describe the removed item in the commit message.
