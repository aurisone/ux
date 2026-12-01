// Sales demo film: a pure function of time. render(t) sets every element for second t, so the renderer can capture
// frame by frame (60 fps) and every language gets the same timing. Timeline after the reference "Sales demo 1080p EN".
import { buildRecorder, updateRecorder } from "./recorder.js";

const params = new URLSearchParams(location.search);
const LANG = params.get("lang") || "en";
const tx = await (await fetch(`../texts/${LANG}.json`)).json();

const $ = (s, root = document) => root.querySelector(s);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, p) => a + (b - a) * p;
const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const outEase = (p) => 1 - Math.pow(1 - p, 3);
const phase = (t, a, b) => clamp((t - a) / (b - a));

/** Value of a keyframed track at t: [[t, v], ...], eased between neighbours, held outside. Values may be arrays. */
function track(keys, t) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    const [t0, v0] = keys[i - 1];
    if (t <= t1) {
      const p = ease((t - t0) / (t1 - t0));
      return Array.isArray(v0) ? v0.map((x, k) => lerp(x, v1[k], p)) : lerp(v0, v1, p);
    }
  }
  return keys[keys.length - 1][1];
}

/* ---------- Screens: snapshots of the real app UI, texts swapped for this language ---------- */
const SNAP = ["home-empty", "visit-empty", "report-preparing", "report"]; // the recording screen is the new design: recorder.js
const frames = {};
const REPLACE = new Map(Object.entries(tx.ui));

function swapTexts(doc) {
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const s = n.textContent.trim();
    if (!s) continue;
    if (/^(Visit|Návštěva|Návšteva|Wizyta|Vizit) \d+$/.test(s)) n.textContent = tx.visitName;
    else if (s === "Ambulantní zpráva") n.textContent = tx.template.name;
    else if (s.startsWith("Strukturovaný záznam z ambulantní")) n.textContent = tx.template.desc;
    else if (REPLACE.has(s)) n.textContent = n.textContent.replace(s, REPLACE.get(s));
  }
  doc.documentElement.lang = tx.htmlLang;
}

/** The UI pared down for the film (agreed with the product owner): no template description, no "audio is deleted"
 * line, no Draft badge, only "Stop and generate" while recording. */
const AUDIO_INFO = /deleted right after transcription|mažou hned po přepisu|odstraňujú hneď po prepise|vymazávajú hneď/i;
function simplify(doc) {
  doc.querySelectorAll('[data-testid="visit-type-panel"] .text-muted-foreground').forEach((e) => (e.style.display = "none"));
  doc.querySelectorAll('[data-testid="page-header-title"] [data-slot="badge"]').forEach((e) => (e.style.display = "none"));
  doc.querySelectorAll('[data-testid="stop-recording-top"], [data-testid="stop-recording"]').forEach((e) => (e.style.display = "none"));
  // No switching between inputs and the generated report, no rating card under the report.
  doc.querySelectorAll('[data-slot="tabs-list"]').forEach((e) => (e.parentElement.style.display = "none"));
  doc.querySelectorAll('[data-slot="card"]').forEach((c) => { if (c.querySelector("textarea") && c.closest('[data-testid="report-page"], main')) c.parentElement.style.display = "none"; });
  const w = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) if (AUDIO_INFO.test(n.textContent)) (n.parentElement.closest("p, div") ?? n.parentElement).style.display = "none";
}

async function loadScreen(name) {
  const s = await (await fetch(`../.cache/ui/${tx.uiLang}/${name}.json`)).json();
  const f = document.createElement("iframe");
  f.srcdoc = `<!doctype html><html class="${s.htmlClass}" lang="${s.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=390"><base href="${new URL("../.cache/ui/", location.href)}"><link rel="stylesheet" href="app.css"><style>::-webkit-scrollbar{display:none}*{scrollbar-width:none;caret-color:transparent}html,body{overflow:hidden}</style></head><body class="${s.bodyClass}">${s.html.replace(/src="\/attachment\?[^"]*"/g, `src="${DOC_IMG}"`)}</body></html>`;
  $("#screens").append(f);
  await new Promise((r) => (f.onload = r));
  const doc = f.contentDocument;
  await doc.fonts.ready;
  simplify(doc);
  swapTexts(doc);
  frames[name] = { f, doc, win: f.contentWindow };
}

