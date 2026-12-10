import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

/**
 * Self-check of a rendered video, before any human or reviewer agent sees it.
 *
 *   npm run check -- out/full-demo.mp4 [--every=4] [--at=12.5,61] [--cues] [--ban=localhost,realcorp.com]
 *
 * Writes out/check-<name>/:
 *   frames/      one JPEG every N s, at --at times, and (with --cues) 0.4 s after each caption starts
 *   sheet-*.jpg  4x3 contact sheets of those frames (read these with an image-capable model; zoom into suspects)
 *   report.json  loudness (ebur128), silences (silencedetect), caption/SRT problems, pauses in the voice, banned strings
 * Exit code 1 when a hard check fails (banned string, music gap, loudness far off), so a loop can gate on it.
 */
const args = process.argv.slice(2);
const video = args.find((a) => !a.startsWith("--"));
if (!video || !existsSync(video)) throw new Error("Usage: npm run check -- <video.mp4> [--every=4] [--at=t1,t2] [--cues] [--ban=a,b]");
const opt = (n: string) => args.find((a) => a.startsWith(`--${n}=`))?.split("=")[1];
const every = Number(opt("every") ?? 4);
const ban = (opt("ban") ?? "localhost,127.0.0.1,lorem,undefined,NaN,[object").split(",").filter(Boolean);

const out = join(dirname(video), `check-${basename(video, ".mp4")}`);
const framesDir = join(out, "frames");
mkdirSync(framesDir, { recursive: true });

const run = (cmd: string, a: string[]) => spawnSync(cmd, a, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const duration = Number(run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video]).stdout.trim());

// --- SRT: next to the video (same name), else the embedded subtitle track.
const srtFile = video.replace(/\.mp4$/, ".srt");
const srt = existsSync(srtFile) ? readFileSync(srtFile, "utf8") : run("ffmpeg", ["-v", "error", "-i", video, "-map", "0:s:0", "-f", "srt", "-"]).stdout;
const cues = srt
  .split(/\n\s*\n/)
  .map((b) => b.trim().split("\n"))
  .filter((l) => l.length >= 3)
  .map((l) => {
    const [a, b] = l[1].split(" --> ").map((t) => {
      const [h, m, s] = t.replace(",", ".").split(":").map(Number);
      return h * 3600 + m * 60 + s;
    });
    return { start: a, end: b, text: l.slice(2).join(" ") };
  });

// --- Frames: every N s + explicit times + just after each caption starts (catches stale captions, early cursors).
const times = new Set<number>();
for (let t = 0.5; t < duration; t += every) times.add(Number(t.toFixed(2)));
for (const t of (opt("at") ?? "").split(",").filter(Boolean)) times.add(Number(t));
if (args.includes("--cues")) for (const c of cues) times.add(Number((c.start + 0.4).toFixed(2)));
const sorted = [...times].filter((t) => t < duration).sort((a, b) => a - b);
sorted.forEach((t, i) => {
  const f = join(framesDir, `${String(i).padStart(4, "0")}_${t.toFixed(1).padStart(6, "0")}s.jpg`);
  if (!existsSync(f)) run("ffmpeg", ["-v", "error", "-ss", String(t), "-i", video, "-frames:v", "1", "-q:v", "3", "-vf", "scale=960:-1", f]);
});
// Contact sheets of 12 frames each, in time order; the timestamps are in the frame file names (sheet k = frames 12k..12k+11).
const files = readdirSync(framesDir).filter((f) => f.endsWith(".jpg")).sort();
for (let k = 0; k * 12 < files.length; k++) {
  const list = join(out, `sheet-${k}.txt`);
  writeFileSync(list, files.slice(k * 12, k * 12 + 12).map((f) => `file '${resolve(framesDir, f)}'`).join("\n"));
  run("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, "-vf", "scale=640:-1,tile=4x3:padding=6:color=white", "-frames:v", "1", join(out, `sheet-${k}.jpg`)]);
}

// --- Loudness (ebur128): integrated LUFS and true peak of the whole mix.
const eb = run("ffmpeg", ["-hide_banner", "-nostats", "-i", video, "-filter_complex", "ebur128=peak=true", "-f", "null", "-"]).stderr;
const summary = eb.slice(eb.lastIndexOf("Summary:"));
const lufs = Number(summary.match(/I:\s+(-?[\d.]+) LUFS/)?.[1]);
const peak = Number(summary.match(/Peak:\s+(-?[\d.]+) dBFS/)?.[1]);

// --- Silences: with a continuous music bed there should be NONE inside the film (only near the very start/end).
const sd = run("ffmpeg", ["-hide_banner", "-nostats", "-i", video, "-af", "silencedetect=noise=-50dB:d=0.8", "-f", "null", "-"]).stderr;
const silences = [...sd.matchAll(/silence_start: ([\d.]+)[\s\S]*?silence_end: ([\d.]+)/g)]
  .map((m) => ({ from: Number(m[1]), to: Number(m[2]) }))
  .filter((s) => s.from > 2 && s.to < duration - 2);

// --- Caption checks.
const captionIssues = cues.flatMap((c, i) => {
  const issues: string[] = [];
  if (c.text.length > 90) issues.push(`cue ${i + 1}: ${c.text.length} chars, likely more than two lines`);
  if (c.end - c.start < 0.9) issues.push(`cue ${i + 1}: shown only ${(c.end - c.start).toFixed(2)} s`);
  if (/\d [%€$]|[€$] \d/.test(c.text)) issues.push(`cue ${i + 1}: number and unit separated by a breaking space`);
  if (/\[[a-z ]+\]/i.test(c.text)) issues.push(`cue ${i + 1}: audio tag leaked into the caption`);
  return issues;
});
// --- Pauses: the voice stops and the viewer waits for the app or the cursor (a slow click, a long load).
const PAUSE_S = 3;
const pauses = cues.slice(1).flatMap((c, i) =>
  c.start - cues[i].end > PAUSE_S ? [`${(c.start - cues[i].end).toFixed(1)} s without voice after ${cues[i].end.toFixed(1)} s ("${cues[i].text.slice(0, 40)}…")`] : []);
const banned = ban.filter((b) => srt.toLowerCase().includes(b.toLowerCase())).map((b) => `"${b}" in captions`);

const hard = [
  ...banned,
  ...silences.map((s) => `silence ${s.from.toFixed(1)}-${s.to.toFixed(1)} s (music gap?)`),
  ...(Number.isFinite(lufs) && Math.abs(lufs + 16) > 1.5 ? [`integrated loudness ${lufs} LUFS (target -16)`] : []),
  ...(Number.isFinite(peak) && peak > -1 ? [`true peak ${peak} dBFS (> -1)`] : []),
];
const report = { video, durationS: duration, lufs, truePeakDbfs: peak, silences, captionIssues, pauses, hard, frames: files.length, sheets: Math.ceil(files.length / 12) };
writeFileSync(join(out, "report.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
console.log(`\nNow LOOK at ${out}/sheet-*.jpg. Banned on-screen text (real domains, localhost in previews) can only be found by eye.`);
process.exit(hard.length ? 1 : 0);
