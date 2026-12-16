import type { Stage } from "./stage.ts";

/**
 * The scene DSL. A scene is a list of beats; a beat is ONE spoken sentence plus what happens on screen
 * while it is spoken. The voice clip length drives the pacing: a beat lasts max(voice + gap + hold, action).
 * Re-voicing or editing a sentence therefore re-times the video with no manual editing.
 */
export interface Beat {
  /** Exactly what the TTS reads. Numbers as words; at most one [audio tag] per SCENE; "..." = a spoken pause. */
  say: string;
  /** On-screen caption when it should differ from `say` (digits, currency symbols). */
  caption?: string;
  /** Runs when the beat starts, in parallel with the voice. */
  do?: (stage: Stage) => Promise<void>;
  /** Extra hold after the voice ends, ms. */
  hold?: number;
  /** Card style: a checklist item shown beside the card, ticked when this sentence starts (2-4 per scene). */
  check?: string;
}

export interface Scene {
  /** File-safe id and output name (out/<id>.mp4). Prefix with a number to set the order. */
  id: string;
  /** Lower-third title (and log name). */
  title: string;
  subtitle?: string;
  /** Lower-third at the top when the bottom-left holds the key UI. */
  titleAt?: "bottom" | "top";
  /** No lower-third (cold open, montage, close). */
  untitled?: boolean;
  /** A full-screen chapter card is inserted before this scene in the film. */
  chapter?: string;
  /** Path opened off camera before narration starts. */
  start: string;
  /** Other routes the scene visits: requested up front so a dev server compiles them before recording. */
  warm?: string[];
  /** Give the browser a virtual platform passkey (Face ID / Touch ID stand-in) so WebAuthn step-ups succeed. */
  passkey?: boolean;
  /** Off camera, after sign-in and before `start` opens: stills, served pages, replayed writes. */
  prepare?: (stage: Stage) => Promise<void>;
  /** Card style: a graphic shown in the card as the opening of this step scene (its title and step number). */
  opens?: Scene;
  /** Hide the cursor for the whole scene (title cards). */
  noCursor?: boolean;
  /** Do not sign in to the app (a scene of another site, e.g. Notion or a dashboard). */
  noSignIn?: boolean;
  /** Playwright storageState file (cookies of another site, captured once by a login script). Implies noSignIn. */
  storageState?: string;
  /** WAV the app hears as the microphone in this scene (overrides DEMO_FAKE_AUDIO). */
  audio?: string;
  /** Microphone not allowed yet: the app shows its own permission step; grant it in a beat with context().grantPermissions. */
  micPrompt?: boolean;
  /** The scene writes demo data: with --jobs it records alone, after the shared ones. */
  exclusive?: boolean;
  beats: Beat[];
}
