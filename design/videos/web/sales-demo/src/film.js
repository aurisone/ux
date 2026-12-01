// Sales demo film: a pure function of time. render(t) sets every element for second t, so the renderer can capture
// frame by frame (60 fps) and every language gets the same timing. Timeline after the reference "Sales demo 1080p EN".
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
const SNAP = ["home-empty", "visit-empty", "rec", "rec-photo", "rec-photo-noteform", "rec-photo-note", "stopped", "report"];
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

async function loadScreen(name) {
  const s = await (await fetch(`../.cache/ui/${tx.uiLang}/${name}.json`)).json();
  const f = document.createElement("iframe");
  f.srcdoc = `<!doctype html><html class="${s.htmlClass}" lang="${s.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=390"><base href="${new URL("../.cache/ui/", location.href)}"><link rel="stylesheet" href="app.css"><style>::-webkit-scrollbar{display:none}*{scrollbar-width:none;caret-color:transparent}html,body{overflow:hidden}</style></head><body class="${s.bodyClass}">${s.html}</body></html>`;
  $("#screens").append(f);
  await new Promise((r) => (f.onload = r));
  const doc = f.contentDocument;
  await doc.fonts.ready;
  swapTexts(doc);
  frames[name] = { f, doc, win: f.contentWindow };
}

const DOC_IMG = new URL(`../.cache/doc-${LANG}.png`, location.href).href;

/** Data the app showed during capture replaced by the model case. */
function dress() {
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
  // Photo card caption: the app first writes "Photo", then the document's title once it has read it.
  for (const name of ["rec-photo", "rec-photo-noteform", "rec-photo-note", "stopped"]) {
    const card = frames[name].doc.querySelector('[data-testid="attachment-gallery-kebab-menu"]')?.closest('[data-slot="card"]');
    const cap = card && [...card.querySelectorAll("i, div")].reverse().find((e) => !e.children.length && e.textContent.trim());
    if (cap) {
      cap.dataset.caption = "1";
      if (name !== "rec-photo") { const div = document.createElement("div"); div.textContent = tx.photoTitle; cap.replaceWith(div); div.dataset.caption = "1"; }
    }
  }
  // Recording card after stop: final length and our summary.
  const st = frames.stopped.doc;
  const recCard = st.querySelector('[data-testid="recording-kebab-menu"]')?.closest('[data-slot="card"]');
  if (recCard) {
    const leaves = [...recCard.querySelectorAll("*")].filter((e) => !e.children.length && e.textContent.trim());
    leaves.find((e) => /^\d\d:\d\d:\d\d$/.test(e.textContent.trim())).textContent = fmt(STOP - REC_START);
    const summary = leaves.find((e) => e.textContent.trim().length > 40 && !/deleted|smaz|vymaz|odstra/i.test(e.textContent));
    if (summary) { summary.dataset.summary = "1"; summary.textContent = tx.recordingSummary; }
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
  tx.report.forEach((sec, i) => {
    for (const block of run) {
      const el = block.cloneNode(true);
      el.querySelectorAll('[data-slot="button-group"]').forEach((g) => g.remove()); // the demo account's saved preset
      const w = el.ownerDocument.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) if (n.textContent.trim() === firstTitle) n.textContent = sec.title;
      const editor = el.matches('[data-testid^="markdown-editor-"]') ? el : el.querySelector('[data-testid^="markdown-editor-"]');
      if (editor) { editor.innerHTML = sec.html; editor.querySelectorAll("p").forEach((p) => (p.style.margin = "0 0 6px")); }
      el.dataset.section = String(i);
      holder.append(el);
    }
  });
  swapTexts(rd);
}

/* ---------- Timeline (seconds) ---------- */
const REC_START = 6.3;
const STOP = 32.45;
const fmt = (s) => `00:00:${String(Math.max(0, Math.floor(s))).padStart(2, "0")}`;

