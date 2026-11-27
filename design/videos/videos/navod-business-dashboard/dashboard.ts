/** Helpers for the business dashboard how-to. URLs and the Notion session come from the environment, never from git. */
import type { Beat } from "../../src/scene.ts";
import type { Stage } from "../../src/stage.ts";

const need = (name: string) => {
  const v = process.env[name];
  if (!v) throw new Error(`Set ${name} (see index.ts)`);
  return v;
};

/** Written words the Czech voice gets wrong, spelled as a Czech speaker says them. Captions keep the written form. */
const SPOKEN: [RegExp, string][] = [
  [/\bCRM\b/g, "cé er em"],
  [/\bBusiness dashboard/g, "byznys dešbórd"],
  [/\bDashboard/g, "Dešbórd"],
  [/\bdashboard/g, "dešbórd"],
  [/\bNotion/g, "Noušn"],
  [/\b([Ee])nterprise\b/g, "$1ntrprajz"],
  [/\bdeal/g, "dýl"],
];

const MAX_CAPTION = 90;

/** Split a long sentence at the comma or dash nearest its middle, so each caption fits two lines. */
function split(text: string): string[] {
  if (text.length <= MAX_CAPTION) return [text];
  const cuts = [...text.matchAll(/, | — /g)].map((m) => m.index! + (m[0] === ", " ? 1 : 2));
  if (!cuts.length) return [text];
  const at = cuts.reduce((a, b) => (Math.abs(b - text.length / 2) < Math.abs(a - text.length / 2) ? b : a));
  return [text.slice(0, at).trim(), text.slice(at).trim()];
}

/**
 * One sentence (one or two beats): `text` is the caption, the voice reads it respelled; `stress` is read with
 * emphasis. `do` runs with the first beat, `hold` after the last.
 */
export function line(text: string, beat: Omit<Beat, "say" | "caption"> & { stress?: string } = {}): Beat[] {
  const { stress, do: action, hold } = beat;
  const parts = split(text);
  return parts.map((part, i) => {
    let say = SPOKEN.reduce((t, [re, to]) => t.replace(re, to), part);
    if (stress) say = say.replace(stress, stress.toUpperCase());
    return { say, caption: part, ...(i === 0 && action ? { do: action } : {}), ...(i === parts.length - 1 && hold ? { hold } : {}) };
  });
}

/** Off camera: the live dashboard, without the host's badge, scrolled to `section` if given. */
export async function openDashboard(s: Stage, section?: string) {
  await s.page.addInitScript(() =>
    document.addEventListener("DOMContentLoaded", () => {
      const st = document.createElement("style");
      st.textContent = "#nl-badge-frame{display:none!important}";
      document.head.appendChild(st);
    }),
  );
  await s.page.goto(need("DASHBOARD_URL"), { waitUntil: "networkidle", timeout: 60_000 });
  await s.page.locator(".pf-tile").first().waitFor({ timeout: 30_000 });
  if (section) await s.scrollTo(s.page.locator(section), 20, 1);
  await s.page.waitForTimeout(800);
}

export const notionState = () => process.env.NOTION_STATE;

/** Off camera: the Notion page Business dashboard, sidebar closed, settings toggle collapsed. */
export async function openNotion(s: Stage) {
  await s.page.goto(need("NOTION_DASHBOARD_PAGE"), { waitUntil: "domcontentloaded", timeout: 60_000 });
  const toggle = settingsToggle(s);
  await toggle.waitFor({ timeout: 60_000 });
  await s.page.waitForTimeout(2500);
  const sidebarShown = () => s.page.evaluate(() => !!document.elementFromPoint(100, 400)?.closest(".notion-sidebar-container"));
  if (await sidebarShown()) await s.page.locator('[aria-label="Close sidebar"]').first().click({ force: true });
  await s.page.waitForTimeout(1000);
  await s.page.keyboard.press("Escape");
  if (await sidebarShown()) throw new Error("Notion sidebar still open (personal items would be on camera)");
  const button = toggle.locator('[role="button"]').first();
  if ((await button.getAttribute("aria-expanded")) === "true") await button.click();
  await s.page.waitForTimeout(1500);
}

export const settingsToggle = (s: Stage) => s.page.locator(".notion-toggle-block", { hasText: "Nastavení dashboardu" }).first();

/** Database n (0-2) inside the settings toggle: its title row (view tabs) and its table. */
export function table(s: Stage, n: number) {
  const views = settingsToggle(s).locator(".notion-collection_view-block:not(.notion-collection_view-block *)");
  const block = views.nth(n);
  return { block, title: block.locator(".notion-collection_view-block").first(), header: (name: string) => block.locator(".notion-table-view-header-cell", { hasText: name }).first() };
}
