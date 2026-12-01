// The recording screen of the new design (not in the app yet), in the app's light theme: centred; the photo and the note appear as
// cards under the waveform. Its own page, so the film handles it like the app snapshots (pushes, tap targets).
// Sizes in CSS px from the design at 390 px width.

const ICON = {
  note: '<path d="M16 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V8Z"/><path d="M15 3v4a2 2 0 0 0 2 2h4"/>',
  clip: '<path d="m16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551"/>',
  sparkles: '<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/><path d="M20 3v4"/><path d="M22 5h-4"/><circle cx="4" cy="19" r="1.5"/>',
};
const icon = (name, size) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICON[name]}</svg>`;
const BARS = 26;

const CSS = `
html, body { margin: 0; height: 100%; overflow: hidden; background: #faf7f5; font-family: "Geist Variable", Geist, sans-serif; color: #020617; -webkit-font-smoothing: antialiased; }
#col { position: absolute; left: 25px; right: 25px; top: 0; display: flex; flex-direction: column; align-items: stretch; }
.status { height: 12px; display: flex; align-items: center; justify-content: center; gap: 12px; color: #e5484d; font-size: 15px; font-weight: 500; letter-spacing: .12em; }
.status i { width: 11px; height: 11px; border-radius: 50%; background: #e5484d; }
.timer { margin-top: 28px; height: 24px; display: flex; align-items: center; justify-content: center; color: #e5484d; font-size: 34px; font-weight: 300; font-variant-numeric: tabular-nums; letter-spacing: .01em; }
.wave { margin-top: 31px; height: 25px; display: flex; align-items: center; justify-content: center; gap: 3.2px; }
.wave b { width: 2.7px; border-radius: 2px; background: #e5484d; }
.slot { overflow: hidden; height: 0; opacity: 0; }
.slot > div { margin-top: 12px; }
.slot.first > div { margin-top: 28px; }
.card { background: #fff; border: 1px solid #e4eaf1; border-radius: 16px; box-sizing: border-box; }
.photo { height: 124px; overflow: hidden; }
.photo img { width: 100%; height: 100%; object-fit: cover; object-position: 50% 8%; display: block; }
.note { height: 50px; display: flex; align-items: center; gap: 10px; padding: 0 16px; font-size: 16px; }
.note svg { color: #74839a; flex: none; }
.pills { margin-top: 28px; display: flex; gap: 10px; }
.pill { flex: 1; height: 44px; border-radius: 22px; background: #e8eefc; color: #384d70; display: flex; align-items: center; justify-content: center; gap: 10px; font-size: 16px; font-weight: 500; }
.slot[data-slot="form"] > div { margin-top: 20px; }
.ta { height: 95px; box-sizing: border-box; border: 1.5px solid #384d70; border-radius: 24px; background: #fff; padding: 14px 18px; font-size: 15.5px; line-height: 22px; position: relative; }
.ta .ph { color: #74839a; }
.ta .txt { color: #020617; font-size: 16px; }
.ta .caret { display: inline-block; width: 1.5px; height: 20px; vertical-align: -4px; margin-left: 1px; background: #384d70; }
.row { display: flex; gap: 10px; margin-top: 14px !important; }
.cancel, .add { height: 46px; border-radius: 23px; display: flex; align-items: center; justify-content: center; font-size: 16px; font-weight: 500; box-sizing: border-box; }
.cancel { width: 80px; border: 1.5px solid #c9d2e0; background: #fff; color: #384d70; }
.add { flex: 1; background: #e4eaf1; color: #74839a; }
.add.on { background: #384d70; color: #fbfcfe; }
.gen { margin-top: 24px; height: 54px; border-radius: 27px; background: #384d70; color: #fbfcfe; display: flex; align-items: center; justify-content: center; gap: 12px; font-size: 18px; font-weight: 500; }
.stop { margin-top: 10px; height: 56px; border-radius: 28px; border: 1.5px solid #c9d2e0; background: #fff; color: #384d70; box-sizing: border-box; display: flex; align-items: center; justify-content: center; gap: 14px; font-size: 18px; font-weight: 500; }
.stop i { width: 10px; height: 10px; border-radius: 2.5px; background: #384d70; }
`;

export async function buildRecorder(parent, r, note, docImg, base) {
  const f = document.createElement("iframe");
  f.srcdoc = `<!doctype html><html><head><meta charset="utf-8"><base href="${base}"><link rel="stylesheet" href="app.css"><style>${CSS}</style></head><body>
<div id="col">
  <div class="status"><i></i><span>${r.listening}</span></div>
  <div class="timer">00:00</div>
  <div class="wave">${"<b></b>".repeat(BARS)}</div>
  <div class="slot first" data-slot="photo"><div class="card photo"><img src="${docImg}"></div></div>
  <div class="slot" data-slot="note"><div class="card note">${icon("note", 18)}<span>${note}</span></div></div>
  <div class="pills"><div class="pill" data-rec="note">${icon("note", 20)}${r.note}</div><div class="pill" data-rec="attach">${icon("clip", 20)}${r.attach}</div></div>
  <div class="slot" data-slot="form"><div class="form-in">
    <div class="ta"><span class="txt"></span><i class="caret"></i><span class="ph">${r.placeholder}</span></div>
    <div class="row"><div class="cancel">${r.cancel}</div><div class="add" data-rec="add">${r.add}</div></div>
  </div></div>
  <div class="gen" data-rec="generate">${icon("sparkles", 20)}${r.generate}</div>
  <div class="stop"><i></i>${r.stop}</div>
</div></body></html>`;
  parent.append(f);
  await new Promise((res) => (f.onload = res));
  await f.contentDocument.fonts.ready;
  const doc = f.contentDocument;
  // Natural heights of the slots (they open from 0).
  doc.querySelectorAll(".slot").forEach((s) => { s.style.height = "auto"; s.dataset.full = String(s.offsetHeight); s.style.height = "0px"; });
  return { f, doc, win: f.contentWindow };
}

/**
 * State of the recording screen at second t.
 * s: { elapsed (s), photo, note, form (0..1 each, how far open), lift (0..1, the column rising above the keyboard),
 * keyboardTop (px), text (typed so far), focus, press: { [data-rec]: 0..1 } }
 */
export function updateRecorder({ doc }, t, s) {
  const $ = (q) => doc.querySelector(q);
  const sec = Math.max(0, Math.floor(s.elapsed));
  $(".timer").textContent = `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
  doc.querySelectorAll(".wave b").forEach((b, i) => {
    const env = 0.35 + 0.65 * Math.exp(-Math.pow((i - BARS / 2) / (BARS / 3), 2));
    const v = 0.25 + 0.75 * Math.abs(Math.sin(t * 6.1 + i * 1.9) * Math.sin(t * 2.7 + i * 0.7));
    b.style.height = `${Math.max(4, 25 * env * v)}px`;
  });
  for (const [name, p] of [["photo", s.photo], ["note", s.note], ["form", s.form]]) {
    const slot = $(`[data-slot="${name}"]`);
    slot.style.height = `${+slot.dataset.full * p}px`;
    slot.style.opacity = String(name === "form" ? p : Math.max(0, p * 1.4 - 0.4));
  }
  $(".ta .txt").textContent = s.text;
  $(".ta .ph").style.display = s.text ? "none" : "inline";
  $(".ta .caret").style.visibility = s.focus && (t * 2) % 2 < 1.2 ? "visible" : "hidden";
  $(".add").classList.toggle("on", !!s.text);
  for (const el of doc.querySelectorAll("[data-rec]")) {
    const p = s.press[el.dataset.rec] ?? 0;
    el.style.transform = p ? `scale(${1 - 0.03 * p})` : "";
    el.style.filter = p ? `brightness(${1 - 0.08 * p})` : "";
  }
  // The column stays centred on the screen; with the form open it rises so the form ends above the keyboard.
  const col = $("#col");
  const h = col.offsetHeight;
  const centred = (844 - h) / 2;
  const row = $(".row");
  const formBottom = row.offsetTop + row.offsetHeight;
  const aboveKeyboard = s.keyboardTop - 14 - formBottom;
  col.style.transform = `translateY(${centred + (Math.min(centred, aboveKeyboard) - centred) * s.lift}px)`;
}
