#!/usr/bin/env bash
# Re-copy Family's content into the site and redeploy when it changes.
cd "$(dirname "$0")/.." || exit 1
python3 tools/sanitize.py >/dev/null || exit 1
python3 tools/stamp.py >/dev/null || exit 1
if [ -n "$(git status --porcelain)" ]; then
  if grep -rqiE 'suicid|own life|took her life' data michele-1903/data; then echo "$(date) BLOCKED: sensitive text found"; exit 2; fi
  git add -A && git commit -qm "Content sync from family research ($(date '+%Y-%m-%d %H:%M %Z'))" && git push -q && echo "$(date) pushed"
else echo "$(date) no change"; fi
