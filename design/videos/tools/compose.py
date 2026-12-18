#!/usr/bin/env python3
"""Card-style compositor: the recorded app in a rounded card on the brand background, an auto-zoom camera that
follows the focus marks of the take (rings, hovers, clicks), the scene title with a step chip top-left, an optional
checklist beside the card, karaoke captions, and choreographed transitions (the old card lifts away blurred; the new
title rises from behind the card, the card arrives with a soft overshoot, checklist items follow).
Scene metadata (title, step, checklist, bleed) comes from SCENE_DIR/style.json when present (written by the film
build from the scene code), else from take.json.

Usage: compose.py OUT.mp4 SCENE_DIR [SCENE_DIR ...]
  SCENE_DIR = out/<slug>/<scene-id> (take.json); its audio is taken from out/<slug>/<scene-id>.mp4.
Needs takes recorded with DEMO_STYLE=card (no captions in the page) and ideally DEMO_CAPTURE=1.5 (sharp zoom).
Fonts: Bagoss from the auris-app checkout (AURIS_APP_DIR, default ../auris-app next to the ux repo).
"""
import json, math, os, subprocess, sys
from bisect import bisect_right
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H, FPS = int(os.environ.get("DEMO_WIDTH") or 1920), int(os.environ.get("DEMO_HEIGHT") or 1080), 30
PORTRAIT = H > W
BG = (181, 197, 244)          # lavender
NAVY = (57, 78, 113)
BEIGE = (250, 247, 244)
YELLOW = (251, 231, 157)
CARD = (90, 190, 900, 1600) if PORTRAIT else (150, 132, 1620, 911)  # x, y, w, h  (9:16 reel or 16:9)
CARD_SIDE = (110, 150, 1264, 711)  # narrower card when a checklist sits beside it
LIST_X, LIST_DY = 1440, 74
RADIUS = 26
ZOOM_MAX = float(os.environ.get("DEMO_ZOOM_MAX", "1"))  # 1 = no zoom (the user found zooming distracting)
SMALL = float(os.environ.get("DEMO_ZOOM_SMALL", "0.3"))                 # zoom only to targets smaller than this share of the frame width and height
HOLD_MS = 2600                # a focus mark keeps the camera this long unless a newer one comes
BRIDGE_MS = 2500              # ...or until the next mark, if it comes within HOLD_MS + BRIDGE_MS
LEAD_MS = 180                 # the camera starts moving slightly before the action
TAU_S = 0.2                   # two cascaded smoothers: an S-shaped, ~0.7 s camera move
FADE_S = 0.7                  # overlap of two scenes (the old one leaves, the new one starts arriving)

APP = os.environ.get("AURIS_APP_DIR") or next(
    d for d in [os.path.expanduser("~/auris-app"), os.path.join(os.path.dirname(__file__), "../../../../auris-app")]
    if os.path.isdir(os.path.join(d, "src/assets/fonts")))
font = lambda w, size: ImageFont.truetype(os.path.join(APP, f"src/assets/fonts/BagossStandard-{w}.ttf"), size)
TITLE_FONT, CAP_FONT, CHIP_FONT, LIST_FONT = font("Medium", 54 if PORTRAIT else 46), font("Regular", 40 if PORTRAIT else 30), font("Regular", 26 if PORTRAIT else 22), font("Regular", 33)


def clamp01(x):
    return min(1.0, max(0.0, x))


def phase(t, a, b):
    return clamp01((t - a) / (b - a))


def ease_out(p):
    return 1 - (1 - p) ** 3


def ease_back(p, s=1.25):
    p -= 1
    return 1 + p * p * ((s + 1) * p + s)


def with_alpha(img, alpha):
    if alpha >= 0.999:
        return img
    img = img.copy()
    img.putalpha(img.getchannel("A").point(lambda v: int(v * alpha)))
    return img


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


def caption(layer, text, current, bottom, cx=W / 2, max_w=1180, alpha=1.0, top=None):
    """Navy pill; spoken words beige, the current word (index) yellow, the rest dimmed."""
    words = text.split()
    lines = wrap(words, max_w)
    lh, pad_x, pad_y = (54, 34, 16) if PORTRAIT else (41, 30, 14)
    width = max(CAP_FONT.getlength(" ".join(l)) for l in lines) + 2 * pad_x
    height = lh * len(lines) + 2 * pad_y
    x0, y0 = cx - width / 2, (top if top is not None else bottom - height) + 10 * (1 - alpha)
    d = ImageDraw.Draw(layer)
    a = lambda v: int(v * alpha)
    d.rounded_rectangle((x0, y0, x0 + width, y0 + height), 18, fill=NAVY + (a(242),))
    n = 0
    for li, line in enumerate(lines):
        x = cx - CAP_FONT.getlength(" ".join(line)) / 2
        for w in line:
            col = YELLOW + (a(255),) if n == current else BEIGE + (a(255) if n < current else a(150),)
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


