#!/bin/bash
set -euo pipefail
python3 -m venv /mnt/c/Git/Work/Temp/wsp-webkit-3712/venv-linux
/mnt/c/Git/Work/Temp/wsp-webkit-3712/venv-linux/bin/python -m pip install playwright==1.66.0 pillow
export PLAYWRIGHT_BROWSERS_PATH=/mnt/c/Git/Work/Temp/wsp-webkit-3712/browsers-linux
/mnt/c/Git/Work/Temp/wsp-webkit-3712/venv-linux/bin/python -m playwright install --with-deps webkit
