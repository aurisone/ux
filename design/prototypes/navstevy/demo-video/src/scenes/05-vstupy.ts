import type { Scene } from "../scene.ts"
import type { Stage } from "../stage.ts"
import { APP, firstVisit } from "./shared.ts"

/** The edit button exists before the click too; wait until it was disabled (generating) and is enabled again. */
const reportRegenerated = async (s: Stage) => {
  const edit = s.page.locator(".dock .composer .btn-tint--edit")
  await edit
    .and(s.page.locator("[disabled]"))
    .waitFor({ timeout: 3_000 })
    .catch(() => {})
  await s.page.locator(".dock .composer .btn-tint--edit:not([disabled])").waitFor({ timeout: 15_000 })
}

export const vstupy: Scene = {
  id: "05-vstupy",
  chapter: "Další vstupy a šablona",
  title: "Další vstupy a šablona",
  titleAt: "top",
  subtitle: "Příloha, přegenerování, změna šablony",
  start: APP,
  prepare: firstVisit,
  beats: [
    {
      say: "Přinesl pacient propouštěcí zprávu? Přidejte ji jako další vstup.",
      do: async s => {
        await s.click(s.page.locator(".dock .composer .composer-left .btn-ghost"), { ring: true })
        await s.wait(500)
        await s.click(s.page.locator(".dock .composer .input-btn--file"), { ring: true })
      }
    },
    {
      say: "Vybrat můžete PDF, fotku i audio nahrávku.",
      do: async s => {
        await s.click(s.page.locator(".filepick-row", { hasText: "propousteci-zprava.pdf" }), { ring: true })
        await s.wait(300)
        await s.click(s.page.locator(".filepick .browser-btn--primary"))
      }
    },
    {
      say: "Zpráva se sama nepřepíše. Až máte vše, klikněte na Přegenerovat zprávu.",
      do: async s => {
        await s.wait(500)
        await s.click(s.page.getByRole("button", { name: /Přegenerovat/ }).first(), { ring: true })
        await reportRegenerated(s)
      }
    },
    {
      say: "Změna šablony je okamžitá. Zpráva se přepíše do nové struktury.",
      do: async s => {
        await s.click(s.page.locator(".typeselect-title"), { ring: true })
        await s.wait(400)
        await s.click(s.page.locator(".popover--wide .popover-item--rich", { hasText: "Preventivní prohlídka" }), { ring: true })
        await reportRegenerated(s)
        await s.point(s.page.locator(".report-card--live"), 1000)
      }
    }
  ]
}
