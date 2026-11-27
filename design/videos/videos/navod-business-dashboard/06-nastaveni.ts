import { HERE } from "../../src/record.ts";
import type { Scene } from "../../src/scene.ts";
import { line, notionState, openNotion, settingsToggle, table } from "./dashboard.ts";

export const nastaveni: Scene = {
  id: "06-nastaveni",
  title: "Nastavení v Notionu",
  subtitle: "Tři tabulky",
  start: HERE,
  storageState: notionState(),
  prepare: openNotion,
  beats: [
    ...line("Teď to podstatné: kde se ta čísla mění."),
    ...line("Všechno je v Notionu na stránce Business dashboard, v rozbalovací sekci Nastavení dashboardu.", {
      do: async (s) => {
        await s.point(s.page.locator("h1").first(), 900, { exact: true });
        await s.click(settingsToggle(s).locator('[role="button"]').first(), { ring: true });
      },
    }),
    ...line("Jsou tam tři tabulky.", { hold: 150, do: (s) => s.scrollTo(settingsToggle(s), 70, 1400) }),
    ...line("První jsou parametry enterprise dealů.", { do: (s) => s.scrollTo(table(s, 0).title, 80, 1400) }),
    ...line("Nejdůležitější sloupec je očekávané uzavření — prosté datum, kdy čekáme deal uzavřený.", {
      do: (s) => s.point(table(s, 0).header("Očekávané uzavření"), 1400, { exact: true }),
    }),
    ...line("Podle něj se deal zařadí do kvartálu."),
    ...line("U většiny dealů je tam zatím jen hrubý odhad podle fáze, takže kde víš víc, klidně to přepiš.", {
      do: (s) => s.point(table(s, 0).block.locator(".notion-table-view-row, [role=row]").nth(1), 1400, { exact: true }),
    }),
    ...line("Je to nejrychlejší způsob, jak dashboard zpřesnit.", { hold: 150 }),
    ...line("Druhá tabulka je náběh po kvartálech.", { do: (s) => s.scrollTo(table(s, 1).title, 80, 1800) }),
    ...line("Používá se jen tam, kde víme, že deal naběhne ve vlnách.", { do: (s) => s.ring(table(s, 1).block, { exact: true }) }),
    ...line("Když deal v téhle tabulce řádek nemá, nevypadne — započte se celý najednou v kvartálu podle toho data."),
    ...line("Ve stejné tabulce žijí i drobné ordinace, pro každý obor je nad ní vlastní záložka.", {
      hold: 150,
      do: (s) => s.point(table(s, 1).title, 1400, { exact: true }),
    }),
    ...line("A třetí tabulka je potenciál specializací, tedy stropy oborů.", { do: (s) => s.scrollTo(table(s, 2).title, 80, 1400) }),
    ...line("U každého je uvedený zdroj a jak moc se na něj dá spolehnout.", {
      hold: 300,
      do: async (s) => {
        await s.point(table(s, 2).header("Zdroj"), 1300, { exact: true });
        await s.point(table(s, 2).header("Kvalita odhadu"), 1300, { exact: true });
      },
    }),
  ],
};
