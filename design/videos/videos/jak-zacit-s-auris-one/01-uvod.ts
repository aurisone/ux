import { card } from "../../src/brand.ts";
import type { Scene } from "../../src/scene.ts";

export const uvod: Scene = {
  id: "01-uvod",
  title: "Úvod",
  untitled: true,
  noCursor: true,
  start: "/__intro",
  prepare: (s) => s.serve("/__intro", card({ title: "Jak začít s Auris One", centerLogo: true, animate: true })),
  beats: [
    { say: "Dobrý den, vítejte v Auris One." },
    { say: "Za tři minuty si společně vytvoříme první lékařskou zprávu." },
    { say: "Auris poslouchá rozhovor s pacientem a připraví z něj strukturovanou zprávu. Vy ji jen zkontrolujete.", hold: 400 },
  ],
};
