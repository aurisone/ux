import type { Scene } from "../scene.ts"
import { APP } from "./shared.ts"

export const prvniSpusteni: Scene = {
  id: "01-prvni-spusteni",
  chapter: "První spuštění",
  title: "První spuštění",
  subtitle: "Dvě otázky a můžete nahrávat",
  titleAt: "top",
  start: APP,
  beats: [
    {
      say: "Při prvním spuštění se Auris zeptá jen na dvě věci.",
      do: s => s.point(s.page.locator(".onb-modal"), 1200)
    },
    {
      say: "Vyberte svou odbornost. Podle ní dostanete výchozí šablonu zprávy.",
      do: async s => {
        const sel = s.page.locator("#onb-spec")
        await s.click(sel, { ring: true })
        await s.page.selectOption("#onb-spec", { index: 1 })
        await s.wait(500)
      }
    },
    {
      say: "Pokračujte a povolte mikrofon, aby šlo nahrávat přímo v prohlížeči.",
      do: async s => {
        await s.click(s.page.locator(".onb-modal").getByRole("button", { name: "Pokračovat" }), { ring: true })
        await s.wait(500)
        await s.click(s.page.locator(".onb-modal").getByRole("button", { name: "Povolit mikrofon" }), { ring: true })
        await s.wait(300)
        await s.click(s.page.locator(".browser-prompt").getByRole("button", { name: "Povolit" }), { ring: true })
      }
    },
    {
      say: "Průvodce aplikací si pustíte hned, nebo kdykoli později z nápovědy.",
      do: async s => {
        await s.point(s.page.locator(".onb-modal"), 900)
        await s.click(s.page.getByRole("button", { name: "Teď ne" }))
      }
    },
    {
      say: "Karta Začínáme vlevo dole hlídá, co vám ještě zbývá nastavit.",
      do: s => s.point(s.page.locator(".onb-card"), 1500)
    }
  ]
}
