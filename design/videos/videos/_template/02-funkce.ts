import { HERE } from "../../src/record.ts";
import type { Scene } from "../../src/scene.ts";
import { openNewestVisit } from "../../src/app.ts";

/** Most feature tutorials start on an existing visit with a finished report (any onboarded demo account has one). */
export const funkce: Scene = {
  id: "02-funkce",
  title: "Název funkce",
  subtitle: "Kde ji najdete",
  titleAt: "top",
  start: HERE,
  prepare: (s) => openNewestVisit(s, "report"),
  beats: [
    {
      say: "Kde funkci najdete: popisek tlačítka přesně podle aplikace.",
      do: (s) => s.ring(s.page.getByRole("button", { name: "Kopírovat" })),
    },
    {
      say: "Co se stane po kliknutí a na co si dát pozor.",
      // Card style: a checklist item beside the card, ticked when this sentence starts (2-4 per scene, or none).
      check: "Kopírovat",
      do: (s) => s.click(s.page.getByRole("button", { name: "Kopírovat" }), { ring: true }),
      hold: 400,
    },
  ],
};
