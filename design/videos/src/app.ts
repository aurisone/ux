/** Helpers for scenes that drive the Auris One app (shared by all videos). */
import { config } from "./config.ts";
import type { Stage } from "./stage.ts";

export const ASSETS = new URL("../assets/", import.meta.url).pathname;

/** The app switches to its phone layout below 768 CSS px (useIsMobile). */
export const isPhone = () => config.viewport.width < 768;

/** Off camera: open `path` and wait until the app has loaded (no "Přihlašuji…" spinner on camera). */
export async function openPage(s: Stage, path: string) {
  await s.page.goto(s.url(path), { waitUntil: "networkidle" });
  // Desktop shows the sidebar; the phone layout (a 9:16 reel) only its menu button.
  await s.page.locator('[aria-label="Hlavní navigace"]:visible, [data-testid="side-menu-show-button"]:visible').first().waitFor({ timeout: 30_000 });
  await s.page.waitForTimeout(600);
}

/** Off camera: open the newest visit, optionally on its finished report. */
export async function openNewestVisit(s: Stage, tab?: "report") {
  await openPage(s, "/");
  await s.page.locator('a[href^="/visits/"]').first().click();
  await s.page.waitForURL(/\/visits\/\d+/);
  if (tab === "report") {
    await s.page.getByTestId("report-tab").click();
    await s.page.waitForURL(/\/report\//);
    for (let i = 0; i < 120 && (await s.page.getByText("Zpráva se připravuje").count()); i++) await s.page.waitForTimeout(3000);
    await s.page.getByRole("button", { name: "Upravit hlasem" }).first().waitFor({ timeout: 300_000 });
  }
  await s.page.waitForTimeout(800);
}

/** Off camera: delete saved voice-edit presets, so the scene can save its own without a duplicate. */
export async function deleteVoicePresets(s: Stage) {
  const menus = s.page.getByRole("button", { name: /^Možnosti předvolby/ });
  for (let i = 0; i < 10 && (await menus.count()); i++) {
    await menus.first().click();
    await s.page.getByRole("menuitem", { name: "Smazat předvolbu" }).click();
    const confirm = s.page.getByRole("alertdialog").getByRole("button", { name: /Smazat/ });
    if (await confirm.isVisible({ timeout: 1500 }).catch(() => false)) await confirm.click();
    await s.page.waitForTimeout(1200);
  }
}
