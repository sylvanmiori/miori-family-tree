# spouseIds

A person record in `data/people.json` may include `spouseIds`, an optional array of other person ids. Use it when two people are married (or were married) even if they have no shared child on the tree, and to give a stable order when someone has more than one spouse.

## Shape

```
"spouseIds": ["emmalie"]
```

```
"spouseIds": ["chuck-hartman", "lance-crabtree"]
```

Omit the field when no spouse is on file. An empty array is allowed but is the same as omitting it.

Ids must already exist as `id` values in `people.json`. Pairs should be reciprocal: if Marsha lists Lance, Lance should list Marsha. The array order is the order the site uses on the person page.

## Build checks

`tools/sanitize.py` reads `spouseIds` after it copies `people.json`.

- If an id is missing from `people.json`, the build fails with a clear error and does not finish.
- If a pair is not reciprocal, the build continues and prints a warning for each one-way link. Fix the data when you can.

These checks do not invent spouses, and they do not rewrite the arrays.

## How the site uses the field

The relationship engine treats `spouseIds` as spouses, together with spouses inferred from a shared child (a `fatherId` and `motherId` on a child record). Explicit `spouseIds` are listed first, in data order; a spouse known only from a shared child is appended if not already listed.

When two parents were not married, or no record says they were, list each one in the other's `notMarriedTo`. They are still drawn side by side in the family tree, but the page says "Had a child with" and the relationship labels do not call them husband and wife.

On a person page, a Spouse line (or Spouses, when there is more than one) links to each spouse in that order. The same people also appear in the Family section. Steven and Emmalie have no relationship subtitle of their own, but each still shows the Spouse line.

In-law subtitles use the spouse link. For example, Lance Crabtree and Doug Petter are shown as "Husband of Steven's aunt Marsha". The name of the blood relative is their knownAs (the same value the site stores as nickname when the data uses that field) when Family provided one, and otherwise their first given name. So Beth Patterson is "Wife of Emmalie's uncle Billy", and Robert Breland Roseberry is "Husband of Emmalie's 1st cousin Heather".
