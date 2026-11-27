import { HERE } from "../../src/record.ts";
import type { Scene } from "../../src/scene.ts";
import { line, openDashboard } from "./dashboard.ts";

export const aktualizace: Scene = {
  id: "07-aktualizace",
  title: "Aktualizace a jazyk",
  start: HERE,
  noSignIn: true,
  prepare: (s) => openDashboard(s),
  beats: [
    ...line("Poslední dvě věci."),
    ...line("Když v Notionu něco změníš, klikni v dashboardu na Aktualizovat — čísla se načtou znovu.", {
      do: async (s) => {
        await s.wait(1800);
        await s.click(s.page.locator("#pf-reload"), { ring: true });
      },
    }),
    ...line("A vpravo nahoře je přepínač jazyka, takže celý dashboard jde přepnout do angličtiny, když ho budeš ukazovat investorovi.", {
      hold: 900,
      do: async (s) => {
        await s.wait(1200);
        await s.click(s.page.locator("button[data-lang=en]"), { ring: true });
      },
    }),
    ...line("Dvě věci na závěr, ať nevzniknou nedorozumění.", { do: (s) => s.click(s.page.locator("button[data-lang=cs]"), { ring: true }) }),
    ...line("Dashboard počítá s ceníkovou cenou bez slev a s tím, že všechny otevřené dealy zkonvertují — je to strop, ne předpověď.", {
      stress: "strop, ne předpověď",
      do: (s) => s.point(s.page.locator(".pf-lede").first(), 1400, { exact: true }),
    }),
    ...line("A čísla u drobných ordinací jsou kromě praktiků zatím jen návrh k přepsání.", {
      hold: 300,
      do: (s) => s.point(s.page.locator(".pf-tile .sub").nth(1), 1400, { exact: true }),
    }),
  ],
};
