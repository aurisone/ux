# Kit patches (re-apply after copying `scripts/src` from the skill)

1. `src/tts.ts`: add a `local` provider selected when `DEMO_TTS_CMD` is set and `ELEVENLABS_MAX_CHARS=0`.
   It runs `bash -c <DEMO_TTS_CMD>` with `{text}` (plain sentence, `"` → `'`) and `{out}` replaced
   (`replaceAll`), expects a 24 kHz mono WAV at `{out}`; cache key `local|<cmd>|<DEMO_TTS_VARIANT>|24000`.
   `export const provider = maxChars > 0 ? elevenlabs : process.env.DEMO_TTS_CMD ? local : say;`
2. `src/record.ts`: after `scene.prepare?.(stage)` only `goto(scene.start)` when `page.url()` differs
   (prepare drives the in-memory prototype to the start state). Also, when `DEMO_APP_CSS` is set, add an
   init script that appends a `<style>` with it on DOMContentLoaded (keeps the app above the caption band).
3. `src/stage.ts`: `TOP_BAR_PX = 0`; overlay `lt: { left: 1400, bottom: 150, top: 22 }` (lower-third top-right).
4. `src/cli.ts`: chapter pill text `KAPITOLA ${n}`; font stack `Geist,Inter,system-ui,sans-serif`.
5. `ffprobe` is not in the static ffmpeg build: `tools/ffprobe` shim answers the duration query the kit uses.
6. `src/tts.ts`: `listModels()` reports support for `ELEVENLABS_LANGUAGE` (column `cs`) instead of English.
7. `src/check-frames.ts`: absolute frame paths in the contact-sheet concat list (ffmpeg resolves relative ones against the list file, so no sheet was written).
