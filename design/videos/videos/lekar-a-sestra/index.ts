import type { Video } from "../../src/video.ts";
import { uvod } from "./00-uvod.ts";
import { schema } from "./01-schema.ts";
import { sestra } from "./02-sestra.ts";
import { lekar } from "./03-lekar.ts";
import { zprava } from "./04-zprava.ts";
import { zaver } from "./99-zaver.ts";

/**
 * Web film (TASK-3796): a nurse prepares a visit, the doctor of the same practice team finishes it.
 * Two accounts in one team: 02 records as the nurse, 03 and 04 as the doctor (render them separately with each
 * account's AURIS_DEMO_EMAIL / AURIS_DEMO_PASSWORD, then --concat-only). The discount is only on the end card
 * (SLEVA_MESIC sets the month line), so the film outlives the campaign.
 */
export const video: Video = {
  title: "Jedna ordinace, jeden Auris One",
  scenes: [uvod, schema, sestra, lekar, zprava, zaver],
};
