"""Measure the end-logo animation of the reference video, frame by frame.

Usage: python3 tools/track-logo.py <frames-dir> <t0> > tracks/logo-raw.json
<frames-dir> holds the reference frames at 60 fps (ffmpeg -ss <t0> -i master.mp4 -vf fps=60 dir/%04d.png).

The mark is modelled as the eight tuning forks of assets/logo-mark.svg: centre (cx, cy), scale u (px per
mark unit), radius R (fork pivot distance, units), spin phi (deg), fork turn theta (deg, 90 = tangential),
blur sigma (px) and opacity a. Each frame is fitted to the reference ink (alpha against the background),
starting from the previous frame's fit.
"""
import json
import math
import re
import sys
from pathlib import Path

import cairosvg
import cv2
import numpy as np
from scipy.optimize import minimize

ROOT = Path(__file__).resolve().parent.parent
BG = np.array([242, 195, 179], float)  # BGR
INK = np.array([124, 89, 68], float)  # #44597c, BGR
SS = 8  # sprite px per mark unit
DOWN = 3  # fit at a third of the resolution
WORD_FROM = 51.75  # the word mark is on screen below the mark from here
cv2.setNumThreads(1)

svg = (ROOT / "assets" / "logo-mark.svg").read_text()
PIVOT = float(re.search(r'data-pivot="([\d.]+)"', svg)[1])
fork0 = re.search(r'<g class="fork" data-ray="0">(.*?)</g>', svg)[1]
# Fork 0 points up; its sprite is centred on the pivot.
W, H = 14, 52
png = cairosvg.svg2png(
    bytestring=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{-W / 2} {-PIVOT - H / 2} {W} {H}" width="{W * SS}" height="{H * SS}">{fork0}</svg>'.encode()
)
SPRITE = cv2.imdecode(np.frombuffer(png, np.uint8), cv2.IMREAD_UNCHANGED)[:, :, 3].astype(np.float32) / 255


def render(p, shape):
    cx, cy, u, R, phi, theta, sigma, a = p
    out = np.zeros(shape, np.float32)
    for k in range(8):
        ang = math.radians(phi + 45 * k)
        px, py = cx + u * R * math.sin(ang), cy - u * R * math.cos(ang)
        s = u / SS
        M = cv2.getRotationMatrix2D((SPRITE.shape[1] / 2, SPRITE.shape[0] / 2), -(phi + 45 * k + theta), s)
        M[0, 2] += px - SPRITE.shape[1] / 2
        M[1, 2] += py - SPRITE.shape[0] / 2
        out = np.maximum(out, cv2.warpAffine(SPRITE, M, (shape[1], shape[0]), flags=cv2.INTER_AREA))
    if sigma > 0.3:
        out = cv2.GaussianBlur(out, (0, 0), sigma)
    return a * out


def ink_alpha(img):
    v = INK - BG
    return np.clip(((img.astype(float) - BG) @ v) / (v @ v), 0, 1).astype(np.float32)


def moments(al):
    ys, xs = np.nonzero(al > 0.03)
    w = al[ys, xs]
    cx, cy = (xs * w).sum() / w.sum(), (ys * w).sum() / w.sum()
    return cx, cy, math.sqrt((((xs - cx) ** 2 + (ys - cy) ** 2) * w).sum() / w.sum())


# rms ink radius of the resting mark at u = 1 (sets the scale guess from the image moments)
_rest = render([200, 200, 2, PIVOT, 0, 0, 0, 1], (400, 400))
RMS_UNIT = moments(_rest)[2] / 2


