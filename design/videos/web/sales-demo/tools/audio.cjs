// Sound for one language: the voice-over sentences (ElevenLabs, cached) each starting at its time from the Czech
// master, over the music bed, loudness-normalised. Usage (from render.cjs): makeAudio(lang, texts, duration) -> wav path.
const { execFileSync } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const CACHE = path.join(ROOT, ".cache", "voice");
const MUSIC = process.env.SALES_MUSIC || path.join(ROOT, ".cache", "music.wav");
const MUSIC_DB = Number(process.env.SALES_MUSIC_DB || 0); // the bed stays at its level in the reference mix
// Mean volume of the voice track in the reference (Demucs stems: voice -22.4 dB, music -29.0 dB): the new voice
// track is brought to the same mean, so voice and music keep the reference's balance.
const VOICE_MEAN_DB = -22.4;

async function tts(text, voice, lang) {
  const body = { text, model_id: "eleven_v3", language_code: lang, seed: 1234, voice_settings: { stability: 0.5, similarity_boost: 0.85 } };
  const key = crypto.createHash("sha256").update(JSON.stringify([voice, body])).digest("hex").slice(0, 24);
  const file = path.join(CACHE, `${key}.mp3`);
  if (fs.existsSync(file)) return file;
  fs.mkdirSync(CACHE, { recursive: true });
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_192`, {
    method: "POST", headers: { "xi-api-key": process.env.ELEVENLABS_API_KEY, "content-type": "application/json" }, body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`TTS ${res.status}: ${(await res.text()).slice(0, 200)}`);
  fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  return file;
}

function meanDb(f) {
  const r = require("node:child_process").spawnSync("ffmpeg", ["-i", f, "-af", "volumedetect", "-f", "null", "-"], { encoding: "utf8" });
  return Number((r.stderr.match(/mean_volume: (-?[\d.]+) dB/) || [])[1]);
}
const seconds = (f) => Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]).toString());

async function makeAudio(lang, tx, duration) {
  const voice = tx.voice || process.env.SALES_VOICE_ID;
  if (!voice) throw new Error("No voice: set texts.voice or SALES_VOICE_ID");
  const lines = tx.voiceover;
  const clips = [];
  for (const [i, [t, text]] of lines.entries()) {
    const file = await tts(text, voice, tx.htmlLang);
    const len = seconds(file);
    const room = (lines[i + 1]?.[0] ?? duration) - t;
    if (len > room) console.warn(`[audio] ${lang}: sentence ${i + 1} is ${len.toFixed(2)} s, its slot ${room.toFixed(2)} s: "${text}"`);
    clips.push({ file, t });
  }
  const out = path.join(ROOT, ".cache", `audio-${lang}.wav`);
  const voiceWav = path.join(ROOT, ".cache", `voice-${lang}.wav`);
  const voices = clips.map((c, i) => `[${i}:a]aresample=48000,aformat=channel_layouts=stereo,adelay=${Math.round(c.t * 1000)}:all=1[v${i}]`);
  execFileSync("ffmpeg", ["-v", "error", "-y", ...clips.flatMap((c) => ["-i", c.file]), "-filter_complex",
    [...voices, `${clips.map((_, i) => `[v${i}]`).join("")}amix=inputs=${clips.length}:normalize=0,apad=whole_dur=${duration}[a]`].join(";"), "-map", "[a]", "-t", String(duration), voiceWav]);
  const mean = meanDb(voiceWav);
  const gain = (VOICE_MEAN_DB - mean).toFixed(2);
  const music = fs.existsSync(MUSIC);
  if (!music) console.warn(`[audio] no music bed at ${MUSIC} (set SALES_MUSIC)`);
  const graph = music
    ? `[0:a]volume=${gain}dB[voice];[1:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:${duration},volume=${MUSIC_DB}dB,afade=t=out:st=${duration - 1.2}:d=1.2[bed];[voice][bed]amix=inputs=2:normalize=0:duration=first,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[a]`
    : `[0:a]volume=${gain}dB,loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000[a]`;
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", voiceWav, ...(music ? ["-i", MUSIC] : []), "-filter_complex", graph, "-map", "[a]", "-t", String(duration), out]);
  return out;
}

module.exports = { makeAudio };
