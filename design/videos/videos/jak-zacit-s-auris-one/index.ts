import type { Video } from "../../src/video.ts";
import { uvod } from "./01-uvod.ts";
import { prvniSpusteni } from "./02-prvni-spusteni.ts";
import { novaNavsteva } from "./03-nova-navsteva.ts";
import { rozhovor } from "./04-rozhovor.ts";
import { zprava } from "./05-zprava.ts";
import { exportScene } from "./06-export.ts";
import { coDal } from "./07-co-dal.ts";
import { zaver } from "./99-zaver.ts";

/** Onboarding film for new users (TASK-3169). Scene 02 needs a fresh account: the first-run dialog shows once. */
export const video: Video = {
  title: "Jak začít s Auris One",
  scenes: [uvod, prvniSpusteni, novaNavsteva, rozhovor, zprava, exportScene, coDal, zaver],
};
