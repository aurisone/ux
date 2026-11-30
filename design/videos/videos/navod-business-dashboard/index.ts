import type { Video } from "../../src/video.ts";
import { coToJe } from "./01-co-to-je.ts";
import { karty } from "./02-karty.ts";
import { kvartaly } from "./03-kvartaly.ts";
import { zpravy } from "./04-zpravy.ts";
import { pilire } from "./05-pilire.ts";
import { nastaveni } from "./06-nastaveni.ts";
import { aktualizace } from "./07-aktualizace.ts";
import { zaver } from "./99-zaver.ts";

/**
 * How-to of the business dashboard (aurisone/forecast-dashboard) for the sales team. Internal: it shows live CRM
 * data, so the rendered film is never published. Needs, from outside git:
 *   DASHBOARD_URL          the dashboard link with its ?key= (Notion page Business dashboard, blue callout)
 *   NOTION_DASHBOARD_PAGE  URL of that Notion page
 *   NOTION_STATE           Playwright storageState of a Notion login (scene 06)
 * Render with DEMO_MUSIC=off (the brief asks for no music) and DEMO_VOICE_TEMPO=1.1 (the brief asks for under 4 min).
 */
export const video: Video = {
  title: "Jak číst business dashboard",
  scenes: [coToJe, karty, kvartaly, zpravy, pilire, nastaveni, aktualizace, zaver],
};
