import { card } from "../../src/brand.ts";
import type { Scene } from "../../src/scene.ts";

/** SLEVA_MESIC="V prosinci" adds the month above the discount; without it the card has no date. */
const month = process.env.SLEVA_MESIC;
const badge = `<style>
.badge{position:absolute;right:9vw;top:50%;width:24vw;height:24vw;margin-top:-12vw;border-radius:50%;background:#fbe7a1;border:.25vw solid #fbe7a1;
box-shadow:inset 0 0 0 .7vw #fbe7a1,inset 0 0 0 .8vw #394e71;display:flex;flex-direction:column;align-items:center;justify-content:center;
color:#394e71;font-family:Bagoss,sans-serif;text-align:center;animation:rise .7s cubic-bezier(.2,.8,.2,1) 1.4s both}
.badge .m{font-size:2.2vw;font-weight:400}.badge .n{font-size:7vw;font-weight:400;line-height:1}.badge .f{font-size:2.2vw;font-weight:400;line-height:1.15}
h1{max-width:52vw}
</style><div class="badge">${month ? `<div class="m">${month}</div>` : ""}<div class="n">−50&nbsp;%</div><div class="f">pro všechny<br>sestry</div></div>`;

export const zaver: Scene = {
  id: "99-zaver",
  title: "Závěr",
  untitled: true,
  noCursor: true,
  noSignIn: true,
  start: "/__outro",
  prepare: (s) =>
    s.serve("/__outro", card({ title: "Celá ordinace funguje líp, když má Auris One i sestra", subtitle: "aurisone.com", animate: true }).replace("</body>", `${badge}</body>`)),
  beats: [{ say: "Celá ordinace funguje líp, když má Auris One i sestra.", hold: 2200 }],
};
