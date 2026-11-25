import type { Scene } from "../scene.ts"
import { APP, firstVisit } from "./shared.ts"

export const upravy: Scene = {
  id: "04-upravy",
  chapter: "Úpravy zprávy",
  title: "Úpravy zprávy",
  titleAt: "top",
  subtitle: "Klikem do textu, hlasem nebo pokynem",
  start: APP,
  prepare: firstVisit,
  beats: [
    {
      say: "Text upravíte přímo kliknutím do něj. Uloží se, jakmile kliknete mimo.",
      do: async s => {
        const body = s.page.locator(".section-body").nth(1)
        await s.click(body, { ring: true })
        await s.page.keyboard.press("End")
        await s.page.keyboard.type(" Bez dušnosti.", { delay: 45 })
        await s.wait(400)
        await s.click(s.page.locator(".visit-header h1"))
      }
    },
    {
      say: "Chybějící údaje jsou označené. Doplníte je hlasem přímo u sekce.",
      do: async s => {
        const cta = s.page.locator(".fill-cta").first()
        await s.zoom(cta, 1.25)
        await s.click(cta, { ring: true })
      }
    },
    {
      say: "Řekněte, co chcete doplnit, a potvrďte tlačítkem Upravit.",
      do: async s => {
        await s.unzoom()
        await s.wait(2600)
        await s.click(s.page.locator(".prompt-bar .btn-dark"), { ring: true })
      },
      hold: 800
    },
    {
      say: "Auris ukáže, co se změnilo. Pravidlo si můžete uložit do šablony pro příště.",
      do: async s => {
        await s.page.locator(".change-card").waitFor({ timeout: 10_000 })
        await s.point(s.page.locator(".change-card"), 1800)
      }
    },
    {
      say: "Upravit s AI přijme pokyn pro celou zprávu, stejně jako u jedné sekce.",
      do: s => s.point(s.page.locator(".dock .composer .btn-tint--edit"), 1500)
    }
  ]
}
