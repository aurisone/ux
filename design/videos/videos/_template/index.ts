import type { Video } from "../../src/video.ts";
import { uvod } from "./01-uvod.ts";
import { funkce } from "./02-funkce.ts";
import { zaver } from "./99-zaver.ts";

/**
 * Template for a short feature tutorial (30–90 s, one feature). Copy the folder to videos/<slug>/, rename,
 * rewrite the narration from the task's spec and the labels in src/locales/cs, then render with DEMO_VIDEO=<slug>.
 * Folders starting with "_" are not listed as videos.
 */
export const video: Video = {
  title: "Název funkce",
  scenes: [uvod, funkce, zaver],
};
