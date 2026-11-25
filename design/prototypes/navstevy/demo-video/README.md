# Onboarding video prototypu V6 (demo-video)

Narrated screencast "Auris One: první kroky" (3:41) rendered from the V6 prototype with the
`product-demo-video` skill (Playwright + TTS + ffmpeg). Scenes are code: one file per chapter,
one sentence per beat; a wording change re-renders one scene.

## What is here
- `src/scenes/` – the nine Czech scenes and `shared.ts` (onboarding skip, first visit, rail).
- `.env.demo` – render settings (prototype URL, brand colour, locale, local voice, app CSS inset).
- `tools/tts-local.py` – placeholder Czech voice (espeak-ng); `tools/ffprobe` – shim over ffmpeg.
- `assets/music/make-bed.sh` – synthesised ambient bed (no third-party rights); `LICENSE.txt`.
- `sheets.sh` – contact sheet per scene for review. `PATCHES.md` – kit changes to re-apply.
- `setup.sh` – one-shot environment setup for a cloud session.

## Kit
The starter kit from the `product-demo-video` skill (`src/*.ts`, `package.json`, `tsconfig.json`) is
committed here with `PATCHES.md` applied. After copying a newer kit over it, re-apply `PATCHES.md`
(keep `src/scenes/`), then run `setup.sh`. `setup.sh` needs `vite`, `esbuild`, `react`, `react-dom`
and `lucide-react` resolvable from `../harness` (repo `pnpm install`, or the locked versions installed
in a parent `node_modules`).

## Render
```sh
source .env.demo
npm run render -- --script            # narration + character count, free
npm run render -- 01 --scenes-only    # one scene
npm run render --                     # everything + chapter cards + music → out/auris-onboarding.mp4
./sheets.sh                           # contact sheets in out/review/
```
Voice: ElevenLabs is the default in `.env.demo` (`eleven_v4`, `cs`, stability 0.75, seed 1234, cap
6000 new characters per run). `ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` come only from the
environment (`api.elevenlabs.io` must be allowed). Check them for free first:
`npm run render -- --check-voice` and `npm run render -- --models`. A library voice needs a paid
ElevenLabs plan (HTTP 402 `paid_plan_required` on a free one). The free espeak placeholder voice is
commented out in `.env.demo`.
