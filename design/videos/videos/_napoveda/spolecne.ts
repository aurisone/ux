/** Shared parts of the help-centre films ("Návody Auris One", 15. 12. 2026): intro and outro cards, app setup. */
import { card } from "../../src/brand.ts";
import type { Scene } from "../../src/scene.ts";
import type { Stage } from "../../src/stage.ts";
import { openPage } from "../../src/app.ts";

/** Internal templates of the demo account that customers never see (test copies, customer-specific variants). */
const INTERNAL = /TEST|\(beta\)|\((HX Clinic|Medica|Penta|Barna Medical|B\.Gruberová)\)|AurisOne/;

/** Off camera: drop the demo account's internal templates from every template list the app loads. */
export async function hideInternalTemplates(s: Stage) {
  await s.page.route(/\/api\/trpc\/[^?]*visitTypes\./, async (route) => {
    const res = await route.fetch();
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      return route.fulfill({ response: res });
    }
    const clean = (v: unknown): unknown => {
      if (Array.isArray(v))
        return v
          .filter((x) => !(x && typeof x === "object" && typeof (x as { name?: unknown }).name === "string" && INTERNAL.test((x as { name: string }).name)))
          .map(clean);
      if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clean(x)]));
      return v;
    };
    await route.fulfill({ response: res, json: clean(body) });
  });
}

/** Off camera: the personal space ("Moje návštěvy"), the demo account is also in a team. */
export async function personalSpace(s: Stage) {
  await openPage(s, "/");
  const sw = s.page.getByTestId("team-switcher");
  if (!(await sw.innerText()).includes("Moje návštěvy")) {
    await sw.click();
    await s.page.getByRole("option", { name: /Moje návštěvy/ }).click();
    await s.page.waitForTimeout(1500);
  }
}

/** Off camera: the demo account's password-change banner is about the account, not the product. */
export async function hidePasswordNotice(s: Stage) {
  const drop = (v: unknown): unknown =>
    Array.isArray(v) ? v.map(drop) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== "passwordExpiresAt").map(([k, x]) => [k, drop(x)])) : v;
  await s.page.route(/\/api\/trpc\/[^?]*users\.getActiveUser/, async (route) => {
    const res = await route.fetch();
    const body = await res.json().catch(() => undefined);
    await route.fulfill(body === undefined ? { response: res } : { response: res, json: drop(body) });
  });
}

/** Off camera setup for every app scene of these films. */
export async function setup(s: Stage, path = "/") {
  await hideInternalTemplates(s);
  await hidePasswordNotice(s);
  await personalSpace(s);
  if (path !== "/") await openPage(s, path);
}

export const intro = (title: string, say: string): Scene => ({
  id: "00-uvod",
  title: "Úvod",
  untitled: true,
  noCursor: true,
  start: "/__intro",
  prepare: (s) => s.serve("/__intro", card({ kicker: "Návody Auris One", title, animate: true })),
  beats: [{ say, hold: 300 }],
});

export const outro: Scene = {
  id: "99-zaver",
  title: "Závěr",
  untitled: true,
  noCursor: true,
  start: "/__outro",
  prepare: (s) => s.serve("/__outro", card({ kicker: "Návody Auris One", title: "Nápověda v aplikaci", subtitle: "support@aurisone.com", animate: true })),
  beats: [{ say: "Další návody najdete v Nápovědě přímo v aplikaci.", hold: 1200 }],
};

/** A card with a tip or a warning between app scenes (things the app cannot show, such as phone advice). */
export const tip = (id: string, title: string, say: string, subtitle?: string, kicker = "Tip"): Scene => ({
  id,
  title: kicker,
  untitled: true,
  noCursor: true,
  start: `/__${id}`,
  prepare: (s) => s.serve(`/__${id}`, card({ kicker, title, subtitle, animate: true })),
  beats: [{ say, hold: 600 }],
});
