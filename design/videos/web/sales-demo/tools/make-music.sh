#!/usr/bin/env bash
# Music bed for the 53.9 s film from the licensed bg-track-music.mp3 (40.9 s; not in git: the brand team has it).
# The reference repeats one 12.66 s phrase so the track's own ending lands on the film's end: cut at a bar
# (14.24 s) and continue from one phrase earlier (1.58 s). Usage: tools/make-music.sh path/to/bg-track-music.mp3
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .cache
ffmpeg -v error -y -i "$1" -filter_complex \
  "[0:a]atrim=0:14.24,asetpts=N/SR/TB[a];[0:a]atrim=1.58,asetpts=N/SR/TB[b];[a][b]acrossfade=d=0.04:c1=tri:c2=tri,aresample=48000[m]" \
  -map "[m]" .cache/music.wav
echo "wrote .cache/music.wav"
