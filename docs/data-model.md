# Data model

All site content lives in `data/*.json`. The browser reads these files directly (`fetch`, no cache), so a wrong shape shows up as a missing or blank section rather than an error. The files are written by the build with one-space indentation and non-ASCII characters kept as is; keep that formatting so diffs stay small.

Counts at the time of writing: 189 people (44 living), 306 sources, 82 timeline events, 12 stories, 58 places.

## Ids

- Person ids: lowercase kebab-case, usually the name (`robert-wear`). Add a birth year when two people would collide (`nathaniel-gates-1712`). A few core ids are short: `steven`, `emmalie`, `louis`, `michelle`, and the four children `gibson`, `pearson`, `jamesyn`, `ellisyn`.
- Never rename a person id once published. Links people have shared, story `people` lists, timeline `people` lists, parent links and photo records all use it. The browser has no alias list for people.
- Story ids: kebab-case (`robert-purple-heart`). If a story id must change, add the old id to `STORY_ALIAS` in `assets/js/app.js`.
- Source ids: see "sources.json" below.

## people.json

Top level:

| Field | Meaning |
|---|---|
| `title` | Site title text. |
| `generated` | `YYYY-MM-DD` of the last data build. |
| `note` | A running changelog string. It is not shown on the site. Keep new entries short and free of private detail. |
| `confidenceKey` | Tooltip text for `confirmed`, `probable`, `unproven`, `unknown`. |
| `fanChart` | Fan chart settings (below). |
| `people` | The array of person records. |

`fanChart`:

- `center`: `{label, ids, ahnentafel: 1}`. `ids` are the four children shown at the center.
- `numbering`: a sentence describing the ahnentafel scheme (documentation only).
- `quarters`: names the four grandparent sides (documentation only, the code does not read it).
- `lines`: map of `line` key to a display label (for example `"thomas": "Thomas (Mississippi and Alabama)"`). The person page shows "Family line" only when the person's `line` is a key here. Collateral lines such as `hartman` and `crabtree` have no entry, so they show no line label.
- `unknownSlots`: array of `{ahnentafel, generation, side, label, sex}` for ancestors we know must exist but have not found. The chart draws a "Not yet identified" wedge for each. Remove an entry when the person is added.

### Person record

All of these keys are present on every record in the current data unless marked optional.

