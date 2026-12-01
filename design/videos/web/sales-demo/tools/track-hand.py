#!/usr/bin/env python3
"""Track the hand cursor of the reference film: centre, box size and rotation per frame.

BGR squared difference with a mask against templates rendered from assets/hand.svg (the reference's off-white fill,
thin outline), searched near the last position; when lost, a coarse search of the whole frame. The video is split
into chunks processed in parallel. Usage: track-hand.py video.mp4 hand.svg out.json"""
import cv2, numpy as np, cairosvg, io, json, sys, re, os
from multiprocessing import Pool
from PIL import Image

H = 0.5
BOXES = [int(b * H) for b in (132, 140, 148, 156, 164, 172)]
ROTS = [-4, 0, 4, 8, 12, 16, 20]

def templates(svgpath):
    svg = open(svgpath).read()
    out = {}
    for b in BOXES:
        png = cairosvg.svg2png(bytestring=svg.encode(), output_width=b, output_height=b)
        base = Image.open(io.BytesIO(png)).convert("RGBA")
        for r in ROTS:
            im = np.array(base.rotate(r, resample=Image.BICUBIC, expand=True)).astype(np.float32)
            a = (im[:, :, 3] > 220).astype(np.float32)
            out[(b, r)] = (im[:, :, [2, 1, 0]], np.dstack([a, a, a]), im.shape[1], im.shape[0])
    return out

def search(T, img, keys, step=1):
    best = None
    for k in keys:
        tb, ta, w, h = T[k]
        if img.shape[0] < h or img.shape[1] < w: continue
        r = cv2.matchTemplate(img[::step, ::step], tb[::step, ::step], cv2.TM_SQDIFF, mask=ta[::step, ::step]) / ta[::step, ::step].sum()
        r[~np.isfinite(r)] = 1e9
        mn, _, ml, _ = cv2.minMaxLoc(r)
        if best is None or mn < best[0]: best = (mn, (ml[0] * step, ml[1] * step), k)
    return best

def work(args):
    src, svgpath, start, end = args
    T = templates(svgpath)
    coarse = [(b, r) for b in BOXES[1::2] for r in ROTS[::2]]
    cap = cv2.VideoCapture(src); fps = cap.get(cv2.CAP_PROP_FPS)
    cap.set(cv2.CAP_PROP_POS_FRAMES, start)
    res, prev = [], None
    for i in range(start, end):
        ok, fr = cap.read()
        if not ok: break
        g = cv2.resize(fr, None, fx=H, fy=H, interpolation=cv2.INTER_AREA).astype(np.float32)
        best = None
        if prev:
            (px, py), (pb, pr) = prev[1], prev[2]
            x0, y0 = max(0, int(px) - 60), max(0, int(py) - 60)
            win = g[y0:y0 + 210, x0:x0 + 210]
            keys = [(b, r) for b in BOXES for r in ROTS if abs(BOXES.index(b) - BOXES.index(pb)) <= 1 and abs(r - pr) <= 4]
            b = search(T, win, keys)
            if b and b[0] < 1400: best = (b[0], (b[1][0] + x0, b[1][1] + y0), b[2])
        if best is None and (i - start) % 4 == 0:
            c = search(T, g, coarse, step=2)
            if c and c[0] < 1600:
                (cx, cy), (cb, cr) = c[1], c[2]
                x0, y0 = max(0, cx - 40), max(0, cy - 40)
                b = search(T, g[y0:y0 + 190, x0:x0 + 190], [(bb, rr) for bb in BOXES for rr in ROTS if abs(bb - cb) <= 8 and abs(rr - cr) <= 4])
                if b: best = (b[0], (b[1][0] + x0, b[1][1] + y0), b[2])
        if best is None or best[0] >= 1400:
            res.append({"i": i, "t": round(i / fps, 4), "lost": True}); prev = None; continue
        err, (x, y), (box, rot) = best
        tb, ta, w, h = T[(box, rot)]
        res.append({"i": i, "t": round(i / fps, 4), "cx": round((x + w / 2) / H, 1), "cy": round((y + h / 2) / H, 1), "box": round(box / H), "rot": rot, "err": round(float(err), 1)})
        prev = best
    return res

if __name__ == "__main__":
    src, svgpath, out = sys.argv[1:4]
    cap = cv2.VideoCapture(src); n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)); fps = cap.get(cv2.CAP_PROP_FPS)
    k = os.cpu_count() or 4
    chunks = [(src, svgpath, n * j // k, n * (j + 1) // k) for j in range(k)]
    with Pool(k) as p: parts = p.map(work, chunks)
    frames = [f for part in parts for f in part]
    json.dump({"fps": fps, "frames": frames}, open(out, "w"))
    print(len(frames), "frames,", sum(1 for f in frames if f.get("lost")), "without hand")
