import type { Scene } from "../../src/scene.ts";
import type { Stage } from "../../src/stage.ts";
import { wavDurationMs } from "../../src/tts.ts";
import { ASSETS, isPhone, openPage } from "../../src/app.ts";

const EXAM = `${ASSETS}audio/vysetreni-kratke.wav`;
/** The recording stops only after the whole examination has played into the fake microphone. */
const EXAM_MS = wavDurationMs(EXAM) + 800;
let recordingStartedAt = 0;
const firstVisit = (s: Stage) => (isPhone() ? s.page.getByTestId("home-page") : s.page.locator("main")).locator('a[href^="/visits/"]').first();

/** Recorded as the doctor account, in the same team as the nurse; the nurse's visit is the newest one there. */
export const lekar: Scene = {
  id: "03-lekar",
  title: "Lékař",
  subtitle: "Otevře hotovou návštěvu",
  titleAt: "top",
  start: "/",
  exclusive: true,
  audio: EXAM,
  prepare: (s) => openPage(s, "/"),
  beats: [
    {
      say: "Lékař se přihlásí svým účtem a ve stejném týmu vidí návštěvu pana Rohlíčka, kterou sestra připravila.",
      do: async (s) => {
        if (isPhone()) {
          await s.click(s.page.getByTestId("side-menu-show-button"));
          await s.wait(700);
          await s.ring(s.page.getByText("MUDr. Demo Aurisová").last());
          await s.page.keyboard.press("Escape");
          await s.wait(500);
        } else {
          await s.ring(s.page.getByText("MUDr. Demo Aurisová").last());
        }
        await s.ring(firstVisit(s));
      },
    },
    {
      say: "Otevře ji a zprávu i hodnoty od sestry v ní už má.",
      do: async (s) => {
        await s.click(firstVisit(s), { ring: true });
        await s.page.waitForURL(/\/visits\/\d+/);
        await s.wait(900);
        await s.ring(s.page.getByText("TK 135/85").first().locator(".."));
      },
    },
    {
      say: "Pustí nahrávání a vyšetří pacienta.",
      do: async (s) => {
        await s.click(s.page.getByTestId("start-recording"), { ring: true });
        recordingStartedAt = Date.now();
      },
    },
    {
      say: "Auris One poslouchá a sestra mezitím připravuje dalšího pacienta.",
      do: (s) => s.ring(s.page.getByTestId("stop-recording-top").locator("..")),
    },
    {
      say: "Pak Auris One ze všeho napíše zprávu.",
      do: async (s) => {
        await s.point(s.page.getByTestId("stop-and-generate"), 600);
        await s.wait(Math.max(0, EXAM_MS - (Date.now() - recordingStartedAt)));
        await s.click(s.page.getByTestId("stop-and-generate"), { ring: true });
        await s.page.waitForURL(/\/report\//, { timeout: 60_000 });
        await s.wait(1200);
      },
    },
  ],
};