const SCREENS = [
  [0, "home-empty"],
  [3.0, "visit-empty"],
  [6.3, "rec"],
  [22.4, "rec-photo"],
  [26.9, "rec-photo-noteform"],
  [29.75, "rec-photo-note"],
  [32.6, "stopped"],
  [36.45, "report"],
];
const PUSH = [[3.0, 0.32], [36.45, 0.32]]; // screens that slide in from the right

// Camera: [t, [zoom, centre x, centre y]] of the phone on the 1920x1080 stage.
const CAMERA = [
  [0.0, [1.9, 960, 1500]], [0.75, [1.9, 960, 120]],
  [6.2, [1.9, 960, 120]], [6.8, [1, 960, 540]],
  [8.6, [1, 960, 540]], [9.3, [1, 1286, 540]],
  [15.8, [1, 1286, 540]], [16.7, [1.9, 960, 120]],
  [17.6, [1.9, 960, 120]], [18.3, [1, 960, 540]],
  [23.5, [1, 960, 540]], [24.3, [2, 960, 274]],
  [25.2, [2, 960, 274]], [26.0, [2, 960, -230]],
  [26.2, [2, 960, -230]], [26.8, [1, 960, 540]],
  [38.6, [1, 960, 540]], [39.4, [2.2, 960, 760]],
  [42.9, [2.2, 960, 760]], [43.7, [1, 960, 540]],
];
const BASE = 990 / 880; // phone height on stage at zoom 1

// Hand: [t, target] where target is a [stage x, y] point or { screen, sel } (an element in a snapshot).
const HAND = [
  [0.0, [1180, 1250]], [0.9, [1180, 1250]],
  [1.6, { screen: "home-empty", sel: '[data-testid="new-visit-mobile-button"], [data-testid="new-visit"]' }],
  [3.3, { screen: "visit-empty", sel: '[data-testid="start-recording"]' }],
  [6.0, { screen: "visit-empty", sel: '[data-testid="start-recording"]' }],
  [7.0, [1430, 900]], [15.6, [1690, 900]],
  [16.8, { screen: "rec", sel: '[data-testid="add-attachment"]' }],
  [18.2, [1230, 1180]], [20.8, [1230, 1180]],
  [21.5, { cam: "shutter" }], [22.6, { cam: "shutter" }],
  [23.4, [1300, 820]], [25.6, [1300, 820]],
  [26.0, { screen: "rec-photo", sel: '[data-testid="add-note-button"]' }],
  [26.7, [1300, 470]], [29.2, [1300, 470]],
  [29.55, { screen: "rec-photo-noteform", sel: '[data-testid="inline-textarea-submit"]' }],
  [30.4, [1300, 300]], [31.4, [1300, 300]],
  [32.2, { screen: "rec-photo-note", sel: '[data-testid="stop-recording-top"]' }],
  [33.4, [1260, 560]], [35.4, [1260, 560]],
  [36.1, { screen: "stopped", sel: '[data-testid="report-tab"]' }],
  [37.2, [1250, 960]], [39.0, [1250, 960]],
  [40.0, [1080, 700]], [42.8, [1100, 640]],
  [43.8, [1300, 600]], [44.4, [1300, 600]],
  [45.0, { screen: "report", sel: '[data-testid="report-export-primary"]' }],
];
const TAPS = [2.25, 5.85, 17.3, 21.7, 26.05, 29.6, 32.3, 36.25, 45.05];

/* ---------- Pieces ---------- */
const phone = $("#phone");
const hand = $("#hand");
let cameraNow = [1, 960, 540];

function phoneTransform(t) {
  const [z, cx, cy] = track(CAMERA, t);
  cameraNow = [z, cx, cy];
  const s = BASE * z;
  phone.style.transform = `translate(${cx - 213 * s}px, ${cy - 440 * s}px) scale(${s})`;
  phone.style.opacity = String(1 - phase(t, 45.6, 46.1));
}

/** Stage point of a screen-space point (390x844 CSS px). */
function toStage(x, y) {
  const [z, cx, cy] = cameraNow;
  const s = BASE * z;
  return [cx + (18 + x - 213) * s, cy + (18 + y - 440) * s];
}

