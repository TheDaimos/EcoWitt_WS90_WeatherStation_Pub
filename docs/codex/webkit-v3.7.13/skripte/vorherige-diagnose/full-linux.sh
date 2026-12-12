#!/bin/bash
set -euo pipefail
task=/mnt/c/Git/Work/Temp/wsp-webkit-3712
fast=/var/tmp/wsp-webkit-3712
pkill -TERM -f '^/var/tmp/wsp-webkit-3712/venv/bin/python -B /mnt/c/Git/Work/Temp/wsp-webkit-3712/run_layout.py ' || true
mkdir -p "$fast/current-lf" "$fast/v375-lf" "$fast/v3711-lf"
tar -xf "$task/source-de327b0-lf.tar" -C "$fast/current-lf"
tar -xf "$task/source-f58fad7-lf.tar" -C "$fast/v375-lf"
tar -xf "$task/source-92e6b64-lf.tar" -C "$fast/v3711-lf"
export PLAYWRIGHT_BROWSERS_PATH="$fast/browsers"
export PYTHONIOENCODING=utf-8
"$fast/venv/bin/python" -B "$task/run_layout.py" "$fast/current-lf" --label linux-lf-height-full --browser webkit --css "$task/candidate-height.css"
