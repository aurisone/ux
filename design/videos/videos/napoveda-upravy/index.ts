import type { Video } from "../../src/video.ts";
import type { Scene } from "../../src/scene.ts";
import { HERE } from "../../src/record.ts";
import { ASSETS, deleteVoicePresets, openNewestVisit } from "../../src/app.ts";
import { intro, outro, setup, tip } from "../_napoveda/spolecne.ts";

/** Help-centre film 5: editing, voice edit, presets, translation and export (article editace-zpravy). Newest visit's report. */
const upravy: Scene = {
  id: "01-upravy",
  title: "Úpravy zprávy",
  subtitle: "Editor, úprava hlasem, předvolby",
  titleAt: "top",
  start: HERE,
  exclusive: true,
  audio: `${ASSETS}audio/instruction.wav`,
  prepare: async (s) => {
    await setup(s);
    await openNewestVisit(s, "report");
    await deleteVoicePresets(s);
    await s.page.mouse.move(700, 400);
    await s.page.mouse.wheel(0, -5000);
    await s.page.waitForTimeout(800);
  },
  beats: [
    {
      say: "Tlačítkem Upravit přepnete zprávu do editoru.",
      do: async (s) => {
        await s.click(s.page.getByTestId("edit-report"), { ring: true });
        await s.wait(800);
        await s.ring(s.page.getByRole("button", { name: "Tučné písmo" }).first().locator(".."));
      },
    },
    {
      say: "Máte k dispozici tučné písmo, kurzívu a seznamy. Změny pak uložíte, nebo zrušíte.",
      do: async (s) => {
        await s.point(s.page.getByTestId("save-report"), 1200);
        await s.click(s.page.getByTestId("cancel-changes-report"), { ring: true });
        await s.wait(600);
        const confirm = s.page.getByRole("alertdialog").getByRole("button").last();
        if (await confirm.isVisible().catch(() => false)) await confirm.click();
      },
    },
    {
      say: "U sekce klikněte na Upravit hlasem a řekněte, co změnit, třeba: posuň alergie na začátek.",
      caption: "U sekce klikněte na Upravit hlasem a řekněte, co změnit, třeba: „Posuň alergie na začátek.“",
      do: async (s) => {
        await s.click(s.page.getByRole("button", { name: "Upravit hlasem" }).first(), { ring: true });
        await s.wait(5200);
        await s.click(s.page.getByRole("button", { name: /Dokončit/ }).first(), { ring: true });
      },
    },
    {
      say: "Auris sekci upraví a pod ní ukáže, podle jakého pokynu.",
      do: async (s) => {
        await s.page.getByRole("button", { name: "Uložit jako předvolbu" }).first().waitFor({ timeout: 60_000 });
        await s.ring(s.page.getByTestId("markdown-editor-Anamnéza"));
      },
    },
    {
      say: "Pokyn, který používáte často, uložte jako předvolbu. Můžete ji nechat používat automaticky u dalších návštěv.",
      do: async (s) => {
        await s.click(s.page.getByRole("button", { name: "Uložit jako předvolbu" }).first(), { ring: true });
        await s.page.getByTestId("submit-modal").waitFor({ timeout: 15_000 });
        await s.wait(800);
        await s.ring(s.page.getByRole("dialog").getByText(/automaticky/).first());
        await s.wait(1600);
        await s.click(s.page.getByTestId("submit-modal"), { ring: true });
        await s.wait(1200);
      },
    },
    {
      say: "Předvolba se pak u sekce ukáže jako tlačítko.",
      do: (s) => s.ring(s.page.getByRole("button", { name: /^Možnosti předvolby/ }).first().locator("..")),
      hold: 300,
    },
  ],
};

const export_: Scene = {
  id: "02-export",
  title: "Překlad a export",
  untitled: true,
  start: HERE,
  prepare: async (s) => {
    await setup(s);
    await openNewestVisit(s, "report");
  },
  beats: [
    {
      say: "Zprávu přeložíte do slovenštiny, angličtiny nebo ukrajinštiny.",
      do: async (s) => {
        await s.click(s.page.getByTestId("translate-report"), { ring: true });
        await s.wait(500);
        await s.point(s.page.getByTestId("translate-report-uk"), 1300);
        await s.page.keyboard.press("Escape");
      },
    },
    {
      say: "Kopírovat zkopíruje celou zprávu. Tlačítko u sekce zkopíruje jen tu sekci.",
      do: async (s) => {
        await s.ring(s.page.getByTestId("report-export-primary"));
        await s.wait(1300);
        await s.ring(s.page.getByTestId("report-content").getByRole("button", { name: "Kopírovat", exact: true }).nth(1));
      },
    },
    {
      say: "Pod šipkou je uložení do PDF, nastavení formátu kopírování a integrace.",
      do: async (s) => {
        await s.click(s.page.getByRole("button", { name: "Možnosti exportu" }), { ring: true });
        await s.wait(400);
        for (const name of ["Do PDF", "Nastavit formát kopírování", "Nastavit integrace"]) await s.point(s.page.getByRole("menuitem", { name }), 800);
        await s.page.keyboard.press("Escape");
      },
      hold: 300,
    },
  ],
};

export const video: Video = {
  title: "Úpravy, předvolby, překlad a export",
  scenes: [
    intro("Úpravy, předvolby, překlad a export", "Návody Auris One. Úpravy, předvolby, překlad a export."),
    upravy,
    export_,
    tip("03-tip-tlacitko", "Tlačítko Auris přímo ve vašem systému", "Do Medicusu a dalších systémů umíme přidat tlačítko, které návštěvu založí za vás. Napište si o něj na support@aurisone.com.", "Napište si o něj: support@aurisone.com"),
    outro,
  ],
};
