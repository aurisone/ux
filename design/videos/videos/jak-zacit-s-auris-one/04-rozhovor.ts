import { HERE } from "../../src/record.ts";
import type { Scene } from "../../src/scene.ts";
import { wavDurationMs } from "../../src/tts.ts";
import { ASSETS, openNewestVisit } from "../../src/app.ts";

const CONSULTATION = `${ASSETS}audio/konzultace.wav`;
/** The recording is stopped only after the whole consultation has played into the fake microphone. */
const CONSULTATION_MS = wavDurationMs(CONSULTATION) + 1000;
let recordingStartedAt = 0;

export const rozhovor: Scene = {
  id: "04-rozhovor",
  title: "Rozhovor s pacientem",
  subtitle: "Nahrávání, poznámka, fotka zprávy",
  titleAt: "top",
  chapter: "Rozhovor s pacientem",
  start: HERE,
  exclusive: true,
  audio: CONSULTATION,
  prepare: (s) => openNewestVisit(s),
  beats: [
    {
      say: "Než začnete, informujte pacienta, že vám s dokumentací pomáhá asistent.",
      do: (s) => s.point(s.page.getByTestId("start-recording"), 1500),
    },
    {
      say: "Pak klikněte na Nahrát a mluvte přirozeně. Auris si vezme jen to medicínsky podstatné.",
      do: async (s) => {
        await s.click(s.page.getByTestId("start-recording"), { ring: true });
        recordingStartedAt = Date.now();
      },
    },
    {
      say: "Diagnózu a závěr je dobré vyslovit nahlas, Auris sama nediagnostikuje.",
      do: (s) => s.ring(s.page.getByTestId("stop-recording-top").locator("..")),
    },
    {
      say: "Tlak nebo tep, které během rozhovoru neřeknete nahlas, dopište do poznámky, nebo je později dodiktujte.",
      do: async (s) => {
        await s.click(s.page.getByTestId("add-note-button"), { ring: true });
        await s.wait(500);
        await s.type(s.page.locator("textarea").first(), "TK 135/85, TF 72/min.");
        await s.click(s.page.getByTestId("inline-textarea-submit"));
      },
    },
    {
      say: "Papírovou zprávu nebo seznam léků nahrajte jako fotku přímo do návštěvy, i více stran.",
      do: async (s) => {
        const chooser = s.page.waitForEvent("filechooser");
        await s.click(s.page.getByTestId("add-attachment"), { ring: true });
        await (await chooser).setFiles(`${ASSETS}test_report.jpeg`);
      },
    },
    {
      say: "Auris z ní vezme to podstatné do anamnézy.",
      do: async (s) => {
        await s.wait(1500);
        await s.ring(s.page.locator("img").last());
      },
    },
    {
      say: "Audio nahrávky se mažou hned po přepisu.",
    },
    {
      say: "Když rozhovor skončí, klikněte na Ukončit a vygenerovat.",
      do: async (s) => {
        await s.point(s.page.getByTestId("stop-and-generate"), 600);
        await s.wait(Math.max(0, CONSULTATION_MS - (Date.now() - recordingStartedAt)));
        await s.click(s.page.getByTestId("stop-and-generate"), { ring: true });
        await s.wait(1500);
        s.endTake(); // the film cuts here, before the wait for the report
        // The browser closes only once the recording is stopped and the report page opened (earlier leaves it running).
        await s.page.waitForURL(/\/report\//, { timeout: 60_000 });
      },
    },
  ],
};
