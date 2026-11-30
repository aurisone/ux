import { HERE } from "../../src/record.ts";
import type { Scene } from "../../src/scene.ts";
import { line, openDashboard } from "./dashboard.ts";

const coef = (s: import("../../src/stage.ts").Stage) => s.ring(s.page.locator("#objem .pf-coef"), { exact: true });

export const zpravy: Scene = {
  id: "04-zpravy",
  title: "Kolik zpráv to znamená",
  subtitle: "Skutečnost a odhad",
  start: HERE,
  noSignIn: true,
  prepare: (s) => openDashboard(s, "#objem"),
  beats: [
    ...line("Druhý graf ukazuje, kolik to znamená vygenerovaných zpráv.", { do: (s) => s.ring(s.page.locator("#objem > h2"), { exact: true }) }),
    ...line("Zelený sloupec „Dnes“ je skutečnost — tolik zpráv reálně vzniká každý měsíc.", {
      do: (s) => s.point(s.page.locator("#objem svg g.vo").first(), 1400, { exact: true }),
    }),
    ...line("Modré sloupce jsou odhad do budoucna.", {
      do: async (s) => {
        const last = await s.page.locator("#objem svg g.vo").last().boundingBox();
        if (last) await s.glideTo(last.x + last.width * 0.5, last.y + last.height / 2);
      },
    }),
    ...line("Odhad počítá s tím, že ne každá licence se využívá naplno — jak přesně, vypisuje věta nad grafem.", { hold: 300, do: coef }),
  ],
};
