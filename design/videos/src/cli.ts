import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { freemem, platform, totalmem } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";
import { ACCENTS, card } from "./brand.ts";
import { OUT_DIR, ROOT, config } from "./config.ts";
import { chapterCard, concatScenes, finishWithMusic, mediaSeconds, muxScene, musicTrack, takeSubtitles, writeSrt, type Subtitle } from "./media.ts";
import { record, type Take } from "./record.ts";
import type { Scene } from "./scene.ts";
import { slug, video } from "./video.ts";
import { checkVoice, listModels, provider, voice } from "./tts.ts";

const USAGE = `Usage: npm run render -- [scene-id-prefix ...] [options]

  (no ids)        every scene, then the film out/<DEMO_VIDEO>/<DEMO_VIDEO>.mp4
  01 02           only scenes whose id starts with a prefix (re-record only what changed)
  --script        print the narration + character count; records nothing, calls no TTS
  --models        list ElevenLabs models (free)        --check-voice  check key + voice id (free)
  --no-mux        record and voice, skip ffmpeg         --mux-only     re-mux from out/<id>/take.json
  --scenes-only   record + mux scenes, no film          --concat-only  rebuild the film from existing scene MP4s
  --jobs=2        two browsers against ONE app server; exclusive scenes record alone afterwards;
                  falls back to one below 30 % free memory

Voice: ELEVENLABS_MAX_CHARS=0 (default) = free dry-run voice. A positive cap enables ElevenLabs.`;

const args = process.argv.slice(2);
const flag = (n: string) => args.includes(n);
const prefixes = args.filter((a) => !a.startsWith("--"));
const selected: Scene[] = prefixes.length ? video.scenes.filter((s) => prefixes.some((p) => s.id.startsWith(p))) : video.scenes;
const narration = (s: Scene) => `${s.title}\n\n${s.beats.map((b) => b.say).join("\n\n")}\n`;

async function main() {
  if (flag("--help")) return console.log(USAGE);
  if (flag("--models")) return console.table(await listModels());
  if (flag("--check-voice")) return console.log(`Voice OK: ${await checkVoice()}`);
  if (!selected.length) throw new Error(`No scene matches ${prefixes.join(", ")}`);
  if (flag("--script")) {
    for (const s of selected) console.log(`-- ${s.id}\n${narration(s)}`);
    const chars = selected.flatMap((s) => s.beats.map((b) => b.say.length)).reduce((a, b) => a + b, 0);
    const words = selected.flatMap((s) => s.beats.map((b) => b.say.split(/\s+/).length)).reduce((a, b) => a + b, 0);
    return console.log(`${chars} characters, ${words} words (~${(words / 150).toFixed(1)} min at 150 wpm) in ${selected.length} scenes.`);
  }

  mkdirSync(OUT_DIR, { recursive: true });
  const takes = new Map<string, Take>();
  if (flag("--mux-only") || flag("--concat-only")) {
    for (const s of selected) {
      const f = join(OUT_DIR, s.id, "take.json");
      if (!existsSync(f)) throw new Error(`No recording for ${s.id}; render it first.`);
      takes.set(s.id, JSON.parse(readFileSync(f, "utf8")) as Take);
    }
  } else {
    // Voice the whole run first: the spend cap is checked once, before any recording or paid call.
    const clips = await voice(selected.map((s) => s.beats.map((b) => b.say)));
    const one = async (s: Scene) => {
      const dir = join(OUT_DIR, s.id);
      console.log(`[rec] ${s.id}`);
      const take: Take = { ...(await record(s, clips, dir)), voice: provider.name };
      writeFileSync(join(dir, "take.json"), JSON.stringify(take, null, 2));
      writeFileSync(join(dir, "narration.txt"), narration(s));
      takes.set(s.id, take);
    };
    const jobs = jobCount();
    const queue = [...(jobs > 1 ? selected.filter((s) => !s.exclusive) : selected)];
    await Promise.all(Array.from({ length: Math.min(jobs, queue.length) || 1 }, async () => { for (let s = queue.shift(); s; s = queue.shift()) await one(s); }));
    if (jobs > 1) for (const s of selected.filter((x) => x.exclusive)) await one(s);
  }
  if (flag("--no-mux")) return console.log("Recorded. Run again with --mux-only.");

  // One ffmpeg encode at a time (sequential loop): two parallel encodes + a browser + the app server exhaust RAM.
  const parts: { file: string; durationMs: number; subs: Subtitle[] }[] = [];
  for (const s of selected) {
    const take = takes.get(s.id)!;
    const dir = join(OUT_DIR, s.id);
    const srt = join(dir, "captions.srt");
    const subs = takeSubtitles(take);
    writeSrt(srt, subs);
    const file = join(OUT_DIR, `${s.id}.mp4`);
    if (!(flag("--concat-only") && existsSync(file))) muxScene(take, join(dir, "frames.ffconcat"), srt, file);
    parts.push({ file, durationMs: take.outMs - take.inMs, subs });
    // Raw frames are ~30-40 MB per scene; kept for the card compositor and --mux-only experiments.
    if (process.env.DEMO_KEEP_FRAMES !== "1" && config.style !== "card") rmSync(join(dir, "frames"), { recursive: true, force: true });
  }
  if (flag("--scenes-only") || parts.length < 2) return console.log("Scenes muxed.");

  if (config.style === "card") return cardFilm(selected, parts, prefixes.length ? "partial-demo" : slug);

  // Film: chapter cards between chapters, then padding + intro card + music + loudness.
  const tmp = join(OUT_DIR, "film-tmp");
  mkdirSync(tmp, { recursive: true });
  const film: typeof parts = [];
  let chapterNo = 0;
  for (const [i, s] of selected.entries()) {
    if (s.chapter && !prefixes.length) {
      chapterNo++;
      const png = join(tmp, `chapter-${chapterNo}.png`);
      const background = ACCENTS[(chapterNo - 1) % ACCENTS.length];
      await renderStill(card({ background, kicker: `Kapitola ${chapterNo}`, title: s.chapter }), png);
      const file = join(tmp, `chapter-${chapterNo}.mp4`);
      chapterCard(png, file, 2200, background);
      film.push({ file, durationMs: Math.round((mediaSeconds(file) ?? 1.9) * 1000), subs: [] });
    }
    film.push(parts[i]);
  }
  const name = prefixes.length ? "partial-demo" : slug;
  const joined = join(OUT_DIR, `${name}-joined.mp4`);
  const durationMs = film.reduce((t, p) => t + p.durationMs, 0);
  const subs = concatScenes(film, join(OUT_DIR, "concat.txt"), join(OUT_DIR, `${name}-joined.srt`), joined);
  const intro = join(tmp, "intro.png");
  await renderStill(card({ title: video.title, centerLogo: true }), intro);
  finishWithMusic({ video: joined, durationMs, subs, srt: join(OUT_DIR, `${name}.srt`), out: join(OUT_DIR, `${name}.mp4`), music: musicTrack(), intro });
  rmSync(joined, { force: true });
  rmSync(tmp, { recursive: true, force: true });
  console.log(`[film] out/${slug}/${name}.mp4 (+ .srt). Next: npm run check -- out/${slug}/${name}.mp4 --cues`);
}

