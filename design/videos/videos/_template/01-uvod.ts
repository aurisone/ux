import { card } from "../../src/brand.ts";
import type { Scene } from "../../src/scene.ts";

export const uvod: Scene = {
  id: "01-uvod",
  title: "Úvod",
  untitled: true,
  noCursor: true,
  start: "/__intro",
  prepare: (s) => s.serve("/__intro", card({ kicker: "Návod", title: "Název funkce", centerLogo: true, animate: true })),
  beats: [{ say: "Jedna věta: k čemu funkce je a co si z videa odnesete.", hold: 300 }],
};
