import type { Video } from "../../src/video.ts";
import type { Scene } from "../../src/scene.ts";
import { HERE } from "../../src/record.ts";
import { openNewestVisit } from "../../src/app.ts";
import { intro, outro, setup, tip } from "../_napoveda/spolecne.ts";

/**
 * Help-centre film 4: generating and checking the report (article vygenerovani-zpravy).
 * Generates the report of the newest visit (film 3 gave it its inputs), then adds a note so the "Nová" badge returns.
 */
const spusteni: Scene = {
  id: "01-spusteni",
  title: "Generování a kontrola zprávy",
  subtitle: "Spuštění, verze, DOPLNIT",
  titleAt: "top",
  start: HERE,
  exclusive: true,
  prepare: async (s) => {
    await setup(s);
    await openNewestVisit(s);
  },
  beats: [
    {
      say: "Zprávu vygenerujete dvěma způsoby. Tlačítkem Ukončit a vygenerovat během nahrávání, nebo otevřením karty Generovaná zpráva.",
      do: (s) => s.ring(s.page.getByTestId("report-tab")),
    },
    {
      say: "Štítek Nová znamená, že máte vstupy, ze kterých zpráva ještě nevznikla.",
      do: async (s) => {
        await s.click(s.page.getByTestId("report-tab"), { ring: true });
        await s.wait(1200);
        const generate = s.page.getByRole("button", { name: /Vygenerovat/ }).first();
        if (await generate.isVisible().catch(() => false)) await s.click(generate, { ring: true });
      },
    },
    {
      say: "Příprava obvykle trvá desítky sekund.",
      do: async (s) => {
        await s.wait(2500);
        s.endTake(); // the film cuts here, before the wait for the report
        await s.page.getByRole("button", { name: "Upravit hlasem" }).first().waitFor({ timeout: 300_000 });
      },
    },
  ],
};

const kontrola: Scene = {
  id: "02-kontrola",
  title: "Kontrola",
  untitled: true,
  start: HERE,
  exclusive: true,
  prepare: async (s) => {
    await setup(s);
    await openNewestVisit(s, "report");
  },
  beats: [
    {
      say: "Nahoře vidíte číslo verze a jazyk zprávy.",
      do: async (s) => {
        await s.ring(s.page.getByRole("button", { name: /^Verze \d+/ }));
        await s.wait(1300);
        await s.ring(s.page.getByTestId("translate-report"));
      },
    },
    {
      say: "Zpráva je rozdělená do sekcí podle šablony.",
      do: async (s) => {
        await s.ring(s.page.getByTestId("markdown-editor-Anamnéza"));
        await s.wait(1200);
        await s.ring(s.page.getByTestId("markdown-editor-Obj."));
      },
    },
    {
      say: "Když po vygenerování přidáte další vstup, objeví se znovu štítek Nová.",
      do: async (s) => {
        await s.scroll(-3000, 600);
        await s.click(s.page.getByTestId("inputs-tab"), { ring: true });
        await s.wait(800);
        await s.click(s.page.getByTestId("add-note-button"), { ring: true });
        await s.wait(500);
        await s.type(s.page.locator("textarea").first(), "Kontrola za 3 týdny.");
        await s.click(s.page.getByTestId("inline-textarea-submit"));
        await s.wait(1000);
        await s.ring(s.page.getByTestId("report-tab"));
      },
    },
    {
      say: "Zprávu pak vygenerujte znovu a vznikne nová verze.",
      do: (s) => s.point(s.page.getByTestId("report-tab"), 1500),
      hold: 300,
    },
  ],
};

/** An older demo visit whose report has a [DOPLNIT] mark and several versions (the fresh one may have neither). */
const doplnit: Scene = {
  id: "03-doplnit",
  title: "DOPLNIT a verze",
  untitled: true,
  start: HERE,
  prepare: async (s) => {
    await setup(s);
    await s.page.getByTestId("home-page").getByRole("link", { name: "Návštěva 9", exact: true }).click();
    await s.page.waitForURL(/\/visits\/\d+/);
    await s.page.getByTestId("report-tab").click();
    await s.page.getByRole("button", { name: "Upravit hlasem" }).first().waitFor({ timeout: 60_000 });
    await s.page.waitForTimeout(800);
  },
  beats: [
    {
      say: "Údaj, který zpráva potřebuje a v rozhovoru nezazněl, je označený DOPLNIT. Takové místo vždy doplňte.",
      do: async (s) => {
        const missing = s.page.getByTestId("report-content").getByText(/DOPLNIT/).first();
        await s.reveal(missing);
        await s.ring(missing);
      },
    },
    {
      say: "Starší verze zprávy najdete pod číslem verze.",
      do: async (s) => {
        await s.scroll(-3000, 600);
        await s.click(s.page.getByRole("button", { name: /^Verze \d+/ }), { ring: true });
        await s.wait(1800);
        await s.page.keyboard.press("Escape");
      },
      hold: 300,
    },
  ],
};

export const video: Video = {
  title: "Generování a kontrola zprávy",
  scenes: [
    intro("Generování a kontrola zprávy", "Návody Auris One. Generování a kontrola zprávy."),
    spusteni,
    kontrola,
    doplnit,
    tip("04-tip-kontrola", "Zpráva je podklad. Vždy ji zkontrolujte.", "Zpráva je podklad. Vždy si ověřte dávkování a čísla, diagnózu, závěr a názvy léků.", "Dávkování, čísla, diagnóza, závěr, názvy léků", "Důležité"),
    outro,
  ],
};
