import { HERE } from "../../src/record.ts";
import type { Scene } from "../../src/scene.ts";
import { line, openDashboard } from "./dashboard.ts";

export const coToJe: Scene = {
  id: "01-co-to-je",
  title: "Business dashboard",
  subtitle: "Čísla z Notionu",
  start: HERE,
  noSignIn: true,
  prepare: (s) => openDashboard(s),
  beats: [
    ...line("Ahoj Nino.", { hold: 200 }),
    ...line("Tohle je business dashboard — jedno místo, kde je vidět, jak se nám daří a kam to míří.", {
      do: (s) => s.point(s.page.locator(".pf-lede").first(), 1200),
    }),
    ...line("Najdeš ho v Notionu — je to samostatná stránka, která je do Notionu vložená."),
    ...line("Čísla si bere přímo z Notionu, takže kdykoli se upraví enterprise deal, promítne se to i sem.", { hold: 150 }),
    ...line("Stojí na dvou pilířích.", { do: (s) => s.scrollTo(s.page.locator("#nabeh"), 24, 2600) }),
    ...line("Enterprise dealy, to jsou nemocnice a velká zařízení, kde jednáme adresně.", {
      do: (s) => s.point(s.page.locator("#nabeh .pf-legend > span").nth(0), 1200, { exact: true }),
    }),
    ...line("A drobné ordinace, to jsou licence, které prodáváme po oborech — praktici, zubaři, veterina.", {
      do: (s) => s.point(s.page.locator("#nabeh .pf-legend > span").nth(1), 1200, { exact: true }),
    }),
  ],
};
