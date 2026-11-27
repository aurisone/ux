import { HERE } from "../../src/record.ts";
import type { Scene } from "../../src/scene.ts";
import { line, openDashboard } from "./dashboard.ts";

const tile = (n: number) => (s: import("../../src/stage.ts").Stage) => s.point(s.page.locator(".pf-tile").nth(n), 1400, { at: "center" });

export const karty: Scene = {
  id: "02-karty",
  title: "Tři karty",
  subtitle: "Stav na konci období",
  start: HERE,
  noSignIn: true,
  prepare: (s) => openDashboard(s),
  beats: [
    ...line("Nahoře jsou tři karty.", { do: (s) => s.ring(s.page.locator("#cisla"), { exact: true }) }),
    ...line("Velké číslo je vždycky stav na konci sledovaného období, menší řádek pod ním říká, proti čemu to číslo poměřovat.", {
      hold: 150,
      do: async (s) => {
        await s.point(s.page.locator(".pf-tile .val").first(), 1600, { exact: true });
        await s.point(s.page.locator(".pf-tile .sub").first(), 1200, { exact: true });
      },
    }),
    ...line("První karta je roční tržba.", { do: tile(0) }),
    ...line("Druhá počet licencí, a pod ní je strop zvlášť za otevřené dealy a zvlášť za obory.", { do: tile(1) }),
    ...line("A třetí je počet zpráv měsíčně, pod ním to, kolik jich vzniká dneska.", { do: tile(2), hold: 150 }),
    ...line("Kdyby se pod kartami objevil šedý řádek, že některé dealy v grafech nejsou — není to chyba.", {
      do: async (s) => {
        const box = await s.page.locator("#cisla").boundingBox();
        if (box) await s.glideTo(box.x + 120, box.y + box.height + 16);
      },
    }),
    ...line("Znamená to, že jim v CRM chybí datum očekávaného uzavření nebo plánovaný počet licencí, takže je není kam zařadit."),
    ...line("Jakmile se doplní, řádek sám zmizí."),
  ],
};