M = 70  # shadow margin around the card sprite


def card_parts(rect):
    """Rounded mask of the card and its shadow, as a sprite larger than the card by M on each side."""
    w, h = rect[2:]
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, w - 1, h - 1), RADIUS, fill=255)
    shade = Image.new("RGBA", (w + 2 * M, h + 2 * M), (0, 0, 0, 0))
    ImageDraw.Draw(shade).rounded_rectangle((M, M + 18, M + w, M + h + 18), RADIUS, fill=NAVY + (70,))
    return mask, shade.filter(ImageFilter.GaussianBlur(28))


def title_sprite(title, step):
    """Scene title and its step chip ("Krok 2 / 6") on one transparent strip."""
    tw = TITLE_FONT.getlength(title)
    chip = f"Krok {step[0]} / {step[1]}" if step else ""
    cw = CHIP_FONT.getlength(chip) + 32 if chip else 0
    img = Image.new("RGBA", (int(tw + cw + 40), 70), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.text((0, 6), title, font=TITLE_FONT, fill=NAVY + (255,))
    if chip:
        x = tw + 22
        d.rounded_rectangle((x, 20, x + cw, 58), 19, fill=BEIGE + (215,))
        d.text((x + 16, 27), chip, font=CHIP_FONT, fill=NAVY + (255,))
    return img


def draw_checklist(layer, items, t, t0, top):
    """Items slide in one by one; each is ticked (navy dot, white check, a small pop) when its sentence starts."""
    d = ImageDraw.Draw(layer)
    for k, (text, at) in enumerate(items):
        p = ease_out(phase(t, t0 + 0.08 * k, t0 + 0.45 + 0.08 * k))
        if p <= 0:
            continue
        x, y = LIST_X + 30 * (1 - p), top + k * LIST_DY
        done = t >= at
        pop = 1 + 0.35 * math.sin(math.pi * phase(t, at, at + 0.25)) if done else 1
        r, cx, cy = 17 * pop, x + 17, y + 22
        if done:
            d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=NAVY + (int(255 * p),))
            d.line([(cx - 7, cy), (cx - 2, cy + 5), (cx + 7, cy - 6)], fill=BEIGE + (int(255 * p),), width=3)
        else:
            d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=NAVY + (int(110 * p),), width=2)
        d.text((x + 50, y + 2), text, font=LIST_FONT, fill=NAVY + (int((255 if done else 120) * p),))