def fit(img, prev, t):
    al = ink_alpha(cv2.resize(img, (1920 // DOWN, 1080 // DOWN), interpolation=cv2.INTER_AREA))
    if t >= WORD_FROM:
        al = al[: int(575 / DOWN)]  # above the word mark
    if al.max() < 0.04:
        return None, 0
    cx, cy, rms = moments(al)
    u = rms / RMS_UNIT
    if prev is None:
        p = np.array([cx, cy, u, PIVOT, 0, 0, 1, 1.0])
        tries = [(0, 0), (0, 45), (0, 90), (22.5, 90), (0, -45)]
    else:
        p = prev.copy()
        p[0], p[1] = cx, cy
        if abs(math.log(u / p[2])) > 0.08:
            p[2] = u
        tries = [(0, 0)]
    half = int(min(rms * 3.2 + 12, 400))
    x0, y0 = max(0, int(cx) - half), max(0, int(cy) - half)
    target = al[y0 : int(cy) + half, x0 : int(cx) + half]
    best = None
    for d_phi, d_theta in tries:
        q0 = p.copy()
        q0[0] -= x0
        q0[1] -= y0
        q0[4] += d_phi
        q0[5] += d_theta
        cost = lambda q: float(((render(q, target.shape) - target) ** 2).sum()) + (1e3 if q[6] < 0 or q[7] < 0 or q[2] <= 0 or q[3] <= 0 else 0)
        r = minimize(cost, q0, method="Powell", options={"xtol": 1e-3, "ftol": 1e-7, "maxfev": 3000})
        if best is None or r.fun < best.fun:
            best = r
    q = best.x.copy()
    q[0] += x0
    q[1] += y0
    return q, best.fun


def run(args):
    files, t0, first = args
    rows, p = [], None
    for i, f in files:
        t = t0 + i / 60
        p, err = fit(cv2.imread(str(f)), p, t)
        if p is None:
            rows.append([round(t, 4), None, 0])
            continue
        cx, cy, u, R, phi, theta, sigma, a = p
        rows.append([round(t, 4), [round(cx * DOWN, 2), round(cy * DOWN, 2), round(u * DOWN, 4), round(R, 3), round(phi, 2), round(theta, 2), round(sigma * DOWN, 2), round(a, 3)], round(err, 3)])
        print(f"{t:.3f}", rows[-1][1], rows[-1][2], file=sys.stderr, flush=True)
    return rows


BOUNDS = [(None, None), (None, None), (0.02, 6), (8, 140), (None, None), (None, None), (0, 60), (0, 1.3)]


def penalty(q):
    return sum(1e4 * ((lo - v) if lo is not None and v < lo else (v - hi) if hi is not None and v > hi else 0) for v, (lo, hi) in zip(q, BOUNDS))


def follow(files, t0, seed, step, stride=1):
    """Track through a fast transition frame by frame from a well-fitted frame (seed, full-res units), trying
    several starts per frame (previous fit, its extrapolation, nudged spin / turn / scale / blur)."""
    to_fit = lambda q: np.array(q, float) / [DOWN, DOWN, DOWN, 1, 1, 1, DOWN, 1]
    hist = [to_fit(seed)]
    rows = []
    for i, f in files[::step][::stride]:
        t = t0 + i / 60
        al = ink_alpha(cv2.resize(cv2.imread(str(f)), (1920 // DOWN, 1080 // DOWN), interpolation=cv2.INTER_AREA))
        if t >= WORD_FROM:
            al = al[: int(575 / DOWN)]
        if al.max() < 0.03:
            rows.append([round(t, 4), None, 0])
            break
        prev = hist[-1]
        starts = [prev, prev + (prev - hist[-2]) if len(hist) > 1 else prev]
        for k, d in [(4, 8 * stride), (4, -8 * stride), (5, 15 * stride), (5, -15 * stride)]:
            q = prev.copy()
            q[k] += d
            starts.append(q)
        best = None
        for q0 in starts:
            cost = lambda q: float(((render(q, al.shape) - al) ** 2).sum()) + penalty(q)
            r = minimize(cost, q0, method="Powell", options={"xtol": 1e-2, "ftol": 1e-6, "maxfev": 1000})
            if best is None or r.fun < best.fun:
                best = r
        hist.append(best.x)
        q = best.x * [DOWN, DOWN, DOWN, 1, 1, 1, DOWN, 1]
        rows.append([round(t, 4), [round(float(v), 4) for v in q], round(best.fun, 3)])
        print(f"{t:.3f}", rows[-1][1], rows[-1][2], file=sys.stderr, flush=True)
    return rows


def main():
    from multiprocessing import Pool

    frames = list(enumerate(sorted(Path(sys.argv[1]).glob("*.png"))))
    t0 = float(sys.argv[2])
    if len(sys.argv) > 3 and sys.argv[3] == "--follow":
        # --follow <from t> <to t> <seed params json>
        a, b = (round((float(x) - t0) * 60) for x in sys.argv[4:6])
        part = frames[min(a, b) : max(a, b) + 1]
        stride = int(sys.argv[7]) if len(sys.argv) > 7 else 1
        json.dump({"pivot": PIVOT, "rows": follow(part, t0, json.loads(sys.argv[6]), 1 if b > a else -1, stride)}, sys.stdout)
        return
    n = int(sys.argv[3]) if len(sys.argv) > 3 else 8
    chunks = [frames[k * len(frames) // n : (k + 1) * len(frames) // n] for k in range(n)]
    with Pool(n) as pool:
        parts = pool.map(run, [(c, t0, k == 0) for k, c in enumerate(chunks)])
    json.dump({"pivot": PIVOT, "rows": [r for part in parts for r in part]}, sys.stdout)


if __name__ == "__main__":
    main()
