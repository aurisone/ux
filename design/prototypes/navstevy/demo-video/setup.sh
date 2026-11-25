#!/usr/bin/env bash
# One-shot setup for a cloud session: static ffmpeg, espeak-ng voice, kit deps, prototype server.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p tools/bin tmp
# ffmpeg 7 static (all filters: loudnorm, sidechaincompress, xfade, ebur128 …) from the imageio-ffmpeg wheel
pip download imageio-ffmpeg==0.6.0 --no-deps -d tmp -q
python3 - <<'PY'
import zipfile,glob,os
w=glob.glob('tmp/imageio_ffmpeg-*.whl')[0]; z=zipfile.ZipFile(w)
n=[x for x in z.namelist() if 'binaries/ffmpeg-linux' in x][0]
open('tools/bin/ffmpeg','wb').write(z.read(n)); os.chmod('tools/bin/ffmpeg',0o755)
PY
chmod +x tools/ffprobe && cp tools/ffprobe tools/bin/ffprobe
# placeholder Czech voice
python3 -m venv tts-venv && ./tts-venv/bin/pip install -q espeakng-loader
# kit
PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install --no-audit --no-fund
# prototype build served on :8787 (harness builds versions/*.jsx into dist/)
( cd .. && node harness/build.mjs v6 )
ls ../dist/*.html >/dev/null
( cd ../dist && nohup python3 -m http.server 8787 --bind 127.0.0.1 > ../demo-video/tmp/http.log 2>&1 & )
./assets/music/make-bed.sh
echo "ready: source .env.demo && npm run render -- --script"
