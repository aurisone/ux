#!/usr/bin/env python3
"""Card-style compositor: the recorded app in a rounded card on the brand background, an auto-zoom camera that
follows the focus marks of the take (rings, hovers, clicks), a progress rail on the left (the current step's number level with the
title and travelling with it, the steps to come waiting below; a graphic opening a step sits in the card), the scene title top-left, an optional checklist beside the card, karaoke
captions, and a vertical push between scenes (the old scene leaves upwards, the next one comes from below).
Scene metadata (title, step, checklist, bleed) comes from SCENE_DIR/style.json when present (written by the film
build from the scene code), else from take.json.

Usage: compose.py OUT.mp4 SCENE_DIR [SCENE_DIR ...]
  SCENE_DIR = out/<slug>/<scene-id> (take.json); its audio is taken from out/<slug>/<scene-id>.mp4.
Needs takes recorded with DEMO_STYLE=card (no captions in the page) and ideally DEMO_CAPTURE=1.5 (sharp zoom).
Fonts: Bagoss from the auris-app checkout (AURIS_APP_DIR, default ../auris-app next to the ux repo).
"""
import json, math, os, subprocess, sys
from bisect import bisect_right
from functools import lru_cache
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H, FPS = 1920, 1080, 30
BG = (181, 197, 244)          # lavender
NAVY = (57, 78, 113)
BEIGE = (250, 247, 244)
YELLOW = (251, 231, 157)
CARD = (215, 132, 1600, 900)  # x, y, w, h  (16:9), right of the progress rail
CARD_SIDE = (215, 140, 1200, 675)  # narrower card when a checklist sits beside it
LIST_X, LIST_DY = 1470, 74
RAIL_X, RAIL_TOP, RAIL_BOTTOM, DOT_R = 100, 175, 960, 22
RADIUS = 26
ZOOM_MAX = float(os.environ.get("DEMO_ZOOM_MAX", "1"))  # 1 = no zoom (the user found zooming distracting)
SMALL = 0.3                   # zoom only to targets smaller than this share of the frame width and height
HOLD_MS = 2600                # a focus mark keeps the camera this long unless a newer one comes
BRIDGE_MS = 2500              # ...or until the next mark, if it comes within HOLD_MS + BRIDGE_MS
LEAD_MS = 180                 # the camera starts moving slightly before the action
TAU_S = 0.2                   # two cascaded smoothers: an S-shaped, ~0.7 s camera move
FADE_S = 1.0                  # overlap of two scenes (the old one leaves, the new one starts arriving); 0.7 felt rushed (team feedback 12/2026)

APP = os.environ.get("AURIS_APP_DIR") or next(
    d for d in [os.path.expanduser("~/auris-app"), os.path.join(os.path.dirname(__file__), "../../../../auris-app")]
    if os.path.isdir(os.path.join(d, "src/assets/fonts")))
font = lru_cache(None)(lambda w, size: ImageFont.truetype(os.path.join(APP, f"src/assets/fonts/BagossStandard-{w}.ttf"), size))
TITLE_FONT, CAP_FONT, LIST_FONT = font("Medium", 46), font("Regular", 30), font("Regular", 33)


def clamp01(x):
    return min(1.0, max(0.0, x))


def phase(t, a, b):
    return clamp01((t - a) / (b - a))


def ease_out(p):
    return 1 - (1 - p) ** 3


def push_ease(p, x1=0.3, y1=0.0, x2=0.1, y2=1.0):
    """CSS cubic-bezier(.3, 0, .1, 1): starts gently, glides into place."""
    bez = lambda t, a, b: 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3
    lo, hi = 0.0, 1.0
    for _ in range(30):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if bez(mid, x1, x2) < p else (lo, mid)
    return bez((lo + hi) / 2, y1, y2)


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


def caption(layer, text, current, bottom, cx=W / 2, max_w=1180, alpha=1.0):
    """Navy pill; spoken words beige, the current word (index) yellow, the rest dimmed."""
    words = text.split()
    lines = wrap(words, max_w)
    lh, pad_x, pad_y = 41, 30, 14
    width = max(CAP_FONT.getlength(" ".join(l)) for l in lines) + 2 * pad_x
    height = lh * len(lines) + 2 * pad_y
    x0, y0 = cx - width / 2, bottom - height + 10 * (1 - alpha)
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


def title_sprite(title):
    img = Image.new("RGBA", (int(TITLE_FONT.getlength(title) + 20), 70), (0, 0, 0, 0))
    ImageDraw.Draw(img).text((0, 6), title, font=TITLE_FONT, fill=NAVY + (255,))
    return img


TITLE_Y = 76  # vertical centre of the scene title


def rail_y(k, i, total):
    """Dot of step k (1-based) while step i is current: the current one level with the title, earlier ones gone up
    with their scenes, the ones still to come waiting in their places on the rail."""
    if k < i:
        return TITLE_Y - (i - k) * H
    return TITLE_Y if k == i else RAIL_TOP + (RAIL_BOTTOM - RAIL_TOP) * (k - 1) / (total - 1)


