import type { Video } from "../../src/video.ts";
import type { Scene } from "../../src/scene.ts";
import { intro, outro, tip } from "../_napoveda/spolecne.ts";

/**
 * Help-centre film: sign-up and sign-in (article prvni-prihlaseni). Recorded signed out; nothing is submitted and no
 * provider page is opened, so no account is created.
 */
type S = Parameters<NonNullable<Scene["prepare"]>>[0];
const sso = (s: S, verb: string) => s.page.getByRole("button", { name: `${verb} přes Google` }).locator("..");

const registrace: Scene = {
  id: "01-registrace",
  title: "Registrace",
  subtitle: "Google, Apple, Microsoft nebo e-mail",
  titleAt: "top",
  start: "/sign-up",
  noSignIn: true,
  beats: [
    {
      say: "Účet si založíte na stránce Registrace. Doporučujeme registraci přes Google, Apple nebo Microsoft.",
      do: (s) => s.ring(sso(s, "Registrovat se")),
    },
    {
      say: "Je bezpečná i pohodlná: nemusíte si pamatovat další heslo a přihlásíte se jedním kliknutím.",
      do: (s) => s.point(s.page.getByRole("button", { name: "Registrovat se přes Microsoft" }), 1600),
    },
    {
      say: "Zaregistrovat se můžete i e-mailem. Vyplníte jméno, e-mail, telefon a heslo.",
      do: async (s) => {
        await s.scroll(330);
        for (const name of ["name", "email", "tel", "password"]) await s.point(s.page.locator(`input[name="${name}"], input[type="${name}"]`).first(), 650);
      },
    },
    {
      say: "Pak potvrdíte, že pracujete ve zdravotnictví, a souhlasíte s podmínkami služby a se zpracováním osobních údajů.",
      do: async (s) => {
        await s.scroll(260);
        await s.ring(s.page.getByText("Jsem profesionál pracující ve zdravotnictví"));
      },
    },
  ],
};

const overeni = tip(
  "02-overeni",
  "Potvrďte svůj e-mail",
  "Po registraci e-mailem vám přijde odkaz na ověření. Bez potvrzení se účet neaktivuje. Když e-mail nepřijde, zkontrolujte, jestli je adresa správně, nebo napište podpoře.",
  "Bez potvrzení se účet neaktivuje",
  "Registrace e-mailem",
);

const prihlaseni: Scene = {
  id: "03-prihlaseni",
  title: "Přihlášení",
  subtitle: "Stejným způsobem jako při registraci",
  titleAt: "top",
  start: "/login",
  noSignIn: true,
  beats: [
    {
      say: "Příště se přihlásíte na adrese app tečka auris tečka wan. Použijte stejný způsob, jakým jste se registrovali.",
      do: (s) => s.ring(sso(s, "Přihlásit se")),
    },
    {
      say: "S účtem s heslem se přihlásíte e-mailem a heslem.",
      do: async (s) => {
        await s.point(s.page.getByPlaceholder("Zadejte svou e-mailovou adresu"), 1000);
        await s.point(s.page.getByPlaceholder("Zadejte své heslo"), 1000);
      },
    },
    {
      say: "Zapomenuté heslo obnovíte odkazem Zapomněli jste heslo.",
      do: (s) => s.ring(s.page.getByRole("link", { name: "Zapomněli jste heslo?" })),
    },
    {
      say: "Jazyk a vzhled aplikace si můžete přepnout už tady.",
      do: async (s) => {
        await s.point(s.page.getByRole("button", { name: /Vzhled/ }), 1100);
        await s.point(s.page.getByRole("button", { name: "Čeština" }), 1100);
      },
    },
  ],
};

const coDal = tip(
  "04-co-dal",
  "Po prvním přihlášení vás provede úvodní průvodce",
  "Po prvním přihlášení vás provede krátký úvodní průvodce. Víc ukazuje video Jak začít s Auris One.",
  "Video: Jak začít s Auris One",
  "Co dál",
);

export const video: Video = {
  title: "Registrace a přihlášení",
  scenes: [intro("Registrace a přihlášení", "Návody Auris One. Jak si založit účet a jak se přihlásit."), registrace, overeni, prihlaseni, coDal, outro],
};
