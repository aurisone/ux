import { card } from "../../src/brand.ts";
import type { Scene } from "../../src/scene.ts";

/** SLEVA_MESIC="V prosinci" adds the month above the discount; without it the card has no date. */
const month = process.env.SLEVA_MESIC;
const badge = `<style>
.badge{position:absolute;right:9vw;top:50%;width:24vw;height:24vw;margin-top:-12vw;border-radius:50%;background:#fbe7a1;border:.25vw solid #fbe7a1;
box-shadow:inset 0 0 0 .7vw #fbe7a1,inset 0 0 0 .8vw #394e71;display:flex;flex-direction:column;align-items:center;justify-content:center;
color:#394e71;font-family:Bagoss,sans-serif;text-align:center;animation:rise .7s cubic-bezier(.2,.8,.2,1) 1.4s both}
.badge .m{font-size:2.2vw;font-weight:400}.badge .n{font-size:6.2vw;font-weight:400;line-height:1}.badge .f{font-size:2.2vw;font-weight:400;line-height:1.15;margin-top:2.2vw}
.big-logo{width:20vw;margin-bottom:5vh}h1{font-size:4.6vw;max-width:58vw}p.cta{font-size:1.8vw;line-height:1.35}p.cta b{font-weight:400}
@media (orientation:portrait){.wrap{justify-content:flex-start;padding-top:13vh}.big-logo{width:44vw}h1{font-size:8vw;max-width:none}p.cta{font-size:4.1vw}
.badge{right:auto;left:50%;top:auto;bottom:17vh;width:46vw;height:46vw;margin:0 0 0 -23vw;border-width:.6vw;box-shadow:inset 0 0 0 1.6vw #fbe7a1,inset 0 0 0 1.85vw #394e71}
.badge .m,.badge .f{font-size:4.6vw}.badge .n{font-size:12vw}.badge .f{margin-top:4vw}.rule{display:none}}
</style><div class="badge">${month ? `<div class="m">${month}</div>` : ""}<div class="n">−50&nbsp;%</div><div class="f">pro všechny<br>sestry</div></div>`;

const TITLE = "Celá ordinace<br>funguje líp, když má<br>Auris One i&nbsp;sestra";
const CTA = "Máte o nabídku zájem? Napište nám na <b>info@aurisone.com</b>";

export const zaver: Scene = {
  id: "99-zaver",
  title: "Závěr",
  untitled: true,
  noCursor: true,
  noSignIn: true,
  start: "/__outro",
  prepare: (s) =>
    s.serve("/__outro", card({ title: TITLE, subtitle: CTA, centerLogo: true, animate: true }).replace("<p>", '<p class="cta">').replace("</body>", `${badge}</body>`)),
  beats: [
    { say: "Celá ordinace funguje líp, když má Auris One i sestra." },
    { say: "Máte o nabídku zájem? Napište nám.", hold: 2400 },
  ],
};