| Field | Type | Notes |
|---|---|---|
| `id` | string | See Ids. |
| `name` | string | Full name as we publish it. A nickname goes in straight quotes: `Douglas "Doug" Petter`. Married women: the married name, with the maiden name in parentheses when known: `Pearl Pauline (Reach) Thomas`. |
| `knownAs` | string or null | The short name the family uses (`Nick`, `Aunt Lee`, `Honey`). The site stores it as `nickname`. It is shown as "Known as" and is the name used in in-law subtitles. |
| `sex` | `"M"`, `"F"` | Needed for labels such as "nephew". If missing, the code guesses it from whether the person is listed as someone's father or mother. Set it explicitly. |
| `living` | boolean | `true` for any person who may be alive. See `privacy.md`. |
| `birth`, `death` | object or null | `{date, place, note?}`. `death` is null for living people. `date` is `YYYY`, `YYYY-MM` or `YYYY-MM-DD`, or free text such as `c. 1790` or `about 1851`. The year is parsed from it. `note` is stored but **not displayed**. Use `null` when nothing is known, not an empty object. |
| `fatherId`, `motherId` | string or null | Person ids. These links drive the tree, the fan chart, siblings, children lists and relationship labels. |
| `siblingOrder` | number (optional) | 1-based birth order among siblings, used only when dates are missing. See `photos.md`. |
| `spouseIds` | array of ids (optional) | Reciprocal pairs. See `spouse-ids.md`. |
| `notMarriedTo` | array of ids (optional) | The other parent of a child when the records show no marriage. Put it on both people. The page then says "Had a child with" instead of "Spouse". |
| `cameFrom` | object (optional) | `{flag, text, confidence, sources}`. Puts a flag on the fan chart, and a line in the side panel, for someone who came to America. Give it only to the first direct ancestor on each line known to have come, not to children who came with their parents or to people who stayed behind. `flag` is `it`, `ie`, `fr`, `de`, `ch`, `eng`, `sct`, or `?` when the records do not settle the country. `text` is one sentence that starts "Came from", with the old name of the country where it differs, and a year only when a source supports it. Anything but `confirmed` draws a dashed edge, and `unproven` is paler too. No record of the country means no flag. The drawings are in `FLAGS` in `tree.js`. |
| `marriage` | object (optional) | `{spouseId, date, place?, confidence, sources}` as used for one couple. The page reads `date`, `place` and `spouse` (a display string) to print "Married ...". `spouseId` is data only, so a record with only `spouseId` prints the date alone. The timeline shows the marriage once, from the husband's record (records on women are ignored for the timeline), and its badge uses the marriage's own `confidence`, falling back to the person's. |
| `generation` | number | Generations counted from the four children (children are 1, Steven and Emmalie 2). For direct ancestors it equals `floor(log2(ahnentafel)) + 1`. For relatives who are not direct ancestors it is the level of their own generation (Steven's brother and sister share Steven's level, 2). |
| `ahnentafel` | number or null | Fan chart slot, counted from the children as 1: Steven is 2, Emmalie 3, a person's father is 2n and mother is 2n+1. Null for relatives who are not direct ancestors. The browser recomputes slots from `fatherId` and `motherId`, so the stored number is for people and research files. Keep them consistent. |
| `directAncestor` | boolean | True for the children, Steven, Emmalie and everyone in the fan. |
| `side` | string | `kids`, `parents`, or one of the four quarters: `miori` (Steven's father's side), `swindler` (Steven's mother's side), `patterson` (Emmalie's father's side), `thomas` (Emmalie's mother's side). Sets the color in the fan chart. |
| `line` | string | Surname line within a side (`miori`, `magnia`, `brown`, `bauer`, and so on). Must be a key of `fanChart.lines` to show a label. |
| `relationToKids` | string or null | Research-file label such as `great-great-grandparent`. Only a fallback. The visible subtitle is computed, for example "Steven's great-grandfather", "Wife of Emmalie's uncle Billy". Never write kid-perspective text here. |
| `confidence` | `confirmed`, `probable`, `unproven` | Confidence that this person is who we say they are and belongs where we put them. Drives the badge and the fan chart color. |
| `parentLinkConfidence` | grade or null | Confidence in the link from this person up to `fatherId` and `motherId`. Null when the person has no parents on file. Shown on the person page as "Parent link certainty". Every record with a parent link should carry a grade (see Known gaps below). |
| `bio` | string | The biography, markdown allowed. Source references written as `(S12, S34)` become links. This is the main text of the page. |
| `notes` | string or null | Extra research notes. If `bio` exists and `notes` differs, `notes` appears in a collapsed "Archival & Research Notes" box. If `bio` is empty, `notes` is shown as the biography. This is where conflicts and cautions go. |
| `sources` | array of source ids | Ids from `sources.json` (`S0`, `S279`, `FST`). Every person needs at least one. |
| `photos` | array (optional) | See below. |
| `avatar` | object (optional) | The round face picture on Family Tree and Everyone cards for someone with no `portrait` photo: `{"photo": <id of one of this person's own photos>, "x", "y", "size"}`, a square in pixels of that photo. See `photos.md`, "Face pictures". |

Fields the code supports but the data does not use today: `burial` (`{date, place}`), `occupation`, `military`, `maiden`, `facts`, `fun_facts`, `photo`. Do not add other ad hoc fields. Any unrecognized string field on a person is printed on the page as a labelled fact.

Illustrative record (invented person, real shape):

