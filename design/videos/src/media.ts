import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, statfsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, config } from "./config.ts";
import type { Take } from "./record.ts";

/**
 * ffmpeg steps:
 *   muxScene        screencast frames + voice clips at their recorded times -> scene MP4 (+ soft subtitles)
 *   concatScenes    scene MP4s (+ chapter cards) -> one file, no re-encode, combined SRT
 *   finishWithMusic padding, intro card cross-fade, continuous music bed (cross-faded loops), sidechain ducking,
 *                   loudness normalisation to -16 LUFS
 *   chapterCard     a short full-screen title card from a transparent PNG
 * Needed filters: concat demuxer, adelay, amix, apad, acrossfade, sidechaincompress, loudnorm, xfade, tpad, fade,
 * overlay, anullsrc, color. Check with `ffmpeg -filters | grep -E "sidechaincompress|loudnorm|xfade|acrossfade"`.
 */
export function ffmpeg(args: string[]) {
  guardDisk();
  const res = spawnSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: ["ignore", "inherit", "inherit"] });
  if (res.error) throw new Error(`ffmpeg not runnable: ${res.error.message}`);
  if (res.status !== 0) throw new Error(`ffmpeg exited with ${res.status}`);
}

/** ffmpeg on a nearly full disk corrupts outputs silently; refuse below DEMO_MIN_FREE_GB (default 12). */
function guardDisk() {
  const min = Number(process.env.DEMO_MIN_FREE_GB ?? 12);
  const s = statfsSync(ROOT);
  const freeGb = (s.bavail * s.bsize) / 1e9;
  if (freeGb < min) throw new Error(`Only ${freeGb.toFixed(1)} GB free (< ${min} GB). Free space, then re-run with --mux-only.`);
}

export interface Subtitle {
  startMs: number;
  endMs: number;
  text: string;
}

const stamp = (ms: number) => {
  const t = Math.max(0, Math.round(ms));
  const p = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${p(Math.floor(t / 3600000))}:${p(Math.floor(t / 60000) % 60)}:${p(Math.floor(t / 1000) % 60)},${p(t % 1000, 3)}`;
};
export const writeSrt = (file: string, subs: Subtitle[]) =>
  writeFileSync(file, subs.map((s, i) => `${i + 1}\n${stamp(s.startMs)} --> ${stamp(s.endMs)}\n${s.text}\n`).join("\n"));

export const takeSubtitles = (take: Take): Subtitle[] => take.cues.map((c) => ({ startMs: c.startMs - take.inMs, endMs: c.endMs - take.inMs, text: c.text }));

// Screen recordings compress well: CRF 28 keeps UI text readable at 1080p; lower = sharper and larger.
const VIDEO_OUT = ["-c:v", "libx264", "-preset", "medium", "-crf", String(Number(process.env.DEMO_CRF) || 28), "-pix_fmt", "yuv420p", "-r", "30"];
export const AUDIO_OUT = ["-c:a", "aac", "-b:a", "128k", "-ar", "48000", "-ac", "2"];

/** Frames cut to [in, out] as an ffconcat list; each frame lasts until the next. */
function writeFrameList(take: Take, file: string) {
  const { frames, inMs, outMs } = take;
  let first = frames.findIndex((f) => f.atMs > inMs) - 1;
  if (first < 0) first = frames[0].atMs > inMs ? 0 : frames.length - 1;
  const used = frames.slice(first).filter((f) => f.atMs < outMs);
  const lines = ["ffconcat version 1.0"];
  used.forEach((f, i) => {
    const from = Math.max(f.atMs, inMs);
    const to = i + 1 < used.length ? used[i + 1].atMs : outMs;
    lines.push(`file '${f.file}'`, `duration ${(Math.max(to - from, 1) / 1000).toFixed(3)}`);
  });
  lines.push(`file '${used[used.length - 1].file}'`); // the concat demuxer ignores the last duration otherwise
  writeFileSync(file, lines.join("\n") + "\n");
}

export function muxScene(take: Take, frameList: string, srt: string, out: string) {
  writeFrameList(take, frameList);
  const inputs = ["-f", "concat", "-safe", "0", "-i", frameList, ...take.cues.flatMap((c) => ["-i", c.clip.file]), "-i", srt];
  const delays = take.cues.map((c, i) => `[${i + 1}:a]adelay=${Math.max(0, Math.round(c.startMs - take.inMs))}:all=1[a${i}]`);
  const mix = `${take.cues.map((_, i) => `[a${i}]`).join("")}amix=inputs=${take.cues.length}:normalize=0,apad[aud]`;
  const { width: w, height: h } = config.output;
  const fit = `scale=${w}:${h}:force_original_aspect_ratio=decrease,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2:color=white`;
  ffmpeg([
    ...inputs,
    "-filter_complex", [`[0:v]${fit},fps=30,format=yuv420p[vid]`, ...delays, mix].join(";"),
    "-map", "[vid]", "-map", "[aud]", "-map", `${take.cues.length + 1}:s`,
    "-t", ((take.outMs - take.inMs) / 1000).toFixed(3),
    ...VIDEO_OUT, ...AUDIO_OUT, "-c:s", "mov_text", "-metadata:s:s:0", "language=eng", "-movflags", "+faststart",
    out,
  ]);
}

/** Join same-encoding MP4s without re-encoding; one combined SRT. */
export function concatScenes(parts: { file: string; durationMs: number; subs: Subtitle[] }[], listFile: string, srt: string, out: string) {
  writeFileSync(listFile, parts.map((p) => `file '${p.file.replace(/'/g, "'\\''")}'`).join("\n") + "\n");
  let offset = 0;
  const subs: Subtitle[] = [];
  for (const p of parts) {
    subs.push(...p.subs.map((s) => ({ ...s, startMs: s.startMs + offset, endMs: s.endMs + offset })));
    offset += p.durationMs;
  }
  writeSrt(srt, subs);
  ffmpeg(["-f", "concat", "-safe", "0", "-i", listFile, "-i", srt, "-map", "0:v", "-map", "0:a", "-map", "1:s", "-c:v", "copy", "-c:a", "copy", "-c:s", "mov_text", "-movflags", "+faststart", out]);
  return subs;
}

