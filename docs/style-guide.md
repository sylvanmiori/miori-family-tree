# Style guide

## Voice

- Plain, warm English. Short sentences. Write so a ten-year-old can follow it and an aunt will enjoy it. Explain a foreign word in passing ("Giacomo is Italian for James").
- Third person, always. The text is not spoken to a child and not spoken by a child.
- Never use the kids' point of view or family pet names as labels: no "Mom's", "Dad's", "Grandpa", "Grandma", "Great-Grandpa", "your grandfather", "you". Quoting a name the family really used is fine inside a sentence ("Her grandchildren called her Grandmom").
- Name the person first. Use a relationship only when it helps, and anchor it on Steven or Emmalie: "Emmalie's grandfather", "Steven's grandfather", "Emmalie's uncle Billy". Do not write "the kids' grandfather" or "Dad's father".
- Automatic subtitles do this for you. `app.js` computes the relationship line from the parent and spouse links and anchors it on Steven or Emmalie. For in-laws it reads, for example, "Wife of Emmalie's uncle Billy" and "Husband of Steven's aunt Marsha". The name in that phrase is the relative's `knownAs`, or the first given name when there is none. So set `knownAs` for in-laws and for anyone the family calls by another name.
- Do not write from the site's own point of view ("our tree", "we found") more than needed. Prefer facts.
- Keep tone kind about hard topics. Say what the records show. Do not speculate about private lives.

## Public copy

Everything in `bio`, `notes`, photo `caption` and `dateNote`, story text, timeline text, and source `title` and `detail` is public. Write every line as if the person, or their family, will read it.

- Living relatives get one or two warm, plain sentences: who they are and how they connect. No `notes`. No guesses at what initials or nicknames stand for, no "not a child of", no "do not mix with", no "not in the file", no "treated as living", no reasoning about how a parent link was inferred. That reasoning goes in the private research notes; the source ids stay in `sources`.
- No internal voice anywhere: no "Steven thinks", "Steven's guess", "Steven did not say who is sitting where", no instructions to ourselves ("Do not add", "Leave off"), no file paths (`artifacts/`, `documents/`, `sources/*.txt`), no conversation tags like `t93u`, no "must not be published".
- Deceased ancestors may keep real genealogy notes (grades, conflicts, unproven leads), written for a reader, not for the researcher.
- Photo date notes stay short: "Estimated from the children's ages", "From the camera's date stamp".
- `tools/check_data.py` fails on the common chatter phrases, and on any `notes` for a living person.

## Punctuation and format

- No em dashes, ever. No en dashes either. Use a comma, a period, parentheses, or the word "to" for ranges: "1902 to 1970", "about 1935 to 1938".
- Dates in prose: day month year ("17 December 1995", "5 Oct 1942" in compact notes). In data fields use `YYYY`, `YYYY-MM` or `YYYY-MM-DD`.
- Grade words are lowercase in data (`confirmed`, `probable`, `unproven`) and capitalized in badges.
- Names: nicknames in straight double quotes inside the name (`Nicole "Nikki" Hartman`). Keep a person's published spelling consistent across people, stories, captions and timeline text. Emmalie is spelled Emmalie.
- Stories: a human hook in the title, 1 to 6 short paragraphs (longer only when Steven asks, as with "The people our families enslaved"), citations at sentence ends as `(S12, S34)`. Start with the person, not with the research.
- Do not pad. If a fact is unknown, leave it out or say it plainly once.

## Design

- Light only (Steven's decision, December 2026). `color-scheme: light`, no dark theme and no switch. The one dark place is the photo viewer. The palette is in `:root` of `assets/css/site.css` (paper `--bg #f7f5ef`, cards `--card #fffefb`, ink `--text #26241f`, green accent `--accent #48604f`).
- Family line colors: Miori `#46795f`, Swindler `#a65f27`, Patterson `#41709c`, Thomas `#85599a`, each with a pale `-soft` version for fan wedges, cards and initials. Confidence colors: confirmed `#34704b`, probable `#86600f`, unproven `#a4453a`. Reuse the CSS variables; do not invent new colors for these meanings.
- Fonts: Source Serif 4 (headings and reading text) and Inter (buttons and small labels). No all-capitals labels, no widely spaced letters, nothing smaller than 13 px outside the fan chart.
- Layout: `assets/css/site.css` holds the page content styles. `assets/css/shell.css` loads after it and holds the floating header, the bottom bar on phones, the full-screen tree and map, the side panel, the photo and record walls and the photo viewer. The tree, map and single records fill the window; details open in the side panel (a sheet from the bottom on phones).
- Mobile first. Everything must work at 390 px wide and at 1440 px wide, with no horizontal scroll, no overlapping text and no clipped labels. The fan chart measures every label to fit its wedge, so test it after any name change.
- Keep the existing accessibility basics: skip link, labelled buttons, keyboard-operable lightbox (arrows, Escape), alt text from captions.
- Match the local code style (vanilla JS in one IIFE, strict mode, CSS custom properties). Add scoped changes. Do not introduce a framework, a bundler or a package manager.

## Images and captions

- Real photographs and real historical images only. No AI-generated or "reconstructed" historical images, no stock art posing as our family.
- Exception, Steven's decision of 2026-12-12: an AI-colorized or AI-sharpened copy of a real family photo may go up when Steven asks for it. Its caption starts with "AI Enhanced" and says the colors and details were filled in by software, its credit says "AI Enhanced", it is listed right after the original (which stays), and it is never used as a portrait or face picture. The first one is `sylvan-boxing-1949-ai-enhanced`.
- Family photos are provided by Steven (`credit: family-provided`). Outside images need a verified license (public domain, CC0, CC BY, CC BY-SA) read from the source page, the creator or institution as credit, a link to the exact source page, and a license label. CC BY and CC BY-SA require the attribution line to be visible next to the image.
- A caption says what the picture is, honestly. Use the pattern "Taken at X." or "General background, not X." when an image is not of our person or place. Examples in the data: "A surviving Tennessee log blockhouse (Fort Marr, about 1814), shown for comparison only. It is not Fort Wear." and "General background, not Robert's camp."
- If the family connection to the subject is unproven, say so in the caption.
- A map, church or landscape is never a portrait. Use `role: "context"` so it goes in "Places and records" and never becomes the hero picture.
- Do not guess a place, school, event or year from how a photo looks. Do not say who is sitting where unless Steven said. If you estimate a date from clues (clothing, apparent ages), label it `inference` and explain in `dateNote`. A caption does not name a school or a place unless Steven did.
- Never crop a photo. Publish the full frame at its natural aspect ratio (`width` and `height` set, `aspect-ratio`, `max-width` at natural size so small images are not stretched). The only crop allowed is the small round thumbnail on cards: a portrait, or a face picture cut from a family photo the person is in (see `photos.md`, "Face pictures").
- Photos are resized to at most 1600 px on the long edge, saved as JPEG with all metadata removed, and named `<slug>-<longest edge>.jpg`. Do not overwrite a published file with different pixels; give the new file a new name.
- Stories should include photos. Every story with a usable photo has an `images` list. If no photo exists, ask Steven for one and, if he agrees, add clearly labeled background images.
- Never publish a labeled reference copy, a funeral program page, or anything from the private originals folder.

## Words to avoid in copy

- Kid-perspective labels (see Voice).
- "Mystery", "legend" and "rumor" as decoration. Use them only when the grade is `unproven` and say why.
- Claims of fame or heroism that a record does not state. A Purple Heart on a stone is a Purple Heart; do not invent the battle.
