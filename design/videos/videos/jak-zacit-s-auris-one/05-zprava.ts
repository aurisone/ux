import { HERE } from "../../src/record.ts";
import type { Scene } from "../../src/scene.ts";
import { ASSETS, deleteVoicePresets, openNewestVisit } from "../../src/app.ts";

/** A report section, found by its heading (the heading also holds an "AI" badge, so match the start only). */
const section = (s: Parameters<NonNullable<Scene["prepare"]>>[0], name: RegExp) =>
  s.page.locator("main").getByText(name).first().locator("xpath=ancestor::*[.//button[normalize-space()='Upravit hlasem']][1]");

export const zprava: Scene = {
  id: "05-zprava",
  title: "Zpráva a úpravy",
  subtitle: "Kontrola, úprava hlasem, předvolba",
  titleAt: "top",
  chapter: "Zpráva a úpravy",
  start: HERE,
  exclusive: true,
  audio: `${ASSETS}audio/instruction.wav`,
  prepare: async (s) => {
    await openNewestVisit(s, "report");
    await deleteVoicePresets(s);
  },
  beats: [
    {
      say: "Po ukončení najdete hotovou zprávu na záložce Generovaná zpráva.",
      do: (s) => s.ring(s.page.getByTestId("report-tab")),
    },
    {
      say: "Vždy ji zkontrolujte, hlavně dávkování a čísla.",
      check: "Zkontrolovat",
      do: async (s) => {
        await s.reveal(section(s, /^Th\. \+ Dop\./));
        await s.ring(section(s, /^Th\. \+ Dop\./));
      },
    },
    {
      say: "Upravit ji můžete přímo v textu, nebo hlasem.",
      do: async (s) => {
        await s.scroll(-2000, 700);
        await s.point(section(s, /^Anamnéza/), 1200);
      },
    },
    {
      say: "U sekce klikněte na Upravit hlasem a řekněte, co chcete změnit, třeba: posuň alergie na začátek.",
      check: "Upravit hlasem",
      caption: "U sekce klikněte na Upravit hlasem a řekněte, co chcete změnit, třeba: „Posuň alergie na začátek.“",
      do: async (s) => {
        await s.click(s.page.getByRole("button", { name: "Upravit hlasem" }).first(), { ring: true });
        await s.wait(5200);
        await s.click(s.page.getByRole("button", { name: /Dokončit/ }).first(), { ring: true });
      },
    },
    {
      say: "Auris text upraví a ukáže, podle jakého pokynu.",
      do: async (s) => {
        await s.page.getByRole("button", { name: "Uložit jako předvolbu" }).first().waitFor({ timeout: 60_000 });
        await s.ring(section(s, /^Anamnéza/));
      },
    },
    {
      say: "Když se vám úprava osvědčí, uložte ji jako předvolbu a příště ji použijete jedním kliknutím.",
      check: "Uložit předvolbu",
      do: async (s) => {
        await s.click(s.page.getByRole("button", { name: "Uložit jako předvolbu" }).first(), { ring: true });
        await s.wait(1200);
        await s.click(s.page.getByTestId("submit-modal"), { ring: true });
      },
      hold: 500,
    },
  ],
};
