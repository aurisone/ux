import type { Scene } from "../scene.ts"
import { APP, skipOnboarding } from "./shared.ts"

export const prvniNavsteva: Scene = {
  id: "02-prvni-navsteva",
  chapter: "První návštěva",
  title: "První návštěva",
  titleAt: "top",
  subtitle: "Nahrát, ukončit, hotovo",
  start: APP,
  prepare: skipOnboarding,
  beats: [
    {
      say: "Nová návštěva je připravená hned. Lišta dole nabízí tři druhy vstupů.",
      do: s => s.point(s.page.locator(".dock .composer"), 1500)
    },
    {
      say: "Nahrát spustí nahrávání rozhovoru s pacientem.",
      do: s => s.click(s.page.locator(".dock .composer .input-btn--audio"), { ring: true })
    },
    {
      say: "Během nahrávání vidíte čas. Poznámku nebo přílohu můžete přidat i teď.",
      do: s => s.point(s.page.locator(".dock .composer .recording-row"), 1800),
      hold: 600
    },
    {
      say: "Ukončit a vygenerovat nahrávání zastaví a rovnou napíše zprávu.",
      do: s => s.click(s.page.locator(".dock .composer .recording-row .btn-dark"), { ring: true })
    },
    {
      say: "Zpráva vzniká na pozadí a návštěva dostane jméno podle obsahu.",
      do: async s => {
        await s.page.locator(".dock .composer .btn-tint--edit").waitFor({ timeout: 15_000 })
        await s.point(s.page.locator(".visit-header h1"), 1400)
      },
      hold: 400
    }
  ]
}