/** A full-screen chapter card (number pill + title, rendered to a transparent PNG by Chrome): title rises 18 px and fades. */
export function chapterCard(textPng: string, out: string, durationMs = 1900, background = "#f6f5f3") {
  const d = (durationMs / 1000).toFixed(3);
  const outAt = (durationMs / 1000 - 0.42).toFixed(3);
  const { width: w, height: h } = config.output;
  ffmpeg([
    "-f", "lavfi", "-i", `color=c=0x${background.replace("#", "")}:s=${w}x${h}:r=30:d=${d}`,
    "-loop", "1", "-framerate", "30", "-t", d, "-i", textPng,
    "-f", "lavfi", "-t", d, "-i", "anullsrc=r=48000:cl=stereo", // silent audio: same stream layout as the scenes
    "-filter_complex",
    `[0:v]format=rgb24[bg];[1:v]format=rgba,fade=t=in:st=0.12:d=0.5:alpha=1,fade=t=out:st=${outAt}:d=0.32:alpha=1[t];` +
      `[bg][t]overlay=x=0:y='if(lt(t,0.12),18,18*pow(max(0,1-(t-0.12)/0.7),3))':eval=frame:format=rgb,fps=30,format=yuv420p[vid]`,
    "-map", "[vid]", "-map", "2:a", "-t", d, ...VIDEO_OUT, ...AUDIO_OUT, "-movflags", "+faststart",
    out,
  ]);
}

export function mediaSeconds(file: string): number | undefined {
  const res = spawnSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" });
  const n = Number(res.stdout?.trim());
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

export function musicTrack(): string | null {
  const m = config.finish.music;
  if (m === "off") return null;
  if (m) return existsSync(m) ? m : (() => { throw new Error(`DEMO_MUSIC not found: ${m}`); })();
  const dir = join(ROOT, "assets", "music");
  const first = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith(".mp3")).sort()[0] : undefined;
  return first ? join(dir, first) : null;
}

const LOUDNORM = "loudnorm=I=-16:TP=-1.5:LRA=11,aresample=48000";

