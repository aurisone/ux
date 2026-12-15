import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";

/** Auris One visual identity (Marlon Studio guidelines): beige/white grounds, navy text and lines, accents for colour fields. */
export const COLORS = { beige: "#FAF7F4", navy: "#394E71", lavender: "#B5C5F4", yellow: "#FBE79D", coral: "#FFBCB0" };
/** Chapter cards cycle through the accent colours. */
export const ACCENTS = [COLORS.lavender, COLORS.yellow, COLORS.coral];

/**
 * Bagoss Standard is a licensed font (Displaay) and must not be committed to this public repo: it is read from an
 * auris-app checkout (AURIS_APP_DIR, default ~/auris-app or ../../../auris-app). The logo is public and ships here.
 */
const APP_DIR = [process.env.AURIS_APP_DIR, `${homedir()}/auris-app`, new URL("../../../../auris-app", import.meta.url).pathname].find(
  (d) => d && existsSync(`${d}/src/assets/fonts`),
);
if (!APP_DIR) throw new Error("Bagoss fonts not found: set AURIS_APP_DIR to an auris-app checkout (src/assets/fonts)");
const font = (weight: number, file: string) =>
  `@font-face{font-family:Bagoss;font-weight:${weight};src:url(data:font/ttf;base64,${readFileSync(`${APP_DIR}/src/assets/fonts/BagossStandard-${file}.ttf`).toString("base64")})}`;
export const FONTS = [font(100, "Thin"), font(300, "Light"), font(400, "Regular"), font(500, "Medium")].join("");
export const LOGO = readFileSync(new URL("../assets/brand/logo.svg", import.meta.url), "utf8").replace(/<\?xml[^>]*>|<!DOCTYPE[^>]*>/g, "");

/** Full-frame card in the guidelines' layout: big thin headline left, a navy rule near the bottom with the logo at its end. */
export function card(opts: { background?: string; kicker?: string; title: string; subtitle?: string; centerLogo?: boolean; animate?: boolean }) {
  const { background = COLORS.beige, kicker, title, subtitle, centerLogo, animate } = opts;
  // Recorded cards build up: logo, kicker, title, subtitle rise out of a blur one after another, the rule draws.
  const motion = animate
    ? `@keyframes rise{from{opacity:0;transform:translateY(4vh);filter:blur(10px)}to{opacity:1;transform:none;filter:none}}
@keyframes draw{from{transform:scaleX(0)}to{transform:scaleX(1)}}
.big-logo,.kicker,h1,p,.logo{animation:rise .7s cubic-bezier(.2,.8,.2,1) both}
.big-logo{animation-delay:.6s}.kicker{animation-delay:.7s}h1{animation-delay:.8s}p{animation-delay:1s}.logo{animation-delay:1.2s}
.rule{transform-origin:left;animation:draw .9s cubic-bezier(.65,0,.35,1) .9s both}`
    : "";
  return `<!doctype html><html lang="cs"><head><meta charset="utf-8"><style>${FONTS}
html,body{margin:0;width:100%;height:100%;background:${background};color:${COLORS.navy};font-family:Bagoss,sans-serif}
.wrap{position:absolute;inset:0;padding:0 8.3vw;display:flex;flex-direction:column;justify-content:center}
.big-logo{width:34vw;margin-bottom:6vh}.big-logo svg{width:100%;height:auto;fill:${COLORS.navy}}
.kicker{font-weight:400;font-size:1.25vw;letter-spacing:.14em;text-transform:uppercase;margin-bottom:2.2vh}
h1{font-weight:100;font-size:5.4vw;line-height:1.08;letter-spacing:-.01em;margin:0}
p{font-weight:300;font-size:1.9vw;margin:3vh 0 0}
.rule{position:absolute;left:8.3vw;right:8.3vw;bottom:21vh;border-top:1.5px solid ${COLORS.navy}}
.logo{position:absolute;right:8.3vw;bottom:calc(21vh + 2.2vh);width:9vw}.logo svg{width:100%;height:auto;fill:${COLORS.navy}}
@media (orientation:portrait){.wrap{padding:0 9vw}.big-logo{width:50vw;margin-bottom:5vh}.kicker{font-size:3vw}h1{font-size:10vw}p{font-size:4.2vw}
.rule{left:9vw;right:9vw;bottom:13vh}.logo{right:9vw;bottom:calc(13vh + 2vh);width:22vw}}
${motion}
</style></head><body><div class="wrap">${centerLogo ? `<div class="big-logo">${LOGO}</div>` : ""}${kicker ? `<div class="kicker">${kicker}</div>` : ""}<h1>${title}</h1>${subtitle ? `<p>${subtitle}</p>` : ""}</div>
<div class="rule"></div>${centerLogo ? "" : `<div class="logo">${LOGO}</div>`}</body></html>`;
}
