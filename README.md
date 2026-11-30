# Steven Miori's Family Tree

A static, data-driven family history site for the Miori family, hosted on GitHub Pages.

- Main site: `index.html` (dark mode). All content renders from `data/*.json`.
- Exhibit: `michele-1903/` "Michele Miori: The Journey to America, 1903".
- `tools/sanitize.py` copies research content into the site and applies the privacy rules
  (no home addresses, sensitive details excluded, em dashes removed).

No build step: open `index.html` through any static web server.
The site asks search engines not to index it (`robots.txt` and a `noindex` meta tag).
