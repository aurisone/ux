#!/usr/bin/env bash
# Generate the background track with ElevenLabs Music (Creator plan: commercial use) into assets/music/podkres.mp3.
# The track ends in ~2 s of silence: it is cut off so the kit's loop has no gap. Needs ELEVENLABS_API_KEY.
set -euo pipefail
cd "$(dirname "$0")/.."
PROMPT='Calm, warm, modern corporate background music for a medical software tutorial video. Soft felt piano, gentle plucked guitar, light ambient pads, subtle soft percussion, optimistic and reassuring, steady tempo around 90 BPM, no vocals, no dramatic build-ups, unobtrusive under a voice-over, seamless loop-friendly ending.'
python3 -c 'import json,sys; print(json.dumps({"prompt": sys.argv[1], "music_length_ms": 120000, "force_instrumental": True}))' "$PROMPT" > .cache/music.json
curl -sS -X POST "https://api.elevenlabs.io/v1/music?output_format=mp3_44100_192" -H "xi-api-key: $ELEVENLABS_API_KEY" \
  -H "Content-Type: application/json" --data @.cache/music.json -o .cache/music-raw.mp3 --max-time 300
tools/bin/ffmpeg -v error -y -i .cache/music-raw.mp3 -t 117.5 -c:a libmp3lame -q:a 2 assets/music/podkres.mp3
echo "wrote assets/music/podkres.mp3"
