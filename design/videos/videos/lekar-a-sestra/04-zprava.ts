import { HERE } from "../../src/record.ts";
import type { Scene } from "../../src/scene.ts";
import { openNewestVisit } from "../../src/app.ts";

export const zprava: Scene = {
  id: "04-zprava",
  title: "Hotová zpráva",
  subtitle: "Kontrola a export",
  titleAt: "top",
  start: HERE,
  prepare: (s) => openNewestVisit(s, "report"),
  beats: [
    {
      say: "Hodnoty od sestry jsou ve zprávě na svém místě.",
      do: async (s) => {
        const vitals = s.page.locator("main").getByText(/135\/85/).first();
        await s.reveal(vitals);
        await s.ring(vitals);
      },
    },
    {
      say: "Lékař zprávu zkontroluje a jedním kliknutím ji vloží do svého systému.",
      do: (s) => s.click(s.page.getByTestId("report-export-primary"), { ring: true }),
      hold: 400,
    },
  ],
};
