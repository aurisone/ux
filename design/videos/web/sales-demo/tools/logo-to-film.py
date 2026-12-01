#!/usr/bin/env python3
"""Logo fits of the reference (track-logo.py, track-word.py) -> tracks/logo.json for the film at 60 fps.

Usage: logo-to-film.py <mark fits...> --word <word fit> > tracks/logo.json
Each mark fit file holds rows [t, [cx, cy, u, R, phi, theta, sigma, a] | null, error]; later files win where
they overlap (the sequential --follow runs through the fast transitions over the parallel first pass). Bad fits
(lost frames) are dropped and bridged, spin and turn are unwrapped (the mark repeats every 45 deg), everything is
lightly smoothed, and opacity is normalised so the resting mark is 1.
"""
import json
import math
import sys

T0, T1 = 49.8, 53.9
REST_A = {"mark": 1.065, "word": 1.008}  # fitted opacity of the resting mark / word (the model's own anti-aliasing)
REST_BLUR = {"mark": 1.6, "word": 1.1}

args = sys.argv[1:]
word_file = args[args.index("--word") + 1]
mark_files = [a for a in args[: args.index("--word")]]
n = round((T1 - T0) * 60) + 1
idx = lambda t: round((t - T0) * 60)


def good_mark(p, err):
    return p is not None and 0.5 < p[2] < 6 and p[7] <= 1.3 and err < 400


mark = [None] * n
for f in mark_files:
    rows = [r for r in json.load(open(f))["rows"] if r[1] is not None]
    span = range(max(0, idx(min(r[0] for r in rows))), min(n, idx(max(r[0] for r in rows)) + 1))
    for i in span:  # a later pass owns its whole span
        mark[i] = None
    for t, p, err in rows:
        i = idx(t)
        if 0 <= i < n and good_mark(p, err):
            mark[i] = list(p)
word = [None] * n
for t, p, *_ in json.load(open(word_file))["rows"]:
    i = idx(t)
    p = p and (p[0] if isinstance(p[0], list) else p)
    if 0 <= i < n and p and p[3] < 5 and abs(p[0] - 960) < 40:  # before the word appears the fit grabs the mark
        word[i] = list(p)


def unwrap(rows, k, period):
    prev = None
    for r in rows:
        if r is None:
            continue
        if prev is not None:
            r[k] += period * round((prev - r[k]) / period)
        prev = r[k]


unwrap(mark, 4, 45)


def bridge(rows):
    """Linear fill of short gaps between measured frames (never before the first or after the last)."""
    known = [i for i, r in enumerate(rows) if r is not None]
    for a, b in zip(known, known[1:]):
        for i in range(a + 1, b):
            p = (i - a) / (b - a)
            rows[i] = [x + (y - x) * p for x, y in zip(rows[a], rows[b])]


def smooth(rows, sigma=1.0):
    r = int(3 * sigma)
    k = [math.exp(-(j * j) / (2 * sigma * sigma)) for j in range(-r, r + 1)]
    out = []
    for i, row in enumerate(rows):
        if row is None:
            out.append(None)
            continue
        acc, wsum = [0.0] * len(row), 0.0
        for j in range(-r, r + 1):
            q = rows[i + j] if 0 <= i + j < len(rows) else None
            if q is not None:
                acc = [x + k[j + r] * y for x, y in zip(acc, q)]
                wsum += k[j + r]
        out.append([round(x / wsum, 4) for x in acc])
    return out


bridge(mark)
bridge(word)
# The first measurable frame is already a faint glow: fade it in over 0.1 s instead of popping in.
def fade_in(rows, frames):
    first = next(i for i, r in enumerate(rows) if r)
    for j in range(1, frames + 1):
        if first - j >= 0:
            rows[first - j] = rows[first][:-1] + [rows[first][-1] * (1 - j / (frames + 1))]


fade_in(mark, 6)
fade_in(word, 2)
mark, word = smooth(mark), smooth(word)
for r in mark:
    if r:
        r[7] = round(min(1.0, r[7] / REST_A["mark"]), 4)
for r in word:
    if r:
        r[4] = round(min(1.0, r[4] / REST_A["word"]), 4)
# The word was measured until it settled; from there it fades out together with the mark.
last = max(i for i, r in enumerate(word) if r)
for i in range(last + 1, n):
    if mark[i]:
        word[i] = word[last][:4] + [round(word[last][4] * mark[i][7] / mark[last][7], 4)]
pivot = json.load(open(mark_files[0]))["pivot"]
json.dump({"t0": T0, "fps": 60, "pivot": pivot, "restBlur": REST_BLUR, "mark": mark, "word": word}, sys.stdout)
