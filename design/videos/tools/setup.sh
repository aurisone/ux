#!/usr/bin/env bash
# One-shot setup for a cloud session: static ffmpeg (+ ffprobe shim) and the kit's dependencies.
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p tools/bin .cache
pip download imageio-ffmpeg==0.6.0 --no-deps -d .cache -q
python3 - <<'PY'
import zipfile, glob, os
w = glob.glob(".cache/imageio_ffmpeg-*.whl")[0]
z = zipfile.ZipFile(w)
n = [x for x in z.namelist() if "binaries/ffmpeg-linux" in x][0]
open("tools/bin/ffmpeg", "wb").write(z.read(n))
os.chmod("tools/bin/ffmpeg", 0o755)
PY
cp tools/ffprobe tools/bin/ffprobe
PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install --no-audit --no-fund
echo "ready: source .env.demo && npm run render -- --script"
