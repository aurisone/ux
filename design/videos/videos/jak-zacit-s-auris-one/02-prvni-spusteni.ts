import type { Scene } from "../../src/scene.ts";
import { ASSETS } from "../../src/app.ts";

export const prvniSpusteni: Scene = {
  id: "02-prvni-spusteni",
  title: "První spuštění",
  subtitle: "Specializace, prohlídka, aplikace na ploše",
  titleAt: "top",
  chapter: "První spuštění",
  start: "/",
  exclusive: true,
  // The app asks for the microphone in its own step (TASK-3807): a fake device, but not allowed in advance.
  audio: `${ASSETS}audio/konzultace.wav`,
  micPrompt: true,
  // The first-run dialog appears only once per account: record it on a fresh one.
  prepare: async (s) => {
    await s.page.goto(s.url("/"), { waitUntil: "load" });
    await s.page.getByText("Vítejte v Auris One").waitFor({ timeout: 30_000 });
    // A specialty saved by an earlier take is cleared, so the scene can pick it on camera.
    const clear = s.page.getByTestId("tour-welcome-step").getByRole("button", { name: /Clear|Vymazat|Smazat/ });
    if (await clear.count()) await clear.first().click();
  },
  beats: [
    {
      say: "Aplikaci otevřete odkazem z e-mailu. Na počítači ji najdete na adrese app tečka auris tečka wan.",
      caption: "Aplikaci otevřete odkazem z e-mailu. Na počítači ji najdete na adrese app.auris.one.",
      do: (s) => s.ring(s.page.getByText("Vítejte v Auris One").locator("..")),
    },
    {
      say: "Při prvním spuštění vyberte svou specializaci.",
      do: async (s) => {
        await s.click(s.page.getByTestId("medical-specialty-combobox"), { ring: true });
        await s.wait(400);
        await s.page.keyboard.type("praktické", { delay: 70 });
        await s.wait(300);
        await s.click(s.page.getByRole("option", { name: "Všeobecné praktické lékařství" }));
      },
    },
    {
      say: "Pokračujte a povolte mikrofon. Prohlížeč se vás na něj zeptá.",
      do: async (s) => {
        await s.click(s.page.getByRole("button", { name: "Pokračovat" }), { ring: true });
        const allow = s.page.getByRole("button", { name: "Povolit mikrofon" });
        await allow.waitFor({ timeout: 15_000 });
        await s.wait(700);
        await s.click(allow, { ring: true });
        await s.page.getByRole("button", { name: "Teď ne" }).waitFor({ timeout: 15_000 });
      },
    },
    {
      say: "Krátkou prohlídku aplikace si můžete pustit hned, nebo kdykoli později z Nápovědy.",
      do: async (s) => {
        await s.wait(500);
        await s.point(s.page.getByRole("button", { name: "Ano, pojďme na to" }), 900);
        await s.click(s.page.getByRole("button", { name: "Teď ne" }), { ring: true });
      },
    },
    {
      say: "Doporučujeme si aplikaci připnout na plochu, ať ji máte vždy po ruce. Návod najdete právě v Nápovědě.",
      do: async (s) => {
        await s.click(s.page.getByRole("link", { name: "Nápověda" }));
        await s.wait(800);
        await s.ring(s.page.getByText("Přidejte si Auris One na plochu").locator("../.."));
      },
      hold: 500,
    },
  ],
};
