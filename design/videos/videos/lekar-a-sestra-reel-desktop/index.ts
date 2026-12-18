import type { Video } from "../../src/video.ts";
import { uvod } from "../lekar-a-sestra/00-uvod.ts";
import { schema } from "../lekar-a-sestra/01-schema.ts";
import { sestra } from "../lekar-a-sestra/02-sestra.ts";
import { lekar } from "../lekar-a-sestra/03-lekar.ts";
import { zprava } from "../lekar-a-sestra/04-zprava.ts";
import { zaver } from "../lekar-a-sestra/99-zaver.ts";

/**
 * Instagram reel (9:16) with the desktop app framed mid-frame, zooming in on what the voice talks about.
 * App scenes reuse the 16:9 takes of lekar-a-sestra, cards the 9:16 takes of lekar-a-sestra-reel; compose with DEMO_WIDTH=1080 DEMO_HEIGHT=1920 DEMO_ZOOM_MAX=2.4.
 */
export const video: Video = {
  title: "Jedna ordinace, jeden Auris One",
  scenes: [uvod, schema, sestra, lekar, zprava, zaver],
};