const DOC_IMG = new URL(`../.cache/doc-${LANG}.png`, location.href).href;

/** "New visit" alone: no template menu next to it. */
function newVisitButton(doc) {
  const bar = doc.querySelector('[data-testid="new-visit-mobile-button"]');
  if (!bar) return;
  bar.querySelectorAll('[data-testid="new-visit-types-dropdown"], [data-slot="button-group-separator"]').forEach((e) => e.remove());
  const b = bar.querySelector('[data-testid="new-visit"]');
  b.querySelector("span").textContent = tx.newVisit;
  b.style.setProperty("border-radius", "9999px", "important"); // the button group squares its right corners with !important
  b.style.justifyContent = "center";
}

/** One large Copy across the screen under the whole report, in place of today's bar with version, language, Edit and Copy. */
function copyButton(doc) {
  const primary = doc.querySelector('[data-testid="report-export-primary"]');
  const bar = primary.closest(".sticky");
  const copy = primary.cloneNode(true);
  copy.removeAttribute("data-testid");
  copy.dataset.filmCopy = "1";
  Object.assign(copy.style, { width: "100%", height: "52px", fontSize: "17px", gap: "10px", borderRadius: "9999px", background: "#384d70", color: "#fbfcfe" });
  copy.querySelector("svg").setAttribute("style", "width:20px;height:20px");
  const row = doc.createElement("div");
  Object.assign(row.style, { display: "flex", justifyContent: "center", padding: "20px 16px 160px" }); // full width like the cards; room below to scroll it well into the frame
  row.append(copy);
  bar.before(row);
  bar.style.display = "none";
}

/** Data the app showed during capture replaced by the model case. */
function dress() {
  newVisitButton(frames["home-empty"].doc);
  copyButton(frames.report.doc);
  for (const { doc } of Object.values(frames)) {
    doc.querySelectorAll("img").forEach((img) => {
      img.src = DOC_IMG;
      Object.assign(img.style, { objectFit: "cover", objectPosition: "top", width: "100%", height: "100%" });
    });
    // The attachment thumbnail is a fixed-height button around the image.
    doc.querySelectorAll('[data-testid="attachment-gallery-kebab-menu"]').forEach((k) => {
      const card = k.closest('[data-slot="card"]');
      const img = card?.querySelector("img");
      if (img) Object.assign(img.parentElement.style, { height: "260px", display: "block", overflow: "hidden", width: "100%" });
    });
    // Note card text.
    doc.querySelectorAll('[data-testid="note-kebab-menu"]').forEach((k) => {
      const t = k.closest('[data-slot="card"]')?.querySelector("div");
      if (t && /110\/60/.test(t.textContent)) t.textContent = tx.note;
    });
    doc.querySelectorAll('[data-testid="recording-visualizer"]').forEach((c) => (c.width = c.clientWidth * 2, c.height = c.clientHeight * 2));
  }
  // Report: our sections in place of the captured ones.
  const rd = frames.report.doc;
  const cards = [...rd.querySelectorAll('[data-slot="card-title"]')].filter((c) => c.closest('[data-testid="report-content"]') && c.querySelector('[data-slot="badge"]'));
  // Each section is a run of the card's children starting at its title; the first run is the template.
  let holder = cards[0].parentElement;
  while (!holder.contains(cards[1])) holder = holder.parentElement;
  const top = (el) => { while (el.parentElement !== holder) el = el.parentElement; return el; };
  const kids = [...holder.children];
  const run = kids.slice(kids.indexOf(top(cards[0])), kids.indexOf(top(cards[1])));
  const firstTitle = cards[0].textContent.replace(/AI\s*$/, "").trim().split(/\s{2,}/)[0].replace(/\s*AI.*$/, "").trim();
  kids.forEach((c) => c.remove());
  // "Edit by voice" becomes a small microphone icon next to the copy icon in each section's title.
  const voiceButtons = (root) => [...root.querySelectorAll("button")].filter((b) => b.querySelector("svg.lucide-mic") && !b.closest('[data-slot="card-title"]'));
  const micSvg = run.flatMap(voiceButtons)[0]?.querySelector("svg.lucide-mic");
  const SECTION = '[data-slot="card-title"], [data-testid^="markdown-editor-"]';
  const sectionRun = run.filter((b) => b.matches(SECTION) || b.querySelector(SECTION));
  tx.report.forEach((sec, i) => {
    for (const block of sectionRun) {
      const el = block.cloneNode(true);
      el.querySelectorAll('[data-slot="button-group"]').forEach((g) => g.remove()); // the demo account's saved preset
      voiceButtons(el).forEach((b) => { const wrap = b.parentElement; b.remove(); if (!wrap.children.length) wrap.remove(); });
      const w = el.ownerDocument.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) if (n.textContent.trim() === firstTitle) n.textContent = sec.title;
      const editor = el.matches('[data-testid^="markdown-editor-"]') ? el : el.querySelector('[data-testid^="markdown-editor-"]');
      if (editor) { editor.innerHTML = sec.html; editor.querySelectorAll("p").forEach((p) => (p.style.margin = "0 0 6px")); }
      const title = el.matches('[data-slot="card-title"]') ? el : el.querySelector('[data-slot="card-title"]');
      const copy = title && [...title.querySelectorAll("button")].find((b) => b.querySelector("svg"));
      if (copy && micSvg) {
        const mic = copy.cloneNode(true);
        mic.querySelector("svg").replaceWith(micSvg.cloneNode(true));
        mic.querySelector("svg").setAttribute("class", copy.querySelector("svg").getAttribute("class").replace(/lucide-[\w-]+/g, "") + " lucide-mic");
        copy.parentElement.style.display = "flex";
        copy.before(mic);
      }
      el.dataset.section = String(i);
      holder.append(el);
    }
  });
  swapTexts(rd);
  // The skeleton while the report is prepared names the same sections.
  const CAPTURED = ["Anamnéza", "Subj.", "Obj.", "Závěr", "Th. + Dop."];
  const pw = frames["report-preparing"].doc.createTreeWalker(frames["report-preparing"].doc.body, NodeFilter.SHOW_TEXT);
  for (let n = pw.nextNode(); n; n = pw.nextNode()) {
    const k = CAPTURED.indexOf(n.textContent.trim());
    if (k >= 0 && tx.report[k]) n.textContent = tx.report[k].title;
  }
}