async function renderStill(html: string, file: string, transparent = false) {
  const browser = await chromium.launch({ channel: config.channel || undefined, executablePath: config.executablePath, headless: true });
  try {
    const page = await browser.newPage({ viewport: config.output, deviceScaleFactor: 1 });
    await page.setContent(html);
    await page.waitForTimeout(150);
    await page.screenshot({ path: file, type: "png", omitBackground: transparent });
  } finally {
    await browser.close();
  }
}

/** --jobs=N; one browser when free memory < 30 % (macOS: memory_pressure, elsewhere os.freemem). */
function jobCount() {
  const want = Number(args.find((a) => a.startsWith("--jobs="))?.slice(7) ?? 1) || 1;
  if (want <= 1) return 1;
  let free = (freemem() / totalmem()) * 100;
  if (platform() === "darwin") free = Number((spawnSync("memory_pressure", [], { encoding: "utf8" }).stdout ?? "").match(/free percentage:\s*(\d+)/)?.[1] ?? free);
  if (free < 30) return console.log(`[jobs] ${free.toFixed(0)} % free: one browser`), 1;
  console.log(`[jobs] ${want} browsers (${free.toFixed(0)} % free)`);
  return want;
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});

/** Card style: tools/compose.py frames, zooms and dissolves the scenes; then padding, intro card, music, loudness. */
async function cardFilm(selected: Scene[], parts: { file: string; durationMs: number; subs: Subtitle[] }[], name: string) {
  const joined = join(OUT_DIR, `${name}-joined.mp4`);
  // Look of each scene from the current scene code (title, step, checklist): restyling needs no re-recording.
  const steps = selected.filter((s) => !(s.untitled && s.noCursor));
  for (const s of selected) {
    const take = JSON.parse(readFileSync(join(OUT_DIR, s.id, "take.json"), "utf8")) as Take;
    const checks = s.beats.flatMap((b, i) => (b.check && take.cues[i] ? [{ text: b.check, at: (take.cues[i].startMs - take.inMs) / 1000 }] : []));
    const step = steps.indexOf(s.opens ?? s) + 1;
    const title = s.opens?.title ?? (s.untitled ? undefined : s.title);
    const style = { title, bleed: !s.opens && !!(s.untitled && s.noCursor), step: step ? [step, steps.length] : undefined, checks };
    writeFileSync(join(OUT_DIR, s.id, "style.json"), JSON.stringify(style));
  }
  execFileSync("python3", [join(ROOT, "tools", "compose.py"), joined, ...selected.map((s) => join(OUT_DIR, s.id))], { stdio: "inherit" });
  const starts = JSON.parse(readFileSync(`${joined}.json`, "utf8")) as { startMs: number }[];
  const subs = parts.flatMap((p, i) => p.subs.map((s) => ({ ...s, startMs: s.startMs + starts[i].startMs, endMs: s.endMs + starts[i].startMs })));
  const durationMs = Math.round((mediaSeconds(joined) ?? 0) * 1000);
  // No still intro card: the film's own first scene is an animated card.
  finishWithMusic({ video: joined, durationMs, subs, srt: join(OUT_DIR, `${name}.srt`), out: join(OUT_DIR, `${name}.mp4`), music: musicTrack() });
  for (const f of [joined, `${joined}.json`]) rmSync(f, { force: true });
  console.log(`[film] out/${slug}/${name}.mp4 (+ .srt). Next: npm run check -- out/${slug}/${name}.mp4 --cues`);
}
