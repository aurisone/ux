import { HERE } from "../../src/record.ts";
import type { Scene } from "../../src/scene.ts";
import { openNewestVisit } from "../../src/app.ts";

export const exportScene: Scene = {
  id: "06-export",
  title: "Do ambulantního systému",
  subtitle: "Kopírování, PDF, překlad",
  titleAt: "top",
  chapter: "Export a překlad",
  start: HERE,
  prepare: (s) => openNewestVisit(s, "report"),
  beats: [
    {
      say: "Hotovou zprávu zkopírujete tlačítkem Kopírovat a vložíte do svého systému.",
      check: "Kopírovat",
      do: (s) => s.click(s.page.getByTestId("report-export-primary"), { ring: true }),
    },
    {
      say: "Pod šipkou vedle něj ji uložíte do PDF.",
      check: "Uložit do PDF",
      do: async (s) => {
        await s.click(s.page.getByRole("button", { name: "Možnosti exportu" }), { ring: true });
        await s.wait(400);
        await s.point(s.page.getByText("Do PDF", { exact: true }), 1200);
        await s.page.keyboard.press("Escape");
      },
    },
    {
      say: "Zprávu můžete také přeložit do slovenštiny, angličtiny nebo ukrajinštiny.",
      check: "Přeložit",
      do: async (s) => {
        await s.click(s.page.getByTestId("translate-report"), { ring: true });
        await s.wait(400);
        await s.point(s.page.getByTestId("translate-report-uk"), 1400);
        await s.page.keyboard.press("Escape");
      },
      hold: 300,
    },
  ],
};
