import type { Scene } from "../scene.ts"
import { SEED } from "./shared.ts"

/** Hook: three cuts on a finished visit from the account with history. */
export const coldOpen: Scene = {
  id: "00-cold-open",
  title: "Úvod",
  untitled: true,
  start: SEED,
  prepare: async s => {
    await s.page.goto(s.url(SEED), { waitUntil: "load" })
    await s.page.locator(".listpanel .visit-item", { hasText: "Kopecký" }).click()
    await s.page.locator(".report-card--live").waitFor()
  },
  beats: [
    {
      say: "Pacient odešel před chvílí a zpráva z návštěvy už je napsaná.",
      do: async s => {
        const card = s.page.locator(".report-card--live")
        await s.ring(card)
        await s.zoom(card, 1.18)
      }
    },
    {
      say: "Diagnózy k vykázání navrhne Auris sama.",
      do: async s => {
        await s.unzoom()
        const chip = s.page.locator(".code-chip").first()
        await s.zoom(chip, 1.35)
        await s.ring(chip)
      }
    },
    {
      say: "A v seznamu vidíte, že je odeslaná do ambulantního systému.",
      do: async s => {
        await s.unzoom()
        await s.point(s.page.locator(".listpanel .visit-item", { hasText: "Kopecký" }), 1400)
      }
    }
  ]
}