function targetPoint(target) {
  if (Array.isArray(target)) return target;
  if (target.cam) { const r = $("#cam .shutter").getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }
  const fr = frames[target.screen];
  const el = [...fr.doc.querySelectorAll(target.sel)].find((e) => e.getBoundingClientRect().width > 0);
  if (!el) throw new Error(`hand target not found: ${target.screen} ${target.sel}`);
  const r = el.getBoundingClientRect();
  return toStage(r.x + r.width / 2, r.y + r.height / 2);
}

function handAt(t) {
  let i = HAND.findIndex(([k]) => k > t);
  if (i === -1) i = HAND.length;
  const a = HAND[Math.max(0, i - 1)], b = HAND[Math.min(HAND.length - 1, i)];
  const pa = targetPoint(a[1]), pb = targetPoint(b[1]);
  const p = a === b ? 1 : ease(phase(t, a[0], b[0]));
  const [x, y] = [lerp(pa[0], pb[0], p), lerp(pa[1], pb[1], p)];
  const tap = TAPS.reduce((m, k) => Math.max(m, 1 - Math.abs(t - k) / 0.14), 0);
  // The fingertip (30 % / 10 % of the image) is the hot spot.
  hand.style.transform = `translate(${x - 132 * 0.3}px, ${y - 132 * 0.1}px) scale(${1 - 0.12 * clamp(tap)})`;
  hand.style.opacity = String(phase(t, 0.6, 1.0) * (1 - phase(t, 45.6, 46.0)));
}

function showScreen(t) {
  let cur = SCREENS[0][1], prev = null, start = 0;
  for (const [k, name] of SCREENS) if (t >= k) { prev = cur; cur = name; start = k; }
  const push = PUSH.find(([k]) => k === start);
  for (const [name, { f }] of Object.entries(frames)) {
    const visible = name === cur || (push && name === prev && t < start + push[1]);
    f.style.visibility = visible ? "visible" : "hidden";
    f.style.transform = "";
    f.style.zIndex = name === cur ? "2" : "1";
  }
  if (push && t < start + push[1]) {
    const p = outEase(phase(t, start, start + push[1]));
    frames[cur].f.style.transform = `translateX(${(1 - p) * 390}px)`;
    if (prev) frames[prev].f.style.transform = `translateX(${-p * 120}px)`;
  }
  return cur;
}

function liveRecording(name, t) {
  const fr = frames[name];
  if (!fr) return;
  const timer = [...fr.doc.querySelectorAll("*")].find((e) => !e.children.length && /^\d\d:\d\d:\d\d$/.test(e.textContent.trim()) && e.closest("header"));
  if (timer) timer.textContent = fmt(t - REC_START);
  const c = fr.doc.querySelector('[data-testid="recording-visualizer"]');
  if (c) {
    const g = c.getContext("2d");
    g.clearRect(0, 0, c.width, c.height);
    g.fillStyle = "#e5484d";
    const n = 40, w = c.width / n;
    for (let i = 0; i < n; i++) {
      const env = Math.exp(-Math.pow((i - n / 2) / (n / 4.5), 2));
      const v = 0.12 + env * 0.88 * Math.abs(Math.sin(t * 7.3 + i * 1.7) * Math.sin(t * 3.1 + i * 0.6));
      const h = Math.max(4, v * c.height * 0.9);
      g.fillRect(i * w + w * 0.3, (c.height - h) / 2, w * 0.4, h);
    }
  }
}

function typed(text, t, a, cps = 26) {
  const n = Math.floor(Math.max(0, t - a) * cps);
  return text.slice(0, n);
}

