#!/usr/bin/env bash
# Contact sheet per scene MP4: one frame every 2 s, 4 columns.
source "$(dirname "$0")/.env.demo"
mkdir -p out/review
for f in out/[0-9][0-9]-*.mp4; do
  id=$(basename "$f" .mp4)
  d=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$f")
  rows=$(python3 -c "import math;print(max(1,math.ceil($d/2/4)))")
  ffmpeg -v error -y -i "$f" -vf "fps=1/2,scale=480:-1,tile=4x${rows}:padding=4:color=white" -frames:v 1 "out/review/sheet-$id.jpg"
  echo "$id ${d}s -> sheet-$id.jpg"
done
