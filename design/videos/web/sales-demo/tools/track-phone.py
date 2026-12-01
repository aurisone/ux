# Phone bezel per frame: the largest connected region of the bezel colour (#45587A ± 7) -> bounding box.
import cv2, numpy as np, json, sys
src, out = sys.argv[1:3]
H = 0.5
cap = cv2.VideoCapture(src); fps = cap.get(cv2.CAP_PROP_FPS)
res = []; i = 0
lo = np.array([122 - 7, 88 - 7, 69 - 7]); hi = np.array([122 + 7, 88 + 7, 69 + 7])  # BGR
while True:
    ok, fr = cap.read()
    if not ok: break
    g = cv2.resize(fr, None, fx=H, fy=H, interpolation=cv2.INTER_AREA)
    m = cv2.inRange(g, lo, hi)
    n, lab, st, _ = cv2.connectedComponentsWithStats(m, 8)
    if n > 1:
        k = 1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))
        x, y, w, h, a = st[k]
        res.append({"t": round(i / fps, 4), "x": int(x / H), "y": int(y / H), "w": int(w / H), "h": int(h / H), "area": int(a / H / H)})
    else:
        res.append({"t": round(i / fps, 4), "area": 0})
    i += 1
json.dump({"fps": fps, "frames": res}, open(out, "w"))
print(i)