/* ---------- Timeline (seconds), after the Czech master "Sales demo HD" (53.9 s, with voice-over) ---------- */
const REC_START = 6.95;
const DURATION = 53.9;

// Screen changes as the reference makes them: a push (new screen from the right, on the measured curve below) or an
// in-place change (cross-fade, where the reference changes the screen without moving it).
const SCREENS = [
  [0, "home-empty"],
  [2.85, "visit-empty", "push"],
  [5.95, "recorder", "fade", 0.3],
  [32.83, "report-preparing", "fade", 0.4],
  [36.85, "report", "fade", 0.3],
];
// Progress of a screen push over time (60 fps), measured in the reference (the camera leaving at 22.28 s; the pushes at
// 2.85 s and 18.67 s follow the same curve): slow start, fast middle, long tail.
const PUSH_CURVE = [0, 0, 1, 2, 4, 6, 9, 13, 17, 23, 30, 39, 51, 65, 84, 109, 140, 171, 201, 225, 246, 263, 278, 290, 301, 311, 320, 328, 335, 342, 347, 353, 358, 362, 366, 370, 373, 376, 379, 382, 384, 387, 388, 390, 391, 393, 394, 395, 396, 397, 397, 398, 398, 399, 399].map((x) => x / 399);
const pushAt = (t, start) => { const f = (t - start) * 60, i = Math.floor(f); return i < 0 ? 0 : i >= PUSH_CURVE.length - 1 ? 1 : lerp(PUSH_CURVE[i], PUSH_CURVE[i + 1], f - i); };
const PUSH_LEN = PUSH_CURVE.length / 60;
const PHONE_FADE = [48.65, 49.35];

// Camera and hand: measured frame by frame in the reference (tools/track-*.py), replayed 1:1 at 60 fps.
const { camera: CAM, intro: INTRO } = await (await fetch("../tracks/camera.json")).json();
const INTRO_END = INTRO.length / 60;
const HAND = (await (await fetch("../tracks/hand.json")).json());
const BASE = 472 / 426; // reference bezel width at rest / ours

