#!/usr/bin/env python3
"""Camera track of the reference film from its phone bezel boxes (phone-<lang>.json made by tools/track-phone.py).

Per output frame (60 fps): [zoom, centre x, centre y] of the phone on the 1920x1080 stage, where zoom 1 is the
phone at rest (bezel 472x994 px), measured wherever both sides and the top or the bottom of the bezel are in frame. Gaps are bridged with cubic curves that keep the speed at both ends (straight
lines would start and stop abruptly), then a light Gaussian removes the tracker's pixel-grid jitter.
The intro (phone sliding in, too blurred for the bezel tracker) is measured separately: tools/track-intro.py.
Usage: track-camera.py phone.json out.json"""
import json
import math
import sys

W1, H1 = 472, 994
SIGMA = 2.5  # frames
# A still shot reads as small zoom / position steps (the bezel width is measured on a 2 px grid): 466, 468, 470 px
# made the phone pulse. Frames within these tolerances for at least HOLD_MIN are held at their mean.
HOLD_TOL = (0.006, 4.0, 4.0)  # zoom, x px, y px
HOLD_MIN = 24  # frames
frames = json.load(open(sys.argv[1]))["frames"]
n = int(frames[-1]["t"] * 60) + 1
chan = [[None] * n for _ in range(3)]  # zoom, cx, cy
for f in frames:
    i = round(f["t"] * 60)
    if not 0 <= i < n or f.get("area", 0) < 20000 or f["w"] < 440 or f["x"] <= 2 or f["x"] + f["w"] >= 1918:
        continue
    z = f["w"] / W1
    if f["y"] > 2:
        cy = f["y"] + H1 * z / 2
    elif f["y"] + f["h"] < 1078:
        cy = f["y"] + f["h"] - H1 * z / 2
    else:
        continue  # neither end of the bezel in the frame: the width alone is unreliable (navy text joins the mask)
    chan[0][i], chan[1][i], chan[2][i] = z, f["x"] + f["w"] / 2, cy


def fill(c):
    known = [i for i, v in enumerate(c) if v is not None]
    def slope(i, d):  # per frame, from the measured frames on one side (d < 0: before, d > 0: after)
        j = i + d
        return (c[max(i, j)] - c[min(i, j)]) / abs(d) if 0 <= j < n and c[j] is not None else 0.0

    for a, b in zip(known, known[1:]):
        if b - a < 2:
            continue
        L = b - a
        d = c[b] - c[a]
        # monotone (Fritsch-Carlson): end slopes follow the net change and stay within 3x of it, so nothing overshoots
        m0, m1 = (min(abs(m), 3 * abs(d)) * (1 if d > 0 else -1) if m * d > 0 else 0.0 for m in (slope(a, -3) * L, slope(b, 3) * L))
        for i in range(a + 1, b):
            s = (i - a) / L
            h00, h10, h01, h11 = 2 * s**3 - 3 * s**2 + 1, s**3 - 2 * s**2 + s, -2 * s**3 + 3 * s**2, s**3 - s**2
            c[i] = h00 * c[a] + h10 * m0 + h01 * c[b] + h11 * m1
    for i in range(known[0]):
        c[i] = c[known[0]]
    for i in range(known[-1] + 1, n):
        c[i] = c[known[-1]]
    return c


def smooth(c):
    r = int(SIGMA * 3)
    k = [math.exp(-(j * j) / (2 * SIGMA * SIGMA)) for j in range(-r, r + 1)]
    return [sum(k[j + r] * c[min(n - 1, max(0, i + j))] for j in range(-r, r + 1)) / sum(k) for i in range(n)]


def hold_still_shots(chan, tols):
    i = 0
    while i < n:
        j = i + 1
        while j < n and all(max(c[i : j + 1]) - min(c[i : j + 1]) <= tol for c, tol in zip(chan, tols)):
            j += 1
        if j - i >= HOLD_MIN:
            for c in chan:
                mean = sum(c[i:j]) / (j - i)
                c[i:j] = [mean] * (j - i)
            i = j
        else:
            i += 1
    return chan


chan = [fill(c) for c in chan]
def bridge_blips(chan, tols, gap_max=60):
    """A short excursion between two holds at the same value (tracker noise, not a camera move) joins them."""
    runs, i = [], 0
    while i < n:
        j = i
        while j + 1 < n and all(c[j + 1] == c[i] for c in chan):
            j += 1
        if j - i + 1 >= HOLD_MIN:
            runs.append((i, j))
        i = j + 1
    for (a0, a1), (b0, b1) in zip(runs, runs[1:]):
        gap = range(a1 + 1, b0)
        same = all(abs(c[a0] - c[b0]) <= tol for c, tol in zip(chan, tols))
        near = all(abs(c[k] - c[a0]) <= 2 * tol for c, tol in zip(chan, tols) for k in gap)
        if len(gap) <= gap_max and same and near:
            for c in chan:
                c[a1 + 1 : b1 + 1] = [c[a0]] * (b1 - a1)
    return chan


# Zoom and position are held separately: the zoom also wobbles during a pan at full zoom.
for group in ([0], [1, 2]):
    sub, tols = [chan[k] for k in group], [HOLD_TOL[k] for k in group]
    for _ in range(3):  # neighbouring holds within the tolerance merge into one on the next pass
        sub = bridge_blips(hold_still_shots(sub, tols), tols)
    for k, c in zip(group, sub):
        chan[k] = c
chan = [smooth(c) for c in chan]
out = [[round(chan[0][i], 4), round(chan[1][i], 3), round(chan[2][i], 3)] for i in range(n)]
json.dump({"fps": 60, "camera": out}, open(sys.argv[2], "w"))
print(n, "frames")
