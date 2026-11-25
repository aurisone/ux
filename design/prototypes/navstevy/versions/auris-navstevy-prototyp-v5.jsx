import React, { useState, useEffect, useLayoutEffect, useRef, useMemo } from "react";
import {
  Mic, Search, Plus, X, MoreVertical, Copy, Check, Star,
  ChevronDown, ChevronRight, HelpCircle, Mail, Pencil, Trash2,
  StickyNote, FileImage, Sparkles, FileText, Download, Play, Pause,
  Stethoscope, ShieldCheck, ClipboardCheck, CalendarClock, Repeat,
  UserPlus, MessageCircle, Syringe, LayoutTemplate, Plug, KeyRound,
  Paperclip, ChevronLeft, ChevronUp, History, Menu, Camera, ClipboardList, ArrowUp, Square, ArrowDown,
  List, ListOrdered, Link, Eye, Loader2, TextCursor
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
      body: "OA: neuvedeno\nRA: [DOPLNIT]\nFA: neuvedeno\nAA: ne",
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
      title: "Medikace",
      body:
        "{{Milgamma|Milgamma N|Benfotiamine|Neurobion}} 50mg/250mcg 1-0-1\n" +
        "{{Magnesium Lactate Biomedica|Magnesium B6|Magnosolv}} 500mg 1-1-1\n" +
        "Atoris 20mg PAUZA\nVerospiron 25mg vysadit\nDávkování: [DOPLNIT]",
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

/* lékový agent: {{vybraný|alternativa|...}} — strip nechá vybraný název */
const stripDrug = (t) => (t || "").replace(/\{\{([^}|]+)(?:\|[^}]*)?\}\}/g, "$1");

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

/* Sekce Propojení (draft) --------------------------------------------- */

