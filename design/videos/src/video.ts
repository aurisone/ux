import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./config.ts";
import type { Scene } from "./scene.ts";

/** One film: its scenes and the title on the intro card. Lives in videos/<slug>/index.ts as `export const video`. */
export interface Video {
  title: string;
  scenes: Scene[];
}

export const VIDEOS_DIR = join(ROOT, "videos");
export const listVideos = () => readdirSync(VIDEOS_DIR).filter((d) => !d.startsWith("_") && existsSync(join(VIDEOS_DIR, d, "index.ts")));

/** The video selected by DEMO_VIDEO (its folder name); also the output name out/<slug>/<slug>.mp4. */
export const slug = process.env.DEMO_VIDEO?.trim() ?? "";
if (!slug || !existsSync(join(VIDEOS_DIR, slug, "index.ts")))
  throw new Error(`Set DEMO_VIDEO to one of: ${listVideos().join(", ")} (or copy videos/_template)`);
export const video: Video = (await import(join(VIDEOS_DIR, slug, "index.ts"))).video;
