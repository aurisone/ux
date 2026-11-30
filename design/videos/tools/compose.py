#!/usr/bin/env python3
"""Card-style compositor: the recorded app in a rounded card on the brand background, an auto-zoom camera that
follows the focus marks of the take (rings, hovers, clicks), the scene title top-left, karaoke captions and a
blur dissolve between scenes.

Usage: compose.py OUT.mp4 SCENE_DIR [SCENE_DIR ...]
  SCENE_DIR = out/<slug>/<scene-id> (take.json); its audio is taken from out/<slug>/<scene-id>.mp4.
Needs takes recorded with DEMO_STYLE=card (no captions in the page) and ideally DEMO_CAPTURE=1.5 (sharp zoom).
Fonts: Bagoss from the auris-app checkout (AURIS_APP_DIR, default ../auris-app next to the ux repo).
"""
import json, math, os, subprocess, sys
from bisect import bisect_right
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H, FPS = 1920, 1080, 30
BG = (181, 197, 244)          # lavender
NAVY = (57, 78, 113)
BEIGE = (250, 247, 244)
YELLOW = (251, 231, 157)
CARD = (150, 132, 1620, 911)  # x, y, w, h  (16:9)
RADIUS = 26
ZOOM_MAX = float(os.environ.get("DEMO_ZOOM_MAX", "1.2"))  # gentle; 1 = no zoom
SMALL = 0.3                   # zoom only to targets smaller than this share of the frame width and height
HOLD_MS = 2600                # a focus mark keeps the camera this long unless a newer one comes
BRIDGE_MS = 2500              # ...or until the next mark, if it comes within HOLD_MS + BRIDGE_MS
LEAD_MS = 180                 # the camera starts moving slightly before the action
TAU_S = 0.2                   # two cascaded smoothers: an S-shaped, ~0.7 s camera move
FADE_S = 0.45                 # blur dissolve between scenes

APP = os.environ.get("AURIS_APP_DIR") or next(
    d for d in [os.path.expanduser("~/auris-app"), os.path.join(os.path.dirname(__file__), "../../../../auris-app")]
    if os.path.isdir(os.path.join(d, "src/assets/fonts")))
font = lambda w, size: ImageFont.truetype(os.path.join(APP, f"src/assets/fonts/BagossStandard-{w}.ttf"), size)
TITLE_FONT, CAP_FONT = font("Medium", 46), font("Regular", 30)


def ease_track(samples, tau=TAU_S):
    """Two cascaded exponential smoothers over per-frame targets: starts and stops gently."""
    a = 1 - math.exp(-1 / (FPS * tau))
    out, s1, s2 = [], samples[0], samples[0]
    for v in samples:
        s1 = tuple(p + (q - p) * a for p, q in zip(s1, v))
        s2 = tuple(p + (q - p) * a for p, q in zip(s2, s1))
        out.append(s2)
    return out


def camera(take, n_frames, fw, fh):
    """Per output frame: (zoom, cx, cy) in source-frame pixels."""
    k = fw / take["viewport"]["width"]
    marks = sorted((m["ms"] - take["inMs"], m) for m in take.get("focus", []))
    times = [t for t, _ in marks]
    targets = []
    for i in range(n_frames):
        t = i * 1000 / FPS + LEAD_MS
        j = bisect_right(times, t) - 1
        z, cx, cy = 1.0, fw / 2, fh / 2
        # Stay in while the next mark is close: no zoom-out/zoom-in ping-pong between two steps.
        near_next = j + 1 < len(times) and times[j + 1] - times[j] < HOLD_MS + BRIDGE_MS
        if j >= 0 and (t - times[j] < HOLD_MS or near_next):
            m = marks[j][1]
            rw, rh = m["width"] * k, m["height"] * k
            small = rw < SMALL * fw and rh < SMALL * fh
            z = max(1.0, min(ZOOM_MAX, 0.5 * fw / max(rw, 1), 0.5 * fh / max(rh, 1))) if small else 1.0
            cx, cy = (m["x"] + m["width"] / 2) * k, (m["y"] + m["height"] / 2) * k
        targets.append((z, cx, cy))
    out = []
    for z, cx, cy in ease_track(targets):
        hw, hh = fw / z / 2, fh / z / 2
        out.append((z, min(max(cx, hw), fw - hw), min(max(cy, hh), fh - hh)))
    return out