class Scene:
    def __init__(self, d):
        self.dir = d
        self.take = json.load(open(os.path.join(d, "take.json")))
        t = self.take
        style_file = os.path.join(d, "style.json")
        self.style = json.load(open(style_file)) if os.path.exists(style_file) else {"title": t.get("title"), "bleed": t.get("bleed")}
        self.frames = [(f["atMs"] - t["inMs"], f["file"]) for f in t["frames"]]
        self.times = [a for a, _ in self.frames]
        self.dur = (t["outMs"] - t["inMs"]) / 1000
        self.n = int(round(self.dur * FPS))
        fw, fh = Image.open(self.frames[0][1]).size
        self.cam = camera(t, self.n, fw, fh)
        self.cues = [((c["startMs"] - t["inMs"]) / 1000, (c["endMs"] - t["inMs"]) / 1000, c["text"], c["clip"].get("words")) for c in t["cues"]]
        self.audio = d.rstrip("/") + ".mp4"
        self.checks = [(c["text"], c["at"]) for c in self.style.get("checks", [])]
        vw, vh = t["viewport"]["width"], t["viewport"]["height"]
        # A desktop take in a 9:16 reel: a full-width 16:9 card mid-frame, title above it, captions below it (never over the UI).
        self.framed = PORTRAIT and vw > vh and not self.style.get("bleed")
        self.rect = (40, 620, W - 80, round((W - 80) * vh / vw)) if self.framed else CARD_SIDE if self.checks else CARD
        self.mask, self.shade = card_parts(self.rect)
        self.title = title_sprite(self.style["title"], self.style.get("step")) if self.style.get("title") else None
        self._img = (None, None)

    def source(self, t):
        j = max(0, bisect_right(self.times, t * 1000) - 1)
        f = self.frames[j][1]
        if self._img[0] != f:
            self._img = (f, Image.open(f).convert("RGB"))
        return self._img[1]

    def layer(self, i):
        """RGBA layer (everything but the background) for frame i, with this scene's entrance choreography."""
        t = i / FPS
        src = self.source(t)
        out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        if self.style.get("bleed"):
            # A full-screen page slides up into place (its own content then animates itself).
            p = ease_out(phase(t, 0.0, 0.7))
            full = src.resize((W, H), Image.BICUBIC).convert("RGBA")
            out.alpha_composite(with_alpha(full, clamp01(p * 1.6)), (0, int(H * 0.18 * (1 - p)))) if p < 1 else out.paste(full, (0, 0))
            self.captions(out, t, H - (160 if PORTRAIT else 40), W / 2, min(1180, W - 120))
            return out
        x, y, w, h = self.rect
        if self.title:  # rises from behind the card
            p = ease_out(phase(t, 0.0, 0.55))
            out.alpha_composite(with_alpha(self.title, p), (x + 4, int((y - 120 if self.framed else 38) + 46 * (1 - p))))
        z, cx, cy = self.cam[min(i, self.n - 1)]
        cw, ch = src.width / z, src.height / z
        cx, cy = min(max(cx, cw / 2), src.width - cw / 2), min(max(cy, ch / 2), src.height - ch / 2)
        sprite = self.shade.copy()
        sprite.paste(src.resize((w, h), Image.BICUBIC, box=(cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2)), (M, M), self.mask)
        p = phase(t, 0.15, 0.95)
        if p < 1:  # arrives from the right and below with a soft overshoot
            sc = 0.94 + 0.06 * ease_back(p)
            sprite = with_alpha(sprite.resize((round(sprite.width * sc), round(sprite.height * sc)), Image.BILINEAR), ease_out(clamp01(p * 1.7)))
        sx = x - M + ((w + 2 * M) - sprite.width) // 2 + int(220 * (1 - ease_out(p)))
        sy = y - M + ((h + 2 * M) - sprite.height) // 2 + int(60 * (1 - ease_out(p)))
        out.alpha_composite(sprite, (sx, sy)) if sx >= 0 and sy >= 0 else out.paste(sprite, (sx, sy), sprite)
        if self.checks:
            draw_checklist(out, self.checks, t, 0.35, y + h / 2 - len(self.checks) * LIST_DY / 2)
        if self.framed:
            self.captions(out, t, 0, x + w / 2, w - 60, top=y + h + 70)
        else:
            self.captions(out, t, y + h - 28, x + w / 2, w - 140)
        return out

    def captions(self, out, t, bottom, cx, max_w, top=None):
        for a, b, text, timed in self.cues:
            if a - 0.05 <= t < b + 0.35:
                alpha = phase(t, a - 0.05, a + 0.12) * (1 - phase(t, b + 0.2, b + 0.35))
                caption(out, text, current_word(text, timed, (t - a) * 1000, (b - a) * 1000), bottom, cx, max_w, alpha, top)
                break


def blend(bg, layer, scale=1.0, blur=0.0, alpha=1.0, dy=0, dx=0):
    if scale != 1.0 or dy or dx:
        s = layer.resize((round(W * scale), round(H * scale)), Image.BILINEAR)
        layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        layer.paste(s, ((W - s.width) // 2 + int(dx), (H - s.height) // 2 + int(dy)))
    if blur > 0.3:
        layer = layer.filter(ImageFilter.GaussianBlur(blur))
    if alpha < 1:
        layer.putalpha(layer.getchannel("A").point(lambda v: int(v * alpha)))
    bg.alpha_composite(layer)


def main():
    out, *dirs = sys.argv[1:]
    scenes = [Scene(d) for d in dirs]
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
            blend(frame, sc.layer(i))
            enc.stdin.write(frame.convert("RGB").tobytes())
        if nxt:
            for f in range(fade):
                p = (f + 1) / (fade + 1)
                e = p * p * (3 - 2 * p)
                frame = base.copy()
                # The old scene lifts away, shrinking and blurring; the new one runs its own entrance underneath.
                blend(frame, sc.layer(end + f), scale=1 - 0.08 * e, blur=14 * e, alpha=1 - e, dx=-240 * e, dy=-30 * e)
                blend(frame, nxt.layer(f))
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