// Taps of the reference, each on the element of today's UI that plays the same role. The measured path is
// shifted smoothly around a tap by the difference between where the reference tapped and where our element is.
const TAPS = [
  { t: HAND.taps[0], screen: "home-empty", sel: '[data-testid="new-visit-mobile-button"] [data-testid="new-visit"]' },
  { t: HAND.taps[1], screen: "visit-empty", sel: '[data-testid="start-recording"]' },
  { t: HAND.taps[2], screen: "recorder", sel: '[data-rec="attach"]' },
  { t: HAND.taps[3], cam: "shutter" },
  { t: HAND.taps[4], screen: "recorder", sel: '[data-rec="note"]' },
  { t: HAND.taps[5], screen: "recorder", sel: '[data-rec="add"]' },
  { t: HAND.taps[6], screen: "recorder", sel: '[data-rec="generate"]' },
  ...HAND.taps.slice(7, -1).map((t) => ({ t, silent: true })), // the reference's "Create and view" tap: one button less today
  { t: HAND.taps[HAND.taps.length - 1], screen: "report", sel: "[data-film-copy]" },
];

/* ---------- Pieces ---------- */
const phone = $("#phone");
const hand = $("#hand");
let cameraNow = [1, 960, 540];

const at60 = (arr, t) => arr[Math.min(arr.length - 1, Math.max(0, Math.round(t * 60)))];
/* The reference camera zooms onto the old recording layout (timer at the top, toolbar at the bottom). While it is
 * zoomed in there, it is shifted vertically to frame the same thing in the new layout: the timer, or the tapped element
 * right where the reference tapped (so the hand keeps the reference path). The shift grows and shrinks with the zoom. */
const REFRAME = [
  { from: 6.04, to: 9.6, at: 7.5, sel: ".timer", pan: [6.04, 6.62] }, // already zoomed in: rides on the camera's pan
  { from: 15.9, to: 18.6, tap: 2 }, // windows run from zoom at rest to zoom at rest
  { from: 23.5, to: 27.2, tap: 4 },
];
function measureReframe() {
  for (const r of REFRAME) {
    const t = r.tap === undefined ? r.at : TAPS[r.tap].t;
    const [z, , cy] = at60(CAM, t);
    recorder(t);
    const el = frames.recorder.doc.querySelector(r.sel ?? TAPS[r.tap].sel).getBoundingClientRect();
    const refY = r.tap === undefined ? 540 : tipOf(at60(HAND.frames, t))[1]; // stage y the reference looks at / tapped
    r.shift = el.y + el.height / 2 - ((refY - cy) / (BASE * z) + 440 - 18); // screen px
    r.zoom = Math.max(...CAM.slice(Math.round(r.from * 60), Math.round(r.to * 60)).map((c) => c[0]));
  }
}
const centreY = (t) => { const [z, , cy] = at60(CAM, t); return (540 - cy) / (BASE * z); }; // screen y at the stage centre
function reframe(t, z) {
  const r = REFRAME.find((x) => t >= x.from && t < x.to);
  if (!r) return 0;
  const pan = r.pan ? clamp((centreY(t) - centreY(r.pan[0])) / (centreY(r.pan[1]) - centreY(r.pan[0]))) : 1;
  return r.shift * Math.min(pan, clamp((z - 1) / (r.zoom - 1)));
}
function phoneTransform(t) {
  const [z, cx, cyRef] = at60(CAM, t);
  const cy = cyRef - reframe(t, z) * BASE * z;
  cameraNow = [z, cx, cy];
  const s = BASE * z;
  phone.style.transform = `translate(${cx - 213 * s}px, ${cy - 440 * s}px) scale(${s})`;
  phone.style.opacity = String((INTRO[Math.round(t * 60)] ?? 1) * (1 - phase(t, ...PHONE_FADE)));
  // The slide-in is motion-blurred in the reference (half the travel per frame); later camera moves are sharp.
  const blur = t < INTRO_END ? (0.5 * Math.abs(cyRef - at60(CAM, t - 1 / 60)[2])) / s : 0;
  phone.style.filter = blur > 0.3 ? "url(#motion)" : "";
  if (blur > 0.3) $("#motion feGaussianBlur").setAttribute("stdDeviation", `0 ${blur}`);
}

