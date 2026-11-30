import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Every knob comes from the environment, so the same kit works for any app.
 * Nothing secret has a default: the API key and the voice id must be supplied by whoever runs the render.
 */
export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
/** Per video, so films never overwrite each other's scene takes. */
export const OUT_DIR = join(ROOT, "out", process.env.DEMO_VIDEO?.trim() || "_");
export const CACHE_DIR = join(ROOT, ".cache");

const env = (name: string, fallback = "") => process.env[name]?.trim() || fallback;
const num = (name: string, fallback: number) => {
  const raw = env(name);
  if (!raw) return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) throw new Error(`${name} must be a number, got "${raw}"`);
  return n;
};

const baseUrl = env("DEMO_BASE_URL", "http://localhost:3000").replace(/\/$/, "");

export const config = {
  /** The app under recording. Prefer a LOCAL production build with a demo-video flag (see references/prerequisites.md). */
  baseUrl,
  isLocal: /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(baseUrl),
  /** Address shown on screen instead of localhost (chat links, fake address bars). */
  displayUrl: env("DEMO_DISPLAY_URL", "https://app.example.com"),
  /** Video frame size, px. */
  output: { width: num("DEMO_WIDTH", 1920), height: num("DEMO_HEIGHT", 1080) },
  /** Device scale factor: the page is laid out at output / scale CSS px and captured at full output size (1.25 = 125 % zoom). */
  scale: num("DEMO_SCALE", 1),
  /** Capture at this multiple of the output size (sharp zoom-ins in the card style); the viewport stays the same. */
  capture: num("DEMO_CAPTURE", 1),
  /** "card": no captions/lower-third in the page; tools/compose.py frames the app on the brand background instead. */
  style: env("DEMO_STYLE", ""),
  /** CSS viewport the app is laid out in. */
  get viewport() {
    return { width: Math.round(this.output.width / this.scale), height: Math.round(this.output.height / this.scale) };
  },
  /** "chrome" drives the installed Google Chrome; "" uses Playwright's bundled Chromium. */
  channel: env("DEMO_BROWSER_CHANNEL", ""),
  /** Chromium binary to use instead of the one bundled with the installed Playwright version (cloud sessions ship their own). */
  executablePath: env("DEMO_CHROMIUM") || undefined,
  headless: env("DEMO_HEADED") !== "1",
  locale: env("DEMO_LOCALE", "en-US"),
  timezone: env("DEMO_TIMEZONE", "UTC"),
  /** Silence after each narration beat, ms. 300 feels brisk; 450 feels calm. */
  beatGapMs: num("DEMO_BEAT_GAP_MS", 300),
  /** Brand colour as "r, g, b" (take it from the app's CSS tokens, e.g. --primary). Used by cursor halo, outline, ripple. */
  brandRgb: env("DEMO_BRAND_RGB", "64, 87, 214"),
  finish: {
    /** Lead-in and tail padding, ms. */
    pad: num("DEMO_PAD_MS", 1500),
    /** Music file; default: first .mp3 in assets/music/. "off" disables music. */
    music: env("DEMO_MUSIC"),
    /** Music level before ducking, dB. */
    musicDb: num("DEMO_MUSIC_DB", -20),
  },
  tts: {
    /** Hard cap on NEW ElevenLabs characters per run. 0 = dry run with a free local voice (macOS `say`). */
    maxChars: num("ELEVENLABS_MAX_CHARS", 0),
    /** Required for the paid voice; never commit it. */
    voiceId: env("ELEVENLABS_VOICE_ID"),
    /** Newest model that speaks English; check with `npm run render -- --models` (free GET /v1/models). */
    model: env("ELEVENLABS_MODEL", "eleven_v4"),
    /** Pin the language so the accent never drifts. */
    language: env("ELEVENLABS_LANGUAGE", "en"),
    /** Fixed seed: best-effort deterministic sampling, so a re-voice sounds the same. */
    seed: num("ELEVENLABS_SEED", 1234),
    stability: num("ELEVENLABS_STABILITY", 0.75),
    similarity: num("ELEVENLABS_SIMILARITY", 0.9),
    speed: num("ELEVENLABS_SPEED", 1),
    /** Speed up (or slow down) every clip after synthesis, pitch kept (ffmpeg atempo). eleven_v3 ignores `speed`. */
    tempo: num("DEMO_VOICE_TEMPO", 1),
    /**
     * "sentence": one request per sentence (re-voice one sentence alone). "scene": the whole scene in one request,
     * cut into sentences by the character timestamps: one continuous read, natural intonation across sentences.
     */
    read: env("ELEVENLABS_READ", "sentence") as "sentence" | "scene",
    /** Send the neighbouring sentences (previous_text / next_text) so clips continue one read. */
    stitch: env("ELEVENLABS_STITCH", "1") === "1",
    /** Raw PCM: exact durations from the WAV header, works on every plan. */
    sampleRate: 24000,
    sayVoice: env("SAY_VOICE", "Daniel"),
    sayRate: num("SAY_RATE", 185),
  },
};

/** ELEVENLABS_API_KEY, else ~/.config/elevenlabs/api_key. Never logged, never written to the repo. */
export function elevenLabsKey(): string {
  const fromEnv = env("ELEVENLABS_API_KEY");
  if (fromEnv) return fromEnv;
  const file = join(homedir(), ".config", "elevenlabs", "api_key");
  if (existsSync(file)) return readFileSync(file, "utf8").trim();
  throw new Error("No ElevenLabs key: set ELEVENLABS_API_KEY or create ~/.config/elevenlabs/api_key");
}
