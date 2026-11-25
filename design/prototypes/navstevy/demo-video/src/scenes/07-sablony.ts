import type { Scene } from "../scene.ts"
import { SEED, rail } from "./shared.ts"

export const sablony: Scene = {
  id: "07-sablony",
  chapter: "Šablony",
  title: "Šablony",
  titleAt: "top",
  subtitle: "Které zprávy chcete psát",
  start: SEED,
  beats: [
    {
      say: "Šablona určuje, jaké sekce zpráva dostane.",
      do: async s => {
        await s.click(rail(s, "Šablony"), { ring: true })
        await s.wait(600)
        await s.spotlight(1200)
      }
    },
    {
      say: "Zapněte jen ty, které používáte. Ostatní zmizí z nabídky u návštěvy.",
      do: async s => {
        const sw = s.page.locator('.tpl-active .sw[aria-label="Šablona Očkování aktivní"]')
        await s.reveal(sw)
        await s.click(sw, { ring: true })
        await s.wait(800)
      }
    },
    {
      say: "V detailu šablony nastavíte, které vstupy podporuje a který je hlavní.",
      do: async s => {
        await s.click(s.page.locator(".tpl-card-open").first(), { ring: true })
        await s.wait(600)
        await s.point(s.page.locator(".detail-panel--open"), 1500)
      }
    },
    {
      say: "Vlastní šablonu podle vaší odbornosti vám připravíme na míru.",
      do: async s => {
        await s.reveal(s.page.locator(".tpl-card--new"))
        await s.point(s.page.locator(".tpl-card--new"), 1500)
      }
    }
  ]
}
