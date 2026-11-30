// Re-voice changed sentences of an already recorded scene without recording it again (e.g. scene 02, whose
// first-run dialog shows once per account). Voices the scene's current `say` texts (unchanged ones come from the
// TTS cache), keeps every cue at its recorded start and rebuilds only the audio of out/<id>.mp4; the video and
// subtitle streams are copied. Then rebuild the film with `npm run render -- --concat-only`.
// Usage: DEMO_VIDEO=<slug> npx tsx tools/revoice.ts <scene-id>
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { OUT_DIR } from "../src/config.ts";
import { AUDIO_OUT, ffmpeg } from "../src/media.ts";
import type { Take } from "../src/record.ts";
import { video } from "../src/video.ts";
import { voice } from "../src/tts.ts";

const id = process.argv[2];
const scene = video.scenes.find((s) => s.id === id);
if (!scene) throw new Error(`No scene ${id}`);
const takeFile = join(OUT_DIR, id, "take.json");
const take = JSON.parse(readFileSync(takeFile, "utf8")) as Take;
if (take.cues.length !== scene.beats.length) throw new Error(`${id}: ${take.cues.length} recorded cues, ${scene.beats.length} beats; re-record the scene`);

const clips = await voice([scene.beats.map((b) => b.say)]);
take.cues = take.cues.map((cue, i) => {
  const clip = clips.get(scene.beats[i].say)!;
  const room = (take.cues[i + 1]?.startMs ?? take.outMs) - cue.startMs;
  if (clip.durationMs > room) console.warn(`beat ${i + 1}: ${clip.durationMs} ms of voice, ${room} ms until the next cue; it will overlap`);
  return { ...cue, clip, endMs: cue.startMs + clip.durationMs };
});

const mp4 = join(OUT_DIR, `${id}.mp4`);
const tmp = join(OUT_DIR, `${id}.revoice.mp4`);
const delays = take.cues.map((c, i) => `[${i + 1}:a]adelay=${Math.max(0, Math.round(c.startMs - take.inMs))}:all=1[a${i}]`);
const mix = `${take.cues.map((_, i) => `[a${i}]`).join("")}amix=inputs=${take.cues.length}:normalize=0,apad[aud]`;
ffmpeg([
  "-i", mp4, ...take.cues.flatMap((c) => ["-i", c.clip.file]),
  "-filter_complex", [...delays, mix].join(";"),
  "-map", "0:v", "-map", "[aud]", "-map", "0:s?", "-c:v", "copy", "-c:s", "copy", ...AUDIO_OUT,
  "-t", ((take.outMs - take.inMs) / 1000).toFixed(3), "-movflags", "+faststart", tmp,
]);
renameSync(tmp, mp4);
writeFileSync(takeFile, JSON.stringify(take, null, 2));
console.log(`${id}: audio rebuilt; run npm run render -- --concat-only`);