/* Conversation beside the phone. */
const CONV_START = [9.4, 10.9, 12.6, 14.0];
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
  const gap = 56;
  if (!box.dataset.measured) {
    lines.forEach((l, i) => { const say = l.querySelector(".say"); say.textContent = tx.conversation.lines[i][1]; say.style.minHeight = `${say.offsetHeight}px`; });
    box.dataset.measured = "1";
  }
  const heights = lines.map((l) => l.offsetHeight);
  const shift = phase(t, 13.9, 14.4); // the first line leaves when the fourth arrives
  let y = 120 - outEase(shift) * (heights[0] + gap);
  lines.forEach((l, i) => {
    const a = CONV_START[i];
    l.querySelector(".say").textContent = typed(tx.conversation.lines[i][1], t, a + 0.25);
    const appear = phase(t, a - 0.35, a);
    const leave = i === 0 ? outEase(shift) : 0;
    l.style.opacity = String((appear < 1 ? 0.3 * appear : 1) * (1 - leave) * (1 - phase(t, 15.4, 15.9)));
    l.style.transform = `translateY(${y + 18 * (1 - outEase(appear)) - 30 * outEase(phase(t, 15.4, 15.9))}px)`;
    y += heights[i] + gap;
  });
  box.style.visibility = t > 8.8 && t < 16 ? "visible" : "hidden";
}

/* iOS camera with the document in front of it. */
function cameraApp(t) {
  const cam = $("#cam");
  if (!cam.children.length) {
    cam.innerHTML = `<div class="status"><span>9:41</span><span>▮▮▮ ◔ ▬</span></div><div class="title">${tx.camera}</div><div class="close">✕</div>
      <div class="view"><img src="${DOC_IMG}"></div>
      <div class="bar"><div class="side" style="left:40px">1×</div><div class="shutter"><i></i></div><div class="side" style="right:40px">ϟ</div></div>`;
  }
  const on = t >= 18.6 && t < 22.4;
  cam.style.display = on ? "block" : "none";
  cam.style.opacity = String(phase(t, 18.6, 18.95));
  $(".view img", cam).style.transform = `rotate(${-1.2 + 0.4 * Math.sin(t * 1.3)}deg) translate(${2 * Math.sin(t * 0.9)}px, ${2 * Math.cos(t * 1.1)}px)`;
  $("#flash").style.opacity = String(Math.max(phase(t, 18.4, 18.6) * (1 - phase(t, 18.6, 18.9)), t > 21.7 ? 1 - phase(t, 21.7, 22.2) : 0));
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
  const up = phase(t, 27.0, 27.35) * (1 - phase(t, 29.7, 30.0));
  kbd.style.transform = `translateY(${(1 - outEase(up)) * 100}%)`;
  // Typing the note; the key being pressed lights up.
  const ta = frames["rec-photo-noteform"].doc.querySelector("textarea");
  const text = typed(tx.note, t, 27.8, 6);
  ta.value = text;
  ta.textContent = text;
  const last = text.slice(-1).toLowerCase();
  const fresh = t > 27.8 && ((t - 27.8) * 6) % 1 < 0.45;
  kbd.querySelectorAll(".k").forEach((k) => k.classList.toggle("on", fresh && k.dataset.k === last));
}

function screenDetails(name, t) {
  if (["rec", "rec-photo", "rec-photo-noteform", "rec-photo-note"].includes(name)) liveRecording(name, t);
  if (name === "rec-photo") {
    const cap = frames["rec-photo"].doc.querySelector("[data-caption]");
    // "Photo" until Auris has read the document, then its title types in.
    if (cap) {
      if (t < 23.9) { cap.textContent = cap.dataset.label ?? (cap.dataset.label = cap.textContent); cap.style.fontStyle = "italic"; }
      else { cap.textContent = typed(tx.photoTitle, t, 23.9, 30); cap.style.fontStyle = "normal"; }
    }
  }
  if (name === "stopped") {
    const sd = frames.stopped.doc;
    const card = sd.querySelector('[data-testid="recording-kebab-menu"]')?.closest('[data-slot="card"]');
    // Scroll only inside the snapshot (scrollIntoView would also scroll the film page around the phone).
    if (card && !card.dataset.scrolled) { card.dataset.scrolled = "1"; frames.stopped.win.scrollTo(0, card.getBoundingClientRect().top + frames.stopped.win.scrollY - 300); }
    const s = sd.querySelector("[data-summary]");
    if (s) s.textContent = typed(tx.recordingSummary, t, 33.1, 34);
  }
  if (name === "report") {
    const doc = frames.report.doc;
    doc.querySelectorAll("[data-section]").forEach((el) => {
      const i = +el.dataset.section;
      const p = outEase(phase(t, 36.8 + i * 0.32, 37.25 + i * 0.32));
      el.style.opacity = String(p);
      el.style.transform = `translateY(${(1 - p) * 14}px)`;
    });
    // Scroll through the sections, ending with the last one in view (not the feedback form below).
    const win = frames.report.win;
    const secs = doc.querySelectorAll("[data-section]");
    const last = secs[secs.length - 1];
    const end = last.getBoundingClientRect().bottom + win.scrollY - 700;
    win.scrollTo(0, track([[40.0, 0], [42.9, Math.max(0, end)]], t));
  }
}

