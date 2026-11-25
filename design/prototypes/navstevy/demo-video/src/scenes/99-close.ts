import type { Scene } from "../scene.ts"
import { SEED } from "./shared.ts"

const END_CARD = `<!doctype html><html><body style="margin:0;height:100vh;display:grid;place-items:center;background:#FAF7F4;font-family:Geist,Inter,system-ui,sans-serif">
<div style="text-align:center">
  <div style="font-size:58px;font-weight:500;letter-spacing:-.02em;color:#394E71">Auris One</div>
  <div style="margin-top:12px;font-size:24px;color:#62708C">app.aurisone.com</div>
  <div style="margin-top:40px;font-size:16px;color:#62708C">Ukázka z prototypu nové verze. Přepis nahrávky je ukázkový, hlas je zástupný.</div>
</div></body></html>`

export const close: Scene = {
  id: "99-close",
  title: "Závěr",
  untitled: true,
  start: SEED,
  prepare: async s => {
    await s.serve("/__demo/end", END_CARD)
    await s.page.goto(s.url(SEED), { waitUntil: "load" })
    await s.page.locator(".listpanel .visit-item", { hasText: "Kopecký" }).click()
    await s.page.locator(".report-card--live").waitFor()
  },
  beats: [
    {
      say: "Auris One. Víc času na pacienta, méně na zápis.",
      do: async s => {
        await s.wait(1200)
        await s.page.evaluate(() => window.__demo?.cursor(false))
        await s.cut("/__demo/end", 200)
        await s.page.evaluate(() => window.__demo?.cursor(false))
      },
      hold: 2500
    }
  ]
}
