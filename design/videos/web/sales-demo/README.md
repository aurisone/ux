# Sales demo (web)

The 50 s silent product loop for the website, after the reference `Sales demo 1080p EN.mp4`: a phone with the
Auris One app on the lavender background, a hand tapping through a visit (record the conversation, photograph a
discharge report, type a note, stop, open the generated report, copy it), the conversation typed beside the phone,
the logo at the end. Every language is the same film with other texts.

```sh
cd design/videos/web/sales-demo
source ../../.env.demo                                  # DEMO_CHROMIUM; AURIS_DEMO_EMAIL / _PASSWORD from the environment
node tools/capture-ui.cjs                               # 1. photograph TODAY's app UI (cs, en, sk) into .cache/ui
node tools/render.cjs en cs sk pl hu                    # 2. out/sales-demo-<lang>.mp4, 1920x1080, 60 fps, no audio
node tools/render.cjs en --stills 12.5,38               #    single frames to check
```

- **Always capture before rendering**: the phone shows snapshots of the real app (its DOM and CSS at 390 px), so the
  film follows the current UI. The capture creates one visit per language on the demo account.
- **Texts**: `texts/<lang>.json` – the conversation, note, document photo, recording summary, report sections and
  (for languages the app does not have, pl and hu) the UI strings. One model case in all languages: everything the
  report says comes from the inputs shown in the film (conversation, discharge report, note).
- **Timeline**: `src/film.js` (`render(t)` is a pure function of time; camera, hand, screens, typing, logo).
  `src/document.html` is the discharge report the doctor photographs.
- **Sound**: voice-over sentences (`voiceover` in `texts/<lang>.json`) start at the times of the voiced Czech
  master; voice per language in `voice` (Czech: Jana, as in the app videos). Music: the licensed
  `bg-track-music.mp3` (brand team, not in git) → `tools/make-music.sh <file>` builds `.cache/music.wav`.
- **Camera and hand** replay `tracks/*.json`, measured frame by frame in the reference (`tools/track-*.py`).
- Not in git: `.cache/` (UI snapshots, fonts, document photos, music, voice clips) and `out/`.
