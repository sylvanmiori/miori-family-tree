# Research standards

The site is a family history, not a collection of guesses. These rules apply to every person, story, timeline event and caption.

## Cite every fact

- Every person, story and timeline event lists source ids from `data/sources.json`. Prose cites with `(S12, S34)` at the end of the sentence; the site turns those into links.
- A source entry says who made the record, what it is, when, where it was seen and what it does and does not say. Put the exact link in `urls`.
- Prefer the record over the summary of the record: a census page, baptism or naturalization record beats an index, which beats a family tree. Say which one you saw ("index only, image not viewed" is a real and useful caveat).
- Compiled online trees (Ancestry, FamilySearch Family Tree, WikiTree) are leads, not proof. They are cited under the single source id `FST` or their own entry, and anything that rests only on them is `unproven`.

## Grades

| Grade | Meaning | Fan chart color |
|---|---|---|
| confirmed | Two or more independent sources agree and at least one is a real record, or Steven or a close relative states it from personal knowledge. | `#7ec495` (green) |
| probable | One good record, a gravestone, or an indexed record whose image we have not viewed, and nothing contradicts it. | `#d9b468` (amber) |
| unproven | Family trees, hints, or legends only. Still needs a record. | `#cf867c` (rose) |
| unknown | Nothing found yet, or no grade set. Gray `#928a7c` is the fallback in `confColor`. | gray |

The three colors are also CSS variables (`--confirmed`, `--probable`, `--unproven`) and the function `confColor` in `app.js`. Keep all three places in sync if they ever change.

Two separate grades exist on a person:

- `confidence`: is this person real, correctly identified, and correctly placed in our tree?
- `parentLinkConfidence`: is the link from this person up to the listed father and mother solid? A person can be confirmed while the parent link is unproven (a confirmed grandfather whose own parents come only from a tree).

The grade on a story is the grade of its weakest important claim. A timeline event takes the grade of its record.

## Family testimony is a source

What Steven or a relative tells us counts as a source. Record it as its own source entry: who said it, who relayed it, the date, and whether any document was seen. For example, a father confirming the names of his own grandparents is testimony, so those identities can be `confirmed`, while exact dates stay as the best records or trees have them and the entry says so.

Testimony settles who someone is and what the family remembers. It does not turn a date from a tree into a record. Say which parts are which.

## Legends stay unproven

A family story ("he came over as a child", "she was a nurse in the war") is `unproven` until a record supports it. When a record contradicts the story, publish what the record says and say that the family belief differs, kindly and plainly. Never delete a legend that Steven told us; report where the records stand.

## Conflicts: keep both values

When sources disagree about a date, a name or a place:

1. Keep both values. Do not silently pick one.
2. Say it in `bio` or `notes` on the person ("Find a Grave says 10 December, the baptism record says 9 December"), with the source ids. `birth.note` and `death.note` are not displayed, so do not rely on them alone.
3. For a birth date conflict you want flagged on the page, add a record to `tools/overrides.json` under `conflicts.<personId>.birth` with each value, a label and its sources.
4. The headline value is the one backed by the better record, and the text says why.

## Never invent

- No invented people, dates, places, relationships, ids, links, quotes or source details. If you do not know, leave the field null and add an open question to the research notes.
- Do not turn a similar name into the same person without evidence. Two people may share a name (the data already has two relatives with the same first name that must stay separate).
- Do not extend a family line with a tree-only parent as if it were found. If a parent is only a tree hint, grade the link `unproven` or leave it out.
- Historic and "famous relative" claims need a record. Context history (a ship, a battle, a town) is labeled as background, never as something that happened to our person.
- Do not state a school, a place, who is sitting where, or a year from a photograph unless a family member said so or a record says so. Estimate dates from visible clues only, label them `inference` and explain in `dateNote`.

## Open questions

Anything uncertain goes into the private research notes as an open question with the next step (which record, which archive). Do not hide uncertainty in a confident sentence.

## What research is allowed

- Reading free public records and indexes is fine.
- Do not edit the FamilySearch tree, any other public tree, or any account, and do not email, message or call a relative, an archive or a stranger, unless Steven explicitly says to. Draft the request and give it to Steven.
- Record what you looked at and what you did not find. A negative search is a useful source entry.
