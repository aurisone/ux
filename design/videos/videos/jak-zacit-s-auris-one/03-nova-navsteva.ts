import type { Scene } from "../../src/scene.ts";
import { ASSETS } from "../../src/app.ts";
import { setup } from "../_napoveda/spolecne.ts";

export const novaNavsteva: Scene = {
  id: "03-nova-navsteva",
  title: "Nová návštěva",
  subtitle: "Šablona a jméno návštěvy",
  titleAt: "top",
  chapter: "Nová návštěva",
  start: "/",
  exclusive: true,
  // A new user has no team: record in the personal space, later scenes stay there.
  prepare: (s) => setup(s),
  // The new visit asks for the microphone; without one the app shows "Mikrofon je zablokovaný".
  audio: `${ASSETS}audio/konzultace.wav`,
  beats: [
    {
      say: "Každý pacient je jedna návštěva. Novou založíte tlačítkem vlevo nahoře.",
      do: (s) => s.ring(s.page.getByTestId("new-visit")),
    },
    {
      say: "Šipkou vedle něj vyberete šablonu podle typu zprávy, například Ambulantní zprávu.",
      do: async (s) => {
        await s.click(s.page.getByTestId("new-visit-types-dropdown"), { ring: true });
        await s.wait(500);
        await s.point(s.page.getByRole("menuitem", { name: /Ambulantní zpráva/ }).or(s.page.getByRole("option", { name: /Ambulantní zpráva/ })).first(), 1400);
        await s.page.keyboard.press("Escape");
      },
    },
    {
      say: "Klikněte na tlačítko a návštěva je připravená.",
      do: async (s) => {
        await s.click(s.page.getByTestId("new-visit"), { ring: true });
        await s.page.waitForURL(/\/visits\/\d+/);
      },
    },
    {
      say: "Návštěvu si můžete pojmenovat, třeba jménem pacienta.",
      do: async (s) => {
        await s.wait(600);
        await s.ring(s.page.locator("h1").first().locator(".."));
      },
      hold: 400,
    },
  ],
};