def wrap(words, width):
    lines, cur = [], []
    for w in words:
        if cur and CAP_FONT.getlength(" ".join(cur + [w])) > width:
            lines.append(cur)
            cur = []
        cur.append(w)
    lines.append(cur)
    if len(lines) == 2 and len(lines[1]) < 3:  # balance a short last line
        lines = [lines[0][:-1], [lines[0][-1]] + lines[1]] if len(lines[0]) > 3 else lines
    return lines


def caption(layer, text, current, bottom):
    """Navy pill; spoken words beige, the current word (index) yellow, the rest dimmed."""
    words = text.split()
    lines = wrap(words, 1180)
    lh, pad_x, pad_y = 41, 30, 14
    width = max(CAP_FONT.getlength(" ".join(l)) for l in lines) + 2 * pad_x
    height = lh * len(lines) + 2 * pad_y
    x0, y0 = (W - width) / 2, bottom - height
    d = ImageDraw.Draw(layer)
    d.rounded_rectangle((x0, y0, x0 + width, y0 + height), 18, fill=NAVY + (242,))
    n = 0
    for li, line in enumerate(lines):
        x = (W - CAP_FONT.getlength(" ".join(line))) / 2
        for w in line:
            col = YELLOW + (255,) if n == current else BEIGE + ((255,) if n < current else (150,))
            n += 1
            d.text((x, y0 + pad_y + li * lh), w, font=CAP_FONT, fill=col)
            x += CAP_FONT.getlength(w + " ")


def current_word(text, timed, ms, dur_ms):
    """Index of the word being said: the voice's word timings when the caption has the same words as the voice
    (a respelled word such as a URL changes the count), else an estimate by word length."""
    words = text.split()
    if timed and len(timed) == len(words):
        return sum(1 for w in timed if w["startMs"] <= ms) - 1 if ms < timed[-1]["endMs"] + 150 else len(words)
    said, n = max(0.0, ms / max(dur_ms, 1)) * sum(len(w) + 1 for w in words), 0
    for i, w in enumerate(words):
        n += len(w) + 1
        if said < n:
            return i
    return len(words)


def card_mask():
    m = Image.new("L", CARD[2:], 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, CARD[2] - 1, CARD[3] - 1), RADIUS, fill=255)
    return m


def shadow():
    s = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    x, y, w, h = CARD
    ImageDraw.Draw(s).rounded_rectangle((x, y + 18, x + w, y + h + 18), RADIUS, fill=NAVY + (70,))
    return s.filter(ImageFilter.GaussianBlur(28))


class Scene:
    def __init__(self, d):
        self.dir = d
        self.take = json.load(open(os.path.join(d, "take.json")))
        t = self.take
        self.frames = [(f["atMs"] - t["inMs"], f["file"]) for f in t["frames"]]
        self.times = [a for a, _ in self.frames]
        self.dur = (t["outMs"] - t["inMs"]) / 1000
        self.n = int(round(self.dur * FPS))
        fw, fh = Image.open(self.frames[0][1]).size
        self.cam = camera(t, self.n, fw, fh)
        self.cues = [((c["startMs"] - t["inMs"]) / 1000, (c["endMs"] - t["inMs"]) / 1000, c["text"], c["clip"].get("words")) for c in t["cues"]]
        self.audio = d.rstrip("/") + ".mp4"
        self._img = (None, None)

    def source(self, t):
        j = max(0, bisect_right(self.times, t * 1000) - 1)
        f = self.frames[j][1]
        if self._img[0] != f:
            self._img = (f, Image.open(f).convert("RGB"))
        return self._img[1]

    def layer(self, i, mask, shade):
        """RGBA layer (everything but the background) for frame i."""
        t = i / FPS
        src = self.source(t)
        if self.take.get("bleed"):
            out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
            out.paste(src.resize((W, H), Image.BICUBIC), (0, 0))
            self.captions(out, t, H - 40)
            return out
        z, cx, cy = self.cam[min(i, self.n - 1)]
        w, h = src.width / z, src.height / z
        view = src.resize(CARD[2:], Image.BICUBIC, box=(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2))
        out = shade.copy()
        out.paste(view, CARD[:2], mask)
        if self.take.get("title"):
            ImageDraw.Draw(out).text((CARD[0] + 4, 44), self.take["title"], font=TITLE_FONT, fill=NAVY + (255,))
        self.captions(out, t, CARD[1] + CARD[3] - 28)
        return out

    def captions(self, out, t, bottom):
        for a, b, text, timed in self.cues:
            if a - 0.05 <= t < b + 0.35:
                caption(out, text, current_word(text, timed, (t - a) * 1000, (b - a) * 1000), bottom)
                break


