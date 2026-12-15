import type { Video } from "../../src/video.ts";
import { uvod } from "./01-uvod.ts";
import { prvniSpusteni } from "./02-prvni-spusteni.ts";
import { novaNavsteva } from "./03-nova-navsteva.ts";
import { rozhovor } from "./04-rozhovor.ts";
import { zprava } from "./05-zprava.ts";
import { exportScene } from "./06-export.ts";
import { coDal } from "./07-co-dal.ts";
import { kdoCo, triKroky, vstupy, vyzva } from "../jak-funguje-auris-one/grafika.ts";

/**
 * Onboarding film for new users (TASK-3169). Scene 02 needs a fresh account: the first-run dialog shows once.
 * Animated graphics from "Jak funguje Auris One" open the steps they explain (team feedback 12/2026).
 */
export const video: Video = {
  title: "Jak začít s Auris One",
  scenes: [
    uvod,
    prvniSpusteni,
    { ...triKroky, opens: novaNavsteva },
    novaNavsteva,
    { ...vstupy, opens: rozhovor },
    rozhovor,
    { ...kdoCo, opens: zprava },
    zprava,
    exportScene,
    coDal,
    vyzva,
  ],
};
