import { card } from "../../src/brand.ts";
import type { Scene } from "../../src/scene.ts";

export const zaver: Scene = {
  id: "99-zaver",
  title: "Závěr",
  untitled: true,
  noCursor: true,
  noSignIn: true,
  start: "/__outro",
  prepare: (s) => s.serve("/__outro", card({ kicker: "Psaný návod v Notionu", title: "🧭 Návod: jak číst a upravovat dashboard", subtitle: "Stránka Business dashboard" })),
  beats: [{ say: "Kdyby ti cokoli nesedělo nebo chtěla vidět něco jinak, ozvi se.", hold: 1800 }],
};
