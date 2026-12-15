import type { Video } from "../../src/video.ts";
import { uvod } from "../lekar-a-sestra/00-uvod.ts";
import { schema } from "../lekar-a-sestra/01-schema.ts";
import { sestra } from "../lekar-a-sestra/02-sestra.ts";
import { lekar } from "../lekar-a-sestra/03-lekar.ts";
import { zprava } from "../lekar-a-sestra/04-zprava.ts";
import { zaver } from "../lekar-a-sestra/99-zaver.ts";

/**
 * Instagram reel (9:16) of the lekar-a-sestra web film: the same scenes, the app in its phone layout.
 * Render with DEMO_WIDTH=1080 DEMO_HEIGHT=1920 DEMO_SCALE=2; the graphics switch layout on orientation: portrait.
 */
export const video: Video = {
  title: "Jedna ordinace, jeden Auris One",
  scenes: [uvod, schema, sestra, lekar, zprava, zaver],
};
