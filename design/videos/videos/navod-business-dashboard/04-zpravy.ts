import { HERE } from "../../src/record.ts";
import type { Scene } from "../../src/scene.ts";
import { line, openDashboard } from "./dashboard.ts";

const coef = (s: import("../../src/stage.ts").Stage) => s.ring(s.page.locator("#objem .pf-coef"), { exact: true });

export const zpravy: Scene = {
  id: "04-zpravy",
  title: "Kolik zpráv to znamená",
  subtitle: "Koeficient využití",
  start: HERE,
  noSignIn: true,
  prepare: (s) => openDashboard(s, "#objem"),
  beats: [
    ...line("Druhý graf je o tom, kolik to znamená vygenerovaných zpráv.", { do: (s) => s.ring(s.page.locator("#objem > h2"), { exact: true }) }),
    ...line("A tenhle si zaslouží vysvětlit, protože se nepočítá úplně napřímo.", { hold: 150 }),
    ...line("Zelený sloupec „Dnes“ je skutečnost — tolik zpráv reálně vzniká každý měsíc.", {
      do: (s) => s.point(s.page.locator("#objem svg g.vo").first(), 1400, { exact: true }),
    }),
    ...line("Modré sloupce jsou odhad do budoucna.", {
      hold: 900,
      do: async (s) => {
        const last = await s.page.locator("#objem svg g.vo").last().boundingBox();
        if (last) await s.glideTo(last.x + last.width * 0.5, last.y + last.height / 2);
      },
    }),
    ...line("A tady je ten vtip.", { hold: 200, do: async (s) => s.glideTo(900, 330) }),
    ...line("Lékař, který Auris opravdu používá, vytvoří zhruba padesát zpráv měsíčně.", { do: coef }),
    ...line("Jenže tak nepracuje každá licence — zhruba polovina z nich je využívaná málo nebo vůbec.", { do: coef }),
    ...line("Kdybychom počítali plným tempem, vyšla by nám skoro dvakrát vyšší čísla, než jaká realisticky nastanou.", { hold: 150 }),
    ...line("Proto se tempo aktivního lékaře krátí koeficientem využití.", { do: coef }),
    ...line("Ta věta nad grafem to vždycky vypisuje konkrétně a přepočítává se sama, jak se data mění.", { do: coef }),
    ...line("Výhoda je, že odhad díky tomu přesně navazuje na dnešní skutečnost a neskáče.", {
      do: (s) => s.ring(s.page.locator("#objem .pf-chart"), { exact: true }),
    }),
  ],
};