/**
 * Final pass:
 *  - lead-in: intro PNG held for `pad`, cross-faded (0.5 s) into the first frame; tail: last frame held, fade to black
 *  - music bed: the track repeated with 2 s acrossfades, so it NEVER stops or jumps (also under chapter cards and
 *    phone scenes), -20 dB, 2 s fade in, 3 s fade out
 *  - ducking: sidechaincompress keyed on the voice (threshold .015, ratio 10, attack 15 ms, release 600 ms)
 *  - loudness: whole mix to -16 LUFS integrated, true peak -1.5 dBTP
 *  - subtitles shifted by the lead-in
 */
export function finishWithMusic(o: { video: string; durationMs: number; subs: Subtitle[]; srt: string; out: string; music: string | null; intro?: string }) {
  const { pad, musicDb } = config.finish;
  const lead = pad / 1000;
  const total = (o.durationMs + 2 * pad) / 1000;
  writeSrt(o.srt, o.subs.map((s) => ({ ...s, startMs: s.startMs + pad, endMs: s.endMs + pad })));
  const { width: w, height: h } = config.output;
  const norm = "fps=30,format=yuv420p,setsar=1,settb=AVTB";
  const XF = 0.5;

  // The track fades in and out on its own: loop only its full-volume body, or every seam is a second of silence.
  const [headS, tailS] = [2, 4.5];
  const musicS = o.music ? (mediaSeconds(o.music) ?? 150) - headS - tailS : 0;
  const n = o.music ? Math.max(1, Math.ceil(total / (Math.max(10, musicS) - 2)) + 1) : 0;
  const introIdx = 1 + n;

  const video = o.intro
    ? [
        `[${introIdx}:v]scale=${w}:${h},${norm},trim=duration=${(lead + XF).toFixed(3)},fade=t=in:st=0:d=0.4[card]`,
        `[0:v]tpad=stop_duration=${lead}:stop_mode=clone,${norm}[main]`,
        `[card][main]xfade=transition=fade:duration=${XF}:offset=${lead.toFixed(3)},fade=t=out:st=${(total - 0.8).toFixed(3)}:d=0.8[vid]`,
      ].join(";")
    : `[0:v]tpad=start_duration=${lead}:stop_duration=${lead}:start_mode=clone:stop_mode=clone,fade=t=in:st=0:d=0.6,fade=t=out:st=${(total - 0.8).toFixed(3)}:d=0.8[vid]`;

  const voice = `[0:a]adelay=${pad}:all=1,apad=whole_dur=${total.toFixed(3)},asplit=2[voice][key]`;
  let bed = "";
  if (o.music) {
    for (let i = 0; i < n; i++) bed += `[${1 + i}:a]atrim=${headS}:${headS + musicS},asetpts=PTS-STARTPTS[t${i}];`;
    let prev = "[t0]";
    for (let i = 1; i < n; i++) {
      bed += `${prev}[t${i}]acrossfade=d=2:c1=qsin:c2=qsin[m${i}];`;
      prev = `[m${i}]`;
    }
    bed += `${prev}aresample=48000,aformat=channel_layouts=stereo,atrim=0:${total.toFixed(3)},volume=${musicDb}dB,afade=t=in:st=0:d=2,afade=t=out:st=${(total - 3).toFixed(3)}:d=3[bed]`;
  }
  const filter = o.music
    ? [video, voice, bed, `[bed][key]sidechaincompress=threshold=0.015:ratio=10:attack=15:release=600:makeup=1[duck]`, `[voice][duck]amix=inputs=2:normalize=0:duration=first,${LOUDNORM}[aud]`].join(";")
    : [video, voice, `[key]anullsink`, `[voice]${LOUDNORM}[aud]`].join(";");

  const musicIn = o.music ? Array.from({ length: n }, () => ["-i", o.music!]).flat() : [];
  const introIn = o.intro ? ["-loop", "1", "-framerate", "30", "-t", (lead + XF + 0.1).toFixed(3), "-i", o.intro] : [];
  const subIdx = 1 + n + (o.intro ? 1 : 0);
  ffmpeg([
    "-i", o.video, ...musicIn, ...introIn, "-i", o.srt,
    "-filter_complex", filter,
    "-map", "[vid]", "-map", "[aud]", "-map", `${subIdx}:s`,
    "-t", total.toFixed(3), ...VIDEO_OUT, ...AUDIO_OUT, "-c:s", "mov_text", "-metadata:s:s:0", "language=eng", "-movflags", "+faststart",
    o.out,
  ]);
}
