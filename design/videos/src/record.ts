import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { config } from "./config.ts";
import { reset, signIn } from "./hooks.ts";
import { keepTogether, plain } from "./narration.ts";
import type { Scene } from "./scene.ts";
import { startScreencast, type Frame } from "./screencast.ts";
import { Stage, overlayScript } from "./stage.ts";
import type { Clip } from "./tts.ts";

/** A narration clip placed on the recording's timeline (ms from screencast start). */
export interface Cue {
  startMs: number;
  endMs: number;
  text: string;
  clip: Clip;
}

/** One recorded scene: frames + where the cut starts/ends + the voice cues. Saved as out/<id>/take.json. */
export interface Take {
  frames: Frame[];
  inMs: number;
  outMs: number;
  cues: Cue[];
  voice?: string;
  title?: string;
  /** A full-screen card (intro/outro): the compositor shows it edge to edge, not inside the app card. */
  bleed?: boolean;
  viewport?: { width: number; height: number };
  focus?: Stage["focus"];
}

const LEAD_IN_MS = 500;
/** Scene `start` that keeps the page where `prepare` left it (e.g. the newest visit, whose id is not known up front). */
export const HERE = "*";
const TAIL_MS = 800;

/** Chrome's WebAuthn virtual authenticator: a platform passkey that verifies without a prompt (Face ID stand-in). */
async function addVirtualAuthenticator(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  });
}

/**
 * Record one scene: sign in and reset off camera, open `start`, then for each beat set the caption, start the
 * action and wait for max(voice + gap + hold, action). One browser per scene, so two scenes can record in parallel
 * against ONE app server (--jobs=2).
 */
function promptUntilAsked() {
  let asked = false;
  const getUserMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = (c) => ((asked = true), getUserMedia(c));
  const query = navigator.permissions.query.bind(navigator.permissions);
  navigator.permissions.query = async (d) => {
    const status = await query(d);
    if (asked || d.name !== "microphone") return status;
    return new Proxy(status, { get: (t, k) => (k === "state" ? "prompt" : Reflect.get(t, k)) });
  };
}

export async function record(scene: Scene, clips: Map<string, Clip>, workDir: string): Promise<Take> {
  mkdirSync(workDir, { recursive: true });
  const { width, height } = config.viewport;
  // Without an explicit window size, headless Chrome cuts the screencast to its default window height.
  // The app hears this WAV as the microphone (dictation, recorded consultations).
  const audio = scene.audio ?? process.env.DEMO_FAKE_AUDIO;
  const mic = audio ? ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${audio}%noloop`] : [];
  const browser = await chromium.launch({ channel: config.channel || undefined, executablePath: config.executablePath, headless: config.headless, args: [`--window-size=${width},${height}`, `--force-device-scale-factor=${config.scale * config.capture}`, ...mic] });
  try {
    // Playwright's request API ignores HTTPS_PROXY; sign-in and route warming go through it.
    const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined;
    const ctx = await browser.newContext({
      proxy,
      permissions: ["clipboard-read", "clipboard-write", ...(audio && !scene.micPrompt ? ["microphone"] : [])],
      viewport: config.viewport,
      deviceScaleFactor: config.scale * config.capture,
      storageState: scene.storageState,
      // The overlay must also load on third-party pages with a strict CSP.
      bypassCSP: true,
      colorScheme: "light",
      locale: config.locale,
      timezoneId: config.timezone,
    });
    await ctx.addInitScript({ content: overlayScript });
    // The fake-UI flag reports the microphone as granted, so the app would skip its own permission step.
    if (scene.micPrompt) await ctx.addInitScript(promptUntilAsked);
    // Keep the app above the caption band (recording only).
    if (process.env.DEMO_APP_CSS)
      await ctx.addInitScript({
        content: `document.addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = ${JSON.stringify(process.env.DEMO_APP_CSS)}; document.head.appendChild(s); });`,
      });
    if (!scene.noSignIn && !scene.storageState) {
      await signIn(ctx);
      await reset(ctx);
    }
    // Warm routes: a dev server compiles them now instead of mid-take.
    for (const path of [scene.start, ...(scene.warm ?? [])].filter((p) => p.startsWith("/"))) await ctx.request.get(`${config.baseUrl}${path}`).catch(() => {});

    const page = await ctx.newPage();
    if (scene.passkey) await addVirtualAuthenticator(page);
    const stage = new Stage(page);
    await scene.prepare?.(stage);
    // prepare may already be on the start page (with state a reload would lose).
    if (scene.start !== HERE && page.url() !== stage.url(scene.start)) await stage.goto(scene.start);
    if (scene.noCursor) await page.evaluate(() => window.__demo?.cursor(false));
    const cast = await startScreencast(page, join(workDir, "frames"));
    stage.clock = cast.now;

    await page.mouse.move(width * 0.62, height * 0.45);
    if (!scene.untitled) await stage.lowerThird(scene.title, scene.subtitle, scene.titleAt);
    await stage.wait(LEAD_IN_MS);

    const inMs = cast.now() - LEAD_IN_MS / 2;
    const cues: Cue[] = [];
    for (const [i, beat] of scene.beats.entries()) {
      const clip = clips.get(beat.say);
      if (!clip) throw new Error(`No voice clip for "${beat.say}"`);
      const text = keepTogether(beat.caption ?? plain(beat.say));
      const startMs = cast.now();
      await stage.ring(null); // each sentence starts clean: the previous outline fades with its sentence
      await stage.caption(text);
      const minMs = clip.durationMs + config.beatGapMs + (beat.hold ?? 0);
      await Promise.all([beat.do?.(stage), stage.wait(minMs)]).catch((err: unknown) => {
        // The error names the scene, the beat and the locator, so a UI change breaks one short scene clearly.
        throw new Error(`${scene.id}, beat ${i + 1} ("${beat.say.slice(0, 50)}..."): ${err instanceof Error ? err.message : err}`);
      });
      cues.push({ startMs, endMs: startMs + clip.durationMs, text, clip });
    }
    await stage.caption("");
    await stage.wait(TAIL_MS);
    // endTake never cuts the voice: the take runs at least until the last sentence is spoken.
    const outMs = stage.endMs !== undefined ? Math.min(cast.now(), Math.max(stage.endMs, cues.at(-1)?.endMs ?? 0) + TAIL_MS) : cast.now();
    const frames = await cast.stop();
    if (!frames.length) throw new Error("Screencast produced no frames");
    return { frames, inMs, outMs, cues, title: scene.untitled ? undefined : scene.title, bleed: !!(scene.untitled && scene.noCursor), viewport: config.viewport, focus: stage.focus };
  } finally {
    await browser.close();
  }
}
