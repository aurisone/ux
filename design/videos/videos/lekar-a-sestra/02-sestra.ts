import type { Scene } from "../../src/scene.ts";
import { ASSETS, openPage } from "../../src/app.ts";

/** Recorded as the nurse account (a member of the practice team). */
export const sestra: Scene = {
  id: "02-sestra",
  title: "Sestra",
  subtitle: "Připraví návštěvu předem",
  titleAt: "top",
  start: "/",
  exclusive: true,
  prepare: (s) => openPage(s, "/"),
  beats: [
    {
      say: "Sestra je přihlášená svým účtem…",
      do: (s) => s.ring(s.page.getByText("Jana Demo Sestrová").last()),
    },
    {
      say: "…a v přepínači má vybraný tým ordinace.",
      do: async (s) => {
        await s.click(s.page.getByTestId("team-switcher"), { ring: true });
        await s.wait(1600);
        await s.page.keyboard.press("Escape");
      },
    },
    {
      say: "Sestra připraví návštěvu ještě před příchodem pacienta.",
      do: async (s) => {
        await s.click(s.page.getByTestId("new-visit"), { ring: true });
        await s.page.waitForURL(/\/visits\/\d+/);
      },
    },
    {
      say: "Pojmenuje ji jménem pacienta…",
      do: async (s) => {
        await s.click(s.page.locator("main").getByText(/^Návštěva \d+$/).first(), { ring: true });
        const name = s.page.getByTestId("visit-name-input");
        await name.pressSequentially("Lubomír Rohlíček", { delay: 45 });
        await name.press("Enter");
        await s.wait(500);
      },
    },
    {
      say: "…nahraje zprávu, kterou pacient poslal e-mailem…",
      do: async (s) => {
        const chooser = s.page.waitForEvent("filechooser");
        await s.click(s.page.getByTestId("add-attachment").filter({ visible: true }).first(), { ring: true });
        await (await chooser).setFiles(`${ASSETS}test_report.jpeg`);
      },
    },
    {
      say: "…a zapíše tlak, výšku a hmotnost.",
      do: async (s) => {
        await s.click(s.page.getByTestId("add-note-button").filter({ visible: true }).first(), { ring: true });
        await s.wait(400);
        await s.type(s.page.locator("textarea").first(), "TK 135/85, výška 172 cm, hmotnost 81 kg.");
        await s.click(s.page.getByTestId("inline-textarea-submit"));
      },
      hold: 600,
    },
  ],
};
