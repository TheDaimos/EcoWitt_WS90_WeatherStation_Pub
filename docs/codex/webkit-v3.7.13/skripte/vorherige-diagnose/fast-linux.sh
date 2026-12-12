#!/bin/bash
set -euo pipefail
task=/mnt/c/Git/Work/Temp/wsp-webkit-3712
fast=/var/tmp/wsp-webkit-3712
python3 -m venv "$fast/venv"
"$fast/venv/bin/python" -m pip install playwright==1.66.0 pillow
mkdir -p "$fast/current" "$fast/v375" "$fast/browsers"
tar -xf "$task/source-de327b0.tar" -C "$fast/current"
tar -xf "$task/source-f58fad7.tar" -C "$fast/v375"
cp -a "$task/browsers-linux/." "$fast/browsers/"
export PLAYWRIGHT_BROWSERS_PATH="$fast/browsers"
export PYTHONIOENCODING=utf-8
"$fast/venv/bin/python" -B "$task/probe.py" "$fast/current" --label linux-fast-carousel --width 1440 --height 900 --carousel --quiet
