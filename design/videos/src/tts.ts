import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CACHE_DIR, config, elevenLabsKey } from "./config.ts";
import { plain } from "./narration.ts";

/**
 * Chunked, cached TTS.
 *   - One chunk = one sentence (one Beat.say). Each chunk is cached by a hash of text + voice + model + settings,
 *     so a re-render after a UI change spends nothing and editing one sentence re-voices only that sentence.
 *   - Request stitching keeps one accent and prosody across chunks: each request carries the neighbouring
 *     sentences of the same scene (previous_text / next_text, tags stripped). The context is NOT in the cache key.
 *     When the previous chunk was generated in this same run, its request id is sent as previous_request_ids
 *     instead (stronger continuity; ElevenLabs keeps ids for a limited time, so it only helps within one run).
 *   - A character cap (ELEVENLABS_MAX_CHARS) is checked for the WHOLE run before any paid call.
 *   - ELEVENLABS_MAX_CHARS=0 is a free dry run with macOS `say` (swap in espeak/piper on Linux).
 */
export interface Clip {
  file: string;
  durationMs: number;
}
interface Context {
  previous?: string;
  next?: string;
  previousRequestId?: string;
}

const API = "https://api.elevenlabs.io";

const elevenlabs = {
  name: "elevenlabs",
  cacheKey: () => {
    const t = config.tts;
    return `el|${t.voiceId}|${t.model}|${t.language}|${t.seed}|${t.stability}|${t.similarity}|${t.speed}|${t.sampleRate}`;
  },
  /** Returns the request id (for stitching the next chunk). */
  async synth(text: string, outFile: string, ctx: Context): Promise<string | undefined> {
    const t = config.tts;
    if (!t.voiceId) throw new Error("ELEVENLABS_VOICE_ID is not set");
    const stitch = t.stitch
      ? ctx.previousRequestId
        ? { previous_request_ids: [ctx.previousRequestId], ...(ctx.next ? { next_text: plain(ctx.next) } : {}) }
        : { ...(ctx.previous ? { previous_text: plain(ctx.previous) } : {}), ...(ctx.next ? { next_text: plain(ctx.next) } : {}) }
      : {};
    const res = await fetch(`${API}/v1/text-to-speech/${t.voiceId}?output_format=pcm_${t.sampleRate}`, {
      method: "POST",
      headers: { "xi-api-key": elevenLabsKey(), "Content-Type": "application/json" },
      body: JSON.stringify({
        text, // v3/v4 read [audio tags] inside the text
        model_id: t.model,
        language_code: t.language,
        seed: t.seed,
        ...stitch,
        voice_settings: { stability: t.stability, similarity_boost: t.similarity, ...(t.speed !== 1 ? { speed: t.speed } : {}) },
      }),
    });
    if (!res.ok) throw new Error(`ElevenLabs TTS failed: HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
    writeFileSync(outFile, pcmToWav(Buffer.from(await res.arrayBuffer()), t.sampleRate));
    return res.headers.get("request-id") ?? undefined;
  },
};

const say = {
  name: "say",
  cacheKey: () => `say|${config.tts.sayVoice}|${config.tts.sayRate}|${config.tts.sampleRate}`,
  async synth(text: string, outFile: string): Promise<string | undefined> {
    execFileSync("say", ["-v", config.tts.sayVoice, "-r", String(config.tts.sayRate), "--file-format=WAVE", `--data-format=LEI16@${config.tts.sampleRate}`, "-o", outFile, plain(text)]);
    return undefined;
  },
};

/** Free local voice on Linux: DEMO_TTS_CMD gets {text} and {out}, must write a 24 kHz mono WAV to {out}. */
const local = {
  name: "local",
  cacheKey: () => `local|${process.env.DEMO_TTS_CMD}|${process.env.DEMO_TTS_VARIANT ?? ""}|${config.tts.sampleRate}`,
  async synth(text: string, outFile: string): Promise<string | undefined> {
    const cmd = process.env.DEMO_TTS_CMD!.replaceAll("{text}", plain(text).replaceAll('"', "'")).replaceAll("{out}", outFile);
    execFileSync("bash", ["-c", cmd], { stdio: ["ignore", "inherit", "inherit"] });
    return undefined;
  },
};

export const provider = config.tts.maxChars > 0 ? elevenlabs : process.env.DEMO_TTS_CMD ? local : say;
const dir = join(CACHE_DIR, "tts", provider.name);
const fileFor = (text: string) => join(dir, `${createHash("sha256").update(`${provider.cacheKey()}\n${text}`).digest("hex").slice(0, 24)}.wav`);

/** Voice every distinct sentence once. `scenes` = each scene's sentences in order (neighbours = stitching context). */
export async function voice(scenes: string[][]): Promise<Map<string, Clip>> {
  mkdirSync(dir, { recursive: true });
  if (provider === elevenlabs && config.tts.read === "scene") return voiceScenes(scenes);
  const context = new Map<string, Context>();
  for (const says of scenes) says.forEach((s, i) => context.has(s) || context.set(s, { previous: says[i - 1], next: says[i + 1] }));
  const unique = [...context.keys()];
  const missing = unique.filter((s) => !existsSync(fileFor(s)));
  const chars = missing.reduce((n, s) => n + s.length, 0);
  if (provider === elevenlabs && chars > config.tts.maxChars)
    throw new Error(`Spend cap: ${chars} new characters (${missing.length} clips) > ELEVENLABS_MAX_CHARS=${config.tts.maxChars}. Raise the cap or render fewer scenes.`);
  console.log(`[tts] ${provider.name}: ${unique.length} clips, ${unique.length - missing.length} cached, ${missing.length} new (${chars} chars)`);

  const ids = new Map<string, string>();
  for (const s of missing) {
    const ctx = context.get(s)!;
    const prevId = ctx.previous ? ids.get(ctx.previous) : undefined;
    const tmp = `${fileFor(s)}.part`;
    const id = await provider.synth(s, tmp, { ...ctx, previousRequestId: prevId });
    renameSync(tmp, fileFor(s)); // atomic: an interrupted run never leaves a half clip in the cache
    if (id) ids.set(s, id);
  }
  return new Map(unique.map((s) => [s, withTempo(fileFor(s))]));
}

/**
 * Each scene read in ONE request (/with-timestamps), then cut into one clip per sentence halfway through the pause
 * between them. Cached per scene: changing one sentence re-voices its whole scene.
 */
async function voiceScenes(scenes: string[][]): Promise<Map<string, Clip>> {
  const t = config.tts;
  const files = (says: string[]) => {
    const key = createHash("sha256").update(`${elevenlabs.cacheKey()}|scene\n${says.join("\n")}`).digest("hex").slice(0, 24);
    return says.map((_, i) => join(dir, `scene-${key}-${i}.wav`));
  };
  const missing = scenes.filter((says) => files(says).some((f) => !existsSync(f)));
  const chars = missing.reduce((n, says) => n + says.join(" ").length, 0);
  if (chars > t.maxChars) throw new Error(`Spend cap: ${chars} new characters > ELEVENLABS_MAX_CHARS=${t.maxChars}.`);
  console.log(`[tts] elevenlabs, whole scenes: ${scenes.length} scenes, ${missing.length} new (${chars} chars)`);
  for (const says of missing) {
    const text = says.join(" ");
    const res = await fetch(`${API}/v1/text-to-speech/${t.voiceId}/with-timestamps?output_format=pcm_${t.sampleRate}`, {
      method: "POST",
      headers: { "xi-api-key": elevenLabsKey(), "Content-Type": "application/json" },
      body: JSON.stringify({ text, model_id: t.model, language_code: t.language, seed: t.seed, voice_settings: { stability: t.stability, similarity_boost: t.similarity } }),
    });
    if (!res.ok) throw new Error(`ElevenLabs TTS failed: HTTP ${res.status} ${(await res.text()).slice(0, 300)}`);
    const body = (await res.json()) as { audio_base64: string; alignment: { characters: string[]; character_start_times_seconds: number[]; character_end_times_seconds: number[] } };
    const pcm = Buffer.from(body.audio_base64, "base64");
    const { characters: chs, character_start_times_seconds: st, character_end_times_seconds: en } = body.alignment;
    if (chs.join("") !== text) throw new Error("ElevenLabs alignment does not match the text; cannot cut the scene");
    // Sentence i spans [from_i, to_i) in `text`; cut halfway between its last character and the next one's first.
    const spans = says.reduce<[number, number][]>((acc, s) => [...acc, [acc.length ? acc[acc.length - 1][1] + 1 : 0, (acc.length ? acc[acc.length - 1][1] + 1 : 0) + s.length]], []);
    const total = pcm.length / 2 / t.sampleRate;
    const cuts = [Math.max(0, st[0] - 0.05), ...spans.slice(1).map(([from], i) => (en[spans[i][1] - 1] + st[from]) / 2), total];
    const sample = (sec: number) => Math.round(sec * t.sampleRate) * 2;
    files(says).forEach((f, i) => writeFileSync(f, pcmToWav(pcm.subarray(sample(cuts[i]), sample(cuts[i + 1])), t.sampleRate)));
  }
  return new Map(scenes.flatMap((says) => files(says).map((f, i) => [says[i], withTempo(f)] as const)));
}

/** The cached clip, or its sped-up copy (cached next to it) when DEMO_VOICE_TEMPO is set. */
function withTempo(file: string): Clip {
  const { tempo } = config.tts;
  const out = tempo === 1 ? file : file.replace(/\.wav$/, `.x${tempo}.wav`);
  if (!existsSync(out)) execFileSync("ffmpeg", ["-v", "error", "-y", "-i", file, "-filter:a", `atempo=${tempo}`, "-ar", String(config.tts.sampleRate), out]);
  return { file: out, durationMs: wavDurationMs(out) };
}

/** Free: list models (pick the newest that lists ELEVENLABS_LANGUAGE). */
export async function listModels() {
  const res = await fetch(`${API}/v1/models`, { headers: { "xi-api-key": elevenLabsKey() } });
  if (!res.ok) throw new Error(`GET /v1/models: HTTP ${res.status}`);
  const models = (await res.json()) as { model_id: string; can_do_text_to_speech?: boolean; languages?: { language_id: string }[] }[];
  const lang = config.tts.language;
  return models.filter((m) => m.can_do_text_to_speech !== false).map((m) => ({ id: m.model_id, [lang]: !!m.languages?.some((l) => l.language_id === lang) }));
}

/** Free: check the key and voice id. */
export async function checkVoice() {
  const res = await fetch(`${API}/v1/voices/${config.tts.voiceId}`, { headers: { "xi-api-key": elevenLabsKey() } });
  if (!res.ok) throw new Error(`Voice check failed: HTTP ${res.status}`);
  return ((await res.json()) as { name: string }).name;
}

/** Wrap raw 16-bit LE mono PCM in a WAV header. */
export function pcmToWav(pcm: Buffer, sampleRate: number): Buffer {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0);
  h.writeUInt32LE(36 + pcm.length, 4);
  h.write("WAVEfmt ", 8);
  h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20);
  h.writeUInt16LE(1, 22);
  h.writeUInt32LE(sampleRate, 24);
  h.writeUInt32LE(sampleRate * 2, 28);
  h.writeUInt16LE(2, 32);
  h.writeUInt16LE(16, 34);
  h.write("data", 36);
  h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

/** Duration from the WAV header: exact timing without ffprobe. */
export function wavDurationMs(file: string): number {
  const buf = readFileSync(file);
  let byteRate = 0;
  for (let off = 12; off + 8 <= buf.length; ) {
    const id = buf.toString("ascii", off, off + 4);
    const size = buf.readUInt32LE(off + 4);
    if (id === "fmt ") byteRate = buf.readUInt32LE(off + 16);
    if (id === "data" && byteRate) return Math.round((Math.min(size, buf.length - off - 8) / byteRate) * 1000);
    off += 8 + size + (size % 2);
  }
  throw new Error(`Not a PCM WAV: ${file}`);
}