/* Logo: the asterisk assembles, rises, the word mark arrives below it, all fades. */
async function buildLogo() {
  const svg = await (await fetch("../../../assets/brand/logo.svg")).text();
  const paths = [...svg.matchAll(/<path[^>]*d="([^"]+)"/g)].map((m) => m[1]);
  const isMark = (d) => parseFloat(d.slice(1)) < 33;
  const NAVY = "#45587a";
  const mark = paths.filter(isMark), word = paths.filter((d) => !isMark(d));
  $("#logo").innerHTML =
    `<svg id="mark" viewBox="0 0 32 32" width="400" height="400">${mark.map((d, i) => `<path d="${d}" fill="${NAVY}" data-ray="${Math.floor(i / 3)}"/>`).join("")}</svg>` +
    `<svg id="word" viewBox="40 0 110 32" width="1000" height="291">${word.map((d) => `<path d="${d}" fill="${NAVY}"/>`).join("")}</svg>`;
}
function logo(t) {
  const mark = $("#mark"), word = $("#word");
  const on = t > 46.2;
  $("#logo").style.visibility = on ? "visible" : "hidden";
  if (!on) return;
  const a = outEase(phase(t, 46.4, 47.3)); // rays fly in and settle
  mark.querySelectorAll("path").forEach((p) => {
    const r = +p.dataset.ray, ang = (r / 8) * Math.PI * 2;
    p.style.transformOrigin = "16px 16px";
    p.style.transform = `translate(${Math.cos(ang) * 10 * (1 - a)}px, ${Math.sin(ang) * 10 * (1 - a)}px) rotate(${(1 - a) * 40}deg)`;
    p.style.opacity = String(clamp(a * 1.6));
  });
  const shrink = ease(phase(t, 47.4, 48.6));
  const size = lerp(400, 230, shrink);
  const spin = (1 - a) * -60 + shrink * 20;
  Object.assign(mark.style, { width: `${size}px`, height: `${size}px`, left: `${960 - size / 2}px`, top: `${lerp(340, 190, shrink)}px`, transform: `rotate(${spin}deg)` });
  const w = outEase(phase(t, 48.5, 49.2));
  Object.assign(word.style, { left: `${960 - 500}px`, top: `${lerp(560, 500, w)}px`, opacity: String(w) });
  $("#logo").style.opacity = String(1 - phase(t, 49.35, 49.95));
}

/* ---------- Boot ---------- */
for (const name of SNAP) await loadScreen(name);
dress();
await buildLogo();
await document.fonts.ready;

window.render = (t) => {
  $("#screen").scrollTop = 0;
  $("#stage").scrollTop = 0;
  phoneTransform(t);
  const cur = showScreen(t);
  screenDetails(cur, t);
  if (cur === "rec-photo-noteform" || (t > 26.9 && t < 30.1)) keyboard(t);
  else $("#kbd").style.transform = "translateY(100%)";
  cameraApp(t);
  conversation(t);
  handAt(t);
  logo(t);
};
window.DURATION = 50;
window.render(0);
window.ready = true;