```json
{
  "id": "example-person",
  "name": "Example Person",
  "knownAs": null,
  "sex": "F",
  "living": false,
  "birth": {"date": "1902", "place": "Wharton County, Texas", "note": "A family tree says 1903."},
  "death": {"date": "1979", "place": null},
  "fatherId": "example-father",
  "motherId": "example-mother",
  "generation": 5,
  "ahnentafel": 19,
  "relationToKids": "great-great-grandparent",
  "side": "miori",
  "line": "thornhill",
  "directAncestor": true,
  "confidence": "confirmed",
  "parentLinkConfidence": "unproven",
  "bio": "Example text. The year comes from a family tree. (S279)",
  "notes": null,
  "sources": ["FST", "S279"]
}
```

### Person photos (`photos[]`)

Two kinds, told apart by `role`.

Family photographs (any role except `context`), files in `media/people/`:

`{id, src, width, height, mime, caption, credit, source, date, dateConfidence, dateNote?, role, added}`

- `src`: `media/people/<slug>-<longest edge>.jpg`. Filenames are treated as immutable: a changed image gets a new filename.
- `credit`: `family-provided` (shown as "Family-provided").
- `source`: a source id (for example `S258`).
- `dateConfidence`: `family-provided`, `inference`, `derived` or `probable`. `inference` shows as "Estimate: about ...", `derived` as "Derived", `probable` as "Probable". `dateNote` explains the reasoning in one or two sentences.
- `role`: `portrait` (the only role used as a card thumbnail and hero), or a label such as `family`, `childhood`, `wedding`, `military`, `career`. Unknown labels are fine.
- `added`: `YYYY-MM-DD`. The Album sorts by it, newest first.
- The same `src` may be listed on several people. The Album shows it once and tags everyone.

Context photographs (`role: "context"`), files in `media/history/`:

`{id, src, width, height, mime, role: "context", caption, credit, source (http or https URL), license, date}`

These are places, maps and records, never likenesses. They are skipped by the hero, thumbnails and the Album, and appear in a "Places and records" section. See `story-images.md`.

Example (from a real record):

```json
{"id": "tennessee-government-map-1795", "src": "media/history/tennessee-government-map-1795.jpg",
 "width": 1600, "height": 964, "mime": "image/jpeg", "role": "context",
 "caption": "Tennessee as mapped in 1795 ... A period map, not a family record. Our family's link to Robert Wear is unproven.",
 "credit": "John Reid, from surveys by Daniel Smith (1795); Library of Congress, public domain",
 "source": "https://commons.wikimedia.org/wiki/File:A_map_of_the_Tennessee_government,_formerly_part_of_North_Carolina._LOC_99446175.jpg",
 "license": "Public domain", "date": "1795"}
```

## stories.json

Top level: `{note, stories: [...]}`. Story record:

| Field | Notes |
|---|---|
| `id` | kebab-case, permanent. |
| `title` | Plain title, third person. |
| `side` | `miori`, `swindler`, `patterson` or `thomas`. Used for the filter chips and the colored dot. Use `all` for a story that belongs to every line: it is labelled "All four family lines", has no dot, and shows under each line that has a person in `people`. |
| `people` | Array of person ids. Unresolvable ids are dropped silently, so check them. |
| `confidence` | Grade for the story as a whole (the weakest important claim decides). |
| `paragraphs` | Array of strings, markdown allowed. Put `(S12, S34)` citations at the end of sentences. The first paragraph gets a drop cap. A long story can start an entry with `## Heading`, a blank line, then the text. |
| `sources` | Array of source ids, listed under "Sources cited". |
| `images` | Optional array of photos. The first one opens the story and the rest follow the text in order, in a captioned gallery with a lightbox. A photo with `after` sits beside the text instead. Shape below. |
| `link` | Optional relative URL (the Michele story uses `michele-1903/`) shown as a button. |
| `quote` | Optional `{text, cite}`. |
| `summary`, `year` | Optional card teaser and era label. Not used in current data. |

