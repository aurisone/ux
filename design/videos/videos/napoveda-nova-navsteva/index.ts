import type { Video } from "../../src/video.ts";
import type { Scene } from "../../src/scene.ts";
import { HERE } from "../../src/record.ts";
import { openNewestVisit } from "../../src/app.ts";
import { intro, outro, setup, tip } from "../_napoveda/spolecne.ts";

/**
 * Help-centre film 2: a new visit and templates (article nova-navsteva). Creates the filming visit
 * "Kontrola kolene" that films 3–5 continue with; delete it after the shoot.
 */
export const VISIT_NAME = "Kontrola kolene";

const zalozeni: Scene = {
  id: "01-zalozeni",
  title: "Nová návštěva a šablony",
  subtitle: "Výběr šablony, založení, přejmenování",
  titleAt: "top",
  start: "/",
  exclusive: true,
  prepare: (s) => setup(s),
  beats: [
    {
      say: "Šablona určuje, jak bude zpráva vypadat. Šipkou vedle tlačítka Nová návštěva vyberete jinou.",
      do: async (s) => {
        await s.click(s.page.getByTestId("new-visit-types-dropdown"), { ring: true });
        await s.wait(500);
        await s.point(s.page.getByRole("menuitem", { name: /Ambulantní zpráva/ }).first(), 900);
      },
    },
    {
      say: "Když na šablonu najedete myší, vpravo uvidíte, k čemu slouží a jaké sekce zpráva bude mít.",
      do: (s) => s.hover(s.page.getByRole("menuitem", { name: /Ambulantní zpráva — pediatrie/ }).first()),
    },
    {
      say: "Které šablony se v nabídce ukazují, upravíte odkazem Upravit nabídku šablon.",
      do: async (s) => {
        await s.point(s.page.getByRole("link", { name: "Upravit nabídku šablon" }), 1600);
        await s.page.keyboard.press("Escape");
        await s.wait(500);
      },
    },
    {
      say: "Po kliknutí na Nová návštěva se návštěva založí s vybranou šablonou a otevře se na kartě Vstupy.",
      do: async (s) => {
        await s.click(s.page.getByTestId("new-visit"), { ring: true });
        await s.page.waitForURL(/\/visits\/\d+/);
        await s.wait(800);
        await s.ring(s.page.getByTestId("inputs-tab"));
      },
    },
    {
      say: "Návštěvu přejmenujete přes tři tečky vpravo nahoře a Přejmenovat.",
      do: async (s) => {
        await s.click(s.page.getByTestId("open-visit-kebab-menu"), { ring: true });
        await s.wait(500);
        await s.click(s.page.getByTestId("rename-visit"), { ring: true });
        await s.wait(400);
        const input = s.page.getByTestId("page-header-title").locator("input").or(s.page.getByRole("dialog").locator("input")).first();
        await input.fill("");
        await s.type(input, VISIT_NAME);
        await s.page.keyboard.press("Enter");
        await s.wait(800);
      },
      hold: 300,
    },
  ],
};

const sablona: Scene = {
  id: "03-zmena-sablony",
  title: "Změna šablony",
  untitled: true,
  start: HERE,
  prepare: async (s) => {
    await setup(s);
    await openNewestVisit(s);
  },
  beats: [
    {
      say: "Šablonu změníte i později, odkazem Změnit šablonu.",
      do: async (s) => {
        await s.click(s.page.getByTestId("change-visit-type-button"), { ring: true });
        await s.wait(900);
        await s.point(s.page.getByRole("link", { name: "Upravit nabídku šablon" }), 1200);
      },
    },
    {
      say: "Vyberete novou šablonu a uložíte. Zprávu pak vygenerujete znovu podle ní.",
      do: async (s) => {
        await s.point(s.page.getByLabel("Ambulantní zpráva", { exact: true }).locator(".."), 1500);
        await s.click(s.page.getByTestId("cancel-modal"));
      },
      hold: 300,
    },
  ],
};

export const video: Video = {
  title: "Nová návštěva a šablony",
  scenes: [
    intro("Nová návštěva a šablony", "Návody Auris One. Nová návštěva a šablony."),
    zalozeni,
    tip("02-tip-jmena", "Název návštěvy vidí každý, kdo se dívá na vaši obrazovku", "Název vidí každý, kdo se podívá na vaši obrazovku. Zvažte, jestli psát celá jména pacientů.", undefined, "Upozornění"),
    sablona,
    tip("04-tip-mobil", "Na telefonu: mikrofon vedle tlačítka Nová návštěva", "Na telefonu je vedle tlačítka Nová návštěva ještě mikrofon. Založí návštěvu a rovnou spustí nahrávání."),
    outro,
  ],
};
