# Steven Miori's Family Tree

A static, data-driven family history website for the Miori family: Steven Miori, his wife Emmalie, their children Gibson, Pearson, Jamesyn and Ellisyn, and the relatives who came before them. It is hosted on GitHub Pages, shared by link with family, and kept out of search engines on purpose.

Live site: https://sylvanmiori.github.io/miori-family-tree/ (moving to miorifamily.com).

## What is here

- `index.html`, `assets/`: the main site. A fan chart, people pages, a photo album, family stories, a timeline, a map, a kinship calculator, a quiz and a source list. Everything renders in the browser from `data/*.json`. There is no build step and no package manager.
- `data/`: people, stories, timeline, sources and places.
- `media/`: the published photos (`people/` for family photos, `history/` for historical images with credits).
- `michele-1903/`: an exhibit, "Michele Miori: The Journey to America, 1903".
- `tools/`: `sanitize.py` (privacy rules and image checks), `check_data.py` (integrity checks), `stamp.py` (cache-busting), `sync.sh`.

To look at it locally, serve the folder with any static server (for example `python3 -m http.server`) and open `index.html`. It needs internet access for fonts and a few CDN scripts.

## Working on it

Read these in order. They are written so an AI coding agent or a new helper can continue the work without any earlier context.

1. [CLAUDE.md](CLAUDE.md) (also pointed to by [AGENTS.md](AGENTS.md)): what the project is, the golden rules, where things live.
2. [docs/data-model.md](docs/data-model.md): every field in every data file.
3. [docs/research-standards.md](docs/research-standards.md): citing, grading confirmed, probable and unproven, handling conflicts and legends.
4. [docs/privacy.md](docs/privacy.md): what must never be published.
5. [docs/style-guide.md](docs/style-guide.md): voice, design, images and captions.
6. [docs/workflow.md](docs/workflow.md): how a change flows, how to add a person, story, photo or source, the QA checklist, and deploy.

Topic notes: [photos](docs/photos.md), [story and context images](docs/story-images.md), [spouse links](docs/spouse-ids.md), [caching and the update notice](docs/caching.md).

## The short version of the rules

Cite every fact and grade it. Never invent anyone. Keep private details out. No em dashes. Plain, warm, third-person writing. Real images with credits only. Keep the site unlisted. Ask Steven before contacting anyone or publishing anything new about living people.
