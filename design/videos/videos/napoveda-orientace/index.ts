import type { Video } from "../../src/video.ts";
import type { Scene } from "../../src/scene.ts";
import { intro, outro, setup } from "../_napoveda/spolecne.ts";

/** Help-centre film 1: finding your way around (article orientace-v-aplikaci). Uses existing visits in Moje návštěvy. */
const nav = (s: Parameters<NonNullable<Scene["prepare"]>>[0]) => s.page.getByLabel("Hlavní navigace");

const prehled: Scene = {
  id: "01-prehled",
  title: "Orientace v aplikaci",
  subtitle: "Menu, přehled návštěv, detail",
  titleAt: "top",
  start: "/",
  prepare: (s) => setup(s),
  beats: [
    {
      say: "Po přihlášení vidíte přehled svých návštěv. Ukážeme si, kde co najdete.",
      do: (s) => s.point(s.page.getByTestId("page-header-title"), 1400),
    },
    {
      say: "Vlevo je menu. Nahoře tlačítko Nová návštěva a přehled Návštěv.",
      do: async (s) => {
        await s.ring(s.page.getByTestId("new-visit-section"));
        await s.wait(1600);
        await s.ring(s.page.getByTestId("visits-nav-link"));
      },
    },
    {
      say: "Pod nimi jsou Poslední návštěvy, rychlé odkazy na to, na čem jste pracovali naposledy.",
      do: (s) => s.ring(nav(s).getByText("Poslední návštěvy").locator("..")),
    },
    {
      say: "Dole najdete Šablony, Integrace, Nápovědu a Kontaktujte nás.",
      do: async (s) => {
        for (const name of ["Šablony", "Integrace", "Nápověda", "Kontaktujte nás"]) await s.point(nav(s).getByRole("link", { name }), 650);
      },
    },
    {
      say: "Návštěvy jsou seskupené po dnech. U každé vidíte čas, délku nahrávky a počet poznámek a příloh.",
      do: (s) => s.ring(s.page.locator('main a[href^="/visits/"]').first().locator("..")),
    },
    {
      say: "Návštěvu najdete hledáním podle názvu.",
      do: async (s) => {
        await s.type(s.page.getByPlaceholder("Hledat návštěvu"), "Návštěva 9");
        await s.wait(1200);
        await s.page.getByPlaceholder("Hledat návštěvu").fill("");
      },
    },
    {
      say: "Filtry ukážou všechny návštěvy, jen ty ke zpracování, nebo archivované.",
      do: async (s) => {
        for (const name of ["Vše", "Ke zpracování", "Archivované"]) await s.point(s.page.getByTestId("home-page").locator("label", { hasText: new RegExp(`^${name}$`) }), 650);
      },
    },
    {
      say: "Tři tečky u návštěvy nabízejí třeba Přejmenovat, Změnit šablonu, Archivovat nebo Smazat návštěvu.",
      do: async (s) => {
        await s.click(s.page.locator("main").getByRole("button", { name: "Možnosti návštěvy" }).first(), { ring: true });
        await s.wait(2600);
        await s.page.keyboard.press("Escape");
      },
    },
    {
      say: "V detailu návštěvy jsou dvě záložky: Vstupy, tedy co jste do návštěvy vložili, a Generovaná zpráva.",
      do: async (s) => {
        await s.click(s.page.locator('main a[href^="/visits/"]').first());
        await s.page.waitForURL(/\/visits\/\d+/);
        await s.wait(700);
        await s.ring(s.page.getByTestId("inputs-tab"));
        await s.wait(1500);
        await s.ring(s.page.getByTestId("report-tab"));
      },
    },
    {
      say: "Pod svým jménem vlevo dole najdete Můj účet, Nastavení a odhlášení.",
      do: async (s) => {
        await s.click(s.page.getByRole("button", { name: /MUDr\. Demo Aurisová/ }), { ring: true });
        await s.wait(2200);
        await s.page.keyboard.press("Escape");
      },
    },
    {
      say: "A pokud jste v týmu, přepínačem nahoře volíte mezi svými návštěvami a návštěvami týmu.",
      do: async (s) => {
        await s.click(s.page.getByTestId("team-switcher"), { ring: true });
        await s.wait(2400);
        await s.page.keyboard.press("Escape");
      },
      hold: 300,
    },
  ],
};

export const video: Video = {
  title: "Orientace v aplikaci",
  scenes: [intro("Orientace v aplikaci", "Návody Auris One. Orientace v aplikaci."), prehled, outro],
};