def blend(bg, layer, scale=1.0, blur=0.0, alpha=1.0):
    if scale != 1.0:
        s = layer.resize((round(W * scale), round(H * scale)), Image.BILINEAR)
        layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        layer.paste(s, ((W - s.width) // 2, (H - s.height) // 2))
    if blur > 0.3:
        layer = layer.filter(ImageFilter.GaussianBlur(blur))
    if alpha < 1:
        layer.putalpha(layer.getchannel("A").point(lambda v: int(v * alpha)))
    bg.alpha_composite(layer)


def main():
    out, *dirs = sys.argv[1:]
    scenes = [Scene(d) for d in dirs]
    mask, shade = card_mask(), shadow()
    fade = int(FADE_S * FPS)
    tmp = out + ".video.mp4"
    enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                            "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", tmp], stdin=subprocess.PIPE)
    base = Image.new("RGBA", (W, H), BG + (255,))
    for si, sc in enumerate(scenes):
        nxt = scenes[si + 1] if si + 1 < len(scenes) else None
        end = sc.n - (fade if nxt else 0)
        for i in range(fade if si else 0, end):
            frame = base.copy()
            blend(frame, sc.layer(i, mask, shade))
            enc.stdin.write(frame.convert("RGB").tobytes())
        if nxt:
            for f in range(fade):
                p = (f + 1) / (fade + 1)
                e = p * p * (3 - 2 * p)
                frame = base.copy()
                blend(frame, sc.layer(end + f, mask, shade), scale=1 - 0.05 * e, blur=16 * e, alpha=1 - e)
                blend(frame, nxt.layer(f, mask, shade), scale=1.04 - 0.04 * e, blur=14 * (1 - e), alpha=e)
                enc.stdin.write(frame.convert("RGB").tobytes())
        print(f"[compose] {os.path.basename(sc.dir)}", flush=True)
    starts, t = [], 0.0
    for k, sc in enumerate(scenes):
        starts.append({"id": os.path.basename(sc.dir.rstrip("/")), "startMs": round(t * 1000)})
        t += sc.n / FPS - (FADE_S if k + 1 < len(scenes) else 0)
    json.dump(starts, open(out + ".json", "w"))
    enc.stdin.close()
    enc.wait()
    # Audio: scenes back to back, each but the first starting FADE_S early (inside the previous scene's silent tail).
    inputs, parts = [], []
    for k, sc in enumerate(scenes):
        inputs += ["-i", sc.audio]
        trim = sc.dur - (FADE_S if k + 1 < len(scenes) else 0)
        parts.append(f"[{k + 1}:a]atrim=0:{trim:.3f},asetpts=N/SR/TB[a{k}]")
    graph = ";".join(parts) + ";" + "".join(f"[a{k}]" for k in range(len(scenes))) + f"concat=n={len(scenes)}:v=0:a=1[aud]"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", tmp, *inputs, "-filter_complex", graph, "-map", "0:v", "-map", "[aud]",
                    "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out], check=True)
    os.remove(tmp)
    print(f"[compose] {out}")


if __name__ == "__main__":
    main()
