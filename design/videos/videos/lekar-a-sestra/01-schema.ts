import { COLORS, FONTS, LOGO } from "../../src/brand.ts";
import { graphic, show } from "../../src/graphics.ts";

/** Who sees what: two own accounts, one shared practice team, private visits stay private. */
const person = (n: number, initials: string, role: string) =>
  `<div class="p a" data-at="${n}"><div class="av">${initials}</div><b>${role}</b><span>vlastní účet</span></div>`;
const visit = (name: string, d: number) => `<div class="v a" data-at="3" data-d="${d}"><i></i>${name}</div>`;

const html = `<!doctype html><html lang="cs"><head><meta charset="utf-8"><style>${FONTS}
html,body{margin:0;width:100%;height:100%;overflow:hidden;background:${COLORS.beige};color:${COLORS.navy};font-family:Bagoss,sans-serif}
.a{opacity:0;transform:translateY(4vh) scale(.98);filter:blur(10px);transition:opacity .7s cubic-bezier(.2,.8,.2,1),transform .7s cubic-bezier(.2,.8,.2,1),filter .7s}
.a.on{opacity:1;transform:none;filter:none}
.logo{position:absolute;right:8.3vw;top:7vh;width:9vw}.logo svg{width:100%;height:auto;fill:${COLORS.navy}}
h2{position:absolute;left:8.3vw;top:7vh;margin:0;font-weight:500;font-size:3.4vw;letter-spacing:-.02em}
.stage{position:absolute;left:8.3vw;right:8.3vw;top:22vh;bottom:22vh;display:grid;grid-template-columns:1fr 1.5fr 1fr;align-items:center;gap:3vw}
.p{background:#fff;border-radius:28px;padding:4vh 1.5vw;text-align:center;box-shadow:0 18px 40px -24px rgba(57,78,113,.45)}
.av{width:6.5vw;height:6.5vw;margin:0 auto 2.4vh;border-radius:50%;display:grid;place-items:center;background:${COLORS.lavender};font-weight:500;font-size:2.2vw}
.p b{display:block;font-weight:500;font-size:2.4vw}.p span{display:block;font-weight:300;font-size:1.5vw;margin-top:1vh}
.team{position:relative;background:${COLORS.navy};color:${COLORS.beige};border-radius:32px;padding:4vh 2.2vw;box-shadow:0 24px 50px -26px rgba(57,78,113,.7)}
.team .t{display:flex;align-items:center;gap:1vw;font-weight:500;font-size:2vw}.team .t u{text-decoration:none;width:3vw;height:3vw;border-radius:10px;display:grid;place-items:center;background:${COLORS.yellow};color:${COLORS.navy};font-size:1.4vw}
.team small{display:block;font-weight:300;font-size:1.35vw;margin:1vh 0 3vh 4vw;opacity:.85}
.v{display:flex;align-items:center;gap:1vw;background:rgba(250,247,244,.1);border-radius:14px;padding:1.6vh 1.2vw;margin-top:1.2vh;font-size:1.5vw}
.v i{width:1vw;height:1vw;border-radius:50%;background:${COLORS.coral}}
.link{position:absolute;top:50%;height:3px;background:${COLORS.navy};transform:scaleX(0);transition:transform .8s cubic-bezier(.65,0,.35,1)}
.link.on{transform:none}.l1{left:calc(-3vw);width:3vw;transform-origin:left}.l2{right:calc(-3vw);width:3vw;transform-origin:right}
.priv{position:absolute;left:8.3vw;top:15vh;font-weight:300;font-size:1.7vw}
.priv em{font-style:normal;font-weight:500;background:linear-gradient(transparent 58%,${COLORS.lavender} 58%)}
@media (orientation:portrait){.logo{top:5vh;width:22vw;right:8vw}h2{top:5vh;left:8vw;font-size:7.4vw;max-width:56vw}
.stage{left:7vw;right:7vw;top:29vh;bottom:auto;grid-template-columns:1fr 1fr;gap:2.4vh 5vw;align-items:stretch}
.team{grid-column:1/3;order:3;padding:3vh 6vw}.link{display:none}
.p{padding:2.4vh 3vw}.av{width:13vw;height:13vw;font-size:4.8vw;margin-bottom:1.2vh}.p b{font-size:6.2vw}.p span{font-size:4vw}
.team .t{font-size:5.2vw;gap:3vw}.team .t u{width:8vw;height:8vw;font-size:4vw}.team small{font-size:3.8vw;margin:1vh 0 2vh 11vw}
.v{font-size:4.2vw;padding:1.1vh 3.5vw;gap:3vw;margin-top:1vh}.v i{width:2.6vw;height:2.6vw}
.priv{top:18vh;left:8vw;right:8vw;font-size:4.4vw;line-height:1.35}}
</style></head><body><div class="logo a" data-at="0">${LOGO}</div><h2 class="a" data-at="0">Jedna ordinace, dva účty</h2>
<div class="stage">${person(1, "JS", "Sestra")}
<div class="team a" data-at="3"><div class="link l1" data-at="3" data-d="300"></div><div class="link l2" data-at="3" data-d="300"></div>
<div class="t"><u>O</u>Ordinace MUDr. Aurisové</div><small>Vidí všichni členové týmu</small>${visit("Návštěva 1", 500)}${visit("Návštěva 2", 700)}${visit("Návštěva 3", 900)}</div>
${person(2, "MD", "Lékař")}</div>
<div class="priv a" data-at="4">Návštěvy v <em>Moje návštěvy</em> vidí jen jejich autor.</div>
<script>
window.show = (n) => document.querySelectorAll("[data-at]").forEach((e) => { if (+e.dataset.at <= n && !e.classList.contains("on")) setTimeout(() => e.classList.add("on"), +(e.dataset.d || 0)); });
addEventListener("load", () => setTimeout(() => show(0), 450));
</script></body></html>`;

export const schema = {
  ...graphic("01-schema", html, [
    { say: "Sestra i lékař mají v Auris One každý svůj vlastní účet.", do: async (s) => { await show(1)(s); await s.wait(900); await show(2)(s); } },
    { say: "Ordinace má společný týmový prostor. Návštěvy v něm vidí oba.", do: show(3) },
    { say: "Soukromé návštěvy v Moje návštěvy vidí jen ten, kdo je založil.", do: show(4), hold: 500 },
  ]),
  noSignIn: true,
};
