import React, { useState, useEffect, useLayoutEffect, useRef, useMemo } from "react";
import {
  Mic, Search, Plus, X, MoreVertical, Copy, Check, Star,
  ChevronDown, ChevronRight, HelpCircle, Mail, Pencil, Trash2,
  StickyNote, FileImage, Sparkles, FileText, Download, Play, Pause,
  Stethoscope, ShieldCheck, ClipboardCheck, CalendarClock, Repeat,
  UserPlus, MessageCircle, Syringe, LayoutTemplate, Plug, KeyRound,
  Paperclip, ChevronLeft, ChevronUp, History, Menu, Camera, ClipboardList, ArrowUp, Square
} from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Konstanty a helpery                                                */
/* ------------------------------------------------------------------ */

const ALL_VISIT_TYPES = [
  "Ambulantní zpráva",
  "Preventivní prohlídka",
  "Posudková zpráva",
  "Dispenzarizace",
  "Kontrolní vyšetření",
  "Vstupní vyšetření",
  "Konzultace",
  "Očkování",
  "Výpis z dokumentace",
];

const uid = () => Math.random().toString(36).slice(2, 10);
const pad = (n) => String(n).padStart(2, "0");
const fmtDur = (s) => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
const vstupyWord = (n) => (n === 1 ? "vstup" : n < 5 ? "vstupy" : "vstupů");
const inputSig = (i) => i.id + ":" + (i.rev || 0);
const nowLabel = () => {
  const d = new Date();
  return `Dnes · ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const MOCK_PATIENT_NAMES = ["Havlíčková", "Konečný", "Šimková", "Beránek", "Urbanová"];

const newConcept = () => ({
  id: uid(),
  isDraft: true,
  name: "Nová návštěva",
  time: "Dnes",
  visitType: "Ambulantní zpráva",
  inputs: [],
  versions: [],
  lastGeneratedInputIds: [],
});
const initialConcept = newConcept();

const MOCK_TRANSCRIPT = [
  { who: "Lékař", text: "Dobrý den, posaďte se. Co vás dnes přivádí?" },
  { who: "Pacient", text: "Dobrý den, pane doktore. Cítím se dobře, přišel jsem jen na kontrolu." },
  { who: "Lékař", text: "Výborně. Nějaké bolesti, dušnost nebo potíže se spánkem?" },
  { who: "Pacient", text: "Ne, nic takového. Spím dobře a chuť k jídlu mám normální." },
  { who: "Lékař", text: "Změřím vám tlak… 120 na 80, to je v pořádku. Léky užíváte pravidelně?" },
  { who: "Pacient", text: "Ano, každé ráno, jak jsme se domluvili." },
  { who: "Lékař", text: "Skvěle. Uvidíme se tedy za půl roku, při obtížích samozřejmě dříve." },
];

const TYPE_ICONS = {
  "Ambulantní zpráva": Stethoscope,
  "Preventivní prohlídka": ShieldCheck,
  "Posudková zpráva": ClipboardCheck,
  "Dispenzarizace": CalendarClock,
  "Kontrolní vyšetření": Repeat,
  "Vstupní vyšetření": UserPlus,
  "Konzultace": MessageCircle,
  "Očkování": Syringe,
  "Výpis z dokumentace": FileText,
};

function TypeIcon({ type, size = 14 }) {
  const Ic = TYPE_ICONS[type] || FileText;
  return <Ic size={size} />;
}

const TYPE_DESCRIPTIONS = {
  "Ambulantní zpráva":
    "Strukturovaný záznam z ambulantní návštěvy pacienta ve formátu: Anamnéza | Subj. | Obj. | Závěr | Th.+Dop.",
  "Preventivní prohlídka":
    "Záznam preventivní prohlídky ve formátu: Anamnéza | Obj. | Provedená vyšetření | Závěr | Doporučení.",
  "Posudková zpráva":
    "Lékařský posudek pro úřední a pojistné účely ve formátu: Anamnéza | Obj. | Posouzení | Posudkový závěr.",
  "Dispenzarizace":
    "Záznam z dispenzární kontroly sledovaného pacienta: Průběh od minulé kontroly | Subj. | Obj. | Závěr | Termín další kontroly.",
  "Kontrolní vyšetření":
    "Krátký záznam z kontrolního vyšetření: Subj. | Obj. | Závěr | Th.+Dop.",
  "Vstupní vyšetření":
    "Komplexní vstupní vyšetření nového pacienta: OA | RA | FA | AA | PSA | Subj. | Obj. | Závěr.",
  "Konzultace":
    "Záznam z konzultace bez fyzikálního vyšetření: Důvod konzultace | Shrnutí | Doporučení.",
  "Očkování":
    "Záznam o provedeném očkování: Vakcína | Šarže | Místo aplikace | Reakce | Termín další dávky.",
  "Výpis z dokumentace":
    "Strukturovaný výpis ze zdravotnické dokumentace pacienta určený pro externí použití.",
};

function useIsMobile() {
  const [m, setM] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(max-width: 768px)").matches
  );
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const fn = (e) => setM(e.matches);
    if (mq.addEventListener) mq.addEventListener("change", fn);
    else mq.addListener(fn);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener("change", fn);
      else mq.removeListener(fn);
    };
  }, []);
  return m;
}

function Tip({ text, children }) {
  return (
    <span className="tip">
      {children}
      <span className="tip-bubble" role="tooltip">
        {text}
      </span>
    </span>
  );
}

/* Greedy fit: kolik posledních typů se vejde na jeden řádek chipů.
   Odhad šířky chipu = fixní část (radio + ikona + paddingy) + ~6,7 px/znak. */
const CHIP_ROW_BUDGET = 660;
function fitChips(order) {
  const out = [];
  let acc = 0;
  for (const t of order) {
    const w = 74 + Math.round(t.length * 6.7) + 8;
    if (acc + w > CHIP_ROW_BUDGET) break;
    acc += w;
    out.push(t);
  }
  return out.length ? out : order.slice(0, 1);
}

function baseSections(visit) {
  const noteInputs = (visit?.inputs || []).filter((i) => i.kind === "note" && i.text);
  const noteAppendix = noteInputs.length
    ? "\n\n" + noteInputs.map((n) => n.text).join(" ")
    : "";
  return [
    {
      title: "Anamnéza",
      body: "OA: neuvedeno\nSPA: neuvedeno\nFA: neuvedeno\nAA: ne",
    },
    {
      title: "Subj.",
      body:
        "Pacient se cítí dobře. Bolest, úzkost, nevolnost, zvracení, dušnost, nechutenství, ospalost a únava nejsou přítomny. Pacient nemá potíže s příjmem potravy ani tekutin. Stolice a močení jsou v pořádku. Spánek je bez problémů. Pacient nemá žádné další symptomy." +
        noteAppendix,
    },
    {
      title: "Obj.",
      body:
        "TK 120/80 mmHg. Krvácivé projevy na kůži a sliznicích nejsou přítomny. Bez ikteru a cyanózy. Dýchání čisté, sklípkové, bez vedlejších fenoménů. Akce srdeční pravidelná.",
    },
    {
      title: "Závěr",
      body: "Pacient je klinicky stabilní, bez známek akutního onemocnění.",
    },
    {
      title: "Doporučení",
      body: "Pokračovat v zavedené terapii. Kontrolní vyšetření za 6 měsíců, při obtížích kontrola dříve.",
    },
  ];
}

const inputsMetaOf = (inputs) =>
  inputs.map((i) => ({
    id: i.id,
    kind: i.kind,
    duration: i.duration,
    ext: i.ext,
    label: i.label,
    text: i.text,
  }));

/* ------------------------------------------------------------------ */
/*  Výchozí data                                                       */
/* ------------------------------------------------------------------ */

function seedVisits() {
  const miklInputs = [
    { id: uid(), kind: "audio", duration: 252, label: "Nahrávka 1" },
    { id: uid(), kind: "file", ext: "jpeg", label: "lab-vysledky.jpeg" },
  ];
  const novakInputs = [
    { id: uid(), kind: "audio", duration: 300, label: "Nahrávka 1" },
    { id: uid(), kind: "note", label: "Poznámka", text: "Pacient udává zlepšení po úpravě medikace." },
  ];
  const dlabInputs = [{ id: uid(), kind: "audio", duration: 180, label: "Nahrávka 1" }];
  const buloInputs = [{ id: uid(), kind: "audio", duration: 245, label: "Nahrávka 1" }];

  const miklV1 = {
    id: uid(),
    number: 1,
    origin: "AI",
    visitType: "Ambulantní zpráva",
    createdAt: "Včera · 11:04",
    inputsMeta: inputsMetaOf([miklInputs[0]]),
    sections: baseSections(null),
    feedback: { rating: 0, comment: "", sent: false },
  };
  const miklV2 = {
    id: uid(),
    number: 2,
    origin: "Ručně upraveno",
    visitType: "Ambulantní zpráva",
    createdAt: "Včera · 11:12",
    inputsMeta: inputsMetaOf(miklInputs),
    sections: baseSections(null).map((s) =>
      s.title === "Doporučení"
        ? { ...s, body: s.body + " Doplněno: kontrola laboratorních výsledků při příští návštěvě." }
        : s
    ),
    feedback: { rating: 0, comment: "", sent: false },
  };

  const novakV1 = {
    id: uid(),
    number: 1,
    origin: "AI",
    visitType: "Preventivní prohlídka",
    createdAt: "Včera · 09:31",
    inputsMeta: inputsMetaOf(novakInputs),
    sections: baseSections({ inputs: novakInputs }),
    feedback: { rating: 0, comment: "", sent: false },
  };

  const dlabV1 = {
    id: uid(),
    number: 1,
    origin: "AI",
    visitType: "Ambulantní zpráva",
    createdAt: "Včera · 10:34",
    inputsMeta: inputsMetaOf(dlabInputs),
    sections: baseSections(null),
    feedback: { rating: 0, comment: "", sent: false },
  };

  const buloV1 = {
    id: uid(),
    number: 1,
    origin: "AI",
    visitType: "Kontrolní vyšetření",
    createdAt: "Včera · 08:07",
    inputsMeta: inputsMetaOf(buloInputs),
    sections: baseSections(null),
    feedback: { rating: 0, comment: "", sent: false },
  };

  return [
    {
      id: "v-mikl",
      name: "Miklošová",
      time: "Včera · 11:02",
      visitType: "Ambulantní zpráva",
      inputs: miklInputs,
      versions: [miklV2, miklV1],
      lastGeneratedInputIds: miklInputs.map(inputSig),
    },
    {
      id: "v-dlab",
      name: "Dlabaja",
      transferred: true,
      time: "Včera · 10:30",
      visitType: "Ambulantní zpráva",
      inputs: dlabInputs,
      versions: [dlabV1],
      lastGeneratedInputIds: dlabInputs.map(inputSig),
    },
    {
      id: "v-novak",
      name: "Novák",
      time: "Včera · 09:25",
      visitType: "Preventivní prohlídka",
      inputs: novakInputs,
      versions: [novakV1],
      lastGeneratedInputIds: novakInputs.map(inputSig),
    },
    {
      id: "v-bulo",
      name: "Bulo",
      time: "Včera · 08:02",
      visitType: "Kontrolní vyšetření",
      inputs: buloInputs,
      versions: [buloV1],
      lastGeneratedInputIds: buloInputs.map(inputSig),
    },
  ];
}

/* ------------------------------------------------------------------ */
/*  Malé sdílené komponenty                                            */
/* ------------------------------------------------------------------ */

function LogoMark({ size = 34 }) {
  /* Oficiální ikona Auris One (8 ladiček) z brand manuálu */
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 118.83 118.04"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M60.38,81.77v-7.42s.09-.06.13-.1c.35-.35.54-.81.54-1.3,0-1.01-.82-1.83-1.83-1.84-1.01,0-1.83.82-1.83,1.83,0,.56.26,1.06.66,1.39v7.43c-.67.19-1.28.55-1.78,1.05-.79.79-1.22,1.83-1.22,2.95l-.02,20.96h2.35s.02-20.96.02-20.96c0-.48.19-.94.53-1.28.34-.34.8-.53,1.28-.53h0c.48,0,.94.19,1.28.53.34.34.53.8.53,1.28l-.02,20.96h2.35s.02-20.96.02-20.96c0-1.11-.43-2.16-1.22-2.95-.5-.5-1.11-.86-1.77-1.05Z" />
      <path d="M49.73,67.19h0c-.49,0-.95.19-1.3.54,0,0,0,0,0,0-.4.4-.57.93-.52,1.45l-5.26,5.25c-1.58-.86-3.6-.63-4.94.71l-14.83,14.81,1.66,1.67,14.83-14.81c.71-.71,1.86-.71,2.56,0,.34.34.53.8.53,1.28,0,.48-.19.94-.53,1.28l-14.83,14.81,1.66,1.67,14.83-14.81c.79-.79,1.22-1.83,1.22-2.94,0-.71-.18-1.39-.51-2l5.26-5.25c.05,0,.1.01.16.01.47,0,.94-.18,1.3-.53.35-.35.54-.81.54-1.3s-.19-.95-.54-1.3c-.35-.35-.81-.54-1.3-.54Z" />
      <path d="M32.98,63.69c1.11,0,2.16-.43,2.94-1.22.5-.5.86-1.11,1.05-1.77h7.42s.06.09.1.13c.35.35.81.54,1.3.54h0c.49,0,.95-.19,1.3-.54.35-.35.54-.81.54-1.3,0-.49-.19-.95-.54-1.3-.35-.35-.81-.54-1.3-.54h0c-.49,0-.95.19-1.3.54-.04.04-.07.08-.1.12h-7.43c-.19-.67-.55-1.28-1.05-1.78-.79-.79-1.83-1.22-2.95-1.22l-20.96-.02v2.35s20.96.02,20.96.02c.48,0,.94.19,1.28.53s.53.8.53,1.28c0,.48-.19.94-.53,1.28-.34.34-.8.53-1.28.53h0l-20.96-.02v2.35s20.96.02,20.96.02h0Z" />
      <path d="M40.67,45.14c.69,0,1.37-.17,1.99-.51l5.25,5.26c-.04.52.12,1.05.52,1.45.36.36.83.54,1.3.54s.94-.18,1.3-.54c.72-.71.72-1.88,0-2.59-.35-.35-.81-.54-1.3-.54h0c-.05,0-.1.01-.15.01l-5.25-5.26c.86-1.58.63-3.6-.71-4.94l-14.81-14.83-1.67,1.66,14.81,14.83c.71.71.71,1.86,0,2.56-.71.71-1.86.71-2.56,0l-14.81-14.83-1.67,1.66,14.81,14.83c.81.81,1.88,1.22,2.95,1.22Z" />
      <path d="M61.04,33.31c0,1-.81,1.81-1.81,1.81h0c-1,0-1.81-.82-1.81-1.81l.02-20.96h-2.35s-.02,20.96-.02,20.96c0,1.89,1.26,3.49,2.99,4v7.43c-.41.34-.67.83-.67,1.39,0,.49.19.95.54,1.3.35.35.81.54,1.3.54h0c.49,0,.95-.19,1.29-.54.35-.35.54-.81.54-1.3,0-.56-.26-1.06-.66-1.39v-7.43c1.73-.51,3-2.1,3-3.99l.02-20.96h-2.35s-.02,20.96-.02,20.96Z" />
      <path d="M68.69,51.88h0c.49,0,.95-.19,1.3-.54.35-.35.54-.81.54-1.3,0-.05-.01-.1-.01-.15l5.26-5.24c.6.33,1.29.51,1.99.51h0c1.11,0,2.16-.43,2.94-1.22l14.83-14.81-1.66-1.67-14.83,14.81c-.34.34-.8.53-1.28.53h0c-.48,0-.94-.19-1.28-.53-.71-.71-.71-1.86,0-2.56l14.83-14.81-1.66-1.67-14.83,14.81c-1.34,1.33-1.57,3.36-.71,4.94l-5.26,5.25c-.05,0-.1-.02-.16-.02h0c-.49,0-.95.19-1.29.54-.35.35-.54.81-.54,1.3,0,.49.19.95.54,1.3.35.35.81.54,1.3.54Z" />
      <path d="M85.44,57.73h0l20.96.02v-2.35s-20.96-.02-20.96-.02h0c-1.11,0-2.16.43-2.94,1.22-.5.5-.86,1.11-1.05,1.77h-7.42s-.06-.09-.1-.13c-.35-.35-.81-.54-1.3-.54h0c-.49,0-.95.19-1.3.54-.35.35-.54.81-.54,1.3,0,.49.19.95.54,1.3.35.35.81.54,1.3.54h0c.49,0,.95-.19,1.3-.54.04-.04.07-.08.1-.12h7.43c.19.67.55,1.28,1.05,1.78.79.79,1.83,1.22,2.95,1.22l20.96.02v-2.35s-20.96-.02-20.96-.02c-.48,0-.94-.19-1.28-.53s-.53-.8-.53-1.28c0-.48.19-.94.53-1.28.34-.34.8-.53,1.28-.53Z" />
      <path d="M75.76,74.43l-5.25-5.26c.04-.52-.12-1.05-.52-1.45-.71-.71-1.88-.72-2.59,0-.72.71-.72,1.88,0,2.59.35.35.81.54,1.3.54h0c.05,0,.1-.01.15-.01l5.25,5.26c-.86,1.58-.63,3.6.71,4.94l14.81,14.83,1.67-1.66-14.81-14.83c-.71-.71-.71-1.86,0-2.56.71-.71,1.86-.71,2.56,0l14.81,14.83,1.67-1.66-14.81-14.83c-1.33-1.34-3.36-1.57-4.94-.71Z" />
    </svg>
  );
}

function CopyButton({ text, small, dark, label = "Kopírovat" }) {
  const [done, setDone] = useState(false);
  const doCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      } catch (err) {
        /* noop */
      }
    }
    setDone(true);
    setTimeout(() => setDone(false), 1600);
  };
  return (
    <button
      className={`copy-btn ${small ? "copy-btn--small" : ""} ${dark ? "copy-btn--dark" : ""}`}
      onClick={doCopy}
    >
      {done ? <Check size={15} /> : <Copy size={15} />}
      <span>{done ? "Zkopírováno" : label}</span>
    </button>
  );
}

function Waveform({ bars = 34 }) {
  return (
    <div className="waveform" aria-hidden="true">
      {Array.from({ length: bars }).map((_, i) => (
        <span
          key={i}
          className="wavebar"
          style={{
            animationDelay: `${(i % 7) * 0.09}s`,
            height: `${10 + ((i * 7) % 18)}px`,
          }}
        />
      ))}
    </div>
  );
}

function AnimatedHeight({ children }) {
  const innerRef = useRef(null);
  const prevH = useRef(null);
  const settleTimer = useRef(null);
  const [h, setH] = useState(null);
  const [animating, setAnimating] = useState(false);

  useEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const next = el.offsetHeight;
      if (prevH.current != null && prevH.current !== next) {
        setAnimating(true);
        clearTimeout(settleTimer.current);
        settleTimer.current = setTimeout(() => setAnimating(false), 360);
      }
      prevH.current = next;
      setH(next);
    });
    ro.observe(el);
    return () => {
      ro.disconnect();
      clearTimeout(settleTimer.current);
    };
  }, []);

  return (
    <div
      className="anim-h"
      style={{ height: h == null ? "auto" : h, overflow: animating ? "hidden" : "visible" }}
    >
      <div ref={innerRef}>{children}</div>
    </div>
  );
}

/* Pilulka vstupu ------------------------------------------------------ */

function InputPill({ input, onRemove, onOpen, active, readOnly }) {
  const isAudio = input.kind === "audio";
  const isNote = input.kind === "note";
  const isImg = input.kind === "file" && input.ext !== "pdf";
  const name = isNote ? "Poznámka" : input.label;
  const sub = isAudio
    ? fmtDur(input.duration)
    : isNote
    ? input.text || ""
    : (input.ext || "").toUpperCase();
  const thumb = isAudio ? (
    <Mic size={15} />
  ) : isNote ? (
    <StickyNote size={15} />
  ) : input.ext === "pdf" ? (
    <FileText size={15} />
  ) : (
    <FileImage size={15} />
  );
  return (
    <span
      className={`pill pill--${input.kind} ${active ? "pill--active" : ""} ${
        readOnly ? "pill--readonly" : ""
      }`}
      title={input.label}
      onClick={readOnly ? undefined : () => onOpen(input.id)}
    >
      <span className={`pill-thumb ${isImg ? "pill-thumb--img" : ""}`}>{thumb}</span>
      <span className="pill-body">
        <span className="pill-name">{name}</span>
        {sub && <span className="pill-sub">{sub}</span>}
      </span>
      {readOnly ? null : (
        <button
          className="pill-x"
          aria-label={`Odebrat ${input.label}`}
          onClick={(e) => {
            e.stopPropagation();
            onRemove(input.id);
          }}
        >
          <X size={12} />
        </button>
      )}
    </span>
  );
}

/* Detail vstupu (pravý panel) ---------------------------------------- */

function DownloadButton({ what }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="dl-btn"
      onClick={() => {
        setDone(true);
        setTimeout(() => setDone(false), 1800);
      }}
    >
      {done ? <Check size={15} /> : <Download size={15} />}
      {done ? "Staženo" : `Stáhnout ${what}`}
    </button>
  );
}

function InputDetailPanel({ input, onClose, onBack, onSaveNote, onDelete }) {
  const [noteEdit, setNoteEdit] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  useEffect(() => setNoteEdit(false), [input.id]);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);

  useEffect(() => {
    setPlaying(false);
    setPos(0);
  }, [input.id]);

  useEffect(() => {
    if (!playing) return;
    const iv = setInterval(() => {
      setPos((p) => {
        if (p + 1 >= input.duration) {
          setPlaying(false);
          return input.duration;
        }
        return p + 1;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [playing, input.duration]);

  const kindLabel =
    input.kind === "audio"
      ? "Nahrávka"
      : input.kind === "note"
      ? "Poznámka"
      : `Příloha · ${input.ext}`;

  return (
    <div className="detail-inner">
      <div className="detail-head">
        <div className="detail-head-left">
          {onBack && (
            <button className="circle-btn circle-btn--ghost detail-back" onClick={onBack} aria-label="Zpět na seznam vstupů">
              <ChevronLeft size={18} />
            </button>
          )}
          <div>
            <div className="detail-kind">{kindLabel}</div>
            <div className="detail-title">{input.label}</div>
          </div>
        </div>
        <button className="circle-btn circle-btn--ghost" onClick={onClose} aria-label="Zavřít detail">
          <X size={18} />
        </button>
      </div>

      {input.kind === "audio" && (
        <>
          <div className="player">
            <button
              className="play-btn"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? "Pozastavit" : "Přehrát"}
            >
              {playing ? <Pause size={19} /> : <Play size={19} style={{ marginLeft: 2 }} />}
            </button>
            <div className="player-track">
              <div
                className="player-fill"
                style={{ width: `${input.duration ? (pos / input.duration) * 100 : 0}%` }}
              />
            </div>
            <span className="player-time">
              {fmtDur(pos)} / {fmtDur(input.duration)}
            </span>
          </div>
          <DownloadButton what="nahrávku" />
          <span className="detail-section-label">Přepis nahrávky</span>
          <div className="transcript">
            {MOCK_TRANSCRIPT.map((t, i) => (
              <div className="turn" key={i}>
                <div className="turn-head">
                  <span className={`speaker ${t.who === "Lékař" ? "speaker--dr" : "speaker--pt"}`}>
                    {t.who}
                  </span>
                  <span className="turn-time">{fmtDur(4 + i * 9)}</span>
                </div>
                <p className="turn-text">{t.text}</p>
              </div>
            ))}
          </div>
        </>
      )}

      {input.kind === "note" && (
        <>
          <span className="detail-section-label">Text poznámky</span>
          {onSaveNote && noteEdit ? (
            <>
              <textarea
                className="note-edit-area"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                autoFocus
              />
              <div className="note-editor-actions">
                <button className="btn-ghost" onClick={() => setNoteEdit(false)}>
                  Zrušit
                </button>
                <button
                  className="btn-dark"
                  disabled={!noteDraft.trim() || noteDraft.trim() === input.text}
                  onClick={() => {
                    onSaveNote(input.id, noteDraft.trim());
                    setNoteEdit(false);
                  }}
                >
                  Uložit změny
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="detail-note">{input.text}</p>
              {onSaveNote && (
                <button
                  className="dl-btn"
                  onClick={() => {
                    setNoteDraft(input.text);
                    setNoteEdit(true);
                  }}
                >
                  <Pencil size={15} /> Upravit poznámku
                </button>
              )}
            </>
          )}
        </>
      )}

      {input.kind === "file" && (
        <>
          {input.ext === "pdf" ? (
            <div className="detail-pdfpage">
              {["92%", "100%", "84%", "97%", "72%", "88%", "60%"].map((w, i) => (
                <div className="pdf-line" key={i} style={{ width: w }} />
              ))}
            </div>
          ) : (
            <div className="detail-imgprev">
              <FileImage size={38} />
              <span>{input.label}</span>
            </div>
          )}
          <span className="detail-caption">Náhled souboru (v prototypu jako placeholder)</span>
          <DownloadButton what="přílohu" />
        </>
      )}

      {onDelete && (
        <button
          className="dl-btn dl-btn--danger"
          onClick={() => onDelete(input.id)}
        >
          <Trash2 size={15} /> Smazat{" "}
          {input.kind === "audio" ? "nahrávku" : input.kind === "note" ? "poznámku" : "přílohu"}
        </button>
      )}
    </div>
  );
}

/* Původ informace (zjednodušená verze interní funkce) ---------------- */

function SourcePanel({ quote, version, onOpenInput, onClose }) {
  const audio = version.inputsMeta.find((m) => m.kind === "audio");
  const note = version.inputsMeta.find((m) => m.kind === "note");
  return (
    <div className="detail-inner">
      <div className="detail-head">
        <div>
          <div className="detail-kind">Původ informace</div>
          <div className="detail-title">Odkud se to vzalo?</div>
        </div>
        <button className="circle-btn circle-btn--ghost" onClick={onClose} aria-label="Zavřít panel">
          <X size={18} />
        </button>
      </div>

      <div className="src-quote">„{quote}“</div>

      <span className="detail-section-label">Zdroj informace</span>

      {audio && (
        <div className="src-card">
          <div className="src-card-head">
            <span className="pill-thumb src-thumb--audio">
              <Mic size={15} />
            </span>
            <div className="src-card-title">
              <span className="ilist-name">{audio.label}</span>
              <span className="ilist-sub">Nahrávka · {fmtDur(audio.duration)}</span>
            </div>
            <span className="src-badge src-badge--exact">Přesná shoda</span>
          </div>
          <blockquote className="src-excerpt">
            <p>
              <strong>Lékař:</strong> {MOCK_TRANSCRIPT[4].text}
            </p>
            <p>
              <strong>Pacient:</strong> {MOCK_TRANSCRIPT[5].text}
            </p>
          </blockquote>
          <button className="src-open" onClick={() => audio.id && onOpenInput(audio.id)}>
            Přehrát toto místo v nahrávce <ChevronRight size={14} />
          </button>
        </div>
      )}

      {note && (
        <div className="src-card">
          <div className="src-card-head">
            <span className="pill-thumb src-thumb--note">
              <StickyNote size={15} />
            </span>
            <div className="src-card-title">
              <span className="ilist-name">Poznámka</span>
              <span className="ilist-sub">Text od lékaře</span>
            </div>
            <span className="src-badge src-badge--para">Parafráze</span>
          </div>
          <blockquote className="src-excerpt">
            <p>{note.text}</p>
          </blockquote>
          <button className="src-open" onClick={() => note.id && onOpenInput(note.id)}>
            Otevřít poznámku <ChevronRight size={14} />
          </button>
        </div>
      )}

      {!audio && !note && (
        <p className="detail-caption">Pro tuto část se nepodařilo dohledat konkrétní zdroj.</p>
      )}

      <p className="detail-caption">Zobrazujeme části vstupů, ze kterých informace vychází.</p>
    </div>
  );
}

/* Výběr typu návštěvy ------------------------------------------------ */

function TypeChips({ recent, more, selected, onSelect, isMobile }) {
  const [expanded, setExpanded] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const shown = !isMobile && expanded ? [...recent, ...more] : recent;
  return (
    <div className="chips-wrap">
      <span className="chips-label">Šablona:</span>
      <div className="chips">
        {shown.map((t) => (
          <Tip key={t} text={TYPE_DESCRIPTIONS[t]}>
            <button
              role="radio"
              aria-checked={selected === t}
              className={`chip ${selected === t ? "chip--selected" : ""}`}
              onClick={() => onSelect(t)}
            >
              <span className="chip-radio">
                {selected === t && <span className="chip-radio-dot" />}
              </span>
              <span className="chip-ic">
                <TypeIcon type={t} />
              </span>
              {t}
            </button>
          </Tip>
        ))}
        {(isMobile || !expanded) && more.length > 0 && (
          <button
            className="chip chip--more"
            onClick={() => (isMobile ? setSheetOpen(true) : setExpanded(true))}
          >
            Další <ChevronDown size={14} />
          </button>
        )}
      </div>
      {sheetOpen && (
        <>
          <div className="sheet-backdrop" onClick={() => setSheetOpen(false)} />
          <div className="sheet">
            <div className="sheet-handle" />
            <div className="sheet-title">Vyberte šablonu</div>
            {ALL_VISIT_TYPES.map((t) => (
              <button
                key={t}
                className={`popover-item popover-item--rich ${
                  t === selected ? "popover-item--active" : ""
                }`}
                onClick={() => {
                  onSelect(t);
                  setSheetOpen(false);
                }}
              >
                <TypeIcon type={t} />
                <span className="pi-text">
                  <span className="pi-name">{t}</span>
                  <span className="pi-desc">{TYPE_DESCRIPTIONS[t]}</span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function TypeSelect({ selected, onSelect }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="typeselect-wrap">
      <Tip text={TYPE_DESCRIPTIONS[selected]}>
        <button className="typeselect" onClick={() => setOpen((o) => !o)}>
          <TypeIcon type={selected} /> <span className="ts-label">{selected}</span>{" "}
          <ChevronDown size={15} />
        </button>
      </Tip>
      {open && (
        <>
          <div className="backdrop" onClick={() => setOpen(false)} />
          <div className="popover popover--up popover--wide">
            {ALL_VISIT_TYPES.map((t) => (
              <button
                key={t}
                className={`popover-item popover-item--rich ${
                  t === selected ? "popover-item--active" : ""
                }`}
                onClick={() => {
                  onSelect(t, true);
                  setOpen(false);
                }}
              >
                <TypeIcon type={t} />
                <span className="pi-text">
                  <span className="pi-name">{t}</span>
                  <span className="pi-desc">{TYPE_DESCRIPTIONS[t]}</span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </span>
  );
}

/* Editor poznámky ---------------------------------------------------- */

function NoteEditor({ value, onChange, onAdd, onCancel }) {
  return (
    <div className="note-editor">
      <textarea
        autoFocus
        placeholder="Napište nebo vložte poznámku k návštěvě…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={3}
      />
      <div className="note-editor-actions">
        <button className="btn-ghost" onClick={onCancel}>
          Zrušit
        </button>
        <button
          className="btn-dark"
          disabled={!value.trim()}
          onClick={() => onAdd(value.trim())}
        >
          Přidat poznámku
        </button>
      </div>
    </div>
  );
}

/* Feedback karta ----------------------------------------------------- */

function FeedbackCard({ feedback, onChange }) {
  if (feedback.sent) {
    return (
      <div className="feedback-card feedback-card--sent">
        <Check size={18} />
        <span>Děkujeme za zpětnou vazbu!</span>
      </div>
    );
  }
  return (
    <div className="feedback-card">
      <div className="feedback-title">Jak jste spokojen/a s touto zprávou?</div>
      <div className="stars">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            className={`star ${feedback.rating >= n ? "star--on" : ""}`}
            aria-label={`${n} hvězdiček`}
            onClick={() => onChange({ ...feedback, rating: n })}
          >
            <Star size={22} fill={feedback.rating >= n ? "currentColor" : "none"} />
          </button>
        ))}
      </div>
      {feedback.rating > 0 && (
        <>
          <textarea
            className="feedback-text"
            placeholder="Chcete něco doplnit? (nepovinné)"
            value={feedback.comment}
            onChange={(e) => onChange({ ...feedback, comment: e.target.value })}
            rows={2}
          />
          <div className="feedback-actions">
            <button className="btn-dark btn-dark--small" onClick={() => onChange({ ...feedback, sent: true })}>
              Odeslat
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/* Karta verze zprávy ------------------------------------------------- */

function InputsCountChip({ version, active, onClick }) {
  const n = version.inputsMeta.length;
  return (
    <button
      className={`meta-chip ${active ? "meta-chip--active" : ""}`}
      title="Zobrazit vstupní informace"
      onClick={onClick}
    >
      <Paperclip size={12} /> {n} {vstupyWord(n)}
    </button>
  );
}

function InputListPanel({ version, onOpenInput, onClose }) {
  const sub = (m) =>
    m.kind === "audio"
      ? `Nahrávka · ${fmtDur(m.duration)}`
      : m.kind === "file"
      ? m.ext
      : m.text || "Poznámka";
  const icon = (m) =>
    m.kind === "audio" ? (
      <Mic size={16} className="ic-audio" />
    ) : m.kind === "file" ? (
      <Paperclip size={16} className="ic-file" />
    ) : (
      <StickyNote size={16} className="ic-note" />
    );
  return (
    <div className="detail-inner">
      <div className="detail-head">
        <div>
          <div className="detail-kind">Vstupní informace</div>
          <div className="detail-title">
            {version.live ? "Návštěva" : `Verze ${version.number}`} ·{" "}
            {version.inputsMeta.length} {vstupyWord(version.inputsMeta.length)}
          </div>
        </div>
        <button className="circle-btn circle-btn--ghost" onClick={onClose} aria-label="Zavřít panel">
          <X size={18} />
        </button>
      </div>
      <div className="ilist">
        {version.inputsMeta.map((m, i) => (
          <button
            key={m.id || i}
            className="ilist-row"
            onClick={() => m.id && onOpenInput(m.id)}
          >
            <span className="ilist-ic">{icon(m)}</span>
            <span className="ilist-text">
              <span className="ilist-name">{m.label}</span>
              <span className="ilist-sub">{sub(m)}</span>
            </span>
            <ChevronRight size={16} />
          </button>
        ))}
      </div>
    </div>
  );
}

function OriginBadge({ origin }) {
  return origin === "AI" ? (
    <span className="origin-badge origin-badge--ai">
      <Sparkles size={12} /> Vygenerováno AI
    </span>
  ) : (
    <span className="origin-badge origin-badge--manual">
      <Pencil size={12} /> Upraveno lékařem
    </span>
  );
}

function CodePicker({ label, suggestions, added, setAdded }) {
  const remaining = suggestions.filter((c) => !added.some((x) => x.code === c.code));
  return (
    <div className="codes-block">
      {added.length > 0 && (
        <div className="codes-added">
          {added.map((c) => (
            <span className="code-tag" key={c.code}>
              <strong>{c.code}</strong> {c.name}
              <button
                className="code-x"
                aria-label={`Odebrat kód ${c.code}`}
                onClick={() => setAdded((cs) => cs.filter((x) => x.code !== c.code))}
              >
                <X size={11} />
              </button>
            </span>
          ))}
        </div>
      )}
      {remaining.length > 0 && (
        <div className="codes-suggest">
          <span className="codes-label">{label}</span>
          {remaining.map((c) => (
            <button className="code-chip" key={c.code} onClick={() => setAdded((cs) => [...cs, c])}>
              <Plus size={12} /> <strong>{c.code}</strong> {c.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ReportCard({ version, isNewest, editing, editSections, onEditChange, onStartEdit, onFeedback, onToggleList, activeListId, onTextSelect, liveInputs }) {
  const inEdit = editing && isNewest && editSections;
  const chipVersion = isNewest && liveInputs ? { ...version, inputsMeta: liveInputs } : version;
  const listKey = isNewest && liveInputs ? "live" : version.id;
  /* v3: dvojí kódy — MKN diagnózy u Závěru, výkony pro pojišťovnu v samostatné kartě */
  const DG_CODES = [
    { code: "E03.9", name: "Hypotyreóza NS" },
    { code: "I10", name: "Esenciální hypertenze" },
  ];
  const VYKON_CODES = [
    { code: "09543", name: "Cílené vyšetření" },
    { code: "01023", name: "Kontrolní vyšetření" },
    { code: "09119", name: "Odběr krve" },
  ];
  const [dgAdded, setDgAdded] = useState([]);
  const [vyAdded, setVyAdded] = useState([]);
  const handleMouseUp = () => {
    if (inEdit || !onTextSelect) return;
    const sel = window.getSelection();
    const text = sel ? sel.toString().trim() : "";
    if (!text || text.length < 3) return;
    try {
      onTextSelect(text, sel.getRangeAt(0).getBoundingClientRect());
    } catch (e) {
      /* noop */
    }
  };
  const allText = version.sections.map((s) => `${s.title}\n${s.body}`).join("\n\n");

  return (
    <div className={`report-card ${isNewest ? "" : "report-card--old"}`}>
      <div className="report-head">
        <div>
          <h2 className="report-title">
            <TypeIcon type={version.visitType} size={19} /> {version.visitType}
          </h2>
          <div className="report-sub">
            <span className="version-pill">Verze {version.number}</span>
            <OriginBadge origin={version.origin} />
            <span className="report-sub-dot">·</span>
            <span>{version.createdAt}</span>
            <span className="report-sub-dot">·</span>
            <InputsCountChip
              version={chipVersion}
              active={activeListId === listKey}
              onClick={() => onToggleList(listKey)}
            />
          </div>
        </div>
        {/* v3: Upravit a Kopírovat žijí ve spodním ovládacím panelu */}
      </div>

      <div onMouseUp={handleMouseUp}>
      {version.sections.map((s, idx) => (
        <div className="section" key={s.title}>
          <div className="section-head">
            <span className="section-title">{s.title}</span>
            {version.origin === "AI" && (
              <span className="ai-badge">
                AI <Sparkles size={12} />
              </span>
            )}
            {!inEdit && <CopyButton small text={`${s.title}\n${s.body}`} />}
          </div>
          {inEdit ? (
            <textarea
              className="section-edit"
              value={editSections[idx].body}
              rows={Math.max(2, Math.ceil(editSections[idx].body.length / 90))}
              onChange={(e) => onEditChange(idx, e.target.value)}
            />
          ) : (
            <p className="section-body">{s.body}</p>
          )}

          {isNewest && !inEdit && s.title.startsWith("Závěr") && (
            <CodePicker
              label="Navrhované diagnózy (MKN-10):"
              suggestions={DG_CODES}
              added={dgAdded}
              setAdded={setDgAdded}
            />
          )}
        </div>
      ))}
      </div>

      {isNewest && !inEdit && (
        <div className="codes-card">
          <div className="codes-card-title">Kódy výkonů pro pojišťovnu</div>
          <CodePicker
            label="Navrhované výkony:"
            suggestions={VYKON_CODES}
            added={vyAdded}
            setAdded={setVyAdded}
          />
        </div>
      )}

      {isNewest && !inEdit && (
        <FeedbackCard feedback={version.feedback} onChange={onFeedback} />
      )}
    </div>
  );
}

function HistoryVersion({ version, expanded, onToggle, onToggleList, activeListId }) {
  return (
    <div className="hist-card">
      <div className="hist-head">
        <span className="version-pill">Verze {version.number}</span>
        <OriginBadge origin={version.origin} />
        <span className="hist-meta">
          {version.createdAt} · {version.visitType}
        </span>
        <span className="hist-spacer" />
        <InputsCountChip
          version={version}
          active={activeListId === version.id}
          onClick={() => onToggleList(version.id)}
        />
      </div>

      {expanded ? (
        <>
          {version.sections.map((s) => (
            <div className="section section--muted" key={s.title}>
              <div className="section-head">
                <span className="section-title">{s.title}</span>
                <CopyButton small text={`${s.title}\n${s.body}`} />
              </div>
              <p className="section-body">{s.body}</p>
            </div>
          ))}
          <button className="hist-more" onClick={onToggle}>
            Sbalit verzi <ChevronUp size={15} />
          </button>
        </>
      ) : (
        <>
          <div className="hist-preview">
            {version.sections.slice(0, 2).map((s) => (
              <div className="section section--muted" key={s.title}>
                <div className="section-head">
                  <span className="section-title">{s.title}</span>
                </div>
                <p className="section-body">{s.body}</p>
              </div>
            ))}
            <div className="hist-fade" />
          </div>
          <button className="hist-more" onClick={onToggle}>
            Zobrazit celou verzi <ChevronDown size={15} />
          </button>
        </>
      )}
    </div>
  );
}

/* Skeleton ----------------------------------------------------------- */

function SkeletonReport({ visitType }) {
  const titles = ["Anamnéza", "Subj.", "Obj.", "Závěr", "Doporučení"];
  const stages = [
    "Přepisuji nahrávku…",
    "Analyzuji vstupy…",
    "Sestavuji sekce zprávy…",
    "Kontroluji terminologii…",
  ];
  const [p, setP] = useState(6);
  useEffect(() => {
    const t = setInterval(() => setP((x) => Math.min(x + 3 + Math.random() * 8, 96)), 280);
    return () => clearInterval(t);
  }, []);
  const stage = stages[Math.min(Math.floor(p / 25), stages.length - 1)];
  return (
    <div className="report-card fade-swap">
      <div className="report-head">
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 className="report-title">
            <TypeIcon type={visitType} size={19} /> {visitType}
          </h2>
          <div className="report-sub">
            <span className="generating-note">
              <Sparkles size={13} /> {stage}
            </span>
          </div>
          <div className="gen-progress" role="progressbar" aria-valuenow={Math.round(p)}>
            <div className="gen-progress-fill" style={{ width: `${p}%` }} />
          </div>
        </div>
      </div>
      {titles.map((t, i) => (
        <div className="section" key={t}>
          <div className="section-head">
            <span className="section-title">{t}</span>
            <span className="ai-badge">
              AI <Sparkles size={12} />
            </span>
          </div>
          <div className="skel-lines">
            <div className="skel" style={{ width: "94%" }} />
            <div className="skel" style={{ width: i % 2 ? "78%" : "88%" }} />
            {i < 3 && <div className="skel" style={{ width: "62%" }} />}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Composer (vstupní panel)                                           */
/* ------------------------------------------------------------------ */

function ComposerActions({ onRecord, onNote, onFile, fill }) {
  return (
    <div className={`composer-actions ${fill ? "composer-actions--fill" : ""}`}>
      <button className="input-btn input-btn--audio" onClick={onRecord} aria-label="Nahrát">
        <Mic size={17} className="ic-audio" /> <span className="ib-label">Nahrát</span>
      </button>
      {fill ? (
        <button className="input-btn input-btn--note" data-flip-from="note" onClick={onNote} aria-label="Poznámka">
          <StickyNote size={17} className="ic-note" /> <span className="ib-label">Poznámka</span>
        </button>
      ) : (
        <Tip text="Přidat poznámku">
          <button className="input-btn input-btn--note" data-flip-from="note" onClick={onNote} aria-label="Poznámka">
            <StickyNote size={17} className="ic-note" /> <span className="ib-label">Poznámka</span>
          </button>
        </Tip>
      )}
      {fill ? (
        <button className="input-btn input-btn--file" data-flip-from="file" onClick={onFile} aria-label="Příloha">
          <Paperclip size={17} className="ic-file" /> <span className="ib-label">Příloha</span>
        </button>
      ) : (
        <Tip text="Přidat přílohu">
          <button className="input-btn input-btn--file" data-flip-from="file" onClick={onFile} aria-label="Příloha">
            <Paperclip size={17} className="ic-file" /> <span className="ib-label">Příloha</span>
          </button>
        </Tip>
      )}
    </div>
  );
}

function RecordingRow({ seconds, onStop, onStopAndGenerate, onAddNote, onAddFile, inputCount }) {
  return (
    <div className="recording-row">
      <div className="rec-timer">
        <Mic size={18} />
        <span>{fmtDur(seconds)}</span>
      </div>
      <Waveform />
      <div className="rec-actions">
        <button
          className="rec-mini rec-mini--note"
          data-flip-to="note"
          title="Přidat poznámku"
          onClick={onAddNote}
        >
          <StickyNote size={16} className="ic-note" />
        </button>
        <button
          className="rec-mini rec-mini--file"
          data-flip-to="file"
          title="Přidat přílohu"
          onClick={onAddFile}
        >
          <Paperclip size={16} className="ic-file" />
        </button>
        <span className="rec-div" />
        <button className="btn-outline" onClick={onStop}>
          <Check size={15} /> Uložit nahrávku
        </button>
        <button className="btn-dark" onClick={onStopAndGenerate}>
          <Sparkles size={15} /> Ukončit a vygenerovat
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Hlavní aplikace                                                    */
/* ------------------------------------------------------------------ */

export default function AurisPrototype() {
  const [visits, setVisits] = useState(() => [initialConcept, ...seedVisits()]);
  const [selectedId, setSelectedId] = useState(initialConcept.id);
  const [toast, setToast] = useState(null);
  const [query, setQuery] = useState("");
  const [recentTypes, setRecentTypes] = useState(ALL_VISIT_TYPES);
  const [recording, setRecording] = useState(null); // {seconds}
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [generating, setGenerating] = useState(false);
  const [visitMenuOpen, setVisitMenuOpen] = useState(false);
  const [expandedVersions, setExpandedVersions] = useState({});
  const [editing, setEditing] = useState(false);
  const [editSections, setEditSections] = useState(null);
  const [editMode, setEditMode] = useState("dictate");
  const [dictText, setDictText] = useState("");
  const [dictListening, setDictListening] = useState(false);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState({});
  const [renaming, setRenaming] = useState(false);
  const [renameVal, setRenameVal] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const [detailId, setDetailId] = useState(null);
  const [listVersionId, setListVersionId] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [confirmVisitDelete, setConfirmVisitDelete] = useState(null);
  const [selPopup, setSelPopup] = useState(null);
  const [sourceQuery, setSourceQuery] = useState(null);
  const [mobileListOpen, setMobileListOpen] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);
  const isMobile = useIsMobile();
  const [autoGen, setAutoGen] = useState(false);
  const recTimer = useRef(null);
  const fileCycle = useRef(0);
  const nameCycle = useRef(0);
  const scrollRef = useRef(null);
  const composerRef = useRef(null);
  const recFlipRects = useRef(null);
  const recFlipBackRects = useRef(null);
  const composerPrevRect = useRef(null);
  const lastDetailRef = useRef(null);

  const visit = visits.find((v) => v.id === selectedId) || null;

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  /* --- odvozené ---------------------------------------------------- */
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? visits.filter((v) => v.name.toLowerCase().includes(q)) : visits;
  }, [visits, query]);

  const groups = useMemo(() => {
    const g = { Dnes: [], Včera: [], Starší: [] };
    filtered.forEach((v) => {
      if (v.time.startsWith("Dnes")) g["Dnes"].push(v);
      else if (v.time.startsWith("Včera")) g["Včera"].push(v);
      else g["Starší"].push(v);
    });
    return g;
  }, [filtered]);

  const visibleTypes = fitChips(recentTypes);
  const moreTypes = recentTypes.filter((t) => !visibleTypes.includes(t));

  /* --- mutace ------------------------------------------------------ */
  const patchVisit = (id, fn) => {
    setVisits((vs) => vs.map((v) => (v.id === id ? fn(v) : v)));
  };

  const selectType = (t, promote = false) => {
    if (!visit) return;
    const shouldRegen =
      t !== visit.visitType &&
      visit.versions.length > 0 &&
      visit.inputs.length > 0 &&
      !generating;
    patchVisit(visit.id, (v) => ({ ...v, visitType: t }));
    /* v3: změna šablony u vygenerované zprávy spouští regeneraci rovnou */
    if (shouldRegen) setTimeout(generate, 0);
    /* chipy na obrazovce nikdy neuskakují; promote používá jen select
       u vytvořené návštěvy, aby se šablona příště ukázala mezi prvními */
    if (promote) {
      setRecentTypes((order) =>
        fitChips(order).includes(t) ? order : [t, ...order.filter((x) => x !== t)]
      );
    }
  };

  const startRecording = () => {
    if (recording) return;
    if (
      docked &&
      !isMobile &&
      composerRef.current &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const grab = (k) =>
        composerRef.current.querySelector(`[data-flip-from="${k}"]`)?.getBoundingClientRect() ||
        null;
      recFlipRects.current = { note: grab("note"), file: grab("file") };
    }
    setNoteOpen(false);
    setRecording({ seconds: 0 });
    recTimer.current = setInterval(
      () => setRecording((r) => (r ? { seconds: r.seconds + 1 } : r)),
      1000
    );
  };

  const stopRecording = (andGenerate = false) => {
    if (!recording || !visit) return;
    if (
      docked &&
      !isMobile &&
      composerRef.current &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      const grab = (k) =>
        composerRef.current.querySelector(`[data-flip-to="${k}"]`)?.getBoundingClientRect() ||
        null;
      recFlipBackRects.current = { note: grab("note"), file: grab("file") };
    }
    clearInterval(recTimer.current);
    const dur = Math.max(recording.seconds, 1);
    const n = visit.inputs.filter((i) => i.kind === "audio").length + 1;
    patchVisit(visit.id, (v) => ({
      ...v,
      inputs: [...v.inputs, { id: uid(), kind: "audio", duration: dur, label: `Nahrávka ${n}` }],
    }));
    setRecording(null);
    if (!andGenerate) scheduleRegen(visit.inputs.length + 1);
    if (andGenerate) {
      setNoteOpen(false);
      setAutoGen(true);
    }
  };

  useEffect(() => () => clearInterval(recTimer.current), []);

  const addNote = (text) => {
    patchVisit(visit.id, (v) => ({
      ...v,
      inputs: [...v.inputs, { id: uid(), kind: "note", label: "Poznámka", text }],
    }));
    setNoteOpen(false);
    setNoteText("");
    scheduleRegen(visit.inputs.length + 1);
  };

  const cancelNote = () => {
    setNoteOpen(false);
    setNoteText("");
  };

  const addFile = () => {
    /* mock příloh — jakýkoli formát, včetně audio souboru ke zpracování */
    const items = [
      { kind: "file", ext: "jpeg", label: "lab-vysledky.jpeg" },
      { kind: "file", ext: "pdf", label: "propousteci-zprava.pdf" },
      { kind: "audio", duration: 154, label: "diktafon-zaznam.mp3" },
      { kind: "file", ext: "png", label: "rtg-snimek.png" },
    ];
    const i = fileCycle.current++ % items.length;
    patchVisit(visit.id, (v) => ({
      ...v,
      inputs: [...v.inputs, { id: uid(), ...items[i] }],
    }));
    scheduleRegen(visit.inputs.length + 1);
  };

  const handleAddFile = () => {
    if (isMobile) setAttachOpen(true);
    else addFile();
  };

  /* v3: každá změna vstupů u vygenerované návštěvy rovnou spustí novou verzi */
  const scheduleRegen = (remainingCount) => {
    if (!visit || visit.versions.length === 0) return;
    if (remainingCount === 0) return; /* bez vstupů není z čeho generovat */
    setTimeout(generate, 0);
  };

  const removeInput = (inputId) => {
    setDetailId((d) => (d === inputId ? null : d));
    const remaining = visit.inputs.filter((i) => i.id !== inputId).length;
    patchVisit(visit.id, (v) => ({
      ...v,
      inputs: v.inputs.filter((i) => i.id !== inputId),
    }));
    scheduleRegen(remaining);
  };

  const saveNoteEdit = (inputId, text) => {
    patchVisit(visit.id, (v) => ({
      ...v,
      inputs: v.inputs.map((i) =>
        i.id === inputId ? { ...i, text, rev: (i.rev || 0) + 1 } : i
      ),
    }));
    scheduleRegen(visit.inputs.length);
  };

  const askRemoveInput = (inputId) => {
    const inp = visit?.inputs.find((i) => i.id === inputId);
    if (inp) setConfirmDelete(inp);
  };
  const confirmRemove = () => {
    if (confirmDelete) removeInput(confirmDelete.id);
    setConfirmDelete(null);
  };

  const generate = () => {
    if (!visit || visit.inputs.length === 0 || generating) return;
    if (!docked && composerRef.current) {
      /* FLIP: zapamatuj pozici composeru před přepnutím do ukotveného stavu */
      composerPrevRect.current = composerRef.current.getBoundingClientRect();
    }
    setGenerating(true);
    const targetId = visit.id;
    setTimeout(() => {
      setVisits((vs) =>
        vs.map((v) => {
          if (v.id !== targetId) return v;
          const version = {
            id: uid(),
            number: v.versions.length + 1,
            origin: "AI",
            visitType: v.visitType,
            createdAt: nowLabel(),
            inputsMeta: inputsMetaOf(v.inputs),
            sections: baseSections(v),
            feedback: { rating: 0, comment: "", sent: false },
          };
          return {
            ...v,
            isDraft: false,
            name:
              v.isDraft && v.name === "Nová návštěva"
                ? MOCK_PATIENT_NAMES[nameCycle.current++ % MOCK_PATIENT_NAMES.length]
                : v.name,
            time: v.isDraft ? nowLabel() : v.time,
            versions: [version, ...v.versions],
            lastGeneratedInputIds: v.inputs.map(inputSig),
          };
        })
      );
      setGenerating(false);
      setTimeout(() => scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" }), 60);
    }, 2400);
  };

  useEffect(() => {
    if (!autoGen || recording) return;
    setAutoGen(false);
    generate();
    // spouští se po re-renderu, kdy už je čerstvá nahrávka mezi vstupy
  }, [autoGen, recording]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveEditedVersion = (sections) =>
    patchVisit(visit.id, (v) => ({
      ...v,
      versions: [
        {
          id: uid(),
          number: v.versions.length + 1,
          origin: "Ručně upraveno",
          visitType: v.versions[0]?.visitType || v.visitType,
          createdAt: nowLabel(),
          inputsMeta: v.versions[0]?.inputsMeta || inputsMetaOf(v.inputs),
          sections,
          feedback: { rating: 0, comment: "", sent: false },
        },
        ...v.versions,
      ],
    }));

  const setFeedback = (versionId, feedback) =>
    patchVisit(visit.id, (v) => ({
      ...v,
      versions: v.versions.map((ver) => (ver.id === versionId ? { ...ver, feedback } : ver)),
    }));

  const startEdit = () => {
    if (!visit || visit.versions.length === 0) return;
    /* v3: výchozí způsob úpravy je diktát (inspirace Tandem) */
    setEditMode("dictate");
    setDictText("");
    setDictListening(true); /* v3: poslouchá hned, bez kliknutí na mikrofon */
    setEditSections(null);
    setEditing(true);
    setNoteOpen(false);
  };
  const startManualEdit = () => {
    setEditMode("manual");
    setDictListening(false);
    setEditSections(visit.versions[0].sections.map((s) => ({ ...s })));
  };
  const toggleDictListen = () => {
    setDictListening((on) => {
      if (on) {
        setDictText((t) => t || "Do doporučení doplň kontrolní vyšetření za 3 měsíce.");
        return false;
      }
      return true;
    });
  };
  const applyDictation = () => {
    const instr = dictText.trim();
    if (!instr || !visit?.versions[0]) return;
    const base = visit.versions[0];
    patchVisit(visit.id, (v) => ({
      ...v,
      versions: [
        {
          id: uid(),
          number: v.versions.length + 1,
          origin: "Ručně upraveno",
          visitType: base.visitType,
          createdAt: nowLabel(),
          inputsMeta: inputsMetaOf(v.inputs),
          sections: base.sections.map((s) =>
            s.title.startsWith("Doporučení")
              ? { ...s, body: s.body + " Kontrolní vyšetření za 3 měsíce." }
              : s
          ),
          feedback: { rating: 0, comment: "", sent: false },
        },
        ...v.versions,
      ],
    }));
    setToast("Zpráva byla upravena podle pokynu");
    setEditing(false);
    setDictText("");
    setTimeout(() => scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" }), 60);
  };
  const changeEditSection = (idx, body) =>
    setEditSections((ds) => ds.map((d, i) => (i === idx ? { ...d, body } : d)));
  const cancelEdit = () => {
    setEditing(false);
    setEditSections(null);
  };
  const commitEdit = () => {
    saveEditedVersion(editSections);
    setEditing(false);
    setEditSections(null);
    setTimeout(() => scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" }), 60);
  };

  const switchTo = (id) => {
    if (id === selectedId) {
      setMobileListOpen(false);
      return;
    }
    if (recording) stopRecording();
    setNoteOpen(false);
    setNoteText("");
    setVisitMenuOpen(false);
    setEditing(false);
    setEditSections(null);
    setDetailId(null);
    setListVersionId(null);
    setSourceQuery(null);
    setSelPopup(null);
    setConfirmDelete(null);
    setRenaming(false);
    setConfirmClear(false);
    setMobileListOpen(false);
    /* prázdný koncept se při odchodu tiše zahodí */
    setVisits((vs) => {
      const cur = vs.find((v) => v.id === selectedId);
      if (cur && cur.isDraft && cur.id !== id && cur.inputs.length === 0 && cur.versions.length === 0)
        return vs.filter((v) => v.id !== cur.id);
      return vs;
    });
    setSelectedId(id);
  };

  const openDraft = () => {
    const existingEmpty = visits.find(
      (v) => v.isDraft && v.inputs.length === 0 && v.versions.length === 0
    );
    if (existingEmpty && existingEmpty.id !== selectedId) return switchTo(existingEmpty.id);
    if (existingEmpty) return;
    const c = newConcept();
    setVisits((vs) => [c, ...vs]);
    switchTo(c.id);
  };

  const clearDraft = () => {
    patchVisit(visit.id, (v) => ({ ...v, inputs: [] }));
    setDetailId(null);
    setVisitMenuOpen(false);
  };

  const commitRename = () => {
    const name = renameVal.trim();
    if (name) patchVisit(visit.id, (v) => ({ ...v, name }));
    setRenaming(false);
  };

  const deleteVisit = () => {
    setVisitMenuOpen(false);
    setConfirmVisitDelete(visit);
  };

  const confirmVisitDeleteNow = () => {
    const target = confirmVisitDelete;
    if (!target) return;
    setConfirmVisitDelete(null);
    setDetailId(null);
    setListVersionId(null);
    setSourceQuery(null);
    const c = newConcept();
    setVisits((vs) => [c, ...vs.filter((v) => v.id !== target.id)]);
    setSelectedId(c.id);
    setToast(`Návštěva „${target.name}“ byla smazána`);
    setEditing(false);
    setEditSections(null);
    setVisitMenuOpen(false);
  };

  /* --- rozložení --------------------------------------------------- */
  const docked = visit && (isMobile || visit.versions.length > 0 || generating);

  const lastIds = visit?.lastGeneratedInputIds || [];
  const curIds = visit ? visit.inputs.map(inputSig) : [];
  const inputsDirty =
    curIds.length !== lastIds.length || curIds.some((sig) => !lastIds.includes(sig));
  const typeDirty =
    !!visit && visit.versions.length > 0 && visit.visitType !== visit.versions[0].visitType;
  const canGenerate = !!visit && visit.inputs.length > 0 && (inputsDirty || typeDirty);

  useLayoutEffect(() => {
    if (!docked) return;
    const el = composerRef.current;
    const prev = composerPrevRect.current;
    composerPrevRect.current = null;
    if (!el || !prev) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const dy = prev.top - el.getBoundingClientRect().top;
    if (Math.abs(dy) < 2) return;
    el.style.transition = "none";
    el.style.transform = `translateY(${dy}px)`;
    el.getBoundingClientRect(); /* vynucený reflow */
    el.style.transition = "transform .5s cubic-bezier(.4,0,.2,1)";
    el.style.transform = "translateY(0)";
    const t = setTimeout(() => {
      el.style.transition = "";
      el.style.transform = "";
    }, 550);
    return () => clearTimeout(t);
  }, [docked]);

  const isRec = !!recording;
  useLayoutEffect(() => {
    const store = isRec ? recFlipRects.current : recFlipBackRects.current;
    if (isRec) recFlipRects.current = null;
    else recFlipBackRects.current = null;
    if (!store || !composerRef.current) return;
    const targetAttr = isRec ? "data-flip-to" : "data-flip-from";
    ["note", "file"].forEach((k) => {
      const el = composerRef.current.querySelector(`[${targetAttr}="${k}"]`);
      const from = store[k];
      if (!el || !from) return;
      const to = el.getBoundingClientRect();
      const dx = from.left - to.left;
      const dy = from.top - to.top;
      if (!dx && !dy) return;
      el.style.transition = "none";
      el.style.transform = `translate(${dx}px, ${dy}px)`;
      requestAnimationFrame(() => {
        el.style.transition = "transform .34s cubic-bezier(.2,.7,.2,1)";
        el.style.transform = "";
        setTimeout(() => {
          el.style.transition = "";
        }, 400);
      });
    });
  }, [isRec]);

  const findInput = (id) => {
    if (!visit || !id) return null;
    const live = visit.inputs.find((i) => i.id === id);
    if (live) return live;
    for (const ver of visit.versions) {
      const m = ver.inputsMeta.find((x) => x.id === id);
      if (m) return m;
    }
    return null;
  };
  const detailInput = findInput(detailId);
  const listVersion =
    listVersionId === "live" && visit
      ? { id: "live", live: true, number: null, inputsMeta: visit.inputs }
      : visit
      ? visit.versions.find((v) => v.id === listVersionId) || null
      : null;
  const sourceVersion =
    sourceQuery && visit
      ? visit.versions.find((v) => v.id === sourceQuery.versionId) || null
      : null;
  const panelData = detailInput
    ? { type: "input", input: detailInput }
    : sourceVersion
    ? { type: "source", quote: sourceQuery.quote, version: sourceVersion }
    : listVersion
    ? { type: "list", version: listVersion }
    : null;
  if (panelData) lastDetailRef.current = panelData;
  const panelShown = panelData || lastDetailRef.current;
  const panelOpen = !!panelData;

  const toggleDetail = (id) => {
    setListVersionId(null);
    setSourceQuery(null);
    setDetailId((d) => (d === id ? null : id));
  };
  const toggleList = (verId) => {
    setDetailId(null);
    setSourceQuery(null);
    setListVersionId((l) => (l === verId ? null : verId));
  };
  const closePanel = () => {
    setDetailId(null);
    setListVersionId(null);
    setSourceQuery(null);
  };

  const handleTextSelect = (text, rect, versionId) => {
    setSelPopup({ text, versionId, x: rect.left + rect.width / 2, y: rect.top });
  };
  const openSource = () => {
    if (!selPopup) return;
    setDetailId(null);
    setListVersionId(null);
    setSourceQuery({ quote: selPopup.text, versionId: selPopup.versionId });
    setSelPopup(null);
    window.getSelection()?.removeAllRanges();
  };

  const pillsRow = visit && visit.inputs.length > 0 && (
    <div className="pills-row">
      {visit.inputs.map((inp) => (
        <InputPill
          key={inp.id}
          input={inp}
          onRemove={askRemoveInput}
          onOpen={toggleDetail}
          active={inp.id === detailId}
        />
      ))}
    </div>
  );

  const composerMode = editing ? "edit" : recording ? "recording" : noteOpen ? "note" : "default";

  const editDirty =
    editing &&
    !!editSections &&
    !!visit?.versions[0] &&
    editSections.some((s, i) => s.body !== visit.versions[0].sections[i]?.body);

  const composerCore =
    composerMode === "edit" ? (
      editMode === "dictate" ? (
        <div className="dictate-bar">
          <button
            className="circle-btn circle-btn--ghost"
            onClick={cancelEdit}
            aria-label="Zavřít úpravy"
          >
            <X size={18} />
          </button>
          <div className={`dictate-field ${dictListening ? "dictate-field--on" : ""}`}>
            {dictListening && (
              <span className="dictate-wave" aria-hidden="true">
                <span className="rec-dot" />
                <Waveform bars={11} />
              </span>
            )}
            <input
              autoFocus
              value={dictText}
              placeholder={
                dictListening
                  ? "Poslouchám… řekněte, co mám ve zprávě změnit"
                  : "Řekněte nebo napište, co chcete ve zprávě změnit…"
              }
              onChange={(e) => setDictText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && applyDictation()}
            />
            <button
              className={`dictate-stop ${dictListening ? "" : "dictate-stop--idle"}`}
              onClick={toggleDictListen}
            >
              {dictListening ? (
                <>
                  <Square size={12} fill="currentColor" /> Zastavit
                </>
              ) : (
                <>
                  <Mic size={14} /> Diktovat
                </>
              )}
            </button>
          </div>
          <button
            className="dictate-send"
            disabled={!dictText.trim()}
            onClick={applyDictation}
            aria-label="Použít úpravu"
          >
            <ArrowUp size={18} />
          </button>
          <button className="dictate-manual" onClick={startManualEdit}>
            Upravit text ručně
          </button>
        </div>
      ) : (
        <div className="composer-bottom">
          <span className="edit-hint">
            <Pencil size={15} /> Ruční úprava zprávy
          </span>
          <div className="composer-bottom-right">
            <button className="btn-ghost" onClick={cancelEdit}>
              Zrušit změny
            </button>
            <button className="btn-dark" disabled={!editDirty} onClick={commitEdit}>
              Uložit jako novou verzi
            </button>
          </div>
        </div>
      )
    ) : composerMode === "recording" ? (
      <>
        <RecordingRow
          seconds={recording.seconds}
          onStop={() => stopRecording()}
          onStopAndGenerate={() => stopRecording(true)}
          onAddNote={() => setNoteOpen(true)}
          onAddFile={handleAddFile}
          inputCount={visit.inputs.length}
        />
        {noteOpen && (
          <>
            <div className="composer-hr" />
            <NoteEditor
              value={noteText}
              onChange={setNoteText}
              onAdd={addNote}
              onCancel={cancelNote}
            />
          </>
        )}
      </>
    ) : composerMode === "note" ? (
      <NoteEditor value={noteText} onChange={setNoteText} onAdd={addNote} onCancel={cancelNote} />
    ) : docked ? (
      <>
        <div className="composer-bottom composer-bottom--v3">
          <TypeSelect selected={visit.visitType} onSelect={selectType} />

          <span className="addmenu-wrap">
            <button
              className="btn-ghost"
              onClick={() => setAddMenuOpen((o) => !o)}
              aria-expanded={addMenuOpen}
            >
              <Plus size={16} /> Přidat vstup <ChevronDown size={14} />
            </button>
            {addMenuOpen && (
              <div className="popover popover--up">
                <button
                  className="popover-item"
                  onClick={() => {
                    setAddMenuOpen(false);
                    startRecording();
                  }}
                >
                  <Mic size={16} className="ic-audio" /> Nahrávat
                </button>
                <button
                  className="popover-item"
                  onClick={() => {
                    setAddMenuOpen(false);
                    setNoteOpen(true);
                  }}
                >
                  <StickyNote size={16} className="ic-note" /> Poznámka
                </button>
                <button
                  className="popover-item"
                  onClick={() => {
                    setAddMenuOpen(false);
                    handleAddFile();
                  }}
                >
                  <Paperclip size={16} className="ic-file" /> Příloha
                </button>
              </div>
            )}
          </span>

          <span className="bottom-spacer" />

          {visit.versions.length === 0 ? (
            canGenerate && (
              <button className="btn-dark" disabled={generating} onClick={generate}>
                <Sparkles size={16} /> Vygenerovat zprávu
              </button>
            )
          ) : (
            <>
          <button className="btn-tint btn-tint--edit" onClick={startEdit}>
            <Pencil size={15} /> Upravit
          </button>
          {canGenerate ? (
            <>
              <CopyButton
                text={visit.versions[0] ? visit.versions[0].sections.map((s) => `${s.title}\n${s.body}`).join("\n\n") : ""}
                label="Kopírovat"
              />
              <button className="btn-dark" disabled={generating} onClick={generate}>
                <Sparkles size={16} /> Vygenerovat zprávu
              </button>
            </>
          ) : (
            <CopyButton
              dark
              text={visit.versions[0] ? visit.versions[0].sections.map((s) => `${s.title}\n${s.body}`).join("\n\n") : ""}
              label="Kopírovat"
            />
          )}
            </>
          )}
        </div>
      </>
    ) : (
      <>
        <TypeChips
          recent={visibleTypes}
          more={moreTypes}
          selected={visit?.visitType}
          onSelect={selectType}
          isMobile={isMobile}
        />
        <div className="actions-col">
          <span className="chips-label">Vstupy pro zprávu:</span>
          <ComposerActions
            fill
            onRecord={startRecording}
            onNote={() => setNoteOpen(true)}
            onFile={handleAddFile}
          />
        </div>
      </>
    );

  const generateBtn = canGenerate && composerMode === "default" && (
    <button className="btn-dark" disabled={generating} onClick={generate}>
      <Sparkles size={16} /> Vygenerovat zprávu
    </button>
  );

  const pillsBar = pillsRow && (
    <div className="pills-bar">
      {pillsRow}
      {visit && visit.versions.length === 0 && generateBtn}
    </div>
  );

  const headerEl = visit && (
    <header className="visit-header">
      <div style={{ minWidth: 0, flex: 1 }}>
        {renaming ? (
          <input
            className="visit-h1-input"
            autoFocus
            value={renameVal}
            onChange={(e) => setRenameVal(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitRename();
              if (e.key === "Escape") setRenaming(false);
            }}
          />
        ) : (
          <h1
            className="visit-h1--editable"
            title="Kliknutím přejmenujete"
            onClick={() => {
              setRenameVal(visit.name);
              setRenaming(true);
            }}
          >
            {visit.name}
          </h1>
        )}
        <span className="visit-header-time">
          {visit.isDraft ? "Návštěva se založí vygenerováním první zprávy" : visit.time}
        </span>
      </div>

      {visit.isDraft ? (
        visit.inputs.length > 0 && (
          <button className="btn-ghost btn-ghost--danger" onClick={() => setConfirmClear(true)}>
            <Trash2 size={15} /> Zahodit vstupy
          </button>
        )
      ) : (
        <span className="kebab-wrap">
          <button
            className="circle-btn circle-btn--ghost"
            onClick={() => setVisitMenuOpen((o) => !o)}
            aria-label="Možnosti návštěvy"
          >
            <MoreVertical size={18} />
          </button>
          {visitMenuOpen && (
            <>
              <div className="backdrop" onClick={() => setVisitMenuOpen(false)} />
              <div className="popover popover--right">
                <button className="popover-item" onClick={() => setVisitMenuOpen(false)}>
                  <Download size={14} /> Exportovat PDF
                </button>
                <button className="popover-item popover-item--danger" onClick={deleteVisit}>
                  <Trash2 size={14} /> Smazat návštěvu
                </button>
              </div>
            </>
          )}
        </span>
      )}
    </header>
  );

  return (
    <div className="app" onMouseDown={() => selPopup && setSelPopup(null)}>
      <style>{CSS}</style>

      {/* --- levý rail ------------------------------------------------ */}
      <nav className="rail">
        <div className="rail-logo">
          <LogoMark />
        </div>
        <button className="rail-btn">
          <span className="rail-ic rail-ic--active">
            <ClipboardList size={20} />
          </span>
          Návštěvy
        </button>
        <button className="rail-btn">
          <span className="rail-ic">
            <LayoutTemplate size={20} />
          </span>
          Šablony
        </button>
        <button className="rail-btn">
          <span className="rail-ic">
            <Plug size={20} />
          </span>
          Propojení
        </button>
        {/* v3: Licence jen v době trialu (mock: skryto) */}
        <div className="rail-spacer" />
        <Tip text="Nápověda">
          <button className="rail-btn rail-btn--quiet" aria-label="Nápověda">
            <HelpCircle size={20} />
          </button>
        </Tip>
        <Tip text="Kontaktujte nás">
          <button className="rail-btn rail-btn--quiet" aria-label="Kontaktujte nás">
            <Mail size={20} />
          </button>
        </Tip>
        <div className="rail-avatar" title="Ondřej Regál">
          OR
        </div>
      </nav>

      {/* --- panel se seznamem --------------------------------------- */}
      {isMobile && (
        <header className="mobile-topbar">
          <LogoMark size={26} />
          <button className="topbar-btn" onClick={() => setMobileListOpen(true)}>
            <Menu size={18} /> Návštěvy
          </button>
        </header>
      )}

      <aside className="listpanel">
        <button className="btn-new" onClick={openDraft}>
          <Plus size={17} /> Nová návštěva
        </button>
        <div className="search">
          <Search size={15} />
          <input
            placeholder="Hledat návštěvu…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button className="search-clear" onClick={() => setQuery("")}>
              <X size={13} />
            </button>
          )}
        </div>
        <div className="visitlist">
          {["Dnes", "Včera", "Starší"].map(
            (g) =>
              groups[g].length > 0 && (
                <div key={g}>
                  <div className="group-label">{g}</div>
                  {groups[g].map((v) => (
                    <button
                      key={v.id}
                      className={`visit-item ${v.id === selectedId ? "visit-item--active" : ""}`}
                      onClick={() => switchTo(v.id)}
                    >
                      <span className="visit-col">
                        <span className="visit-name">{v.name}</span>
                        <span className="visit-meta">
                          <span className="visit-time">
                            {v.time.replace("Dnes · ", "").replace("Včera · ", "")}
                          </span>
                          <span className="visit-meta-dot">·</span>
                          <span className="visit-meta-type">
                            <TypeIcon type={v.visitType} size={13} /> {v.visitType}
                          </span>
                          {v.isDraft && <span className="concept-badge">Koncept</span>}
                          {v.transferred && (
                            <span className="nis-badge">
                              <Check size={11} /> NIS
                            </span>
                          )}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              )
          )}
          {filtered.length === 0 && (
            <div className="list-empty">Žádná návštěva neodpovídá hledání.</div>
          )}
        </div>

        <div className="onb-card">
          <div className="onb-head">
            Začínáme <span className="onb-count">2 / 4</span>
          </div>
          <div className="onb-bar">
            <div className="onb-bar-fill" style={{ width: "50%" }} />
          </div>
          <ul className="onb-list">
            <li className="onb-done">
              <Check size={13} /> Povolit mikrofon
            </li>
            <li className="onb-done">
              <Check size={13} /> První vygenerovaná zpráva
            </li>
            <li>
              <Plug size={13} /> Připojit NIS
            </li>
            <li>
              <LayoutTemplate size={13} /> Vyzkoušet vlastní šablonu
            </li>
          </ul>
        </div>
      </aside>

      {/* --- hlavní plocha ------------------------------------------- */}
      <main className="main">
        {!visit ? (
          <div className="center-wrap">
            <p className="empty-hint">Vyberte návštěvu, nebo založte novou.</p>
          </div>
        ) : (
          <>
            {docked ? (
              <>
                <div className="report-scroll" ref={scrollRef}>
                  {headerEl}
                  {isMobile && !generating && visit.versions.length === 0 && (
                    <p className="empty-hint empty-hint--draft">
                      Nahrajte návštěvu, přidejte poznámku nebo vyfoťte dokument — poté
                      vygenerujte zprávu.
                    </p>
                  )}
                  {generating && <SkeletonReport visitType={visit.visitType} />}
                  {!generating && visit.versions[0] && (
                    <ReportCard
                      key={visit.versions[0].id}
                      version={visit.versions[0]}
                      isNewest
                      editing={editing}
                      editSections={editSections}
                      onEditChange={changeEditSection}
                      onStartEdit={startEdit}
                      onFeedback={(f) => setFeedback(visit.versions[0].id, f)}
                      onToggleList={toggleList}
                      activeListId={listVersionId}
                      onTextSelect={(t, r) => handleTextSelect(t, r, visit.versions[0].id)}
                      liveInputs={visit.inputs}
                    />
                  )}
                  {(() => {
                    const history = generating ? visit.versions : visit.versions.slice(1);
                    if (history.length === 0) return null;
                    const open = !!historyOpen[visit.id];
                    return (
                      <>
                        <button
                          className="hist-toggle"
                          onClick={() =>
                            setHistoryOpen((h) => ({ ...h, [visit.id]: !h[visit.id] }))
                          }
                          aria-expanded={open}
                        >
                          {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                          <History size={17} /> Historie verzí
                          <span className="hist-heading-count">
                            {history.length}{" "}
                            {history.length === 1
                              ? "starší verze"
                              : history.length < 5
                              ? "starší verze"
                              : "starších verzí"}
                          </span>
                        </button>
                        {open &&
                          history.map((ver) => (
                            <ReportCard
                              key={ver.id}
                              version={ver}
                              isNewest={false}
                              onToggleList={toggleList}
                              activeListId={listVersionId}
                            />
                          ))}
                      </>
                    );
                  })()}
                </div>
                <div className="composer composer--docked" ref={composerRef}>
                  <AnimatedHeight>
                    <div key={composerMode} className="fade-swap">
                      {(composerMode === "default" || composerMode === "recording") && pillsBar}
                      {(composerMode === "default" || composerMode === "recording") && pillsBar && (
                        <div className="composer-hr" />
                      )}
                      {composerCore}
                    </div>
                  </AnimatedHeight>
                </div>
              </>
            ) : (
              <div className="center-wrap">
                <div className="center-stack">
                  {headerEl}
                  <div className="composer composer--center" ref={composerRef}>
                    <AnimatedHeight>
                      <div key={composerMode} className="fade-swap">
                        {(composerMode === "default" || composerMode === "recording") && pillsBar}
                        {(composerMode === "default" || composerMode === "recording") && pillsBar && (
                          <div className="composer-hr" />
                        )}
                        {composerCore}
                      </div>
                    </AnimatedHeight>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      <aside className={`detail-panel ${panelOpen ? "detail-panel--open" : ""}`}>
        {panelShown && panelShown.type === "input" && (
          <InputDetailPanel
            input={panelShown.input}
            onBack={listVersionId || sourceQuery ? () => setDetailId(null) : undefined}
            onClose={closePanel}
            onSaveNote={
              panelShown.input.kind === "note" &&
              (!listVersionId || listVersionId === "live") &&
              !sourceQuery &&
              visit &&
              visit.inputs.some((i) => i.id === panelShown.input.id)
                ? saveNoteEdit
                : undefined
            }
            onDelete={
              (!listVersionId || listVersionId === "live") &&
              !sourceQuery &&
              visit &&
              visit.inputs.some((i) => i.id === panelShown.input.id)
                ? askRemoveInput
                : undefined
            }
          />
        )}
        {panelShown && panelShown.type === "source" && (
          <SourcePanel
            quote={panelShown.quote}
            version={panelShown.version}
            onOpenInput={(id) => setDetailId(id)}
            onClose={closePanel}
          />
        )}
        {panelShown && panelShown.type === "list" && (
          <InputListPanel
            version={panelShown.version}
            onOpenInput={(id) => setDetailId(id)}
            onClose={closePanel}
          />
        )}
      </aside>

      {isMobile && mobileListOpen && (
        <div className="mobile-list">
          <div className="mobile-list-head">
            <span>Návštěvy</span>
            <button
              className="circle-btn circle-btn--ghost"
              onClick={() => setMobileListOpen(false)}
              aria-label="Zavřít seznam"
            >
              <X size={20} />
            </button>
          </div>
          <button className="btn-new" onClick={openDraft}>
            <Plus size={17} /> Nová návštěva
          </button>
          <div className="search">
            <Search size={15} />
            <input
              placeholder="Hledat návštěvu…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="visitlist">
            {["Dnes", "Včera", "Starší"].map(
              (g) =>
                groups[g].length > 0 && (
                  <div key={g}>
                    <div className="group-label">{g}</div>
                    {groups[g].map((v) => (
                      <button
                        key={v.id}
                        className={`visit-item ${v.id === selectedId ? "visit-item--active" : ""}`}
                        onClick={() => switchTo(v.id)}
                      >
                        <span className="visit-col">
                          <span className="visit-name">{v.name}</span>
                          <span className="visit-meta">
                            <span className="visit-time">
                              {v.time.replace("Dnes · ", "").replace("Včera · ", "")}
                            </span>
                            <span className="visit-meta-dot">·</span>
                            <span className="visit-meta-type">
                              <TypeIcon type={v.visitType} size={13} /> {v.visitType}
                            </span>
                            {v.isDraft && <span className="concept-badge">Koncept</span>}
                            {v.transferred && (
                              <span className="nis-badge">
                                <Check size={11} /> NIS
                              </span>
                            )}
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                )
            )}
          </div>
        </div>
      )}

      {isMobile && recording && visit && (
        <div className="rec-overlay">
          <span className="rec-live">
            <span className="rec-dot" /> Nahrávání
          </span>
          <div className="rec-overlay-timer">{fmtDur(recording.seconds)}</div>
          <Waveform bars={26} />
          {visit.inputs.length > 0 && (
            <div className="pills-row rec-overlay-pills">
              {visit.inputs.map((inp) => (
                <InputPill key={inp.id} input={inp} readOnly />
              ))}
            </div>
          )}
          <div className="rec-overlay-adds">
            <button className="input-btn input-btn--note" onClick={() => setNoteOpen(true)}>
              <StickyNote size={16} className="ic-note" /> Poznámka
            </button>
            <button className="input-btn input-btn--file" onClick={handleAddFile}>
              <Paperclip size={16} className="ic-file" /> Příloha
            </button>
          </div>
          {noteOpen && (
            <NoteEditor
              value={noteText}
              onChange={setNoteText}
              onAdd={addNote}
              onCancel={cancelNote}
            />
          )}
          <div className="rec-overlay-actions">
            <button className="btn-dark rec-big" onClick={() => stopRecording(true)}>
              <Sparkles size={15} /> Ukončit a vygenerovat
            </button>
            <button className="btn-outline" onClick={() => stopRecording()}>
              <Check size={15} /> Uložit nahrávku
            </button>
          </div>
        </div>
      )}

      {attachOpen && (
        <>
          <div className="sheet-backdrop" onClick={() => setAttachOpen(false)} />
          <div className="sheet">
            <div className="sheet-handle" />
            <div className="sheet-title">Přidat přílohu</div>
            <button
              className="popover-item"
              onClick={() => {
                addFile();
                setAttachOpen(false);
              }}
            >
              <Camera size={17} /> Vyfotit dokument
            </button>
            <button
              className="popover-item"
              onClick={() => {
                addFile();
                setAttachOpen(false);
              }}
            >
              <FileImage size={17} /> Vybrat z galerie
            </button>
          </div>
        </>
      )}

      {selPopup && (
        <button
          className="sel-popup"
          style={{ left: selPopup.x, top: selPopup.y }}
          onMouseDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
          onClick={openSource}
        >
          <Search size={15} /> Odkud se to vzalo?
        </button>
      )}

      {confirmClear && visit && (
        <div className="modal-backdrop" onClick={() => setConfirmClear(false)}>
          <div
            className="modal"
            role="alertdialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-title">Zahodit vstupy?</div>
            <p className="modal-text">
              Odstraní se {visit.inputs.length} {vstupyWord(visit.inputs.length)} tohoto
              konceptu. Tato akce je nevratná.
            </p>
            <div className="modal-actions">
              <button className="btn-tint" onClick={() => setConfirmClear(false)}>
                Zrušit
              </button>
              <button
                className="btn-danger"
                onClick={() => {
                  setConfirmClear(false);
                  clearDraft();
                }}
              >
                Zahodit
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="toast" role="status">
          <Check size={15} /> {toast}
        </div>
      )}

      {confirmVisitDelete && (
        <div className="modal-backdrop" onClick={() => setConfirmVisitDelete(null)}>
          <div
            className="modal"
            role="alertdialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-title">Smazat návštěvu?</div>
            <p className="modal-text">
              Opravdu chcete smazat návštěvu „{confirmVisitDelete.name}“ včetně všech verzí
              zprávy a vstupů? Tato akce je nevratná.
            </p>
            <div className="modal-actions">
              <button className="btn-tint" onClick={() => setConfirmVisitDelete(null)}>
                Zrušit
              </button>
              <button className="btn-danger" onClick={confirmVisitDeleteNow}>
                Smazat
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmDelete && (
        <div className="modal-backdrop" onClick={() => setConfirmDelete(null)}>
          <div
            className="modal"
            role="alertdialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-title">
              Smazat{" "}
              {confirmDelete.kind === "audio"
                ? "nahrávku"
                : confirmDelete.kind === "note"
                ? "poznámku"
                : "přílohu"}
              ?
            </div>
            <p className="modal-text">
              Opravdu chcete smazat{" "}
              {confirmDelete.kind === "audio"
                ? "nahrávku"
                : confirmDelete.kind === "note"
                ? "poznámku"
                : "přílohu"}
              {confirmDelete.kind !== "note" && <> „{confirmDelete.label}“</>}? Tato akce je
              nevratná.
            </p>
            <div className="modal-actions">
              <button className="btn-tint" onClick={() => setConfirmDelete(null)}>
                Zrušit
              </button>
              <button className="btn-danger" onClick={confirmRemove}>
                Smazat
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Styly                                                              */
/* ------------------------------------------------------------------ */

const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@300;400;500;600;700&display=swap');
:root{
  --cream:#FAF7F4;
  --panel:#FFFFFF;
  --line:#CBD5EE;
  --navy:#394E71;
  --navy-strong:#394E71;
  --muted:#62708C;
  --chip:#E1E8FB;
  --chip-hover:#D6E0FA;
  --chip-selected:#394E71;
  --coral:#FFBCB0;
  --coral-soft:#FFD5CC;
  --red:#E8503A;
  --lav:#B5C5F4;
  --primary:#394E71;
}
*{box-sizing:border-box;margin:0;padding:0}
button{font-family:inherit;cursor:pointer}
textarea,input{font-family:inherit;color-scheme:light}
.composer--docked .rec-actions .btn-outline,.composer--docked .rec-actions .btn-dark{height:42px;box-sizing:border-box;padding-top:0;padding-bottom:0}
.app{
  display:flex;height:100vh;background:var(--cream);color:var(--navy);
  font-family:'Hanken Grotesk',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;
  overflow:hidden;
}
.lucide{stroke-width:1.75}

/* --- rail --- */
.rail{width:92px;display:flex;flex-direction:column;align-items:center;padding:22px 0 20px;gap:14px;flex-shrink:0}
.rail-logo{color:var(--navy);margin-bottom:14px}
.rail-btn{display:flex;flex-direction:column;align-items:center;gap:5px;background:none;border:none;color:var(--navy);font-size:12.5px;font-weight:600}
.rail-ic{width:46px;height:46px;border-radius:50%;display:flex;align-items:center;justify-content:center;transition:background .15s}
.rail-btn:hover .rail-ic{background:#EEF0FA}
.rail-ic--active{background:var(--chip)}
.rail-btn--quiet{opacity:.85;padding:6px}
.rail .tip-bubble{width:auto;white-space:nowrap;left:6px;transform:none;bottom:calc(100% + 7px)}
.rail .tip:hover .tip-bubble{transform:none}
/* kompaktní tooltip u ikony typu v seznamu návštěv */
.visit-item .tip-bubble{width:auto;max-width:230px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;left:0;transform:translateY(3px);bottom:calc(100% + 5px);padding:6px 11px;font-size:11.5px;border-radius:9px}
.visit-item .tip:hover .tip-bubble{transform:translateY(0)}
.rail-spacer{flex:1}
.rail-avatar{width:38px;height:38px;border-radius:50%;background:var(--chip);display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700}

/* --- list panel --- */
.listpanel{width:296px;flex-shrink:0;background:var(--panel);border:1px solid var(--line);border-radius:25px;margin:14px 0;display:flex;flex-direction:column;padding:18px 16px;box-shadow:0 2px 14px rgba(44,71,103,.05)}
.btn-new{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:13px;border:none;border-radius:999px;background:#E9EDFC;color:var(--navy);font-size:15px;font-weight:700;transition:background .15s}
.btn-new:hover{background:var(--chip-hover)}
.draft-badge{margin-left:4px;background:var(--coral);color:var(--navy-strong);border-radius:999px;min-width:21px;height:21px;display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;padding:0 6px}
.search{display:flex;align-items:center;gap:8px;margin-top:12px;padding:9px 14px;border:1px solid var(--line);border-radius:999px;color:var(--muted)}
.search input{border:none;outline:none;background:none;flex:1;font-size:13.5px;color:var(--navy)}
.search input::placeholder{color:var(--muted)}
.search-clear{border:none;background:none;color:var(--muted);display:flex}
.visitlist{margin-top:14px;overflow-y:auto;flex:1;padding-right:2px}
.group-label{font-size:12px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.06em;margin:12px 6px 6px}
.visit-item{display:flex;align-items:flex-start;justify-content:flex-start;text-align:left;width:100%;padding:10px 12px;border:none;background:none;border-radius:14px;font-size:15px;transition:background .12s}
.visit-item .visit-type-ic{margin-top:3px}
.visit-col{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}
.visit-meta{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:12px;color:#62708C}
.visit-meta-dot{opacity:.6}
.visit-meta-type{display:inline-flex;align-items:center;gap:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:160px}
.visit-meta-type svg{flex-shrink:0}
.nis-badge{display:inline-flex;align-items:center;gap:3px;font-size:10.5px;font-weight:700;background:#EAF4EE;color:#2F6B4A;border-radius:999px;padding:2px 8px;flex-shrink:0}
.visit-item:hover{background:#F2F4FC}
.visit-item--active{background:var(--chip)}
.visit-name{font-weight:600;color:var(--navy);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.visit-time{font-size:12.5px;color:var(--muted)}
.list-empty{padding:18px 8px;font-size:13.5px;color:var(--muted)}

/* --- main --- */
.main{flex:1;display:flex;flex-direction:column;min-width:0;padding:22px 30px 16px 26px}
.visit-header{display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:8px;width:min(780px,100%);margin-left:auto;margin-right:auto}
.visit-h1--editable{cursor:text;border-radius:10px;margin-left:-8px;padding:0 8px;transition:background .13s}
.visit-h1--editable:hover{background:#F2F4FC}
.visit-h1-input{font-size:32px;font-weight:400;letter-spacing:-.01em;line-height:1.12;color:var(--navy);font-family:inherit;border:none;outline:none;background:#F2F4FC;border-radius:10px;margin-left:-8px;padding:0 8px;width:100%;max-width:420px;margin-bottom:3px}
.btn-ghost--danger{color:#C43D2A}
.btn-ghost--danger:hover{background:#FBEFEC}
.visit-header h1{font-size:32px;font-weight:400;letter-spacing:-.01em;color:var(--navy);line-height:1.12;margin-bottom:3px}
.visit-header-time{display:block;font-size:14px;line-height:1.4;color:var(--muted)}
.kebab-wrap{position:relative}
.center-wrap{flex:1;display:flex;align-items:center;justify-content:center;min-height:0}
.center-stack{width:100%;display:flex;flex-direction:column;gap:10px}
.empty-hint{color:var(--muted);font-size:15px}

/* --- composer --- */
.composer{background:var(--panel);border-radius:25px;box-shadow:0 6px 24px rgba(44,71,103,.08);padding:20px 24px;width:min(820px,100%);margin:0 auto}
.composer--docked{margin-top:10px;flex-shrink:0;padding:12px;border-radius:33px;box-shadow:0 3px 14px rgba(44,71,103,.07)}
.composer--docked .btn-record{padding:10px 18px;font-size:14px}
.composer--docked .btn-stop{padding:10px 22px}
.composer--docked .circle-btn{width:40px;height:40px}
.composer--docked .typeselect{padding:9px 12px;font-size:13.5px;margin-left:0}
.composer--docked .btn-dark{padding:11px 18px;font-size:14px}
.composer--docked .input-btn{padding:9px 15px;font-size:13.5px}
.composer--docked .composer-hr{margin:10px -4px}
.composer--docked .rec-timer{font-size:20px}
.composer--docked .waveform{height:30px}
.composer-hr{height:1px;background:var(--line);margin:16px -6px}
.composer-split{display:flex;align-items:flex-start;gap:22px}
.actions-col{display:flex;flex-direction:column;margin-top:18px}
.composer--docked .actions-col{margin-top:0}
.bottom-col{display:flex;flex-direction:column;align-items:flex-start}
.composer--docked .chips-label{font-size:12px;margin-bottom:6px}
.inputs-row{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}
.composer-divider{width:1px;align-self:stretch;background:var(--line)}
.chips-wrap{margin-top:0;min-width:0}
.chips-label{display:block;font-size:13px;font-weight:600;color:#62708C;margin-bottom:9px}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chip{display:inline-flex;align-items:center;gap:7px;border:1px solid var(--line);border-radius:999px;padding:6px 14px;background:transparent;color:var(--navy);font-size:13px;font-weight:600;transition:background .13s,border-color .13s}
.chip:hover{background:#F2F4FC;border-color:var(--chip)}
.chip--selected{background:#F2F4FC;border-color:var(--navy)}
.chip-radio{width:14px;height:14px;border-radius:50%;border:1.5px solid #62708C;flex-shrink:0;display:flex;align-items:center;justify-content:center;transition:border-color .13s}
.chip--selected .chip-radio{border-color:var(--navy)}
.chip-radio-dot{width:7px;height:7px;border-radius:50%;background:var(--navy)}
.chip-ic{display:flex;color:#62708C}
.chip--selected .chip-ic{color:var(--navy)}
.chip--more{display:inline-flex;align-items:center;gap:4px;color:#62708C}
.chip-more-wrap,.typeselect-wrap{position:relative;display:inline-flex}
.composer-actions{display:flex;align-items:center;gap:12px}
.composer-actions--fill{width:100%}
.composer-actions--fill .input-btn{flex:1;justify-content:center;padding:14px 18px;font-size:14.5px}
.btn-record{display:flex;align-items:center;gap:9px;border:none;border-radius:999px;background:var(--coral);color:var(--navy-strong);padding:14px 24px;font-size:15.5px;font-weight:700;transition:filter .13s}
.btn-record:hover{filter:brightness(1.04)}
.btn-stop{padding:14px 28px}
.circle-btn{width:48px;height:48px;border-radius:50%;border:1.5px solid var(--line);background:transparent;color:var(--navy);display:flex;align-items:center;justify-content:center;transition:background .13s,border-color .13s}
.circle-btn:hover{background:#F2F4FC}
.circle-btn--ghost{border-color:transparent}
.circle-btn--ghost:hover{background:#EDEFF9}
.input-btn{display:flex;align-items:center;gap:8px;border:1.5px solid transparent;border-radius:999px;color:var(--navy);padding:11px 18px;font-size:14px;font-weight:700;transition:background .13s}
.input-btn--audio{background:#FFE9E4}
.input-btn--audio:hover{background:#FFDCD4}
.input-btn--note{background:#FDF4D8}
.input-btn--note:hover{background:#FBEDC2}
.input-btn--file{background:#E6ECFC}
.composer-actions--fill .input-btn--audio{background:var(--coral)}
.composer-actions--fill .input-btn--audio:hover{background:#FFAA9B}
.composer--docked .composer-actions .input-btn--audio{background:var(--coral)}
.composer--docked .composer-actions .input-btn--audio:hover{background:#FFAA9B}
.composer--docked .composer-actions .input-btn--note,
.composer--docked .composer-actions .input-btn--file{width:40px;height:40px;padding:0;border-radius:50%;justify-content:center;gap:0}
.composer--docked .composer-actions .input-btn--note .ib-label,
.composer--docked .composer-actions .input-btn--file .ib-label{display:none}
.input-btn--file:hover{background:#D9E2FA}
.ic-audio,.ic-note,.ic-file{color:var(--navy)}
.composer-generate-row{display:flex;justify-content:flex-end;margin-top:16px}
.composer-bottom{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
.composer-bottom-right{display:flex;align-items:center;gap:14px}
.typeselect{display:flex;align-items:center;gap:7px;border:1px solid transparent;border-radius:999px;background:transparent;color:var(--navy);padding:11px 14px;margin-left:-14px;font-size:14px;font-weight:700;transition:background .13s}
.typeselect:hover{background:#F2F4FC}
.btn-dark{display:flex;align-items:center;gap:8px;border:none;border-radius:999px;background:var(--primary);color:#fff;padding:14px 24px;font-size:15px;font-weight:700;transition:filter .13s}
.btn-dark:hover{filter:brightness(1.12)}
.btn-dark:disabled{opacity:.45;cursor:default}
.btn-dark--small{padding:10px 18px;font-size:13.5px}
.btn-dark--block{width:100%;justify-content:center;padding:15px 24px}
.btn-ghost{display:flex;align-items:center;gap:6px;border:none;background:none;color:var(--navy);font-size:13.5px;font-weight:700;padding:9px 13px;border-radius:999px}
.btn-ghost:hover{background:#F0F2FA}
.btn-ghost--icon{border:1.5px solid var(--line)}
.edit-hint{display:inline-flex;align-items:center;gap:8px;font-size:14px;font-weight:700;color:var(--navy)}
.anim-h{transition:height .32s cubic-bezier(.4,0,.2,1)}
.fade-swap{animation:fadeSwap .26s ease}
@keyframes fadeSwap{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion: reduce){.anim-h{transition:none}.fade-swap{animation:none}.detail-panel{transition:none}}

/* --- recording --- */
.recording-row{display:flex;align-items:center;gap:18px}
.rec-actions{display:flex;align-items:center;gap:10px;flex-shrink:0}
.rec-mini{width:40px;height:40px;border-radius:50%;border:none;background:transparent;color:var(--navy);display:flex;align-items:center;justify-content:center;transition:background .13s;flex-shrink:0;will-change:transform}
.rec-mini--note{background:#FDF4D8}
.rec-mini--note:hover{background:#FBEDC2}
.rec-mini--file{background:#E6ECFC}
.rec-mini--file:hover{background:#D9E2FA}
.rec-div{width:1px;align-self:stretch;background:var(--line);margin:0 4px}
.rec-count{font-size:12px;font-weight:700;color:var(--muted);border:1px solid var(--line);border-radius:999px;padding:4px 10px;white-space:nowrap;flex-shrink:0}
.rec-timer{display:flex;align-items:center;gap:9px;color:var(--red);font-size:26px;font-weight:700;font-variant-numeric:tabular-nums}
.waveform{flex:1;display:flex;align-items:center;justify-content:center;gap:3px;height:40px;min-width:0;overflow:hidden}
.wavebar{width:3px;border-radius:2px;background:var(--red);animation:wave 1.05s ease-in-out infinite;transform-origin:center}
@keyframes wave{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}
@media (prefers-reduced-motion: reduce){.wavebar{animation:none}}

/* --- input pills --- */
.pills-row{display:flex;flex-wrap:nowrap;gap:8px;overflow-x:auto;padding:2px 2px 4px;scrollbar-width:thin}
.pills-row::-webkit-scrollbar{height:6px}
.pills-row::-webkit-scrollbar-thumb{background:#DDE2F0;border-radius:4px}
.pills-bar{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:nowrap}
.pills-bar > .pills-row{flex:1;min-width:0}
.pill{display:inline-flex;align-items:center;gap:9px;border:1px solid var(--line);background:#fff;border-radius:12px;padding:5px 8px 5px 5px;color:var(--navy);cursor:pointer;transition:box-shadow .13s,border-color .13s;flex-shrink:0;max-width:220px}
.pill:hover{border-color:#B9C6E8}
.pill--active{border-color:var(--navy-strong);box-shadow:0 0 0 1px var(--navy-strong)}
.pill--readonly{cursor:default}
.pill--readonly:hover{border-color:var(--line)}
.pill-thumb{width:32px;height:32px;border-radius:8px;display:flex;align-items:center;justify-content:center;color:var(--navy);flex-shrink:0}
.pill--audio .pill-thumb{background:#FFE9E4}
.pill--note .pill-thumb{background:#FDF4D8}
.pill--file .pill-thumb{background:#E6ECFC}
.pill-thumb--img{background:linear-gradient(135deg,#DCE4FA,#F6EDE2)}
.pill-body{display:flex;flex-direction:column;min-width:0}
.pill-name{font-size:12.5px;font-weight:600;color:var(--navy);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pill-sub{font-size:11px;color:#62708C;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-variant-numeric:tabular-nums}
.pill-x{width:18px;height:18px;border-radius:50%;border:none;background:#E9EDF7;color:var(--navy-strong);display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity .12s,background .12s;flex-shrink:0}
.pill-x:hover{background:#D9DFF0}
.pill:hover .pill-x,.pill-x:focus-visible{opacity:1}
@media (hover: none){.pill-x{opacity:1}}

/* --- note editor --- */
.note-editor{margin-bottom:0}
.note-editor textarea{width:100%;background:#fff;border:1.5px solid var(--line);border-radius:21px;padding:12px 16px;font-size:14px;color:var(--navy);resize:vertical;outline:none}
.note-editor textarea:focus{border-color:var(--lav)}
.note-editor-actions{display:flex;justify-content:flex-end;gap:10px;margin-top:9px}

/* --- report area --- */
.report-scroll{flex:1;overflow-y:auto;min-height:0;padding:6px 0 10px;display:flex;flex-direction:column;gap:14px;scrollbar-gutter:stable both-edges}
.report-scroll > *{flex-shrink:0}
.report-card{background:transparent;border:1.5px solid #C6D2F0;border-radius:25px;padding:22px 26px 16px;box-shadow:none;width:min(780px,100%);margin:0 auto}
.report-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;margin-bottom:10px;flex-wrap:wrap}
.report-title{font-size:21px;font-weight:500;display:flex;align-items:center;gap:9px}
.report-sub{display:flex;align-items:center;gap:8px;margin-top:5px;font-size:12.5px;color:var(--muted)}
.report-sub-dot{opacity:.6}
.report-head-actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.version-pill{background:#EDF0FB;border-radius:999px;padding:3px 11px;font-size:12px;font-weight:700;color:var(--navy)}
.origin-badge{display:inline-flex;align-items:center;gap:4px;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:700}
.origin-badge--ai{background:#E6ECFC;color:#394E71}
.origin-badge--manual{background:#EAF4EE;color:#2F6B4A}
.generating-note{display:inline-flex;align-items:center;gap:6px;color:var(--muted);font-weight:600}
.provenance{display:flex;align-items:center;gap:12px;flex-wrap:wrap;background:#F6F7FC;border-radius:14px;padding:8px 12px;margin-bottom:16px}
.provenance-label{font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#62708C;white-space:nowrap}
.provenance-chips{display:flex;flex-wrap:wrap;gap:6px}
.meta-chip{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);border-radius:999px;padding:4px 11px;font-size:12px;font-weight:700;color:var(--navy);background:#fff;cursor:pointer;transition:background .13s,box-shadow .13s,border-color .13s}
.meta-chip:hover{background:#F2F4FC}
.meta-chip--active{border-color:var(--navy-strong);box-shadow:0 0 0 1px var(--navy-strong)}
.section{margin-bottom:18px}
.section:last-of-type{margin-bottom:6px}
.section-head{display:flex;align-items:center;gap:10px;margin-bottom:5px}
.section-title{font-size:15.5px;font-weight:700}
.ai-badge{display:inline-flex;align-items:center;gap:4px;border:1.5px solid var(--line);border-radius:999px;padding:3px 9px;font-size:11px;font-weight:700;color:var(--navy);opacity:.8}
.section-head .copy-btn{margin-left:auto}
.section-body{font-size:14.5px;line-height:1.6;white-space:pre-line;color:var(--navy)}
.section--muted .section-body{color:#5D6E86}
.section-edit{width:100%;border:1.5px solid var(--lav);border-radius:14px;padding:11px 13px;font-size:14.5px;line-height:1.6;color:var(--navy);resize:vertical;outline:none;background:#FBFBFE}
.edit-bar{display:flex;justify-content:flex-end;gap:10px;margin-top:6px;padding-top:14px;border-top:1px solid var(--line)}
.copy-btn{display:inline-flex;align-items:center;gap:6px;border:1.5px solid var(--line);background:none;border-radius:999px;padding:8px 15px;font-size:13px;font-weight:700;color:var(--navy);transition:background .13s}
.copy-btn:hover{background:#F2F4FC}
.copy-btn--small{border:none;padding:4px 8px;font-size:12px;color:var(--muted);letter-spacing:.02em}
.copy-btn--small:hover{color:var(--navy);background:#F2F4FC}

/* --- version history --- */
.hist-heading{width:min(780px,100%);margin:16px auto 0;display:flex;align-items:center;gap:10px;font-size:21px;font-weight:500;color:var(--navy)}
.hist-heading-count{font-size:13px;font-weight:600;color:#62708C;margin-left:2px}
.hist-card{background:transparent;border:1.5px solid #C6D2F0;border-radius:20px;padding:16px 22px 12px;width:min(780px,100%);margin:0 auto}
.hist-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:14px}
.hist-meta{font-size:12.5px;color:#62708C;font-weight:600}
.hist-spacer{flex:1}
.hist-preview{position:relative;max-height:150px;overflow:hidden}
.hist-fade{position:absolute;left:0;right:0;bottom:0;height:80px;background:linear-gradient(180deg,rgba(250,247,244,0),#FAF7F4)}
.hist-more{display:inline-flex;align-items:center;gap:5px;border:none;background:none;color:var(--navy);font-size:13px;font-weight:700;padding:8px 0 4px;cursor:pointer}
.hist-more:hover{text-decoration:underline}

/* --- skeleton --- */
.skel-lines{display:flex;flex-direction:column;gap:9px}
.skel{height:13px;border-radius:7px;background:linear-gradient(90deg,#EFF1F8 25%,#E3E7F4 37%,#EFF1F8 63%);background-size:800px 100%;animation:shimmer 1.4s infinite linear}
@keyframes shimmer{0%{background-position:-400px 0}100%{background-position:400px 0}}
@media (prefers-reduced-motion: reduce){.skel{animation:none}}

/* --- feedback --- */
.feedback-card{margin-top:16px;background:#F3F5FD;border-radius:20px;padding:15px 18px}
.feedback-card--sent{display:flex;align-items:center;gap:9px;font-weight:700;color:#2F6B4A;background:#EAF4EE}
.feedback-title{font-size:14.5px;font-weight:700;margin-bottom:10px}
.stars{display:flex;gap:4px}
.star{border:none;background:none;color:#8B99B8;padding:2px;transition:color .12s,transform .12s}
.star:hover{transform:scale(1.12)}
.star--on{color:#A8801C}
.feedback-text{width:100%;margin-top:12px;border:1.5px solid var(--line);border-radius:14px;padding:10px 13px;font-size:13.5px;color:var(--navy);resize:vertical;outline:none;background:#fff}
.feedback-actions{display:flex;justify-content:flex-end;margin-top:10px}

/* --- popovers --- */
.backdrop{position:fixed;inset:0;z-index:30}
.popover{position:absolute;top:calc(100% + 6px);left:0;z-index:31;background:#fff;border:1px solid var(--line);border-radius:16px;box-shadow:0 10px 30px rgba(44,71,103,.14);padding:6px;min-width:220px;max-height:300px;overflow-y:auto}
.popover--up{top:auto;bottom:calc(100% + 8px)}
.popover--right{left:auto;right:0}
.popover-item{display:flex;align-items:center;gap:9px;width:100%;border:none;background:none;text-align:left;padding:10px 13px;border-radius:11px;font-size:14px;font-weight:600;color:var(--navy)}
.popover-item:hover{background:#F2F4FC}
.popover-item--active{background:var(--chip)}
.popover-item--danger{color:#C43D2A}
.popover-item--danger:hover{background:#FBEFEC}
.popover--wide{min-width:300px;max-width:320px}
.popover-item--rich{align-items:flex-start}
.popover-item--rich > svg{flex-shrink:0;margin-top:2px}
.pi-text{display:flex;flex-direction:column;gap:2px;min-width:0}
.pi-name{font-weight:700}
.pi-desc{font-size:11.5px;font-weight:500;color:var(--muted);line-height:1.4;white-space:normal;text-align:left}

/* --- tooltips --- */
.tip{position:relative;display:inline-flex}
.tip-bubble{position:absolute;left:50%;bottom:calc(100% + 9px);transform:translateX(-50%) translateY(4px);width:250px;background:var(--navy-strong);color:#fff;font-size:12px;font-weight:500;line-height:1.45;padding:9px 12px;border-radius:12px;opacity:0;pointer-events:none;transition:opacity .15s ease,transform .15s ease;z-index:40;text-align:left}
.tip:hover .tip-bubble{opacity:1;transform:translateX(-50%) translateY(0)}

/* --- detail panel --- */
.detail-panel{width:0;flex-shrink:0;overflow:hidden;transition:width .32s cubic-bezier(.4,0,.2,1);display:flex}
.detail-panel--open{width:392px}
.detail-inner{width:376px;flex-shrink:0;background:#fff;border:1px solid var(--line);border-radius:25px;margin:14px 16px 14px 0;padding:20px;display:flex;flex-direction:column;gap:14px;overflow-y:auto;box-shadow:0 2px 14px rgba(44,71,103,.05)}
.detail-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}
.detail-kind{font-size:11.5px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--muted)}
.detail-title{font-size:17px;font-weight:700;color:var(--navy);margin-top:3px;word-break:break-word}
.player{display:flex;align-items:center;gap:12px;background:#FFF0EC;border-radius:18px;padding:13px 15px}
.play-btn{width:44px;height:44px;border-radius:50%;border:none;background:var(--coral);color:var(--navy-strong);display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:filter .13s}
.play-btn:hover{filter:brightness(1.05)}
.player-track{flex:1;height:6px;border-radius:3px;background:#FFD5CC;position:relative;overflow:hidden}
.player-fill{position:absolute;top:0;bottom:0;left:0;background:var(--red);border-radius:3px;transition:width .9s linear}
.player-time{font-size:12px;font-weight:700;color:var(--navy);font-variant-numeric:tabular-nums;white-space:nowrap}
.detail-section-label{font-size:12px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;color:var(--muted)}
.transcript{display:flex;flex-direction:column;gap:12px}
.turn{display:flex;flex-direction:column;gap:4px}
.turn-head{display:flex;align-items:center;gap:8px}
.speaker{font-size:11.5px;font-weight:800;border-radius:999px;padding:2px 9px}
.speaker--dr{background:var(--chip);color:var(--navy)}
.speaker--pt{background:var(--coral-soft);color:var(--navy-strong)}
.turn-time{font-size:11px;color:var(--muted);font-variant-numeric:tabular-nums}
.turn-text{font-size:13.5px;line-height:1.55;color:var(--navy)}
.detail-note{font-size:14px;line-height:1.6;color:var(--navy);background:#F6F7FD;border-radius:16px;padding:14px 16px;white-space:pre-line}
.detail-imgprev{height:220px;border-radius:18px;background:linear-gradient(135deg,#E8ECFB,#F6EFE8);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;color:#62708C;font-size:12.5px;font-weight:600;padding:0 16px;text-align:center}
.detail-pdfpage{border:1px solid var(--line);border-radius:12px;background:#fff;padding:18px 16px;display:flex;flex-direction:column;gap:8px}
.pdf-line{height:9px;border-radius:5px;background:#EDF0F8}
.detail-caption{font-size:12px;color:var(--muted)}
.detail-head-left{display:flex;align-items:flex-start;gap:8px;min-width:0}
.detail-back{width:34px;height:34px;flex-shrink:0}
.ilist{display:flex;flex-direction:column;gap:6px}
.ilist-row{display:flex;align-items:center;gap:11px;width:100%;border:1px solid var(--line);background:none;border-radius:14px;padding:10px 12px;text-align:left;transition:background .13s;color:var(--navy)}
.ilist-row:hover{background:#F5F6FC}
.ilist-ic{width:34px;height:34px;border-radius:10px;background:#F4F5FB;display:flex;align-items:center;justify-content:center;flex-shrink:0}
.ilist-text{display:flex;flex-direction:column;gap:1px;min-width:0;flex:1}
.ilist-name{font-size:13.5px;font-weight:700}
.ilist-sub{font-size:11.5px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

.note-edit-area{width:100%;min-height:130px;background:#fff;border:1.5px solid var(--line);border-radius:14px;padding:11px 13px;font-size:13.5px;line-height:1.55;color:var(--navy);resize:vertical;outline:none;font-family:inherit}
.note-edit-area:focus{border-color:var(--lav)}
.dl-btn{display:inline-flex;align-items:center;gap:7px;align-self:flex-start;border:1px solid var(--line);background:#fff;border-radius:999px;padding:9px 16px;font-size:13px;font-weight:600;color:var(--navy);cursor:pointer;transition:background .13s,border-color .13s}
.dl-btn:hover{background:#F2F4FC;border-color:#B9C6E8}
.dl-btn--danger{color:#C43D2A;border-color:#EAC8C1}
.dl-btn--danger:hover{background:#FBEFEC;border-color:#C43D2A}

/* --- provenance (odkud se to vzalo) --- */
.sel-popup{position:fixed;transform:translate(-50%,-100%);margin-top:-10px;z-index:55;display:flex;align-items:center;gap:7px;background:#fff;border:1px solid var(--line);border-radius:999px;padding:9px 16px;font-size:13.5px;font-weight:600;color:var(--navy);box-shadow:0 8px 26px rgba(30,42,64,.16);cursor:pointer;white-space:nowrap;animation:fadeSwap .15s ease}
.sel-popup:hover{background:#F2F4FC}
.src-quote{background:#FDF4D8;border-left:3px solid #E5C963;border-radius:10px;padding:11px 13px;font-size:13px;line-height:1.5;color:var(--navy);display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
.src-card{border:1px solid var(--line);border-radius:14px;padding:13px 14px;display:flex;flex-direction:column;gap:10px}
.src-card-head{display:flex;align-items:center;gap:10px}
.src-card-title{display:flex;flex-direction:column;min-width:0;flex:1}
.src-thumb--audio{background:#FFE9E4}
.src-thumb--note{background:#FDF4D8}
.src-badge{font-size:11px;font-weight:700;border-radius:999px;padding:3px 9px;white-space:nowrap}
.src-badge--exact{background:#EAF4EE;color:#2F6B4A}
.src-badge--para{background:#E6ECFC;color:var(--navy)}
.src-excerpt{margin:0;border-left:2.5px solid #C6D2F0;padding:2px 0 2px 11px;display:flex;flex-direction:column;gap:6px}
.src-excerpt p{font-size:13px;line-height:1.5;color:var(--navy)}
.src-open{display:inline-flex;align-items:center;gap:4px;align-self:flex-start;border:none;background:none;color:var(--navy);font-size:12.5px;font-weight:700;padding:4px 0;cursor:pointer}
.src-open:hover{text-decoration:underline}

/* --- v3 --- */
.toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:80;display:flex;align-items:center;gap:8px;background:var(--navy);color:#fff;border-radius:999px;padding:11px 20px;font-size:13.5px;font-weight:600;box-shadow:0 8px 26px rgba(30,42,64,.28);animation:sheetUp .25s ease}
.visit-type-ic{display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:8px;background:#EDF0FB;color:var(--navy);flex-shrink:0}
.visit-item{gap:9px}
.concept-badge{font-size:10.5px;font-weight:700;letter-spacing:.02em;background:#FDF4D8;color:#7A5E12;border-radius:999px;padding:2px 8px;flex-shrink:0}
.onb-card{margin-top:12px;border:1px solid var(--line);border-radius:16px;padding:13px 14px;background:#fff}
.onb-head{display:flex;align-items:center;justify-content:space-between;font-size:13px;font-weight:700;color:var(--navy);margin-bottom:8px}
.onb-count{font-size:11.5px;font-weight:600;color:#62708C}
.onb-bar{height:5px;border-radius:3px;background:#EDF0FB;overflow:hidden;margin-bottom:10px}
.onb-bar-fill{height:100%;background:var(--lav);border-radius:3px}
.onb-list{list-style:none;display:flex;flex-direction:column;gap:7px}
.onb-list li{display:flex;align-items:center;gap:7px;font-size:12.5px;color:var(--navy)}
.onb-list li.onb-done{color:#62708C;text-decoration:line-through;text-decoration-color:#CBD5EE}
.onb-list li.onb-done svg{color:#2F6B4A}
.composer-bottom--v3{align-items:center;gap:10px;flex-wrap:nowrap}
.bottom-spacer{flex:1}
.addmenu-wrap{position:relative;display:inline-flex}
.popover--up{top:auto;bottom:calc(100% + 8px)}
.composer-bottom--v3 .btn-tint--edit,
.composer-bottom--v3 .copy-btn,
.composer-bottom--v3 .btn-dark,
.composer-bottom--v3 .btn-ghost,
.composer-bottom--v3 .typeselect{height:42px;box-sizing:border-box;display:inline-flex;align-items:center}
.composer-bottom--v3 .btn-tint--edit{padding:0 18px;font-size:13.5px}
.composer-bottom--v3 .copy-btn{padding:0 18px;font-size:13.5px}
.composer-bottom--v3 .btn-dark{padding:0 20px}
.btn-tint--edit{display:inline-flex;align-items:center;gap:7px;padding:10px 18px;font-size:13.5px}
.copy-btn--dark{background:var(--navy);color:#fff;border:none}
.copy-btn--dark:hover{background:var(--navy);filter:brightness(1.12)}
.codes-block{margin-top:10px;display:flex;flex-direction:column;gap:8px}
.codes-suggest,.codes-added{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.codes-label{font-size:12px;font-weight:600;color:#62708C}
.code-chip{display:inline-flex;align-items:center;gap:4px;border:1px dashed #62708C;background:transparent;border-radius:999px;padding:4px 11px;font-size:12px;color:var(--navy);cursor:pointer;transition:background .13s}
.code-chip:hover{background:#F2F4FC}
.code-chip strong,.code-tag strong{font-weight:700}
.code-tag{display:inline-flex;align-items:center;gap:5px;background:#E6ECFC;border-radius:999px;padding:4px 6px 4px 11px;font-size:12px;color:var(--navy)}
.code-x{display:flex;align-items:center;justify-content:center;width:17px;height:17px;border-radius:50%;border:none;background:#D6E0FA;color:var(--navy);cursor:pointer}
.code-x:hover{background:#C43D2A;color:#fff}
.codes-card{border:1.5px solid var(--line);border-radius:16px;padding:14px 16px;margin:6px 0 2px}
.codes-card-title{font-size:14px;font-weight:600;color:var(--navy);margin-bottom:4px}
.hist-toggle{width:min(780px,100%);margin:14px auto 0;display:flex;align-items:center;gap:9px;border:none;background:none;font-size:19px;font-weight:500;color:var(--navy);cursor:pointer;padding:4px 0}
.hist-toggle:hover{opacity:.85}
.dictate-bar{display:flex;align-items:center;gap:10px}
.dictate-field{flex:1;display:flex;align-items:center;gap:6px;border:1.5px solid var(--line);border-radius:16px;padding:6px 6px 6px 14px;background:#fff;transition:border-color .15s}
.dictate-field:focus-within{border-color:var(--lav)}
.dictate-field--on{border-color:var(--red)}
.dictate-field input{flex:1;border:none;outline:none;font-size:14px;color:var(--navy);font-family:inherit;background:transparent;padding:7px 0}
.dictate-field input::placeholder{color:#62708C}
.gen-progress{margin-top:10px;height:6px;border-radius:3px;background:#EDF0FB;overflow:hidden}
.gen-progress-fill{height:100%;border-radius:3px;background:var(--lav);transition:width .3s ease}
.btn-outline{display:inline-flex;align-items:center;gap:7px;border:1.5px solid #62708C;background:#fff;border-radius:999px;padding:10px 18px;font-size:13.5px;font-weight:600;color:var(--navy);cursor:pointer;transition:background .13s}
.btn-outline:hover{background:#F2F4FC}
.dictate-wave{display:flex;align-items:center;gap:8px;flex-shrink:0}
.dictate-wave .waveform{flex:none;width:74px;height:26px;gap:2px;overflow:hidden}
.dictate-wave .wavebar{width:2.5px;max-height:22px}
.rec-dot{width:9px;height:9px;border-radius:50%;background:var(--red);animation:recpulse 1.2s ease-in-out infinite;flex-shrink:0}
.dictate-stop{display:inline-flex;align-items:center;gap:6px;border:none;border-radius:999px;padding:9px 16px;font-size:13px;font-weight:600;background:var(--red);color:#fff;cursor:pointer;flex-shrink:0;transition:filter .13s}
.dictate-stop:hover{filter:brightness(1.08)}
.dictate-stop--idle{background:#FFE9E4;color:var(--navy)}
.dictate-stop--idle:hover{filter:none;background:#FFDCD4}
@keyframes recpulse{0%,100%{opacity:1}50%{opacity:.55}}
.dictate-send{display:flex;align-items:center;justify-content:center;width:42px;height:42px;border-radius:50%;border:none;background:var(--navy);color:#fff;cursor:pointer;flex-shrink:0}
.dictate-send:disabled{opacity:.4;cursor:default}
.dictate-manual{border:none;background:none;font-size:12.5px;font-weight:600;color:#62708C;cursor:pointer;white-space:nowrap;padding:4px 2px}
.dictate-manual:hover{text-decoration:underline;color:var(--navy)}

/* --- modal --- */
.modal-backdrop{position:fixed;inset:0;background:rgba(30,42,64,.35);display:flex;align-items:center;justify-content:center;z-index:60;animation:fadeSwap .15s ease}
.modal{background:#fff;border-radius:20px;padding:22px 24px;width:min(400px,calc(100vw - 40px));box-shadow:0 18px 50px rgba(30,42,64,.25)}
.modal-title{font-size:17px;font-weight:600;color:var(--navy);margin-bottom:8px}
.modal-text{font-size:14px;line-height:1.55;color:var(--navy);margin-bottom:18px;word-break:break-word}
.modal-actions{display:flex;justify-content:flex-end;gap:10px}
.btn-tint{border:none;border-radius:999px;background:#E6ECFC;color:var(--navy);padding:11px 20px;font-size:14px;font-weight:600;cursor:pointer;transition:background .13s}
.btn-tint:hover{background:#D9E2FA}
.btn-danger{border:none;border-radius:999px;background:#C43D2A;color:#fff;padding:11px 20px;font-size:14px;font-weight:600;cursor:pointer;transition:filter .13s}
.btn-danger:hover{filter:brightness(1.08)}

/* --- scrollbars --- */
.report-scroll::-webkit-scrollbar,.visitlist::-webkit-scrollbar{width:8px}
.report-scroll::-webkit-scrollbar-thumb,.visitlist::-webkit-scrollbar-thumb{background:#DDE2F0;border-radius:6px}

.gen-mobile{display:none}
.mobile-topbar{display:none;align-items:center;justify-content:space-between;padding:12px 16px 6px;color:var(--navy)}
.topbar-btn{display:flex;align-items:center;gap:7px;border:1px solid var(--line);background:#fff;border-radius:999px;padding:8px 14px;font-size:13.5px;font-weight:600;color:var(--navy);cursor:pointer}
.mobile-list{position:fixed;inset:0;z-index:65;background:var(--cream);display:flex;flex-direction:column;padding:14px 16px calc(14px + env(safe-area-inset-bottom));animation:fadeSwap .2s ease}
.mobile-list-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;font-size:21px;font-weight:500;color:var(--navy)}
.mobile-list .search{margin-top:10px}
.mobile-list .visitlist{flex:1;overflow-y:auto;margin-top:12px}

.sheet-backdrop{position:fixed;inset:0;background:rgba(30,42,64,.35);z-index:58;animation:fadeSwap .15s ease}
.sheet{position:fixed;left:0;right:0;bottom:0;z-index:59;background:#fff;border-radius:20px 20px 0 0;padding:10px 14px calc(16px + env(safe-area-inset-bottom));box-shadow:0 -10px 40px rgba(30,42,64,.22);animation:sheetUp .25s ease;max-height:80vh;overflow-y:auto}
@keyframes sheetUp{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}
.sheet-handle{width:40px;height:4px;border-radius:2px;background:#D5DCEC;margin:4px auto 12px}
.sheet-title{font-size:15px;font-weight:600;color:var(--navy);margin:0 4px 10px}

.rec-overlay{position:fixed;inset:0;z-index:70;background:var(--cream);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;padding:24px;animation:fadeSwap .2s ease;overflow-y:auto}
.rec-live{display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;color:var(--red);letter-spacing:.06em;text-transform:uppercase}
.rec-dot{width:10px;height:10px;border-radius:50%;background:var(--red);animation:recpulse 1.2s ease-in-out infinite}
@keyframes recpulse{0%,100%{opacity:1}50%{opacity:.35}}
.rec-overlay-timer{font-size:56px;font-weight:300;color:var(--red);font-variant-numeric:tabular-nums;line-height:1}
.rec-overlay .waveform{width:100%;max-width:320px;flex:none}
.rec-overlay-pills{width:100%;max-width:340px;justify-content:flex-start}
.rec-overlay-adds{display:flex;gap:10px;width:100%;max-width:340px}
.rec-overlay-adds .input-btn{flex:1;justify-content:center}
.rec-overlay .note-editor{width:100%;max-width:340px}
.rec-overlay-actions{display:flex;flex-direction:column;align-items:center;gap:10px;width:100%;max-width:340px;margin-top:4px}
.rec-big{width:100%;justify-content:center;padding:16px;font-size:16px}
@media (prefers-reduced-motion: reduce){.rec-dot{animation:none}.sheet{animation:none}}

@media (max-width: 900px) and (min-width: 769px){
  .listpanel{width:250px}
}
@media (max-width: 768px){
  .app{flex-direction:column}
  .rail,.listpanel{display:none}
  .mobile-topbar{display:flex;border-bottom:1px solid var(--line);background:var(--cream);flex-shrink:0}
  .main{padding:10px 14px 10px;min-height:0}
  .report-scroll{padding-right:0}
  .visit-header,.report-card,.hist-card,.hist-heading{width:100%}
  .visit-h1--editable{cursor:text;border-radius:10px;margin-left:-8px;padding:0 8px;transition:background .13s}
.visit-h1--editable:hover{background:#F2F4FC}
.visit-h1-input{font-size:32px;font-weight:400;letter-spacing:-.01em;line-height:1.12;color:var(--navy);font-family:inherit;border:none;outline:none;background:#F2F4FC;border-radius:10px;margin-left:-8px;padding:0 8px;width:100%;max-width:420px;margin-bottom:3px}
.btn-ghost--danger{color:#C43D2A}
.btn-ghost--danger:hover{background:#FBEFEC}
.visit-header h1{font-size:26px}
  .report-card{padding:16px 16px 12px}
  .hist-card{padding:14px 16px 10px}
  .composer{width:100%;padding:14px 16px 16px}

  /* composer v duchu chatu: jedna subtilní lišta dole */
  .composer--docked{padding:10px 12px;border-radius:22px;margin-top:8px}
  .composer--docked .chips-label{display:none}
  .composer-bottom{flex-wrap:nowrap;gap:8px}
  .composer-bottom-right{gap:8px}
  .bottom-col{display:flex;align-items:center}
  .composer--docked .composer-actions{gap:8px}
  .composer--docked .composer-actions .input-btn{flex:none}
  .composer--docked .composer-actions .input-btn--note,
  .composer--docked .composer-actions .input-btn--file{width:44px;height:44px}
  .composer--docked .composer-actions .input-btn--audio{padding:11px 15px;font-size:14px}
  .composer--docked .typeselect{margin-left:0;padding:8px 8px;max-width:34vw}
  .ts-label{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .gen-mobile{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;margin-top:10px;padding:14px 18px;border-radius:999px;border:none;background:var(--navy);color:#fff;font-size:15px;font-weight:600;box-shadow:0 4px 14px rgba(57,78,113,.25);cursor:pointer;animation:fadeSwap .2s ease}
  .gen-mobile:disabled{opacity:.5}
  .pills-bar .btn-dark{display:none}

  /* šablony: jeden scrollovací řádek (sheet přes Další) */
  .chips{flex-wrap:nowrap;overflow-x:auto;padding-bottom:4px;scrollbar-width:none}
  .chips::-webkit-scrollbar{display:none}
  .chip{flex-shrink:0;white-space:nowrap}

  .empty-hint--draft{margin:auto;max-width:280px;text-align:center;line-height:1.6}

  /* zpráva jen ke čtení */
  .report-head-actions .btn-ghost--icon{display:none}
  .sel-popup{display:none}

  /* boční panel jako bottom sheet */
  .detail-panel{position:fixed;left:0;right:0;bottom:0;top:auto;width:100%;z-index:50;transform:translateY(105%);transition:transform .32s cubic-bezier(.4,0,.2,1);overflow:visible}
  .detail-panel--open{width:100%;transform:translateY(0)}
  .detail-inner{width:100%;margin:0;border-radius:20px 20px 0 0;max-height:75vh;box-shadow:0 -12px 40px rgba(30,42,64,.22)}
}
`;