Do not use the old single `image` string field. It renders as a bare picture with no caption or credit.

Story image shape (`images[]`):

`{id, src, width, height, caption, credit, source, license, scope, date?}`

- `scope: "family"`: the file is a family photograph already published under `media/people/` (listed on a person's `photos`). `source` may be null. `credit` still required (`"Miori family photograph"` style) and `license` says who shared it.
- Any other `scope` (the current data uses `background`, and `stalag-ivb` for images taken at that camp): a historical image in `media/history/` that needs an http or https `source` URL, `credit` and `license`.
- `width` and `height` must equal the real file size or the build fails.
- `large` (optional): `{src, width, height}` of a bigger copy of the same picture. The page shows `src`; the photo viewer opens `large`, so small print can be read when zoomed in. Use it for maps and documents.
- `after` (optional): a number. `after: 3` puts the picture right below the third entry in `paragraphs`. Two pictures with the same number sit side by side. If you add or remove a paragraph, check these numbers.

## timeline.json

Top level: `{note, events: [...]}`. Event:

`{date, year, title, detail, side, people, confidence, sources}`

- `date`: `YYYY`, `YYYY-MM` or `YYYY-MM-DD`. `year`: the number used for sorting.
- `detail`: one or two plain sentences, may be empty.
- `side`: a quarter name, or `kids` and `parents` (those two get no color).
- `people`: person ids. `sources`: source ids.
- The browser also creates an automatic birth, death and marriage event for each person from their record. It skips the automatic one when a curated event for the same person and year already matches the words born, died or marries. So a curated event with the person in `people` replaces the automatic one.
- Events are not required for every person. Use them for moments worth reading about.

## sources.json

Top level: `{note, sources: [...]}`. Source record:

`{id, type, kind, title, detail, urls[], confidence?}`

- `id`: `S<number>` for research sources, `C<number>` for historical context used by the Michele exhibit, and the single id `FST` for the user-contributed FamilySearch tree (compiled by other people, never proof by itself).
- `type`: free text (`family research`, `census`, `obituary`, `image set`, and so on). `kind`: a coarser group (`record`, `grave memorial`, `compiled tree`, `secondary`, `family-provided`, `obituary`, `images`, `primary`, ...).
- `title`: the citation (who, what, where, when). `detail`: the longer description, including what the source does and does not say and the date it was read. `urls`: links. Put the exact record link in `urls`, not only in the text.
- A source for family testimony records who said it, who relayed it and the date, and whether any document was seen (see `S279`-style entries).

### Source numbering

- The numbers come from the private research file's source list, not from this repo. They are global and permanent. Never reuse or renumber one.
- Take the next number after the highest one in the private list, counting research-only sources. At the time of writing the highest is S304.
- `sources.json` has intentional gaps. Those numbers belong to sources kept only in the private research file (rejected matches, hypotheses, or material Steven chose not to publish). Do not fill a gap.
- The main app only auto-links `S` and `C` ids with up to three digits. If numbering ever reaches S1000, update the regular expressions in `srcLinks` in `app.js` and `exhibit.js` first. Also, `FST` is linked automatically only in the exhibit, not in the main app, though it still appears in source lists.
- Every `sources` id on a person, story or event must exist in `sources.json`. The build does not check this, so run the check in `workflow.md`.
- Sources about images: one source per image set, listing each file, its URL and its license (for example the entries for the Robert Thomas story images and the Eustace Gates place photos).

## places.json

`{note, michele1903Route, places: [...]}`. A place: `{id, name, lat, lon, group, coordSource, note}`.

- `name` is matched against the free-text birth, death and event places to put people on the map, so use the same wording the people records use. Parenthetical text in `name` is ignored when matching.
- `group` is usually a quarter name (the data also uses `route`, `ship` and `family` for the exhibit). `coordSource` is where the coordinates came from (a Wikipedia article). Coordinates are approximate town centers, never a street address.
- `michele1903Route`: `{order: [place ids], legs: [{from, to, mode, status}]}` for the exhibit's animated map. Every land leg is marked `inference`; only the sea crossing is documented.

## Small files

- `facts.json`: `{note, facts: [...]}`. Short notes for the home page's "From the Research Desk" box. Each is a plain string or `{text, person, label?}`: `text` repeats a fact already on the site and ends with its source ids, which become links; `person` is an id that adds a "Meet ..." link; `label` overrides the name in that link (otherwise a quoted nickname in the name, then the first given name). Use only deceased people.
- `records.json`: `{note, records: [...]}`, the record pages at `#/records`. Each record has `id`, `title`, `date`, `place`, `intro`, `pages` (images already published on this site, with their real `width` and `height`), `people` (person ids), `lines`, `credit`, `license`, `sources` and an optional `link`. An optional `kind: "map"` puts the record in the "Old maps" group, which sorts itself by year. Each line has `box: [x, y, width, height]` as fractions of all the pages laid side by side, a `title`, a `text` and an optional `person`; tapping it zooms to the box. Text repeats only what our captions, transcriptions and sources already say. Leave out street addresses and house numbers. `tools/check_data.py` checks the ids, images and boxes.
- `site.json` can include `biographyIllustrations`, keyed by person id. For each section starting with a Markdown level-three heading in the bio (or one entry for a plain bio), supply `{photo, caption?}` using a photo id on that person, `{quote, attribution, source}`, or an empty object. The short caption is for the biography only. The full caption and dating notes stay in the gallery and viewer. Use blank lines between paragraphs. Without illustrations, the text column is centered.
- `site.json` also holds `discoveries`. Each has a unique story id in `story`, an existing image id from that story in `image`, a question, an answer, and a list of that story's source ids. The order determines the next discovery. Pick a photo that can be featured, preserving the original credit and caption.
- `selmaRates.cities` in `site.json` holds initial prices in cents before tax from image 262 of S424. Each row gives station weekday, station night or Sunday, person weekday, person night or Sunday.
- `site.json`: optional settings object. `homeHero` sets the home page photograph, shown unframed and uncropped: `{src, srcSmall?, webp?, webpSmall?, width, height, caption, credit, source, license, link?, linkLabel?}`. It currently uses the exhibit's Statue of Liberty photograph, about 1900 (Library of Congress, public domain, already credited in `michele-1903/data/credits.json`), and links to the exhibit. Steven's preference: no close-up faces of people who are not our family here. Without `homeHero`, the home page falls back to a family album photo in a frame. Other keys such as `center_ids` are possible; the fan chart settings come from `people.json`.
- `overrides.json`: written by the build from `tools/overrides.json`. Do not edit the copy in `data/`. Shape: `{conflicts: {<personId>: {birth: {values: [{date, label, sources}], note}}}}`. Only a `birth` conflict is supported. It adds a "Records differ" flag and box to the person page. For any other field, describe the conflict in `bio` or `notes`.

## michele-1903/data

`editorial.md` (the article, with `[VERIFIED]`, `[FAMILY]`, `[CONTEXT]`, `[INFERENCE]` labels at the start of paragraphs), `timeline.json`, `specs.json`, `media.json`, `credits.json` (one record per image with creator, license, attribution and source links), and `manifest/index.json` generated by the build. The exhibit shares `../data/sources.json`. Keep the four labels honest: they are how readers tell a record from a guess.

## Known gaps in the current data

- Every person with parents on file has a `parentLinkConfidence` except the four children and Steven, where the parents are certain and null is acceptable (graded 2026-12-04).
- The `note` field inside `birth` and `death` is invisible on the site. Anything a reader needs belongs in `bio` or `notes`. As of 2026-12-04 every date conflict recorded in those notes is also stated in `notes` with its sources.
