# Auris One app videos

Narrated Czech videos of the real app (app.auris.one): onboarding films, feature tutorials, manual clips.
Playwright records each scene, ElevenLabs reads each scene in one take and the kit cuts it into sentence clips
(cached, so a wording change re-voices one scene), ffmpeg adds brand chapter cards, captions and a music bed.
Scenes are code, so a UI change re-records only the affected scenes. The agent workflow is the
`auris-app-video` skill (aurisone/skills).

```
videos/<slug>/            one film: index.ts (`export const video = { title, scenes }`) + scene files
videos/_template/         start of a short feature tutorial (copy, rename, rewrite)
src/                      kit (product-demo-video + Auris patches), app.ts (app helpers), brand.ts (brand cards)
tools/                    setup, demo account, fake-mic audio, music, revoice
assets/                   shared inputs (consultation + instruction WAV, test_report.jpeg); music mp3 not in git
out/<slug>/               takes, scene MP4s and the film (not in git)
```

## Run
```sh
tools/setup.sh                                   # static ffmpeg + dependencies (once per session)
source .env.demo                                 # voice Jana, 125 % app scale, brand, Chromium path
export AURIS_APP_DIR=~/auris-app                 # Bagoss fonts (licensed, not in this public repo)
export DEMO_VIDEO=jak-zacit-s-auris-one          # folder in videos/
set -a; . <demo.env>; set +a                     # AURIS_DEMO_EMAIL / AURIS_DEMO_PASSWORD
npm run render -- --script                       # narration + character count (cost), free
npm run render --                                # whole film → out/$DEMO_VIDEO/$DEMO_VIDEO.mp4 (+ .srt)
npm run check -- out/$DEMO_VIDEO/$DEMO_VIDEO.mp4 --cues
```
- `check` lists `pauses`: more than 3 s without voice (a crawling cursor, a long load). Fix them before publishing;
  a wait the viewer must see (report generation) gets a sentence over it.
- Re-record part of a film: `npm run render -- 05 06 --scenes-only`, then `npm run render -- --concat-only`.
- Change a sentence without re-recording (e.g. a first-run scene): edit `say`, `npx tsx tools/revoice.ts <scene-id>`,
  then `npm run render -- --concat-only`.
- Demo account: `node tools/new-account.cjs <durable path>.env` (only for first-run scenes; `--verify-only` after a
  failed e-mail confirmation, never a second sign-up). Any onboarded account works for the other scenes.
- Fake-microphone inputs: `python3 tools/make-audio.py`; music: `tools/make-music.sh` (`DEMO_MUSIC_DB` sets the level).

## Writing for the voice
One sentence per beat, numbers as words, captions ≤ ~100 chars. Spell what must be pronounced and keep the
written form in `caption`: app.auris.one → „app tečka auris tečka wan", support@aurisone.com → „support zavináč
Auris One tečka kom". Labels and claims come from `src/locales/cs` on main, never from memory.

## Kit changes against the skill's starter kit
Patches 1–7 from the prototype demo-video, plus: `DEMO_VIDEO` (several films, per-film output), `DEMO_SCALE`
(CSS viewport vs video size), `DEMO_CHROMIUM`, proxy for Playwright's request API, per-scene fake microphone
(`Scene.audio`), clipboard permission, `HERE` start, `Scene.noCursor`, brand cards and Bagoss captions.
Brand: logo in `assets/brand/`; Bagoss Standard is read from an auris-app checkout (`AURIS_APP_DIR`) and must never be
committed here (licensed font, public repo). Secrets only from the environment: `ELEVENLABS_API_KEY`, `AURIS_DEMO_EMAIL`, `AURIS_DEMO_PASSWORD`.

## Card style (preview)

`DEMO_STYLE=card DEMO_CAPTURE=1.5 npm run render -- 03 07 --scenes-only` records without captions in the page and keeps
the frames plus focus marks (rings, hovers, clicks); `python3 tools/compose.py out/<slug>/<file>.mp4 out/<slug>/<scene> …`
then frames the app in a rounded card on the lavender background, zooms the camera to each focus mark, writes the
scene title top-left, draws karaoke captions and blur-dissolves between scenes.
