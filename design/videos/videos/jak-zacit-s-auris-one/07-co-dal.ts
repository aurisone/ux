import type { Beat, Scene } from "../../src/scene.ts";
import { setup } from "../_napoveda/spolecne.ts";

const nav = (s: Parameters<NonNullable<Beat["do"]>>[0], name: string) => s.page.getByLabel("Hlavní navigace").getByRole("link", { name });

export const coDal: Scene = {
  id: "07-co-dal",
  title: "Co dál",
  subtitle: "Šablony, integrace, podpora",
  titleAt: "top",
  chapter: "Co dál",
  start: "/templates",
  prepare: (s) => setup(s, "/templates"),
  beats: [
    {
      say: "V sekci Šablony najdete další typy zpráv, třeba digitalizaci papírové zprávy nebo souhrn dokumentů.",
      do: (s) => s.ring(s.page.getByText("Digitalizace zprávy", { exact: true }).first().locator("../..")),
    },
    {
      say: "Do vybraných ambulantních a nemocničních systémů umíme přidat tlačítko, které návštěvu založí za vás.",
      do: (s) => s.point(nav(s, "Integrace"), 1500),
    },
    { say: "Auris One můžete otevřít i v telefonu." },
    {
      say: "A kdykoli budete potřebovat, napište nám přes Kontaktujte nás, nebo na support zavináč Auris One tečka kom.",
      caption: "A kdykoli budete potřebovat, napište nám přes Kontaktujte nás, nebo na support@aurisone.com.",
      do: (s) => s.ring(nav(s, "Kontaktujte nás")),
      hold: 300,
    },
  ],
};
