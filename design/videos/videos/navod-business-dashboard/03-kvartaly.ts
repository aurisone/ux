import { HERE } from "../../src/record.ts";
import type { Scene } from "../../src/scene.ts";
import { line, openDashboard } from "./dashboard.ts";

const chart = "#nabeh";

export const kvartaly: Scene = {
  id: "03-kvartaly",
  title: "Náběh po kvartálech",
  subtitle: "Kumulativně",
  start: HERE,
  noSignIn: true,
  prepare: (s) => openDashboard(s, chart),
  beats: [
    ...line("První graf ukazuje, kolik poběží na konci každého kvartálu.", { do: (s) => s.ring(s.page.locator(`${chart} > .pf-head`), { exact: true }) }),
    ...line("Je kumulativní — co jednou naběhne, běží dál, takže sloupce rostou.", {
      hold: 150,
      do: async (s) => {
        const bars = s.page.locator(`${chart} svg text.pf-total`);
        for (let i = 0; i < 4; i++) {
          const b = await bars.nth(i).boundingBox();
          if (b) await s.glideTo(b.x + b.width / 2, b.y + 60);
          await s.wait(i === 3 ? 1800 : 450);
        }
      },
    }),
    ...line("Schválně jsou tu jenom dvě barvy.", { do: (s) => s.point(s.page.locator(`${chart} .pf-legend`), 1000, { exact: true }) }),
    ...line("Enterprise a drobné ordinace."),
    ...line("Detailnější rozpad je níž, tady jde o celkový tvar.", { hold: 150, do: (s) => s.ring(s.page.locator(`${chart} svg`), { exact: true }) }),
    ...line("Přepínačem vpravo se dá místo peněz zobrazit počet licencí.", {
      do: async (s) => {
        await s.wait(900);
        await s.click(s.page.locator(`${chart} > .pf-head button[data-mode=licence]`), { ring: true });
      },
    }),
    ...line("Stejná data, jiná jednotka.", {
      hold: 400,
      do: async (s) => {
        await s.wait(1400);
        await s.click(s.page.locator(`${chart} > .pf-head button[data-mode=mrr]`), { ring: true });
      },
    }),
  ],
};
