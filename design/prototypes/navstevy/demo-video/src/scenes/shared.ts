import type { Stage } from "../stage.ts"

export const APP = "/auris-navstevy-v6.html"
export const SEED = `${APP}?seed=1`

/** Off camera: open the clean account and click through the first-run modal (specialty, microphone, no tour). */
export async function skipOnboarding(s: Stage) {
  await s.page.goto(s.url(APP), { waitUntil: "load" })
  await s.page.selectOption("#onb-spec", { index: 1 })
  await s.page.locator(".onb-modal").getByRole("button", { name: "Pokračovat" }).click()
  await s.page.locator(".onb-modal").getByRole("button", { name: "Povolit mikrofon" }).click()
  await s.page.locator(".browser-prompt").getByRole("button", { name: "Povolit" }).click()
  await s.page.getByRole("button", { name: "Teď ne" }).click()
  await s.page.locator(".dock .composer .input-btn--audio").waitFor()
}

/** Off camera: record the first visit and generate the report, so a scene can start on a finished, named report. */
export async function firstVisit(s: Stage) {
  await skipOnboarding(s)
  await s.page.locator(".dock .composer .input-btn--audio").click()
  await s.page.waitForTimeout(900)
  await s.page.locator(".dock .composer .recording-row .btn-dark").click()
  await s.page.locator(".dock .composer .btn-tint--edit").waitFor({ timeout: 15_000 })
  await s.page.locator(".report-card--live .section-body").first().waitFor({ timeout: 15_000 })
  await s.page.waitForFunction(() => !document.querySelector(".visit-header h1")?.textContent?.includes("Nová návštěva"), null, { timeout: 15_000 })
  await s.page.waitForTimeout(600)
}

export const rail = (s: Stage, name: string) => s.page.locator(".rail .rail-btn", { hasText: name })
