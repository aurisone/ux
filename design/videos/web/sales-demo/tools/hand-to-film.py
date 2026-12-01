#!/usr/bin/env python3
"""Hand track of the reference (track-hand.py output) -> tracks/hand.json for the film at 60 fps.

frames: [centre x, centre y, box, rotation, opacity] per 1/60 s; taps: the reference's tap moments (the hand shrinks
for ~0.2 s, then pops). Gaps where the tracker lost the hand are filled: at the start the hand rides in with the
phone (camera track), over the dark camera screen it dips below the frame edge (keys measured by eye), elsewhere
linear. Usage: hand-to-film.py hand-raw.json tracks/camera.json tracks/hand.json"""
import json, sys
raw, cam, out = sys.argv[1:4]
fr = json.load(open(raw))["frames"]
camera = json.load(open(cam))["camera"]
REST, ROT = 156, 12
pts = [(f["t"], f["cx"], f["cy"], f["box"]) for f in fr if not f.get("lost")]
MANUAL = [(19.0, 1035, 1070, REST), (20.4, 1000, 1060, REST)]  # hand partly below the frame over the camera screen
pts = sorted([p for p in pts if not 18.69 < p[0] < 21.0] + MANUAL)
VISIBLE = (0.75, 48.65, 49.35)  # appears with the phone; fades out with it

def at(t):
    if t <= pts[0][0]:
        # riding in with the phone: keep the offset to the phone centre it has at the first sighting
        c0, c = camera[round(pts[0][0] * 60)], camera[min(len(camera) - 1, round(t * 60))]
        return pts[0][1] + c[1] - c0[1], pts[0][2] + c[2] - c0[2], REST
    for a, b in zip(pts, pts[1:]):
        if a[0] <= t <= b[0]:
            p = (t - a[0]) / (b[0] - a[0]) if b[0] > a[0] else 0
            return a[1] + (b[1] - a[1]) * p, a[2] + (b[2] - a[2]) * p, a[3] if p < .5 else b[3]
    return pts[-1][1:]

taps, run = [], None
for f in fr:
    small = f.get("box", REST) < REST
    if small and run is None: run = [f["t"], f["t"]]
    elif small: run[1] = f["t"]
    elif run: taps.append(round((run[0] + run[1]) / 2, 3)); run = None
taps = sorted([t for t in taps if t < 40 or t > 45] + [32.32])  # 40.37 is a swipe start; 32.32 (Stop) is lost to the tracker
dur = fr[-1]["t"]
frames = []
for i in range(int(dur * 60) + 1):
    t = i / 60
    x, y, box = at(t)
    vis = min(1.0, max(0.0, (t - VISIBLE[0]) / 0.15)) * (1 - min(1.0, max(0.0, (t - VISIBLE[1]) / (VISIBLE[2] - VISIBLE[1]))))
    frames.append([round(x, 1), round(y, 1), box, ROT, round(vis, 3)])
json.dump({"fps": 60, "rest": REST, "taps": taps, "frames": frames}, open(out, "w"))
print(len(frames), "frames; taps", taps)