/** Stage point of a screen-space point (390x844 CSS px). */
function toStage(x, y) {
  const [z, cx, cy] = cameraNow;
  const s = BASE * z;
  return [cx + (18 + x - 213) * s, cy + (18 + y - 440) * s];
}

/** Where to tap an element: the point of it closest to where the reference tapped (`near`, stage px), kept off its edges. */
function targetPoint(target, near) {
  const box = target.cam ? $("#cam .shutter").getBoundingClientRect() : screenBox(target);
  const inset = (len) => Math.min(len / 2, Math.max(8, len / 4));
  const clamp = (v, lo, len) => Math.min(lo + len - inset(len), Math.max(lo + inset(len), v));
  return [clamp(near[0], box.x, box.width), clamp(near[1], box.y, box.height)];
}
/** Stage box of a UI element. */
function screenBox(target) {
  const el = [...frames[target.screen].doc.querySelectorAll(target.sel)].find((e) => e.getBoundingClientRect().width > 0);
  if (!el) throw new Error(`hand target not found: ${target.screen} ${target.sel}`);
  const r = el.getBoundingClientRect();
  const [x0, y0] = toStage(r.x, r.y), [x1, y1] = toStage(r.right, r.bottom);
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

/** Fingertip of the hand image relative to its centre, in box units (the SVG's 32-unit box), before rotation. */
const TIP = [14.4 - 16, 3.2 - 16];
const tipOf = (f) => {
  const [cx, cy, box, rot] = f, a = (rot * Math.PI) / 180, k = box / 32;
  return [cx + k * (TIP[0] * Math.cos(a) + TIP[1] * Math.sin(a)), cy + k * (-TIP[0] * Math.sin(a) + TIP[1] * Math.cos(a))];
};
/** Where today's element is at each tap (the scene as it is at that moment) vs where the reference's fingertip was.
 * Taps without a counterpart today (silent) are no anchors: the hand passes them as the reference does. */
let anchors = null;
function measureTaps() {
  anchors = TAPS.filter((tap) => !tap.silent).map((tap) => {
    scene(tap.t);
    const ref = tipOf(at60(HAND.frames, tap.t));
    const p = targetPoint(tap, ref);
    return { i: Math.round(tap.t * 60), d: [p[0] - ref[0], p[1] - ref[1]] };
  });
  anchors.unshift({ i: 0, d: [0, 0] });
}
// Distance the reference hand has travelled up to each frame: the correction moves in step with it.
const TRAVEL = HAND.frames.reduce((acc, f, i) => {
  const g = HAND.frames[i - 1];
  acc.push(i ? acc[i - 1] + Math.hypot(f[0] - g[0], f[1] - g[1]) : 0);
  return acc;
}, []);
function correction(i) {
  const k = anchors.findLastIndex((a) => a.i <= i);
  const a = anchors[k], b = anchors[k + 1];
  if (!b) return a.d;
  const run = TRAVEL[b.i] - TRAVEL[a.i];
  const u = run > 30 ? (TRAVEL[i] - TRAVEL[a.i]) / run : ease((i - a.i) / (b.i - a.i));
  return [lerp(a.d[0], b.d[0], u), lerp(a.d[1], b.d[1], u)];
}
function handAt(t) {
  const i = Math.min(HAND.frames.length - 1, Math.max(0, Math.round(t * 60)));
  let [cx, cy, box, rot, vis] = HAND.frames[i];
  const [dx, dy] = correction(i);
  // A tap of the reference with no counterpart today: the hand stays at rest size through the press.
  for (const tap of TAPS.filter((x) => x.silent)) box = lerp(box, HAND.rest, ease(phase(t, tap.t - 0.35, tap.t - 0.2)) * (1 - ease(phase(t, tap.t + 0.45, tap.t + 0.6))));
  hand.style.width = `${box}px`;
  hand.style.transform = `translate(${cx + dx - box / 2}px, ${cy + dy - box / 2}px) rotate(${-rot}deg)`;
  hand.style.opacity = String(vis);
}

let reportScrollEnd = null;
function showScreen(t) {
  let k = 0;
  while (k + 1 < SCREENS.length && t >= SCREENS[k + 1][0]) k++;
  const [start, cur, kind, dur = PUSH_LEN] = SCREENS[k];
  const prev = k ? SCREENS[k - 1][1] : null;
  const changing = kind && t < start + (kind === "push" ? PUSH_LEN : dur);
  for (const [name, { f }] of Object.entries(frames)) {
    f.style.visibility = name === cur || (changing && name === prev) ? "visible" : "hidden";
    f.style.transform = "";
    f.style.opacity = "";
    f.style.zIndex = name === cur ? "2" : "1";
  }
  if (changing && kind === "push") {
    const p = pushAt(t, start);
    frames[cur].f.style.transform = `translateX(${(1 - p) * 390}px)`;
    frames[prev].f.style.transform = `translateX(${-p * 390}px)`;
  } else if (changing) frames[cur].f.style.opacity = String(ease(phase(t, start, start + dur)));
  return cur;
}

function typed(text, t, a, cps = 26) {
  const n = Math.floor(Math.max(0, t - a) * cps);
  return text.slice(0, n);
}

/* Conversation beside the phone. */
const CONV_START = [9.25, 11.25, 12.75, 14.25]; // typing starts; the speaker label shows faintly 0.5 s before
function conversation(t) {
  const box = $("#conv");
  if (!box.children.length) {
    tx.conversation.lines.forEach(([who]) => {
      const d = document.createElement("div");
      d.className = `line ${who}`;
      d.innerHTML = `<div class="who">${tx.conversation[who]}</div><div class="say"></div>`;
      box.append(d);
    });
  }
  const lines = [...box.children];
  if (!box.dataset.measured) {
    lines.forEach((l, i) => { const say = l.querySelector(".say"); say.textContent = tx.conversation.lines[i][1]; say.style.minHeight = `${say.offsetHeight}px`; });
    box.dataset.measured = "1";
  }
  const heights = lines.map((l) => l.offsetHeight);
  // The block stays centred on the stage; each new speaker label (faint first) grows it and it eases up.
  const gap = 56;
  const center = (k) => 540 - (heights.slice(0, k).reduce((x, h) => x + h, 0) + gap * Math.max(0, k - 1)) / 2;
  let top = center(1);
  CONV_START.forEach((a, k) => { if (k) top = lerp(top, center(k + 1), ease(phase(t, a - 0.5, a - 0.05))); });
  const out = phase(t, 15.9, 16.35);
  let y = top;
  lines.forEach((l, i) => {
    const a = CONV_START[i];
    l.querySelector(".say").textContent = typed(tx.conversation.lines[i][1], t, a);
    const label = phase(t, a - 0.5, a - 0.3), full = phase(t, a - 0.05, a + 0.1);
    l.style.opacity = String((0.3 * label + 0.7 * full) * (1 - out));
    l.style.transform = `translateY(${y}px)`;
    y += heights[i] + gap;
  });
  box.style.visibility = t > 8.6 && t < 16.4 ? "visible" : "hidden";
}

/* iOS camera with the document in front of it. */
// Pushed in as a white page at 18.67 s, the camera image fades in from white, and at 22.28 s the camera slides out to
// the right while the recording screen comes back from the left (all as in the reference).
const CAM_IN = 18.67, CAM_OUT = 22.28;
function cameraApp(t) {
  const cam = $("#cam");
  if (!cam.children.length) {
    cam.innerHTML = `<div class="ui"><div class="status"><span>9:41</span><span>▮▮▮ ◔ ▬</span></div><div class="title">${tx.camera}</div><div class="close">✕</div>
      <div class="view"><img src="${DOC_IMG}"></div>
      <div class="bar"><div class="side" style="left:40px">1×</div><div class="shutter"><i></i></div><div class="side" style="right:40px">ϟ</div></div></div>`;
  }
  const on = t >= CAM_IN && t < CAM_OUT + PUSH_LEN;
  cam.style.display = on ? "block" : "none";
  if (!on) return;
  const x = t < CAM_OUT ? (1 - pushAt(t, CAM_IN)) * 390 : pushAt(t, CAM_OUT) * 390;
  cam.style.transform = `translateX(${x}px)`;
  frames.recorder.f.style.transform = `translateX(${x - 390}px)`;
  $(".ui", cam).style.opacity = String(ease(phase(t, 19.6, 20.45)));
  $(".view img", cam).style.transform = `rotate(${-1.2 + 0.4 * Math.sin(t * 1.3)}deg) translate(${2 * Math.sin(t * 0.9)}px, ${2 * Math.cos(t * 1.1)}px)`;
}

/* Keyboard while typing the note. */
const LAYOUTS = { qwerty: ["qwertyuiop", "asdfghjkl", "zxcvbnm"], qwertz: ["qwertzuiop", "asdfghjkl", "yxcvbnm"] };
function keyboard(t) {
  const kbd = $("#kbd");
  if (!kbd.children.length) {
    const rows = LAYOUTS[tx.keyboard.layout];
    kbd.innerHTML =
      rows.map((r, i) => `<div class="row">${i === 2 ? '<div class="k wide">⇧</div>' : ""}${[...r].map((c) => `<div class="k" data-k="${c}">${c.toUpperCase()}</div>`).join("")}${i === 2 ? '<div class="k wide">⌫</div>' : ""}</div>`).join("") +
      `<div class="row"><div class="k wide">123</div><div class="k space" data-k=" ">${tx.keyboard.space}</div><div class="k ret">${tx.keyboard.return}</div></div>`;
  }
  const up = phase(t, 27.4, 27.75) * (1 - phase(t, 29.4, 29.7));
  kbd.style.transform = `translateY(${(1 - outEase(up)) * 100}%)`;
  // The key being pressed lights up while the note is typed.
  const text = typed(tx.note, t, NOTE_TYPING, NOTE_CPS);
  const last = text.slice(-1).toLowerCase();
  const fresh = t > NOTE_TYPING && ((t - NOTE_TYPING) * NOTE_CPS) % 1 < 0.45;
  kbd.querySelectorAll(".k").forEach((k) => k.classList.toggle("on", fresh && k.dataset.k === last));
}

/* The recording screen: photo card after the camera, note form with the keyboard, note card after saving. */
const NOTE_TYPING = 27.9, NOTE_CPS = 7;
function recorder(t) {
  const formOpen = ease(phase(t, 27.2, 27.45)) * (1 - ease(phase(t, 29.5, 29.75)));
  updateRecorder(frames.recorder, t, {
    elapsed: t - REC_START,
    photo: ease(phase(t, 23.05, 23.45)), // the photo card arrives once the camera has gone
    note: ease(phase(t, 29.55, 29.9)),
    form: formOpen,
    lift: ease(phase(t, 27.2, 27.6)) * (1 - ease(phase(t, 29.45, 29.85))),
    keyboardTop: 844 - 300,
    text: typed(tx.note, t, NOTE_TYPING, NOTE_CPS),
    focus: formOpen > 0.5,
  });
}

function screenDetails(name, t) {
  if (name === "recorder") recorder(t);
  if (name === "report") {
    const doc = frames.report.doc;
    doc.querySelectorAll("[data-section]").forEach((el) => {
      const i = +el.dataset.section;
      const p = outEase(phase(t, 37.3 + i * 0.32, 37.75 + i * 0.32));
      el.style.opacity = String(p);
      el.style.transform = `translateY(${(1 - p) * 14}px)`;
    });
    // Scroll through the sections until the last section's copy icon is where the reference tapped at the end.
    const win = frames.report.win;
    const end = reportScrollEnd ??= (() => {
      const tap = TAPS[TAPS.length - 1];
      const [z, , cy] = at60(CAM, tap.t);
      const screenY = (tipOf(at60(HAND.frames, tap.t))[1] - cy) / (BASE * z) + 440 - 18;
      const r = doc.querySelector(tap.sel).getBoundingClientRect();
      return Math.max(0, Math.min(doc.scrollingElement.scrollHeight - win.innerHeight, r.y + r.height / 2 + win.scrollY - screenY));
    })();
    // Scrolling snaps to whole pixels (a slow scroll would step); the fraction goes into a transform.
    const y = track([[41.4, 0], [44.2, Math.max(0, end)]], t);
    win.scrollTo(0, Math.floor(y));
    doc.body.style.transform = `translateY(${Math.floor(y) - y}px)`;
  }
}

/* Logo: the eight tuning forks of the brand mark (from the brand's icon sheet) spin in as a blurred ring, turn outwards,
 * then the mark rises and shrinks while the word mark arrives below it; all fades. Measured frame by frame in the
 * reference (tools/track-logo.py, tools/track-word.py) and replayed at 60 fps. */
const LOGO = await (await fetch("../tracks/logo.json")).json();
async function buildLogo() {
  const markSvg = await (await fetch("../assets/logo-mark.svg")).text();
  const kit = await (await fetch("../../../assets/brand/logo.svg")).text();
  const word = [...kit.matchAll(/<path[^>]*d="([^"]+)"/g)].map((m) => m[1]).filter((d) => parseFloat(d.slice(1)) >= 33);
  $("#logo").innerHTML = markSvg.replace("<svg", '<svg id="mark"') + `<svg id="word"><g fill="#44597c">${word.map((d) => `<path d="${d}"/>`).join("")}</g></svg>`;
  const bb = $("#word g").getBBox();
  $("#word").setAttribute("viewBox", `${bb.x} ${bb.y} ${bb.width} ${bb.height}`);
  $("#word").dataset.aspect = String(bb.height / bb.width);
}
/** Blur beyond the softness every measured frame has (the reference's own anti-aliasing). */
const extraBlur = (sigma, rest) => Math.sqrt(Math.max(0, sigma * sigma - rest * rest));
function logo(t) {
  const i = Math.round((t - LOGO.t0) * 60);
  const m = LOGO.mark[i], w = LOGO.word[i];
  $("#logo").style.visibility = m || w ? "visible" : "hidden";
  const mark = $("#mark"), word = $("#word");
  mark.style.display = m ? "block" : "none";
  if (m) {
    const [cx, cy, u, R, phi, theta, sigma, a] = m;
    const half = 66.1 * u;
    Object.assign(mark.style, { left: `${cx - half}px`, top: `${cy - half}px`, width: `${2 * half}px`, height: `${2 * half}px`, opacity: String(a), filter: `blur(${extraBlur(sigma, LOGO.restBlur.mark)}px)` });
    mark.querySelectorAll(".fork").forEach((g) => {
      const b = (+g.dataset.ray * Math.PI) / 4, push = R - LOGO.pivot;
      const px = LOGO.pivot * Math.sin(b), py = -LOGO.pivot * Math.cos(b);
      g.setAttribute("transform", `rotate(${phi}) translate(${push * Math.sin(b)} ${-push * Math.cos(b)}) rotate(${theta} ${px} ${py})`);
    });
  }
  word.style.display = w ? "block" : "none";
  if (w) {
    const [cx, cy, width, sigma, a] = w;
    const h = width * +word.dataset.aspect;
    Object.assign(word.style, { left: `${cx - width / 2}px`, top: `${cy - h / 2}px`, width: `${width}px`, height: `${h}px`, opacity: String(a), filter: `blur(${extraBlur(sigma, LOGO.restBlur.word)}px)` });
  }
}

/* ---------- Boot ---------- */
for (const name of SNAP) await loadScreen(name);
frames.recorder = await buildRecorder($("#screens"), tx.recorder, tx.note, DOC_IMG, new URL("../.cache/ui/", location.href).href);
dress();
await buildLogo();
await document.fonts.ready;

function scene(t) {
  $("#screen").scrollTop = 0;
  $("#stage").scrollTop = 0;
  phoneTransform(t);
  const cur = showScreen(t);
  screenDetails(cur, t);
  if (t > 27.1 && t < 29.8) keyboard(t);
  else $("#kbd").style.transform = "translateY(100%)";
  cameraApp(t);
  conversation(t);
}
/** Every tapped button gives way under the finger: it shrinks a little (more for small ones) and darkens. */
function pressEffects(t) {
  for (const tap of TAPS.filter((x) => !x.silent)) {
    const el = tap.cam ? $("#cam .shutter") : [...frames[tap.screen].doc.querySelectorAll(tap.sel)].find((e) => e.getBoundingClientRect().width > 0);
    const p = Math.max(0, 1 - Math.abs(t - tap.t) / 0.15);
    el.style.transform = p ? `scale(${1 - p * clamp(8 / el.offsetWidth, 0.03, 0.12)})` : "";
    el.style.filter = p ? `brightness(${1 - 0.08 * p})` : "";
  }
}

measureReframe();
measureTaps();
window.render = (t) => {
  scene(t);
  pressEffects(t);
  handAt(t);
  logo(t);
};
window.DURATION = DURATION;
window.render(0);
window.ready = true;
