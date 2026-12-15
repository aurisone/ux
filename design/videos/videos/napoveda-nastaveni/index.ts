import type { Video } from "../../src/video.ts";
import type { Scene } from "../../src/scene.ts";
import { HERE } from "../../src/record.ts";
import { intro, outro, setup, tip } from "../_napoveda/spolecne.ts";

/** Help-centre film 6: settings and templates (article nastaveni-a-sablony). Changes nothing on the account. */
const section = (s: Parameters<NonNullable<Scene["prepare"]>>[0], name: string) =>
  s.page.getByRole("heading", { level: 2, name, exact: true }).locator("..");

const nastaveni: Scene = {
  id: "01-nastaveni",
  title: "Nastavení a šablony",
  subtitle: "Specializace, slovníček, jazyk, šablony",
  titleAt: "top",
  start: "/",
  prepare: (s) => setup(s),
  beats: [
    {
      say: "Nastavení otevřete kliknutím na své jméno vlevo dole.",
      do: async (s) => {
        await s.click(s.page.getByRole("button", { name: /MUDr\. Demo Aurisová/ }), { ring: true });
        await s.wait(600);
        await s.click(s.page.getByRole("menuitem", { name: "Nastavení" }), { ring: true });
        await s.page.waitForURL(/settings|nastaveni/i).catch(() => {});
        await s.wait(1000);
      },
    },
    {
      say: "Podle specializace vám Auris doporučuje šablony.",
      do: (s) => s.ring(section(s, "Specializace")),
    },
    {
      say: "Do slovníčku zapište termíny, ve kterých přepis opakovaně chybuje, třeba názvy metod nebo zkratky.",
      do: async (s) => {
        await s.ring(section(s, "Můj slovníček"));
        await s.wait(900);
        await s.click(s.page.getByRole("main").getByRole("button", { name: "Upravit", exact: true }), { ring: true });
        await s.wait(900);
        await s.page.getByTestId("cancel-modal").waitFor({ timeout: 10_000 });
        await s.ring(s.page.locator("textarea").last());
      },
    },
    {
      say: "Slovníček platí pro všechny nové nahrávky. Jména pacientů sem nepište.",
      do: async (s) => {
        await s.wait(2200);
        await s.click(s.page.getByTestId("cancel-modal"));
        await s.wait(500);
      },
    },
    {
      say: "Tady změníte i jazyk a vzhled aplikace.",
      do: async (s) => {
        await s.ring(section(s, "Jazyk"));
        await s.wait(1200);
        await s.ring(section(s, "Vzhled aplikace"));
      },
    },
  ],
};

const sablony: Scene = {
  id: "02-sablony",
  title: "Šablony",
  untitled: true,
  start: HERE,
  prepare: (s) => setup(s, "/templates"),
  beats: [
    {
      say: "Na stránce Šablony zapnete šablony, které používáte, a vypnete ty, které ne.",
      do: async (s) => {
        await s.point(s.page.getByLabel(/^Aktivní: Ambulantní zpráva$/), 2200);
      },
    },
    {
      say: "V nabídce u nové návštěvy se pak ukazují jen aktivní šablony.",
      do: async (s) => {
        await s.click(s.page.getByTestId("new-visit-types-dropdown"), { ring: true });
        await s.wait(2200);
        await s.page.keyboard.press("Escape");
      },
      hold: 300,
    },
  ],
};

export const video: Video = {
  title: "Nastavení a šablony",
  scenes: [
    intro("Nastavení a šablony", "Návody Auris One. Nastavení a šablony."),
    nastaveni,
    sablony,
    tip("03-tip-sablona", "Chybí vám šablona?", "Chybí vám šablona? Napište nám na support@aurisone.com.", "Napište nám: support@aurisone.com"),
    outro,
  ],
};
