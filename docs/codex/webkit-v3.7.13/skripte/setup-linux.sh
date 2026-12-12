#!/bin/bash
set -euo pipefail
task=/var/tmp/wsp-webkit-3713
mkdir -p "$task"
git init --bare "$task/gitmeta" >/dev/null
git --git-dir="$task/gitmeta" config core.autocrlf false
printf '%s\n' '/mnt/c/Users/ckoeh/OneDrive/Dokumente/ChatGPT/Wetter-Station-Premium/.git/objects' > "$task/gitmeta/objects/info/alternates"
git --git-dir="$task/gitmeta" worktree add --detach "$task/repo" 66fd1b5
git --git-dir="$task/gitmeta" worktree add --detach "$task/v3710" 26c97df
git --git-dir="$task/gitmeta" for-each-ref --format='REF %(refname)'
export PLAYWRIGHT_BROWSERS_PATH=/var/tmp/wsp-webkit-3712/browsers
/var/tmp/wsp-webkit-3712/venv/bin/python -m playwright install chromium
python3 -m venv "$task/venv165"
"$task/venv165/bin/python" -m pip install playwright==1.65.3 pillow PyYAML Jinja2
"$task/venv165/bin/python" -m playwright install webkit
