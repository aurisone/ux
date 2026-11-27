import { HERE } from "../../src/record.ts";
import type { Scene } from "../../src/scene.ts";
import { line, openDashboard } from "./dashboard.ts";

const pane = "#pane-ordinace";

export const pilire: Scene = {
  id: "05-pilire",
  title: "Rozpad pilířů",
  subtitle: "Enterprise dealy a drobné ordinace",
  start: HERE,
  noSignIn: true,
  prepare: (s) => openDashboard(s, "#detail"),
  beats: [
    ...line("Pod oddělovačem je rozpad obou pilířů.", { do: (s) => s.ring(s.page.locator("#detail > h2"), { exact: true }) }),
    ...line("Přepíná se záložkami.", { hold: 150, do: (s) => s.click(s.page.locator("#tab-ordinace"), { ring: true }) }),
    ...line("Pod každou záložkou jsou dva grafy."),
    ...line("Ten první je zase kumulativní náběh, ale rozpadlý — u enterprise po jednotlivých dealech, u ordinací po oborech.", {
      hold: 150,
      do: (s) => s.ring(s.page.locator(`${pane} .pf-chart`).first(), { exact: true }),
    }),
    ...line("Ten druhý ukazuje plánovaný náběh proti stropu.", { do: (s) => s.scrollTo(s.page.locator(`${pane} h3`).nth(1), 24, 1600) }),
    ...line("U enterprise je strop celé zařízení, tedy kolik lékařů tam vůbec je."),
    ...line("U ordinací je to velikost celého oboru v Česku.", {
      hold: 150,
      do: (s) => s.point(s.page.locator(`${pane} svg g.od`).first(), 1200, { exact: true }),
    }),
    ...line("Šedá barva znamená v celém dashboardu jednu jedinou věc — nenaplněný potenciál.", {
      stress: "jednu jedinou věc",
      do: async (s) => {
        const mx = await s.page.locator(`${pane} svg g.od path`).first().boundingBox();
        if (mx) await s.glideTo(mx.x + mx.width * 0.8, mx.y + mx.height / 2);
      },
    }),
    ...line("Prostor, který ještě máme před sebou.", {
      hold: 300,
      do: async (s) => {
        await s.wait(1200);
        await s.scrollTo(s.page.locator("#detail"), 20, 1300);
        await s.click(s.page.locator("#tab-enterprise"), { ring: true });
      },
    }),
  ],
};