def draw_rail(frame, a, b, e, total, done_in_step=1.0):
    """Progress rail moving from step a to step b (e = 0..1): the number travels with the title, the line runs only
    from the first step to the last; within a step it fills towards the next dot as the step plays (done_in_step).
    Drawn at 2x for smooth circles."""
    S, pad = 2, 60
    pos = a + (b - a) * e
    ys = [(rail_y(k, a, total) + (rail_y(k, b, total) - rail_y(k, a, total)) * e) * S for k in range(1, total + 1)]
    img = Image.new("RGBA", (2 * pad * S, H * S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx = pad * S
    cur = ys[b - 1] if a != b else ys[a - 1] + (ys[min(a, total - 1)] - ys[a - 1]) * done_in_step
    d.line([(cx, ys[0]), (cx, ys[-1])], fill=NAVY + (70,), width=3 * S)
    d.line([(cx, ys[0]), (cx, cur)], fill=NAVY + (255,), width=5 * S)
    for k, y in enumerate(ys, 1):
        if not -60 * S < y < (H + 60) * S:
            continue
        done = clamp01(pos - k + 1)
        near = clamp01(1 - abs(pos - k))
        r = DOT_R * S * (1 + 0.3 * near)
        if near > 0:
            h = r + 9 * S
            d.ellipse((cx - h, y - h, cx + h, y + h), fill=BEIGE + (int(150 * near),))
        mix = lambda p, q: tuple(int(u + (v - u) * done) for u, v in zip(p, q))
        d.ellipse((cx - r, y - r, cx + r, y + r), fill=mix(BEIGE, NAVY) + (255,), outline=NAVY + (255,), width=2 * S)
        d.text((cx, y), str(k), font=font("Medium", int(20 * S * (1 + 0.3 * near))), fill=mix(NAVY, BEIGE) + (255,), anchor="mm")
    d.text((cx, (H - 42) * S), f"{min(total, max(1, round(pos)))} / {total}", font=font("Medium", 24 * S), fill=NAVY + (255,), anchor="mm")
    frame.alpha_composite(img.resize((img.width // S, H), Image.LANCZOS), (RAIL_X - pad, 0))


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
        self.rect = CARD_SIDE if self.checks else CARD
        self.mask, self.shade = card_parts(self.rect)
        self.title = title_sprite(self.style["title"]) if self.style.get("title") else None
        self.step = self.style.get("step")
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
        if self.style.get("bleed"):  # a full-screen page; its own content animates itself
            out.paste(src.resize((W, H), Image.BICUBIC).convert("RGBA"), (0, 0))
            self.captions(out, t, H - 40, W / 2, 1180)
            return out
        x, y, w, h = self.rect
        if self.title:
            out.alpha_composite(self.title, (x + 4, 38))
        z, cx, cy = self.cam[min(i, self.n - 1)]
        cw, ch = src.width / z, src.height / z
        cx, cy = min(max(cx, cw / 2), src.width - cw / 2), min(max(cy, ch / 2), src.height - ch / 2)
        sprite = self.shade.copy()
        sprite.paste(src.resize((w, h), Image.BICUBIC, box=(cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2)), (M, M), self.mask)
        out.alpha_composite(sprite, (x - M, y - M))
        if self.checks:
            draw_checklist(out, self.checks, t, 0.35, y + h / 2 - len(self.checks) * LIST_DY / 2)
        if self.checks:  # narrower card: captions sit on the background below it, not over the app (team feedback 12/2026)
            self.captions(out, t, H - 50, x + w / 2, w - 60)
        else:
            self.captions(out, t, y + h - 28, x + w / 2, w - 140)
        return out

    def captions(self, out, t, bottom, cx, max_w):
        for a, b, text, timed in self.cues:
            if a - 0.05 <= t < b + 0.35:
                alpha = phase(t, a - 0.05, a + 0.12) * (1 - phase(t, b + 0.2, b + 0.35))
                caption(out, text, current_word(text, timed, (t - a) * 1000, (b - a) * 1000), bottom, cx, max_w, alpha)
                break


def blend(bg, layer, scale=1.0, blur=0.0, alpha=1.0, dy=0, dx=0):
    if scale != 1.0:
        s = layer.resize((round(W * scale), round(H * scale)), Image.BILINEAR)
        layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        layer.paste(s, ((W - s.width) // 2, (H - s.height) // 2))
    if dy or dx:
        moved = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        moved.paste(layer, (int(dx), int(dy)))
        layer = moved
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
    total = max((s.step[1] for s in scenes if s.step), default=0)
    step_frames, offset = {}, []  # a step can span a graphic and the app scene it opens
    for s in scenes:
        offset.append(step_frames.get(s.step and s.step[0], 0))
        if s.step:
            step_frames[s.step[0]] = offset[-1] + s.n
    played = lambda si, i: (offset[si] + i) / step_frames[scenes[si].step[0]]
    for si, sc in enumerate(scenes):
        nxt = scenes[si + 1] if si + 1 < len(scenes) else None
        end = sc.n - (fade if nxt else 0)
        for i in range(fade if si else 0, end):
            frame = base.copy()
            blend(frame, sc.layer(i))
            if sc.step:
                draw_rail(frame, sc.step[0], sc.step[0], 0, total, played(si, i))
            enc.stdin.write(frame.convert("RGB").tobytes())
        if nxt:
            for f in range(fade):
                e = push_ease((f + 1) / (fade + 1))
                frame = base.copy()
                # Vertical push: the old scene leaves upwards, the next one comes from below. Between two steps the
                # rail stays and its line runs on; next to a full-screen graphic it travels with the step's slide.
                old, new, a, b = sc.layer(end + f), nxt.layer(f), sc.step, nxt.step
                if a and a == b:  # a graphic opening the step, then the app: same slide, the content dissolves
                    blend(frame, old)
                    blend(frame, new, alpha=e)
                    draw_rail(frame, a[0], a[0], 0, total, played(si + 1, f))
                    enc.stdin.write(frame.convert("RGB").tobytes())
                    continue
                if a and not b:
                    draw_rail(old, a[0], a[0], 0, total)
                if b and not a:
                    draw_rail(new, b[0], b[0], 0, total, played(si + 1, f))
                blend(frame, old, dy=-H * e)
                blend(frame, new, dy=H * (1 - e))
                if a and b:
                    draw_rail(frame, a[0], b[0], e, total)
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
