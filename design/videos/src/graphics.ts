/**
 * Animated graphic scenes (card style): full-screen brand pages served on the app origin and recorded like any
 * page. Elements carry `data-at="n"` and appear when a beat calls `show(n)` (n = 0 runs on load), so the graphic
 * moves with the narration. Use them between app scenes: a hook, the steps of a flow, what goes in, who does what,
 * the call to action. Facts only: no invented numbers.
 */
import { COLORS, FONTS, LOGO } from "./brand.ts";
import type { Beat, Scene } from "./scene.ts";
import type { Stage } from "./stage.ts";

type Look = "light" | "dark";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
/** `*word*` is highlighted (yellow on dark, lavender marker on light). */
const marked = (s: string) => esc(s).replace(/\*(.+?)\*/g, "<em>$1</em>");

function page(look: Look, body: string) {
  const [bg, fg] = look === "dark" ? [COLORS.navy, COLORS.beige] : [COLORS.beige, COLORS.navy];
  return `<!doctype html><html lang="cs"><head><meta charset="utf-8"><style>${FONTS}
html,body{margin:0;width:100%;height:100%;overflow:hidden;background:${bg};color:${fg};font-family:Bagoss,sans-serif}
.wrap{position:absolute;inset:0;padding:8vh 8.3vw 22vh;display:flex;flex-direction:column;justify-content:center}
em{font-style:normal;${look === "dark" ? `color:${COLORS.yellow}` : `background:linear-gradient(transparent 58%,${COLORS.lavender} 58%)`}}
.a{opacity:0;transform:translateY(5vh) scale(.98);filter:blur(12px);transition:opacity .75s cubic-bezier(.2,.8,.2,1),transform .75s cubic-bezier(.2,.8,.2,1),filter .75s}
.a.on{opacity:1;transform:none;filter:none}
.draw{transform:scaleX(0);transform-origin:left;transition:transform .9s cubic-bezier(.65,0,.35,1)}.draw.on{transform:none}
h1{font-weight:500;font-size:6.2vw;line-height:1.02;letter-spacing:-.025em;margin:0}
h2{font-weight:500;font-size:4.2vw;letter-spacing:-.02em;margin:0 0 7vh}
.sub{font-weight:300;font-size:1.9vw;margin-top:4vh;opacity:.85}
.logo{position:absolute;right:8.3vw;top:8vh;width:9vw}.logo svg{width:100%;height:auto;fill:${fg}}
.row{display:flex;gap:2.4vw;align-items:stretch}
.tile{flex:1;border-radius:28px;padding:4.6vh 2.3vw;background:${look === "dark" ? "rgba(250,247,244,.08)" : "#fff"};box-shadow:0 18px 40px -24px rgba(57,78,113,.45)}
.tile.hi{background:${COLORS.navy};color:${COLORS.beige}}
.num{width:5vw;height:5vw;border-radius:50%;display:grid;place-items:center;background:${COLORS.lavender};color:${COLORS.navy};font-weight:500;font-size:2vw;margin-bottom:3vh}
.tile b{display:block;font-weight:500;font-size:2.7vw;letter-spacing:-.01em;line-height:1.15}
.tile span{display:block;font-weight:300;font-size:1.65vw;margin-top:1.6vh;line-height:1.35}
.tile li{font-weight:400;font-size:2vw;margin:2vh 0;list-style:none}.tile li:before{content:"✓  ";color:${COLORS.lavender}}
.track{position:relative;height:3px;margin:0 2.2vw 5vh;background:rgba(57,78,113,.15)}.track i{position:absolute;inset:0;background:${COLORS.navy}}
.url{font-weight:500;font-size:4.6vw;letter-spacing:-.02em;color:${look === "dark" ? COLORS.yellow : COLORS.navy}}
</style></head><body><div class="logo a" data-at="0">${LOGO}</div><div class="wrap">${body}</div><script>
window.show = (n) => document.querySelectorAll("[data-at]").forEach((e) => { if (+e.dataset.at <= n && !e.classList.contains("on")) setTimeout(() => e.classList.add("on"), +(e.dataset.d || 0)); });
addEventListener("load", () => setTimeout(() => show(0), 450));
</script></body></html>`;
}

