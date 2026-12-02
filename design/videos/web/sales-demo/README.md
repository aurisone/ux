# Sales demo (web)

The 54 s product video for the website, after the reference `Sales demo 1080p EN.mp4`: a phone with the
Auris One app on the lavender background, a hand tapping through a visit (record the conversation, photograph a
discharge report, type a note, stop, open the generated report, copy it), the conversation typed beside the phone,
the logo at the end. Every language is the same film with other texts.

```sh
cd design/videos/web/sales-demo
source ../../.env.demo                                  # DEMO_CHROMIUM; AURIS_DEMO_EMAIL / _PASSWORD from the environment
node tools/capture-ui.cjs                               # 1. photograph TODAY's app UI (cs, en, sk) into .cache/ui
node tools/render.cjs en cs sk pl hu                    # 2. out/sales-demo-<lang>.mp4, 1920x1080, 60 fps, voice-over + music
node tools/render.cjs en --stills 12.5,38               #    single frames to check
node tools/render.cjs en cs sk pl hu --scale 2           #    4K (3840x2160): drawn at 2x pixel density, out/sales-demo-<lang>-4k.mp4
```

- **Always capture before rendering**: the phone shows snapshots of the real app (its DOM and CSS at 390 px), so the
  film follows the current UI. The capture creates one visit per language on the demo account.
- **Texts**: `texts/<lang>.json` – the conversation, note, document photo, recording summary, report sections and
  (for languages the app does not have, pl and hu) the UI strings. One model case in all languages: everything the
  report says comes from the inputs shown in the film (conversation, discharge report, note).
- **Timeline**: `src/film.js` (`render(t)` is a pure function of time; camera, hand, screens, typing, logo).
  `src/document.html` is the discharge report the doctor photographs. Screen changes follow the reference: pushes on
  the curve measured there (`PUSH_CURVE`), cross-fades where the reference changes a screen in place.
- **Recording screen**: `src/recorder.js`, the new design in the app's light theme (not in the app yet; sizes from the
  design at 390 px, colours from the app's tokens): the photo and the note arrive as cards under the waveform, the note form opens above the keyboard,
  the photo has no caption. Where the reference camera zooms onto the old layout, the camera is shifted vertically to
  frame the same thing in the new one (`REFRAME`).
- **Sound**: voice-over sentences (`voiceover` in `texts/<lang>.json`) start at the times of the voiced Czech
  master; a female voice per language in `voice` (Czech: Jana, as in the app videos; English: Sarah). Music: the licensed
  `bg-track-music.mp3` (brand team, not in git) → `tools/make-music.sh <file>` builds `.cache/music.wav`.
- **Camera, hand and logo** replay `tracks/*.json`, measured frame by frame in the Czech master
  (`tools/track-*.py`; `hand-to-film.py` and `logo-to-film.py` turn the measurements into tracks):
  - the camera: `track-camera.py` (bezel boxes; gaps bridged with speed-keeping curves, pixel jitter smoothed), then
    `track-intro.py` (the motion-blurred slide-in with its fade, which the bezel tracker cannot follow).
  - the hand follows the reference path; each tap is moved onto today's element (the point of it nearest to where
    the reference tapped), and that correction rides on the reference hand's own movement, so the hand never drifts
    while the reference hand rests. Tap targets are measured in the scene as it is at the tap moment.
  - the logo is the eight-fork mark of the brand icon sheet (`assets/logo-mark.svg`, extracted from
    `09_Icons.pdf`, middle line weight) and the kit's word mark; per frame: centre, size, spin, fork turn, ring
    radius, blur and opacity. Re-measure with `track-logo.py <frames> <t0>` (parallel first pass) and
    `--follow <from> <to> <seed> [stride]` through the fast transitions, `track-word.py` for the word.
- Not in git: `.cache/` (UI snapshots, fonts, document photos, music, voice clips) and `out/`.
