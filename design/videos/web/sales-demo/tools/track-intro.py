"""Measure the intro of the reference: the phone, already at its resting zoom, slides up from below while it fades in.

Usage: python3 tools/track-intro.py <frames-dir> tracks/camera.json
<frames-dir>: the first 1.3 s of the master at 60 fps (ffmpeg -t 1.3 -i master.mp4 -vf fps=60 dir/%03d.png).
The phone bbox tracker cannot follow this (the phone overfills the frame and is motion-blurred), so the vertical
offset is measured by correlating each frame's row profile with the resting frame. Where the phone is too faint to
measure, the slide is extrapolated (it decays exponentially). Rewrites the start of the camera track and adds
"intro": per-frame phone opacity.
"""
import json
import math
import sys
from pathlib import Path

import cv2
import numpy as np

BG = np.array([242, 195, 179], float)
frames = sorted(Path(sys.argv[1]).glob("*.png"))
cam_file = sys.argv[2]
cam = json.load(open(cam_file))

prof = lambda img: cv2.cvtColor(img, cv2.COLOR_BGR2GRAY).astype(float)[:, 600:1300].mean(1)
REST = len(frames) - 1
rest_img = cv2.imread(str(frames[REST]))
rest = prof(rest_img)
rest_ink = np.median(np.linalg.norm(rest_img[:, 600:1300].astype(float) - BG, axis=2))


def shift(p):
    best = (-2, 0)
    for s in range(0, 1080 - 150):
        a, b = p[s:] - p[s:].mean(), rest[: 1080 - s] - rest[: 1080 - s].mean()
        den = math.sqrt((a * a).sum() * (b * b).sum())
        if den > 1e-6 and (a * b).sum() / den > best[0]:
            best = ((a * b).sum() / den, s)
    return best


shifts, imgs = {}, []
for i, f in enumerate(frames):
    img = cv2.imread(str(f))
    imgs.append(img)
    c, s = shift(prof(img))
    if c > 0.85:
        shifts[i] = s
# The first reliable frame on: measured; before it: the exponential decay fitted to the first 0.15 s measured.
first = min(i for i in shifts if all(j in shifts for j in range(i, REST)))
k = math.log(shifts[first] / shifts[first + 9]) / 9
z, cx, cy = cam["camera"][REST]
for i in range(REST + 1):
    s = shifts[i] if i >= first else shifts[first] * math.exp(k * (first - i))
    cam["camera"][i] = [z, cx, round(cy + s, 3)]
# Opacity: how far the phone's screen is from the background, against the resting frame, over the rows it covers.
HALF = 440 * 472 / 426 * z  # phone half-height on stage
opacity = []
for i, img in enumerate(imgs):
    top = int(cam["camera"][i][2] - HALF) + 40
    rows = img[max(0, top) :, 600:1300].astype(float)
    ink = np.median(np.linalg.norm(rows - BG, axis=2)) if 1080 - top > 120 else 0.0
    opacity.append(round(min(1.0, float(ink / rest_ink)), 3))
first_seen = next(i for i, a in enumerate(opacity) if a > 0)
for i in range(first_seen):  # not on screen yet: continue the fade-in backwards
    opacity[i] = 0.0
cam["intro"] = opacity
json.dump(cam, open(cam_file, "w"))
print(f"slide measured from {first / 60:.3f} s ({shifts[first]} px), decay {k * 60:.2f}/s; opacity {opacity[:30]}")
