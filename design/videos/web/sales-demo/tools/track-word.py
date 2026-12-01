"""Measure the word mark ("auris one") of the reference end logo, frame by frame.

Usage: python3 tools/track-word.py <frames-dir> <t0> > tracks/word-raw.json
Fits the kit's word mark (assets/brand/logo.svg) to the reference ink below the mark:
centre (cx, cy), width w (px), blur sigma (px), opacity a.
"""
import json
import re
import sys
from pathlib import Path

import cairosvg
import cv2
import numpy as np
from scipy.optimize import minimize

ROOT = Path(__file__).resolve().parent.parent
BG = np.array([242, 195, 179], float)
INK = np.array([124, 89, 68], float)
DOWN = 2

logo = (ROOT.parent.parent / "assets" / "brand" / "logo.svg").read_text()
word = [d for d in re.findall(r'<path[^>]*d="([^"]+)"', logo) if float(re.match(r"M\s*(-?[\d.]+)", d)[1]) >= 33]
png = cairosvg.svg2png(bytestring=('<svg xmlns="http://www.w3.org/2000/svg" viewBox="40 0 110 32" width="2200" height="640">' + "".join(f'<path d="{d}"/>' for d in word) + "</svg>").encode())
a = cv2.imdecode(np.frombuffer(png, np.uint8), cv2.IMREAD_UNCHANGED)[:, :, 3]
ys, xs = np.nonzero(a > 0)
SPRITE = a[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1].astype(np.float32) / 255
ASPECT = SPRITE.shape[0] / SPRITE.shape[1]


def render(p, shape):
    cx, cy, w, sigma, al = p
    s = w / SPRITE.shape[1]
    M = np.array([[s, 0, cx - w / 2], [0, s, cy - w * ASPECT / 2]], np.float32)
    out = cv2.warpAffine(SPRITE, M, (shape[1], shape[0]), flags=cv2.INTER_AREA)
    if sigma > 0.3:
        out = cv2.GaussianBlur(out, (0, 0), sigma)
    return al * out


BOUNDS = [(None, None), (None, None), (100, 5000), (0, 60), (0, 1.3)]


def penalty(q):
    return sum(1e4 * ((lo - v) if lo is not None and v < lo else (v - hi) if hi is not None and v > hi else 0) for v, (lo, hi) in zip(q, BOUNDS))


def alpha(f):
    img = cv2.resize(cv2.imread(str(f)), (1920 // DOWN, 1080 // DOWN), interpolation=cv2.INTER_AREA)
    v = INK - BG
    al = np.clip(((img.astype(float) - BG) @ v) / (v @ v), 0, 1).astype(np.float32)
    al[: 570 // DOWN] = 0  # below the mark only
    return al


def main():
    """Backward from the settled word mark (last frame) to its first appearance, several starts per frame."""
    frames = sorted(Path(sys.argv[1]).glob("*.png"))
    t0 = float(sys.argv[2])
    hist, rows = [], []
    for i in range(len(frames) - 1, -1, -1):
        t = t0 + i / 60
        al = alpha(frames[i])
        if al.max() < 0.03:
            rows.append([round(t, 4), None, 0])
            break
        if not hist:
            ys, xs = np.nonzero(al > 0.3)
            hist.append(np.array([(xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2, xs.max() - xs.min(), 0.8, 1.0]))
        prev = hist[-1]
        starts = [prev, prev + (prev - hist[-2]) if len(hist) > 1 else prev]
        for k, d in [(2, prev[2] * 0.12), (2, -prev[2] * 0.1), (3, 3), (1, 10), (1, -10)]:
            q = prev.copy()
            q[k] += d
            starts.append(q)
        best = None
        for q0 in starts:
            r = minimize(lambda q: float(((render(q, al.shape) - al) ** 2).sum()) + penalty(q), q0, method="Powell", options={"xtol": 1e-3, "ftol": 1e-7, "maxfev": 2000})
            if best is None or r.fun < best.fun:
                best = r
        hist.append(best.x)
        cx, cy, w, sigma, a_ = best.x
        rows.append([round(t, 4), [round(cx * DOWN, 2), round(cy * DOWN, 2), round(w * DOWN, 2), round(sigma * DOWN, 2), round(a_, 3)], round(best.fun, 3)])
        print(f"{t:.3f}", rows[-1][1:], file=sys.stderr, flush=True)
    json.dump({"rows": rows[::-1]}, sys.stdout)


if __name__ == "__main__":
    main()