function IntegrationsSection({ integrations, onToggle, setToast }) {
  const [openId, setOpenId] = useState(null);
  const [medId, setMedId] = useState("auris-one-test");
  const [medKey, setMedKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [smToken, setSmToken] = useState("");

  const items = [
    {
      id: "medevio",
      name: "Medevio",
      desc: "Začněte nahrávat přímo z Medevia a exportujte hotové zprávy do Záznamu lékaře.",
      icon: <Link size={20} />,
      connected: integrations.medevio,
    },
    {
      id: "smartmedix",
      name: "SmartMEDIX",
      desc: "Propojte aplikaci se SmartMEDIXem pomocí modulu SmartCONNECT.",
      icon: <Plug size={20} />,
      connected: integrations.smartmedix,
    },
  ];

  const saveMedevio = () => {
    onToggle("medevio", true);
    setToast("Nastavení Medevia bylo uloženo");
    setOpenId(null);
  };
  const disconnectMedevio = () => {
    onToggle("medevio", false);
    setToast("Medevio bylo odpojeno");
    setOpenId(null);
  };
  const saveSmartmedix = () => {
    if (!smToken.trim()) {
      setToast("Vložte prosím přístupový token SmartCONNECT");
      return;
    }
    onToggle("smartmedix", true);
    setToast("SmartMEDIX byl připojen");
    setOpenId(null);
  };

  return (
    <>
      <main className="main">
        <div className="report-scroll">
          <header className="visit-header">
            <div style={{ minWidth: 0, flex: 1 }}>
              <h1>Propojení</h1>
              <span className="visit-header-time">
                Propojte Auris One se službami, které používáte. Připojení obvykle zabere jen
                pár minut.
              </span>
            </div>
          </header>

          <div className="int-grid">
            {items.map((it) => (
              <div className="int-card" key={it.id}>
                <div className="int-card-top">
                  <span className="int-ic">{it.icon}</span>
                  <div className="int-card-txt">
                    <span className="int-name">{it.name}</span>
                    <span className="int-desc">{it.desc}</span>
                  </div>
                </div>
                <div className="int-card-foot">
                  <span className={`int-status ${it.connected ? "int-status--on" : ""}`}>
                    <span className="int-dot" /> {it.connected ? "Připojeno" : "Nenastaveno"}
                  </span>
                  <button className="src-open" onClick={() => setOpenId(it.id)}>
                    {it.connected ? "Upravit" : "Připojit"} <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>

      <aside className={`detail-panel ${openId ? "detail-panel--open" : ""}`}>
        {openId === "medevio" && (
          <div className="detail-inner">
            <div className="detail-head">
              <div>
                <div className="detail-kind">Integrace</div>
                <div className="detail-title">
                  <Link size={17} /> Medevio
                </div>
              </div>
              <button
                className="circle-btn circle-btn--ghost"
                onClick={() => setOpenId(null)}
                aria-label="Zavřít panel"
              >
                <X size={18} />
              </button>
            </div>

            <label className="int-label">Identifikátor kliniky</label>
            <input
              className="int-input"
              value={medId}
              onChange={(e) => setMedId(e.target.value)}
            />
            <p className="int-caption">
              Identifikátor kliniky je vidět po přihlášení v URL adrese Medevia, např.{" "}
              <code>my.medevio.cz/moje-klinika/…</code>
            </p>

            <label className="int-label">
              API klíč{" "}
              {integrations.medevio && <span className="int-badge">Nastaveno</span>}
            </label>
            <div className="int-input int-input--row">
              <input
                type={showKey ? "text" : "password"}
                placeholder="Ponechte prázdné pro zachování stávající hodnoty"
                value={medKey}
                onChange={(e) => setMedKey(e.target.value)}
              />
              <button
                className="int-eye"
                onClick={() => setShowKey((s) => !s)}
                aria-label="Zobrazit klíč"
              >
                <Eye size={16} />
              </button>
            </div>

            <span className="detail-section-label">Jak vytvořit v Medeviu API klíč?</span>
            <ol className="int-steps">
              <li>Přihlaste se do Medevia.</li>
              <li>Otevřete nastavení Propojky.</li>
              <li>Rozbalte sekci „Správa API klíčů“.</li>
              <li>Klikněte na „+ Přidat API klíč“ a pojmenujte ho (např. Auris One).</li>
              <li>Vyberte práva čtení i zápis (nutné obojí).</li>
              <li>Vytvořený klíč zkopírujte a vložte sem.</li>
            </ol>

            <div className="int-actions">
              <button className="btn-dark" onClick={saveMedevio}>
                Uložit
              </button>
              {integrations.medevio && (
                <button className="dl-btn dl-btn--danger" onClick={disconnectMedevio}>
                  <Trash2 size={15} /> Odpojit
                </button>
              )}
            </div>
          </div>
        )}

        {openId === "smartmedix" && (
          <div className="detail-inner">
            <div className="detail-head">
              <div>
                <div className="detail-kind">Integrace</div>
                <div className="detail-title">
                  <Plug size={17} /> SmartMEDIX
                </div>
              </div>
              <button
                className="circle-btn circle-btn--ghost"
                onClick={() => setOpenId(null)}
                aria-label="Zavřít panel"
              >
                <X size={18} />
              </button>
            </div>

            <div className="int-info">
              Pro připojení je vyžadována licence <strong>SmartCONNECT</strong>. Nastavení
              najdete v SmartMEDIXu v sekci Konfigurace → SmartCONNECT.
            </div>

            <label className="int-label">SmartCONNECT přístupový token</label>
            <input
              className="int-input"
              value={smToken}
              onChange={(e) => setSmToken(e.target.value)}
            />

            <span className="detail-section-label">Jak získat token?</span>
            <ol className="int-steps">
              <li>Otevřete SmartCONNECT.</li>
              <li>Přidejte uživatelskou službu AurisOne.</li>
              <li>Klikněte na „Vygenerovat přístup“.</li>
              <li>Zkopírujte token pod QR kódem.</li>
              <li>Vložte token sem a uložte.</li>
            </ol>

            <div className="int-actions">
              <button className="btn-dark" onClick={saveSmartmedix}>
                Uložit
              </button>
            </div>
          </div>
        )}
      </aside>
    </>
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

function TypeSelect({ selected, onSelect, compact, titleMode }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="typeselect-wrap">
      {titleMode ? (
        <Tip text="Změnit šablonu">
          <button
            className="typeselect-title"
            onClick={() => setOpen((o) => !o)}
            aria-label="Změnit šablonu"
          >
            <TypeIcon type={selected} size={19} /> {selected}
            <Pencil size={14} className="tst-pencil" />
          </button>
        </Tip>
      ) : compact ? (
        <Tip text="Změnit šablonu">
          <button
            className="circle-btn circle-btn--ghost typeselect-pencil"
            onClick={() => setOpen((o) => !o)}
            aria-label="Změnit šablonu"
          >
            <Pencil size={14} />
          </button>
        </Tip>
      ) : (
      <Tip text={TYPE_DESCRIPTIONS[selected]}>
        <button className="typeselect" onClick={() => setOpen((o) => !o)}>
          <TypeIcon type={selected} /> <span className="ts-label">{selected}</span>{" "}
          <ChevronDown size={15} />
        </button>
      </Tip>
      )}
      {open && (
        <>
          <div className="backdrop" onClick={() => setOpen(false)} />
          <div
            className={`popover popover--wide ${
              compact || titleMode ? "" : "popover--up"
            }`}
          >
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
        placeholder="Napište nebo vložte poznámku k návštěvě… (Enter přidá, Shift+Enter nový řádek)"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            if (value.trim()) onAdd(value.trim());
          }
        }}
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

function InputListPanel({ version, onOpenInput, onClose, onAddRecord, onAddNote, onAddFile, onRegen, onDelete }) {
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
      {version.live && (
        <div className="ilist-adds">
          <button className="input-btn input-btn--audio" onClick={onAddRecord}>
            <Mic size={15} className="ic-audio" /> Nahrát
          </button>
          <button className="input-btn input-btn--note" onClick={onAddNote}>
            <StickyNote size={15} className="ic-note" /> Poznámka
          </button>
          <button className="input-btn input-btn--file" onClick={onAddFile}>
            <Paperclip size={15} className="ic-file" /> Příloha
          </button>
        </div>
      )}
      <div className="ilist">
        {version.inputsMeta.map((m, i) => (
          <div
            key={m.id || i}
            className="ilist-row"
            role="button"
            tabIndex={0}
            onClick={() => m.id && onOpenInput(m.id)}
            onKeyDown={(e) =>
              (e.key === "Enter" || e.key === " ") && m.id && onOpenInput(m.id)
            }
          >
            <span className="ilist-ic">{icon(m)}</span>
            <span className="ilist-text">
              <span className="ilist-name">{m.label}</span>
              <span className="ilist-sub">{sub(m)}</span>
            </span>
            {onDelete && m.id && (
              <button
                className="ilist-del"
                aria-label={`Smazat ${m.label}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onDelete(m.id);
                }}
              >
                <Trash2 size={14} />
              </button>
            )}
            <ChevronRight size={16} />
          </div>
        ))}
      </div>
      {onRegen && (
        <button className="btn-dark ilist-regen" onClick={onRegen}>
          <Sparkles size={15} /> Přegenerovat zprávu
        </button>
      )}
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

function DrugChip({ options, onPick, interactive }) {
  const [open, setOpen] = useState(false);
  const selected = options[0];
  if (!interactive) return <span className="drug-plain">{selected}</span>;
  return (
    <span className="drug-wrap">
      <button
        className="drug-chip"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        title="Lékový agent si nebyl jistý — zobrazit alternativy"
      >
        {selected} <ChevronDown size={12} />
      </button>
      {open && (
        <>
          <div className="backdrop" onClick={() => setOpen(false)} />
          <div className="popover drug-pop">
            {options.map((o) => (
              <button
                key={o}
                className="popover-item drug-opt"
                onClick={() => {
                  setOpen(false);
                  if (o !== selected) onPick(o);
                }}
              >
                <span className={`drug-dot ${o === selected ? "drug-dot--on" : ""}`} />
                {o}
              </button>
            ))}
          </div>
        </>
      )}
    </span>
  );
}

/* tělo sekce: {{lék|alternativy}} → chip, [DOPLNIT] → CTA Dodiktovat/Dopsat */
function RichBody({ text, interactive, onPickDrug, onFill }) {
  const parts = text.split(/(\{\{[^}]+\}\}|\[DOPLNIT\])/g);
  return (
    <>
      {parts.map((p, i) => {
        if (p.startsWith("{{")) {
          const options = p.slice(2, -2).split("|");
          return (
            <DrugChip
              key={i}
              options={options}
              interactive={interactive}
              onPick={(picked) => onPickDrug(p, picked, options)}
            />
          );
        }
        if (p === "[DOPLNIT]") {
          if (!interactive) return <span key={i} className="fill-muted">[doplnit]</span>;
          return (
            <span key={i} className="fill-cta">
              <button className="fill-btn" onClick={() => onFill(false)}>
                <Pencil size={12} /> Doplnit
              </button>
            </span>
          );
        }
        return <React.Fragment key={i}>{p}</React.Fragment>;
      })}
    </>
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

function ReportCard({ version, isNewest, editing, editSections, onEditChange, onStartEdit, onFeedback, onToggleList, activeListId, onTextSelect, liveInputs, onSelectType, selectedType, onPickDrug, onFillEdit }) {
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
            {isNewest && onSelectType ? (
              <TypeSelect
                titleMode
                selected={selectedType || version.visitType}
                onSelect={onSelectType}
              />
            ) : (
              <>
                <TypeIcon type={version.visitType} size={19} /> {version.visitType}
              </>
            )}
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
            {!inEdit && <CopyButton small text={`${s.title}\n${stripDrug(s.body)}`} />}
            {inEdit && (
              <span className="fmt-bar" aria-hidden="true">
                <button className="fmt-btn" title="Tučně">
                  <strong>B</strong>
                </button>
                <button className="fmt-btn" title="Kurzíva">
                  <em>I</em>
                </button>
                <span className="fmt-div" />
                <button className="fmt-btn" title="Odrážky">
                  <List size={14} />
                </button>
                <button className="fmt-btn" title="Číslovaný seznam">
                  <ListOrdered size={14} />
                </button>
              </span>
            )}
          </div>
          {inEdit ? (
            <textarea
              className="section-edit"
              data-sec-idx={idx}
              value={editSections[idx].body}
              rows={1}
              ref={(el) => {
                if (el) {
                  el.style.height = "auto";
                  el.style.height = el.scrollHeight + "px";
                }
              }}
              onChange={(e) => {
                e.target.style.height = "auto";
                e.target.style.height = e.target.scrollHeight + "px";
                onEditChange(idx, e.target.value);
              }}
            />
          ) : (
            <p className="section-body">
              <RichBody
                text={s.body}
                interactive={isNewest && !!onPickDrug}
                onPickDrug={onPickDrug}
                onFill={(dictate) => onFillEdit(idx, dictate)}
              />
            </p>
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
  const [dictState, setDictState] = useState("idle"); /* idle | recording | transcribing */
  const [editChat, setEditChat] = useState([]);
  const [dictSeconds, setDictSeconds] = useState(0);
  const dictTimer = useRef(null);

  const startDictRec = () => {
    clearInterval(dictTimer.current);
    setDictSeconds(0);
    setDictState("recording");
    dictTimer.current = setInterval(() => setDictSeconds((s) => s + 1), 1000);
  };
  const stopDictRec = () => {
    clearInterval(dictTimer.current);
    setDictState("transcribing");
    setTimeout(() => {
      setDictText((t) =>
        t
          ? t + " Do doporučení doplň kontrolní vyšetření za 3 měsíce."
          : "Do doporučení doplň kontrolní vyšetření za 3 měsíce."
      );
      setDictState("idle");
    }, 1200);
  };
  const resetDict = () => {
    clearInterval(dictTimer.current);
    setDictState("idle");
    setDictSeconds(0);
  };
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState({});
  const [renaming, setRenaming] = useState(false);
  const [renameVal, setRenameVal] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmCancelEdit, setConfirmCancelEdit] = useState(false);
  const [exportTarget, setExportTarget] = useState("copy");
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [railSection, setRailSection] = useState("visits");
  const [kebabExportOpen, setKebabExportOpen] = useState(false);
  const [integrations, setIntegrations] = useState({ medevio: true, smartmedix: false });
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
  const scheduleRegen = () => {
    /* v4: změny vstupů se jen posbírají; regeneraci spouští lékař tlačítkem
       „Přegenerovat zprávu" v panelu vstupů */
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

  const startEdit = (dictate = true) => {
    if (!visit || visit.versions.length === 0) return;
    setEditChat([]);
    setDetailId(null);
    setListVersionId(null);
    setSourceQuery(null);
    setDictText("");
    if (dictate) startDictRec();
    else resetDict();
    /* ruční editace běží současně s diktátem; lékové markery se rozbalí na vybraný název */
    setEditSections(
      visit.versions[0].sections.map((s) => ({ ...s, body: stripDrug(s.body) }))
    );
    setEditing(true);
    setNoteOpen(false);
  };

  const editFocusRef = useRef(null);
  const startEditFocused = (idx, dictate) => {
    editFocusRef.current = { idx };
    startEdit(dictate);
  };
  useLayoutEffect(() => {
    if (!editing) return;
    const f = editFocusRef.current;
    editFocusRef.current = null;
    if (!f) return;
    const el = document.querySelector(`textarea[data-sec-idx="${f.idx}"]`);
    if (el) {
      el.focus();
      const i = el.value.indexOf("[DOPLNIT]");
      if (i >= 0) el.setSelectionRange(i, i + 9);
      else el.setSelectionRange(el.value.length, el.value.length);
    }
  }, [editing]);

  const pickDrug = (marker, picked, options) => {
    const newMarker = "{{" + [picked, ...options.filter((o) => o !== picked)].join("|") + "}}";
    patchVisit(visit.id, (v) => ({
      ...v,
      versions: v.versions.map((ver, i) =>
        i === 0
          ? {
              ...ver,
              sections: ver.sections.map((s) => ({
                ...s,
                body: s.body.split(marker).join(newMarker),
              })),
            }
          : ver
      ),
    }));
    setToast(`Lék upraven na ${picked}`);
  };

  const tryCancelEdit = () => {
    if (editDirty || dictText.trim()) setConfirmCancelEdit(true);
    else cancelEdit();
  };

  /* v5: pokyn z chatu se aplikuje hned — každý pokyn = nová verze; editace pokračuje */
  const applyChatInstruction = () => {
    const instr = dictText.trim();
    if (!instr || !visit?.versions[0]) return;
    const edited = editSections || visit.versions[0].sections;
    const newSections = edited.map((s) =>
      s.title.startsWith("Doporučení")
        ? { ...s, body: s.body + " Kontrolní vyšetření za 3 měsíce." }
        : { ...s }
    );
    patchVisit(visit.id, (v) => ({
      ...v,
      versions: [
        {
          id: uid(),
          number: v.versions.length + 1,
          origin: "Ručně upraveno",
          visitType: v.versions[0].visitType,
          createdAt: nowLabel(),
          inputsMeta: inputsMetaOf(v.inputs),
          sections: newSections.map((s) => ({ ...s })),
          feedback: { rating: 0, comment: "", sent: false },
        },
        ...v.versions,
      ],
    }));
    setEditSections(newSections.map((s) => ({ ...s })));
    setEditChat((c) => [
      ...c,
      { role: "user", text: instr },
      { role: "ai", text: "Hotovo — doplnil jsem kontrolní vyšetření za 3 měsíce do Doporučení." },
    ]);
    setDictText("");
  };

  /* ruční změny ukládá toolbar dole */
  const saveManual = () => {
    if (!editDirty || !visit?.versions[0]) return;
    patchVisit(visit.id, (v) => ({
      ...v,
      versions: [
        {
          id: uid(),
          number: v.versions.length + 1,
          origin: "Ručně upraveno",
          visitType: v.versions[0].visitType,
          createdAt: nowLabel(),
          inputsMeta: inputsMetaOf(v.inputs),
          sections: editSections.map((s) => ({ ...s })),
          feedback: { rating: 0, comment: "", sent: false },
        },
        ...v.versions,
      ],
    }));
    setToast("Změny byly uloženy jako nová verze");
    resetDict();
    setEditChat([]);
    setEditing(false);
    setEditSections(null);
    setDictText("");
    setTimeout(() => scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" }), 60);
  };

  const changeEditSection = (idx, body) =>
    setEditSections((ds) => ds.map((d, i) => (i === idx ? { ...d, body } : d)));
  const cancelEdit = () => {
    resetDict();
    setEditChat([]);
    setDictText("");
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
      if (
        cur &&
        cur.isDraft &&
        cur.id !== id &&
        cur.inputs.length === 0 &&
        cur.versions.length === 0 &&
        cur.name === "Nová návštěva" /* přejmenovaný koncept se drží */
      )
        return vs.filter((v) => v.id !== cur.id);
      return vs;
    });
    setSelectedId(id);
  };

  const openDraft = () => {
    const existingEmpty = visits.find(
      (v) =>
        v.isDraft &&
        v.inputs.length === 0 &&
        v.versions.length === 0 &&
        v.name === "Nová návštěva"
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

  const EXPORT_TARGETS = {
    copy: { label: "Kopírovat", icon: "copy" },
    medevio: { label: "Do Medevia", icon: "link" },
    smartmedix: { label: "Do SmartMEDIXu", icon: "plug" },
    pdf: { label: "Export do PDF", icon: "download" },
  };

  const performExport = (target) => {
    const v0 = visit?.versions[0];
    if (!v0) return;
    if (target === "copy") {
      const allText = v0.sections
        .map((s) => `${s.title}\n${stripDrug(s.body)}`)
        .join("\n\n");
      if (navigator.clipboard) navigator.clipboard.writeText(allText).catch(() => {});
      setToast("Zpráva byla zkopírována do schránky");
    } else if (target === "medevio") {
      patchVisit(visit.id, (v) => ({ ...v, transferred: true }));
      setToast("Zpráva byla odeslána do Medevia");
    } else if (target === "smartmedix") {
      patchVisit(visit.id, (v) => ({ ...v, transferred: true }));
      setToast("Zpráva byla odeslána do SmartMEDIXu");
    } else {
      setToast("PDF se připravuje ke stažení");
    }
  };
  const runExport = () => performExport(exportTarget);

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
    setToast(
      target.isDraft ? "Koncept byl smazán" : `Návštěva „${target.name}“ byla smazána`
    );
    setEditing(false);
    setEditSections(null);
    setVisitMenuOpen(false);
  };

  /* --- rozložení --------------------------------------------------- */
  const conceptHero = visit && visit.isDraft && (
    <div className="concept-hero">
      {renaming ? (
        <input
          className="visit-h1-input concept-hero-input"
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
          title="Kliknutím pojmenujete návštěvu"
          onClick={() => {
            setRenameVal(visit.name);
            setRenaming(true);
          }}
        >
          {visit.name}
        </h1>
      )}
      <span className="concept-hero-sub">Kliknutím pojmenujete návštěvu</span>
    </div>
  );

  const docked = !!visit; /* v4: composer je vždy ukotvený dole, i u konceptu */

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
    editSections.some(
      (s, i) => s.body !== stripDrug(visit.versions[0].sections[i]?.body)
    );

  const composerCore =
    composerMode === "edit" ? (
      <div className="composer-bottom">
        <span className="edit-hint">
          <Pencil size={15} /> Úprava zprávy
        </span>
        <div className="composer-bottom-right">
          <button className="btn-ghost" onClick={tryCancelEdit}>
            Zrušit změny
          </button>
          <button className="btn-dark" disabled={!editDirty} onClick={saveManual}>
            Uložit změny
          </button>
        </div>
      </div>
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
        <div
          className={`composer-bottom composer-bottom--v3 ${
            visit.versions.length === 0 && !generating ? "composer-bottom--concept" : ""
          }`}
        >
          <TypeSelect selected={visit.visitType} onSelect={selectType} />

          {(visit.versions.length > 0 || generating) && (
            <button className="btn-ghost" onClick={() => toggleList("live")}>
              <Plus size={16} /> Přidat vstup
            </button>
          )}

          <span className="bottom-spacer" />

          {visit.versions.length === 0 && !generating && (
            <ComposerActions
              onRecord={startRecording}
              onNote={() => setNoteOpen(true)}
              onFile={handleAddFile}
            />
          )}

          {(visit.versions.length > 0 || generating) && (
            <>
          <button className="btn-tint btn-tint--edit" disabled={generating} onClick={() => startEdit()}>
            <Pencil size={15} /> Upravit
          </button>
          <span className="split-wrap">
            <button className="btn-dark split-main" disabled={generating} onClick={runExport}>
              {exportTarget === "copy" ? (
                <Copy size={15} />
              ) : exportTarget === "medevio" ? (
                <Link size={15} />
              ) : exportTarget === "smartmedix" ? (
                <Plug size={15} />
              ) : (
                <Download size={15} />
              )}{" "}
              {EXPORT_TARGETS[exportTarget].label}
            </button>
            <button
              className="btn-dark split-caret"
              disabled={generating}
              onClick={() => setExportMenuOpen((o) => !o)}
              aria-label="Další možnosti exportu"
              aria-expanded={exportMenuOpen}
            >
              <ChevronDown size={15} />
            </button>
            {exportMenuOpen && (
              <>
                <div className="backdrop" onClick={() => setExportMenuOpen(false)} />
                <div className="popover popover--up popover--export">
                  {[
                    { id: "copy", label: "Kopírovat", ic: <Copy size={16} /> },
                    { id: "medevio", label: "Do Medevia", ic: <Link size={16} /> },
                  ].map((o) => (
                    <button
                      key={o.id}
                      className="popover-item exp-item"
                      onClick={() => {
                        setExportTarget(o.id);
                        setExportMenuOpen(false);
                      }}
                    >
                      <span
                        className={`exp-radio ${exportTarget === o.id ? "exp-radio--on" : ""}`}
                      />
                      {o.ic} {o.label}
                    </button>
                  ))}
                  {integrations.smartmedix ? (
                    <button
                      className="popover-item exp-item"
                      onClick={() => {
                        setExportTarget("smartmedix");
                        setExportMenuOpen(false);
                      }}
                    >
                      <span
                        className={`exp-radio ${
                          exportTarget === "smartmedix" ? "exp-radio--on" : ""
                        }`}
                      />
                      <Plug size={16} /> Do SmartMEDIXu
                    </button>
                  ) : (
                    <div className="exp-item exp-item--disabled">
                      <span className="exp-radio" />
                      <Plug size={16} /> Do SmartMEDIXu
                      <span className="exp-caption">SmartMEDIX není propojen — nastavíte v sekci Propojení</span>
                    </div>
                  )}
                  <button
                    className="popover-item exp-item"
                    onClick={() => {
                      setExportTarget("pdf");
                      setExportMenuOpen(false);
                    }}
                  >
                    <span
                      className={`exp-radio ${exportTarget === "pdf" ? "exp-radio--on" : ""}`}
                    />
                    <Download size={16} /> Export do PDF
                  </button>
                </div>
              </>
            )}
          </span>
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

  const generateBtn = canGenerate && !generating && composerMode === "default" && (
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

  /* v4: vstupy konceptu žijí v obsahové ploše, ne v composeru */
  const conceptInputsBlock = visit && visit.isDraft && visit.inputs.length > 0 && (
    <div className="cinputs-card">
      <div className="cinputs-head">
        Vstupy konceptu <span className="cinputs-count">{visit.inputs.length}</span>
        <button
          className="btn-ghost btn-ghost--danger cinputs-clear"
          onClick={() => setConfirmClear(true)}
        >
          <Trash2 size={14} /> Zahodit vstupy
        </button>
      </div>
      {visit.inputs.map((inp) => {
        const icon =
          inp.kind === "audio" ? (
            <Mic size={16} className="ic-audio" />
          ) : inp.kind === "note" ? (
            <StickyNote size={16} className="ic-note" />
          ) : (
            <Paperclip size={16} className="ic-file" />
          );
        const sub =
          inp.kind === "audio"
            ? `Nahrávka · ${fmtDur(inp.duration)} · Přepis`
            : inp.kind === "note"
            ? inp.text || "Poznámka"
            : "Příloha";
        return (
          <div
            className={`cinputs-row ${inp.id === detailId ? "cinputs-row--active" : ""}`}
            key={inp.id}
            role="button"
            tabIndex={0}
            onClick={() => toggleDetail(inp.id)}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && toggleDetail(inp.id)}
          >
            <span className={`cinputs-ic cinputs-ic--${inp.kind}`}>{icon}</span>
            <span className="cinputs-body">
              <span className="cinputs-name">{inp.kind === "note" ? "Poznámka" : inp.label}</span>
              <span className="cinputs-sub">{sub}</span>
            </span>
            <button
              className="pill-x cinputs-x"
              aria-label={`Odebrat ${inp.label}`}
              onClick={(e) => {
                e.stopPropagation();
                askRemoveInput(inp.id);
              }}
            >
              <X size={12} />
            </button>
            <ChevronRight size={15} className="cinputs-chev" />
          </div>
        );
      })}
      {generateBtn && <div className="cinputs-footer">{generateBtn}</div>}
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

      {visit.isDraft ? null : (
        <span className="kebab-wrap">
          <button
            className="circle-btn circle-btn--ghost"
            onClick={() => {
              setKebabExportOpen(false);
              setVisitMenuOpen((o) => !o);
            }}
            aria-label="Možnosti návštěvy"
          >
            <MoreVertical size={18} />
          </button>
          {visitMenuOpen && (
            <>
              <div className="backdrop" onClick={() => setVisitMenuOpen(false)} />
              <div className="popover popover--right popover--actions">
                <button
                  className={`popover-item ${generating ? "popover-item--disabled" : ""}`}
                  onClick={
                    generating
                      ? undefined
                      : () => {
                          setVisitMenuOpen(false);
                          startEdit();
                        }
                  }
                >
                  <Pencil size={14} /> Upravit
                </button>
                <button
                  className="popover-item"
                  onClick={() => {
                    setVisitMenuOpen(false);
                    toggleList("live");
                  }}
                >
                  <Plus size={14} /> Přidat vstupy
                </button>
                <span
                  className="submenu-wrap"
                  onMouseEnter={() => !generating && setKebabExportOpen(true)}
                  onMouseLeave={() => setKebabExportOpen(false)}
                >
                  <button
                    className={`popover-item ${generating ? "popover-item--disabled" : ""}`}
                    onClick={generating ? undefined : () => setKebabExportOpen((o) => !o)}
                    aria-expanded={kebabExportOpen}
                    aria-haspopup="menu"
                  >
                    <Download size={14} /> Exportovat
                    <ChevronRight size={13} style={{ marginLeft: "auto" }} />
                  </button>
                  {kebabExportOpen && !generating && (
                    <div className="popover popover--flyout">
                      <button
                        className="popover-item"
                        onClick={() => {
                          setVisitMenuOpen(false);
                          performExport("copy");
                        }}
                      >
                        <Copy size={14} /> Kopírovat
                      </button>
                      <button
                        className="popover-item"
                        onClick={() => {
                          setVisitMenuOpen(false);
                          performExport("medevio");
                        }}
                      >
                        <Link size={14} /> Do Medevia
                      </button>
                      {integrations.smartmedix ? (
                        <button
                          className="popover-item"
                          onClick={() => {
                            setVisitMenuOpen(false);
                            performExport("smartmedix");
                          }}
                        >
                          <Plug size={14} /> Do SmartMEDIXu
                        </button>
                      ) : (
                        <div className="popover-item popover-item--disabled">
                          <Plug size={14} /> Do SmartMEDIXu
                          <span className="exp-caption">SmartMEDIX není propojen</span>
                        </div>
                      )}
                      <button
                        className="popover-item"
                        onClick={() => {
                          setVisitMenuOpen(false);
                          performExport("pdf");
                        }}
                      >
                        <Download size={14} /> Export do PDF
                      </button>
                    </div>
                  )}
                </span>
                <button
                  className="popover-item"
                  onClick={() => {
                    setVisitMenuOpen(false);
                    setRenameVal(visit.name);
                    setRenaming(true);
                  }}
                >
                  <TextCursor size={14} /> Přejmenovat
                </button>
                <div className="popover-div" />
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
        <button className="rail-btn" onClick={() => setRailSection("visits")}>
          <span className={`rail-ic ${railSection === "visits" ? "rail-ic--active" : ""}`}>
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
        <button className="rail-btn" onClick={() => setRailSection("integrations")}>
          <span className={`rail-ic ${railSection === "integrations" ? "rail-ic--active" : ""}`}>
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

      {railSection === "integrations" && (
        <IntegrationsSection
          integrations={integrations}
          onToggle={(id, val) => setIntegrations((s) => ({ ...s, [id]: val }))}
          setToast={setToast}
        />
      )}

      {railSection === "visits" && (
      <>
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
            Začínáme{" "}
            <span className="onb-count">
              {2 + (integrations.medevio || integrations.smartmedix ? 1 : 0)} / 4
            </span>
          </div>
          <div className="onb-bar">
            <div
              className="onb-bar-fill"
              style={{
                width: `${((2 + (integrations.medevio || integrations.smartmedix ? 1 : 0)) / 4) * 100}%`,
              }}
            />
          </div>
          <ul className="onb-list">
            <li className="onb-done">
              <Check size={13} /> Povolit mikrofon
            </li>
            <li className="onb-done">
              <Check size={13} /> První vygenerovaná zpráva
            </li>
            <li className={integrations.medevio || integrations.smartmedix ? "onb-done" : ""}>
              {integrations.medevio || integrations.smartmedix ? (
                <Check size={13} />
              ) : (
                <Plug size={13} />
              )}{" "}
              Připojit NIS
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
                  {visit.isDraft && !generating && (
                    <span className="kebab-wrap concept-kebab">
                      <button
                        className="circle-btn circle-btn--ghost"
                        onClick={() => setVisitMenuOpen((o) => !o)}
                        aria-label="Možnosti konceptu"
                      >
                        <MoreVertical size={18} />
                      </button>
                      {visitMenuOpen && (
                        <>
                          <div className="backdrop" onClick={() => setVisitMenuOpen(false)} />
                          <div className="popover popover--right popover--actions">
                            <button
                              className="popover-item"
                              onClick={() => {
                                setVisitMenuOpen(false);
                                setRenameVal(visit.name);
                                setRenaming(true);
                              }}
                            >
                              <TextCursor size={14} /> Přejmenovat
                            </button>
                            {visit.inputs.length > 0 && (
                              <button
                                className="popover-item"
                                onClick={() => {
                                  setVisitMenuOpen(false);
                                  setConfirmClear(true);
                                }}
                              >
                                <Trash2 size={14} /> Zahodit vstupy
                              </button>
                            )}
                            <div className="popover-div" />
                            <button
                              className="popover-item popover-item--danger"
                              onClick={deleteVisit}
                            >
                              <Trash2 size={14} /> Smazat koncept
                            </button>
                          </div>
                        </>
                      )}
                    </span>
                  )}
                  {visit.isDraft && !generating ? conceptHero : headerEl}

                  {!generating && visit.versions.length === 0 && visit.inputs.length === 0 && (
                    <div className="empty-hint empty-hint--draft">
                      <p>
                        Vyberte šablonu, zaznamenejte návštěvu nebo přidejte další vstupy a
                        vygenerujte zprávu.
                      </p>
                      <ArrowDown size={22} className="empty-hint-arrow" />
                    </div>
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
                      onSelectType={selectType}
                      selectedType={visit.visitType}
                      onPickDrug={pickDrug}
                      onFillEdit={startEditFocused}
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
                {visit.isDraft && !generating && conceptInputsBlock}
                <div className="composer composer--docked" ref={composerRef}>
                  <AnimatedHeight>
                    <div key={composerMode} className="fade-swap">
                      {composerCore}
                    </div>
                  </AnimatedHeight>
                </div>
              </>
            ) : (
              <div className="center-wrap">
                <div className="center-stack">
                  {headerEl}
                  {conceptInputsBlock}
                  <div className="composer composer--center" ref={composerRef}>
                    <AnimatedHeight>
                      <div key={composerMode} className="fade-swap">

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
            onAddRecord={panelShown.version.live ? startRecording : undefined}
            onAddNote={panelShown.version.live ? () => setNoteOpen(true) : undefined}
            onAddFile={panelShown.version.live ? handleAddFile : undefined}
            onDelete={panelShown.version.live ? askRemoveInput : undefined}
            onRegen={
              panelShown.version.live &&
              visit &&
              visit.versions.length > 0 &&
              inputsDirty &&
              !generating
                ? () => {
                    closePanel();
                    generate();
                  }
                : undefined
            }
          />
        )}
      </aside>

      {/* v5: editační chat — pokyny hlasem/textem v bočním panelu */}
      <aside className={`detail-panel ${editing ? "detail-panel--open" : ""}`}>
        {editing && (
          <div className="detail-inner echat">
            <div className="detail-head">
              <div>
                <div className="detail-kind">Úprava zprávy</div>
                <div className="detail-title">
                  <Pencil size={16} /> Pokyny a diktát
                </div>
              </div>
              <button
                className="circle-btn circle-btn--ghost"
                onClick={tryCancelEdit}
                aria-label="Zavřít úpravy"
              >
                <X size={18} />
              </button>
            </div>

            <div className="echat-msgs">
              {editChat.length === 0 && (
                <p className="echat-empty">
                  Řekněte nebo napište, co mám ve zprávě změnit — každý pokyn se hned
                  promítne jako nová verze. Text zprávy můžete zároveň upravovat ručně.
                </p>
              )}
              {editChat.map((m, i) => (
                <div
                  key={i}
                  className={`echat-bubble ${m.role === "user" ? "echat-bubble--user" : ""}`}
                >
                  {m.text}
                </div>
              ))}
            </div>

            <div className={`dictate-field ${dictState === "recording" ? "dictate-field--on" : ""}`}>
              <input
                autoFocus
                value={dictText}
                placeholder="Napište nebo nadiktujte pokyn…"
                onChange={(e) => setDictText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") applyChatInstruction();
                  if (e.key === "Escape") tryCancelEdit();
                }}
              />
              <span className="dict-cluster">
                {dictState === "recording" && (
                  <>
                    <button className="dict-stop" onClick={stopDictRec} aria-label="Ukončit diktování">
                      <Square size={10} fill="currentColor" />
                    </button>
                    <span className="dict-timer">{fmtDur(dictSeconds)}</span>
                    <span className="dict-wave" aria-hidden="true">
                      <Waveform bars={6} />
                    </span>
                  </>
                )}
                {dictState === "transcribing" && (
                  <span className="dict-status">
                    <Loader2 size={14} className="spin" /> Přepisuji…
                  </span>
                )}
                {dictState === "idle" && (
                  <button className="dict-mic" onClick={startDictRec} aria-label="Diktovat">
                    <Mic size={15} />
                  </button>
                )}
              </span>
            </div>
            <button
              className="btn-dark echat-send"
              disabled={!dictText.trim()}
              onClick={applyChatInstruction}
            >
              <ArrowUp size={15} /> Odeslat pokyn
            </button>
          </div>
        )}
      </aside>
      </>
      )}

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

      {confirmCancelEdit && (
        <div className="modal-backdrop" onClick={() => setConfirmCancelEdit(false)}>
          <div
            className="modal"
            role="alertdialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-title">Zahodit úpravy?</div>
            <p className="modal-text">
              Provedené změny v textu ani diktovaný pokyn se neuloží.
            </p>
            <div className="modal-actions">
              <button className="btn-tint" onClick={() => setConfirmCancelEdit(false)}>
                Pokračovat v úpravách
              </button>
              <button
                className="btn-danger"
                onClick={() => {
                  setConfirmCancelEdit(false);
                  cancelEdit();
                }}
              >
                Zahodit
              </button>
            </div>
          </div>
        </div>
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
            <div className="modal-title">
              Smazat {confirmVisitDelete.isDraft ? "koncept" : "návštěvu"}?
            </div>
            <p className="modal-text">
              Opravdu chcete smazat{" "}
              {confirmVisitDelete.isDraft
                ? `koncept „${confirmVisitDelete.name}“ včetně všech vstupů`
                : `návštěvu „${confirmVisitDelete.name}“ včetně všech verzí zprávy a vstupů`}
              ? Tato akce je nevratná.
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
.report-scroll{position:relative;flex:1;overflow-y:auto;min-height:0;padding:6px 0 10px;display:flex;flex-direction:column;gap:14px;scrollbar-gutter:stable both-edges}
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
.section-edit{width:100%;border:1.5px solid var(--line);border-radius:14px;padding:11px 13px;font-size:14.5px;line-height:1.6;color:var(--navy);resize:none;overflow:hidden;outline:none;background:#FBFBFE;font-family:inherit;transition:border-color .13s,box-shadow .13s}
.section-edit:focus{border-color:var(--navy);box-shadow:0 0 0 1px var(--navy);background:#fff}
.fmt-bar{display:inline-flex;align-items:center;gap:4px;margin-left:auto}
.fmt-btn{display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:8px;border:1px solid var(--line);background:#fff;color:var(--navy);font-size:12.5px;cursor:pointer;transition:background .12s}
.fmt-btn:hover{background:#F2F4FC}
.fmt-div{width:1px;height:16px;background:var(--line);margin:0 3px}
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

/* --- v4: vstupy konceptu v obsahové ploše --- */
.ilist-adds{display:flex;gap:7px;margin-bottom:6px}
.ilist-adds .input-btn{flex:1;justify-content:center;padding:9px 6px;font-size:12.5px}
.ilist-regen{margin-top:12px;width:100%;justify-content:center}
.ilist-row{cursor:pointer}
.ilist-del{display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:50%;border:none;background:transparent;color:#62708C;cursor:pointer;flex-shrink:0;transition:background .13s,color .13s}
.ilist-del:hover{background:#FBEFEC;color:#C43D2A}
.typeselect-pencil{width:30px;height:30px;margin-left:2px}
.int-grid{width:min(820px,100%);margin:6px auto 0;display:flex;gap:16px;flex-wrap:wrap;align-content:flex-start}
.int-card{flex:1 1 340px;max-width:400px;background:#fff;border-radius:20px;box-shadow:0 3px 14px rgba(44,71,103,.06);display:flex;flex-direction:column}
.int-card-top{display:flex;gap:13px;padding:18px 18px 14px}
.int-ic{display:flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:13px;background:#E6ECFC;color:var(--navy);flex-shrink:0}
.int-card-txt{display:flex;flex-direction:column;gap:4px;min-width:0}
.int-name{font-size:16px;font-weight:600;color:var(--navy)}
.int-desc{font-size:13px;line-height:1.5;color:#62708C}
.int-card-foot{display:flex;align-items:center;justify-content:space-between;border-top:1px solid var(--line);padding:12px 18px}
.int-status{display:inline-flex;align-items:center;gap:7px;font-size:13px;font-weight:600;color:#62708C}
.int-dot{width:8px;height:8px;border-radius:50%;background:#8B99B8}
.int-status--on{color:#2F6B4A}
.int-status--on .int-dot{background:#2F6B4A}
.int-label{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;color:var(--navy);margin-top:4px}
.int-badge{font-size:11px;font-weight:700;background:#EAF4EE;color:#2F6B4A;border-radius:999px;padding:2px 9px}
.int-input{width:100%;border:1.5px solid var(--line);border-radius:12px;padding:10px 13px;font-size:13.5px;color:var(--navy);font-family:inherit;outline:none;background:#fff;transition:border-color .13s}
.int-input:focus,.int-input:focus-within{border-color:var(--lav)}
.int-input--row{display:flex;align-items:center;gap:6px;padding:2px 6px 2px 13px}
.int-input--row input{flex:1;border:none;outline:none;font:inherit;color:var(--navy);padding:8px 0;background:transparent}
.int-eye{display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:8px;border:none;background:transparent;color:#62708C;cursor:pointer}
.int-eye:hover{background:#F2F4FC}
.int-caption{font-size:12px;line-height:1.5;color:#62708C}
.int-caption code{background:#EDF0FB;border-radius:5px;padding:1px 5px;font-size:11.5px}
.int-info{background:#E6ECFC;border-radius:12px;padding:12px 14px;font-size:13px;line-height:1.55;color:var(--navy)}
.int-steps{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px;font-size:13px;line-height:1.5;color:var(--navy)}
.int-actions{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:6px}
.drug-wrap{position:relative;display:inline-flex;vertical-align:baseline}
.drug-chip{display:inline-flex;align-items:center;gap:3px;border:none;background:none;padding:0 2px;border-radius:6px;font:inherit;color:var(--navy);cursor:pointer;text-decoration:underline dotted #8B99B8;text-decoration-thickness:1.5px;text-underline-offset:3px;transition:background .13s,text-decoration-color .13s}
.drug-chip:hover{background:#F2F4FC;text-decoration-color:var(--navy)}
.drug-chip svg{color:#8B99B8}
.drug-plain{font:inherit}
.drug-pop{left:0;top:calc(100% + 5px);min-width:220px}
.drug-opt{display:flex;align-items:center;gap:10px}
.drug-dot{width:8px;height:8px;border-radius:50%;border:1.5px solid transparent;flex-shrink:0}
.drug-dot--on{background:var(--lav);border-color:var(--navy)}
.fill-muted{color:#8B99B8;font-style:italic}
.fill-cta{display:inline-flex;align-items:center;gap:6px;vertical-align:baseline}
.fill-btn{display:inline-flex;align-items:center;gap:5px;border:1.5px dashed #B9C6E8;background:#F7F8FD;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:600;color:var(--navy);cursor:pointer;transition:background .13s,border-color .13s}
.fill-btn:hover{background:#EDF0FB;border-color:#62708C}
.fill-btn--voice{background:#FFF3F0;border-color:#E8B4A8}
.fill-btn--voice:hover{background:#FFE9E4;border-color:#E8503A}
.btn-tint--edit:disabled,.split-main:disabled,.split-caret:disabled{opacity:.55;cursor:default}
.split-wrap{position:relative;display:inline-flex}
.split-main{border-radius:999px 0 0 999px !important;padding:0 14px 0 20px !important}
.split-caret{border-radius:0 999px 999px 0 !important;padding:0 11px !important;border-left:1px solid rgba(255,255,255,.28) !important;margin-left:0}
.popover--export{left:auto;right:0;min-width:280px}
.popover--actions{min-width:250px;max-height:none;overflow:visible}
.popover-div{height:1px;background:var(--line);margin:6px 8px}
.submenu-wrap{position:relative;display:block}
.submenu-wrap > .popover-item{width:100%}
.popover--flyout{position:absolute;right:calc(100% + 6px);left:auto;top:-7px;min-width:240px}
.popover-item--disabled{opacity:.55;cursor:default;display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:9px 12px;font-size:13.5px;color:var(--navy)}
.popover-item--disabled .exp-caption{padding-left:24px}
.concept-kebab{position:absolute;top:8px;right:6px;z-index:5}
.exp-item{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.exp-item--disabled{padding:9px 12px;color:#62708C;opacity:.75;font-size:13.5px}
.exp-caption{flex-basis:100%;font-size:11.5px;color:#62708C;padding-left:44px;margin-top:-4px}
.exp-radio{width:15px;height:15px;border-radius:50%;border:2px solid #62708C;flex-shrink:0;transition:border-color .12s,box-shadow .12s}
.exp-radio--on{border-color:var(--navy);border-width:5px}
.typeselect-title{display:inline-flex;align-items:center;gap:9px;border:none;background:none;font:inherit;color:inherit;cursor:pointer;padding:3px 10px 3px 8px;margin-left:-8px;border-radius:12px;transition:background .13s}
.typeselect-title:hover{background:#F2F4FC}
.tst-pencil{color:#62708C;margin-left:1px}
.report-title .typeselect-wrap{display:inline-flex;position:relative}
.concept-hero{width:min(820px,100%);margin:auto;display:flex;flex-direction:column;align-items:flex-start;text-align:left;gap:2px}
.concept-hero h1{font-size:32px;font-weight:400;letter-spacing:-.01em;line-height:1.12;color:var(--navy);margin-bottom:3px}
.concept-hero-sub{display:block;font-size:14px;line-height:1.4;color:var(--muted)}
.concept-hero-input{max-width:460px}
.empty-hint--draft{width:min(820px,100%);margin:0 auto;display:flex;flex-direction:column;align-items:flex-start;text-align:left;gap:10px;color:#62708C;font-size:15px;line-height:1.6;padding:0 0 4px 4px}
.empty-hint--draft p{max-width:520px}
.empty-hint--draft .empty-hint-arrow{margin-left:8px}
.empty-hint-arrow{color:#62708C;animation:hintBounce 1.6s ease-in-out infinite}
@keyframes hintBounce{0%,100%{transform:translateY(0)}50%{transform:translateY(7px)}}
@media (prefers-reduced-motion: reduce){.empty-hint-arrow{animation:none}}
.composer-bottom--v3.composer-bottom--concept .composer-actions{gap:8px}
.composer-bottom--v3.composer-bottom--concept .composer-actions .input-btn{width:auto;height:42px;box-sizing:border-box;padding:0 16px;border-radius:999px;gap:7px;justify-content:center}
.composer-bottom--v3.composer-bottom--concept .input-btn .ib-label{display:inline}
.cinputs-card{background:#fff;border-radius:20px;padding:14px 16px;box-shadow:0 3px 14px rgba(44,71,103,.06);width:min(820px,100%);margin:0 auto}
.cinputs-footer{display:flex;justify-content:flex-end;margin-top:10px;padding-top:12px;border-top:1px solid var(--line)}
.cinputs-head{display:flex;align-items:center;gap:8px;font-size:14px;font-weight:600;color:var(--navy);margin-bottom:8px}
.cinputs-clear{margin-left:auto;padding:7px 13px;font-size:12.5px}
.cinputs-count{font-size:11.5px;font-weight:700;background:#E1E8FB;border-radius:999px;padding:2px 9px}
.cinputs-row{display:flex;align-items:center;gap:11px;padding:9px 8px;border-radius:12px;cursor:pointer;transition:background .12s}
.cinputs-row:hover{background:#F5F6FC}
.cinputs-row--active{background:#EDF0FB}
.cinputs-ic{display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:10px;flex-shrink:0}
.cinputs-ic--audio{background:#FFE9E4}
.cinputs-ic--note{background:#FDF4D8}
.cinputs-ic--file{background:#E6ECFC}
.cinputs-body{display:flex;flex-direction:column;min-width:0;flex:1}
.cinputs-name{font-size:13.5px;font-weight:600;color:var(--navy);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cinputs-sub{font-size:11.5px;color:#62708C;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cinputs-x{opacity:1}
.cinputs-chev{color:#62708C;flex-shrink:0}

/* --- v3 --- */
.toast{position:fixed;left:50%;top:20px;transform:translateX(-50%);z-index:80;display:flex;align-items:center;gap:8px;background:var(--navy);color:#fff;border-radius:999px;padding:11px 20px;font-size:13.5px;font-weight:600;box-shadow:0 8px 26px rgba(30,42,64,.28);animation:toastDown .28s cubic-bezier(.2,.7,.3,1.1)}
@keyframes toastDown{from{transform:translateX(-50%) translateY(-56px);opacity:0}to{transform:translateX(-50%) translateY(0);opacity:1}}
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
.dictate-field{flex:1;display:flex;align-items:center;gap:9px;border:1.5px solid var(--line);border-radius:16px;padding:6px 6px 6px 14px;background:#fff;transition:border-color .15s}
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
.echat{display:flex;flex-direction:column}
.echat-msgs{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:8px;padding:2px 0 10px}
.echat-empty{font-size:13px;line-height:1.6;color:#62708C;background:#F7F8FD;border-radius:12px;padding:12px 14px}
.echat-bubble{max-width:88%;align-self:flex-start;background:#fff;border:1px solid var(--line);border-radius:14px 14px 14px 4px;padding:9px 13px;font-size:13px;line-height:1.5;color:var(--navy)}
.echat-bubble--user{align-self:flex-end;background:#E6ECFC;border:none;border-radius:14px 14px 4px 14px}
.echat-send{width:100%;justify-content:center;margin-top:10px}
.echat .dictate-field{flex:none}
.dict-cluster{display:flex;align-items:center;gap:9px;flex-shrink:0;padding-right:4px}
.dict-stop{width:26px;height:26px;border-radius:50%;border:none;background:var(--red);color:#fff;display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;transition:filter .13s}
.dict-stop:hover{filter:brightness(1.08)}
.dict-timer{font-size:13px;font-weight:600;color:var(--red);font-variant-numeric:tabular-nums}
.dict-wave{display:flex;align-items:center;width:52px;overflow:hidden}
.dict-wave .waveform{flex:none;width:52px;height:20px;gap:2px}
.dict-wave .wavebar{width:2.5px;max-height:16px}
.dict-status{display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;color:#62708C;white-space:nowrap}
.spin{animation:dictspin 1s linear infinite}
@keyframes dictspin{to{transform:rotate(360deg)}}
.dict-mic{width:32px;height:32px;border-radius:50%;border:none;background:#FFE9E4;color:var(--navy);display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;transition:background .13s}
.dict-mic:hover{background:#FFDCD4}
.dictate-mic2{display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:50%;border:none;background:#FFE9E4;color:var(--navy);cursor:pointer;flex-shrink:0;transition:background .13s}
.dictate-mic2:hover{background:#FFDCD4}
.dictate-mic2--on{background:var(--red);color:#fff;animation:recpulse 1.2s ease-in-out infinite}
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
  .visit-header,.report-card,.hist-card,.hist-heading,.ilist-adds{display:flex;gap:7px;margin-bottom:6px}
.ilist-adds .input-btn{flex:1;justify-content:center;padding:9px 6px;font-size:12.5px}
.ilist-regen{margin-top:12px;width:100%;justify-content:center}
.ilist-row{cursor:pointer}
.ilist-del{display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:50%;border:none;background:transparent;color:#62708C;cursor:pointer;flex-shrink:0;transition:background .13s,color .13s}
.ilist-del:hover{background:#FBEFEC;color:#C43D2A}
.typeselect-pencil{width:30px;height:30px;margin-left:2px}
.int-grid{width:min(820px,100%);margin:6px auto 0;display:flex;gap:16px;flex-wrap:wrap;align-content:flex-start}
.int-card{flex:1 1 340px;max-width:400px;background:#fff;border-radius:20px;box-shadow:0 3px 14px rgba(44,71,103,.06);display:flex;flex-direction:column}
.int-card-top{display:flex;gap:13px;padding:18px 18px 14px}
.int-ic{display:flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:13px;background:#E6ECFC;color:var(--navy);flex-shrink:0}
.int-card-txt{display:flex;flex-direction:column;gap:4px;min-width:0}
.int-name{font-size:16px;font-weight:600;color:var(--navy)}
.int-desc{font-size:13px;line-height:1.5;color:#62708C}
.int-card-foot{display:flex;align-items:center;justify-content:space-between;border-top:1px solid var(--line);padding:12px 18px}
.int-status{display:inline-flex;align-items:center;gap:7px;font-size:13px;font-weight:600;color:#62708C}
.int-dot{width:8px;height:8px;border-radius:50%;background:#8B99B8}
.int-status--on{color:#2F6B4A}
.int-status--on .int-dot{background:#2F6B4A}
.int-label{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;color:var(--navy);margin-top:4px}
.int-badge{font-size:11px;font-weight:700;background:#EAF4EE;color:#2F6B4A;border-radius:999px;padding:2px 9px}
.int-input{width:100%;border:1.5px solid var(--line);border-radius:12px;padding:10px 13px;font-size:13.5px;color:var(--navy);font-family:inherit;outline:none;background:#fff;transition:border-color .13s}
.int-input:focus,.int-input:focus-within{border-color:var(--lav)}
.int-input--row{display:flex;align-items:center;gap:6px;padding:2px 6px 2px 13px}
.int-input--row input{flex:1;border:none;outline:none;font:inherit;color:var(--navy);padding:8px 0;background:transparent}
.int-eye{display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:8px;border:none;background:transparent;color:#62708C;cursor:pointer}
.int-eye:hover{background:#F2F4FC}
.int-caption{font-size:12px;line-height:1.5;color:#62708C}
.int-caption code{background:#EDF0FB;border-radius:5px;padding:1px 5px;font-size:11.5px}
.int-info{background:#E6ECFC;border-radius:12px;padding:12px 14px;font-size:13px;line-height:1.55;color:var(--navy)}
.int-steps{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px;font-size:13px;line-height:1.5;color:var(--navy)}
.int-actions{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:6px}
.split-wrap{position:relative;display:inline-flex}
.split-main{border-radius:999px 0 0 999px !important;padding:0 14px 0 20px !important}
.split-caret{border-radius:0 999px 999px 0 !important;padding:0 11px !important;border-left:1px solid rgba(255,255,255,.28) !important;margin-left:0}
.popover--export{left:auto;right:0;min-width:280px}
.popover--actions{min-width:250px;max-height:none;overflow:visible}
.popover-div{height:1px;background:var(--line);margin:6px 8px}
.submenu-wrap{position:relative;display:block}
.submenu-wrap > .popover-item{width:100%}
.popover--flyout{position:absolute;right:calc(100% + 6px);left:auto;top:-7px;min-width:240px}
.popover-item--disabled{opacity:.55;cursor:default;display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:9px 12px;font-size:13.5px;color:var(--navy)}
.popover-item--disabled .exp-caption{padding-left:24px}
.concept-kebab{position:absolute;top:8px;right:6px;z-index:5}
.exp-item{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.exp-item--disabled{padding:9px 12px;color:#62708C;opacity:.75;font-size:13.5px}
.exp-caption{flex-basis:100%;font-size:11.5px;color:#62708C;padding-left:44px;margin-top:-4px}
.exp-radio{width:15px;height:15px;border-radius:50%;border:2px solid #62708C;flex-shrink:0;transition:border-color .12s,box-shadow .12s}
.exp-radio--on{border-color:var(--navy);border-width:5px}
.typeselect-title{display:inline-flex;align-items:center;gap:9px;border:none;background:none;font:inherit;color:inherit;cursor:pointer;padding:3px 10px 3px 8px;margin-left:-8px;border-radius:12px;transition:background .13s}
.typeselect-title:hover{background:#F2F4FC}
.tst-pencil{color:#62708C;margin-left:1px}
.report-title .typeselect-wrap{display:inline-flex;position:relative}
.cinputs-card{width:100%}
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



  /* zpráva jen ke čtení */
  .report-head-actions .btn-ghost--icon{display:none}
  .sel-popup{display:none}

  /* boční panel jako bottom sheet */
  .detail-panel{position:fixed;left:0;right:0;bottom:0;top:auto;width:100%;z-index:50;transform:translateY(105%);transition:transform .32s cubic-bezier(.4,0,.2,1);overflow:visible}
  .detail-panel--open{width:100%;transform:translateY(0)}
  .detail-inner{width:100%;margin:0;border-radius:20px 20px 0 0;max-height:75vh;box-shadow:0 -12px 40px rgba(30,42,64,.22)}
}
`;
