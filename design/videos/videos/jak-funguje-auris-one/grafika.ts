import { compare, cta, graphic, show, statement, steps, tiles } from "../../src/graphics.ts";

export const hook = graphic(
  "g1-hook",
  statement({ lines: ["Méně psaní.", "Víc *času na pacienta*."], sub: "Auris One · jak funguje" }),
  [
    { say: "Auris One poslouchá rozhovor s pacientem a připraví z něj lékařskou zprávu." },
    { say: "Vy ji jen zkontrolujete.", hold: 400 },
  ],
);

export const triKroky = graphic(
  "g2-tri-kroky",
  steps({
    title: "Celé to má *tři kroky*",
    items: [
      { title: "Nahrajte rozhovor", text: "Mluvíte s pacientem jako vždy." },
      { title: "Zkontrolujte zprávu", text: "Hotová, podle vaší šablony." },
      { title: "Vložte ji do systému", text: "Jedním kliknutím zkopírujete." },
    ],
  }),
  [
    { say: "Celé to má tři kroky." },
    { say: "Nahrajete rozhovor.", do: show(1) },
    { say: "Zkontrolujete hotovou zprávu.", do: show(2) },
    { say: "A vložíte ji do svého systému.", do: show(3), hold: 500 },
  ],
);

export const vstupy = graphic(
  "g3-vstupy",
  tiles({
    title: "Do návštěvy dáte, *co máte*",
    items: [
      { title: "Rozhovor", text: "Nahrávání přímo v prohlížeči." },
      { title: "Poznámka", text: "Tlak, tep, cokoli dopsaného." },
      { title: "Fotky a soubory", text: "Papírová zpráva, seznam léků." },
    ],
  }),
  [
    { say: "Do návštěvy můžete dát tři druhy vstupů." },
    { say: "Rozhovor s pacientem.", do: show(1) },
    { say: "Poznámku, třeba s tlakem a tepem.", do: show(2) },
    { say: "A fotky nebo soubory, třeba papírovou zprávu.", do: show(3) },
    { say: "Auris je spojí do jedné zprávy.", hold: 400 },
  ],
);

export const kdoCo = graphic(
  "g4-kdo-co",
  compare({
    title: "*Vy* máte poslední slovo",
    left: { title: "Auris", items: ["připraví návrh zprávy", "drží strukturu šablony"] },
    right: { title: "Vy", items: ["zkontrolujete dávkování a čísla", "upravíte text nebo hlasem", "stanovíte diagnózu"] },
  }),
  [
    { say: "Auris připraví návrh zprávy podle vaší šablony.", do: show(1) },
    { say: "Vy ho zkontrolujete a upravíte. Diagnózu stanovujete vždy vy.", do: show(2), hold: 500 },
  ],
);

export const vyzva = graphic(
  "g9-vyzva",
  cta({ title: "Začněte *první návštěvou*.", url: "app.auris.one", sub: "Pomoc: support@aurisone.com" }),
  [
    { say: "Začněte první návštěvou na app tečka auris tečka wan.", caption: "Začněte první návštěvou na app.auris.one." },
    { say: "Přejeme vám hodně ušetřeného času.", hold: 1800 },
  ],
);