const at = (n: number, d = 0) => `data-at="${n}" data-d="${d}"`;

/** A big statement, line by line (a hook, a turn in the story, the close). */
export function statement(o: { lines: string[]; sub?: string; look?: Look }) {
  const lines = o.lines.map((l, i) => `<h1 class="a" ${at(0, i * 220)}>${marked(l)}</h1>`).join("");
  const sub = o.sub ? `<div class="sub a" ${at(0, o.lines.length * 220 + 250)}>${marked(o.sub)}</div>` : "";
  return page(o.look ?? "dark", `<div style="margin:auto 0">${lines}${sub}</div>`);
}

/** Numbered steps on a line that draws itself; step i appears at show(i + 1). */
export function steps(o: { title: string; items: { title: string; text?: string }[]; look?: Look }) {
  const tiles = o.items.map((it, i) => `<div class="tile a" ${at(i + 1)}><div class="num">${i + 1}</div><b>${marked(it.title)}</b>${it.text ? `<span>${marked(it.text)}</span>` : ""}</div>`).join("");
  const track = o.items.map((_, i) => `<i class="draw" ${at(i + 1)} style="right:${100 - ((i + 1) * 100) / o.items.length}%"></i>`).join("");
  return page(o.look ?? "light", `<h2 class="a" ${at(0)}>${marked(o.title)}</h2><div class="track">${track}</div><div class="row">${tiles}</div>`);
}

/** Tiles (what goes in, what you get); tile i appears at show(i + 1). */
export function tiles(o: { title: string; items: { title: string; text?: string }[]; look?: Look }) {
  const t = o.items.map((it, i) => `<div class="tile a" ${at(i + 1)}><b>${marked(it.title)}</b>${it.text ? `<span>${marked(it.text)}</span>` : ""}</div>`).join("");
  return page(o.look ?? "light", `<h2 class="a" ${at(0)}>${marked(o.title)}</h2><div class="row">${t}</div>`);
}

/** Two columns side by side (who does what, before / after); left at show(1), right (highlighted) at show(2). */
export function compare(o: { title: string; left: { title: string; items: string[] }; right: { title: string; items: string[] }; look?: Look }) {
  const col = (c: { title: string; items: string[] }, n: number, hi: boolean) =>
    `<div class="tile a${hi ? " hi" : ""}" ${at(n)}><b>${marked(c.title)}</b><ul style="padding:0;margin:3vh 0 0">${c.items.map((x, i) => `<li class="a" ${at(n, 250 + i * 160)}>${marked(x)}</li>`).join("")}</ul></div>`;
  return page(o.look ?? "light", `<h2 class="a" ${at(0)}>${marked(o.title)}</h2><div class="row">${col(o.left, 1, false)}${col(o.right, 2, true)}</div>`);
}

/** Call to action at the end: a line and the address. */
export function cta(o: { title: string; url: string; sub?: string; look?: Look }) {
  return page(o.look ?? "dark", `<div style="margin:auto 0"><h1 class="a" ${at(0)}>${marked(o.title)}</h1><div class="url a" ${at(0, 350)} style="margin-top:5vh">${esc(o.url)}</div>${o.sub ? `<div class="sub a" ${at(0, 650)}>${marked(o.sub)}</div>` : ""}</div>`);
}

/** Beat action: reveal the graphic's elements up to step n. */
export const show = (n: number) => (s: Stage) => s.page.evaluate((k) => (window as unknown as { show: (k: number) => void }).show(k), n);

/** A full-screen graphic scene: served page, no cursor, no title chip; beats call show(n). */
export function graphic(id: string, html: string, beats: Beat[]): Scene {
  const path = `/__g/${id}`;
  return { id, title: id, untitled: true, noCursor: true, start: path, prepare: (s) => s.serve(path, html), beats };
}
