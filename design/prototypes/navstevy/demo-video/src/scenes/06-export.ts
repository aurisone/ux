import type { Scene } from "../scene.ts"
import { APP, firstVisit, rail } from "./shared.ts"

export const exportScene: Scene = {
  id: "06-export",
  chapter: "Odeslání zprávy",
  title: "Odeslání zprávy",
  titleAt: "top",
  subtitle: "Kopírovat, ambulantní systém, PDF, tisk",
  start: APP,
  prepare: firstVisit,
  beats: [
    {
      say: "Hlavní tlačítko vloží zprávu do schránky pro váš ambulantní systém.",
      do: s => s.point(s.page.locator(".dock .composer .split-main"), 1400)
    },
    {
      say: "Šipka vedle nabídne další cíle: ambulantní systém, PDF, e-mail nebo tisk.",
      do: async s => {
        await s.click(s.page.locator(".dock .composer .split-wrap button").last(), { ring: true })
        await s.wait(500)
        await s.point(s.page.locator(".popover--export"), 1500)
      }
    },
    {
      say: "Vyberte Do Medevia a tlačítko si cíl zapamatuje pro příště.",
      do: async s => {
        await s.click(s.page.locator(".popover--export .popover-item", { hasText: "Do Medevia" }), { ring: true })
        await s.wait(500)
        await s.click(s.page.locator(".dock .composer .split-main"), { ring: true })
      }
    },
    {
      say: "Návštěva dostane štítek, takže vždy vidíte, co už je odesláno.",
      do: async s => {
        const row = s.page.locator(".listpanel .visit-item").first()
        await s.zoom(row, 1.3)
        await s.ring(row)
        await s.wait(1200)
        await s.unzoom()
      }
    },
    {
      say: "Propojení s ambulantním systémem nastavíte v sekci Integrace.",
      do: async s => {
        await s.click(rail(s, "Integrace"), { ring: true })
        await s.wait(600)
        await s.spotlight(1400)
      }
    }
  ]
}
