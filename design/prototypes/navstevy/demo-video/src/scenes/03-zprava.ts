import type { Scene } from "../scene.ts"
import { APP, firstVisit } from "./shared.ts"

export const zprava: Scene = {
  id: "03-zprava",
  chapter: "Hotová zpráva",
  title: "Hotová zpráva",
  titleAt: "top",
  subtitle: "Sekce, vstupy, léky a kódy",
  start: APP,
  prepare: firstVisit,
  beats: [
    {
      say: "Zpráva má sekce podle šablony. Název šablony nahoře jde kdykoli změnit.",
      do: async s => {
        await s.ring(s.page.locator(".report-card--live"))
        await s.wait(1200)
        await s.point(s.page.locator(".typeselect-title"), 1000)
      }
    },
    {
      say: "Zobrazit vstupy otevře nahrávku i přepis, ze kterých zpráva vznikla.",
      do: async s => {
        await s.click(s.page.getByRole("button", { name: /Zobrazit \d+ vstup/ }), { ring: true })
        await s.wait(700)
        await s.point(s.page.locator(".cinputs-card"), 1200)
        await s.wait(300)
        await s.click(s.page.locator(".cinputs-card .circle-btn, .cinputs-head button").last())
      }
    },
    {
      say: "Podtržený lék znamená, že si Auris nebyla jistá. Kliknutím zvolíte správnou variantu.",
      do: async s => {
        const chip = s.page.locator(".drug-chip").first()
        await s.zoom(chip, 1.3)
        await s.click(chip, { ring: true })
        await s.wait(1300)
        await s.page.keyboard.press("Escape")
        await s.unzoom()
      }
    },
    {
      say: "Navrhované diagnózy a výkony přidáte jedním kliknutím.",
      do: async s => {
        const chip = s.page.locator(".code-chip").first()
        await s.zoom(chip, 1.3)
        await s.click(chip, { ring: true })
        await s.wait(900)
        await s.unzoom()
      }
    },
    {
      say: "Chcete vědět, odkud věta pochází? Označte ji a klikněte na Zobrazit zdroj.",
      do: async s => {
        const body = s.page.locator(".section-body").nth(2)
        await s.reveal(body)
        await body.click({ position: { x: 24, y: 12 } })
        await s.page.keyboard.press("Home")
        await s.page.keyboard.down("Shift")
        for (let i = 0; i < 16; i++) await s.page.keyboard.press("ArrowRight")
        await s.page.keyboard.up("Shift")
        await s.wait(700)
        await s.click(s.page.getByRole("button", { name: /Zobrazit zdroj/ }), { ring: true })
        await s.wait(900)
        await s.point(s.page.locator(".detail-panel--open"), 1200)
      }
    }
  ]
}
