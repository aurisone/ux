#!/usr/bin/env python3
"""Camera track of the reference film from its phone bezel boxes (phone-<lang>.json made by tools/track-phone.py).

Per output frame (60 fps): [zoom, centre x, centre y] of the phone on the 1920x1080 stage, where zoom 1 is the
phone at rest (bezel 472x994 px). Frames where the bezel is cut by the frame edges are interpolated.
Usage: track-camera.py phone.json out.json"""
import json, sys
W1, H1 = 472, 994
frames = json.load(open(sys.argv[1]))["frames"]
known = []
for f in frames:
    if f.get("area", 0) < 20000 or f["w"] < 440: continue
    z = f["w"] / W1
    cx = f["x"] + f["w"] / 2
    if f["y"] > 2: cy = f["y"] + H1 * z / 2
    elif f["y"] + f["h"] < 1078: cy = f["y"] + f["h"] - H1 * z / 2
    else: continue
    known.append((f["t"], z, cx, cy))
def at(t):
    if t <= known[0][0]: return known[0][1:]
    for a, b in zip(known, known[1:]):
        if a[0] <= t <= b[0]:
            p = (t - a[0]) / (b[0] - a[0]) if b[0] > a[0] else 0
            return tuple(x + (y - x) * p for x, y in zip(a[1:], b[1:]))
    return known[-1][1:]
dur = frames[-1]["t"]
out = [[round(v, 3) for v in at(i / 60)] for i in range(int(dur * 60) + 1)]
json.dump({"fps": 60, "camera": out}, open(sys.argv[2], "w"))
print(len(out), "frames;", len(known), "measured")
