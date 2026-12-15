import { card } from "../../src/brand.ts";
import type { Scene } from "../../src/scene.ts";

/** Series opener: every web film of this kind starts "Představujeme Auris One" with its own subtitle. */
export const uvod: Scene = {
  id: "00-uvod",
  title: "Úvod",
  untitled: true,
  noCursor: true,
  noSignIn: true,
  start: "/__intro",
  prepare: (s) =>
    s.serve("/__intro", card({ title: "Představujeme Auris One", subtitle: "Sdílený prostor lékaře a sestry", centerLogo: true, animate: true })),
  beats: [{ say: "Představujeme Auris One. Sdílený prostor lékaře a sestry.", hold: 600 }],
};
