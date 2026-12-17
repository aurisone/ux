import type { Video } from "../../src/video.ts";
import type { Scene } from "../../src/scene.ts";
import { HERE } from "../../src/record.ts";
import { wavDurationMs } from "../../src/tts.ts";
import { ASSETS, openNewestVisit } from "../../src/app.ts";
import { intro, outro, setup, tip } from "../_napoveda/spolecne.ts";

/**
 * Help-centre film 3: inputs (articles vstup-nahravka, vstup-poznamka, vstup-dokument).
 * Continues in the newest visit, the one film 2 created ("Kontrola kolene"); leaves it with inputs for film 4.
 */
const CONSULTATION = `${ASSETS}audio/konzultace.wav`;
const CONSULTATION_MS = wavDurationMs(CONSULTATION) + 1000;
let startedAt = 0;

const nahravka: Scene = {
  id: "01-nahravka",
  title: "Vstupy",
  subtitle: "Nahrávka, poznámka, dokument",
  titleAt: "top",
  start: HERE,
  exclusive: true,
  audio: CONSULTATION,
  prepare: async (s) => {
    await setup(s);
    await openNewestVisit(s);
  },
  beats: [
    {
      say: "Zpráva vzniká ze vstupů. Nahrávky, poznámky a dokumenty můžete kombinovat.",
      do: (s) => s.ring(s.page.getByTestId("start-recording").locator("..")),
    },
    {
      say: "Během nahrávání vidíte čas a ukazatel hlasitosti. Když se ukazatel nehýbe, mikrofon nezachytává zvuk.",
      do: async (s) => {
        await s.click(s.page.getByTestId("start-recording"), { ring: true });
        startedAt = Date.now();
        await s.wait(2500);
        await s.ring(s.page.getByTestId("stop-recording-top").locator(".."));
      },
    },
    {
      say: "Poznámku přidáte i během nahrávání, třeba naměřený tlak.",
      do: async (s) => {
        await s.click(s.page.getByTestId("add-note-button"), { ring: true });
        await s.wait(500);
        await s.type(s.page.locator("textarea").first(), "TK 135/85, TF 72/min.");
        await s.click(s.page.getByTestId("inline-textarea-submit"));
      },
    },
    {
      say: "Ukončit nahrávání jen zastaví. Ukončit a vygenerovat rovnou připraví zprávu.",
      do: async (s) => {
        await s.point(s.page.getByTestId("stop-recording-top"), 1600);
        await s.point(s.page.getByTestId("stop-and-generate"), 1400);
      },
    },
    {
      say: "Pozastavení nahrávání nemá. Když potřebujete přestávku, nahrávání ukončete a pak nahrávejte znovu ve stejné návštěvě.",
      do: async (s) => {
        await s.point(s.page.getByTestId("stop-recording-top"), 1200);
        await s.wait(3500);
        s.endTake(); // the film cuts here: the rest of the consultation plays off camera
        await s.wait(Math.max(0, CONSULTATION_MS - (Date.now() - startedAt)));
        await s.page.getByTestId("stop-recording-top").click();
        await s.page.getByTestId("recording-kebab-menu").first().waitFor({ timeout: 60_000 });
        await s.wait(2000);
      },
    },
  ],
};

const dokument: Scene = {
  id: "02-dokument",
  title: "Dokument",
  untitled: true,
  start: HERE,
  exclusive: true,
  prepare: async (s) => {
    await setup(s);
    await openNewestVisit(s);
  },
  beats: [
    {
      say: "U každé nahrávky vidíte, kdy se její audio smaže.",
      do: (s) => s.ring(s.page.getByText(/bude smazána/).first()),
    },
    {
      say: "Doplnění po odchodu pacienta můžete nadiktovat jako další nahrávku.",
      do: (s) => s.point(s.page.getByTestId("start-recording"), 1400),
    },
    {
      say: "Papírovou zprávu nebo seznam léků nahrajete jako fotku nebo soubor.",
      do: async (s) => {
        const chooser = s.page.waitForEvent("filechooser");
        await s.click(s.page.getByTestId("add-attachment"), { ring: true });
        await (await chooser).setFiles(`${ASSETS}test_report.jpeg`);
        await s.page.getByTestId("attachment-gallery-kebab-menu").first().waitFor({ timeout: 60_000 });
        await s.wait(800);
      },
    },
    {
      say: "Další strany stejného dokumentu přidáte ikonou s obrázkem.",
      do: (s) => s.ring(s.page.getByTestId("attachment-gallery-kebab-menu").first().locator("..").locator("button").first()),
      hold: 300,
    },
  ],
};

export const video: Video = {
  title: "Vstupy: nahrávka, poznámka, dokument",
  scenes: [
    intro("Vstupy: nahrávka, poznámka, dokument", "Návody Auris One. Jak do návštěvy přidat nahrávku, poznámku a dokument."),
    nahravka,
    dokument,
    tip("03-tip-foto", "Slabší telefon? Foťte aplikací Fotoaparát", "Na slabším telefonu foťte aplikací Fotoaparát a v Aurisu fotku vyberte z galerie."),
    tip("04-tip-telefon", "Při nahrávání nechte displej rozsvícený", "Při nahrávání na telefonu nechte rozsvícený displej. Příchozí hovor nahrávání přeruší."),
    outro,
  ],
};
