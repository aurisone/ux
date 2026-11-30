import { card } from "../../src/brand.ts";
import type { Scene } from "../../src/scene.ts";

export const zaver: Scene = {
  id: "99-zaver",
  title: "Závěr",
  untitled: true,
  noCursor: true,
  start: "/__outro",
  prepare: (s) => s.serve("/__outro", card({ title: "app.auris.one", subtitle: "support@aurisone.com", animate: true })),
  beats: [{ say: "Další návody najdete v aplikaci v sekci Nápověda.", hold: 1200 }],
};
