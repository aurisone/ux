import React, { useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback } from "react";
import {
  Mic, Search, Plus, X, Users, User, ChevronsUpDown, MoreVertical, MoreHorizontal, Copy, Check, Star, ChevronDown, ChevronRight, HelpCircle, Mail, Pencil, Trash2, StickyNote, FileImage, Sparkles, FileText, Download, Play, Pause, Stethoscope, ShieldCheck, ArrowLeftRight, ClipboardCheck, CalendarClock, Repeat, UserPlus, MessageCircle, Syringe, LayoutTemplate, Plug, KeyRound, Paperclip, ChevronLeft, ChevronUp, History, Menu, Camera, ClipboardList, ArrowUp, Square, ArrowDown, List, ListOrdered, Link, Eye, Loader2, TextCursor, Printer, UserPen, Bold, Italic, HeartPulse, FileAudio, Folder, CheckSquare, EyeOff, Undo2, ArrowLeft
} from "lucide-react";
import { EN } from "./auris-navstevy-prototyp-v11.en.js";

/* i18n: UI copy and mock data are written in Czech; t() swaps in the English string from the
   dictionary when the language is "en" (named tx so local variables called t do not shadow it). The language is fixed at load (data is built at module
   load), so switching it in the account menu stores the choice and reloads. */
const LANG = (() => {
  try {
    const q = new URLSearchParams(window.location.search).get("lang");
    if (q === "en" || q === "cs") return q;
    return window.localStorage.getItem("auris-lang") === "en" ? "en" : "cs";
  } catch {
    return "cs";
  }
})();
const tx = (key, ...args) => {
  const s = LANG === "en" ? EN[key] ?? key : key;
  return args.length ? s.replace(/\{(\d+)\}/g, (_, i) => String(args[i])) : s;
};
const setLang = (lang) => {
  try {
    window.localStorage.setItem("auris-lang", lang);
  } catch {}
  const u = new URL(window.location.href);
  u.searchParams.set("lang", lang);
  window.location.replace(u.toString());
};

/* ------------------------------------------------------------------ */
/*  Konstanty a helpery                                                */
/* ------------------------------------------------------------------ */

/* Šablona = struktura zprávy. Popis v tooltipu i sekce mocku se odvozují odsud. */
const TEMPLATES = {
  [tx("Ambulantní zpráva")]: {
    purpose: tx("Strukturovaný záznam z běžné ambulantní návštěvy pacienta."),
    sections: [tx("Anamnéza"), tx("Subj."), tx("Obj."), tx("Medikace"), tx("Závěr"), tx("Doporučení")],
    inputs: tx("Nahrávka z návštěvy, případně poznámka nebo příloha"),
    output: tx("Přenést do NIS"),
  },
  [tx("Preventivní prohlídka")]: {
    purpose: tx("Záznam preventivní prohlídky včetně provedených vyšetření."),
    sections: [tx("Anamnéza"), tx("Obj."), tx("Provedená vyšetření"), tx("Závěr"), tx("Doporučení")],
    inputs: tx("Nahrávka z návštěvy, výsledky vyšetření jako příloha"),
    output: tx("Přenést do NIS"),
  },
  [tx("Posudková zpráva")]: {
    purpose: tx("Lékařský posudek pro úřední a pojistné účely."),
    sections: [tx("Anamnéza"), tx("Obj."), tx("Posouzení"), tx("Posudkový závěr")],
    inputs: tx("Nahrávka nebo poznámka, podklady od pacienta jako příloha"),
    output: tx("Stáhnout PDF"),
  },
  [tx("Dispenzarizace")]: {
    purpose: tx("Záznam z dispenzární kontroly dlouhodobě sledovaného pacienta."),
    sections: [tx("Průběh od minulé kontroly"), tx("Subj."), tx("Obj."), tx("Závěr"), tx("Termín další kontroly")],
    inputs: tx("Nahrávka z návštěvy"),
    output: tx("Přenést do NIS"),
  },
  [tx("Kontrolní vyšetření")]: {
    purpose: tx("Krátký záznam z kontrolního vyšetření."),
    sections: [tx("Subj."), tx("Obj."), tx("Závěr"), tx("Th.+Dop.")],
    inputs: tx("Nahrávka z návštěvy"),
    output: tx("Přenést do NIS"),
  },
  [tx("Vstupní vyšetření")]: {
    purpose: tx("Komplexní vstupní vyšetření nového pacienta."),
    sections: [tx("OA"), tx("RA"), tx("FA"), tx("AA"), tx("PSA"), tx("Subj."), tx("Obj."), tx("Závěr")],
    inputs: tx("Nahrávka z návštěvy, výpis z předchozí dokumentace jako příloha"),
    output: tx("Přenést do NIS"),
  },
  [tx("Konzultace")]: {
    purpose: tx("Záznam z konzultace bez fyzikálního vyšetření."),
    sections: [tx("Důvod konzultace"), tx("Shrnutí"), tx("Doporučení")],
    inputs: tx("Nahrávka hovoru nebo poznámka"),
    output: tx("Odeslat e-mailem"),
  },
  [tx("Očkování")]: {
    purpose: tx("Záznam o provedeném očkování."),
    sections: [tx("Vakcína"), tx("Šarže"), tx("Místo aplikace"), tx("Reakce"), tx("Termín další dávky")],
    inputs: tx("Krátká nahrávka nebo poznámka"),
    output: tx("Přenést do NIS"),
  },
  [tx("Výpis z dokumentace")]: {
    purpose: tx("Strukturovaný výpis ze zdravotnické dokumentace pro externí použití."),
    sections: [tx("Diagnózy"), tx("Trvalá medikace"), tx("Alergie"), tx("Významné výkony a hospitalizace"), tx("Poznámka pro příjemce")],
    inputs: tx("Předchozí zprávy jako fotka nebo příloha, případně poznámka"),
    inputKinds: { primary: "file", supported: ["file", "note"] },
    output: tx("Stáhnout PDF"),
  },
  [tx("Kardiologická kontrola")]: {
    custom: true,
    createdAt: tx("Vytvořena 12. 9. 2026"),
    purpose: tx("Vaše vlastní šablona pro kontroly kardiologických pacientů."),
    sections: [tx("Subj."), tx("Obj."), "EKG", tx("Medikace"), tx("Závěr"), tx("Doporučení")],
    inputs: tx("Nahrávka z návštěvy, EKG jako příloha"),
    output: tx("Přenést do NIS"),
  },
};
const ALL_VISIT_TYPES = Object.keys(TEMPLATES);

/* Druhy vstupů. Šablona říká, které podporuje a který je primární (na mobilu hlavní tlačítko). */
const INPUT_KINDS = {
  audio: { label: tx("Nahrávka"), action: tx("Nahrát"), Icon: Mic },
  note: { label: tx("Poznámka"), action: tx("Poznámka"), Icon: StickyNote },
  file: { label: tx("Příloha"), action: tx("Příloha"), Icon: Paperclip, mobileAction: tx("Vyfotit"), MobileIcon: Camera },
};
const INPUT_KIND_IDS = Object.keys(INPUT_KINDS);
const DEFAULT_INPUTS = { primary: "audio", supported: INPUT_KIND_IDS };
const initialTemplateInputs = () =>
  Object.fromEntries(ALL_VISIT_TYPES.map((t) => [t, TEMPLATES[t].inputKinds || DEFAULT_INPUTS]));
const orderedKinds = (cfg) => [cfg.primary, ...INPUT_KIND_IDS.filter((k) => k !== cfg.primary)];
const unsupportedHint = (type, kind) => tx("Šablona {0} nepodporuje vstup {1}", type, INPUT_KINDS[kind].label.toLowerCase());

const uid = () => Math.random().toString(36).slice(2, 10);
const pad = (n) => String(n).padStart(2, "0");
const fmtDur = (s) => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
const vstupyWord = (n) => (n === 1 ? tx("vstup") : n < 5 ? tx("vstupy") : tx("vstupů"));
const inputSig = (i) => i.id + ":" + (i.rev || 0);
const nowLabel = () => {
  const d = new Date();
  return tx("Dnes · {0}:{1}", pad(d.getHours()), pad(d.getMinutes()));
};

/* onboarding: odbornost nastaví výchozí šablonu nového účtu */
const SPECIALTIES = [
  { name: tx("Praktický lékař"), template: tx("Ambulantní zpráva") },
  { name: tx("Internista"), template: tx("Kontrolní vyšetření") },
  { name: tx("Pediatr"), template: tx("Preventivní prohlídka") },
  { name: tx("Chirurgická ambulance"), template: tx("Ambulantní zpráva") },
  { name: tx("Jiná odbornost"), template: tx("Ambulantní zpráva") },
];

const MOCK_PATIENT_NAMES = [tx("Vondráčková"), tx("Horáková"), tx("Svobodová"), tx("Pokorný"), tx("Nováková")];
/* v7: název návštěvy = jméno, když je jisté, jinak důvod návštěvy (Topásek, 4/4 pojmenovávají jménem) */
const MOCK_REASONS = [tx("bolest v krku"), tx("kontrola tlaku"), tx("preventivní prohlídka"), tx("bolest zad"), tx("kašel a teplota")];

/* v8: týmy. Návštěva patří tomu, pod kým vznikla (teamId); "me" = jen pro lékaře. Prostor se pamatuje. */
const TEAMS = [
  { id: "me", name: tx("Moje návštěvy"), caption: tx("Vidíte je jen vy"), personal: true },
  { id: "vinohrady", name: tx("Ordinace Vinohrady"), caption: tx("Tým · 3 lékaři") },
  { id: "poliklinika", name: tx("Poliklinika Budějovická"), caption: tx("Tým · 6 lékařů") },
];
const teamById = (id) => TEAMS.find((t) => t.id === id) || TEAMS[0];
const readTeam = () => {
  try {
    const id = window.localStorage.getItem("auris-team");
    return TEAMS.some((t) => t.id === id) ? id : "me";
  } catch {
    return "me";
  }
};
const rememberTeam = (id) => {
  try {
    window.localStorage.setItem("auris-team", id);
  } catch {}
};
const initialTeamId = readTeam();
const newConcept = (teamId = initialTeamId) => ({
  id: uid(),
  teamId,
  isDraft: true,
  name: tx("Nová návštěva"),
  time: tx("Dnes"),
  visitType: tx("Ambulantní zpráva"),
  inputs: [],
  versions: [],
  lastGeneratedInputIds: [],
});
const initialConcept = newConcept();

const MOCK_TRANSCRIPT = [
  { who: tx("Lékař"), text: tx("Dobrý den, posaďte se. Co vás dnes přivádí?") },
  { who: tx("Pacient"), text: tx("Dobrý den, pane doktore. Cítím se dobře, přišel jsem jen na kontrolu.") },
  { who: tx("Lékař"), text: tx("Výborně. Nějaké bolesti, dušnost nebo potíže se spánkem?") },
  { who: tx("Pacient"), text: tx("Ne, nic takového. Spím dobře a chuť k jídlu mám normální.") },
  { who: tx("Lékař"), text: tx("Změřím vám tlak… 120 na 80, to je v pořádku. Léky užíváte pravidelně?") },
  { who: tx("Pacient"), text: tx("Ano, každé ráno, jak jsme se domluvili.") },
  { who: tx("Lékař"), text: tx("Skvěle. Uvidíme se tedy za půl roku, při obtížích samozřejmě dříve.") },
];

/* Přepisy pro test s lékaři (TASK-2478): fiktivní pacienti podle šablony. Index 4 a 5 cituje panel zdroje. */
/* Ukázkový rozhovor, který průvodce nechá přečíst nahlas; stejný jako v onboardingu aplikace */
const EXAMPLE_CONVERSATION = [
  { who: tx("Lékař"), text: tx("Dobrý den, posaďte se prosím. Co vás ke mně dnes přivádí?") },
  { who: tx("Pacientka"), text: tx("Dobrý den. Už asi týden mě bolí v krku a špatně se mi polyká, hlavně ráno.") },
  { who: tx("Lékař"), text: tx("Máte i teplotu?") },
  { who: tx("Pacientka"), text: tx("Měřila jsem se jednou, bylo to kolem třicet sedm pět, ale spíš večer.") },
  { who: tx("Lékař"), text: tx("A kašel, rýma?") },
  { who: tx("Pacientka"), text: tx("Kašel mám suchý, hlavně v noci. Rýmu ne.") },
  { who: tx("Lékař"), text: tx("Berete na to něco?") },
  { who: tx("Pacientka"), text: tx("Brala jsem Stoptussin, když to bylo horší, ale moc to nepomohlo.") },
  { who: tx("Lékař"), text: tx("Rozumím. Jinak se léčíte s něčím dlouhodobě?") },
  { who: tx("Pacientka"), text: tx("Se štítnou žlázou a mám cukrovku. Beru na to léky, ale nepamatuju si názvy, mám tady pro Vás seznam na papírku.") },
  { who: tx("Lékař"), text: tx("Dobře. Máte nějakou alergii?") },
  { who: tx("Pacientka"), text: tx("Na penicilin. Jednou jsem po něm měla vyrážku.") },
  { who: tx("Lékař"), text: tx("To si poznamenám. Podívám se vám do krku a poslechnu plíce.") },
  { who: tx("Pacientka"), text: tx("Dobře.") },
  { who: tx("Lékař"), text: tx("Hrdlo mírně zarudlé, mandle nezvětšené, bez povlaku. Na zadní stěně čirý hlen. Uzliny na krku nezvětšené. Poslech plic čistý, dýchání sklípkové bez vedlejších fenoménů.") },
  { who: tx("Lékař"), text: tx("Vypadá to spíš na virový zánět. Budeme léčit symptomy, kloktejte Vincentkou, užívejte ten Stoptussin 3x denně a Paralen pokud by byla teplota nad třicet osm. Klid a hodně tekutin. Kdyby se to do týdne nelepšilo nebo přišla vyšší teplota, přijďte znovu. Sestřička vám ještě před odchodem udělá CRP, jen pro kontrolu.") },
  { who: tx("Pacientka"), text: tx("Děkuji.") },
];

const TEMPLATE_TRANSCRIPTS = {
  [tx("Ambulantní zpráva")]: EXAMPLE_CONVERSATION,
  [tx("Preventivní prohlídka")]: [
    { who: tx("Lékař"), text: tx("Dobrý den, paní Horáková. Jdeme na preventivní prohlídku, nějaké potíže od minula?") },
    { who: tx("Pacient"), text: tx("Žádné, cítím se dobře. Jen na jaře mívám rýmu z pylu.") },
    { who: tx("Lékař"), text: tx("Operace, úrazy, léky? A v rodině?") },
    { who: tx("Pacient"), text: tx("Slepé střevo v roce 2010. Beru jen antikoncepci. Maminka má vysoký tlak, tatínek je zdravý.") },
    { who: tx("Lékař"), text: tx("Změřím tlak a zvážím vás… 118 na 76, puls 72, 63 kilo při 168 centimetrech, to je v normě. Štítná žláza nezvětšená, srdce i plíce v pořádku.") },
    { who: tx("Pacient"), text: tx("Cvičím dvakrát týdně, nekouřím, alkohol jen příležitostně.") },
    { who: tx("Lékař"), text: tx("Ještě moč a odběry krve, zrak a sluch jsou v pořádku. Výsledky doplníme, další prevence za dva roky, gynekologii si hlídejte u své lékařky.") },
  ],
  [tx("Kontrolní vyšetření")]: [
    { who: tx("Lékař"), text: tx("Dobrý den, pane Kopecký, jak se vám daří od poslední kontroly?") },
    { who: tx("Pacient"), text: tx("Dobře, bolesti na hrudi nemám, zadýchám se jen do kopce. Hypoglykémii jsem neměl.") },
    { who: tx("Lékař"), text: tx("Léky berete pravidelně? Jak vám vychází tlak doma?") },
    { who: tx("Pacient"), text: tx("Pravidelně. Doma mám tak 130 až 140 na 80.") },
    { who: tx("Lékař"), text: tx("Tlak 138 na 82, puls 68 pravidelný, cukr z prstu 6,8. Hmotnost 86, stejná jako minule. Otoky nemáte, pulzace na nohou hmatám.") },
    { who: tx("Pacient"), text: tx("Prestarium ráno a Metformin ráno a večer, nic jsem neměnil.") },
    { who: tx("Lékař"), text: tx("Léky necháme beze změny. Kontrola za tři měsíce s odběry, glykovaný hemoglobin, tuky a ledviny.") },
  ],
  [tx("Dispenzarizace")]: [
    { who: tx("Lékař"), text: tx("Dobrý den, paní Marešová, dispenzární kontrola štítné žlázy. Jak se cítíte?") },
    { who: tx("Pacient"), text: tx("Dobře. Únava, kterou jsem měla, po zvýšení dávky zmizela. Váha drží.") },
    { who: tx("Lékař"), text: tx("Bušení srdce, zimomřivost, potíže se spánkem?") },
    { who: tx("Pacient"), text: tx("Nic z toho. Spím dobře, cyklus pravidelný.") },
    { who: tx("Lékař"), text: tx("Tlak 122 na 78, puls 70. Štítná žláza na pohmat nezvětšená, bez uzlů, bez otoků.") },
    { who: tx("Pacient"), text: tx("Letrox beru ráno nalačno, jak jste říkal.") },
    { who: tx("Lékař"), text: tx("Dávku zatím neměníme. Kontrola za půl roku, týden předem odběr TSH a volného T4.") },
  ],
};
const transcriptFor = (visitType) => TEMPLATE_TRANSCRIPTS[visitType] || MOCK_TRANSCRIPT;
/* index řádku přepisu, ze kterého karta „Zobrazit zdroj“ cituje (vyšetření) */
const SOURCE_AT = { [tx("Ambulantní zpráva")]: 14 };
const sourceLinesFor = (visitType) => transcriptFor(visitType).slice(SOURCE_AT[visitType] ?? 4, (SOURCE_AT[visitType] ?? 4) + 2);

const TYPE_ICONS = {
  [tx("Ambulantní zpráva")]: Stethoscope,
  [tx("Preventivní prohlídka")]: ShieldCheck,
  [tx("Posudková zpráva")]: ClipboardCheck,
  [tx("Dispenzarizace")]: CalendarClock,
  [tx("Kontrolní vyšetření")]: Repeat,
  [tx("Vstupní vyšetření")]: UserPlus,
  [tx("Konzultace")]: MessageCircle,
  [tx("Očkování")]: Syringe,
  [tx("Výpis z dokumentace")]: FileText,
  [tx("Kardiologická kontrola")]: HeartPulse,
};

function TypeIcon({ type, size = 14 }) {
  const Ic = TYPE_ICONS[type] || FileText;
  return <Ic size={size} />;
}

const TYPE_DESCRIPTIONS = Object.fromEntries(
  Object.entries(TEMPLATES).map(([t, m]) => [t, tx("{0} Sekce: {1}.", m.purpose, m.sections.join(" | "))])
);

function useMediaQuery(query) {
  const [m, setM] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const fn = (e) => setM(e.matches);
    if (mq.addEventListener) mq.addEventListener("change", fn);
    else mq.addListener(fn);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener("change", fn);
      else mq.removeListener(fn);
    };
  }, [query]);
  return m;
}
const useIsMobile = () => useMediaQuery("(max-width: 768px)");
/* composer se přepíná podle vlastní šířky (container query), ne podle viewportu: s otevřeným
   bočním panelem se zúží i na desktopu. Pod touto šířkou obsahu docku se desktopová lišta nevejde. */
const NARROW_COMPOSER_PX = 736;

function PencilSparkles({ size = 15 }) {
  return (
    <span className="ic-magic" style={{ width: size, height: size }}>
      <Pencil size={size} />
      <Sparkles size={Math.round(size * 0.66)} className="ic-magic-spark" />
    </span>
  );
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

const SECTION_BODIES = {
  [tx("Anamnéza")]: tx("OA: neuvedeno\nRA: [DOPLNIT]\nFA: neuvedeno\nAA: ne"),
  [tx("Subj.")]:
    tx("Pacient se cítí dobře. Bolest, úzkost, nevolnost, zvracení, dušnost, nechutenství, ospalost a únava nejsou přítomny. Pacient nemá potíže s příjmem potravy ani tekutin. Stolice a močení jsou v pořádku. Spánek je bez problémů. Pacient nemá žádné další symptomy."),
  [tx("Obj.")]:
    tx("TK 120/80 mmHg. Krvácivé projevy na kůži a sliznicích nejsou přítomny. Bez ikteru a cyanózy. Dýchání čisté, sklípkové, bez vedlejších fenoménů. Akce srdeční pravidelná."),
  [tx("Medikace")]:
    tx("{{Milgamma|Milgamma N|Benfotiamine|Neurobion}} 50mg/250mcg 1-0-1\n{{Magnesium Lactate Biomedica|Magnesium B6|Magnosolv}} 500mg 1-1-1\nAtoris 20mg PAUZA\nVerospiron 25mg vysadit\nDávkování: [DOPLNIT]"),
  [tx("Závěr")]: tx("Pacient je klinicky stabilní, bez známek akutního onemocnění."),
  [tx("Doporučení")]:
    tx("Pokračovat v zavedené terapii. Kontrolní vyšetření za 6 měsíců, při obtížích kontrola dříve."),
  [tx("Th.+Dop.")]:
    tx("{{Atoris|Atorvastatin|Sortis}} 20mg 0-0-1, ostatní medikace beze změny. Kontrola za 3 měsíce, při obtížích dříve."),
  [tx("Provedená vyšetření")]:
    tx("TK, pulz, BMI 24,1. Orientační vyšetření zraku a sluchu v normě. Odběry: KO, glykémie, lipidový profil – výsledky budou doplněny. EKG: sinusový rytmus, bez patologie."),
  [tx("Posouzení")]:
    tx("Zdravotní stav pacienta umožňuje výkon posuzované činnosti bez omezení. Nebyly zjištěny kontraindikace."),
  [tx("Posudkový závěr")]: tx("Pacient je zdravotně způsobilý. Platnost posudku 2 roky."),
  [tx("Průběh od minulé kontroly")]:
    tx("Od poslední kontroly bez dekompenzace. Medikaci užívá pravidelně, nežádoucí účinky neudává. Hmotnost stabilní."),
  [tx("Termín další kontroly")]: tx("Kontrola za 6 měsíců, včas objednat odběry. Při zhoršení obtíží kontrola dříve."),
  [tx("OA")]: tx("Běžná dětská onemocnění. Hypertenze od roku 2019, léčena. Operace: APE 2004. Úrazy: neguje."),
  [tx("RA")]: "[DOPLNIT]",
  [tx("FA")]: tx("Prestarium Neo 5 mg 1-0-0. Jinou trvalou medikaci neužívá."),
  [tx("AA")]: tx("Neguje."),
  [tx("PSA")]: tx("Nekuřák, alkohol příležitostně. Pracuje jako účetní, žije s rodinou."),
  [tx("Důvod konzultace")]: tx("Pacient žádá konzultaci výsledků laboratorního vyšetření z 15. 9. 2026."),
  [tx("Shrnutí")]:
    tx("Laboratorní výsledky v normě až na hraniční hodnotu LDL cholesterolu. Probrána režimová opatření a význam pohybové aktivity."),
  [tx("Vakcína")]: tx("Influvac Tetra 2026/2027, 0,5 ml, i.m."),
  [tx("Šarže")]: "[DOPLNIT]",
  [tx("Místo aplikace")]: tx("Levý deltový sval."),
  [tx("Reakce")]: tx("Aplikace bez komplikací, pacient 15 minut po očkování bez reakce."),
  [tx("Termín další dávky")]: tx("Přeočkování za 12 měsíců, před chřipkovou sezónou."),
  [tx("Diagnózy")]: tx("I10 Esenciální hypertenze\nE78.0 Čistá hypercholesterolémie"),
  [tx("Trvalá medikace")]: tx("Prestarium Neo 5 mg 1-0-0\nAtoris 20 mg 0-0-1"),
  [tx("Alergie")]: tx("Neguje."),
  [tx("Významné výkony a hospitalizace")]: tx("APE 2004. Jiné hospitalizace neuvádí."),
  [tx("Poznámka pro příjemce")]: tx("Výpis pořízen na žádost pacienta, platný ke dni vystavení."),
  "EKG": tx("Sinusový rytmus 68/min, PQ 0,16 s, QRS 0,09 s, bez známek ischemie či hypertrofie."),
};

/* Obsah zprávy pro šablony použité v testu (TASK-2478); ostatní šablony mají generické SECTION_BODIES */
const TEMPLATE_CONTENT = {
  [tx("Ambulantní zpráva")]: {
    [tx("Anamnéza")]: tx("OA: onemocnění štítné žlázy, diabetes mellitus, obojí léčeno. Operace: neguje.\nRA: [DOPLNIT]\nFA: trvalá medikace na štítnou žlázu a diabetes, názvy dle seznamu pacientky: [DOPLNIT]\nAA: penicilin (exantém)"),
    [tx("Subj.")]:
      tx("Asi týden bolest v krku a ztížené polykání, hlavně ráno. Subfebrilie kolem 37,5 °C, spíše večer. Kašel suchý, hlavně v noci, rýmu neudává. Užívala Stoptussin bez výraznějšího efektu."),
    [tx("Obj.")]:
      tx("Hrdlo mírně zarudlé, tonzily nezvětšené, bez povlaku, na zadní stěně hltanu čirý hlen. Krční uzliny nezvětšené. Poslech plic čistý, dýchání sklípkové, bez vedlejších fenoménů."),
    [tx("Medikace")]:
      tx("Stoptussin 3× denně\n{{Paralen|Panadol|Paracetamol}} 500 mg při teplotě nad 38 °C\nVincentka ke kloktání\nDávkování: [DOPLNIT]"),
    [tx("Závěr")]: tx("Akutní faryngitida, pravděpodobně virové etiologie. Bez známek bakteriální infekce, antibiotika neindikována. CRP ke kontrole před odchodem."),
    [tx("Doporučení")]:
      tx("Klidový režim, dostatek tekutin, kloktání Vincentky. Stoptussin 3× denně, Paralen při teplotě nad 38 °C. Kontrola při zhoršení, při teplotě nad 38 °C nebo pokud obtíže do týdne neustoupí."),
  },
  [tx("Preventivní prohlídka")]: {
    [tx("Anamnéza")]: tx("OA: běžná dětská onemocnění, jinak zdráva. Operace: APE 2010.\nRA: matka arteriální hypertenze, otec zdráv\nFA: hormonální antikoncepce\nAA: pyl (sezónní rýma)"),
    [tx("Obj.")]:
      tx("TK 118/76 mmHg, P 72/min, výška 168 cm, hmotnost 63 kg, BMI 22,3. Kůže bez patologie, štítná žláza nezvětšená. Dýchání čisté, akce srdeční pravidelná, břicho měkké, nebolestivé. Prsy palpačně bez rezistence."),
    [tx("Provedená vyšetření")]:
      tx("Orientační vyšetření zraku a sluchu v normě. Moč chemicky negativní. Odběry: KO, glykémie, lipidový profil – výsledky budou doplněny. EKG neindikováno."),
    [tx("Závěr")]: tx("Preventivní prohlídka bez patologického nálezu. Pacientka edukována o samovyšetření prsou."),
    [tx("Doporučení")]:
      tx("Další preventivní prohlídka za 2 roky. Gynekologická prevence u registrujícího gynekologa. Doporučen pravidelný pohyb a očkování proti chřipce v sezóně."),
  },
  [tx("Kontrolní vyšetření")]: {
    [tx("Subj.")]:
      tx("Od poslední kontroly bez bolestí na hrudi, dušnost jen při větší námaze. Hypoglykémie neguje. Léky užívá pravidelně, domácí měření TK 130–140/80 mmHg."),
    [tx("Obj.")]:
      tx("TK 138/82 mmHg, P 68/min pravidelný, hmotnost 86 kg (stabilní). Dýchání čisté, akce srdeční pravidelná bez šelestů. DK bez otoků, periferní pulzace hmatné. Glykémie z prstu 6,8 mmol/l."),
    [tx("Závěr")]: tx("Arteriální hypertenze kompenzovaná, diabetes mellitus 2. typu uspokojivě kompenzován. Bez známek dekompenzace."),
    [tx("Th.+Dop.")]:
      tx("{{Prestarium Neo|Perindopril|Prenewel}} 5 mg 1-0-0, Metformin 850 mg 1-0-1 beze změny. Kontrola za 3 měsíce s odběry (HbA1c, lipidy, kreatinin)."),
  },
  [tx("Dispenzarizace")]: {
    [tx("Průběh od minulé kontroly")]:
      tx("Od minulé kontroly bez obtíží, únava ustoupila po úpravě dávky substituce, hmotnost stabilní. Léky užívá ráno nalačno pravidelně."),
    [tx("Subj.")]: tx("Cítí se dobře, spánek v normě, bez palpitací, bez zimomřivosti. Menstruační cyklus pravidelný."),
    [tx("Obj.")]: tx("TK 122/78 mmHg, P 70/min. Štítná žláza nezvětšená, nebolestivá, bez hmatných uzlů. Kůže bez změn, bez otoků."),
    [tx("Závěr")]: tx("Hypotyreóza na substituci, klinicky eutyreózní. Laboratoř (TSH, fT4) k doplnění před příští kontrolou."),
    [tx("Termín další kontroly")]: tx("Kontrola za 6 měsíců, odběr TSH a fT4 týden před návštěvou. Při zhoršení obtíží dříve."),
  },
};
const DEFAULT_DG_CODES = [
  { code: "E03.9", name: tx("Hypotyreóza NS") },
  { code: "I10", name: tx("Esenciální hypertenze") },
];
const TEMPLATE_DG_CODES = {
  [tx("Ambulantní zpráva")]: [
    { code: "J02.9", name: tx("Akutní faryngitida NS") },
    { code: "Z88.0", name: tx("Alergie na penicilin v anamnéze") },
  ],
  [tx("Preventivní prohlídka")]: [{ code: "Z00.0", name: tx("Celkové lékařské vyšetření") }],
  [tx("Kontrolní vyšetření")]: [
    { code: "I10", name: tx("Esenciální hypertenze") },
    { code: "E11.9", name: tx("DM 2. typu bez komplikací") },
  ],
  [tx("Dispenzarizace")]: [
    { code: "E03.9", name: tx("Hypotyreóza NS") },
    { code: "Z09.8", name: tx("Následné vyšetření po léčbě") },
  ],
};

function baseSections(visit) {
  const template = TEMPLATES[visit?.visitType] || TEMPLATES[tx("Ambulantní zpráva")];
  const noteInputs = (visit?.inputs || []).filter((i) => i.kind === "note" && i.text);
  const noteAppendix = noteInputs.length
    ? "\n\n" + noteInputs.map((n) => n.text).join(" ")
    : "";
  const noteTarget = template.sections.includes(tx("Subj.")) ? tx("Subj.") : template.sections[0];
  const content = TEMPLATE_CONTENT[visit?.visitType] || {};
  return template.sections.map((title) => ({
    title,
    body: (content[title] || SECTION_BODIES[title] || "[DOPLNIT]") + (title === noteTarget ? noteAppendix : ""),
  }));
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

/* Předskriptované pokyny pro test: co se „nadiktuje" a co to udělá se zprávou.
   Klíč = popisek řádku před [DOPLNIT] (RA, Dávkování…), default = obecné Upravit. */
/* Rozdíl dvou textů sekce pro kartu změny: společný začátek a konec, zbytek = odebráno / přidáno */
const diffSnippet = (a, b) => {
  let p = 0;
  while (p < a.length && p < b.length && a[p] === b[p]) p++;
  const word = (c) => /\S/.test(c || " ");
  /* couvat na začátek slova jen když změna začíná uprostřed slova */
  while (p > 0 && word(a[p - 1]) && (word(a[p]) || word(b[p]))) p--;
  let sa = a.length;
  let sb = b.length;
  while (sa > p && sb > p && a[sa - 1] === b[sb - 1]) {
    sa--;
    sb--;
  }
  /* a dotáhnout na konec slova jen když změna končí uprostřed slova */
  while (sa < a.length && sb < b.length && word(a[sa]) && (word(a[sa - 1]) || word(b[sb - 1]))) {
    sa++;
    sb++;
  }
  const clean = (t) => t.replace(/\s+/g, " ");
  /* dlouhé bloky zkrátit uprostřed, karta má ukázat změnu, ne celou sekci */
  const shorten = (t) => (t.length > 120 ? t.slice(0, 70).trim() + " … " + t.slice(-40).trim() : t);
  return {
    before: (p > 36 ? "…" : "") + clean(a.slice(Math.max(0, p - 36), p)),
    removed: shorten(clean(a.slice(p, sa)).trim()),
    added: shorten(clean(b.slice(p, sb)).trim()),
    after: clean(a.slice(sa, sa + 36)) + (sa + 36 < a.length ? "…" : ""),
  };
};
const replaceInSections = (sections, from, to) =>
  sections.map((sec) => ({ ...sec, body: sec.body.replace(from, to) }));
const DICT_SCRIPTS = {
  default: {
    say: tx("Zestručni doporučení na jednu větu."),
    changed: [tx("Doporučení")],
    rule: tx("Doporučení psát stručně, jednou větou."),
    apply: (sections) => {
      const found = sections.findIndex((sec) => [tx("Doporučení"), tx("Th.+Dop.")].some((t) => sec.title.startsWith(t)));
      const idx = found < 0 ? sections.length - 1 : found;
      return sections.map((sec, i) =>
        i === idx ? { ...sec, body: stripDrug(sec.body).split(/(?<=[.!?])\s+/)[0] } : { ...sec }
      );
    },
  },
  [tx("RA")]: {
    say: tx("Do rodinné anamnézy doplň: matka diabetes druhého typu, otec hypertenze."),
    changed: [tx("Anamnéza")],
    apply: (sections) =>
      sections.map((sec) =>
        sec.title === tx("RA") || sec.body.includes(tx("RA: [DOPLNIT]"))
          ? { ...sec, body: sec.body.replace("[DOPLNIT]", tx("matka DM 2. typu, otec arteriální hypertenze")) }
          : { ...sec }
      ),
  },
  [tx("Dávkování")]: {
    say: tx("Paralen pět set miligramů, jedna tableta až třikrát denně při teplotě."),
    changed: [tx("Medikace")],
    apply: (sections) =>
      replaceInSections(
        sections,
        tx("Dávkování: [DOPLNIT]"),
        sections.some((sec) => sec.body.includes("Paralen"))
          ? tx("Dávkování: Paralen 500 mg 1 tbl. až 3× denně při teplotě")
          : tx("Dávkování: 1 tbl. až 3× denně dle příbalové informace")
      ),
  },
};
const setSectionBody = (sections, title, fn) =>
  sections.map((sec) => (sec.title.startsWith(title) ? { ...sec, body: fn(sec.body) } : { ...sec }));
Object.assign(DICT_SCRIPTS, {
  [tx("Subj.")]: {
    say: tx("Zestručni subjektivní nález na dvě věty."),
    changed: [tx("Subj.")],
    rule: tx("Subjektivně psát stručně, nejvýše dvě věty."),
    apply: (sections) =>
      setSectionBody(sections, tx("Subj."), (b) =>
        stripDrug(b)
          .split(/(?<=[.!?])\s+/)
          .slice(0, 2)
          .join(" ")
      ),
  },
  [tx("Obj.")]: {
    say: tx("Do objektivního nálezu doplň břicho měkké, nebolestivé, bez rezistence."),
    changed: [tx("Obj.")],
    apply: (sections) =>
      setSectionBody(sections, tx("Obj."), (b) => b + " " + tx("Břicho měkké, nebolestivé, bez rezistence.")),
  },
  [tx("Závěr")]: {
    say: tx("Závěr piš v odrážkách."),
    changed: [tx("Závěr")],
    rule: tx("Závěr psát v odrážkách."),
    apply: (sections) =>
      setSectionBody(sections, tx("Závěr"), (b) =>
        b
          .split(/(?<=[.!?])\s+/)
          .filter(Boolean)
          .map((line) => "• " + line.replace(/\.$/, ""))
          .join("\n")
      ),
  },
});
DICT_SCRIPTS[tx("Anamnéza")] = DICT_SCRIPTS[tx("RA")];
DICT_SCRIPTS[tx("Medikace")] = DICT_SCRIPTS[tx("Dávkování")];
DICT_SCRIPTS[tx("Doporučení")] = DICT_SCRIPTS.default;
DICT_SCRIPTS[tx("Th.+Dop.")] = DICT_SCRIPTS.default;
const scriptFor = (label) =>
  DICT_SCRIPTS[label] || {
    say: tx("Doplň {0}.", label),
    changed: [label],
    apply: (sections) => replaceInSections(sections, "[DOPLNIT]", tx("doplněno lékařem")),
  };

/* ------------------------------------------------------------------ */
/*  Výchozí data                                                       */
/* ------------------------------------------------------------------ */

/* Ukázková návštěva pro průvodce: vznikne při startu prohlídky a zůstane v seznamu */
function seedVisits() {
  const kopInputs = [
    { id: uid(), kind: "audio", duration: 245, label: tx("Nahrávka 1") },
    { id: uid(), kind: "note", label: tx("Poznámka"), text: tx("Domácí měření TK 130–140/80, hypoglykémie neguje.") },
  ];
  const marInputs = [{ id: uid(), kind: "audio", duration: 198, label: tx("Nahrávka 1") }];
  const kopV1 = {
    id: uid(),
    number: 1,
    origin: "AI",
    visitType: tx("Kontrolní vyšetření"),
    createdAt: tx("Včera · 09:44"),
    inputsMeta: inputsMetaOf([kopInputs[0]]),
    sections: baseSections({ visitType: tx("Kontrolní vyšetření") }),
    feedback: { rating: 0, comment: "", sent: false },
  };
  const kopV2 = {
    id: uid(),
    number: 2,
    origin: tx("Ručně upraveno"),
    visitType: tx("Kontrolní vyšetření"),
    createdAt: tx("Včera · 09:51"),
    inputsMeta: inputsMetaOf(kopInputs),
    sections: baseSections({ visitType: tx("Kontrolní vyšetření"), inputs: kopInputs }).map((s) =>
      s.title === tx("Th.+Dop.") ? { ...s, body: s.body + " " + tx("Kontrola očního pozadí do konce roku.") } : s
    ),
    feedback: { rating: 5, comment: "", sent: true },
  };
  const marV1 = {
    id: uid(),
    number: 1,
    origin: "AI",
    visitType: tx("Dispenzarizace"),
    createdAt: "29. 9. · 14:12",
    inputsMeta: inputsMetaOf(marInputs),
    sections: baseSections({ visitType: tx("Dispenzarizace") }),
    feedback: { rating: 0, comment: "", sent: false },
  };
  const teamVisit = ({ id, name, visitType, time, createdAt, author, teamId, exported, duration }) => {
    const inputs = [{ id: uid(), kind: "audio", duration, label: tx("Nahrávka 1") }];
    return {
      id,
      name,
      visitType,
      time,
      author,
      teamId,
      exported,
      inputs,
      versions: [
        {
          id: uid(),
          number: 1,
          origin: "AI",
          visitType,
          createdAt,
          inputsMeta: inputsMetaOf(inputs),
          sections: baseSections({ visitType }),
          feedback: { rating: 0, comment: "", sent: false },
        },
      ],
      lastGeneratedInputIds: inputs.map(inputSig),
    };
  };
  return [
    {
      id: "v-kopecky",
      teamId: "me",
      name: tx("Kopecký"),
      exported: "medevio",
      time: tx("Včera · 09:40"),
      visitType: tx("Kontrolní vyšetření"),
      inputs: kopInputs,
      versions: [kopV2, kopV1],
      lastGeneratedInputIds: kopInputs.map(inputSig),
    },
    {
      id: "v-maresova",
      teamId: "me",
      name: tx("Marešová"),
      time: "29. 9. · 14:05",
      visitType: tx("Dispenzarizace"),
      inputs: marInputs,
      versions: [marV1],
      lastGeneratedInputIds: marInputs.map(inputSig),
    },
    teamVisit({ id: "v-horakova", name: tx("Horáková"), visitType: tx("Preventivní prohlídka"), time: tx("Dnes · 08:15"), createdAt: tx("Dnes · 08:31"), author: tx("MUDr. Nováková"), teamId: "vinohrady", duration: 312 }),
    teamVisit({ id: "v-pokorny", name: tx("Pokorný"), visitType: tx("Kontrolní vyšetření"), time: tx("Včera · 11:20"), createdAt: tx("Včera · 11:29"), teamId: "vinohrady", exported: "medevio", duration: 176 }),
    teamVisit({ id: "v-svobodova", name: tx("Svobodová"), visitType: tx("Konzultace"), time: "30. 9. · 10:05", createdAt: "30. 9. · 10:12", author: tx("MUDr. Dvořák"), teamId: "vinohrady", duration: 140 }),
  ];
}

/* ------------------------------------------------------------------ */
/*  Malé sdílené komponenty                                            */
/* ------------------------------------------------------------------ */

/* Přerušovaná karta „přidat“ na konci mřížky (Šablony, Integrace): všude stejný tvar, místo i chování. */
function AddCard({ title, desc, onClick, Icon = Plus }) {
  return (
    <button type="button" className="add-card" onClick={onClick}>
      <span className="int-ic">
        <Icon size={20} />
      </span>
      <span className="int-card-txt">
        <span className="int-name">{title}</span>
        <span className="int-desc">{desc}</span>
      </span>
    </button>
  );
}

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

function CopyButton({ text, small, dark, label = tx("Kopírovat") }) {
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
      <span>{done ? tx("Zkopírováno") : label}</span>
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

/* Atrapa systémového dialogu pro výběr souboru ------------------------ */
const MOCK_FOLDER = [
  { kind: "file", ext: "pdf", label: "propousteci-zprava.pdf", type: tx("Dokument · PDF"), size: "312 kB", date: tx("dnes 11:02") },
  { kind: "file", ext: "pdf", label: "crp-vysledek.pdf", type: tx("Dokument · PDF"), size: "96 kB", date: tx("dnes 10:40") },
  { kind: "audio", duration: 154, label: "diktafon-zaznam.mp3", type: tx("Audio · MP3"), size: "2,4 MB", date: tx("dnes 9:12") },
  { kind: "file", ext: "jpeg", label: "lab-vysledky.jpeg", type: tx("Obrázek · JPEG"), size: "1,1 MB", date: tx("včera") },
  { kind: "file", ext: "png", label: "rtg-snimek.png", type: tx("Obrázek · PNG"), size: "2,8 MB", date: "6. 10. 2026" },
  { kind: "audio", duration: 73, label: "nahravka-telefon.m4a", type: tx("Audio · M4A"), size: "860 kB", date: "3. 10. 2026" },
  { kind: "file", ext: "pdf", label: "ekg-zaznam.pdf", type: tx("Dokument · PDF"), size: "148 kB", date: "29. 9. 2026" },
];
const fileIcon = (f) =>
  f.kind === "audio" ? <FileAudio size={17} /> : f.ext === "pdf" ? <FileText size={17} /> : <FileImage size={17} />;

function FilePicker({ onPick, onClose }) {
  const [sel, setSel] = useState([]);
  const toggle = (i) => setSel((xs) => (xs.includes(i) ? xs.filter((x) => x !== i) : [...xs, i]));
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="filepick" role="dialog" aria-label={tx("Otevřít soubor")} onClick={(e) => e.stopPropagation()}>
        <div className="filepick-head">
          <span className="filepick-title">{tx("Otevřít")}</span>
          <span className="filepick-path">
            <Folder size={14} />{" "}{tx("Dokumenty › Pacienti › Vondráčková")}</span>
        </div>
        <div className="filepick-cols">
          <span>{tx("Název")}</span>
          <span>{tx("Typ")}</span>
          <span>{tx("Velikost")}</span>
          <span>{tx("Změněno")}</span>
        </div>
        <div className="filepick-list">
          {MOCK_FOLDER.map((f, i) => (
            <button
              key={f.label}
              type="button"
              className={`filepick-row ${sel.includes(i) ? "filepick-row--on" : ""}`}
              aria-pressed={sel.includes(i)}
              onClick={() => toggle(i)}
              onDoubleClick={() => onPick([f])}
            >
              <span className="filepick-name">
                {sel.includes(i) ? <CheckSquare size={15} /> : <Square size={15} />}
                {fileIcon(f)} {f.label}
              </span>
              <span>{f.type}</span>
              <span>{f.size}</span>
              <span>{f.date}</span>
            </button>
          ))}
        </div>
        <div className="filepick-foot">
          <span className="filepick-filter">{tx("Podporované soubory (PDF, obrázky, audio)")}</span>
          <span className="browser-prompt-actions">
            <button className="browser-btn" onClick={onClose}>{tx("Zrušit")}</button>
            <button
              className="browser-btn browser-btn--primary"
              disabled={!sel.length}
              onClick={() => onPick(sel.map((i) => MOCK_FOLDER[i]))}
            >{tx("Otevřít")}{sel.length > 1 ? ` (${sel.length})` : ""}
            </button>
          </span>
        </div>
      </div>
    </div>
  );
}

/* Pilulka vstupu ------------------------------------------------------ */

function InputPill({ input, onRemove, onOpen, active, readOnly }) {
  const isAudio = input.kind === "audio";
  const isNote = input.kind === "note";
  const isImg = input.kind === "file" && input.ext !== "pdf";
  const name = isNote ? tx("Poznámka") : input.label;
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
          aria-label={tx("Odebrat {0}", input.label)}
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

function DownloadButton({ label = tx("Stáhnout") }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="act-btn"
      onClick={() => {
        setDone(true);
        setTimeout(() => setDone(false), 1800);
      }}
    >
      {done ? <Check size={15} /> : <Download size={15} />}
      {done ? tx("Staženo") : label}
    </button>
  );
}

function InputDetailPanel({ input, transcript = MOCK_TRANSCRIPT, onClose, onBack, onSaveNote, onDelete }) {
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
      ? tx("Nahrávka")
      : input.kind === "note"
      ? tx("Poznámka")
      : tx("Příloha · {0}", input.ext);

  const deleteBtn = onDelete && (
    <button className="act-btn act-btn--danger" onClick={() => onDelete(input.id)}>
      <Trash2 size={15} />{" "}{tx("Smazat")}</button>
  );

  return (
    <div className="detail-inner">
      <div className="detail-head">
        <div className="detail-head-left">
          {onBack && (
            <button className="circle-btn circle-btn--ghost detail-back" onClick={onBack} aria-label={tx("Zpět na seznam vstupů")}>
              <ChevronLeft size={18} />
            </button>
          )}
          <div>
            <div className="detail-kind">{kindLabel}</div>
            <div className="detail-title">{input.label}</div>
          </div>
        </div>
        <button className="circle-btn circle-btn--ghost" onClick={onClose} aria-label={tx("Zavřít detail")}>
          <X size={18} />
        </button>
      </div>

      {/* v6: akce vždy pod obsahem, zarovnané vpravo, destruktivní vlevo od nedestruktivní */}
      {input.kind === "audio" && (
        <>
          <div className="player">
            <button
              className="play-btn"
              onClick={() => setPlaying((p) => !p)}
              aria-label={playing ? tx("Pozastavit") : tx("Přehrát")}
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
          <div className="detail-actions">
            {deleteBtn}
            <DownloadButton />
          </div>
          <span className="detail-section-label">{tx("Přepis nahrávky")}</span>
          <div className="transcript">
            {transcript.map((t, i) => (
              <div className="turn" key={i}>
                <div className="turn-head">
                  <span className={`speaker ${t.who === tx("Lékař") ? "speaker--dr" : "speaker--pt"}`}>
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
          <span className="detail-section-label">{tx("Text poznámky")}</span>
          {onSaveNote && noteEdit ? (
            <>
              <textarea
                className="note-edit-area"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                autoFocus
              />
              <div className="note-editor-actions">
                <button className="btn-outline" onClick={() => setNoteEdit(false)}>{tx("Zrušit")}</button>
                <button
                  className="btn-dark"
                  disabled={!noteDraft.trim() || noteDraft.trim() === input.text}
                  onClick={() => {
                    onSaveNote(input.id, noteDraft.trim());
                    setNoteEdit(false);
                  }}
                >{tx("Uložit změny")}</button>
              </div>
            </>
          ) : (
            <>
              <p className="detail-note">{input.text}</p>
              <div className="detail-actions">
                {deleteBtn}
                {onSaveNote && (
                  <button
                    className="act-btn"
                    onClick={() => {
                      setNoteDraft(input.text);
                      setNoteEdit(true);
                    }}
                  >
                    <Pencil size={15} />{" "}{tx("Upravit")}</button>
                )}
              </div>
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
          <span className="detail-caption">{tx("Náhled souboru (v prototypu jako placeholder)")}</span>
          <div className="detail-actions">
            {deleteBtn}
            <DownloadButton />
          </div>
        </>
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
          <div className="detail-kind">{tx("Původ informace")}</div>
          <div className="detail-title">{tx("Odkud se to vzalo?")}</div>
        </div>
        <button className="circle-btn circle-btn--ghost" onClick={onClose} aria-label={tx("Zavřít panel")}>
          <X size={18} />
        </button>
      </div>

      <div className="src-quote">„{quote}“</div>

      <span className="detail-section-label">{tx("Zdroj informace")}</span>

      {audio && (
        <div className="src-card">
          <div className="src-card-head">
            <span className="pill-thumb src-thumb--audio">
              <Mic size={15} />
            </span>
            <div className="src-card-title">
              <span className="ilist-name">{audio.label}</span>
              <span className="ilist-sub">{tx("Nahrávka ·")}{" "}{fmtDur(audio.duration)}</span>
            </div>
            <span className="src-badge src-badge--exact">{tx("Přesná shoda")}</span>
          </div>
          <blockquote className="src-excerpt">
            {sourceLinesFor(version.visitType).map((t, i) => (
              <p key={i}>
                <strong>{t.who}:</strong> {t.text}
              </p>
            ))}
          </blockquote>
          <button className="src-open" onClick={() => audio.id && onOpenInput(audio.id)}>{tx("Přehrát toto místo v nahrávce")}{" "}<ChevronRight size={14} />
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
              <span className="ilist-name">{tx("Poznámka")}</span>
              <span className="ilist-sub">{tx("Text od lékaře")}</span>
            </div>
            <span className="src-badge src-badge--para">{tx("Parafráze")}</span>
          </div>
          <blockquote className="src-excerpt">
            <p>{note.text}</p>
          </blockquote>
          <button className="src-open" onClick={() => note.id && onOpenInput(note.id)}>{tx("Otevřít poznámku")}{" "}<ChevronRight size={14} />
          </button>
        </div>
      )}

      {!audio && !note && (
        <p className="detail-caption">{tx("Pro tuto část se nepodařilo dohledat konkrétní zdroj.")}</p>
      )}

      <p className="detail-caption">{tx("Zobrazujeme části vstupů, ze kterých informace vychází.")}</p>
    </div>
  );
}

/* Sekce Integrace --------------------------------------------- */

const COPY_MODES = [
  { id: "own-line", label: tx("Nadpisy na vlastním řádku") },
  { id: "inline", label: tx("Nadpisy na stejném řádku jako text") },
];
function CopyFormatPanel({ format, onChange, onSave, onClose }) {
  return (
    <div className="detail-inner">
      <div className="detail-head">
        <div>
          <div className="detail-kind">{tx("Výstup")}</div>
          <div className="detail-title">
            <Copy size={17} />{" "}{tx("Kopírování do schránky")}</div>
        </div>
        <button className="circle-btn circle-btn--ghost" onClick={onClose} aria-label={tx("Zavřít panel")}>
          <X size={18} />
        </button>
      </div>
      <div className="tpl-input-row">
        <span className="tpl-input-name">{tx("Do schránky jako formátovaný text")}</span>
        <button
          type="button"
          role="switch"
          aria-checked={format.rich}
          aria-label={tx("Do schránky jako formátovaný text")}
          className={`sw ${format.rich ? "sw--on" : ""}`}
          onClick={() => onChange({ ...format, rich: !format.rich })}
        >
          <span className="sw-knob" />
        </button>
      </div>
      <label className="int-label">{tx("Uspořádání nadpisů sekcí")}</label>
      <div className="radio-list" role="radiogroup" aria-label={tx("Uspořádání nadpisů sekcí")}>
        {COPY_MODES.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={format.mode === o.id}
            className="radio-row"
            onClick={() => onChange({ ...format, mode: o.id })}
          >
            <span className="chip-radio">{format.mode === o.id && <span className="chip-radio-dot" />}</span>
            {o.label}
          </button>
        ))}
      </div>
      <p className="int-caption">{tx("Platí pro Kopírovat v nabídce exportu i pro kopírování jednotlivých sekcí.")}</p>
      <div className="int-actions">
        <button className="btn-dark" onClick={onSave}>{tx("Uložit")}</button>
      </div>
    </div>
  );
}

/* Panely integrací: stejný obsah v sekci Integrace i v bočním panelu u návštěvy (zkratka z exportního menu). */
function MedevioPanel({ connected, onSave, onDisconnect, onClose }) {
  const [medId, setMedId] = useState("auris-one-test");
  const [medKey, setMedKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  return (
    <div className="detail-inner">
      <div className="detail-head">
        <div>
          <div className="detail-kind">{tx("Integrace")}</div>
          <div className="detail-title">
            <Link size={17} /> Medevio
          </div>
        </div>
        <button
          className="circle-btn circle-btn--ghost"
          onClick={onClose}
          aria-label={tx("Zavřít panel")}
        >
          <X size={18} />
        </button>
      </div>

      <label className="int-label">{tx("Identifikátor kliniky")}</label>
      <input
        className="int-input"
        value={medId}
        onChange={(e) => setMedId(e.target.value)}
      />
      <p className="int-caption">{tx("Identifikátor kliniky je vidět po přihlášení v URL adrese Medevia, např.")}{" "}
        <code>my.medevio.cz/moje-klinika/…</code>
      </p>

      <label className="int-label">{tx("API klíč")}{" "}
        {connected && <span className="int-badge">{tx("Nastaveno")}</span>}
      </label>
      <div className="int-input int-input--row">
        <input
          type={showKey ? "text" : "password"}
          placeholder={tx("Ponechte prázdné pro zachování stávající hodnoty")}
          value={medKey}
          onChange={(e) => setMedKey(e.target.value)}
        />
        <button
          className="int-eye"
          onClick={() => setShowKey((s) => !s)}
          aria-label={tx("Zobrazit klíč")}
        >
          <Eye size={16} />
        </button>
      </div>

      <span className="detail-section-label">{tx("Jak vytvořit v Medeviu API klíč?")}</span>
      <ol className="int-steps">
        <li>{tx("Přihlaste se do Medevia.")}</li>
        <li>{tx("Otevřete nastavení Propojky.")}</li>
        <li>{tx("Rozbalte sekci „Správa API klíčů“.")}</li>
        <li>{tx("Klikněte na „+ Přidat API klíč“ a pojmenujte ho (např. Auris One).")}</li>
        <li>{tx("Vyberte práva čtení i zápis (nutné obojí).")}</li>
        <li>{tx("Vytvořený klíč zkopírujte a vložte sem.")}</li>
      </ol>

      <div className="int-actions">
        {connected && (
          <button className="act-btn act-btn--danger" onClick={onDisconnect}>
            <Trash2 size={15} />{" "}{tx("Odpojit")}</button>
        )}
        <button className="btn-dark" onClick={onSave}>{tx("Uložit")}</button>
      </div>
    </div>
  );
}

function SmartMedixPanel({ onSave, onClose, setToast }) {
  const [smToken, setSmToken] = useState("");
  const save = () => {
    if (!smToken.trim()) {
      setToast(tx("Vložte prosím přístupový token SmartCONNECT"));
      return;
    }
    onSave();
  };
  return (
    <div className="detail-inner">
      <div className="detail-head">
        <div>
          <div className="detail-kind">{tx("Integrace")}</div>
          <div className="detail-title">
            <Plug size={17} /> SmartMEDIX
          </div>
        </div>
        <button
          className="circle-btn circle-btn--ghost"
          onClick={onClose}
          aria-label={tx("Zavřít panel")}
        >
          <X size={18} />
        </button>
      </div>

      <div className="int-info">{tx("Pro připojení je vyžadována licence")}{" "}<strong>SmartCONNECT</strong>{tx(". Nastavení najdete v SmartMEDIXu v sekci Konfigurace → SmartCONNECT.")}</div>

      <label className="int-label">{tx("SmartCONNECT přístupový token")}</label>
      <input
        className="int-input"
        value={smToken}
        onChange={(e) => setSmToken(e.target.value)}
      />

      <span className="detail-section-label">{tx("Jak získat token?")}</span>
      <ol className="int-steps">
        <li>{tx("Otevřete SmartCONNECT.")}</li>
        <li>{tx("Přidejte uživatelskou službu AurisOne.")}</li>
        <li>{tx("Klikněte na „Vygenerovat přístup“.")}</li>
        <li>{tx("Zkopírujte token pod QR kódem.")}</li>
        <li>{tx("Vložte token sem a uložte.")}</li>
      </ol>

      <div className="int-actions">
        <button className="btn-dark" onClick={save}>{tx("Uložit")}</button>
      </div>
    </div>
  );
}

function IntegrationsSection({ integrations, onToggle, setToast, copyFormat, onCopyFormatChange, initialOpen }) {
  const [openId, setOpenId] = useState(null);
  useEffect(() => {
    if (initialOpen?.id) setOpenId(initialOpen.id);
  }, [initialOpen]);
  const [pdfHeader, setPdfHeader] = useState("");
  const [pdfFooter, setPdfFooter] = useState("");
  const [wishSystem, setWishSystem] = useState("");
  const closePanel = () => setOpenId(null);
  const saveOutput = (what) => {
    setToast(tx("Nastavení {0} bylo uloženo", what));
    closePanel();
  };
  const sendWish = () => {
    if (!wishSystem.trim()) {
      setToast(tx("Napište prosím název systému"));
      return;
    }
    setToast(tx("Děkujeme, ozveme se vám k propojení"));
    setWishSystem("");
    closePanel();
  };

  const outputs = [
    {
      id: "copy",
      name: tx("Kopírování do schránky"),
      desc: tx("Nastavte, jak se zpráva uspořádá při kopírování do schránky."),
      icon: <Copy size={20} />,
    },
    {
      id: "pdf",
      name: tx("Export do PDF"),
      desc: tx("Nastavte text v záhlaví a zápatí stránek PDF dokumentu."),
      icon: <FileText size={20} />,
    },
  ];

  const items = [
    {
      id: "medevio",
      name: "Medevio",
      desc: tx("Začněte nahrávat přímo z Medevia a exportujte hotové zprávy do Záznamu lékaře."),
      icon: <Link size={20} />,
      connected: integrations.medevio,
    },
    {
      id: "smartmedix",
      name: "SmartMEDIX",
      desc: tx("Propojte aplikaci se SmartMEDIXem pomocí modulu SmartCONNECT."),
      icon: <Plug size={20} />,
      connected: integrations.smartmedix,
    },
  ];

  const saveMedevio = () => {
    onToggle("medevio", true);
    setToast(tx("Nastavení Medevia bylo uloženo"));
    setOpenId(null);
  };
  const disconnectMedevio = () => {
    onToggle("medevio", false);
    setToast(tx("Medevio bylo odpojeno"));
    setOpenId(null);
  };
  const saveSmartmedix = () => {
    onToggle("smartmedix", true);
    setToast(tx("SmartMEDIX byl připojen"));
    setOpenId(null);
  };

  return (
    <>
      <main className="main">
        <div className="report-scroll report-scroll--plain">
          <header className="visit-header">
            <div style={{ minWidth: 0, flex: 1 }}>
              <h1>{tx("Integrace")}</h1>
              <span className="visit-header-time">{tx("Nastavte výstupy zpráv a propojte Auris One se službami, které používáte.")}</span>
            </div>
          </header>

          <div className="int-grid">
            {outputs.map((it) => (
              <div className="int-card" key={it.id}>
                <div className="int-card-top">
                  <span className="int-ic">{it.icon}</span>
                  <div className="int-card-txt">
                    <span className="int-name">{it.name}</span>
                    <span className="int-desc">{it.desc}</span>
                  </div>
                </div>
                <div className="int-card-foot">
                  <span className="int-status int-status--on">
                    <span className="int-dot" />{" "}{tx("Aktivní")}</span>
                  <button className="src-open" onClick={() => setOpenId(it.id)}>{tx("Upravit formát")}{" "}<ChevronRight size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <p className="int-group-caption">{tx("Propojte aplikaci s dalšími službami, které používáte. Připojení trvá obvykle jen pár minut.")}</p>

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
                    <span className="int-dot" /> {it.connected ? tx("Připojeno") : tx("Nenastaveno")}
                  </span>
                  <button className="src-open" onClick={() => setOpenId(it.id)}>
                    {it.connected ? tx("Upravit") : tx("Připojit")} <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            ))}
            <AddCard
              title={tx("Další integrace")}
              desc={tx("Používáte jiný systém? Napište nám a my se na propojení podíváme.")}
              onClick={() => setOpenId("wish")}
            />
          </div>
        </div>
      </main>

      <aside className={`detail-panel ${openId ? "detail-panel--open" : ""}`}>
        {openId === "copy" && (
          <CopyFormatPanel
            format={copyFormat}
            onChange={onCopyFormatChange}
            onSave={() => saveOutput(tx("kopírování"))}
            onClose={closePanel}
          />
        )}

        {openId === "pdf" && (
          <div className="detail-inner">
            <div className="detail-head">
              <div>
                <div className="detail-kind">{tx("Výstup")}</div>
                <div className="detail-title">
                  <FileText size={17} />{" "}{tx("Export do PDF")}</div>
              </div>
              <button className="circle-btn circle-btn--ghost" onClick={closePanel} aria-label={tx("Zavřít panel")}>
                <X size={18} />
              </button>
            </div>
            <label className="int-label">{tx("Text v záhlaví stránky")}</label>
            <input
              className="int-input"
              value={pdfHeader}
              placeholder={tx("Např. MUDr. Ondřej Regál, Ordinace praktického lékaře")}
              onChange={(e) => setPdfHeader(e.target.value)}
            />
            <label className="int-label">{tx("Text v zápatí stránky")}</label>
            <input
              className="int-input"
              value={pdfFooter}
              placeholder={tx("Např. adresa ordinace, IČO, telefon")}
              onChange={(e) => setPdfFooter(e.target.value)}
            />
            <p className="int-caption">{tx("Záhlaví a zápatí se vytisknou na každé stránce exportované zprávy.")}</p>
            <div className="int-actions">
              <button className="btn-dark" onClick={() => saveOutput(tx("exportu do PDF"))}>{tx("Uložit")}</button>
            </div>
          </div>
        )}

        {openId === "wish" && (
          <div className="detail-inner">
            <div className="detail-head">
              <div>
                <div className="detail-kind">{tx("Integrace")}</div>
                <div className="detail-title">
                  <Plus size={17} />{" "}{tx("Další integrace")}</div>
              </div>
              <button className="circle-btn circle-btn--ghost" onClick={closePanel} aria-label={tx("Zavřít panel")}>
                <X size={18} />
              </button>
            </div>
            <p className="int-caption">{tx("Řekněte nám, jaký ambulantní nebo nemocniční systém používáte. Ozveme se vám, až bude propojení k dispozici.")}</p>
            <label className="int-label">{tx("Název systému")}</label>
            <input
              className="int-input"
              value={wishSystem}
              placeholder={tx("Např. PC DOKTOR, Amicus, FONS")}
              onChange={(e) => setWishSystem(e.target.value)}
            />
            <div className="int-actions">
              <button className="btn-dark" onClick={sendWish}>{tx("Odeslat")}</button>
            </div>
          </div>
        )}

        {openId === "medevio" && (
          <MedevioPanel connected={integrations.medevio} onSave={saveMedevio} onDisconnect={disconnectMedevio} onClose={closePanel} />
        )}

        {openId === "smartmedix" && <SmartMedixPanel onSave={saveSmartmedix} onClose={closePanel} setToast={setToast} />}
      </aside>
    </>
  );
}

/* Šablony -------------------------------------------------------------- */

const previewOf = (title) => {
  const t = stripDrug(SECTION_BODIES[title] || "").replace(/\[DOPLNIT\]/g, tx("(doplní lékař)")).replace(/\n/g, " · ");
  return t.length > 96 ? t.slice(0, 94).trimEnd() + "…" : t;
};

function TemplatesSection({ templateRules, templateInputs, onInputsChange, activeTemplates, onActiveChange, onUse, setToast }) {
  const [openId, setOpenId] = useState(null);
  const tpl = openId ? TEMPLATES[openId] : null;
  const rules = openId ? templateRules[openId] || [] : [];
  const cfg = openId ? templateInputs[openId] : DEFAULT_INPUTS;
  const toggleKind = (k) => {
    const supported = cfg.supported.includes(k)
      ? cfg.supported.filter((x) => x !== k)
      : INPUT_KIND_IDS.filter((x) => x === k || cfg.supported.includes(x));
    if (!supported.length) return;
    onInputsChange(openId, { supported, primary: supported.includes(cfg.primary) ? cfg.primary : supported[0] });
  };
  const soon = (what) => setToast(tx("{0} bude dostupné po testování", what));
  const lastActive = ALL_VISIT_TYPES.filter((t) => activeTemplates[t]).length === 1;
  return (
    <>
      <main className="main">
        <div className="report-scroll report-scroll--plain">
          <header className="visit-header">
            <div style={{ minWidth: 0, flex: 1 }}>
              <h1>{tx("Šablony")}</h1>
              <span className="visit-header-time">{tx("Šablona určuje, jaké sekce Auris ze vstupů vytvoří. Vyberete ji u návštěvy, nebo z ní založíte novou. V nabídce u návštěvy jsou jen aktivní šablony.")}</span>
            </div>
          </header>

          <div className="tpl-grid">
            {ALL_VISIT_TYPES.map((t) => {
              const m = TEMPLATES[t];
              const active = activeTemplates[t];
              const locked = active && lastActive;
              const sw = (
                <button
                  type="button"
                  role="switch"
                  aria-checked={active}
                  aria-label={tx("Šablona {0} aktivní", t)}
                  className={`sw ${active ? "sw--on" : ""}`}
                  disabled={locked}
                  onClick={() => onActiveChange(t, !active)}
                >
                  <span className="sw-knob" />
                </button>
              );
              return (
                <div
                  className={`tpl-card ${openId === t ? "tpl-card--open" : ""} ${active ? "" : "tpl-card--off"}`}
                  key={t}
                >
                  <button
                    type="button"
                    className="tpl-card-open"
                    onClick={() => setOpenId(t)}
                    aria-pressed={openId === t}
                  >
                    <div className="tpl-card-top">
                      <span className="int-ic">
                        <TypeIcon type={t} size={20} />
                      </span>
                      <div className="int-card-txt">
                        <span className="int-name">
                          {t} {m.custom && <span className="tpl-badge">{tx("Vlastní")}</span>}
                        </span>
                        <span className="int-desc">{m.purpose}</span>
                      </div>
                    </div>
                    <div className="tpl-secs">
                      {m.sections.map((sec) => (
                        <span className="tpl-sec" key={sec}>
                          {sec}
                        </span>
                      ))}
                    </div>
                  </button>
                  <span className="tpl-active">{tx("Aktivní")}{locked ? <Tip text={tx("Alespoň jedna šablona musí být aktivní")}>{sw}</Tip> : sw}
                  </span>
                </div>
              );
            })}
            <AddCard
              title={tx("Nová šablona")}
              desc={tx("Vlastní struktura zprávy podle vaší odbornosti.")}
              onClick={() => soon(tx("Vytváření vlastních šablon"))}
            />
          </div>
        </div>
      </main>

      <aside className={`detail-panel ${openId ? "detail-panel--open" : ""}`}>
        {tpl && (
          <div className="detail-inner">
            <div className="detail-head">
              <div>
                <div className="detail-kind">{tpl.custom ? tx("Vlastní šablona") : tx("Výchozí šablona")}</div>
                <div className="detail-title">
                  <TypeIcon type={openId} size={17} /> {openId}
                </div>
              </div>
              <button
                className="circle-btn circle-btn--ghost"
                onClick={() => setOpenId(null)}
                aria-label={tx("Zavřít panel")}
              >
                <X size={18} />
              </button>
            </div>

            <p className="int-caption">
              {tpl.purpose}
              {tpl.createdAt ? ` ${tpl.createdAt}.` : ""}
            </p>
            <dl className="tpl-meta">
              <dt>{tx("Výstup")}</dt>
              <dd>{tpl.output}</dd>
            </dl>

            <label className="int-label">{tx("Vstupy")}</label>
            <div className="tpl-inputs" role="group" aria-label={tx("Podporované vstupy")}>
              {INPUT_KIND_IDS.map((k) => {
                const K = INPUT_KINDS[k];
                const on = cfg.supported.includes(k);
                return (
                  <div className={`tpl-input-row ${on ? "" : "tpl-input-row--off"}`} key={k}>
                    <K.Icon size={16} className={on ? `ic-${k}` : undefined} />
                    <span className="tpl-input-name">{K.label}</span>
                    <button
                      type="button"
                      role="radio"
                      aria-checked={cfg.primary === k}
                      className={`tpl-input-primary ${cfg.primary === k ? "tpl-input-primary--on" : ""}`}
                      disabled={!on}
                      onClick={() => onInputsChange(openId, { ...cfg, primary: k })}
                    >
                      <span className="chip-radio">{cfg.primary === k && <span className="chip-radio-dot" />}</span>{tx("Primární")}</button>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={on}
                      aria-label={tx("Podporovat vstup {0}", K.label.toLowerCase())}
                      className={`sw ${on ? "sw--on" : ""}`}
                      onClick={() => toggleKind(k)}
                    >
                      <span className="sw-knob" />
                    </button>
                  </div>
                );
              })}
            </div>
            <p className="int-caption">{tx("Primární vstup je na mobilu hlavní tlačítko. Nepodporované vstupy zůstanou v composeru nedostupné s vysvětlením.")}</p>

            <label className="int-label">{tx("Struktura zprávy")}</label>
            <ol className="tpl-structure">
              {tpl.sections.map((sec) => (
                <li key={sec}>
                  <span className="tpl-structure-t">{sec}</span>
                  <span className="tpl-structure-b">{previewOf(sec)}</span>
                </li>
              ))}
            </ol>

            <label className="int-label">{tx("Pravidla z vašich úprav")}</label>
            {rules.length ? (
              <ul className="tpl-rules">
                {rules.map((r, i) => (
                  <li key={i}>
                    <Sparkles size={13} /> {r}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="int-caption">{tx("Zatím žádná. Když při úpravě zprávy potvrdíte, že se má změna používat i příště, objeví se tady.")}</p>
            )}

            <div className="int-actions">
              <button className="btn-outline" onClick={() => soon(tx("Úprava šablon"))}>{tx("Upravit šablonu")}</button>
              <button className="btn-dark" onClick={() => onUse(openId)}>{tx("Založit návštěvu")}</button>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}

/* Výběr šablony ------------------------------------------------ */

function TypeChips({ recent, more, selected, onSelect, isMobile }) {
  const [expanded, setExpanded] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const shown = !isMobile && expanded ? [...recent, ...more] : recent;
  return (
    <div className="chips-wrap">
      <span className="chips-label">{tx("Šablona:")}</span>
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
          >{tx("Další")}{" "}<ChevronDown size={14} />
          </button>
        )}
      </div>
      {sheetOpen && (
        <>
          <div className="sheet-backdrop" onClick={() => setSheetOpen(false)} />
          <div className="sheet">
            <div className="sheet-handle" />
            <div className="sheet-title">{tx("Vyberte šablonu")}</div>
            {types.map((t) => (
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

function TypeSelect({ selected, onSelect, compact, titleMode, open: openProp, onOpenChange, trigger = true, onManage, types = ALL_VISIT_TYPES }) {
  const [innerOpen, setInnerOpen] = useState(false);
  const open = openProp ?? innerOpen;
  const setOpen = onOpenChange || setInnerOpen;
  return (
    <span className="typeselect-wrap">
      {!trigger ? null : titleMode ? (
        <Tip text={tx("Změnit šablonu")}>
          <button
            className="typeselect-title"
            onClick={() => setOpen((o) => !o)}
            aria-label={tx("Změnit šablonu")}
          >
            <TypeIcon type={selected} size={19} /> {selected}
            <ChevronDown size={16} className="tst-pencil" />
          </button>
        </Tip>
      ) : compact ? (
        <Tip text={tx("Změnit šablonu")}>
          <button
            className="circle-btn circle-btn--ghost typeselect-pencil"
            onClick={() => setOpen((o) => !o)}
            aria-label={tx("Změnit šablonu")}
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
            {types.map((t) => (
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
            {onManage && (
              <>
                <div className="popover-div" />
                <button
                  className="popover-item"
                  onClick={() => {
                    setOpen(false);
                    onManage();
                  }}
                >
                  <LayoutTemplate size={16} />{" "}{tx("Upravit nabídku šablon")}</button>
              </>
            )}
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
        placeholder={tx("Napište nebo vložte poznámku k návštěvě… (Enter přidá, Shift+Enter nový řádek)")}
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
        <button className="btn-outline" onClick={onCancel}>{tx("Zrušit")}</button>
        <button
          className="btn-dark"
          disabled={!value.trim()}
          onClick={() => onAdd(value.trim())}
        >{tx("Přidat poznámku")}</button>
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
        <span>{tx("Děkujeme za zpětnou vazbu!")}</span>
      </div>
    );
  }
  return (
    <div className="feedback-card">
      <div className="feedback-title">{tx("Jak jste spokojen/a s touto zprávou?")}</div>
      <div className="stars">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            className={`star ${feedback.rating >= n ? "star--on" : ""}`}
            aria-label={tx("{0} hvězdiček", n)}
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
            placeholder={tx("Chcete něco doplnit? (nepovinné)")}
            value={feedback.comment}
            onChange={(e) => onChange({ ...feedback, comment: e.target.value })}
            rows={2}
          />
          <div className="feedback-actions">
            <button className="btn-dark btn-dark--small" onClick={() => onChange({ ...feedback, sent: true })}>{tx("Odeslat")}</button>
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
      aria-expanded={active}
      onClick={onClick}
    >
      <Folder size={13} />{" "}{tx("Vstupy")}<span className="meta-chip-count">{n}</span>
    </button>
  );
}

/* v9: akce na zprávě jedním vzorem: Vstupy (složka) a Historie (hodiny zpět) */
function HistoryChip({ count, notes = 0, onClick }) {
  return (
    <button className="meta-chip" onClick={onClick} aria-haspopup="dialog">
      <History size={13} />{" "}{tx("Historie")}<span className="meta-chip-count">{count}</span>
      {notes > 0 && (
        <span className="meta-chip-count meta-chip-notes" aria-label={tx("Připomínky: {0}", notes)}>
          <MessageCircle size={12} />{notes}</span>
      )}
    </button>
  );
}

function InputListPanel({ version, onOpenInput, onClose, onAddRecord, onAddNote, onAddFile, onRegen, onDelete, inputCfg = DEFAULT_INPUTS, type }) {
  const can = (k) => inputCfg.supported.includes(k);
  const off = (k) => (can(k) ? undefined : unsupportedHint(type, k));
  const sub = (m) =>
    m.kind === "audio"
      ? tx("Nahrávka · {0}", fmtDur(m.duration))
      : m.kind === "file"
      ? m.ext
      : m.text || tx("Poznámka");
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
          <div className="detail-kind">{tx("Vstupní informace")}</div>
          <div className="detail-title">
            {version.live ? tx("Návštěva") : tx("Verze {0}", version.number)} ·{" "}
            {version.inputsMeta.length} {vstupyWord(version.inputsMeta.length)}
          </div>
        </div>
        <button className="circle-btn circle-btn--ghost" onClick={onClose} aria-label={tx("Zavřít panel")}>
          <X size={18} />
        </button>
      </div>
      {version.live && (
        <div className="ilist-adds">
          <button className="input-btn input-btn--audio" disabled={!can("audio")} title={off("audio")} onClick={onAddRecord}>
            <Mic size={15} className="ic-audio" />{" "}{tx("Nahrát")}</button>
          <button className="input-btn input-btn--note" disabled={!can("note")} title={off("note")} onClick={onAddNote}>
            <StickyNote size={15} className="ic-note" />{" "}{tx("Poznámka")}</button>
          <button className="input-btn input-btn--file" disabled={!can("file")} title={off("file")} onClick={onAddFile}>
            <Paperclip size={15} className="ic-file" />{" "}{tx("Příloha")}</button>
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
                aria-label={tx("Smazat {0}", m.label)}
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
          <Sparkles size={15} />{" "}{tx("Přegenerovat zprávu")}</button>
      )}
    </div>
  );
}

function OriginBadge({ origin }) {
  return origin === "AI" ? (
    <span className="origin-badge origin-badge--ai">
      <Sparkles size={12} />{" "}{tx("Vygenerováno AI")}</span>
  ) : (
    <span className="origin-badge origin-badge--manual">
      <UserPen size={12} />{" "}{tx("Upraveno lékařem")}</span>
  );
}

function DrugChip({ options, onPick, interactive, token }) {
  const [open, setOpen] = useState(false);
  const selected = options[0];
  if (!interactive) return <span className="drug-plain">{selected}</span>;
  return (
    <span className="drug-wrap" contentEditable={false} data-token={token}>
      <button
        className="drug-chip"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        title={tx("Lékový agent si nebyl jistý — zobrazit alternativy")}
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
  const parts = text.split(/(\{\{[^}]+\}\}|\[DOPLNIT\]|\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g);
  return (
    <>
      {parts.map((p, i) => {
        if (p.startsWith("{{")) {
          const options = p.slice(2, -2).split("|");
          return (
            <DrugChip
              key={i}
              token={p}
              options={options}
              interactive={interactive}
              onPick={(picked) => onPickDrug(p, picked, options)}
            />
          );
        }
        if (p === "[DOPLNIT]") {
          if (!interactive) return <span key={i} className="fill-muted">{tx("[doplnit]")}</span>;
          return (
            <span key={i} className="fill-cta" contentEditable={false} data-token="[DOPLNIT]">
              <button
                className="fill-btn fill-btn--voice"
                onClick={() =>
                  onFill(true, (parts[i - 1] || "").split("\n").pop().trim().replace(/:$/, ""))
                }
              >
                <Mic size={12} />{" "}{tx("Dodiktovat")}</button>
              {/* v10: štítky Dodiktovat / Doplnit (sync 2. 11.); Doplnit označí štítek, psaní ho nahradí */}
              <button
                className="fill-btn"
                onMouseDown={(e) => e.preventDefault()}
                onClick={(e) => {
                  const cta = e.currentTarget.closest(".fill-cta");
                  const root = cta?.closest('[contenteditable="true"]');
                  if (!cta || !root) return;
                  root.focus();
                  const r = document.createRange();
                  r.selectNode(cta);
                  const sel = window.getSelection();
                  sel.removeAllRanges();
                  sel.addRange(r);
                }}
              >
                <Pencil size={12} />{" "}{tx("Doplnit")}</button>
            </span>
          );
        }
        if (p.length > 4 && p.startsWith("**") && p.endsWith("**")) return <strong key={i}>{p.slice(2, -2)}</strong>;
        if (p.length > 2 && p.startsWith("*") && p.endsWith("*")) return <em key={i}>{p.slice(1, -1)}</em>;
        return <React.Fragment key={i}>{p}</React.Fragment>;
      })}
    </>
  );
}

function CodePicker({ label, suggestions, added, setAdded, mainable = false }) {
  const remaining = suggestions.filter((c) => !added.some((x) => x.code === c.code));
  const makeMain = (c) => setAdded((cs) => [c, ...cs.filter((x) => x.code !== c.code)]);
  return (
    <div className="codes-block">
      {added.length > 0 && (
        <div className="codes-added">
          {added.map((c, i) => (
            <span
              className={`code-tag ${mainable && i === 0 ? "code-tag--main" : ""}`}
              key={c.code}
              title={mainable && i > 0 ? tx("Kliknutím nastavíte jako hlavní diagnózu") : undefined}
              onClick={mainable && i > 0 ? () => makeMain(c) : undefined}
            >
              {mainable && i === 0 && <span className="code-main">{tx("hlavní")}</span>}
              <strong>{c.code}</strong> {c.name}
              <button
                className="code-x"
                aria-label={tx("Odebrat kód {0}", c.code)}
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

const VYKON_CODES = [
  { code: "09543", name: tx("Cílené vyšetření") },
  { code: "01023", name: tx("Kontrolní vyšetření") },
  { code: "09119", name: tx("Odběr krve") },
];

/* editovaná sekce zpět na text: chipy a CTA zůstávají tokeny, <div>/<br> jsou nové řádky,
   <strong>/<em> se ukládají jako **tučně** a *kurzíva*; range navíc vrátí offsety výběru v textu */
function readBody(root, range) {
  const out = [];
  let len = 0;
  let start = null;
  let end = null;
  const push = (t) => {
    out.push(t);
    len += t.length;
  };
  const walk = (node) => {
    const kids = Array.from(node.childNodes);
    kids.forEach((child, i) => {
      if (range && node === range.startContainer && i === range.startOffset) start = len;
      if (range && node === range.endContainer && i === range.endOffset) end = len;
      if (child.nodeType === 3) {
        if (range && child === range.startContainer) start = len + range.startOffset;
        if (range && child === range.endContainer) end = len + range.endOffset;
        push(child.nodeValue);
        return;
      }
      if (child.nodeType !== 1) return;
      if (child.dataset && child.dataset.token) {
        push(child.dataset.token);
        return;
      }
      const tag = child.tagName;
      if (tag === "BR") {
        push("\n");
        return;
      }
      if (/^(DIV|P|LI)$/.test(tag) && out.length) push("\n");
      if (tag === "STRONG" || tag === "B") {
        push("**");
        walk(child);
        push("**");
        return;
      }
      if (tag === "EM" || tag === "I") {
        push("*");
        walk(child);
        push("*");
        return;
      }
      walk(child);
    });
    if (range && node === range.startContainer && kids.length === range.startOffset) start = len;
    if (range && node === range.endContainer && kids.length === range.endOffset) end = len;
  };
  walk(root);
  return { text: out.join("").replace(/\u00a0/g, " ").replace(/\n+$/, ""), start, end };
}
const serializeBody = (root) => readBody(root, null).text;

/* formátování jako textová transformace: tučně/kurzíva obalí výběr, seznamy přepnou prefix řádků */
function formatText(text, start, end, kind) {
  if (kind === "bold" || kind === "italic") {
    if (start === end) return text;
    const m = kind === "bold" ? "**" : "*";
    const seg = text.slice(start, end);
    if (seg.length >= 2 * m.length && seg.startsWith(m) && seg.endsWith(m)) {
      return text.slice(0, start) + seg.slice(m.length, -m.length) + text.slice(end);
    }
    const outerWrapped = text.slice(start - m.length, start) === m && text.slice(end, end + m.length) === m;
    if (outerWrapped) return text.slice(0, start - m.length) + seg + text.slice(end + m.length);
    return text.slice(0, start) + m + seg + m + text.slice(end);
  }
  const ls = text.lastIndexOf("\n", start - 1) + 1;
  let le = text.indexOf("\n", end);
  if (le < 0) le = text.length;
  const lines = text.slice(ls, le).split("\n");
  const bullet = kind === "ul";
  const has = lines.every((l) => (bullet ? l.startsWith("• ") : /^\d+\. /.test(l)));
  const next = lines.map((l, i) => {
    const bare = l.replace(/^(• |\d+\. )/, "");
    return has ? bare : (bullet ? "• " : `${i + 1}. `) + bare;
  });
  return text.slice(0, ls) + next.join("\n") + text.slice(le);
}

/* v10: nový editor zprávy (iniciativa Nový editor zprávy, dohody ze synců 23. 10., 27. 10. a 2. 11.).
   Celá zpráva je jedno contentEditable pole; těla sekcí (.section-body[data-sec-idx]) jsou jediná
   editovatelná místa, nadpisy a karty jsou contentEditable={false}. Sekce nejde smazat, přidat ani
   přesunout: mazání přes víc sekcí vymaže jen text a v sekci nechá prázdný řádek. */
const bodiesInRange = (root, range) =>
  root ? Array.from(root.querySelectorAll(".section-body[data-sec-idx]")).filter((b) => range.intersectsNode(b)) : [];
const placeCaret = (el, where = "start") => {
  const r = document.createRange();
  r.selectNodeContents(el);
  r.collapse(where === "start");
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(r);
  el.scrollIntoView?.({ block: "nearest" });
};
/* v10: je kurzor na prvním / posledním řádku bloku? (pro text před a za zprávou) */
const caretOnEdgeLine = (body, range, side) => {
  let rect = range.getClientRects()[0];
  if (!rect) {
    const probe = document.createElement("span");
    probe.textContent = "\u200b";
    const r = range.cloneRange();
    r.insertNode(probe);
    rect = probe.getBoundingClientRect();
    probe.remove();
    body.normalize();
  }
  const b = body.getBoundingClientRect();
  const lh = parseFloat(getComputedStyle(body).lineHeight) || 20;
  return side === "start" ? rect.top - b.top < lh * 0.8 : b.bottom - rect.bottom < lh * 0.8;
};
const edgeEmpty = (body, range, side) => {
  const r = document.createRange();
  r.selectNodeContents(body);
  if (side === "start") r.setEnd(range.startContainer, range.startOffset);
  else r.setStart(range.endContainer, range.endOffset);
  return r.toString().replace(/​/g, "") === "" && !r.cloneContents().querySelector("[data-token]");
};
/* smaže výběr napříč sekcemi; prázdná sekce dostane prázdný řádek, kurzor zůstane na začátku výběru */
const deleteAcross = (range, bodies) => {
  let caret = null;
  bodies.forEach((b, i) => {
    const r = document.createRange();
    r.selectNodeContents(b);
    if (b.contains(range.startContainer) || b === range.startContainer) r.setStart(range.startContainer, range.startOffset);
    if (b.contains(range.endContainer) || b === range.endContainer) r.setEnd(range.endContainer, range.endOffset);
    r.deleteContents();
    if (!b.textContent && !b.querySelector("[data-token], br")) b.appendChild(document.createElement("br"));
    if (i === 0) caret = { node: r.startContainer, offset: r.startOffset };
  });
  const sel = window.getSelection();
  if (caret) sel.collapse(caret.node, caret.offset);
};
const insertPlain = (text) => {
  text.split("\n").forEach((line, i) => {
    if (i) document.execCommand("insertLineBreak");
    if (line) document.execCommand("insertText", false, line);
  });
};
const todayLabel = () => new Date().toLocaleDateString(LANG === "en" ? "en-GB" : "cs-CZ");
/* štítky vkládané přes @ (sync 27. 10.: tokeny jako tagy přes @) */
const TOKEN_ITEMS = [
  { id: "fill", label: tx("Doplnit"), hint: tx("místo, které lékař doplní"), Icon: TextCursor, token: "[DOPLNIT]" },
  { id: "date", label: tx("Dnešní datum"), hint: todayLabel(), Icon: CalendarClock, text: todayLabel },
];
/* aplikované úpravy po sekcích z historie verzí: od poslední vygenerované verze každá změna těla sekce */
function sectionMarks(history) {
  const out = {};
  if (!history.length) return out;
  const chron = [...history].reverse();
  let k = 0;
  chron.forEach((v, i) => { if (v.origin === "AI") k = i; });
  const base = chron[k];
  history[0].sections.forEach((sec) => {
    const list = [{ kind: "ai", Icon: Sparkles, tip: tx("Vygenerováno AI · {0}", base.createdAt) }];
    for (let i = k + 1; i < chron.length; i++) {
      const prev = chron[i - 1].sections.find((x) => x.title === sec.title);
      const cur = chron[i].sections.find((x) => x.title === sec.title);
      if (!prev || !cur || prev.body === cur.body) continue;
      const v = chron[i];
      if (v.editKind === "voice")
        list.push({
          kind: "voice",
          Icon: Mic,
          tip: v.instruction ? tx("Upraveno hlasem: „{0}“ · {1}", v.instruction, v.createdAt) : tx("Upraveno hlasem · {0}", v.createdAt),
        });
      else if (v.editKind === "restore") list.push({ kind: "restore", Icon: History, tip: tx("Obnoveno ze starší verze · {0}", v.createdAt) });
      else list.push({ kind: "manual", Icon: UserPen, tip: tx("Upraveno ručně · {0}", v.createdAt) });
    }
    out[sec.title] = list;
  });
  return out;
}

function ReportCard({ version, isNewest, editable, draftSections, bodyKey, draftDirty, onDraftInput, onDraftCancel, onFormatApply, onStartEdit, onSectionDictate, onToggleList, activeListId, onTextSelect, liveInputs, onSelectType, selectedType, templateTypes, onManageTemplates, onPickDrug, onFillEdit, onOpenSource, onOpenHistory, historyCount = 0, hiddenTitles = [], onHideSection, onShowSection, onOpenAnnotations, annotCount = 0, onSaveDraft, saved, history = [], onEditorFocus, onEditorExit, onEditorCancel, diffBase = null, onAddFree, focusFree, onFreeFocused }) {
  const [hideMenu, setHideMenu] = useState(null);
  const live = isNewest && !!editable;
  const sections = draftSections || version.sections;
  const chipVersion = isNewest && liveInputs ? { ...version, inputsMeta: liveInputs } : version;
  const listKey = isNewest && liveInputs ? "live" : version.id;
  /* v6: formátování kontextově po označení textu (jako Notion), ne trvalá lišta */
  const [selBubble, setSelBubble] = useState(null);
  /* v10: jeden editor */
  const editorRef = useRef(null);
  const [tokenMenu, setTokenMenu] = useState(null);
  const [kebab, setKebab] = useState(null);
  const marks = useMemo(() => (isNewest ? sectionMarks(history) : {}), [history, isNewest]);
  const baseline = useRef({ key: null, texts: {} });
  const bodyEls = () => Array.from(editorRef.current?.querySelectorAll(".section-body[data-sec-idx]") || []);
  useEffect(() => {
    if (!focusFree || !editorRef.current) return;
    const el = editorRef.current.querySelector(`.section-body[data-free="${focusFree}"]`);
    if (el) {
      editorRef.current.focus();
      placeCaret(el, "start");
    }
    onFreeFocused && onFreeFocused();
  }, [focusFree, bodyKey]);
  const ensureBaseline = () => {
    const key = `${version.id}-${bodyKey || 0}`;
    if (baseline.current.key === key) return;
    const texts = {};
    bodyEls().forEach((el) => (texts[el.dataset.secIdx] = serializeBody(el)));
    baseline.current = { key, texts };
  };
  const syncBodies = () => {
    ensureBaseline();
    bodyEls().forEach((el) => {
      const idx = el.dataset.secIdx;
      const t = serializeBody(el);
      if (t !== baseline.current.texts[idx]) {
        baseline.current.texts[idx] = t;
        onDraftInput(Number(idx), t);
      }
    });
  };
  const openTokenMenu = (range) => {
    let rect = range.getBoundingClientRect();
    if (!rect.width && !rect.height) {
      const probe = document.createElement("span");
      probe.textContent = "​";
      range.insertNode(probe);
      rect = probe.getBoundingClientRect();
      probe.remove();
    }
    setSelBubble(null);
    setTokenMenu({ x: rect.left, y: rect.bottom + 6, active: 0, range: range.cloneRange() });
  };
  const insertToken = (it) => {
    const root = editorRef.current;
    const r = tokenMenu?.range;
    setTokenMenu(null);
    if (!root || !r) return;
    root.focus();
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(r);
    if (it.token) {
      const span = document.createElement("span");
      span.className = "fill-cta";
      span.contentEditable = "false";
      span.dataset.token = it.token;
      span.innerHTML = '<span class="fill-btn fill-btn--inert">' + tx("Doplnit") + "</span>";
      r.insertNode(span);
      const space = document.createTextNode(" ");
      span.after(space);
      sel.collapse(space, 1);
    } else {
      insertPlain(it.text());
    }
    syncBodies();
  };
  const onEditorKeyDown = (e) => {
    ensureBaseline();
    const root = editorRef.current;
    if (tokenMenu) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const d = e.key === "ArrowDown" ? 1 : -1;
        setTokenMenu((m) => ({ ...m, active: (m.active + d + TOKEN_ITEMS.length) % TOKEN_ITEMS.length }));
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        insertToken(TOKEN_ITEMS[tokenMenu.active]);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setTokenMenu(null);
        return;
      }
      setTokenMenu(null);
    }
    /* v10: Esc změny opravdu zahodí (dřív blur napřed uložil) */
    if (e.key === "Escape") {
      e.preventDefault();
      setSelBubble(null);
      if (onEditorCancel) onEditorCancel();
      else {
        onDraftCancel();
        root.blur();
      }
      return;
    }
    const bodies0 = bodyEls();
    /* v7/v10: Ctrl+A označí celou zprávu napříč sekcemi, nic mimo ni */
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
      e.preventDefault();
      if (!bodies0.length) return;
      const r = document.createRange();
      r.setStart(bodies0[0], 0);
      const last = bodies0[bodies0.length - 1];
      r.setEnd(last, last.childNodes.length);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(r);
      return;
    }
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    const bodies = bodiesInRange(root, range);
    /* v10 (Ondřej 11. 12.): šipka nahoru na prvním řádku první sekce založí text před zprávou,
       šipka dolů na posledním řádku poslední sekce text za zprávou; z nich kurzor dál neuteče */
    if (!e.altKey && !e.shiftKey && !e.metaKey && !e.ctrlKey && (e.key === "ArrowUp" || e.key === "ArrowDown") && bodies.length === 1) {
      const body = bodies[0];
      const up = e.key === "ArrowUp";
      const edge = up ? bodies0[0] : bodies0[bodies0.length - 1];
      if (body === edge && caretOnEdgeLine(body, range, up ? "start" : "end")) {
        e.preventDefault();
        if (body.dataset.free !== (up ? "pre" : "post") && onAddFree) onAddFree(up ? "pre" : "post");
        return;
      }
    }
    /* Alt+↑/↓ skočí na začátek předchozí / další sekce; obyčejné šipky jdou plynule přes sekce */
    if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      const cur = bodies[0] ? bodies0.indexOf(bodies[0]) : -1;
      const next = bodies0[Math.min(Math.max(cur + (e.key === "ArrowDown" ? 1 : -1), 0), bodies0.length - 1)];
      if (next) placeCaret(next, "start");
      return;
    }
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.key.toLowerCase() === "b" || e.key.toLowerCase() === "i")) {
      e.preventDefault();
      return;
    }
    const isDelete = e.key === "Backspace" || e.key === "Delete";
    const isChar = e.key.length === 1 && !e.metaKey && !(e.ctrlKey && !e.altKey);
    const isEnter = e.key === "Enter";
    if (!isDelete && !isChar && !isEnter) return;
    if (!bodies.length) {
      e.preventDefault();
      return;
    }
    const hasToken = !range.collapsed && !!range.cloneContents().querySelector("[data-token]");
    if (bodies.length > 1 || hasToken) {
      e.preventDefault();
      if (bodies.length > 1) deleteAcross(range, bodies);
      else range.deleteContents();
      if (isEnter) document.execCommand("insertLineBreak");
      else if (isChar && e.key === "@") openTokenMenu(window.getSelection().getRangeAt(0));
      else if (isChar) document.execCommand("insertText", false, e.key);
      syncBodies();
      return;
    }
    const body = bodies[0];
    if (isEnter) {
      e.preventDefault();
      document.execCommand("insertLineBreak");
      return;
    }
    if (range.collapsed && e.key === "Backspace" && edgeEmpty(body, range, "start")) {
      e.preventDefault();
      const prev = bodies0[bodies0.indexOf(body) - 1];
      if (prev) placeCaret(prev, "end");
      return;
    }
    if (range.collapsed && e.key === "Delete" && edgeEmpty(body, range, "end")) {
      e.preventDefault();
      const next = bodies0[bodies0.indexOf(body) + 1];
      if (next) placeCaret(next, "start");
      return;
    }
    if (isChar && e.key === "@") {
      e.preventDefault();
      if (!range.collapsed) range.deleteContents();
      openTokenMenu(window.getSelection().getRangeAt(0));
    }
  };
  const onEditorPaste = (e) => {
    e.preventDefault();
    const sel = window.getSelection();
    if (!sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    const bodies = bodiesInRange(editorRef.current, range);
    if (!bodies.length) return;
    if (bodies.length > 1) deleteAcross(range, bodies);
    insertPlain((e.clipboardData.getData("text/plain") || "").replace(/\r/g, ""));
    syncBodies();
  };
  const onEditorCut = (e) => {
    const sel = window.getSelection();
    if (!sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    const bodies = bodiesInRange(editorRef.current, range);
    if (bodies.length < 2) return;
    e.preventDefault();
    e.clipboardData.setData("text/plain", sel.toString());
    deleteAcross(range, bodies);
    syncBodies();
  };
  /* v10: ukládání při odchodu z editoru (sync 2. 11.: „ukládat na focus mimo“) */
  const onEditorBlur = (e) => {
    setSelBubble(null);
    if (tokenMenu) return;
    const to = e.relatedTarget;
    if (to && to.closest && to.closest(".report-card--live, .popover, .fmt-bubble, .toast, .manual-bar")) return;
    if (onEditorExit) onEditorExit();
    else if (draftDirty && onSaveDraft) onSaveDraft();
  };
  const showBubble = (e) => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.toString().trim()) {
      setSelBubble(null);
      return;
    }
    const range = sel.getRangeAt(0);
    const rect = range.getBoundingClientRect();
    /* v10: jeden editor — sekce se zjistí z výběru; přes víc sekcí jen Zobrazit zdroj */
    const bodies = bodiesInRange(e.currentTarget, range);
    setSelBubble({
      idx: bodies.length === 1 ? Number(bodies[0].dataset.secIdx) : null,
      multi: bodies.length > 1,
      x: rect.left + rect.width / 2,
      y: rect.top - 6,
    });
  };
  const applyFormat = (kind) => {
    const sel = window.getSelection();
    const el = document.querySelector(`.report-card--live .section-body[data-sec-idx="${selBubble?.idx}"]`);
    if (!sel || !sel.rangeCount || !el || !onFormatApply) return;
    const range = sel.getRangeAt(0);
    if (!el.contains(range.commonAncestorContainer)) return;
    const { text, start, end } = readBody(el, range);
    if (start === null || end === null) return;
    setSelBubble(null);
    onFormatApply(selBubble.idx, formatText(text, Math.min(start, end), Math.max(start, end), kind));
  };
  const showSourceFromBubble = () => {
    const quote = (window.getSelection()?.toString() || "").trim();
    setSelBubble(null);
    if (quote.length >= 3 && onOpenSource) onOpenSource(quote);
  };
  const handleMouseUp = (e) => {
    if (!onTextSelect || e.target.closest('[contenteditable="true"]')) return;
    const sel = window.getSelection();
    const text = sel ? sel.toString().trim() : "";
    if (!text || text.length < 3) return;
    try {
      onTextSelect(text, sel.getRangeAt(0).getBoundingClientRect());
    } catch (e) {
      /* noop */
    }
  };
  const allText = version.sections.map((s) => (s.free ? s.body : `${s.title}\n${s.body}`)).join("\n\n");

  return (
    <div
      className={`report-card ${isNewest ? "" : "report-card--old"} ${live ? "report-card--live" : ""}`}
    >
      <div className="report-head">
        <div>
          <h2 className="report-title">
            {isNewest && onSelectType ? (
              <TypeSelect
                titleMode
                selected={selectedType || version.visitType}
                onSelect={onSelectType}
                onManage={onManageTemplates}
                types={templateTypes}
              />
            ) : (
              <>
                <TypeIcon type={version.visitType} size={19} /> {version.visitType}
              </>
            )}
          </h2>
          <div className="report-sub">
            {/* v9: u aktuální zprávy místo čísla verze jen drobné CTA do historie */}
            {!isNewest && (
              <>
                <span className="version-pill">{tx("Verze")}{" "}{version.number}</span>
                <span className="report-sub-dot">·</span>
              </>
            )}
            <OriginBadge origin={version.origin} />
            <span className="report-sub-dot">·</span>
            <span>{version.createdAt}</span>
            {(onToggleList || (isNewest && onOpenHistory)) && (
              <span className="report-chips">
                {onToggleList && (
                  <InputsCountChip
                    version={chipVersion}
                    active={activeListId === listKey}
                    onClick={() => onToggleList(listKey)}
                  />
                )}
                {/* v10 (Ondřej 11. 12.): historie a připomínky v jednom okně, jeden chip */}
                {isNewest && onOpenHistory && (
                  <HistoryChip count={historyCount + 1} notes={annotCount} onClick={onOpenHistory} />
                )}
              </span>
            )}
            {/* v10: Uložit / Zrušit žijí ve spodní liště (režim úprav), nahoře jen štítek Uloženo */}
            {live && !draftDirty && saved && (
              <span className="save-state">
                <span className="saved-badge">
                  <Check size={12} />{" "}{tx("Uloženo")}</span>
              </span>
            )}
          </div>
        </div>
        {/* v3: Upravit a Kopírovat žijí ve spodním ovládacím panelu */}
      </div>

      {/* v6: editor jako souvislý text — sekce zůstávají na pozadí, jedna lišta formátování */}
      {selBubble && (
        <div
          className="fmt-bubble"
          style={{ left: selBubble.x, top: selBubble.y }}
          onMouseDown={(e) => e.preventDefault()}
          role="toolbar"
          aria-label={tx("Formátování")}
        >
          {!selBubble.multi && (<>
          <button className="fmt-bubble-btn" title={tx("Tučně")} aria-label={tx("Tučně")} onClick={() => applyFormat("bold")}>
            <Bold size={14} />
          </button>
          <button className="fmt-bubble-btn" title={tx("Kurzíva")} aria-label={tx("Kurzíva")} onClick={() => applyFormat("italic")}>
            <Italic size={14} />
          </button>
          <span className="fmt-bubble-div" />
          <button className="fmt-bubble-btn" title={tx("Odrážky")} aria-label={tx("Odrážky")} onClick={() => applyFormat("ul")}>
            <List size={14} />
          </button>
          <button className="fmt-bubble-btn" title={tx("Číslovaný seznam")} aria-label={tx("Číslovaný seznam")} onClick={() => applyFormat("ol")}>
            <ListOrdered size={14} />
          </button>
          <span className="fmt-bubble-div" />
          </>)}
          <button className="fmt-bubble-btn fmt-bubble-btn--wide" onClick={showSourceFromBubble}>
            <Search size={13} />{" "}{tx("Zobrazit zdroj")}</button>
        </div>
      )}

      {tokenMenu && (
        <>
          <div className="backdrop" onMouseDown={(e) => { e.preventDefault(); setTokenMenu(null); }} />
          <div
            className="popover token-menu"
            style={{ left: tokenMenu.x, top: tokenMenu.y }}
            role="listbox"
            aria-label={tx("Vložit štítek")}
            onMouseDown={(e) => e.preventDefault()}
          >
            <div className="token-menu-head">{tx("Vložit do zprávy")}</div>
            {TOKEN_ITEMS.map((it, i) => (
              <button
                key={it.id}
                className={`popover-item ${tokenMenu.active === i ? "popover-item--active" : ""}`}
                role="option"
                aria-selected={tokenMenu.active === i}
                onMouseEnter={() => setTokenMenu((m) => m && { ...m, active: i })}
                onClick={() => insertToken(it)}
              >
                <it.Icon size={14} />
                <span className="token-menu-label">{it.label}</span>
                <span className="token-menu-hint">{it.hint}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {/* v10: jeden editor s bloky uvnitř (sync 23. 10. a 2. 11.): celá zpráva je jedno editovatelné pole,
          nadpisy sekcí a karty jsou needitovatelné bloky, výběr i šipky jdou napříč sekcemi */}
      <div
        className={`report-sections ${live ? "report-sections--editor" : ""}`}
        ref={editorRef}
        contentEditable={live}
        suppressContentEditableWarning
        role={live ? "textbox" : undefined}
        aria-multiline={live ? true : undefined}
        aria-label={live ? tx("Text zprávy") : undefined}
        spellCheck={false}
        onMouseUp={(e) => {
          handleMouseUp(e);
          if (live) showBubble(e);
        }}
        onKeyUp={live ? (e) => { if (!tokenMenu) showBubble(e); } : undefined}
        onInput={live ? () => syncBodies() : undefined}
        onKeyDown={live ? onEditorKeyDown : undefined}
        onPaste={live ? onEditorPaste : undefined}
        onCut={live ? onEditorCut : undefined}
        onDrop={live ? (e) => e.preventDefault() : undefined}
        onFocus={live && onEditorFocus ? onEditorFocus : undefined}
        onBlur={live ? onEditorBlur : () => setSelBubble(null)}
      >
      {sections.map((s, idx) => s.free ? (
        <div className="section section--free" key={s.title}>
          <p
            className="section-body"
            key={`${idx}-${bodyKey || 0}`}
            data-sec-idx={idx}
            data-sec-title={s.title}
            data-free={s.free}
            data-placeholder={s.free === "pre" ? tx("Text před zprávou (oslovení, úvod…)") : tx("Text za zprávou (podpis, poznámka…)")}
          >
            {s.body}
          </p>
        </div>
      ) : hiddenTitles.includes(s.title) ? (
        <div className="section section--hidden" key={s.title} contentEditable={false}>
          <EyeOff size={13} />
          <span className="section-hidden-title">{s.title}</span>
          <span className="section-hidden-note">{tx("skryto, do kopie se nedostane")}</span>
          {isNewest && onShowSection && (
            <button className="link-btn" onClick={() => onShowSection(s.title)}>{tx("Zobrazit")}</button>
          )}
        </div>
      ) : (
        <div className={`section ${live ? "section--editable" : ""}`} key={s.title}>
          <div className="section-head" contentEditable={false}>
            <span className="section-title">{s.title}</span>
            {/* v10: aplikované úpravy jako stavové ikony, schované v hoveru (sync 2. 11.) */}
            <span className="sec-marks">
              {(marks[s.title] || []).map((m, mi) => (
                <Tip key={mi} text={m.tip}>
                  <span className={`sec-mark sec-mark--${m.kind}`} aria-label={m.tip}>
                    <m.Icon size={13} />
                  </span>
                </Tip>
              ))}
            </span>
            {/* v10: na mobilu místo hover akcí kebab s akčním menu */}
            {isNewest && (
              <span className="sec-kebab-wrap">
                <button
                  className="sec-kebab"
                  onClick={() => setKebab(kebab === idx ? null : idx)}
                  aria-label={tx("Akce sekce {0}", s.title)}
                  aria-expanded={kebab === idx}
                >
                  <MoreVertical size={16} />
                </button>
                {kebab === idx && (
                  <>
                    <div className="backdrop" onClick={() => setKebab(null)} />
                    <div className="popover popover--right popover--actions sec-kebab-pop" role="menu">
                      {onSectionDictate && (
                        <button className="popover-item" onClick={() => { setKebab(null); onSectionDictate(idx, s.title); }}>
                          <Mic size={14} />{" "}{tx("Upravit hlasem")}</button>
                      )}
                      <button
                        className="popover-item"
                        onClick={() => {
                          setKebab(null);
                          navigator.clipboard?.writeText(`${s.title}\n${stripDrug(s.body)}`).catch(() => {});
                        }}
                      >
                        <Copy size={14} />{" "}{tx("Kopírovat sekci")}</button>
                      {onOpenAnnotations && (
                        <button className="popover-item" onClick={() => { setKebab(null); onOpenAnnotations(s.title); }}>
                          <MessageCircle size={14} />{" "}{tx("Připomínka k sekci")}</button>
                      )}
                      {onHideSection && (
                        <>
                          <div className="popover-div" />
                          <button className="popover-item" onClick={() => { setKebab(null); onHideSection(s.title, "visit"); }}>
                            <EyeOff size={14} />{" "}{tx("Skrýt v této zprávě")}</button>
                          <button className="popover-item" onClick={() => { setKebab(null); onHideSection(s.title, "template"); }}>
                            <LayoutTemplate size={14} />{" "}{tx("Nezobrazovat v šabloně")}{" "}{version.visitType}
                          </button>
                        </>
                      )}
                      {(marks[s.title] || []).length > 0 && (
                        <>
                          <div className="popover-div" />
                          {(marks[s.title] || []).map((m, mi) => (
                            <div key={mi} className="sec-kebab-mark">
                              <m.Icon size={13} />{" "}{m.tip}</div>
                          ))}
                        </>
                      )}
                    </div>
                  </>
                )}
              </span>
            )}
            <span className="sec-actions">
              {isNewest && onOpenAnnotations && (
                <Tip text={tx("Připomínka k sekci")}>
                  <button
                    className="sec-mic sec-hide"
                    onClick={() => onOpenAnnotations(s.title)}
                    aria-label={tx("Připomínka k sekci {0}", s.title)}
                  >
                    <MessageCircle size={14} />
                  </button>
                </Tip>
              )}
              {isNewest && onSectionDictate && (
                <Tip text={tx("Upravit {0} hlasem", s.title)}>
                  <button
                    className="sec-mic"
                    onClick={() => onSectionDictate(idx, s.title)}
                    aria-label={tx("Upravit sekci {0} hlasem", s.title)}
                  >
                    <Mic size={14} />
                  </button>
                </Tip>
              )}
              {isNewest && onHideSection && (
                <span className="sec-hide-wrap">
                  <Tip text={tx("Skrýt sekci")}>
                    <button
                      className="sec-mic sec-hide"
                      onClick={() => setHideMenu(hideMenu === idx ? null : idx)}
                      aria-label={tx("Skrýt sekci {0}", s.title)}
                      aria-expanded={hideMenu === idx}
                    >
                      <EyeOff size={14} />
                    </button>
                  </Tip>
                  {hideMenu === idx && (
                    <>
                      <div className="backdrop" onClick={() => setHideMenu(null)} />
                      <div className="popover popover--right popover--actions sec-hide-pop" role="menu">
                        <button className="popover-item" onClick={() => { setHideMenu(null); onHideSection(s.title, "visit"); }}>
                          <EyeOff size={14} />{" "}{tx("Skrýt v této zprávě")}</button>
                        <button className="popover-item" onClick={() => { setHideMenu(null); onHideSection(s.title, "template"); }}>
                          <LayoutTemplate size={14} />{" "}{tx("Nezobrazovat v šabloně")}{" "}{version.visitType}
                        </button>
                      </div>
                    </>
                  )}
                </span>
              )}
              <CopyButton small text={`${s.title}\n${stripDrug(s.body)}`} />
            </span>
          </div>
          <p
            className="section-body"
            key={`${idx}-${bodyKey || 0}`}
            data-sec-idx={idx}
            data-sec-title={s.title}
          >
            {diffBase ? (
              <DiffBody before={plainBody(diffBase.find((x) => x.title === s.title)?.body || "")} after={plainBody(s.body)} />
            ) : (
            <RichBody
              text={s.body}
              interactive={isNewest && !!onPickDrug}
              onPickDrug={onPickDrug}
              onFill={(dictate, label) => onFillEdit(idx, dictate, label)}
            />
            )}
          </p>

        </div>
      ))}
      </div>

    </div>
  );
}

/* v10: sekční feedback jako režim anotací (TASK-3519, Ondřej 8. 12.). Kategorie odpovídají Sections
   Feedback v produkci (cosmetic / factual / critical / other), aby byl režim zpětně kompatibilní. */
const SECFB_CATS = [
  { id: "cosmetic", label: tx("Formulace") },
  { id: "factual", label: tx("Věcná chyba") },
  { id: "critical", label: tx("Závažná chyba") },
  { id: "other", label: tx("Jiné") },
];
const SECFB_LABEL = Object.fromEntries(SECFB_CATS.map((c) => [c.id, c.label]));
const plainBody = (body) =>
  stripDrug(body)
    .replace(/\[DOPLNIT\]/g, tx("[doplnit]"))
    .replace(/\*\*([^*\n]+)\*\*/g, "$1")
    .replace(/\*([^*\n]+)\*/g, "$1");

/* v10: rozdíl dvou textů po slovech (LCS) pro zobrazení změn v okně připomínek */
const wordDiff = (a, b) => {
  const A = a.split(/(\s+)/).filter((t) => t !== "");
  const B = b.split(/(\s+)/).filter((t) => t !== "");
  const n = A.length;
  const m = B.length;
  const L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = [];
  const push = (kind, t) => {
    const last = out[out.length - 1];
    if (last && last.kind === kind) last.text += t;
    else out.push({ kind, text: t });
  };
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (A[i] === B[j]) {
      push("same", A[i]);
      i++;
      j++;
    } else if (L[i + 1][j] >= L[i][j + 1]) push("del", A[i++]);
    else push("ins", B[j++]);
  }
  while (i < n) push("del", A[i++]);
  while (j < m) push("ins", B[j++]);
  return out;
};
function DiffBody({ before, after }) {
  return wordDiff(before, after).map((p, k) =>
    p.kind === "same" ? <span key={k}>{p.text}</span> : p.kind === "del" ? <del key={k} className="annot-del">{p.text}</del> : <ins key={k} className="annot-ins">{p.text}</ins>
  );
}

/* v10: pozice ve viditelném textu nové verze (bez odebraného textu a tlačítek u úprav) */
const visibleOffset = (el, node, off) => {
  const r = document.createRange();
  r.selectNodeContents(el);
  r.setEnd(node, off);
  const f = r.cloneContents();
  f.querySelectorAll("del, [data-skip]").forEach((x) => x.remove());
  return f.textContent.length;
};
/* úseky textu s pozicí v nové verzi; s base = rozdíl po slovech a skupiny úprav pro „Okomentovat úpravu“ */
const diffParts = (text, base) => {
  const raw = base == null || base === text ? [{ kind: "same", text }] : wordDiff(base, text);
  let pos = 0;
  const parts = raw.map((p) => {
    const o = { ...p, s: pos };
    if (p.kind !== "del") pos += p.text.length;
    return o;
  });
  let g = -1;
  let open = false;
  parts.forEach((p, i) => {
    const ws = p.kind === "same" && !p.text.trim();
    const nextChange = parts[i + 1] && parts[i + 1].kind !== "same";
    if (p.kind !== "same") {
      if (!open) {
        g++;
        open = true;
      }
      p.g = g;
    } else if (open && ws && nextChange) p.g = g;
    else open = false;
  });
  const groups = [];
  parts.forEach((p) => {
    if (p.g == null) return;
    const G = groups[p.g] || (groups[p.g] = { removed: "", added: "", s: null, e: null, last: 0 });
    if (p.kind === "del") G.removed += p.text;
    else {
      if (p.kind === "ins") G.added += p.text;
      if (G.s == null) G.s = p.s;
      G.e = p.s + p.text.length;
    }
  });
  parts.forEach((p, i) => {
    if (p.g != null) groups[p.g].last = i;
  });
  groups.forEach((G) => {
    if (G.s == null) return;
    const seg = text.slice(G.s, G.e);
    G.s += seg.length - seg.trimStart().length;
    G.e -= seg.length - seg.trimEnd().length;
    if (G.e <= G.s) G.s = G.e = null;
  });
  return { parts, groups };
};
function AnnotBody({ text, base = null, notes, activeId, draft, onPick, onComment }) {
  const ranges = notes.filter((n) => n.start != null).map((n) => ({ s: n.start, e: n.end, id: n.id, cat: n.category }));
  if (draft && draft.start != null) ranges.push({ s: draft.start, e: draft.end, id: "__draft" });
  const { parts, groups } = diffParts(text, base);
  const pieces = (p, pk) => {
    const a0 = p.s;
    const b0 = p.s + p.text.length;
    const pts = new Set([a0, b0]);
    ranges.forEach((r) => {
      if (r.s > a0 && r.s < b0) pts.add(r.s);
      if (r.e > a0 && r.e < b0) pts.add(r.e);
    });
    const arr = [...pts].sort((x, y) => x - y);
    return arr.slice(0, -1).map((a, i) => {
      const b = arr[i + 1];
      const seg = text.slice(a, b);
      const cov = ranges.filter((r) => r.s <= a && r.e >= b && r.e > r.s);
      if (!cov.length) return <React.Fragment key={pk + "-" + i}>{seg}</React.Fragment>;
      const top = cov.find((r) => r.id === "__draft") || cov.find((r) => r.id === activeId) || cov[0];
      return (
        <mark
          key={pk + "-" + i}
          className={`annot-mark annot-mark--${top.cat || "draft"} ${top.id === activeId ? "annot-mark--active" : ""} ${top.id === "__draft" ? "annot-mark--draft" : ""}`}
          data-annot={top.id}
          onClick={(e) => {
            e.stopPropagation();
            if (top.id !== "__draft") onPick(top.id);
          }}
        >
          {seg}
        </mark>
      );
    });
  };
  return parts.map((p, i) => {
    const node =
      p.kind === "del" ? (
        <del key={i} className="annot-del">{p.text}</del>
      ) : p.kind === "ins" ? (
        <ins key={i} className="annot-ins">{pieces(p, i)}</ins>
      ) : (
        <React.Fragment key={i}>{pieces(p, i)}</React.Fragment>
      );
    const G = p.g != null ? groups[p.g] : null;
    if (!G || G.last !== i || !onComment) return node;
    return (
      <React.Fragment key={i}>
        {node}
        <button
          data-skip
          className="fill-btn annot-change-btn"
          contentEditable={false}
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => {
            e.stopPropagation();
            onComment({ start: G.s, end: G.e, removed: G.removed.trim(), added: G.s == null ? "" : G.added.trim() });
          }}
          title={tx("Okomentovat úpravu")}
          aria-label={tx("Okomentovat úpravu")}
        >
          <MessageCircle size={12} />{tx("Okomentovat")}</button>
      </React.Fragment>
    );
  });
}
function ChangeQuote({ change }) {
  return (
    <div className="annot-change">
      {change.removed && <del className="annot-del">{change.removed}</del>}
      {change.removed && change.added && " → "}
      {change.added && <ins className="annot-ins">{change.added}</ins>}
    </div>
  );
}

function AnnotDraftCard({ draft, setDraft, onSave, onCancel }) {
  return (
    <div className="annot-card annot-card--draft" role="group" aria-label={tx("Nová připomínka")}>
      <div className="annot-card-head">
        <span className="annot-sec">{draft.section}</span>
        <span className="annot-card-what">{draft.change ? tx("k úpravě") : draft.quote ? tx("k označenému textu") : tx("k celé sekci")}</span>
      </div>
      {draft.change ? <ChangeQuote change={draft.change} /> : draft.quote && <blockquote className="annot-quote">{draft.quote}</blockquote>}
      <div className="annot-cats" role="radiogroup" aria-label={tx("Typ chyby")}>
        {SECFB_CATS.map((c) => (
          <button
            key={c.id}
            role="radio"
            aria-checked={draft.category === c.id}
            className={`annot-cat annot-cat--${c.id} ${draft.category === c.id ? "annot-cat--on" : ""}`}
            onClick={() => setDraft({ ...draft, category: c.id })}
          >
            {draft.category === c.id && <Check size={13} />} {c.label}
          </button>
        ))}
      </div>
      <textarea
        className="feedback-text annot-text"
        rows={3}
        autoFocus
        placeholder={tx("Popište vlastními slovy, co je špatně. Neuvádějte údaje pacienta.")}
        value={draft.comment}
        onChange={(e) => setDraft({ ...draft, comment: e.target.value })}
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && draft.category) onSave();
        }}
      />
      <div className="annot-actions">
        <button className="btn-outline" onClick={onCancel}>{tx("Zrušit")}</button>
        <button className="btn-dark" disabled={!draft.category} onClick={onSave}>
          {draft.id ? tx("Uložit změny") : tx("Přidat připomínku")}
        </button>
      </div>
    </div>
  );
}

/* režim anotací: přes celou obrazovku jako okno historie; zpráva vlevo jen ke čtení, připomínky vpravo.
   Označený text → bublina „Přidat připomínku“ → štítek typu chyby + popis. Víc připomínek na sekci. */
/* v10 (Ondřej 11. 12.): historie a připomínky jsou jedno okno. Vlevo verze, uprostřed verze s rozdílem
   oproti předchozí, připomínky k sekci, k označenému textu i k úpravě („Okomentovat“), dole obnovení a kopie. */
function AnnotationWindow({ visit, hiddenTitles = [], initialSection, onClose, onSave, onDelete, onRestore, onCopied }) {
  /* v10 (Ondřej 8. 12.): vlevo seznam verzí jako v historii, připomínky jdou dávat ke každé verzi,
     přepínač ukáže změny oproti předchozí verzi. Možná se později sloučí s oknem historie. */
  const versions = visit.versions;
  const [selId, setSelId] = useState(versions[0].id);
  const selIdx = Math.max(0, versions.findIndex((v) => v.id === selId));
  const ver = versions[selIdx];
  const prev = versions[selIdx + 1] || null;
  const [showDiff, setShowDiff] = useState(true);
  const notes = ver.annotations || [];
  const sections = ver.sections.filter((s) => !hiddenTitles.includes(s.title));
  const prevBody = (title) => plainBody(prev?.sections.find((x) => x.title === title)?.body || "");
  const changedTitles = prev ? sections.filter((s) => plainBody(s.body) !== prevBody(s.title)).map((s) => s.title) : [];
  const diffOn = showDiff && !!prev;
  const [draft, setDraft] = useState(() =>
    initialSection ? { section: initialSection, start: null, end: null, quote: null, category: null, comment: "" } : null
  );
  const [bubble, setBubble] = useState(null);
  const [activeId, setActiveId] = useState(null);
  const [editId, setEditId] = useState(null);
  const listRef = useRef(null);
  const docRef = useRef(null);
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      if (bubble) setBubble(null);
      else if (draft) setDraft(null);
      else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, draft, bubble]);
  const elOf = (n) => (n && (n.nodeType === 3 ? n.parentElement : n))?.closest?.(".annot-body");
  const pickVersion = (id) => {
    setSelId(id);
    setDraft(null);
    setBubble(null);
    setEditId(null);
    setActiveId(null);
  };
  const onPointerUp = () => {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount || sel.isCollapsed) {
      setBubble(null);
      return;
    }
    const r = sel.getRangeAt(0);
    const el = elOf(r.startContainer);
    if (!el || el !== elOf(r.endContainer)) {
      setBubble(null);
      return;
    }
    const start = visibleOffset(el, r.startContainer, r.startOffset);
    const end = visibleOffset(el, r.endContainer, r.endOffset);
    const full = plainBody(ver.sections.find((x) => x.title === el.dataset.title)?.body || "");
    const quote = full.slice(start, end);
    if (!quote.trim()) {
      setBubble(null);
      return;
    }
    const rect = r.getBoundingClientRect();
    setBubble({ x: rect.left + rect.width / 2, y: rect.top - 8, section: el.dataset.title, start, end, quote: quote.trim() });
  };
  const commentChange = (title, c) => {
    setEditId(null);
    setBubble(null);
    setDraft({ section: title, start: c.added ? c.start : null, end: c.added ? c.end : null, quote: c.added || null, change: { removed: c.removed, added: c.added }, category: null, comment: "" });
  };
  const startDraft = () => {
    setDraft({ ...bubble, category: null, comment: "" });
    setEditId(null);
    setBubble(null);
    window.getSelection()?.removeAllRanges();
  };
  const save = () => {
    const id = onSave(ver.id, draft);
    setActiveId(id);
    setDraft(null);
    setEditId(null);
  };
  const pick = (id) => {
    setActiveId(id);
    listRef.current?.querySelector(`[data-note="${id}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };
  const focusNote = (id) => {
    setActiveId(id);
    docRef.current?.querySelector(`[data-annot="${id}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  };
  const order = (n) => sections.findIndex((s) => s.title === n.section) * 100000 + (n.start ?? -1);
  const sorted = [...notes].sort((a, b) => order(a) - order(b));
  return (
    <div className="modal-backdrop hist-backdrop" onClick={onClose}>
      <div
        className="hist-window annot-window"
        role="dialog"
        aria-modal="true"
        aria-labelledby="annot-window-title"
        onClick={(e) => e.stopPropagation()}
      >
        <aside className="listpanel hist-panel annot-versions" aria-label={tx("Verze zprávy")}>
          <button className="hist-back" onClick={onClose}>
            <ArrowLeft size={16} />{" "}{tx("Zpět na zprávu")}</button>
          {/* v10 (sync 11. 12.): název návštěvy nad historií, ať je jasné, kde uživatel je */}
          <div className="annot-visit">
            <div className="annot-visit-name">{visit.name}</div>
            {visit.time && <div className="annot-visit-meta">{visit.time}</div>}
          </div>
          <div className="group-label">{tx("Historie verzí")}</div>
          <nav className="hist-list">
            {versions.map((v, i) => {
              const cnt = (v.annotations || []).length;
              return (
                <button
                  key={v.id}
                  className={`visit-item ${v.id === ver.id ? "visit-item--active" : ""}`}
                  aria-current={v.id === ver.id ? "true" : undefined}
                  onClick={() => pickVersion(v.id)}
                >
                  <span className="visit-col">
                    <span className="visit-name">
                      {tx("Verze {0}", v.number)}
                      {i === 0 && <span className="visit-reason"> · {tx("aktuální")}</span>}
                    </span>
                    <span className="visit-meta">
                      <span className="visit-time">{v.createdAt}</span>
                      <span className="visit-meta-dot">·</span>
                      <span>{v.origin === "AI" ? tx("Vygenerováno AI") : tx("Upraveno lékařem")}</span>
                    </span>
                  </span>
                  {cnt > 0 && (
                    <span className="annot-vcount" aria-label={tx("Připomínky: {0}", cnt)}>
                      <MessageCircle size={12} />{cnt}</span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>
        <div className="hist-main annot-main">
          <div className="hist-preview annot-preview" onMouseUp={onPointerUp} onTouchEnd={() => setTimeout(onPointerUp, 0)}>
            <div className="report-card annot-doc" ref={docRef}>
              <div className="report-head">
                <div>
                  <h2 className="report-title">
                    <TypeIcon type={ver.visitType} size={19} /> {ver.visitType}
                  </h2>
                  <div className="report-sub">
                    <span>{tx("Verze {0}", ver.number)}</span>
                    <span className="report-sub-dot">·</span>
                    <span>{ver.createdAt}</span>
                    {prev && (
                      <button
                        className={`meta-chip annot-diff-toggle ${diffOn ? "annot-diff-toggle--on" : ""}`}
                        aria-pressed={diffOn}
                        onClick={() => {
                          setShowDiff((d) => !d);
                          setBubble(null);
                        }}
                      >
                        <ArrowLeftRight size={13} />{" "}
                        {diffOn ? tx("Skrýt změny oproti verzi {0}", prev.number) : tx("Ukázat změny oproti verzi {0}", prev.number)}
                        {changedTitles.length > 0 && <span className="meta-chip-count">{changedTitles.length}</span>}
                      </button>
                    )}
                  </div>
                </div>
              </div>
              {sections.map((s) => (
                <div className="section annot-section" key={s.title}>
                  <div className="section-head">
                    <span className="section-title">{s.title}</span>
                    {changedTitles.includes(s.title) && <span className="annot-changed">{tx("upraveno v této verzi")}</span>}
                    <button
                      className="annot-secbtn"
                      onClick={() => {
                        setEditId(null);
                        setDraft({ section: s.title, start: null, end: null, quote: null, category: null, comment: "" });
                      }}
                    >
                      <Plus size={12} />{" "}{tx("Připomínka k celé sekci")}</button>
                  </div>
                  <p className="section-body annot-body" data-title={s.title}>
                    <AnnotBody
                      text={plainBody(s.body)}
                      base={diffOn ? prevBody(s.title) : null}
                      notes={notes.filter((n) => n.section === s.title)}
                      activeId={activeId}
                      draft={draft && draft.section === s.title && !draft.id ? draft : null}
                      onPick={pick}
                      onComment={(c) => commentChange(s.title, c)}
                    />
                  </p>
                </div>
              ))}
            </div>
          </div>
          {bubble && (
            <button
              className="annot-bubble"
              style={{ left: bubble.x, top: bubble.y }}
              onMouseDown={(e) => e.preventDefault()}
              onClick={startDraft}
            >
              <MessageCircle size={14} />{" "}{tx("Přidat připomínku")}</button>
          )}
          {!bubble && (onRestore || onCopied) && (
            <div className="hist-dock">
              {onRestore && ver.id !== versions[0].id && (
                <button className="btn-outline" onClick={() => onRestore(ver)} title={tx("Vytvoří novou verzi nahoře, nic se nepřepíše.")} aria-label={tx("Obnovit jako aktuální")}>
                  <History size={15} />{" "}<span className="hist-btn-label">{tx("Obnovit jako aktuální")}</span></button>
              )}
              {onCopied && (
                <button
                  className="btn-dark"
                  onClick={() => {
                    const text = ver.sections
                      .filter((x) => !hiddenTitles.includes(x.title))
                      .map((x) => (x.free ? stripDrug(x.body) : `${x.title}\n${stripDrug(x.body)}`))
                      .join("\n\n");
                    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {});
                    onCopied(ver);
                  }}
                >
                  <Copy size={15} />{" "}{tx("Kopírovat verzi {0}", ver.number)}</button>
              )}
            </div>
          )}
        </div>
        {/* v10 (Ondřej 8. 12.): stejný panel jako detail v Šablonách a Integracích */}
        <aside className="detail-panel detail-panel--open annot-detail" aria-label={tx("Připomínky ke zprávě")}>
          <div className="detail-inner annot-detail-inner">
          <div className="detail-head">
            <div>
              <div className="detail-kind">{tx("Připomínky ke zprávě")} · {notes.length}</div>
              <div id="annot-window-title" className="detail-title">{tx("Verze {0}", ver.number)}</div>
            </div>
            <button className="circle-btn circle-btn--ghost" onClick={onClose} aria-label={tx("Zavřít připomínky")}>
              <X size={18} />
            </button>
          </div>
          <p className="annot-panel-note">{tx("Připomínky k verzi {0} uvidí tým Aurisu a použije je ke zlepšení zpráv.", ver.number)}</p>
          <div className="annot-list" ref={listRef}>
            {draft && !draft.id && (
              <AnnotDraftCard draft={draft} setDraft={setDraft} onSave={save} onCancel={() => setDraft(null)} />
            )}
            {sorted.map((n) =>
              editId === n.id && draft ? (
                <AnnotDraftCard key={n.id} draft={draft} setDraft={setDraft} onSave={save} onCancel={() => { setDraft(null); setEditId(null); }} />
              ) : (
                <div
                  key={n.id}
                  data-note={n.id}
                  className={`annot-card ${activeId === n.id ? "annot-card--active" : ""}`}
                  onClick={() => focusNote(n.id)}
                  role="button"
                  tabIndex={0}
                >
                  <div className="annot-card-head">
                    <span className="annot-sec">{n.section}</span>
                    <span className={`annot-cat annot-cat--${n.category} annot-cat--on annot-cat--static`}>{SECFB_LABEL[n.category]}</span>
                    <span className="annot-card-tools">
                      <button
                        className="annot-tool"
                        aria-label={tx("Upravit připomínku")}
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditId(n.id);
                          setDraft({ ...n });
                        }}
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        className="annot-tool annot-tool--danger"
                        aria-label={tx("Smazat připomínku")}
                        onClick={(e) => {
                          e.stopPropagation();
                          onDelete(ver.id, n.id);
                        }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </span>
                  </div>
                  {n.change ? <ChangeQuote change={n.change} /> : n.quote ? <blockquote className="annot-quote">{n.quote}</blockquote> : <div className="annot-card-what">{tx("k celé sekci")}</div>}
                  {n.comment && <div className="annot-comment">{n.comment}</div>}
                  <div className="annot-time">{n.createdAt}</div>
                </div>
              )
            )}
            {!draft && notes.length === 0 && (
              <div className="annot-empty">{tx("Zatím žádné připomínky. Označte text ve zprávě, u úpravy klikněte na Okomentovat, nebo u sekce zvolte Připomínka k celé sekci.")}</div>
            )}
          </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

/* v11: kódování jako samostatný krok po kontrole zprávy (DL ADR-44, 17. 12.). MKN i výkony se
   navrhnou až na explicitní akci lékaře nad schválenou verzí zprávy, nikdy během psaní, aby návrh
   kódu neovlivnil diagnózu (hranice MDR). Úprava zprávy po návrhu = výzva navrhnout znovu. */
function CodingCard({ version, enabled = true, editing = false }) {
  const [approvedId, setApprovedId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [dgAdded, setDgAdded] = useState([]);
  const [vykonAdded, setVykonAdded] = useState([]);
  const [open, setOpen] = useState(false);
  const dgCodes = TEMPLATE_DG_CODES[version.visitType] || DEFAULT_DG_CODES;
  const stale = !!approvedId && approvedId !== version.id;
  const approve = () => {
    setLoading(true);
    setDgAdded([]);
    setVykonAdded([]);
    setTimeout(() => {
      setApprovedId(version.id);
      setLoading(false);
    }, 1100);
  };
  /* v7: kódy mají cenu jen tam, kde se vykážou (Živocký, Honnerová, Danihel) */
  if (!enabled && !open)
    return (
      <button className="report-card report-card--side codes-collapsed codes-collapsed--card" onClick={() => setOpen(true)}>
        <Plus size={13} />{" "}{tx("Kódy MKN-10 a výkonů · bez propojení s ambulantním systémem se nevykážou")}</button>
    );
  const approveBtn = (label) => (
    <button className="btn-dark coding-approve" onClick={approve} disabled={loading || editing}>
      {loading ? <Loader2 size={14} className="spin" /> : <ClipboardCheck size={14} />}{" "}
      {loading ? tx("Navrhuji kódy…") : label}
    </button>
  );
  return (
    <div className="report-card report-card--side coding-card">
      <div className="codes-card-title">{tx("Kódování pro pojišťovnu")}</div>
      {!approvedId ? (
        <>
          <div className="codes-card-sub">
            {tx("Nejdřív zkontrolujte, že je zpráva věcně správně. Diagnózy (MKN-10) a kódy výkonů navrhneme až potom, ze schválené zprávy.")}
          </div>
          {approveBtn(tx("Zpráva je v pořádku, navrhnout kódy"))}
          {editing && <div className="coding-hint">{tx("Nejdřív dokončete úpravy zprávy.")}</div>}
        </>
      ) : (
        <>
          {stale ? (
            <div className="coding-stale">
              <span>{tx("Zprávu jste po návrhu kódů upravili. Zkontrolujte ji a nechte kódy navrhnout znovu.")}</span>
              {approveBtn(tx("Navrhnout znovu"))}
            </div>
          ) : (
            <div className="codes-card-sub">
              <Check size={12} />{" "}
              {tx("Navrženo ze schválené verze {0}. Návrhy zkontrolujte, vykáže se jen to, co přidáte.", version.number ?? "")}
              {enabled && <>{" "}{tx("Výkony se vykážou k hlavní diagnóze.")}</>}
            </div>
          )}
          <div className={stale ? "coding-picks coding-picks--stale" : "coding-picks"}>
            <CodePicker label={tx("Navrhované diagnózy (MKN-10):")} suggestions={dgCodes} added={dgAdded} setAdded={setDgAdded} mainable />
            <CodePicker label={tx("Navrhované výkony:")} suggestions={VYKON_CODES} added={vykonAdded} setAdded={setVykonAdded} />
          </div>
        </>
      )}
    </div>
  );
}

/* Skeleton ----------------------------------------------------------- */

function SkeletonReport({ visitType }) {
  const titles = [tx("Anamnéza"), tx("Subj."), tx("Obj."), tx("Závěr"), tx("Doporučení")];
  const stages = [
    tx("Přepisuji nahrávku…"),
    tx("Analyzuji vstupy…"),
    tx("Sestavuji sekce zprávy…"),
    tx("Kontroluji terminologii…"),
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

const NIS_TARGETS = [
  { id: "medevio", name: "Medevio", label: tx("Do Medevia"), Icon: Link },
  { id: "smartmedix", name: "SmartMEDIX", label: tx("Do SmartMEDIXu"), Icon: Plug },
];
const EXPORT_ICONS = { copy: Copy, medevio: Link, smartmedix: Plug, email: Mail, print: Printer, pdf: Download };

function ExportIcon({ target, size = 15 }) {
  const Ic = EXPORT_ICONS[target] || Download;
  return <Ic size={size} />;
}

/* Pevné pořadí Nahrát · Poznámka · Příloha; primární vstup šablony se pozná podle barvy a popisku, ne podle místa */
function ComposerActions({ cfg, type, onAdd, fill }) {
  return (
    <div className={`composer-actions ${fill ? "composer-actions--fill" : ""}`}>
      {INPUT_KIND_IDS.map((k) => {
        const K = INPUT_KINDS[k];
        const on = cfg.supported.includes(k);
        const btn = (
          <button
            className={`input-btn input-btn--${k} ${k === cfg.primary ? "input-btn--primary" : ""}`}
            data-flip-from={k === "audio" ? undefined : k}
            disabled={!on}
            onClick={() => onAdd[k]()}
            aria-label={K.action}
          >
            <K.Icon size={17} className={`ic-${k}`} /> <span className="ib-label">{K.action}</span>
          </button>
        );
        if (!on) return <Tip key={k} text={unsupportedHint(type, k)}>{btn}</Tip>;
        if (fill || k === cfg.primary) return <React.Fragment key={k}>{btn}</React.Fragment>;
        return <Tip key={k} text={tx("Přidat {0}", K.label.toLowerCase())}>{btn}</Tip>;
      })}
    </div>
  );
}

function RecordingRow({ seconds, onStop, onStopAndGenerate, onAddNote, onAddFile, inputCount, cfg = DEFAULT_INPUTS }) {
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
          title={tx("Přidat poznámku")}
          disabled={!cfg.supported.includes("note")}
          onClick={onAddNote}
        >
          <StickyNote size={16} className="ic-note" />
        </button>
        <button
          className="rec-mini rec-mini--file"
          data-flip-to="file"
          title={tx("Přidat přílohu")}
          disabled={!cfg.supported.includes("file")}
          onClick={onAddFile}
        >
          <Paperclip size={16} className="ic-file" />
        </button>
        <span className="rec-div" />
        <button className="btn-outline" onClick={onStop}>
          <Square size={12} fill="currentColor" />{" "}{tx("Ukončit")}</button>
        <button className="btn-dark" onClick={onStopAndGenerate}>
          <Sparkles size={15} />{" "}{tx("Ukončit a vygenerovat")}</button>
      </div>
    </div>
  );
}

/* Stav návštěvy je vždy vidět: Koncept → K přenosu → poslední export */
const EXPORT_STATUS = { medevio: "NIS", smartmedix: "NIS", copy: tx("Kopírováno"), pdf: "PDF", email: "E-mail", print: tx("Vytištěno") };
/* v8: jedna nabídka týmů pro přepínač v seznamu i pro chip u konceptu; na mobilu se otevře jako sheet */
function TeamAvatar({ team, size = 32 }) {
  return (
    <span className={`team-avatar ${team.personal ? "team-avatar--me" : ""}`} style={{ width: size, height: size }} aria-hidden="true">
      {team.personal ? <User size={size / 2} /> : team.name[0]}
    </span>
  );
}
function TeamMenu({ selected, onSelect, onClose }) {
  const item = (t) => (
    <button
      key={t.id}
      role="menuitemradio"
      aria-checked={t.id === selected}
      className={`popover-item team-item ${t.id === selected ? "popover-item--active" : ""}`}
      onClick={() => {
        onSelect(t.id);
        onClose();
      }}
    >
      <TeamAvatar team={t} />
      <span className="pi-text">
        <span className="pi-name">{t.name}</span>
        <span className="pi-desc">{t.caption}</span>
      </span>
      {t.id === selected && <Check size={16} className="team-item-check" />}
    </button>
  );
  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <div className="popover popover--wide team-menu" role="menu">
        <div className="account-menu-label">{tx("Osobní")}</div>
        {TEAMS.filter((t) => t.personal).map(item)}
        <div className="popover-div" />
        <div className="account-menu-label">{tx("Týmy")}</div>
        {TEAMS.filter((t) => !t.personal).map(item)}
        <div className="popover-div" />
        <div className="team-menu-note">{tx("Týmy spravuje administrátor vaší organizace.")}</div>
      </div>
    </>
  );
}
function TeamSwitch({ team, onSelect }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="team-wrap listpanel-head">
      <button
        className="team-switch"
        onClick={() => setOpen((o) => !o)}
        aria-label={tx("Přepnout tým")}
        aria-haspopup="menu"
        aria-expanded={open}
      >
        <TeamAvatar team={team} />
        <span className="team-switch-text">
          <span className="team-switch-name">{team.name}</span>
          <span className="team-switch-sub">{team.caption}</span>
        </span>
        <ChevronsUpDown size={16} />
      </button>
      {open && <TeamMenu selected={team.id} onSelect={onSelect} onClose={() => setOpen(false)} />}
    </div>
  );
}
function TeamChip({ team, onSelect }) {
  const [open, setOpen] = useState(false);
  return (
    <span className="team-wrap team-wrap--chip">
      <button
        className="team-chip"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        title={tx("Změnit, komu návštěva patří")}
      >
        {team.personal ? <User size={14} /> : <Users size={14} />}
        {team.personal ? tx("Jen pro vás") : tx("V týmu {0}", team.name)}
        <ChevronDown size={14} />
      </button>
      {open && <TeamMenu selected={team.id} onSelect={onSelect} onClose={() => setOpen(false)} />}
    </span>
  );
}

function VisitStatus({ visit }) {
  if (visit.isDraft) return <span className="concept-badge">{tx("Koncept")}</span>;
  if (visit.exported)
    return (
      <span className="nis-badge">
        <Check size={11} /> {EXPORT_STATUS[visit.exported]}
      </span>
    );
  return visit.versions.length > 0 ? <span className="todo-badge">{tx("K přenosu")}</span> : null;
}

/* ------------------------------------------------------------------ */
/*  Hlavní aplikace                                                    */
/* ------------------------------------------------------------------ */

/* Průvodce ve tvaru React Joyride: kroky { target, title, content, placement, prepare, ready, timeout,
   advanceOn, script }. target je seznam selektorů, první viditelný vyhraje; ready jsou selektory, na které
   krok počká (nejdéle timeout ms, bez něj se chybějící cíl přeskočí hned). advanceOn propustí klik
   na cíl a posune dál; action zopakuje tutéž akci tlačítkem v bublině (stejný popisek a barva jako v UI,
   klik se deleguje na cíl); script přidá do bubliny ukázkový rozhovor k přečtení. */
function Tour({ steps, index, dir, onIndex, onClose }) {
  const step = steps[index];
  const [rect, setRect] = useState(null);
  const [pos, setPos] = useState(null);
  const tipRef = useRef(null);
  useEffect(() => {
    let alive = true;
    setRect(null);
    setPos(null);
    step.prepare?.();
    const visible = (el) => el && el.getClientRects().length > 0 && el.getBoundingClientRect().width > 0;
    const find = () => {
      if (step.ready && !step.ready.some((sel) => visible(document.querySelector(sel)))) return null;
      return step.target.map((sel) => document.querySelector(sel)).find(visible);
    };
    const measure = () => {
      const el = find();
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left, y: r.top, w: r.width, h: r.height };
    };
    let clicked = null;
    const advance = (e) => {
      if (step.advanceOn && !e.target.closest(step.advanceOn)) return;
      setTimeout(() => alive && (index + 1 >= steps.length ? onClose(true) : onIndex(index + 1)), 700);
    };
    const started = Date.now();
    let t;
    const attach = () => {
      const el = find();
      if (!el) {
        if (Date.now() - started < (step.timeout || 0)) {
          t = setTimeout(attach, 150);
          return;
        }
        const next = index + dir;
        if (next >= steps.length) onClose(true);
        else if (next < 0) onClose();
        else onIndex(next);
        return;
      }
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      setTimeout(() => alive && setRect(measure()), 380);
      if (step.advanceOn) {
        clicked = el;
        el.addEventListener("click", advance);
      }
    };
    t = setTimeout(attach, step.prepare ? 500 : 60);
    const onR = () => setRect(measure());
    window.addEventListener("resize", onR);
    window.addEventListener("scroll", onR, true);
    return () => {
      alive = false;
      clearTimeout(t);
      clicked?.removeEventListener("click", advance);
      window.removeEventListener("resize", onR);
      window.removeEventListener("scroll", onR, true);
    };
  }, [index]);
  useLayoutEffect(() => {
    if (!rect || !tipRef.current) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const tw = tipRef.current.offsetWidth;
    const th = tipRef.current.offsetHeight;
    const gap = 14;
    const arrowMin = 36;
    let place = vw < 768 && (step.placement === "right" || step.placement === "left") ? "bottom" : step.placement || "bottom";
    if (place === "bottom" && rect.y + rect.h + gap + th > vh - 12) place = "top";
    if (place === "top" && rect.y - gap - th < 12) place = "bottom";
    if (place === "right" && rect.x + rect.w + gap + tw > vw - 12) place = "bottom";
    const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
    let left;
    let top;
    if (place === "right") {
      left = rect.x + rect.w + gap;
      top = clamp(rect.y + rect.h / 2 - arrowMin, 12, vh - th - 12);
    } else {
      left = clamp(rect.x + rect.w / 2 - tw / 2, 12, vw - tw - 12);
      top = place === "bottom" ? rect.y + rect.h + gap : rect.y - gap - th;
      top = clamp(top, 12, vh - th - 12);
    }
    setPos({ left, top, place, ax: clamp(rect.x + rect.w / 2 - left, arrowMin, tw - arrowMin), ay: clamp(rect.y + rect.h / 2 - top, arrowMin, th - arrowMin) });
  }, [rect]);
  const last = index === steps.length - 1;
  const guided = !!step.advanceOn && !!document.querySelector(step.advanceOn);
  const open = !!step.advanceOn;
  const spot = rect && { left: rect.x - 6, top: rect.y - 6, width: rect.w + 12, height: rect.h + 12 };
  const holes = spot
    ? [
        { left: 0, top: 0, right: 0, height: spot.top },
        { left: 0, top: spot.top + spot.height, right: 0, bottom: 0 },
        { left: 0, top: spot.top, width: spot.left, height: spot.height },
        { left: spot.left + spot.width, top: spot.top, right: 0, height: spot.height },
      ]
    : [{ inset: 0 }];
  return (
    <div className="tour" role="dialog" aria-modal="true" aria-label={step.title}>
      {holes.map((h, i) => (
        <div key={i} className="tour-mask" style={h} />
      ))}
      {spot && <div className={`tour-spot ${open ? "tour-spot--open" : ""}`} style={spot} />}
      {rect && (
        <div
          ref={tipRef}
          className={`tour-tip tour-tip--${pos?.place || "bottom"} ${step.script ? "tour-tip--wide" : ""} ${step.action ? "tour-tip--fit" : ""}`}
          style={pos ? { left: pos.left, top: pos.top, visibility: "visible" } : { left: 0, top: 0, visibility: "hidden" }}
        >
          {pos && <span className="tour-arrow" style={pos.place === "right" ? { top: pos.ay } : { left: pos.ax }} />}
          <div className="tour-head">
            <span className="tour-title">{step.title}</span>
            <span className="tour-count">
              {index + 1}/{steps.length}
            </span>
            <button className="circle-btn circle-btn--ghost tour-close" onClick={() => onClose()} aria-label={tx("Ukončit prohlídku")}>
              <X size={16} />
            </button>
          </div>
          <p className="tour-text">{step.content}</p>
          {step.script && (
            <div className="tour-script">
              {EXAMPLE_CONVERSATION.map((t, i) => (
                <p key={i}>
                  <b>{t.who}:</b> {t.text}
                </p>
              ))}
            </div>
          )}
          <div className="tour-actions">
            <button className="btn-ghost tour-end" onClick={() => onClose()}>{tx("Ukončit")}</button>
            <span className="bottom-spacer" />
            {index > 0 && (
              <button className="btn-outline" onClick={() => onIndex(index - 1)}>{tx("Předchozí")}</button>
            )}
            {guided && step.action && (
              <button className={`tour-action ${step.action.className}`} onClick={() => document.querySelector(step.advanceOn)?.click()}>
                <step.action.Icon size={15} /> {step.action.label}
              </button>
            )}
            {!guided && (
              <button className="btn-dark" onClick={() => (last ? onClose(true) : onIndex(index + 1))}>
                {step.next || (last ? tx("Dokončit") : tx("Pokračovat"))}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* v9: historie verzí ve vlastním okně (TASK-3283). Na stránce návštěvy je jen aktuální verze,
   takže „Kopírovat“ v liště jednoznačně kopíruje ji. Starší verze se prohlížejí tady, jedna po druhé,
   a kopírování nese číslo verze v popisku. */
function HistoryWindow({ visit, hiddenTitles = [], onClose, onRestore, onCopied }) {
  const versions = visit.versions;
  const [selId, setSelId] = useState(versions[1]?.id || versions[0]?.id);
  const sel = versions.find((v) => v.id === selId) || versions[0];
  const isCurrent = sel.id === versions[0].id;
  /* v10 (Ondřej 8. 12.): změny oproti předchozí verzi jsou vidět výchozí, jde je skrýt */
  const prevVer = versions[versions.findIndex((v) => v.id === sel.id) + 1] || null;
  const [showDiff, setShowDiff] = useState(true);
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const copySel = () => {
    const text = sel.sections
      .filter((s) => !hiddenTitles.includes(s.title))
      .map((s) => `${s.title}\n${stripDrug(s.body)}`)
      .join("\n\n");
    if (navigator.clipboard) navigator.clipboard.writeText(text).catch(() => {});
    onCopied(sel);
  };
  return (
    <div className="modal-backdrop hist-backdrop" onClick={onClose}>
      <div
        className="hist-window"
        role="dialog"
        aria-modal="true"
        aria-labelledby="hist-window-title"
        onClick={(e) => e.stopPropagation()}
      >
        <aside className="listpanel hist-panel" aria-label={tx("Verze zprávy")}>
          <button className="hist-back" onClick={onClose}>
            <ArrowLeft size={16} />{" "}{tx("Zpět na poslední verzi")}</button>
          <div id="hist-window-title" className="group-label">{tx("Historie verzí")}</div>
          <nav className="hist-list">
            {versions.map((v, i) => (
              <button
                key={v.id}
                className={`visit-item ${v.id === sel.id ? "visit-item--active" : ""}`}
                aria-current={v.id === sel.id ? "true" : undefined}
                onClick={() => setSelId(v.id)}
              >
                <span className="visit-col">
                  <span className="visit-name">
                    {tx("Verze {0}", v.number)}
                    {i === 0 && <span className="visit-reason"> · {tx("aktuální")}</span>}
                  </span>
                  <span className="visit-meta">
                    <span className="visit-time">{v.createdAt}</span>
                    <span className="visit-meta-dot">·</span>
                    <span>{v.origin === "AI" ? tx("Vygenerováno AI") : tx("Upraveno lékařem")}</span>
                  </span>
                </span>
              </button>
            ))}
          </nav>
        </aside>
          <div className="hist-main">
            <button className="circle-btn circle-btn--ghost hist-close" onClick={onClose} aria-label={tx("Zavřít historii")}>
              <X size={20} />
            </button>
            <div className="hist-preview">
              {prevVer && (
                <div className="hist-diffbar">
                  <button
                    className={`meta-chip annot-diff-toggle ${showDiff ? "annot-diff-toggle--on" : ""}`}
                    aria-pressed={showDiff}
                    onClick={() => setShowDiff((d) => !d)}
                  >
                    <ArrowLeftRight size={13} />{" "}
                    {showDiff ? tx("Skrýt změny oproti verzi {0}", prevVer.number) : tx("Ukázat změny oproti verzi {0}", prevVer.number)}
                  </button>
                </div>
              )}
              <ReportCard key={sel.id} version={sel} isNewest={false} activeListId={null} diffBase={showDiff && prevVer ? prevVer.sections : null} />
            </div>
            <div className="hist-dock">
              {!isCurrent && (
                <button className="btn-outline" onClick={() => onRestore(sel)} title={tx("Vytvoří novou verzi nahoře, nic se nepřepíše.")} aria-label={tx("Obnovit jako aktuální")}>
                  <History size={15} />{" "}<span className="hist-btn-label">{tx("Obnovit jako aktuální")}</span></button>
              )}
              <button className="btn-dark" onClick={copySel}>
                <Copy size={15} />{" "}{tx("Kopírovat verzi {0}", sel.number)}</button>
            </div>
          </div>
      </div>
    </div>
  );
}

/* Potvrzovací dialog: jedna komponenta pro všechny modály s otázkou (pravidla 2 a 14 skillu):
   nadpis jako otázka, text co se stane, akce v jednom řádku, primární vpravo, sekundární vlevo. */
function ConfirmDialog({ title, onClose, children }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div id="confirm-title" className="modal-title">
          {title}
        </div>
        {children}
      </div>
    </div>
  );
}

export default function AurisPrototype() {
  /* testovací účty: „seed" = lékař s historií (Kopecký, Marešová), „fresh" = úplně nový účet pro onboarding */
  const [dataMode, setDataMode] = useState(() =>
    typeof window !== "undefined" && /[?#&](seed|historie)\b/.test(window.location.search + window.location.hash)
      ? "seed"
      : "fresh"
  );
  const [visits, setVisits] = useState(() => (dataMode === "fresh" ? [initialConcept] : [initialConcept, ...seedVisits()]));
  const [selectedId, setSelectedId] = useState(initialConcept.id);
  const [teamId, setTeamId] = useState(initialTeamId);
  const team = teamById(teamId);
  const [micGranted, setMicGranted] = useState(dataMode === "seed");
  const [micDenied, setMicDenied] = useState(false);
  const [micPrompt, setMicPrompt] = useState(false);
  const [micAlert, setMicAlert] = useState(false);
  const [onboarding, setOnboarding] = useState(dataMode === "fresh" ? "welcome" : null);
  const [specialty, setSpecialty] = useState("");
  const [tour, setTour] = useState(null);
  const tourDir = useRef(1);
  const [onbCollapsed, setOnbCollapsed] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [accountMenu, setAccountMenu] = useState(false);
  /* v9: výchozí světlý motiv (Ondřej 4. 12.), systémový nebo tmavý jde zvolit v menu účtu; build (window.__AURIS_THEME__) nebo ?theme=dark vynutí motiv */
  const [themePref, setThemePref] = useState(
    () => window.__AURIS_THEME__ || new URLSearchParams(window.location.search).get("theme") || "light"
  );
  const [systemDark, setSystemDark] = useState(() => window.matchMedia("(prefers-color-scheme: dark)").matches);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = (e) => setSystemDark(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  const theme = themePref === "system" ? (systemDark ? "dark" : "light") : themePref;
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = LANG;
  }, [theme]);
  const [toast, setToast] = useState(null);
  const [query, setQuery] = useState("");
  const [recentTypes, setRecentTypes] = useState(ALL_VISIT_TYPES);
  const [recording, setRecording] = useState(null); // {seconds}
  const [noteOpen, setNoteOpen] = useState(false);
  const [noteText, setNoteText] = useState("");
  const [generatingId, setGeneratingId] = useState(null);
  const [visitMenuOpen, setVisitMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  /* v6: tichá editace jedné sekce na místě { idx, body }; bez režimu, uloží se při opuštění */
  /* v6: ruční editace přímo v textu; koncept žije v DOMu a v draftRef, verze vznikne až kliknutím mimo */
  const draftRef = useRef(null);
  const [draftDirty, setDraftDirty] = useState(false);
  /* v10: štítek Uloženo u zprávy po uložení ruční úpravy */
  const [savedInfo, setSavedInfo] = useState(null);
  /* v10: režim ručních úprav, spodní lišta ukazuje Zrušit / Uložit změny */
  const [manualEdit, setManualEdit] = useState(false);
  const manualCancelRef = useRef(false);
  const [renderDraft, setRenderDraft] = useState(null);
  /* v6: průběh a výsledek pokynu; pravidla uložená „do šablony" (mock pro sekci Šablony) */
  const [applying, setApplying] = useState(false);
  const [changeInfo, setChangeInfo] = useState(null);
  const ruleSeen = useRef({});
  const [templateRules, setTemplateRules] = useState({});
  const [templateInputs, setTemplateInputs] = useState(initialTemplateInputs);
  const [activeTemplates, setActiveTemplates] = useState(() =>
    Object.fromEntries(ALL_VISIT_TYPES.map((t) => [t, true]))
  );
  const activeTypes = ALL_VISIT_TYPES.filter((t) => activeTemplates[t]);
  const [tplOpen, setTplOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [nudge, setNudge] = useState(0);
  const [onbHidden, setOnbHidden] = useState(false);
  const [tourPending, setTourPending] = useState(false); // průvodce přeskočen nebo nedokončen: puntík u nápovědy
  const [dictText, setDictText] = useState("");
  const [dictState, setDictState] = useState("idle"); /* idle | recording | transcribing */
  const [dictSeconds, setDictSeconds] = useState(0);
  const dictTimer = useRef(null);
  /* mock živého přepisu: po prodlevě se připravený pokyn vypisuje po slovech, jako by ho lékař diktoval */
  const dictTyper = useRef(null);
  const dictQueue = useRef([]);
  const dictScript = useRef(DICT_SCRIPTS.default);
  /* štítek sekce v liště pokynu; po odebrání platí pokyn pro celou zprávu */
  const [dictScope, setDictScope] = useState(null);
  const appendWord = (w) => setDictText((t) => (t ? t.replace(/\s+$/, "") + " " + w : w));
  const flushDict = () => {
    clearTimeout(dictTyper.current);
    clearInterval(dictTyper.current);
    if (dictQueue.current.length) {
      const rest = dictQueue.current.join(" ");
      dictQueue.current = [];
      appendWord(rest);
    }
  };
  const startDictRec = () => {
    clearInterval(dictTimer.current);
    flushDict();
    setDictSeconds(0);
    setDictState("recording");
    dictTimer.current = setInterval(() => setDictSeconds((s) => s + 1), 1000);
    dictQueue.current = dictScript.current.say.split(" ");
    dictTyper.current = setTimeout(() => {
      dictTyper.current = setInterval(() => {
        const w = dictQueue.current.shift();
        if (!w) {
          clearInterval(dictTyper.current);
          return;
        }
        appendWord(w);
      }, 220);
    }, 1400);
  };
  const stopDictRec = () => {
    clearInterval(dictTimer.current);
    flushDict();
    setDictState("idle");
    /* v7: zastavení diktátu je pokyn k provedení (Honnerová čekala, Danihel diktoval dvakrát) */
    if (dictScript.current?.say) applyInstruction(dictScript.current.say);
  };
  const resetDict = () => {
    clearInterval(dictTimer.current);
    clearTimeout(dictTyper.current);
    clearInterval(dictTyper.current);
    dictQueue.current = [];
    setDictState("idle");
    setDictSeconds(0);
  };
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState({});
  const openHistory = () => {
    if (!visit) return;
    setAnnotOpen({ visitId: visit.id, section: null });
  };
  /* v10: připomínky (anotace) se ukládají k verzi zprávy; každá = jeden řádek Sections Feedback + citace */
  const [annotOpen, setAnnotOpen] = useState(null);
  const saveAnnotation = (versionId, note) => {
    if (!visit) return null;
    const id = note.id || uid();
    patchVisit(visit.id, (v) => ({
      ...v,
      versions: v.versions.map((ver) => {
        if (ver.id !== versionId) return ver;
        const list = ver.annotations || [];
        const next = note.id
          ? list.map((n) => (n.id === note.id ? { ...note } : n))
          : [...list, { ...note, id, createdAt: nowLabel() }];
        return { ...ver, annotations: next };
      }),
    }));
    return id;
  };
  const deleteAnnotation = (versionId, id) => {
    if (!visit) return;
    patchVisit(visit.id, (v) => ({
      ...v,
      versions: v.versions.map((ver) => (ver.id === versionId ? { ...ver, annotations: (ver.annotations || []).filter((n) => n.id !== id) } : ver)),
    }));
  };
  /* v9: obnovení starší verze = nová verze nahoře, nic se nepřepisuje ani nemaže */
  const restoreVersion = (ver) => {
    if (!visit) return;
    patchVisit(visit.id, (v) => ({
      ...v,
      versions: [
        {
          ...ver,
          id: uid(),
          number: v.versions.length + 1,
          origin: tx("Ručně upraveno"),
          editKind: "restore",
          createdAt: nowLabel(),
          restoredFrom: ver.number,
          feedback: { rating: 0, comment: "", sent: false },
        },
        ...v.versions,
      ],
    }));
    setHistoryOpen((h) => ({ ...h, [visit.id]: false }));
    setToast(tx("Verze {0} je znovu aktuální jako verze {1}", ver.number, visit.versions.length + 1));
    setTimeout(() => scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" }), 60);
  };
  const [renaming, setRenaming] = useState(false);
  const [renameVal, setRenameVal] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmCancelEdit, setConfirmCancelEdit] = useState(false);
  const [exportTarget, setExportTarget] = useState("copy");
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [railSection, setRailSection] = useState("visits");
  const [templatesSeen, setTemplatesSeen] = useState(false);
  const openTemplates = () => {
    commitRef.current();
    setRailSection("templates");
    setTemplatesSeen(true);
  };
  const [integrationsOpen, setIntegrationsOpen] = useState(null);
  const openIntegrations = (id) => {
    commitRef.current();
    setRailSection("integrations");
    setIntegrationsOpen(typeof id === "string" ? { id, n: Date.now() } : null);
  };
  const [copyFormat, setCopyFormat] = useState({ rich: true, mode: "own-line" });
  const [copyPanelOpen, setCopyPanelOpen] = useState(false);
  const [nisPanelId, setNisPanelId] = useState(null);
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
  const [filePick, setFilePick] = useState(false);
  const isMobile = useIsMobile();
  const [dockWidth, setDockWidth] = useState(Infinity);
  const narrowComposer = dockWidth < NARROW_COMPOSER_PX;
  const [autoGen, setAutoGen] = useState(false);
  /* v6: režim práce se vstupy u vygenerované návštěvy — karta vstupů nad composerem,
     composer se vrací k výchozím CTA (Nahrát / Poznámka / Příloha) */
  const [inputsMode, setInputsMode] = useState(false);
  const recTimer = useRef(null);
  const nameCycle = useRef(0);
  const scrollRef = useRef(null);
  const composerRef = useRef(null);
  /* ukotvený blok (vstupy, karta změny, composer) překrývá obsah; jeho výška řídí spodní odsazení a fade */
  const dockObserver = useRef(null);
  const dockRef = useCallback((node) => {
    dockObserver.current?.disconnect();
    dockObserver.current = null;
    if (!node || typeof ResizeObserver === "undefined") return;
    const apply = () => {
      scrollRef.current?.style.setProperty("--dock-h", `${node.offsetHeight}px`);
      const cs = getComputedStyle(node);
      setDockWidth(node.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
    };
    dockObserver.current = new ResizeObserver(apply);
    dockObserver.current.observe(node);
    apply();
  }, []);
  const recFlipRects = useRef(null);
  const recFlipBackRects = useRef(null);
  const composerPrevRect = useRef(null);
  const lastDetailRef = useRef(null);

  const visit = visits.find((v) => v.id === selectedId) || null;
  const generating = !!generatingId && generatingId === visit?.id;

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  /* --- odvozené ---------------------------------------------------- */
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const inTeam = visits.filter((v) => (v.teamId || "me") === teamId);
    return q ? inTeam.filter((v) => v.name.toLowerCase().includes(q)) : inTeam;
  }, [visits, query, teamId]);

  const groups = useMemo(() => {
    const g = { [tx("Dnes")]: [], [tx("Včera")]: [], [tx("Starší")]: [] };
    filtered.forEach((v) => {
      if (v.time.startsWith(tx("Dnes"))) g[tx("Dnes")].push(v);
      else if (v.time.startsWith(tx("Včera"))) g[tx("Včera")].push(v);
      else g[tx("Starší")].push(v);
    });
    return g;
  }, [filtered]);

  const offeredTypes = recentTypes.filter((t) => activeTemplates[t]);
  const visibleTypes = fitChips(offeredTypes);
  const moreTypes = offeredTypes.filter((t) => !visibleTypes.includes(t));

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
    if (micDenied && !micGranted) {
      setMicAlert(true);
      return;
    }
    setMicGranted(true);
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
      inputs: [...v.inputs, { id: uid(), kind: "audio", duration: dur, label: tx("Nahrávka {0}", n) }],
    }));
    setRecording(null);
    if (!andGenerate) scheduleRegen(visit.inputs.length + 1);
    if (andGenerate) {
      setNoteOpen(false);
      setAutoGen(visit.id);
    }
  };

  useEffect(() => () => clearInterval(recTimer.current), []);
  const startRecordingRef = useRef(null);
  startRecordingRef.current = startRecording;

  const addNote = (text) => {
    patchVisit(visit.id, (v) => ({
      ...v,
      inputs: [...v.inputs, { id: uid(), kind: "note", label: tx("Poznámka"), text }],
    }));
    setNoteOpen(false);
    setNoteText("");
    scheduleRegen(visit.inputs.length + 1);
  };

  const cancelNote = () => {
    setNoteOpen(false);
    setNoteText("");
  };

  const addFiles = (files) => {
    patchVisit(visit.id, (v) => ({
      ...v,
      inputs: [...v.inputs, ...files.map(({ kind, ext, duration, label }) => ({ id: uid(), kind, ext, duration, label }))],
    }));
    setFilePick(false);
    setAttachOpen(false);
    scheduleRegen(visit.inputs.length + files.length);
  };

  const handleAddFile = () => {
    if (isMobile) setAttachOpen(true);
    else setFilePick(true);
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

  const reasonCycle = useRef(0);
  const generate = (idArg) => {
    const target = typeof idArg === "string" ? visits.find((v) => v.id === idArg) : visit;
    if (!target || target.inputs.length === 0 || generatingId === target.id) return;
    if (!docked && composerRef.current) {
      /* FLIP: zapamatuj pozici composeru před přepnutím do ukotveného stavu */
      composerPrevRect.current = composerRef.current.getBoundingClientRect();
    }
    const targetId = target.id;
    setGeneratingId(targetId);
    setInputsMode(false);
    const reason = MOCK_REASONS[reasonCycle.current++ % MOCK_REASONS.length];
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
              v.isDraft && v.name === tx("Nová návštěva")
                ? v.inputs.some((i) => i.kind === "audio" && i.duration >= 5)
                  ? MOCK_PATIENT_NAMES[nameCycle.current++ % MOCK_PATIENT_NAMES.length]
                  : reason.charAt(0).toUpperCase() + reason.slice(1)
                : v.name,
            reason: v.reason || reason,
            time: v.isDraft ? nowLabel() : v.time,
            versions: [version, ...v.versions],
            lastGeneratedInputIds: v.inputs.map(inputSig),
          };
        })
      );
      setGeneratingId(null);
      setTimeout(() => scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" }), 60);
    }, 2400);
  };

  useEffect(() => {
    if (!autoGen || recording) return;
    const id = autoGen;
    setAutoGen(false);
    generate(id);
    // spouští se po re-renderu, kdy už je čerstvá nahrávka mezi vstupy
  }, [autoGen, recording]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveEditedVersion = (sections) =>
    patchVisit(visit.id, (v) => ({
      ...v,
      versions: [
        {
          id: uid(),
          number: v.versions.length + 1,
          origin: tx("Ručně upraveno"),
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

  /* v6: „Upravit" / „Dodiktovat" = režim pokynu: diktuj nebo piš, odeslání rovnou vytvoří novou verzi */
  const startEdit = (dictate = true, script = DICT_SCRIPTS.default, scope = null) => {
    if (!visit || visit.versions.length === 0) return;
    commitDraft();
    dictScript.current = script;
    setDictScope(scope);
    setChangeInfo(null);
    if (editing) {
      if (dictate) startDictRec();
      return;
    }
    setDictText("");
    if (dictate) startDictRec();
    else resetDict();
    setManualEdit(false);
    setEditing(true);
    setInputsMode(false);
    setNoteOpen(false);
  };
  const startEditFocused = (idx, dictate, label) =>
    startEdit(
      true,
      scriptFor(label || visit?.versions[0]?.sections[idx]?.title || "default"),
      visit?.versions[0]?.sections[idx]?.title || null
    );
  /* mikrofon u sekce: pokyn omezený na tuto sekci */
  const startSectionDictate = (idx, title) => startEdit(true, scriptFor(title), title);

  const ensureDraft = () => {
    const v0 = visit?.versions[0];
    if (!v0) return null;
    if (!draftRef.current || draftRef.current.versionId !== v0.id) {
      draftRef.current = { visitId: visit.id, versionId: v0.id, sections: v0.sections.map((sec) => ({ ...sec })) };
    }
    return draftRef.current;
  };
  const onDraftInput = (idx, text) => {
    const d = ensureDraft();
    if (!d) return;
    d.sections[idx] = { ...d.sections[idx], body: text };
    if (!draftDirty) setDraftDirty(true);
  };
  const applyDraftText = (idx, text) => {
    const d = ensureDraft();
    if (!d) return;
    d.sections[idx] = { ...d.sections[idx], body: text };
    setDraftDirty(true);
    setRenderDraft((r) => ({ key: (r?.key || 0) + 1, sections: d.sections.map((sec) => ({ ...sec })) }));
  };
  /* v10: text před / za zprávou = blok bez nadpisu (free), prázdný se při uložení zahodí */
  const [focusFree, setFocusFree] = useState(null);
  const addFreeBlock = (where) => {
    const d = ensureDraft();
    if (!d || d.sections.some((x) => x.free === where)) return;
    const blk = { title: where === "pre" ? tx("Text před zprávou") : tx("Text za zprávou"), body: "", free: where };
    d.sections = where === "pre" ? [blk, ...d.sections] : [...d.sections, blk];
    setRenderDraft((r) => ({ key: (r?.key || 0) + 1, sections: d.sections.map((sec) => ({ ...sec })) }));
    setFocusFree(where);
  };
  const discardDraft = () => {
    draftRef.current = null;
    setDraftDirty(false);
    setRenderDraft((r) => ({ key: (r?.key || 0) + 1, sections: null }));
  };
  const commitDraft = () => {
    const d = draftRef.current;
    draftRef.current = null;
    setDraftDirty(false);
    setRenderDraft(null);
    if (!d) return;
    const target = visits.find((v) => v.id === d.visitId);
    const v0 = target?.versions[0];
    if (!v0 || v0.id !== d.versionId) return;
    d.sections = d.sections.filter((sec) => !sec.free || stripDrug(sec.body).trim());
    const changed = d.sections.length !== v0.sections.length || d.sections.some((sec, i) => sec.body !== v0.sections[i].body);
    if (!changed) return;
    const newId = uid();
    setSavedInfo({ versionId: newId, at: nowLabel() });
    patchVisit(d.visitId, (v) => ({
      ...v,
      versions: [
        {
          id: newId,
          editKind: "manual",
          number: v.versions.length + 1,
          origin: tx("Ručně upraveno"),
          visitType: v.versions[0].visitType,
          createdAt: nowLabel(),
          inputsMeta: inputsMetaOf(v.inputs),
          sections: d.sections.map((sec) => ({ ...sec })),
          feedback: { rating: 0, comment: "", sent: false },
        },
        ...v.versions,
      ],
    }));
    setToast(tx("Změny uloženy jako nová verze"));
  };
  const commitRef = useRef(commitDraft);
  commitRef.current = commitDraft;
  const blurEditor = () => {
    const a = document.activeElement;
    if (a && a.closest && a.closest(".report-sections--editor")) a.blur();
  };
  const exitManualEdit = () => {
    if (manualCancelRef.current) return;
    commitRef.current();
    setManualEdit(false);
  };
  const saveManualEdit = () => {
    manualCancelRef.current = true;
    commitDraft();
    setManualEdit(false);
    blurEditor();
    manualCancelRef.current = false;
  };
  const cancelManualEdit = () => {
    manualCancelRef.current = true;
    discardDraft();
    setManualEdit(false);
    blurEditor();
    manualCancelRef.current = false;
  };
  useEffect(() => {
    if (!draftDirty) return;
    const onDown = (e) => {
      if (e.target.closest(".report-card--live, .fmt-bubble, .popover, .backdrop, .toast, .manual-bar")) return;
      commitRef.current();
      setManualEdit(false);
    };
    document.addEventListener("mousedown", onDown, true);
    return () => document.removeEventListener("mousedown", onDown, true);
  }, [draftDirty]);
  const openSourceFor = (quote) => {
    if (!visit?.versions[0] || !quote) return;
    setDetailId(null);
    setListVersionId(null);
    setSourceQuery({ quote, versionId: visit.versions[0].id });
  };

  const pickDrug = (marker, picked, options) => {
    const d = ensureDraft();
    if (!d) return;
    const newMarker = "{{" + [picked, ...options.filter((o) => o !== picked)].join("|") + "}}";
    d.sections = d.sections.map((sec) => ({ ...sec, body: sec.body.split(marker).join(newMarker) }));
    setDraftDirty(true);
    setRenderDraft((r) => ({ key: (r?.key || 0) + 1, sections: d.sections.map((sec) => ({ ...sec })) }));
    setToast(tx("Lék upraven na {0}", picked));
  };

  const tryCancelEdit = () => {
    if (dictText.trim()) setConfirmCancelEdit(true);
    else cancelEdit();
  };
  const applyInstruction = (forced) => {
    const instr = typeof forced === "string" ? forced : dictText.trim();
    if (!instr || !visit?.versions[0]) return;
    /* updater běží až při renderu, skript je proto třeba zachytit teď */
    const script = dictScript.current;
    const targetId = visit.id;
    const visitType = visit.visitType;
    const prevSections = visit.versions[0].sections;
    const nextSections = script.apply(prevSections);
    const diffs = prevSections
      .map((sec, i) =>
        sec.body !== nextSections[i].body
          ? { title: sec.title, ...diffSnippet(stripDrug(sec.body), stripDrug(nextSections[i].body)) }
          : null
      )
      .filter(Boolean);
    resetDict();
    setDictText("");
    setEditing(false);
    setDictScope(null);
    dictScript.current = DICT_SCRIPTS.default;
    setChangeInfo(null);
    setApplying(true);
    setTimeout(() => {
      patchVisit(targetId, (v) => ({
        ...v,
        versions: [
          {
            id: uid(),
            number: v.versions.length + 1,
            origin: tx("Ručně upraveno"),
            editKind: "voice",
            instruction: instr,
            visitType: v.versions[0].visitType,
            createdAt: nowLabel(),
            inputsMeta: inputsMetaOf(v.inputs),
            sections: nextSections.map((sec) => ({ ...sec })),
            feedback: { rating: 0, comment: "", sent: false },
          },
          ...v.versions,
        ],
      }));
      setApplying(false);
      /* v7: preset se nabídne až při opakované úpravě (0/4 využilo kartu napoprvé) */
      const ruleKey = script.rule ? `${visitType}|${script.rule}` : null;
      const seen = ruleKey ? (ruleSeen.current[ruleKey] = (ruleSeen.current[ruleKey] || 0) + 1) : 0;
      setChangeInfo({ changed: diffs.map((d) => d.title), diffs, rule: seen >= 2 ? script.rule : null, visitType, undoable: true });
      setTimeout(() => scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" }), 60);
    }, 1500);
  };
  useEffect(() => {
    if (!changeInfo || changeInfo.rule) return;
    const t = setTimeout(() => setChangeInfo(null), 6000);
    return () => clearTimeout(t);
  }, [changeInfo]);
  const keepRule = () => {
    if (!changeInfo?.rule) return;
    setTemplateRules((r) => ({
      ...r,
      [changeInfo.visitType]: [...(r[changeInfo.visitType] || []), changeInfo.rule],
    }));
    setToast(tx("Pravidlo uloženo do šablony {0}", changeInfo.visitType));
    setChangeInfo(null);
  };
  const undoChange = () => {
    if (!changeInfo?.undoable || !visit) return;
    patchVisit(visit.id, (v) => (v.versions.length > 1 ? { ...v, versions: v.versions.slice(1) } : v));
    setChangeInfo(null);
    setToast(tx("Úprava vrácena zpět"));
  };
  const cancelEdit = () => {
    resetDict();
    setDictText("");
    setDictScope(null);
    setEditing(false);
  };

  const switchTo = (id) => {
    setRailSection("visits");
    if (id === selectedId) {
      setMobileListOpen(false);
      return;
    }
    if (recording) stopRecording();
    setNoteOpen(false);
    setNoteText("");
    setVisitMenuOpen(false);
    setEditing(false);
    commitRef.current();
    setDetailId(null);
    setListVersionId(null);
    setSourceQuery(null);
    setSelPopup(null);
    setConfirmDelete(null);
    setInputsMode(false);
    setChangeInfo(null);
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
        cur.name === tx("Nová návštěva") /* přejmenovaný koncept se drží */
      )
        return vs.filter((v) => v.id !== cur.id);
      return vs;
    });
    setSelectedId(id);
  };

  const [confirmNewVisit, setConfirmNewVisit] = useState(false);
  const pendingSwitch = useRef(null);
  const openDraft = () => {
    /* v7: běžící nahrávání nepřeběhne do další návštěvy (Danihel, dva pacienti v jedné nahrávce) */
    if (recording) {
      setConfirmNewVisit(true);
      return;
    }
    const existingEmpty = visits.find(
      (v) =>
        v.isDraft &&
        v.inputs.length === 0 &&
        v.versions.length === 0 &&
        v.name === tx("Nová návštěva") &&
        (v.teamId || "me") === teamId
    );
    if (existingEmpty && existingEmpty.id !== selectedId) return switchTo(existingEmpty.id);
    if (existingEmpty) {
      setRailSection("visits");
      setMobileListOpen(false);
      setNudge((n) => n + 1);
      return;
    }
    const c = newConcept(teamId);
    setVisits((vs) => [c, ...vs]);
    switchTo(c.id);
  };

  /* v8: přepnutí týmu = jiný seznam; výběr zůstane, jen když patří do nového týmu, jinak koncept v něm */
  const switchTeam = (id) => {
    if (id === teamId) return;
    rememberTeam(id);
    setTeamId(id);
    setQuery("");
    const cur = visits.find((v) => v.id === selectedId);
    if (cur && (cur.teamId || "me") === id) return;
    const empty = visits.find(
      (v) => v.isDraft && v.inputs.length === 0 && v.versions.length === 0 && v.name === tx("Nová návštěva") && (v.teamId || "me") === id
    );
    const keepList = mobileListOpen;
    if (empty) switchTo(empty.id);
    else {
      const c = newConcept(id);
      setVisits((vs) => [c, ...vs]);
      switchTo(c.id);
    }
    if (keepList) setMobileListOpen(true);
  };
  const moveDraftTo = (id) => {
    if (!visit?.isDraft) return;
    patchVisit(visit.id, (v) => ({ ...v, teamId: id }));
    rememberTeam(id);
    setTeamId(id);
  };

  const confirmNewVisitNow = () => {
    setConfirmNewVisit(false);
    stopRecording(true);
    const c = newConcept(teamId);
    setVisits((vs) => [c, ...vs]);
    pendingSwitch.current = c.id;
  };
  useEffect(() => {
    if (!pendingSwitch.current || recording) return;
    const id = pendingSwitch.current;
    pendingSwitch.current = null;
    switchTo(id);
    setTimeout(() => startRecordingRef.current?.(), 120);
    // po ukončení nahrávání přejde na nový koncept a rovnou nahrává další návštěvu
  }, [recording]); // eslint-disable-line react-hooks/exhaustive-deps
  const useTemplate = (t) => {
    if (recording) {
      setConfirmNewVisit(true);
      return;
    }
    setActiveTemplates((m) => ({ ...m, [t]: true }));
    const c = { ...newConcept(teamId), visitType: t };
    setVisits((vs) => [
      c,
      ...vs.filter(
        (v) => !(v.isDraft && v.inputs.length === 0 && v.versions.length === 0 && v.name === tx("Nová návštěva"))
      ),
    ]);
    setRailSection("visits");
    switchTo(c.id);
    setToast(tx("Nová návštěva se šablonou {0}", t));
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
    copy: { label: tx("Kopírovat"), short: tx("Kopírovat"), icon: "copy" },
    medevio: { label: tx("Do Medevia"), short: tx("Do Medevia"), icon: "link" },
    smartmedix: { label: tx("Do SmartMEDIXu"), short: "SmartMEDIX", icon: "plug" },
    pdf: { label: tx("Export do PDF"), short: "PDF", icon: "download" },
    email: { label: tx("Poslat e-mailem"), short: tx("E-mailem"), icon: "mail" },
    print: { label: tx("Vytisknout"), short: tx("Vytisknout"), icon: "printer" },
  };

  const performExport = (target) => {
    const v0 = visit?.versions[0];
    if (!v0) return;
    patchVisit(visit.id, (v) => ({ ...v, exported: target }));
    if (target === "copy") {
      const allText = v0.sections
        .filter((s) => !hiddenTitles.includes(s.title))
        .map((s) => (s.free ? stripDrug(s.body) : `${s.title}\n${stripDrug(s.body)}`))
        .join("\n\n");
      if (navigator.clipboard) navigator.clipboard.writeText(allText).catch(() => {});
      setToast(tx("Zpráva byla zkopírována do schránky"));
    } else if (target === "medevio") {
      setToast(tx("Zpráva byla odeslána do Medevia"));
    } else if (target === "smartmedix") {
      setToast(tx("Zpráva byla odeslána do SmartMEDIXu"));
    } else if (target === "email") {
      setToast(tx("Zpráva byla odeslána e-mailem"));
    } else if (target === "print") {
      setToast(tx("Zpráva se odesílá na tiskárnu"));
    } else {
      setToast(tx("PDF se připravuje ke stažení"));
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
    const c = newConcept(teamId);
    setVisits((vs) => [c, ...vs.filter((v) => v.id !== target.id)]);
    setSelectedId(c.id);
    setInputsMode(false);
    setToast(
      target.isDraft ? tx("Koncept byl smazán") : tx("Návštěva „{0}“ byla smazána", target.name)
    );
    setEditing(false);
    discardDraft();
    setVisitMenuOpen(false);
  };

  const hasReport = visits.some((v) => v.versions.length > 0);
  const nisConnected = integrations.medevio || integrations.smartmedix;
  /* v7: sekce jsou volitelné; skrytá sekce se nekopíruje (Honnerová a Danihel mažou anamnézu) */
  const [hiddenSections, setHiddenSections] = useState({});
  const [templateHidden, setTemplateHidden] = useState({});
  const hiddenTitles = visit
    ? [...new Set([...(hiddenSections[visit.id] || []), ...(templateHidden[visit.visitType] || [])])]
    : [];
  const hideSection = (title, scope) => {
    if (!visit) return;
    if (scope === "template") {
      setTemplateHidden((m) => ({ ...m, [visit.visitType]: [...new Set([...(m[visit.visitType] || []), title])] }));
      setToast(tx("{0} se u šablony {1} už nebude zobrazovat", title, visit.visitType));
    } else {
      setHiddenSections((m) => ({ ...m, [visit.id]: [...new Set([...(m[visit.id] || []), title])] }));
      setToast(tx("{0} je v této zprávě skrytá", title));
    }
  };
  const showSection = (title) => {
    if (!visit) return;
    setHiddenSections((m) => ({ ...m, [visit.id]: (m[visit.id] || []).filter((t) => t !== title) }));
    setTemplateHidden((m) => ({ ...m, [visit.visitType]: (m[visit.visitType] || []).filter((t) => t !== title) }));
  };
  const setIntegration = (id, on) => {
    setIntegrations((i) => ({ ...i, [id]: on }));
    if (!on && exportTarget === id) setExportTarget("copy");
  };
  const onbDone = (micGranted ? 1 : 0) + (hasReport ? 1 : 0) + (nisConnected ? 1 : 0) + (templatesSeen ? 1 : 0);
  const loadMode = (mode) => {
    draftRef.current = null;
    setDraftDirty(false);
    setRenderDraft(null);
    const c = newConcept(teamId);
    setVisits(mode === "fresh" ? [c] : [c, ...seedVisits()]);
    setSelectedId(c.id);
    setIntegrations({ medevio: true, smartmedix: false });
    setOnbHidden(false);
    setOnbCollapsed(false);
    setTour(null);
    setMicGranted(mode === "seed");
    setMicDenied(false);
    setMicPrompt(false);
    setMicAlert(false);
    setSpecialty(null);
    setOnboarding(mode === "fresh" ? "welcome" : null);
    setTemplatesSeen(false);
    setDetailId(null);
    setListVersionId(null);
    setSourceQuery(null);
    setEditing(false);
    setChangeInfo(null);
    setDictText("");
    setDictScope(null);
    setInputsMode(false);
    setRailSection("visits");
    setDataMode(mode);
    setAccountMenu(false);
    setToast(mode === "fresh" ? tx("Načten čistý účet") : tx("Načten účet s historií"));
  };
  const finishOnboarding = () => {
    if (onboarding === "tour") setTourPending(true);
    setOnboarding(null);
    setMicPrompt(false);
  };
  const continueFromWelcome = () => {
    const sp = SPECIALTIES.find((x) => x.name === specialty);
    if (sp && visit?.isDraft) patchVisit(visit.id, (v) => ({ ...v, visitType: sp.template }));
    setOnboarding("mic");
  };
  const allowMic = () => {
    setMicGranted(true);
    setMicDenied(false);
    setMicPrompt(false);
    setMicAlert(false);
    if (onboarding) setOnboarding("tour");
    else setToast(tx("Mikrofon povolen"));
  };
  const startTour = () => {
    setOnboarding(null);
    setMicPrompt(false);
    setHelpOpen(false);
    setRailSection("visits");
    setOnbHidden(false);
    setTourPending(false);
    tourDir.current = 1;
    setTour(0);
  };
  const endTour = (finished) => {
    setTour(null);
    setTourPending(!finished);
    if (finished) setOnboarding("done");
  };
  const tourGo = (i) => {
    tourDir.current = i > tour ? 1 : -1;
    setTour(i);
  };
  const tourConcept = () => {
    const empty = visits.find((v) => v.isDraft && v.versions.length === 0);
    if (empty) switchTo(empty.id);
    else openDraft();
  };
  const tourSteps = [
    {
      target: [".rail", ".mobile-topbar"],
      title: tx("Hlavní nabídka"),
      content: tx("Návštěvy, Šablony a Integrace. Nastavení a účet najdete pod svými iniciálami."),
      placement: "right",
      prepare: tourConcept,
    },
    {
      target: [".listpanel"],
      title: tx("Seznam návštěv"),
      content: tx("Všechno, co v Auris vznikne, je tady: nejnovější nahoře, rozpracované se štítkem Koncept. Vaše první návštěva už je založená, za chvíli ji společně dokončíme."),
      placement: "right",
    },
    {
      target: [".dock .composer"],
      title: tx("Ovládací lišta"),
      content: tx("Hlavní akce jsou vždy na této liště a mění se podle fáze návštěvy. Dokud zpráva neexistuje, vyberete tady šablonu a přidáte vstupy: nahrávku, poznámku nebo přílohu. Šablonu Ambulantní zpráva teď necháme."),
      placement: "top",
    },
    {
      target: [".dock .composer .input-btn--audio", ".dock .composer .mrow-pill--record"],
      title: tx("Začněte nahrávat"),
      content: tx("Nahrávka je nejčastější vstup. Klikněte na Nahrát (v liště nebo tady), nahrávání začne hned."),
      placement: "top",
      advanceOn: ".input-btn--audio, .mrow-pill--record",
      action: { label: tx("Nahrát"), Icon: Mic, className: "input-btn input-btn--audio" },
    },
    {
      target: [".rec-overlay-timer", ".dock .composer .recording-row"],
      title: tx("Nahrávání běží"),
      content: tx("Přečtěte nahlas ukázkový rozhovor, aby měla zpráva z čeho vzniknout. Až dočtete, pokračujte."),
      placement: "top",
      script: true,
      next: tx("Hotovo"),
    },
    {
      target: [".rec-overlay .rec-big.btn-dark", ".dock .composer .recording-row .btn-dark"],
      title: tx("Ukončit a vygenerovat"),
      content: tx("Klikněte na Ukončit a vygenerovat, zpráva vznikne hned. Obyčejné Ukončit nahrávku jen uloží; hodí se, když chcete před generováním přidat další vstupy."),
      placement: "top",
      advanceOn: ".recording-row .btn-dark, .rec-overlay .rec-big.btn-dark",
      action: { label: tx("Ukončit a vygenerovat"), Icon: Sparkles, className: "btn-dark" },
    },
    {
      target: [".dock .composer"],
      ready: [".dock .composer .btn-tint--edit", ".dock .composer .mrow-pill--action"],
      timeout: 8000,
      title: tx("Zpráva je hotová"),
      content: tx("Lišta se změnila podle fáze návštěvy: hlavní akce jsou teď Upravit s AI a Kopírovat. Šipka u tlačítka nabídne další cíle: ambulantní systém, PDF, e-mail nebo tisk. Návštěva dostala jméno sama podle obsahu."),
      placement: "top",
    },
    {
      target: [".dock .composer .composer-left", ".dock .composer"],
      title: tx("Šablonu a vstupy jde měnit i potom"),
      content: tx("I u hotové zprávy můžete změnit šablonu nebo přidat další vstup. Zpráva se přegeneruje a starší verze zůstane pod ní."),
      placement: "top",
    },
    {
      target: [".onb-card"],
      title: tx("Začínáme"),
      content: tx("Tady vidíte, co zbývá nastavit. Kartu můžete sbalit nebo skrýt a kdykoli ji vrátit z nápovědy, kde průvodce spustíte znovu."),
      placement: "right",
    },
  ];
  const blockMic = () => {
    setMicDenied(true);
    setMicPrompt(false);
  };

  const micAlertCard = (
    <div className="mic-alert" role="alert">
      <span className="mic-alert-ic">
        <Mic size={16} />
      </span>
      <div className="mic-alert-txt">
        <strong>{tx("Mikrofon je zablokovaný.")}</strong>{" "}{tx("Povolte ho v nastavení prohlížeče (ikona zámku vedle adresy) a zkuste to znovu.")}</div>
      <div className="mic-alert-actions">
        <button className="btn-dark" onClick={() => setMicPrompt(true)}>{tx("Zkusit znovu")}</button>
        <button className="circle-btn circle-btn--ghost mic-alert-close" onClick={() => setMicAlert(false)} aria-label={tx("Zavřít")}>
          <X size={16} />
        </button>
      </div>
    </div>
  );

  /* --- rozložení --------------------------------------------------- */
  const conceptHero = visit && visit.isDraft && (
    <div className={`concept-hero ${nudge ? "concept-hero--nudge" : ""}`} key={nudge}>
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
          title={tx("Kliknutím pojmenujete návštěvu")}
          onClick={() => {
            setRenameVal(visit.name);
            setRenaming(true);
          }}
        >
          {visit.name}
        </h1>
      )}
      <span className="concept-hero-sub">{tx("Kliknutím pojmenujete návštěvu")}</span>
      <TeamChip team={teamById(visit.teamId)} onSelect={moveDraftTo} />
    </div>
  );

  const docked = !!visit; /* v4: composer je vždy ukotvený dole, i u konceptu */
  /* v6: prázdný nepřejmenovaný koncept se maže sám při odchodu, „Smazat koncept" má smysl až po změně */
  const conceptTouched =
    !!visit && visit.isDraft && (visit.name !== tx("Nová návštěva") || visit.inputs.length > 0);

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
  const panelData = copyPanelOpen
    ? { type: "copy" }
    : nisPanelId
    ? { type: "nis", id: nisPanelId }
    : detailInput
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
  const openInputs = () => {
    setDetailId(null);
    setListVersionId(null);
    setSourceQuery(null);
    setNoteOpen(false);
    setInputsMode(true);
  };
  const closeInputs = () => setInputsMode(false);
  useEffect(() => {
    if (!inputsMode) return;
    const onKey = (e) => {
      if (e.key === "Escape" && !recording && !noteOpen) setInputsMode(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inputsMode, recording, noteOpen]);
  const toggleList = (verId) => {
    /* v6: živý seznam vstupů už nežije v bočním panelu, ale v kartě nad composerem */
    if (verId === "live") {
      if (inputsMode) closeInputs();
      else openInputs();
      return;
    }
    setDetailId(null);
    setSourceQuery(null);
    setListVersionId((l) => (l === verId ? null : verId));
  };
  const closePanel = () => {
    setCopyPanelOpen(false);
    setNisPanelId(null);
    setDetailId(null);
    setListVersionId(null);
    setSourceQuery(null);
  };
  const openNisPanel = (id) => {
    closePanel();
    setNisPanelId(id);
  };
  const connectNis = (id) => {
    const target = NIS_TARGETS.find((o) => o.id === id);
    setIntegration(id, true);
    setExportTarget(id);
    setToast(tx("{0} byl připojen a je výchozím cílem exportu", target.name));
    closePanel();
  };
  const openCopyFormat = () => {
    closePanel();
    setCopyPanelOpen(true);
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

  const composerMode = editing ? "edit" : manualEdit && draftDirty && visit?.versions?.length ? "manual" : recording ? "recording" : noteOpen ? "note" : "default";
  const inputCfg = (visit && templateInputs[visit.visitType]) || DEFAULT_INPUTS;
  const addInput = { audio: startRecording, note: () => setNoteOpen(true), file: handleAddFile };

  const inputCtas = !!visit && (visit.versions.length === 0 || inputsMode) && !generating;

  const exportMenu = (extra) => (
    <>
      <div className="backdrop" onClick={() => setExportMenuOpen(false)} />
      <div className="popover popover--up popover--export">
        {extra}
        <div className="exp-head">{tx("Provede se hned a zůstane jako výchozí")}</div>
                  <button
                    className="popover-item exp-item"
                    onClick={() => {
                      setExportTarget("copy");
                      setExportMenuOpen(false);
                      performExport("copy");
                    }}
                  >
                    <Copy size={16} />{" "}{tx("Kopírovat")}{exportTarget === "copy" && (
                      <span className="exp-current">
                        <Check size={14} />{" "}{tx("výchozí")}</span>
                    )}
                  </button>
                  {NIS_TARGETS.map((o) =>
                    integrations[o.id] ? (
                      <button
                        key={o.id}
                        className="popover-item exp-item"
                        onClick={() => {
                          setExportTarget(o.id);
                          setExportMenuOpen(false);
                          performExport(o.id);
                        }}
                      >
                        <o.Icon size={16} /> {o.label}
                        {exportTarget === o.id && (
                      <span className="exp-current">
                        <Check size={14} />{" "}{tx("výchozí")}</span>
                    )}
                      </button>
                    ) : (
                      <button
                        key={o.id}
                        className="popover-item exp-item exp-item--connect"
                        onClick={() => {
                          setExportMenuOpen(false);
                          openNisPanel(o.id);
                        }}
                      >
                        <o.Icon size={16} /> {o.label}
                        <span className="exp-caption">{o.name}{" "}{tx("není propojen · Připojit")}</span>
                      </button>
                    )
                  )}
                  <button
                    className="popover-item exp-item"
                    onClick={() => {
                      setExportTarget("pdf");
                      setExportMenuOpen(false);
                      performExport("pdf");
                    }}
                  >
                    <Download size={16} />{" "}{tx("Export do PDF")}{exportTarget === "pdf" && (
                      <span className="exp-current">
                        <Check size={14} />{" "}{tx("výchozí")}</span>
                    )}
                  </button>
                  {[
                    { id: "email", label: tx("Poslat e-mailem"), ic: <Mail size={16} /> },
                    { id: "print", label: tx("Vytisknout"), ic: <Printer size={16} /> },
                  ].map((o) => (
                    <button
                      key={o.id}
                      className="popover-item exp-item"
                      onClick={() => {
                        setExportTarget(o.id);
                        setExportMenuOpen(false);
                        performExport(o.id);
                      }}
                    >
                      {o.ic} {o.label}
                      {exportTarget === o.id && (
                      <span className="exp-current">
                        <Check size={14} />{" "}{tx("výchozí")}</span>
                    )}
                    </button>
                  ))}
        <div className="popover-div" />
        <button
          className="popover-item"
          onClick={() => {
            setExportMenuOpen(false);
            openCopyFormat();
          }}
        >
          <Copy size={16} />{" "}{tx("Nastavit formát kopírování")}</button>
        <button
          className="popover-item"
          onClick={() => {
            setExportMenuOpen(false);
            openIntegrations();
          }}
        >
          <Plug size={16} />{" "}{tx("Nastavit integrace")}</button>
      </div>
    </>
  );

  const composerCore =
    composerMode === "manual" ? (
      <div className="prompt-bar manual-bar" onMouseDown={(e) => e.preventDefault()}>
        <span className="manual-bar-label">
          <Pencil size={15} />
          {tx("Upravujete zprávu")}
          {draftDirty && <span className="unsaved-badge">{tx("Neuloženo")}</span>}
        </span>
        <span className="manual-bar-hint">{tx("Kliknutím mimo zprávu se změny uloží, Esc je zahodí")}</span>
        <button className="btn-outline" onClick={cancelManualEdit}>{tx("Zrušit")}</button>
        <button className="btn-dark" onClick={saveManualEdit}>
          <Check size={14} />{" "}{tx("Uložit změny")}</button>
      </div>
    ) : composerMode === "edit" ? (
      <div className="prompt-bar">
        <div className={`dictate-field dictate-field--wide ${dictState === "recording" ? "dictate-field--on" : ""}`}>
          {dictScope && (
            <span className="scope-chip">
              {dictScope}
              <button onClick={() => setDictScope(null)} aria-label={tx("Upravovat celou zprávu")}>
                <X size={12} />
              </button>
            </span>
          )}
          {dictState === "idle" && (
            <Tip text={tx("Diktovat pokyn")}>
              <button className="dict-mic" onClick={startDictRec} aria-label={tx("Diktovat pokyn")}>
                <Mic size={15} />
              </button>
            </Tip>
          )}
          <input
            autoFocus
            value={dictText}
            placeholder={tx("Instrukce pro úpravy.")}
            onChange={(e) => setDictText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") applyInstruction();
              if (e.key === "Escape") tryCancelEdit();
            }}
          />
        </div>
        <button className="btn-outline" onClick={tryCancelEdit}>{tx("Zrušit")}</button>
        <button className="btn-dark" disabled={!dictText.trim()} onClick={applyInstruction}>{tx("Upravit")}</button>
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
          cfg={inputCfg}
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
    ) : docked && (isMobile || narrowComposer) ? (
      <div className="mrow">
        {inputCtas ? (
          <>
            <TypeSelect selected={visit.visitType} onSelect={selectType} onManage={openTemplates} types={activeTypes} />
            <span className="mrow-spacer" />
            <span className="mrow-menu">
              <button
                className="mrow-btn"
                aria-label={tx("Přidat jiný vstup")}
                aria-expanded={exportMenuOpen}
                onClick={() => setExportMenuOpen((o) => !o)}
              >
                <Plus size={22} />
              </button>
              {exportMenuOpen && (
                <>
                  <div className="backdrop" onClick={() => setExportMenuOpen(false)} />
                  <div className="popover popover--up">
                    {orderedKinds(inputCfg)
                      .filter((k) => k !== inputCfg.primary)
                      .map((k) => {
                        const K = INPUT_KINDS[k];
                        return inputCfg.supported.includes(k) ? (
                          <button
                            key={k}
                            className="popover-item"
                            onClick={() => {
                              setExportMenuOpen(false);
                              addInput[k]();
                            }}
                          >
                            <K.Icon size={16} className={`ic-${k}`} /> {K.label}
                          </button>
                        ) : (
                          <div key={k} className="popover-item popover-item--disabled">
                            <K.Icon size={16} /> {K.label}
                            <span className="exp-caption">{unsupportedHint(visit.visitType, k)}</span>
                          </div>
                        );
                      })}
                  </div>
                </>
              )}
            </span>
            {(() => {
              const K = INPUT_KINDS[inputCfg.primary];
              const Ic = K.MobileIcon || K.Icon;
              return (
                <button
                  className={`mrow-pill ${inputCfg.primary === "audio" ? "mrow-pill--record" : "mrow-pill--primary"}`}
                  onClick={addInput[inputCfg.primary]}
                >
                  <Ic size={20} className={`ic-${inputCfg.primary}`} /> <span>{K.mobileAction || K.action}</span>
                </button>
              );
            })()}
          </>
        ) : (
          <>
            <span className="mrow-menu">
              <button
                className={`mrow-btn ${inputsDirty ? "mrow-btn--dirty" : ""}`}
                aria-label={tx("Další možnosti")}
                aria-expanded={moreOpen}
                disabled={generating}
                onClick={() => setMoreOpen((o) => !o)}
              >
                <MoreHorizontal size={22} />
              </button>
              {moreOpen && (
                <>
                  <div className="backdrop" onClick={() => setMoreOpen(false)} />
                  <div className="popover popover--up">
                    <button
                      className={`popover-item ${inputsDirty ? "popover-item--dirty" : ""}`}
                      onClick={() => {
                        setMoreOpen(false);
                        toggleList("live");
                      }}
                    >
                      {inputsDirty ? (
                        <>
                          <span className="dirty-dot" aria-hidden="true" />{" "}{tx("Vstupy upraveny")}</>
                      ) : (
                        <>
                          <Plus size={16} />{" "}{tx("Přidat vstup")}</>
                      )}
                    </button>
                    <button
                      className="popover-item"
                      onClick={() => {
                        setMoreOpen(false);
                        setTplOpen(true);
                      }}
                    >
                      <LayoutTemplate size={16} />{" "}{tx("Změnit šablonu")}</button>
                  </div>
                </>
              )}
              <TypeSelect
                selected={visit.visitType}
                onSelect={selectType}
                onManage={openTemplates}
                types={activeTypes}
                trigger={false}
                open={tplOpen}
                onOpenChange={setTplOpen}
              />
            </span>
            <button className="mrow-pill mrow-pill--action mrow-pill--push" disabled={generating} onClick={() => startEdit()}>
              <PencilSparkles size={18} /> <span>{tx("Upravit s AI")}</span>
            </button>
            <span className="mrow-split">
              <button
                className="mrow-pill mrow-pill--dark mrow-split-main"
                disabled={generating}
                onClick={runExport}
                title={EXPORT_TARGETS[exportTarget].label}
              >
                <ExportIcon target={exportTarget} size={18} /> <span>{EXPORT_TARGETS[exportTarget].short}</span>
              </button>
              <button
                className="mrow-caret"
                disabled={generating}
                onClick={() => setExportMenuOpen((o) => !o)}
                aria-label={tx("Další možnosti exportu")}
                aria-expanded={exportMenuOpen}
              >
                <ChevronDown size={18} />
              </button>
              {exportMenuOpen && exportMenu()}
            </span>
          </>
        )}
      </div>
    ) : docked ? (
      <>
        <div
          className={`composer-bottom composer-bottom--v3 ${
            inputCtas ? "composer-bottom--concept" : ""
          }`}
        >
          <span className="composer-left">
            <TypeSelect selected={visit.visitType} onSelect={selectType} onManage={openTemplates} types={activeTypes} />
            {!inputCtas && (
              <button
                className={`btn-ghost ${inputsDirty ? "btn-ghost--dirty" : ""}`}
                onClick={() => toggleList("live")}
              >
                {inputsDirty ? (
                  <>
                    <span className="dirty-dot" aria-hidden="true" />{" "}{tx("Vstupy upraveny")}</>
                ) : (
                  <>
                    <Plus size={16} />{" "}{tx("Přidat vstup")}</>
                )}
              </button>
            )}
          </span>

          <span className="bottom-spacer" />

          {inputCtas && (
            <ComposerActions cfg={inputCfg} type={visit.visitType} onAdd={addInput} />
          )}

          {!inputCtas && (
            <>
          <button className="btn-tint btn-tint--edit" disabled={generating} onClick={() => startEdit()}>
            <PencilSparkles size={15} />{" "}{tx("Upravit s AI")}</button>
          <span className="split-wrap">
            <button className="btn-dark split-main" disabled={generating} onClick={runExport}>
              {exportTarget === "copy" ? (
                <Copy size={15} />
              ) : exportTarget === "medevio" ? (
                <Link size={15} />
              ) : exportTarget === "smartmedix" ? (
                <Plug size={15} />
              ) : exportTarget === "email" ? (
                <Mail size={15} />
              ) : exportTarget === "print" ? (
                <Printer size={15} />
              ) : (
                <Download size={15} />
              )}{" "}
              {EXPORT_TARGETS[exportTarget].label}
            </button>
            <button
              className="btn-dark split-caret"
              disabled={generating}
              onClick={() => setExportMenuOpen((o) => !o)}
              aria-label={tx("Další možnosti exportu")}
              aria-expanded={exportMenuOpen}
            >
              <ChevronDown size={15} />
            </button>
            {exportMenuOpen && exportMenu()}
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
          <span className="chips-label">{tx("Vstupy pro zprávu:")}</span>
          <ComposerActions fill cfg={inputCfg} type={visit?.visitType} onAdd={addInput} />
        </div>
      </>
    );

  const generateBtn = canGenerate && !generating && composerMode === "default" && (
    <button className="btn-dark" disabled={generating} onClick={generate}>
      <Sparkles size={16} />{" "}
      {visit.versions.length > 0 ? tx("Přegenerovat zprávu") : tx("Vygenerovat zprávu")}
    </button>
  );

  const pillsBar = pillsRow && (
    <div className="pills-bar">
      {pillsRow}
      {visit && visit.versions.length === 0 && generateBtn}
    </div>
  );

  /* v4: vstupy konceptu žijí v obsahové ploše, ne v composeru
     v6: stejná karta slouží i vygenerované návštěvě v režimu práce se vstupy */
  const inputsCard = visit && ((visit.isDraft && visit.inputs.length > 0) || inputsMode) && (
    <div className="cinputs-card">
      <div className="cinputs-head">
        {visit.isDraft ? tx("Vstupy konceptu") : tx("Vstupy návštěvy")}{" "}
        <span className="cinputs-count">{visit.inputs.length}</span>
        {visit.isDraft ? (
          <button
            className="act-btn act-btn--danger cinputs-clear"
            onClick={() => setConfirmClear(true)}
          >
            <Trash2 size={14} />{" "}{tx("Zahodit vstupy")}</button>
        ) : (
          <button
            className="circle-btn circle-btn--ghost cinputs-close"
            onClick={closeInputs}
            aria-label={tx("Zavřít vstupy")}
          >
            <X size={16} />
          </button>
        )}
      </div>
      {visit.inputs.length === 0 && (
        <p className="cinputs-empty">{tx("Zatím žádné vstupy. Nahrajte rozhovor, přidejte poznámku nebo přílohu.")}</p>
      )}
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
            ? tx("Nahrávka · {0} · Přepis", fmtDur(inp.duration))
            : inp.kind === "note"
            ? inp.text || tx("Poznámka")
            : tx("Příloha");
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
              <span className="cinputs-name">{inp.kind === "note" ? tx("Poznámka") : inp.label}</span>
              <span className="cinputs-sub">{sub}</span>
            </span>
            <button
              className="ilist-del cinputs-del"
              aria-label={tx("Smazat {0}", inp.label)}
              onClick={(e) => {
                e.stopPropagation();
                askRemoveInput(inp.id);
              }}
            >
              <Trash2 size={15} />
            </button>
            <ChevronRight size={15} className="cinputs-chev" />
          </div>
        );
      })}
      {generateBtn && (
        <div className="cinputs-footer">
          {!visit.isDraft && inputsDirty && (
            <span className="cinputs-hint">{tx("Vstupy se od poslední verze změnily.")}</span>
          )}
          {generateBtn}
        </div>
      )}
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
            title={tx("Kliknutím přejmenujete")}
            onClick={() => {
              setRenameVal(visit.name);
              setRenaming(true);
            }}
          >
            {visit.name}
          </h1>
        )}
        <span className="visit-header-time">
          {visit.isDraft ? tx("Návštěva se založí vygenerováním první zprávy") : visit.time}
          {!visit.isDraft && visit.reason && visit.name.toLowerCase() !== visit.reason && ` · ${visit.reason}`}
          {!visit.isDraft && !teamById(visit.teamId).personal && ` · ${teamById(visit.teamId).name}`}
          {!visit.isDraft && visit.author && ` · ${visit.author}`}
          {!visit.isDraft && <VisitStatus visit={visit} />}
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
            aria-label={tx("Možnosti návštěvy")}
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
                  <PencilSparkles size={14} />{" "}{tx("Upravit s AI")}</button>
                <button
                  className="popover-item"
                  onClick={() => {
                    setVisitMenuOpen(false);
                    toggleList("live");
                  }}
                >
                  <Plus size={14} />{" "}{tx("Přidat vstupy")}</button>
                {visit.versions.length > 1 && (
                  <button
                    className={`popover-item ${generating ? "popover-item--disabled" : ""}`}
                    onClick={generating ? undefined : () => { setVisitMenuOpen(false); openHistory(); }}
                  >
                    <History size={14} />{" "}{tx("Historie verzí")}
                    <span className="hist-menu-count">{visit.versions.length}</span>
                  </button>
                )}
                <div className="popover-div" />
                <button
                  className={`popover-item ${generating ? "popover-item--disabled" : ""}`}
                  onClick={generating ? undefined : () => { setVisitMenuOpen(false); performExport("copy"); }}
                >
                  <Copy size={14} />{" "}{tx("Kopírovat")}</button>
                {NIS_TARGETS.map((o) =>
                  integrations[o.id] ? (
                    <button
                      key={o.id}
                      className={`popover-item ${generating ? "popover-item--disabled" : ""}`}
                      onClick={generating ? undefined : () => { setVisitMenuOpen(false); performExport(o.id); }}
                    >
                      <o.Icon size={14} /> {o.label}
                    </button>
                  ) : (
                    <button
                      key={o.id}
                      className="popover-item"
                      onClick={() => { setVisitMenuOpen(false); openNisPanel(o.id); }}
                    >
                      <o.Icon size={14} /> {o.label}
                      <span className="exp-caption">{o.name}{" "}{tx("není propojen · Připojit")}</span>
                    </button>
                  )
                )}
                {[
                  { id: "pdf", label: tx("Export do PDF"), ic: <Download size={14} /> },
                  { id: "email", label: tx("Poslat e-mailem"), ic: <Mail size={14} /> },
                  { id: "print", label: tx("Vytisknout"), ic: <Printer size={14} /> },
                ].map((o) => (
                  <button
                    key={o.id}
                    className={`popover-item ${generating ? "popover-item--disabled" : ""}`}
                    onClick={generating ? undefined : () => { setVisitMenuOpen(false); performExport(o.id); }}
                  >
                    {o.ic} {o.label}
                  </button>
                ))}
                <button
                  className="popover-item"
                  onClick={() => { setVisitMenuOpen(false); openIntegrations(); }}
                >
                  <Plug size={14} />{" "}{tx("Nastavit integrace")}</button>
                <div className="popover-div" />
                <button
                  className="popover-item"
                  onClick={() => {
                    setVisitMenuOpen(false);
                    setRenameVal(visit.name);
                    setRenaming(true);
                  }}
                >
                  <TextCursor size={14} />{" "}{tx("Přejmenovat")}</button>
                <div className="popover-div" />
                <button className="popover-item popover-item--danger" onClick={deleteVisit}>
                  <Trash2 size={14} />{" "}{tx("Smazat návštěvu")}</button>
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
        <button className="rail-btn" onClick={() => { commitRef.current(); setRailSection("visits"); }}>
          <span className={`rail-ic ${railSection === "visits" ? "rail-ic--active" : ""}`}>
            <ClipboardList size={20} />
          </span>{tx("Návštěvy")}</button>
        <button className="rail-btn" onClick={openTemplates}>
          <span className={`rail-ic ${railSection === "templates" ? "rail-ic--active" : ""}`}>
            <LayoutTemplate size={20} />
          </span>{tx("Šablony")}</button>
        <button className="rail-btn" onClick={() => openIntegrations()}>
          <span className={`rail-ic ${railSection === "integrations" ? "rail-ic--active" : ""}`}>
            <Plug size={20} />
          </span>{tx("Integrace")}</button>
        {/* v3: Licence jen v době trialu (mock: skryto) */}
        <div className="rail-spacer" />
        <div className="help-wrap">
          <Tip text={tx("Nápověda")}>
            <button className="rail-btn rail-btn--quiet" aria-label={tx("Nápověda")} aria-expanded={helpOpen} onClick={() => setHelpOpen((o) => !o)}>
              <HelpCircle size={20} />
              {tourPending && <span className="dirty-dot" aria-hidden="true" />}
            </button>
          </Tip>
          {helpOpen && (
            <>
              <div className="backdrop" onClick={() => setHelpOpen(false)} />
              <div className="popover popover--up help-menu" role="menu">
                <button
                  className="popover-item"
                  onClick={() => {
                    setOnbHidden(false);
                    setOnbCollapsed(false);
                    setHelpOpen(false);
                    setRailSection("visits");
                  }}
                >
                  <ClipboardCheck size={16} />{" "}{tx("Začínáme (")}{onbDone} / 4)
                </button>
                <button className="popover-item" onClick={startTour}>
                  <Play size={16} />{" "}{tx("Spustit průvodce znovu")}{tourPending && <span className="dirty-dot" aria-hidden="true" />}
                </button>
                <div className="popover-div" />
                <button className="popover-item" onClick={() => { setHelpOpen(false); setToast(tx("Nápověda bude dostupná po testování")); }}>
                  <HelpCircle size={16} />{" "}{tx("Nápověda a návody")}</button>
              </div>
            </>
          )}
        </div>
        <Tip text={tx("Kontaktujte nás")}>
          <button className="rail-btn rail-btn--quiet" aria-label={tx("Kontaktujte nás")}>
            <Mail size={20} />
          </button>
        </Tip>
        <div className="account-wrap">
          <button className="rail-avatar" title="Ondřej Regál" aria-label={tx("Účet")} onClick={() => setAccountMenu((o) => !o)}>
            OR
          </button>
          {accountMenu && (
            <>
              <div className="backdrop" onClick={() => setAccountMenu(false)} />
              <div className="popover popover--up account-menu" role="menu">
                <div className="account-menu-head">MUDr. Ondřej Regál</div>
                <div className="account-menu-label">{tx("Testovací data")}</div>
                <button className="popover-item" role="menuitemradio" aria-checked={dataMode === "seed"} onClick={() => loadMode("seed")}>
                  {dataMode === "seed" ? <Check size={14} /> : <span className="account-menu-gap" />}{" "}{tx("Účet s historií")}</button>
                <button className="popover-item" role="menuitemradio" aria-checked={dataMode === "fresh"} onClick={() => loadMode("fresh")}>
                  {dataMode === "fresh" ? <Check size={14} /> : <span className="account-menu-gap" />}{" "}{tx("Čistý účet (onboarding)")}</button>
                <div className="popover-div" />
                <div className="account-menu-label">{tx("Vzhled")}</div>
                {[
                  ["system", tx("Podle systému")],
                  ["light", tx("Světlý")],
                  ["dark", tx("Tmavý")],
                ].map(([k, label]) => (
                  <button key={k} className="popover-item" role="menuitemradio" aria-checked={themePref === k} onClick={() => setThemePref(k)}>
                    {themePref === k ? <Check size={14} /> : <span className="account-menu-gap" />} {label}
                  </button>
                ))}
                <div className="popover-div" />
                <div className="account-menu-label">{tx("Jazyk")}</div>
                {[
                  ["cs", "Čeština"],
                  ["en", "English"],
                ].map(([k, label]) => (
                  <button key={k} className="popover-item" role="menuitemradio" aria-checked={LANG === k} onClick={() => setLang(k)} lang={k}>
                    {LANG === k ? <Check size={14} /> : <span className="account-menu-gap" />} {label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </nav>

      {/* --- panel se seznamem --------------------------------------- */}
      {isMobile && (
        <header className="mobile-topbar">
          <button className="topbar-logo" onClick={openDraft} aria-label={tx("Nová návštěva")}>
            <LogoMark size={26} />
          </button>
          <span className="topbar-actions">
            <button className="topbar-btn topbar-btn--new" onClick={openDraft}>
              <Plus size={18} />{" "}{tx("Nová návštěva")}</button>
            <button className="topbar-btn" onClick={() => setMobileListOpen(true)}>
              <Menu size={18} />{" "}{tx("Návštěvy")}</button>
          </span>
        </header>
      )}

      {railSection === "integrations" && (
        <IntegrationsSection
          initialOpen={integrationsOpen}
          copyFormat={copyFormat}
          onCopyFormatChange={setCopyFormat}
          integrations={integrations}
          onToggle={setIntegration}
          setToast={setToast}
        />
      )}

      {railSection === "templates" && (
        <TemplatesSection
          templateRules={templateRules}
          templateInputs={templateInputs}
          onInputsChange={(t, cfg) => setTemplateInputs((m) => ({ ...m, [t]: cfg }))}
          activeTemplates={activeTemplates}
          onActiveChange={(t, val) => {
            setActiveTemplates((m) => ({ ...m, [t]: val }));
            setToast(val ? tx("Šablona {0} aktivována", t) : tx("Šablona {0} vypnuta, v nabídce u návštěvy se nezobrazí", t));
          }}
          onUse={useTemplate}
          setToast={setToast}
        />
      )}

      {railSection === "visits" && (
      <>
      <aside className="listpanel">
        <TeamSwitch team={team} onSelect={switchTeam} />
        <button className="btn-new" onClick={openDraft}>
          <Plus size={17} />{" "}{tx("Nová návštěva")}</button>
        <div className="search">
          <Search size={15} />
          <input
            placeholder={tx("Hledat návštěvu…")}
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
          {[tx("Dnes"), tx("Včera"), tx("Starší")].map(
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
                        <span className="visit-name">
                          {v.name}
                          {v.reason && v.name.toLowerCase() !== v.reason && <span className="visit-reason"> · {v.reason}</span>}
                        </span>
                        <span className="visit-meta">
                          <span className="visit-time">
                            {v.time.replace(tx("Dnes · "), "").replace(tx("Včera · "), "")}
                          </span>
                          <span className="visit-meta-dot">·</span>
                          <span className="visit-meta-type">
                            <TypeIcon type={v.visitType} size={13} /> {v.visitType}
                          </span>
                          {v.author && (
                            <>
                              <span className="visit-meta-dot">·</span>
                              <span className="visit-author">{v.author}</span>
                            </>
                          )}
                          <VisitStatus visit={v} />
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              )
          )}
          {filtered.length === 0 && (
            <div className="list-empty">{tx("Žádná návštěva neodpovídá hledání.")}</div>
          )}
        </div>

        {!onbHidden && (
          <div className={`onb-card nested ${onbCollapsed ? "onb-card--collapsed" : ""}`}>
            <button
              className="onb-head"
              onClick={() => setOnbCollapsed((c) => !c)}
              aria-expanded={!onbCollapsed}
              aria-label={onbCollapsed ? tx("Rozbalit Začínáme") : tx("Sbalit Začínáme")}
            >
              <span>{onbDone === 4 ? tx("Vše nastaveno") : tx("Začínáme")}</span>
              <span className="onb-count">
                {onbDone} / 4 {onbCollapsed ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </span>
            </button>
            <div className="onb-bar">
              <div className="onb-bar-fill" style={{ width: `${(onbDone / 4) * 100}%` }} />
            </div>
            {!onbCollapsed && (
            <ul className="onb-list">
              {[
                { done: micGranted, label: tx("Povolit mikrofon"), Icon: Mic, go: () => setMicPrompt(true) },
                { done: hasReport, label: tx("První vygenerovaná zpráva"), Icon: Sparkles, go: openDraft },
                { done: nisConnected, label: tx("Propojit ambulantní systém"), Icon: Plug, go: () => openIntegrations() },
                { done: templatesSeen, label: tx("Vyzkoušet vlastní šablonu"), Icon: LayoutTemplate, go: openTemplates },
              ].map((step) => (
                <li className={step.done ? "onb-done" : ""} key={step.label}>
                  {step.done ? (
                    <>
                      <Check size={13} /> {step.label}
                    </>
                  ) : (
                    <button className="onb-step-btn" onClick={step.go}>
                      <step.Icon size={13} /> {step.label}
                    </button>
                  )}
                </li>
              ))}
            </ul>
            )}
            {!onbCollapsed && (
              <button className="onb-hide" onClick={() => setOnbHidden(true)}>{tx("Skrýt kartu")}</button>
            )}
          </div>
        )}
      </aside>

      {/* --- hlavní plocha ------------------------------------------- */}
      <main className="main">
        {!visit ? (
          <div className="center-wrap">
            <p className="empty-hint">{tx("Vyberte návštěvu, nebo založte novou.")}</p>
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
                        aria-label={tx("Možnosti konceptu")}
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
                              <TextCursor size={14} />{" "}{tx("Přejmenovat")}</button>
                            {visit.inputs.length > 0 && (
                              <button
                                className="popover-item"
                                onClick={() => {
                                  setVisitMenuOpen(false);
                                  setConfirmClear(true);
                                }}
                              >
                                <Trash2 size={14} />{" "}{tx("Zahodit vstupy")}</button>
                            )}
                            {conceptTouched && (
                              <>
                              <div className="popover-div" />
                              <button
                                className="popover-item popover-item--danger"
                                onClick={deleteVisit}
                              >
                                <Trash2 size={14} />{" "}{tx("Smazat koncept")}</button>
                              </>
                            )}
                          </div>
                        </>
                      )}
                    </span>
                  )}
                  {visit.isDraft && !generating ? conceptHero : headerEl}

                  {!generating && visit.versions.length === 0 && visit.inputs.length === 0 && (
                    <div className="empty-hint empty-hint--draft">
                      <p>{tx("Vyberte šablonu, zaznamenejte návštěvu nebo přidejte další vstupy a vygenerujte zprávu.")}</p>
                      <ArrowDown size={22} className="empty-hint-arrow" />
                    </div>
                  )}
                  {generating && <SkeletonReport visitType={visit.visitType} />}
                  {!generating && visit.versions[0] && (
                    <ReportCard
                      key={visit.versions[0].id}
                      version={visit.versions[0]}
                      onOpenAnnotations={(section) => setAnnotOpen({ visitId: visit.id, section: section || null })}
                      annotCount={(visit.versions[0].annotations || []).length}
                      history={visit.versions}
                      onSaveDraft={commitDraft}
                      onEditorFocus={() => setManualEdit(true)}
                      onEditorExit={exitManualEdit}
                      onEditorCancel={cancelManualEdit}
                      onAddFree={addFreeBlock}
                      focusFree={focusFree}
                      onFreeFocused={() => setFocusFree(null)}
                      saved={!!savedInfo && savedInfo.versionId === visit.versions[0].id}
                      onManageTemplates={openTemplates}
                      isNewest
                      editable
                      draftSections={renderDraft?.sections || null}
                      bodyKey={renderDraft?.key || 0}
                      draftDirty={draftDirty}
                      onDraftInput={onDraftInput}
                      onDraftCancel={discardDraft}
                      onFormatApply={applyDraftText}
                      onStartEdit={startEdit}
                      onToggleList={toggleList}
                      activeListId={inputsMode ? "live" : listVersionId}
                      onTextSelect={(t, r) => handleTextSelect(t, r, visit.versions[0].id)}
                      liveInputs={visit.inputs}
                      onSelectType={selectType}
                      templateTypes={activeTypes}
                      selectedType={visit.visitType}
                      onPickDrug={pickDrug}
                      onFillEdit={startEditFocused}
                      onSectionDictate={startSectionDictate}
                      onOpenSource={openSourceFor}
                      onOpenHistory={openHistory}
                      historyCount={visit.versions.length - 1}
                      hiddenTitles={hiddenTitles}
                      onHideSection={hideSection}
                      onShowSection={showSection}
                    />
                  )}
                  {!generating && visit.versions[0] && (
                    <>
                      <CodingCard key={`codes-${visit.id}`} version={visit.versions[0]} enabled={nisConnected} editing={draftDirty} />
                      <div className="report-card report-card--side">
                        <FeedbackCard
                          feedback={visit.versions[0].feedback}
                          onChange={(f) => setFeedback(visit.versions[0].id, f)}
                        />
                      </div>
                    </>
                  )}
                </div>
                {annotOpen && visit && annotOpen.visitId === visit.id && visit.versions[0] && !generating && (
                  <AnnotationWindow
                    visit={visit}
                    hiddenTitles={hiddenTitles}
                    initialSection={annotOpen.section}
                    onClose={() => setAnnotOpen(null)}
                    onSave={saveAnnotation}
                    onDelete={deleteAnnotation}
                    onRestore={(ver) => {
                      restoreVersion(ver);
                      setAnnotOpen(null);
                    }}
                    onCopied={(ver) => setToast(tx("Verze {0} byla zkopírována do schránky", ver.number))}
                  />
                )}
                <div className="dock" ref={dockRef}>
                {(micAlert || (micDenied && !micGranted && !!visit?.isDraft)) && micAlertCard}
                {!generating && inputsCard}
                {changeInfo && !editing && (
                  <div className="change-card" role="status">
                    <div className="change-card-row">
                      <span className="change-card-what">
                        <Check size={15} className="change-card-check" />
                        {changeInfo.changed.length ? tx("Upraveno: {0}", changeInfo.changed.join(", ")) : tx("Beze změny, zpráva už pokynu odpovídá")}
                      </span>
                      {changeInfo.undoable && (
                        <button className="btn-outline change-card-undo" onClick={undoChange}>
                          <Undo2 size={14} />{" "}{tx("Zpět")}</button>
                      )}
                      <button
                        className="circle-btn circle-btn--ghost change-card-close"
                        onClick={() => setChangeInfo(null)}
                        aria-label={tx("Zavřít")}
                      >
                        <X size={16} />
                      </button>
                    </div>
                    {changeInfo.diffs.map((d) => (
                      <p className="change-diff" key={d.title}>
                        <span className="change-diff-sec">{d.title}:</span> {d.before}
                        {d.removed && <del>{d.removed}</del>}
                        {d.added && (
                          <>
                            {" "}
                            <ins>{d.added}</ins>
                          </>
                        )}
                        {d.after && " " + d.after}
                      </p>
                    ))}
                    {changeInfo.rule && (
                      <div className="change-card-row">
                        <span className="change-card-q">{tx("Tuhle úpravu děláte u šablony")}{" "}{changeInfo.visitType}{" "}{tx("podruhé. Používat ji vždy?")}{" "}
                          <span className="change-card-rule">„{changeInfo.rule}"</span>
                        </span>
                        <span className="change-card-actions">
                          <button className="btn-outline" onClick={() => setChangeInfo(null)}>{tx("Jen zde")}</button>
                          <button className="btn-outline" onClick={keepRule}>{tx("Uložit do šablony")}</button>
                        </span>
                      </div>
                    )}
                  </div>
                )}
                {editing && dictState !== "idle" && (
                  <div className="dict-card" role="status">
                    <span className="dict-timer">{fmtDur(dictSeconds)}</span>
                    <span className="dict-wave" aria-hidden="true">
                      <Waveform bars={14} />
                    </span>
                    <span className="dict-card-hint">{tx("Řekněte, co má Auris změnit. Zastavením se úprava provede.")}</span>
                    <Tip text={tx("Zastavit a upravit")}>
                      <button className="dict-stop dict-card-stop" onClick={stopDictRec} aria-label={tx("Zastavit diktování a upravit")}>
                        <Square size={10} />
                      </button>
                    </Tip>
                  </div>
                )}
                <div className={`composer composer--docked composer--mode-${composerMode}`} ref={composerRef}>
                  <AnimatedHeight>
                    <div key={composerMode} className="fade-swap">
                      {composerCore}
                    </div>
                  </AnimatedHeight>
                </div>
                </div>
              </>
            ) : (
              <div className="center-wrap">
                <div className="center-stack">
                  {headerEl}
                  {(micAlert || (micDenied && !micGranted && !!visit?.isDraft)) && micAlertCard}
                  {inputsCard}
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
        {panelShown && panelShown.type === "copy" && (
          <CopyFormatPanel
            format={copyFormat}
            onChange={setCopyFormat}
            onSave={() => {
              setToast(tx("Nastavení kopírování bylo uloženo"));
              closePanel();
            }}
            onClose={closePanel}
          />
        )}
        {panelShown && panelShown.type === "nis" && panelShown.id === "medevio" && (
          <MedevioPanel
            connected={integrations.medevio}
            onSave={() => connectNis("medevio")}
            onDisconnect={() => {
              setIntegration("medevio", false);
              setToast(tx("Medevio bylo odpojeno"));
              closePanel();
            }}
            onClose={closePanel}
          />
        )}
        {panelShown && panelShown.type === "nis" && panelShown.id === "smartmedix" && (
          <SmartMedixPanel onSave={() => connectNis("smartmedix")} onClose={closePanel} setToast={setToast} />
        )}
        {panelShown && panelShown.type === "input" && (
          <InputDetailPanel
            input={panelShown.input}
            transcript={transcriptFor(visit?.visitType)}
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
            inputCfg={inputCfg}
            type={visit?.visitType}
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
      </>
      )}

      {isMobile && mobileListOpen && (
        <div className="mobile-list">
          <div className="mobile-list-head">
            <span>{tx("Návštěvy")}</span>
            <button
              className="circle-btn circle-btn--ghost"
              onClick={() => setMobileListOpen(false)}
              aria-label={tx("Zavřít seznam")}
            >
              <X size={20} />
            </button>
          </div>
          <TeamSwitch team={team} onSelect={switchTeam} />
          <div className="search">
            <Search size={15} />
            <input
              placeholder={tx("Hledat návštěvu…")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="visitlist">
            {[tx("Dnes"), tx("Včera"), tx("Starší")].map(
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
                          <span className="visit-name">
                          {v.name}
                          {v.reason && v.name.toLowerCase() !== v.reason && <span className="visit-reason"> · {v.reason}</span>}
                        </span>
                          <span className="visit-meta">
                            <span className="visit-time">
                              {v.time.replace(tx("Dnes · "), "").replace(tx("Včera · "), "")}
                            </span>
                            <span className="visit-meta-dot">·</span>
                            <span className="visit-meta-type">
                              <TypeIcon type={v.visitType} size={13} /> {v.visitType}
                            </span>
                            {v.author && (
                            <>
                              <span className="visit-meta-dot">·</span>
                              <span className="visit-author">{v.author}</span>
                            </>
                          )}
                          <VisitStatus visit={v} />
                          </span>
                        </span>
                      </button>
                    ))}
                  </div>
                )
            )}
          </div>
          <button className="btn-dark mobile-list-fab" onClick={openDraft}>
            <Plus size={18} />{" "}{tx("Nová návštěva")}</button>
        </div>
      )}

      {isMobile && recording && visit && (
        <div className="rec-overlay">
          <span className="rec-live">
            <span className="rec-dot" />{" "}{tx("Poslouchám")}</span>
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
            <button className="input-btn input-btn--note" disabled={!inputCfg.supported.includes("note")} onClick={() => setNoteOpen(true)}>
              <StickyNote size={16} className="ic-note" />{" "}{tx("Poznámka")}</button>
            <button className="input-btn input-btn--file" disabled={!inputCfg.supported.includes("file")} onClick={handleAddFile}>
              <Paperclip size={16} className="ic-file" />{" "}{tx("Příloha")}</button>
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
              <Sparkles size={15} />{" "}{tx("Ukončit a vygenerovat")}</button>
            <button className="btn-outline rec-big" onClick={() => stopRecording()}>
              <Square size={13} fill="currentColor" />{" "}{tx("Ukončit")}</button>
          </div>
        </div>
      )}

      {attachOpen && (
        <>
          <div className="sheet-backdrop" onClick={() => setAttachOpen(false)} />
          <div className="sheet">
            <div className="sheet-handle" />
            <div className="sheet-title">{tx("Přidat přílohu")}</div>
            <button
              className="popover-item"
              onClick={() => addFiles([{ kind: "file", ext: "jpeg", label: "foto-dokument.jpeg" }])}
            >
              <Camera size={17} />{" "}{tx("Vyfotit dokument")}</button>
            <button className="popover-item" onClick={() => setFilePick(true)}>
              <Folder size={17} />{" "}{tx("Vybrat soubor")}</button>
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
          <Search size={15} />{" "}{tx("Zobrazit zdroj")}</button>
      )}

      {onboarding && (
        <div className="modal-backdrop onb-backdrop">
          <div className="modal onb-modal" role="dialog" aria-modal="true" aria-labelledby="onb-title">
            {onboarding === "welcome" && (
              <>
                <div className="onb-kicker">{tx("Krok 1 ze 3")}</div>
                <h2 id="onb-title" className="onb-title">{tx("Vítejte v Auris One")}</h2>
                <p className="modal-text">{tx("Auris poslouchá návštěvu a napíše zprávu za vás. Podle vaší odbornosti nastavíme výchozí šablonu. Vše půjde kdykoli změnit.")}</p>
                <label className="int-label" htmlFor="onb-spec">{tx("Vaše odbornost")}</label>
                <span className="select-wrap onb-select">
                  <select id="onb-spec" className="int-input" value={specialty} onChange={(e) => setSpecialty(e.target.value)}>
                    <option value="" disabled>{tx("Vyberte odbornost")}</option>
                    {SPECIALTIES.map((sp) => (
                      <option key={sp.name} value={sp.name}>
                        {sp.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={16} />
                </span>
                <div className="modal-actions">
                  <button className="btn-dark" disabled={!specialty} onClick={continueFromWelcome}>{tx("Pokračovat")}</button>
                </div>
              </>
            )}
            {onboarding === "mic" && (
              <>
                <div className="onb-kicker">{tx("Krok 2 ze 3")}</div>
                <h2 id="onb-title" className="onb-title">{tx("Povolit mikrofon")}</h2>
                <p className="modal-text">{tx("Auris nahrává rozhovor s pacientem přímo v prohlížeči. Po kliknutí se prohlížeč zeptá na povolení, zvolte Povolit. Nahrávky se zpracují a smažou podle vašeho nastavení.")}</p>
                {micDenied && (
                  <div className="mic-alert mic-alert--inline" role="alert">
                    <span className="mic-alert-ic">
                      <Mic size={16} />
                    </span>
                    <div className="mic-alert-txt">
                      <strong>{tx("Mikrofon je zablokovaný.")}</strong>{" "}{tx("Bez něj nejde nahrávat. Povolte ho v nastavení prohlížeče (ikona zámku vedle adresy), nebo to zkuste znovu.")}</div>
                  </div>
                )}
                <div className="modal-actions">
                  {micDenied && (
                    <button className="btn-outline" onClick={() => setOnboarding("tour")}>{tx("Pokračovat bez mikrofonu")}</button>
                  )}
                  <button className="btn-dark" onClick={() => setMicPrompt(true)}>
                    {micDenied ? tx("Zkusit znovu") : tx("Povolit mikrofon")}
                  </button>
                </div>
              </>
            )}
            {onboarding === "tour" && (
              <>
                <div className="onb-kicker">{tx("Krok 3 ze 3")}</div>
                <h2 id="onb-title" className="onb-title">{tx("Krátké seznámení")}</h2>
                <p className="modal-text">{tx("Máte 2 minuty? Společně projdeme, jak se Auris One používá, na vaší první návštěvě. Průvodce můžete kdykoli spustit znovu z nápovědy.")}</p>
                <div className="modal-actions">
                  <button className="btn-outline" onClick={finishOnboarding}>{tx("Teď ne")}</button>
                  <button className="btn-dark" onClick={startTour}>{tx("Ano, pojďme na to")}</button>
                </div>
                <p className="onb-alt">{tx("Chcete si aplikaci nechat ukázat na živém demu?")}{" "}
                  <button className="onb-link onb-link--inline" onClick={() => setToast(tx("Rezervace termínu bude dostupná po testování"))}>
                    <CalendarClock size={15} />{" "}{tx("Rezervujte si termín")}</button>
                </p>
              </>
            )}
            {onboarding === "done" && (
              <>
                <h2 id="onb-title" className="onb-title">{tx("Prohlídka je u konce")}</h2>
                <p className="modal-text">{tx("Vaše první zpráva je hotová. Co dál:")}</p>
                <ul className="modal-list">
                  <li>{tx("Další návštěvu založíte tlačítkem Nová návštěva, jméno dostane sama podle obsahu.")}</li>
                  <li>{tx("V Šablonách si nastavte, jak má zpráva vypadat; Auris se učí i z vašich úprav.")}</li>
                  <li>{tx("V Integracích propojte Auris s ambulantním systémem, ať zprávy nemusíte kopírovat.")}</li>
                </ul>
                <div className="onb-links">
                  <button className="onb-link" onClick={() => setToast(tx("Video se otevře v nové záložce"))}>
                    <Play size={15} />{" "}{tx("Přehrát video Jak začít s Auris One")}</button>
                  <button className="onb-link" onClick={() => setToast(tx("Rezervace ukázky bude dostupná po testování"))}>
                    <CalendarClock size={15} />{" "}{tx("Rezervujte si osobní ukázku")}</button>
                </div>
                <p className="modal-text modal-text--muted">{tx("Kdyby vás cokoli zarazilo, neváhejte se ozvat svému obchodnímu zástupci nebo podpoře na support@aurisone.com.")}</p>
                <div className="modal-actions">
                  <button className="btn-dark" onClick={finishOnboarding}>{tx("Dokončit prohlídku")}</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
      {tour !== null && (
        <Tour steps={tourSteps} index={tour} dir={tourDir.current} onIndex={tourGo} onClose={endTour} />
      )}
      {filePick && <FilePicker onPick={addFiles} onClose={() => setFilePick(false)} />}
      {micPrompt && (
        <div className="browser-prompt" role="dialog" aria-label={tx("Výzva prohlížeče")}>
          <div className="browser-prompt-head">
            <span className="browser-prompt-site">{tx("app.aurisone.com chce")}</span>
          </div>
          <div className="browser-prompt-row">
            <Mic size={16} />{" "}{tx("Používat mikrofon")}</div>
          <div className="browser-prompt-actions">
            <button className="browser-btn" onClick={blockMic}>{tx("Zablokovat")}</button>
            <button className="browser-btn browser-btn--primary" onClick={allowMic}>{tx("Povolit")}</button>
          </div>
        </div>
      )}

      {confirmCancelEdit && (
        <ConfirmDialog onClose={() => setConfirmCancelEdit(false)} title={<>{tx("Zahodit pokyn?")}</>}>
            <p className="modal-text">{tx("Rozepsaný pokyn se neodešle.")}</p>
            <div className="modal-actions">
              <button className="btn-outline" onClick={() => setConfirmCancelEdit(false)}>{tx("Zpět k pokynu")}</button>
              <button
                className="btn-danger"
                onClick={() => {
                  setConfirmCancelEdit(false);
                  cancelEdit();
                }}
              >
                <Trash2 size={15} />{" "}{tx("Zahodit")}</button>
            </div>
          </ConfirmDialog>
      )}

      {confirmClear && visit && (
        <ConfirmDialog onClose={() => setConfirmClear(false)} title={<>{tx("Zahodit vstupy?")}</>}>
            <p className="modal-text">{tx("Odstraní se")}{" "}{visit.inputs.length} {vstupyWord(visit.inputs.length)}{" "}{tx("tohoto konceptu. Tato akce je nevratná.")}</p>
            <div className="modal-actions">
              <button className="btn-outline" onClick={() => setConfirmClear(false)}>{tx("Zrušit")}</button>
              <button
                className="btn-danger"
                onClick={() => {
                  setConfirmClear(false);
                  clearDraft();
                }}
              >
                <Trash2 size={15} />{" "}{tx("Zahodit")}</button>
            </div>
          </ConfirmDialog>
      )}

      {applying && (
        <div className="toast toast--progress" role="status">
          <Loader2 size={15} className="spin" />{" "}{tx("Upravuji zprávu…")}</div>
      )}

      {toast && (
        <div className="toast" role="status">
          <Check size={15} /> {toast}
        </div>
      )}

      {confirmNewVisit && visit && (
        <ConfirmDialog onClose={() => setConfirmNewVisit(false)} title={<>{tx("Nahrávat další návštěvu?")}</>}>
            <p className="modal-text">{tx("U návštěvy „")}{visit.name}{tx("“ ještě běží nahrávání. Ukončíme ho, zprávu vygenerujeme na pozadí a vy můžete rovnou nahrávat dalšího pacienta.")}</p>
            <div className="modal-actions">
              <button className="btn-outline" onClick={() => setConfirmNewVisit(false)}>{tx("Zůstat u této návštěvy")}</button>
              <button className="btn-dark" onClick={confirmNewVisitNow}>
                <Mic size={15} />{" "}{tx("Nahrávat další návštěvu")}</button>
            </div>
          </ConfirmDialog>
      )}
      {confirmVisitDelete && (
        <ConfirmDialog onClose={() => setConfirmVisitDelete(null)} title={<>{tx("Smazat")}{" "}{confirmVisitDelete.isDraft ? tx("koncept") : tx("návštěvu")}?</>}>
            <p className="modal-text">{tx("Opravdu chcete smazat")}{" "}
              {confirmVisitDelete.isDraft
                ? tx("koncept „{0}“ včetně všech vstupů", confirmVisitDelete.name)
                : tx("návštěvu „{0}“ včetně všech verzí zprávy a vstupů", confirmVisitDelete.name)}{tx("? Tato akce je nevratná.")}</p>
            <div className="modal-actions">
              <button className="btn-outline" onClick={() => setConfirmVisitDelete(null)}>{tx("Zrušit")}</button>
              <button className="btn-danger" onClick={confirmVisitDeleteNow}>
                <Trash2 size={15} />{" "}{tx("Smazat")}</button>
            </div>
          </ConfirmDialog>
      )}

      {confirmDelete && (
        <ConfirmDialog onClose={() => setConfirmDelete(null)} title={<>{tx("Smazat")}{" "}
              {confirmDelete.kind === "audio"
                ? tx("nahrávku")
                : confirmDelete.kind === "note"
                ? tx("poznámku")
                : tx("přílohu")}
              ?
            </>}>
            <p className="modal-text">{tx("Opravdu chcete smazat")}{" "}
              {confirmDelete.kind === "audio"
                ? tx("nahrávku")
                : confirmDelete.kind === "note"
                ? tx("poznámku")
                : tx("přílohu")}
              {confirmDelete.kind !== "note" && <> „{confirmDelete.label}“</>}{tx("? Tato akce je nevratná.")}</p>
            <div className="modal-actions">
              <button className="btn-outline" onClick={() => setConfirmDelete(null)}>{tx("Zrušit")}</button>
              <button className="btn-danger" onClick={confirmRemove}>
                <Trash2 size={15} />{" "}{tx("Smazat")}</button>
            </div>
          </ConfirmDialog>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Styly                                                              */
/* ------------------------------------------------------------------ */

const CSS = `
:root{
  /* barvy: povrchy */
  --color-page:#FAF7F4;
  --color-panel:#FFFFFF;
  --color-subtle:#F2F4FC;
  /* barvy: text a linky */
  --color-text:#394E71;
  --color-muted:#62708C;
  --color-line:#CED3DC;
  /* barvy: akce */
  --color-action:#E6ECFC;
  --color-action-hover:#D9E2FA;
  --color-accent:#B5C5F4;
  /* barvy: nahrávání */
  --color-record:#FFBCB0;
  --color-record-hover:#FFAA9B;
  --color-record-tint:#FFE9E4;
  --color-record-tint-hover:#FFDCD4;
  --color-live:#E8503A;
  /* barvy: stavy */
  --color-destructive:#C43D2A;
  --color-destructive-tint:#FBEFEC;
  --color-destructive-tint-hover:#F5D9D3;
  --color-success:#2F6B4A;
  --color-success-tint:#EAF4EE;
  --color-warning:#80600F;
  --color-warning-tint:#FDF4D8;
  --color-warning-strong:#FBE79D;
  /* písmo */
  --font-heading:"Geist",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;
  --font-body:"Geist",-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;
  --fs-display:32px;
  --fs-title:20px;
  --fs-heading:16px;
  --fs-body:14.5px;
  --fs-strong:14px;
  --fs-label:13px;
  --fs-caption:12px;
  --fs-overline:11.5px;
  --lh-display:1.12;
  --lh-body:1.6;
  --lh-ui:1.5;
  --fw-display:300;
  --fw-title:400;
  --fw-heading:500;
  --fw-body:400;
  --fw-strong:500;
  --fw-label:500;
  --fw-caption:500;
  --fw-overline:500;
  /* tvar */
  --r-pill:999px; /* jen klikací prvky: tlačítka, chipy s akcí, vstupy; štítky mají --r-xs */
  --r-xl:25px;
  --r-lg:25px;
  --r-md:12px;
  --r-sm:8px;
  --r-xs:4px;
  /* soustředný rádius: rodič nastaví --r-parent a --pad-parent, prvek u jeho rohů použije .nested (min. r-sm) */
  --r-parent:var(--r-xl);
  --pad-parent:var(--pad-panel);
  /* prostor a rozměry */
  --pad-card:20px;
  --pad-panel:20px;
  --pad-composer:12px;
  --control-h:42px;
  --r-composer:calc(var(--control-h) / 2 + var(--pad-composer));
  /* elevation: 0 = v toku (hairline, bez stínu), 1 = plovoucí nad obsahem, 2 = dočasná vrstva */
  --shadow-float:0 6px 24px rgba(44,71,103,.10);
  --shadow-pop:0 12px 36px rgba(30,42,64,.20);
  /* text na korálové ploše a překryvy / linky na inverzních plochách (tmavé tlačítko, toast, bublina) */
  --color-on-record:#394E71;
  --color-backdrop:rgba(30,42,64,.35);
  --color-backdrop-strong:rgba(30,42,64,.45);
  --color-on-inverse-line:rgba(255,255,255,.28);
  --color-on-inverse-hover:rgba(255,255,255,.16);
  --ease:130ms;
}
/* Tmavý režim (27. 10. 2026, pastely odsouhlaseny, výchozí podle systému): stejné role, navy jako základ ploch, brand pastely
   jen jako akcenty na textu a ikonách, tinty stavů ztmavené tak, aby text stavu držel kontrast ≥ 4,5. */
:root[data-theme="dark"]{
  --color-page:#141B29;
  --color-panel:#1C2537;
  --color-subtle:#26314A;
  --color-text:#E7ECF6;
  --color-muted:#A3B0C9;
  --color-line:#34425C;
  --color-action:#364B7A;
  --color-action-hover:#425A96;
  --color-accent:#93ACF5;
  --color-record:#F5A896;
  --color-record-hover:#F2957F;
  --color-record-tint:#3B2A2D;
  --color-record-tint-hover:#4A3236;
  --color-live:#FF7A66;
  --color-destructive:#F39A8B;
  --color-destructive-tint:#3C2528;
  --color-destructive-tint-hover:#4C2E31;
  --color-success:#8BD3A9;
  --color-success-tint:#1F3A2C;
  --color-warning:#EAC65F;
  --color-warning-tint:#3B3320;
  --color-warning-strong:#5C4C20;
  --shadow-float:0 6px 24px rgba(0,0,0,.35);
  --shadow-pop:0 12px 36px rgba(0,0,0,.55);
  --color-on-record:#1C2537;
  --color-backdrop:rgba(0,0,0,.55);
  --color-backdrop-strong:rgba(0,0,0,.65);
  --color-on-inverse-line:rgba(20,27,41,.28);
  --color-on-inverse-hover:rgba(20,27,41,.12);
  color-scheme:dark;
}
:root[data-theme="dark"] textarea,:root[data-theme="dark"] input{color-scheme:dark}
*{box-sizing:border-box;margin:0;padding:0}
button{font-family:inherit;cursor:pointer}
textarea,input{font-family:inherit;color-scheme:light}
.app{
  display:flex;height:100vh;background:var(--color-page);color:var(--color-text);
  font-family:var(--font-body);
  overflow:hidden;
}
.lucide{stroke-width:1.75}

/* --- rail --- */
.rail{width:92px;display:flex;flex-direction:column;align-items:center;padding:22px 0 20px;gap:14px;flex-shrink:0}
.rail-logo{color:var(--color-text);margin-bottom:14px}
.rail-btn{display:flex;flex-direction:column;align-items:center;gap:5px;background:none;border:none;color:var(--color-text);font-size:var(--fs-caption);font-weight:var(--fw-caption)}
.rail-ic{width:46px;height:46px;border-radius:50%;display:flex;align-items:center;justify-content:center;transition:background var(--ease)}
.rail-btn:hover .rail-ic{background:var(--color-subtle)}
.rail-ic--active{background:var(--color-action)}
.rail-btn--quiet{opacity:.85;padding:6px}
.rail .tip-bubble{width:auto;white-space:nowrap;left:6px;transform:none;bottom:calc(100% + 7px)}
.rail .tip:hover .tip-bubble{transform:none}
/* kompaktní tooltip u ikony typu v seznamu návštěv */
.visit-item .tip-bubble{width:auto;max-width:230px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;left:0;transform:translateY(3px);bottom:calc(100% + 5px);padding:6px 11px;font-size:var(--fs-overline);font-weight:var(--fw-overline);border-radius:var(--r-md)}
.visit-item .tip:hover .tip-bubble{transform:translateY(0)}
.rail-spacer{flex:1}
.rail-avatar{width:38px;height:38px;border-radius:50%;background:var(--color-action);display:flex;align-items:center;justify-content:center;font-size:var(--fs-label);font-weight:var(--fw-label)}
.rail-avatar{border:none;color:var(--color-text);cursor:pointer}
.account-wrap{position:relative}
.popover.account-menu{min-width:240px;max-height:min(520px,calc(100vh - 80px))}
.account-menu-head{padding:8px 13px 2px;font-size:var(--fs-strong);font-weight:var(--fw-strong);color:var(--color-text)}
.account-menu-label{padding:6px 13px 4px;font-size:var(--fs-overline);font-weight:var(--fw-overline);text-transform:uppercase;letter-spacing:.05em;color:var(--color-muted)}
.account-menu-gap{display:inline-block;width:14px}

/* --- list panel --- */
.listpanel{--r-parent:var(--r-xl);--pad-parent:16px;width:296px;flex-shrink:0;background:var(--color-panel);border:1px solid var(--color-line);border-radius:var(--r-xl);margin:14px 0;display:flex;flex-direction:column;padding:18px 16px}
.btn-new{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:13px;border:none;border-radius:var(--r-pill);background:var(--color-action);color:var(--color-text);font-size:var(--fs-strong);font-weight:var(--fw-strong);transition:background var(--ease)}
.btn-new:hover{background:var(--color-action-hover)}
.draft-badge{margin-left:4px;background:var(--color-record);color:var(--color-on-record);border-radius:var(--r-pill);min-width:21px;height:21px;display:inline-flex;align-items:center;justify-content:center;font-size:var(--fs-caption);font-weight:var(--fw-caption);padding:0 6px}
.search{display:flex;align-items:center;gap:8px;margin-top:12px;padding:9px 14px;border:1px solid var(--color-line);border-radius:var(--r-pill);color:var(--color-muted)}
.search input{border:none;outline:none;background:none;flex:1;font-size:var(--fs-strong);font-weight:var(--fw-strong);color:var(--color-text)}
.search input::placeholder{color:var(--color-muted)}
.search-clear{border:none;background:none;color:var(--color-muted);display:flex}
.visitlist{margin-top:14px;overflow-y:auto;flex:1;padding-right:2px}
.group-label{font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted);text-transform:uppercase;letter-spacing:.06em;margin:12px 6px 6px}
.visit-item{display:flex;align-items:flex-start;justify-content:flex-start;text-align:left;width:100%;padding:10px 12px;border:none;background:none;border-radius:var(--r-md);font-size:var(--fs-body);font-weight:var(--fw-body);transition:background var(--ease)}
.visit-item .visit-type-ic{margin-top:3px}
.visit-col{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1}
.visit-meta{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted)}
.visit-meta-dot{opacity:.6}
.visit-meta-type{display:inline-flex;align-items:center;gap:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:160px}
.visit-meta-type svg{flex-shrink:0}
.todo-badge{font-size:var(--fs-overline);font-weight:var(--fw-overline);letter-spacing:.02em;background:var(--color-subtle);color:var(--color-muted);border-radius:var(--r-xs);padding:2px 8px;flex-shrink:0}
.visit-header-time .nis-badge,.visit-header-time .todo-badge{margin-left:8px;vertical-align:1px}
.nis-badge{display:inline-flex;align-items:center;gap:3px;font-size:var(--fs-overline);font-weight:var(--fw-overline);background:var(--color-success-tint);color:var(--color-success);border-radius:var(--r-xs);padding:2px 8px;flex-shrink:0}
.visit-item:hover{background:var(--color-subtle)}
.visit-item--active{background:var(--color-action)}
.visit-name{font-weight:var(--fw-strong);color:var(--color-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.visit-time{font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted)}
.list-empty{padding:18px 8px;font-size:var(--fs-strong);font-weight:var(--fw-strong);color:var(--color-muted)}

/* --- main --- */
.main{position:relative;flex:1;display:flex;flex-direction:column;min-width:0;padding:22px 30px 16px 26px}
.dock{container:composer / inline-size;position:absolute;left:0;right:0;bottom:0;padding:0 30px 16px 26px;display:flex;flex-direction:column;z-index:5;pointer-events:none}
.dock > *{pointer-events:auto}
.visit-header{display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:8px;width:min(780px,100%);margin-left:auto;margin-right:auto}
.visit-h1--editable{cursor:text;border-radius:var(--r-md);margin-left:-8px;padding:0 8px;transition:background var(--ease)}
.visit-h1--editable:hover{background:var(--color-subtle)}
.visit-h1-input{font-size:var(--fs-display);font-weight:var(--fw-display);letter-spacing:-.01em;line-height:var(--lh-display);color:var(--color-text);font-family:inherit;border:none;outline:none;background:var(--color-subtle);border-radius:var(--r-md);margin-left:-8px;padding:0 8px;width:100%;max-width:420px;margin-bottom:3px}
.btn-ghost--danger{color:var(--color-destructive)}
.btn-ghost--danger:hover{background:var(--color-destructive-tint)}
.visit-header h1{font-size:var(--fs-display);font-weight:var(--fw-display);letter-spacing:-.01em;color:var(--color-text);line-height:var(--lh-display);margin-bottom:3px}
.visit-header-time{display:block;font-size:var(--fs-strong);font-weight:var(--fw-strong);line-height:var(--lh-ui);color:var(--color-muted)}
.kebab-wrap{position:relative}
.center-wrap{flex:1;display:flex;align-items:center;justify-content:center;min-height:0}
.center-stack{width:100%;display:flex;flex-direction:column;gap:10px}
.empty-hint{color:var(--color-muted);font-size:var(--fs-body);font-weight:var(--fw-body)}

/* --- composer --- */
.composer{background:var(--color-panel);border-radius:var(--r-xl);box-shadow:var(--shadow-float);padding:20px 24px;width:min(820px,100%);margin:0 auto}
.composer--docked{margin-top:10px;flex-shrink:0;padding:12px;border-radius:var(--r-composer);box-shadow:var(--shadow-float)}
.composer--docked .btn-record{padding:10px 18px;font-size:var(--fs-strong);font-weight:var(--fw-strong)}
.composer--docked .btn-stop{padding:10px 22px}
.composer--docked .circle-btn{width:40px;height:40px}
.composer--docked .typeselect{padding:9px 12px;font-size:var(--fs-strong);font-weight:var(--fw-strong);margin-left:0}
.composer--docked .btn-dark{padding:11px 18px;font-size:var(--fs-strong);font-weight:var(--fw-strong)}
.composer--docked .input-btn{padding:9px 15px;font-size:var(--fs-strong);font-weight:var(--fw-strong)}
.composer--docked .composer-hr{margin:10px -4px}
.composer--docked .rec-timer{font-size:var(--fs-title);font-weight:var(--fw-title)}
.composer--docked .waveform{height:30px}
.composer-hr{height:1px;background:var(--color-line);margin:16px -6px}
.composer-split{display:flex;align-items:flex-start;gap:22px}
.actions-col{display:flex;flex-direction:column;margin-top:18px}
.composer--docked .actions-col{margin-top:0}
.bottom-col{display:flex;flex-direction:column;align-items:flex-start}
.composer--docked .chips-label{font-size:var(--fs-caption);font-weight:var(--fw-caption);margin-bottom:6px}
.inputs-row{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}
.composer-divider{width:1px;align-self:stretch;background:var(--color-line)}
.chips-wrap{margin-top:0;min-width:0}
.chips-label{display:block;font-size:var(--fs-label);font-weight:var(--fw-label);color:var(--color-muted);margin-bottom:9px}
.chips{display:flex;flex-wrap:wrap;gap:8px}
.chip{display:inline-flex;align-items:center;gap:7px;border:1px solid var(--color-line);border-radius:var(--r-pill);padding:6px 14px;background:transparent;color:var(--color-text);font-size:var(--fs-label);font-weight:var(--fw-label);transition:background var(--ease),border-color var(--ease)}
.chip:hover{background:var(--color-subtle);border-color:var(--color-action)}
.chip--selected{background:var(--color-subtle);border-color:var(--color-text)}
.chip-radio{width:14px;height:14px;border-radius:50%;border:1.5px solid var(--color-muted);flex-shrink:0;display:flex;align-items:center;justify-content:center;transition:border-color var(--ease)}
.chip--selected .chip-radio{border-color:var(--color-text)}
.chip-radio-dot{width:7px;height:7px;border-radius:50%;background:var(--color-text)}
.chip-ic{display:flex;color:var(--color-muted)}
.chip--selected .chip-ic{color:var(--color-text)}
.chip--more{display:inline-flex;align-items:center;gap:4px;color:var(--color-muted)}
.chip-more-wrap,.typeselect-wrap{position:relative;display:inline-flex}
.composer-actions{display:flex;align-items:center;gap:12px}
.composer-actions--fill{width:100%}
.composer-actions--fill .input-btn{flex:1;justify-content:center;padding:14px 18px;font-size:var(--fs-body);font-weight:var(--fw-body)}
.btn-record{display:flex;align-items:center;gap:9px;border:none;border-radius:var(--r-pill);background:var(--color-record);color:var(--color-on-record);padding:14px 24px;font-size:var(--fs-strong);font-weight:var(--fw-strong);transition:filter var(--ease)}
.btn-record:hover{filter:brightness(1.04)}
.btn-stop{padding:14px 28px}
.circle-btn{width:48px;height:48px;border-radius:50%;border:1.5px solid var(--color-line);background:transparent;color:var(--color-text);display:flex;align-items:center;justify-content:center;transition:background var(--ease),border-color var(--ease)}
.circle-btn:hover{background:var(--color-subtle)}
.circle-btn--ghost{border-color:transparent}
.circle-btn--ghost:hover{background:var(--color-subtle)}
.input-btn{display:flex;align-items:center;gap:8px;border:1.5px solid transparent;border-radius:var(--r-pill);color:var(--color-text);padding:11px 18px;font-size:var(--fs-strong);font-weight:var(--fw-strong);transition:background var(--ease)}
.input-btn:disabled{opacity:.45;cursor:default}
.input-btn--primary:not(.input-btn--audio):not(:disabled){background:var(--color-accent)}
.input-btn--primary:not(.input-btn--audio):not(:disabled):hover{filter:brightness(.97)}
.input-btn--audio{background:var(--color-record-tint)}
.input-btn--audio:hover{background:var(--color-record-tint-hover)}
.input-btn--note{background:var(--color-action)}
.input-btn--note:hover{background:var(--color-action-hover)}
.input-btn--file{background:var(--color-action)}
.composer-actions--fill .input-btn--audio.input-btn--primary{background:var(--color-record);color:var(--color-on-record)}
.composer-actions--fill .input-btn--audio.input-btn--primary:hover{background:var(--color-record-hover)}
.composer--docked .composer-actions .input-btn--audio.input-btn--primary{background:var(--color-record);color:var(--color-on-record)}
.composer--docked .composer-actions .input-btn--audio.input-btn--primary:hover{background:var(--color-record-hover)}
.composer--docked .composer-actions .input-btn:not(.input-btn--primary){width:40px;height:40px;padding:0;border-radius:50%;justify-content:center;gap:0}
.composer--docked .composer-actions .input-btn:not(.input-btn--primary) .ib-label{display:none}
.input-btn--file:hover{background:var(--color-action-hover)}
.composer-generate-row{display:flex;justify-content:flex-end;margin-top:16px}
.composer-bottom{display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
.composer-left{display:flex;align-items:center;gap:inherit}
.composer-bottom-right{display:flex;align-items:center;gap:14px}
.typeselect{display:flex;align-items:center;gap:7px;border:1px solid transparent;border-radius:var(--r-pill);background:transparent;color:var(--color-text);padding:11px 14px;margin-left:-14px;font-size:var(--fs-strong);font-weight:var(--fw-strong);transition:background var(--ease)}
.typeselect:hover{background:var(--color-subtle)}
.btn-dark{display:flex;align-items:center;gap:8px;border:none;border-radius:var(--r-pill);background:var(--color-text);color:var(--color-panel);padding:14px 24px;font-size:var(--fs-strong);font-weight:var(--fw-strong);transition:filter var(--ease)}
.btn-dark:hover{filter:brightness(1.12)}
.btn-dark:disabled{opacity:.45;cursor:default}
.btn-dark--small{padding:10px 18px;font-size:var(--fs-strong);font-weight:var(--fw-strong)}
.btn-dark--block{width:100%;justify-content:center;padding:15px 24px}
.btn-ghost{display:flex;align-items:center;gap:6px;border:none;background:none;color:var(--color-text);font-size:var(--fs-strong);font-weight:var(--fw-strong);padding:9px 13px;border-radius:var(--r-pill)}
.btn-ghost:hover{background:var(--color-subtle)}
.btn-ghost--icon{border:1.5px solid var(--color-line)}
.edit-hint{display:inline-flex;align-items:center;gap:8px;font-size:var(--fs-strong);font-weight:var(--fw-strong);color:var(--color-text)}
.anim-h{transition:height .32s cubic-bezier(.4,0,.2,1)}
.fade-swap{animation:fadeSwap .26s ease}
@keyframes fadeSwap{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}
@media (prefers-reduced-motion: reduce){.anim-h{transition:none}.fade-swap{animation:none}.detail-panel{transition:none}}

/* --- recording --- */
.recording-row{display:flex;align-items:center;gap:18px}
.rec-actions{display:flex;align-items:center;gap:10px;flex-shrink:0}
.rec-mini{width:40px;height:40px;border-radius:50%;border:none;background:transparent;color:var(--color-text);display:flex;align-items:center;justify-content:center;transition:background var(--ease);flex-shrink:0;will-change:transform}
.rec-mini--note{background:var(--color-action)}
.rec-mini--note:hover{background:var(--color-action-hover)}
.rec-mini--file{background:var(--color-action)}
.rec-mini--file:hover{background:var(--color-action-hover)}
.rec-div{width:1px;align-self:stretch;background:var(--color-line);margin:0 4px}
.rec-count{font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted);border:1px solid var(--color-line);border-radius:var(--r-xs);padding:4px 10px;white-space:nowrap;flex-shrink:0}
.rec-timer{display:flex;align-items:center;gap:9px;color:var(--color-live);font-size:var(--fs-title);font-weight:var(--fw-title);font-variant-numeric:tabular-nums}
.waveform{flex:1;display:flex;align-items:center;justify-content:center;gap:3px;height:40px;min-width:0;overflow:hidden}
.wavebar{width:3px;border-radius:var(--r-xs);background:var(--color-live);animation:wave 1.05s ease-in-out infinite;transform-origin:center}
@keyframes wave{0%,100%{transform:scaleY(.35)}50%{transform:scaleY(1)}}
@media (prefers-reduced-motion: reduce){.wavebar{animation:none}}

/* --- input pills --- */
.pills-row{display:flex;flex-wrap:nowrap;gap:8px;overflow-x:auto;padding:2px 2px 4px;scrollbar-width:thin}
.pills-row::-webkit-scrollbar{height:6px}
.pills-row::-webkit-scrollbar-thumb{background:var(--color-line);border-radius:var(--r-xs)}
.pills-bar{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:nowrap}
.pills-bar > .pills-row{flex:1;min-width:0}
.pill{display:inline-flex;align-items:center;gap:9px;border:1px solid var(--color-line);background:var(--color-panel);border-radius:var(--r-md);padding:5px 8px 5px 5px;color:var(--color-text);cursor:pointer;transition:box-shadow var(--ease),border-color var(--ease);flex-shrink:0;max-width:220px}
.pill:hover{border-color:var(--color-line)}
.pill--active{border-color:var(--color-text);box-shadow:0 0 0 1px var(--color-text)}
.pill--readonly{cursor:default}
.pill--readonly:hover{border-color:var(--color-line)}
.pill-thumb{width:32px;height:32px;border-radius:var(--r-sm);display:flex;align-items:center;justify-content:center;color:var(--color-text);flex-shrink:0}
.pill--audio .pill-thumb{background:var(--color-record-tint)}
.pill--note .pill-thumb{background:var(--color-action)}
.pill--file .pill-thumb{background:var(--color-action)}
.pill-thumb--img{background:linear-gradient(135deg,var(--color-action),var(--color-warning-tint))}
.pill-body{display:flex;flex-direction:column;min-width:0}
.pill-name{font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pill-sub{font-size:var(--fs-overline);font-weight:var(--fw-overline);color:var(--color-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-variant-numeric:tabular-nums}
.pill-x{width:18px;height:18px;border-radius:50%;border:none;background:var(--color-subtle);color:var(--color-text);display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity var(--ease),background var(--ease);flex-shrink:0}
.pill-x:hover{background:var(--color-line)}
.pill:hover .pill-x,.pill-x:focus-visible{opacity:1}
@media (hover: none){.pill-x{opacity:1}}

/* --- note editor --- */
.note-editor{margin-bottom:0}
.note-editor textarea{width:100%;background:var(--color-panel);border:1.5px solid var(--color-line);border-radius:var(--r-lg);padding:12px 16px;font-size:var(--fs-strong);font-weight:var(--fw-strong);color:var(--color-text);resize:vertical;outline:none}
.note-editor textarea:focus{border-color:var(--color-accent)}
.note-editor-actions{display:flex;justify-content:flex-end;gap:10px;margin-top:9px}

/* --- report area --- */
.report-scroll{position:relative;flex:1;overflow-y:auto;min-height:0;padding:6px 0 calc(var(--dock-h,80px) + 24px);display:flex;flex-direction:column;gap:14px;scrollbar-gutter:stable both-edges}
.report-scroll > *{flex-shrink:0}
.report-scroll--plain{padding-bottom:32px}
.report-card{background:transparent;border:1.5px solid var(--color-line);border-radius:var(--r-xl);padding:var(--pad-card) 26px 16px;box-shadow:none;width:min(780px,100%);margin:0 auto}
.report-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;margin-bottom:10px;flex-wrap:wrap}
.report-title{font-size:var(--fs-title);font-weight:var(--fw-title);display:flex;align-items:center;gap:9px}
.report-sub{display:flex;align-items:center;gap:8px;margin-top:5px;font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted)}
.report-sub-dot{opacity:.6}
.report-head-actions{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.version-pill{font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted)}
.origin-badge{display:inline-flex;align-items:center;gap:4px;font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted)}
.origin-badge--ai{color:var(--color-muted)}
.origin-badge--manual{color:var(--color-muted)}
.generating-note{display:inline-flex;align-items:center;gap:6px;color:var(--color-muted);font-weight:var(--fw-strong)}
.provenance{display:flex;align-items:center;gap:12px;flex-wrap:wrap;background:var(--color-subtle);border-radius:var(--r-md);padding:8px 12px;margin-bottom:16px}
.provenance-label{font-size:var(--fs-overline);font-weight:var(--fw-overline);letter-spacing:.06em;text-transform:uppercase;color:var(--color-muted);white-space:nowrap}
.provenance-chips{display:flex;flex-wrap:wrap;gap:6px}
.meta-chip{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--color-line);border-radius:var(--r-pill);padding:4px 11px;font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-text);background:var(--color-panel);cursor:pointer;transition:background var(--ease),box-shadow var(--ease),border-color var(--ease)}
.meta-chip:hover{background:var(--color-subtle)}
.meta-chip--active{border-color:var(--color-text);box-shadow:0 0 0 1px var(--color-text)}
.section{margin-bottom:18px}
.section:last-of-type{margin-bottom:6px}
.section-head{display:flex;align-items:center;gap:10px;margin-bottom:5px}
.section-title{font-size:var(--fs-heading);font-weight:var(--fw-heading)}
.ai-badge{display:inline-flex;align-items:center;gap:3px;font-size:var(--fs-overline);font-weight:var(--fw-overline);color:var(--color-muted)}
.section-head .sec-actions{margin-left:auto;display:inline-flex;align-items:center;gap:6px;opacity:0;transition:opacity var(--ease)}
.section:hover .sec-actions,.section:focus-within .sec-actions,.sec-actions:focus-within{opacity:1}
/* v10 (Ondřej 11. 12., varianta E = finální): celá karta zprávy bílá, pole při hoveru ani úpravách
   nemění pozadí; najetí na akce sekce ukáže čáru vlevo od sekce jako u citace */
.report-card--live{background:var(--color-panel)}
.report-card--live .report-sections--editor,.report-card--live .report-sections--editor:hover,.report-card--live .report-sections--editor:focus{background:transparent}
.report-card--live .section{position:relative}
.section--free .section-body:empty::before{content:attr(data-placeholder);color:var(--color-muted);pointer-events:none}
.section--free + .section,.section + .section--free{margin-top:12px}
.report-card--live .section::before{content:"";position:absolute;left:-12px;top:2px;bottom:2px;width:3px;border-radius:2px;background:transparent;transition:background var(--ease)}
.report-card--live .section:has(.sec-actions button:hover)::before,.report-card--live .section:has(.sec-actions button:focus-visible)::before,.report-card--live .section:has(.sec-kebab[aria-expanded="true"])::before,.report-card--live .section:has(.sec-hide[aria-expanded="true"])::before{background:var(--color-accent)}
.sec-mic{display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:50%;border:none;background:var(--color-record-tint);color:var(--color-text);cursor:pointer;transition:background var(--ease)}
.sec-mic:hover{background:var(--color-record-tint-hover)}
.scope-chip{display:inline-flex;align-items:center;gap:4px;background:var(--color-action);color:var(--color-text);border-radius:var(--r-pill);padding:5px 6px 5px 11px;font-size:var(--fs-caption);font-weight:var(--fw-caption);white-space:nowrap;flex-shrink:0;margin-left:6px}
.scope-chip button{display:flex;border:none;background:transparent;color:var(--color-muted);cursor:pointer;padding:3px;border-radius:50%}
.scope-chip button:hover{background:var(--color-action-hover);color:var(--color-text)}
.section-body{font-size:var(--fs-body);font-weight:var(--fw-body);line-height:var(--lh-body);white-space:pre-line;color:var(--color-text)}
.section--muted .section-body{color:var(--color-muted)}
/* ruční editace: hover i fokus mění jen pozadí, rozměry zůstávají */
.report-card--live .section-body{margin:0 -8px;padding:4px 8px;border-radius:var(--r-sm);white-space:pre-wrap;outline:none;transition:background var(--ease)}
.report-card--live .section:hover .section-body,.report-card--live .section-body:focus{background:var(--color-panel)}
.report-card--live .section-body:focus{box-shadow:0 0 0 1px var(--color-line)}
.section-body strong{font-weight:var(--fw-strong)}
.section-body em{font-style:italic}
.unsaved-badge{display:inline-flex;align-items:center;font-size:var(--fs-overline);font-weight:var(--fw-overline);background:var(--color-warning-tint);color:var(--color-warning);border-radius:var(--r-xs);padding:2px 8px;white-space:nowrap}
.edit-toolbar{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:-6px 0 14px;padding-bottom:12px;border-bottom:1px solid var(--color-line)}
.edit-toolbar-hint{display:inline-flex;align-items:center;gap:6px;font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted)}
.edit-toolbar-tip{font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted)}
.section--editable .section-body{cursor:text}
.report-card--live{transition:border-color var(--ease)}
.fmt-bubble .fmt-bubble-btn--wide{width:auto;padding:0 9px;gap:6px;font-size:var(--fs-caption);font-weight:var(--fw-caption);white-space:nowrap}
.edit-hints{display:flex;align-items:center;flex-wrap:wrap;gap:8px;margin-top:6px}
.edit-hints-drugs{display:inline-flex;align-items:center;flex-wrap:wrap;gap:6px}
.edit-hints-label{font-size:var(--fs-caption);color:var(--color-muted);font-weight:var(--fw-caption)}
.edit-hints .drug-chip{font-size:var(--fs-caption);font-weight:var(--fw-caption)}
.edit-save{width:42px;height:42px;border-radius:50%;border:none;background:var(--color-text);color:var(--color-panel);display:flex;align-items:center;justify-content:center;cursor:pointer;transition:filter var(--ease)}
.edit-save:hover{filter:brightness(1.12)}
.edit-save:disabled{opacity:.45;cursor:default}
.report-sections--editor{outline:none;caret-color:var(--color-text)}
/* v10: zpráva je vizuálně jedno pole (Ondřej 8. 12.): rámeček kolem celé zprávy, nadpisy sekcí jako řádky v textu,
   žádné mezery a podbarvení po sekcích; hranici sekce naznačí jen tenká linka vlevo při hoveru */
.report-card--live .report-sections--editor{margin:4px -14px 0;padding:12px 14px;border:none;border-radius:var(--r-md);background:transparent;transition:background var(--ease);cursor:text}
.report-card--live .report-sections--editor .section{position:relative;margin:0;padding:0;border-radius:0;background:none}
.report-card--live .report-sections--editor .section + .section{margin-top:12px}
.report-card--live .report-sections--editor .section-head{margin-bottom:1px;min-height:28px}
.report-card--live .report-sections--editor .section-title{font-size:var(--fs-strong);font-weight:var(--fw-heading)}
.report-card--live .report-sections--editor .section-body{margin:0;padding:0;background:transparent;box-shadow:none}
.report-card--live .report-sections--editor .section--hidden{margin-top:12px}
.sec-marks{display:inline-flex;align-items:center;gap:4px;margin-left:6px;opacity:0;transition:opacity var(--ease)}
.section:hover .sec-marks,.sec-marks:focus-within{opacity:1}
.sec-mark{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:var(--r-xs);color:var(--color-muted)}
.sec-mark--manual,.sec-mark--voice,.sec-mark--restore{color:var(--color-text);background:var(--color-subtle)}
.save-state{display:inline-flex;align-items:center;gap:8px;margin-left:6px}
.save-btn{display:inline-flex;align-items:center;gap:5px;border:none;border-radius:var(--r-pill);background:var(--color-action);color:var(--color-text);padding:3px 11px;font-size:var(--fs-caption);font-weight:var(--fw-strong);cursor:pointer;transition:background var(--ease)}
.save-btn:hover{background:var(--color-action-hover)}
.saved-badge{display:inline-flex;align-items:center;gap:4px;font-size:var(--fs-overline);font-weight:var(--fw-overline);background:var(--color-success-tint);color:var(--color-success);border-radius:var(--r-xs);padding:2px 8px;white-space:nowrap}
.manual-bar{align-items:center}
.manual-bar-label{display:inline-flex;align-items:center;gap:8px;font-size:var(--fs-body);font-weight:var(--fw-strong);color:var(--color-text);min-width:0}
.manual-bar-hint{flex:1;font-size:var(--fs-caption);color:var(--color-muted);text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
@media (max-width:768px){.manual-bar-hint{display:none}.manual-bar-label{flex:1}}
.token-menu{position:fixed;top:auto;left:auto;z-index:71;min-width:280px}
.token-menu-head{font-size:var(--fs-overline);font-weight:var(--fw-overline);color:var(--color-muted);padding:6px 13px 4px}
.token-menu .popover-item--active{background:var(--color-subtle)}
.token-menu-label{flex:0 0 auto}
.token-menu-hint{margin-left:auto;font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted)}
.fill-btn--inert{cursor:default}
.sec-kebab-wrap{display:none;position:relative}
.sec-kebab{display:flex;align-items:center;justify-content:center;width:30px;height:30px;border:none;border-radius:50%;background:none;color:var(--color-muted);cursor:pointer}
.sec-kebab:hover,.sec-kebab[aria-expanded="true"]{background:var(--color-subtle);color:var(--color-text)}
.sec-kebab-pop{top:calc(100% + 6px);right:0;left:auto;min-width:250px;max-height:none}
.sec-kebab-mark{display:flex;align-items:center;gap:7px;padding:6px 13px;font-size:var(--fs-caption);color:var(--color-muted)}
@media (max-width: 768px), (hover: none){
  .sec-kebab-wrap{display:inline-flex;margin-left:auto}
  .section-head .sec-actions,.sec-marks{display:none}
}
/* v10: režim anotací (sekční feedback) */
.annot-window{padding:0 0 0 14px}
.annot-visit{padding:12px 13px 2px}
.annot-visit-name{font-size:var(--fs-heading);font-weight:var(--fw-heading);color:var(--color-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.annot-visit-meta{font-size:var(--fs-caption);color:var(--color-muted);margin-top:2px}
@media (max-width: 768px){.annot-visit{display:none}}
.annot-versions .visit-item{display:flex;align-items:center;gap:8px}
.annot-vcount{margin-left:auto;display:inline-flex;align-items:center;gap:3px;font-size:var(--fs-caption);color:var(--color-muted)}
.annot-diff-toggle{margin-left:8px}
.hist-diffbar{width:min(860px,100%);margin:0 auto 10px;display:flex}
.hist-diffbar .annot-diff-toggle{margin-left:0}
.annot-diff-toggle--on{background:var(--color-action);border-color:var(--color-action)}
.annot-changed{font-size:var(--fs-overline);font-weight:var(--fw-overline);color:var(--color-muted);background:var(--color-subtle);border-radius:var(--r-xs);padding:1px 7px}
.annot-diffbody{white-space:pre-wrap}
.annot-ins{background:var(--color-success-tint);color:inherit;text-decoration:none;border-radius:2px}
.annot-del{background:var(--color-destructive-tint);color:var(--color-destructive);border-radius:2px}
.annot-main{flex:1;min-width:0}
.annot-preview{padding:28px 30px 110px}
.annot-doc{margin:0 auto;width:min(820px,100%)}
.annot-body{user-select:text;cursor:text}
.annot-section .section-head{min-height:28px}
.annot-secbtn{margin-left:auto;display:inline-flex;align-items:center;gap:4px;border:none;background:none;border-radius:var(--r-pill);padding:4px 10px;font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted);cursor:pointer;opacity:0;transition:opacity var(--ease),background var(--ease)}
.annot-section:hover .annot-secbtn,.annot-secbtn:focus-visible{opacity:1}
.annot-secbtn:hover{background:var(--color-subtle);color:var(--color-text)}
.annot-mark{background:var(--color-warning-tint);color:inherit;border-bottom:2px solid var(--color-warning);border-radius:2px;cursor:pointer;padding:0 1px}
.annot-mark--critical{background:var(--color-destructive-tint);border-bottom-color:var(--color-destructive)}
.annot-mark--active{box-shadow:0 0 0 2px var(--color-text)}
.annot-mark--draft{background:var(--color-action);border-bottom:2px dashed var(--color-text)}
.annot-bubble{position:fixed;z-index:80;transform:translate(-50%,-100%);display:inline-flex;align-items:center;gap:6px;border:none;border-radius:var(--r-pill);background:var(--color-text);color:var(--color-panel);padding:8px 14px;font-size:var(--fs-caption);font-weight:var(--fw-strong);box-shadow:var(--shadow-pop);cursor:pointer}
.annot-dock{gap:8px;padding:12px 18px;font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted)}
.annot-detail{min-height:0}
.annot-detail-inner{gap:10px}
.annot-panel-note{margin:0;font-size:var(--fs-caption);color:var(--color-muted)}
.annot-change{margin-top:8px;font-size:var(--fs-caption);line-height:1.5}
.annot-change-btn{margin:0 4px;vertical-align:1px;user-select:none;white-space:nowrap;line-height:1.4}
.annot-list{flex:1;min-height:0;display:flex;flex-direction:column;gap:10px;padding:2px 2px 20px}
.annot-card{border:1.5px solid var(--color-line);border-radius:var(--r-lg);padding:12px 14px;background:var(--color-panel);cursor:pointer;transition:border-color var(--ease),box-shadow var(--ease)}
.annot-card:hover{border-color:var(--color-muted)}
.annot-card--active{border-color:var(--color-text);box-shadow:0 0 0 1px var(--color-text)}
.annot-card--draft{cursor:default;border-color:var(--color-text);background:var(--color-subtle)}
.annot-card-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.annot-sec{font-size:var(--fs-strong);font-weight:var(--fw-strong)}
.annot-card-what{font-size:var(--fs-caption);color:var(--color-muted)}
.annot-card-tools{margin-left:auto;display:inline-flex;gap:2px}
.annot-tool{display:flex;align-items:center;justify-content:center;width:28px;height:28px;border:none;border-radius:50%;background:none;color:var(--color-muted);cursor:pointer}
.annot-tool:hover{background:var(--color-subtle);color:var(--color-text)}
.annot-tool--danger:hover{background:var(--color-destructive-tint);color:var(--color-destructive)}
.annot-quote{margin:8px 0 0;padding:2px 0 2px 10px;border-left:3px solid var(--color-warning);font-size:var(--fs-caption);color:var(--color-text);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.annot-comment{margin-top:8px;font-size:var(--fs-body);white-space:pre-wrap}
.annot-time{margin-top:6px;font-size:var(--fs-caption);color:var(--color-muted)}
.annot-cats{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.annot-cat{display:inline-flex;align-items:center;gap:5px;border:1px solid var(--color-line);border-radius:var(--r-xs);background:var(--color-panel);color:var(--color-text);padding:4px 10px;font-size:var(--fs-caption);font-weight:var(--fw-caption);cursor:pointer;transition:background var(--ease),border-color var(--ease)}
.annot-cat:hover{background:var(--color-subtle)}
.annot-cat--on{background:var(--color-action);border-color:var(--color-action)}
.annot-cat--critical.annot-cat--on{background:var(--color-destructive-tint);border-color:var(--color-destructive-tint);color:var(--color-destructive)}
.annot-cat--static{cursor:default;padding:1px 7px}
.annot-text{margin-top:10px}
.annot-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:10px}
.annot-actions .btn-outline,.annot-actions .btn-dark{padding:8px 16px}
.annot-actions .btn-dark:disabled{opacity:.45;cursor:not-allowed}
.annot-empty{padding:18px 6px;font-size:var(--fs-caption);color:var(--color-muted)}
@media (max-width: 768px){
  .annot-window{flex-direction:column;padding:0}
  .annot-preview{padding:16px 14px 24px}
  .annot-detail.detail-panel{position:static;transform:none;width:auto;max-height:46vh;overflow:visible}
  .annot-detail-inner{width:auto;margin:0;border-radius:0;border-width:1px 0 0}
  .annot-dock{display:none}
  .annot-secbtn{opacity:1}
}
@media (hover: none){.annot-secbtn{opacity:1}}
.fmt-bubble{position:fixed;z-index:70;transform:translate(-50%,-100%);display:flex;align-items:center;gap:2px;background:var(--color-text);border-radius:var(--r-md);padding:4px;box-shadow:var(--shadow-pop)}
.fmt-bubble-btn{display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:var(--r-sm);border:none;background:transparent;color:var(--color-panel);cursor:pointer;transition:background var(--ease)}
.fmt-bubble-btn:hover{background:var(--color-on-inverse-hover)}
.fmt-bubble-div{width:1px;height:16px;background:var(--color-on-inverse-line);margin:0 3px}
.ic-magic{position:relative;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0}
.ic-magic-spark{position:absolute;top:-6px;left:-7px}
.prompt-bar{display:flex;align-items:center;gap:10px}
.prompt-bar .dictate-field{flex:1;min-width:0}
.prompt-bar .btn-outline,.prompt-bar .btn-dark{height:42px;padding-top:0;padding-bottom:0;white-space:nowrap;box-sizing:border-box}
.dict-card{position:relative;width:min(820px,100%);margin:10px auto 0;background:var(--color-panel);border:1px solid var(--color-line);border-radius:var(--r-pill);padding:8px 56px;display:flex;align-items:center;justify-content:center;gap:12px;min-height:42px;box-sizing:border-box}
.dict-card-hint{font-size:var(--fs-label);font-weight:var(--fw-label);color:var(--color-text);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.change-card{width:min(820px,100%);margin:10px auto 0;background:var(--color-panel);border:1px solid var(--color-line);border-radius:var(--r-xl);padding:8px 10px 10px 16px;display:flex;flex-direction:column;gap:6px;box-sizing:border-box;animation:fadeSwap .2s ease}
.change-card-row{display:flex;align-items:center;flex-wrap:wrap;gap:10px 14px;min-height:34px}
.change-diff{margin:0;font-size:var(--fs-label);font-weight:var(--fw-label);line-height:var(--lh-ui);color:var(--color-text)}
.change-diff-sec{font-weight:var(--fw-strong);color:var(--color-muted)}
.change-diff del{color:var(--color-muted);background:var(--color-subtle);text-decoration:line-through;border-radius:var(--r-xs);padding:0 3px}
.change-diff ins{text-decoration:none;background:var(--color-success-tint);color:var(--color-success);border-radius:var(--r-xs);padding:0 3px}
.change-card-what{display:inline-flex;align-items:center;gap:7px;font-size:var(--fs-strong);font-weight:var(--fw-strong);color:var(--color-text);white-space:nowrap}
.change-card-check{color:var(--color-success);background:var(--color-success-tint);border-radius:50%;padding:3px;box-sizing:content-box}
.change-card-q{flex:1;min-width:220px;font-size:var(--fs-label);font-weight:var(--fw-label);color:var(--color-text)}
.change-card-rule{color:var(--color-muted)}
.change-card-actions{display:inline-flex;align-items:center;gap:8px;margin-left:auto}
.change-card-actions .btn-outline{height:38px;padding:0 16px;font-size:var(--fs-label);font-weight:var(--fw-label);box-sizing:border-box;white-space:nowrap}
.change-card-close{width:34px;height:34px;margin-left:auto}
.toast--progress{background:var(--color-muted)}
.dict-card > .tip{position:absolute;right:10px;top:50%;transform:translateY(-50%)}
.dict-card .dict-wave{width:92px}
.dict-card .dict-wave .waveform{width:92px}
.dict-live-label{font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-live)}
.dict-start{display:inline-flex;align-items:center;gap:7px;height:42px;padding:0 16px;border-radius:var(--r-pill);border:none;background:var(--color-record-tint);color:var(--color-text);font-weight:var(--fw-strong);font-size:var(--fs-strong);cursor:pointer;transition:background var(--ease)}
.dict-start:hover{background:var(--color-record-tint-hover)}
.dictate-field--wide{border-radius:var(--r-pill);padding:4px 16px 4px 5px;height:42px;box-sizing:border-box}
.dictate-field--wide input{padding-left:6px}
.dict-send{width:34px;height:34px;border-radius:50%;border:none;background:var(--color-text);color:var(--color-panel);display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;transition:filter var(--ease)}
.dict-send:hover{filter:brightness(1.12)}
.dict-send:disabled{opacity:.35;cursor:default}
.fmt-bar{display:inline-flex;align-items:center;gap:4px;margin-left:auto}
.fmt-btn{display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:var(--r-sm);border:1px solid var(--color-line);background:var(--color-panel);color:var(--color-text);font-size:var(--fs-caption);font-weight:var(--fw-caption);cursor:pointer;transition:background var(--ease)}
.fmt-btn:hover{background:var(--color-subtle)}
.fmt-div{width:1px;height:16px;background:var(--color-line);margin:0 3px}
.edit-bar{display:flex;justify-content:flex-end;gap:10px;margin-top:6px;padding-top:14px;border-top:1px solid var(--color-line)}
.copy-btn{display:inline-flex;align-items:center;gap:6px;border:1.5px solid var(--color-line);background:none;border-radius:var(--r-pill);padding:8px 15px;font-size:var(--fs-label);font-weight:var(--fw-label);color:var(--color-text);transition:background var(--ease)}
.copy-btn:hover{background:var(--color-subtle)}
.copy-btn--small{border:none;padding:4px 8px;font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted);letter-spacing:.02em}
.copy-btn--small:hover{color:var(--color-text);background:var(--color-subtle)}

/* --- version history --- */
.hist-heading{width:min(780px,100%);margin:16px auto 0;display:flex;align-items:center;gap:10px;font-size:var(--fs-title);font-weight:var(--fw-title);color:var(--color-text)}
.hist-card{background:transparent;border:1.5px solid var(--color-line);border-radius:var(--r-lg);padding:16px 22px 12px;width:min(780px,100%);margin:0 auto}

/* --- skeleton --- */
.skel-lines{display:flex;flex-direction:column;gap:9px}
.skel{height:13px;border-radius:var(--r-sm);background:linear-gradient(90deg,var(--color-subtle) 25%,var(--color-subtle) 37%,var(--color-subtle) 63%);background-size:800px 100%;animation:shimmer 1.4s infinite linear}
@keyframes shimmer{0%{background-position:-400px 0}100%{background-position:400px 0}}
@media (prefers-reduced-motion: reduce){.skel{animation:none}}

/* --- feedback --- */
.feedback-card{margin-top:16px;background:var(--color-subtle);border-radius:var(--r-lg);padding:15px 18px}
.feedback-card--sent{display:flex;align-items:center;gap:9px;font-weight:var(--fw-strong);color:var(--color-success);background:var(--color-success-tint)}
.feedback-title{font-size:var(--fs-body);font-weight:var(--fw-body);margin-bottom:10px}
.stars{display:flex;gap:4px}
.star{border:none;background:none;color:var(--color-muted);padding:2px;transition:color var(--ease),transform var(--ease)}
.star:hover{transform:scale(1.12)}
.star--on{color:var(--color-warning)}
.feedback-text{width:100%;margin-top:12px;border:1.5px solid var(--color-line);border-radius:var(--r-md);padding:10px 13px;font-size:var(--fs-strong);font-weight:var(--fw-strong);color:var(--color-text);resize:vertical;outline:none;background:var(--color-panel)}
.feedback-actions{display:flex;justify-content:flex-end;margin-top:10px}

/* --- popovers --- */
.backdrop{position:fixed;inset:0;z-index:30}
.popover{--r-parent:var(--r-lg);--pad-parent:6px;position:absolute;top:calc(100% + 6px);left:0;z-index:31;background:var(--color-panel);border:1px solid var(--color-line);border-radius:var(--r-lg);box-shadow:var(--shadow-pop);padding:6px;min-width:220px;max-height:300px;overflow-y:auto}
.popover--up{top:auto;bottom:calc(100% + 8px)}
.popover--right{left:auto;right:0}
.popover-item{display:flex;align-items:center;gap:9px;width:100%;border:none;background:none;text-align:left;padding:10px 13px;font-size:var(--fs-strong);font-weight:var(--fw-strong);color:var(--color-text)}
.popover-item:hover{background:var(--color-subtle)}
.popover-item--active{background:var(--color-action)}
.popover-item--danger{color:var(--color-destructive)}
.popover-item--danger:hover{background:var(--color-destructive-tint)}
.popover--wide{min-width:300px;max-width:320px}
.popover-item--rich{align-items:flex-start}
.popover-item--rich > svg{flex-shrink:0;margin-top:2px}
.pi-text{display:flex;flex-direction:column;gap:2px;min-width:0}
.pi-name{font-weight:var(--fw-strong)}
.pi-desc{font-size:var(--fs-overline);font-weight:var(--fw-overline);color:var(--color-muted);line-height:var(--lh-ui);white-space:normal;text-align:left}

/* --- tooltips --- */
.tip{position:relative;display:inline-flex}
.tip-bubble{position:absolute;left:50%;bottom:calc(100% + 9px);transform:translateX(-50%) translateY(4px);width:250px;background:var(--color-text);color:var(--color-panel);font-size:var(--fs-caption);font-weight:var(--fw-caption);line-height:var(--lh-ui);padding:9px 12px;border-radius:var(--r-md);opacity:0;pointer-events:none;transition:opacity var(--ease) ease,transform var(--ease) ease;z-index:40;text-align:left}
.tip:hover .tip-bubble{opacity:1;transform:translateX(-50%) translateY(0)}

/* --- detail panel --- */
.detail-panel{width:0;flex-shrink:0;overflow:hidden;transition:width .32s cubic-bezier(.4,0,.2,1);display:flex}
.detail-panel--open{width:392px}
.detail-inner{--r-parent:var(--r-xl);--pad-parent:var(--pad-panel);width:376px;flex-shrink:0;background:var(--color-panel);border:1px solid var(--color-line);border-radius:var(--r-xl);margin:14px 16px 14px 0;padding:var(--pad-panel);display:flex;flex-direction:column;gap:14px;overflow-y:auto}
.detail-head{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}
.detail-kind{font-size:var(--fs-overline);font-weight:var(--fw-overline);letter-spacing:.05em;text-transform:uppercase;color:var(--color-muted)}
.detail-title{font-size:var(--fs-heading);font-weight:var(--fw-heading);color:var(--color-text);margin-top:3px;word-break:break-word}
.player{display:flex;align-items:center;gap:12px;background:var(--color-record-tint);border-radius:var(--r-lg);padding:13px 15px}
.play-btn{width:44px;height:44px;border-radius:50%;border:none;background:var(--color-record);color:var(--color-on-record);display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:filter var(--ease)}
.play-btn:hover{filter:brightness(1.05)}
.player-track{flex:1;height:6px;border-radius:var(--r-xs);background:var(--color-record-tint-hover);position:relative;overflow:hidden}
.player-fill{position:absolute;top:0;bottom:0;left:0;background:var(--color-live);border-radius:var(--r-xs);transition:width .9s linear}
.player-time{font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-text);font-variant-numeric:tabular-nums;white-space:nowrap}
.detail-section-label{font-size:var(--fs-caption);font-weight:var(--fw-caption);letter-spacing:.05em;text-transform:uppercase;color:var(--color-muted)}
.transcript{display:flex;flex-direction:column;gap:12px}
.turn{display:flex;flex-direction:column;gap:4px}
.turn-head{display:flex;align-items:center;gap:8px}
.speaker{font-size:var(--fs-overline);font-weight:var(--fw-overline);border-radius:var(--r-xs);padding:2px 9px}
.speaker--dr{background:var(--color-action);color:var(--color-text)}
.speaker--pt{background:var(--color-record-tint-hover);color:var(--color-text)}
.turn-time{font-size:var(--fs-overline);font-weight:var(--fw-overline);color:var(--color-muted);font-variant-numeric:tabular-nums}
.turn-text{font-size:var(--fs-strong);font-weight:var(--fw-strong);line-height:var(--lh-ui);color:var(--color-text)}
.detail-note{font-size:var(--fs-strong);font-weight:var(--fw-strong);line-height:var(--lh-body);color:var(--color-text);background:var(--color-subtle);border-radius:var(--r-lg);padding:14px 16px;white-space:pre-line}
.detail-imgprev{height:220px;border-radius:var(--r-lg);background:linear-gradient(135deg,var(--color-action),var(--color-warning-tint));display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;color:var(--color-muted);font-size:var(--fs-caption);font-weight:var(--fw-caption);padding:0 16px;text-align:center}
.detail-pdfpage{border:1px solid var(--color-line);border-radius:var(--r-md);background:var(--color-panel);padding:18px 16px;display:flex;flex-direction:column;gap:8px}
.pdf-line{height:9px;border-radius:var(--r-sm);background:var(--color-subtle)}
.detail-caption{font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted)}
.detail-head-left{display:flex;align-items:flex-start;gap:8px;min-width:0}
.detail-back{width:34px;height:34px;flex-shrink:0}
.ilist{display:flex;flex-direction:column;gap:6px}
.ilist-row{display:flex;align-items:center;gap:11px;width:100%;border:1px solid var(--color-line);background:none;border-radius:var(--r-md);padding:10px 12px;text-align:left;transition:background var(--ease);color:var(--color-text)}
.ilist-row:hover{background:var(--color-subtle)}
.ilist-ic{width:34px;height:34px;border-radius:var(--r-md);background:var(--color-subtle);display:flex;align-items:center;justify-content:center;flex-shrink:0}
.ilist-text{display:flex;flex-direction:column;gap:1px;min-width:0;flex:1}
.ilist-name{font-size:var(--fs-strong);font-weight:var(--fw-strong)}
.ilist-sub{font-size:var(--fs-overline);font-weight:var(--fw-overline);color:var(--color-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}

.note-edit-area{width:100%;min-height:130px;background:var(--color-panel);border:1.5px solid var(--color-line);border-radius:var(--r-md);padding:11px 13px;font-size:var(--fs-strong);font-weight:var(--fw-strong);line-height:var(--lh-ui);color:var(--color-text);resize:vertical;outline:none;font-family:inherit}
.note-edit-area:focus{border-color:var(--color-accent)}
.detail-actions{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px}
.act-btn{display:inline-flex;align-items:center;gap:7px;border:none;border-radius:var(--r-pill);background:var(--color-action);color:var(--color-text);padding:9px 16px;font-size:var(--fs-label);font-weight:var(--fw-label);cursor:pointer;transition:background var(--ease)}
.act-btn:hover{background:var(--color-action-hover)}
.act-btn:disabled{opacity:.5;cursor:default}
.act-btn--danger{background:var(--color-destructive-tint);color:var(--color-destructive)}
.act-btn--danger:hover{background:var(--color-destructive-tint-hover)}

/* --- provenance (odkud se to vzalo) --- */
.sel-popup{position:fixed;transform:translate(-50%,-100%);margin-top:-10px;z-index:55;display:flex;align-items:center;gap:7px;background:var(--color-panel);border:1px solid var(--color-line);border-radius:var(--r-pill);padding:9px 16px;font-size:var(--fs-strong);font-weight:var(--fw-strong);color:var(--color-text);box-shadow:var(--shadow-pop);cursor:pointer;white-space:nowrap;animation:fadeSwap var(--ease) ease}
.sel-popup:hover{background:var(--color-subtle)}
.src-quote{background:var(--color-warning-tint);border-left:3px solid var(--color-warning-strong);border-radius:var(--r-md);padding:11px 13px;font-size:var(--fs-label);font-weight:var(--fw-label);line-height:var(--lh-ui);color:var(--color-text);display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
.src-card{border:1px solid var(--color-line);border-radius:var(--r-md);padding:13px 14px;display:flex;flex-direction:column;gap:10px}
.src-card-head{display:flex;align-items:center;gap:10px}
.src-card-title{display:flex;flex-direction:column;min-width:0;flex:1}
.src-thumb--audio{background:var(--color-record-tint)}
.src-thumb--note{background:var(--color-action)}
.src-badge{font-size:var(--fs-overline);font-weight:var(--fw-overline);border-radius:var(--r-xs);padding:3px 9px;white-space:nowrap}
.src-badge--exact{background:var(--color-success-tint);color:var(--color-success)}
.src-badge--para{background:var(--color-action);color:var(--color-text)}
.src-excerpt{margin:0;border-left:2.5px solid var(--color-line);padding:2px 0 2px 11px;display:flex;flex-direction:column;gap:6px}
.src-excerpt p{font-size:var(--fs-label);font-weight:var(--fw-label);line-height:var(--lh-ui);color:var(--color-text)}
.src-open{display:inline-flex;align-items:center;gap:4px;align-self:flex-start;border:none;background:none;color:var(--color-text);font-size:var(--fs-caption);font-weight:var(--fw-caption);padding:4px 0;cursor:pointer}
.src-open:hover{text-decoration:underline}

/* --- v4: vstupy konceptu v obsahové ploše --- */
.ilist-adds{display:flex;gap:7px;margin-bottom:6px}
.ilist-adds .input-btn{flex:1;justify-content:center;padding:9px 6px;font-size:var(--fs-caption);font-weight:var(--fw-caption)}
.ilist-regen{margin-top:12px;width:100%;justify-content:center}
.ilist-row{cursor:pointer}
.ilist-del{display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:50%;border:none;background:transparent;color:var(--color-muted);cursor:pointer;flex-shrink:0;transition:background var(--ease),color var(--ease)}
.ilist-del:hover{background:var(--color-destructive-tint);color:var(--color-destructive)}
.typeselect-pencil{width:30px;height:30px;margin-left:2px}
.int-grid{width:min(820px,100%);margin:6px auto 0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-content:start}
.int-group-caption{width:min(820px,100%);margin:22px auto 0;font-size:var(--fs-body);font-weight:var(--fw-body);line-height:var(--lh-ui);color:var(--color-text)}
.add-card{display:flex;align-items:center;gap:13px;padding:var(--pad-card);text-align:left;font:inherit;color:inherit;cursor:pointer;background:transparent;border:1.5px dashed var(--color-line);border-radius:var(--r-lg);transition:background var(--ease),border-color var(--ease)}
.add-card:hover{background:var(--color-panel);border-color:var(--color-accent)}
.radio-list{display:flex;flex-direction:column;gap:4px}
.radio-row{display:flex;align-items:center;gap:10px;border:none;background:none;padding:7px 2px;font-size:var(--fs-strong);font-weight:var(--fw-strong);color:var(--color-text);cursor:pointer;text-align:left;border-radius:var(--r-sm)}
.radio-row:hover{background:var(--color-subtle)}
.int-card{background:var(--color-panel);border:1px solid var(--color-line);border-radius:var(--r-lg);display:flex;flex-direction:column}
.int-card-top{display:flex;gap:13px;padding:var(--pad-card) var(--pad-card) 14px}
.int-ic{display:flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:var(--r-md);background:var(--color-action);color:var(--color-text);flex-shrink:0}
.int-card-txt{display:flex;flex-direction:column;gap:4px;min-width:0}
.int-name{font-size:var(--fs-heading);font-weight:var(--fw-heading);color:var(--color-text)}
.int-desc{font-size:var(--fs-label);font-weight:var(--fw-label);line-height:var(--lh-ui);color:var(--color-muted)}
.int-card-foot{display:flex;align-items:center;justify-content:space-between;border-top:1px solid var(--color-line);padding:12px var(--pad-card)}
.int-status{display:inline-flex;align-items:center;gap:7px;font-size:var(--fs-label);font-weight:var(--fw-label);color:var(--color-muted)}
.int-dot{width:8px;height:8px;border-radius:50%;background:var(--color-muted)}
.int-status--on{color:var(--color-success)}
.int-status--on .int-dot{background:var(--color-success)}
.int-label{display:flex;align-items:center;gap:8px;font-size:var(--fs-label);font-weight:var(--fw-label);color:var(--color-text);margin-top:4px}
.int-badge{font-size:var(--fs-overline);font-weight:var(--fw-overline);background:var(--color-success-tint);color:var(--color-success);border-radius:var(--r-xs);padding:2px 9px}
.int-input{width:100%;border:1.5px solid var(--color-line);border-radius:var(--r-md);padding:10px 13px;font-size:var(--fs-strong);font-weight:var(--fw-strong);color:var(--color-text);font-family:inherit;outline:none;background:var(--color-panel);transition:border-color var(--ease)}
.int-input:focus,.int-input:focus-within{border-color:var(--color-accent)}
.int-input--row{display:flex;align-items:center;gap:6px;padding:2px 6px 2px 13px}
.int-input--row input{flex:1;border:none;outline:none;font:inherit;color:var(--color-text);padding:8px 0;background:transparent}
.int-eye{display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:var(--r-sm);border:none;background:transparent;color:var(--color-muted);cursor:pointer}
.int-eye:hover{background:var(--color-subtle)}
.int-caption{font-size:var(--fs-caption);font-weight:var(--fw-caption);line-height:var(--lh-ui);color:var(--color-muted)}
.int-caption code{background:var(--color-subtle);border-radius:var(--r-sm);padding:1px 5px;font-size:var(--fs-overline);font-weight:var(--fw-overline)}
.int-info{background:var(--color-action);border-radius:var(--r-md);padding:12px 14px;font-size:var(--fs-label);font-weight:var(--fw-label);line-height:var(--lh-ui);color:var(--color-text)}
.int-steps{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px;font-size:var(--fs-label);font-weight:var(--fw-label);line-height:var(--lh-ui);color:var(--color-text)}
.int-actions{display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-top:6px}
.int-actions .btn-dark{padding:9px 16px;font-size:var(--fs-label);font-weight:var(--fw-label)}
.drug-wrap{position:relative;display:inline-flex;vertical-align:baseline}
.drug-chip{display:inline-flex;align-items:center;gap:3px;border:none;background:none;padding:0 2px;border-radius:var(--r-sm);font:inherit;color:var(--color-text);cursor:pointer;text-decoration:underline dotted var(--color-muted);text-decoration-thickness:1.5px;text-underline-offset:3px;transition:background var(--ease),text-decoration-color var(--ease)}
.drug-chip:hover{background:var(--color-subtle);text-decoration-color:var(--color-text)}
.drug-chip svg{color:var(--color-muted)}
.drug-plain{font:inherit}
.drug-pop{left:0;top:calc(100% + 5px);min-width:220px}
.drug-opt{display:flex;align-items:center;gap:10px}
.drug-dot{width:8px;height:8px;border-radius:50%;border:1.5px solid transparent;flex-shrink:0}
.drug-dot--on{background:var(--color-accent);border-color:var(--color-text)}
.fill-muted{color:var(--color-muted);font-style:italic}
.fill-cta{display:inline-flex;align-items:center;gap:6px;vertical-align:baseline}
.fill-btn{display:inline-flex;align-items:center;gap:5px;border:1.5px dashed var(--color-line);background:var(--color-subtle);border-radius:var(--r-pill);padding:2px 10px;font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-text);cursor:pointer;transition:background var(--ease),border-color var(--ease)}
.fill-btn:hover{background:var(--color-subtle);border-color:var(--color-muted)}
.fill-btn--voice{background:var(--color-record-tint);border-color:var(--color-record-hover)}
.fill-btn--voice:hover{background:var(--color-record-tint);border-color:var(--color-live)}
.btn-tint--edit:disabled,.split-main:disabled,.split-caret:disabled{opacity:.55;cursor:default}
.split-wrap{position:relative;display:inline-flex}
.split-main{border-radius:var(--r-pill) 0 0 var(--r-pill) !important;padding:0 14px 0 20px !important}
.split-caret{border-radius:0 var(--r-pill) var(--r-pill) 0 !important;padding:0 11px !important;border-left:1px solid var(--color-on-inverse-line) !important;margin-left:0}
.popover--export{left:auto;right:0;min-width:280px;max-height:min(70vh,440px)}
.popover--actions{min-width:250px;max-height:none;overflow:visible}
.popover-div{height:1px;background:var(--color-line);margin:6px 8px}
.submenu-wrap{position:relative;display:block}
.submenu-wrap > .popover-item{width:100%}
.popover--flyout{position:absolute;right:calc(100% + 6px);left:auto;top:-7px;min-width:240px}
.popover-item--disabled{opacity:.55;cursor:default;display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:9px 12px;font-size:var(--fs-strong);font-weight:var(--fw-strong);color:var(--color-text)}
.popover-item--disabled .exp-caption{padding-left:24px}
.concept-kebab{position:absolute;top:8px;right:6px;z-index:5}
.exp-item{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.exp-item--disabled{padding:9px 12px;color:var(--color-muted);opacity:.75;font-size:var(--fs-strong);font-weight:var(--fw-strong)}
.exp-caption{flex-basis:100%;font-size:var(--fs-overline);font-weight:var(--fw-overline);color:var(--color-muted);padding-left:26px;margin-top:-4px}
.exp-current{margin-left:auto;display:inline-flex;align-items:center;gap:4px;font-size:var(--fs-overline);font-weight:var(--fw-overline);color:var(--color-muted)}
.typeselect-title{display:inline-flex;align-items:center;gap:9px;border:none;background:none;font:inherit;color:inherit;cursor:pointer;padding:3px 10px 3px 8px;margin-left:-8px;border-radius:var(--r-md);transition:background var(--ease)}
.typeselect-title:hover{background:var(--color-subtle)}
.tst-pencil{color:var(--color-muted);margin-left:1px}
.report-title .typeselect-wrap{display:inline-flex;position:relative}
.concept-hero{width:min(820px,100%);margin:auto;display:flex;flex-direction:column;align-items:flex-start;text-align:left;gap:2px}
@keyframes nudgeX{0%,100%{transform:none}20%{transform:translateX(-7px)}40%{transform:translateX(6px)}60%{transform:translateX(-4px)}80%{transform:translateX(2px)}}
@keyframes nudgeHi{0%,35%{background:var(--color-action)}100%{background:transparent}}
.concept-hero--nudge{animation:nudgeX .45s ease}
.concept-hero--nudge h1,.concept-hero--nudge .concept-hero-sub{animation:nudgeHi 1.1s ease;border-radius:var(--r-sm);box-decoration-break:clone}
@media (prefers-reduced-motion: reduce){.concept-hero--nudge{animation:none}}
.concept-hero h1{font-size:var(--fs-display);font-weight:var(--fw-display);letter-spacing:-.01em;line-height:var(--lh-display);color:var(--color-text);margin-bottom:3px}
.concept-hero-sub{display:block;font-size:var(--fs-strong);font-weight:var(--fw-strong);line-height:var(--lh-ui);color:var(--color-muted)}
.concept-hero-input{max-width:460px}
.empty-hint--draft{width:min(820px,100%);margin:0 auto;display:flex;flex-direction:column;align-items:flex-start;text-align:left;gap:10px;color:var(--color-muted);font-size:var(--fs-body);font-weight:var(--fw-body);line-height:var(--lh-body);padding:0 0 4px 4px}
.empty-hint--draft p{max-width:520px}
.empty-hint--draft .empty-hint-arrow{margin-left:8px}
.empty-hint-arrow{color:var(--color-muted);animation:hintBounce 1.6s ease-in-out infinite}
@keyframes hintBounce{0%,100%{transform:translateY(0)}50%{transform:translateY(7px)}}
@media (prefers-reduced-motion: reduce){.empty-hint-arrow{animation:none}}
.composer-bottom--v3.composer-bottom--concept .composer-actions{gap:8px}
.composer-bottom--v3.composer-bottom--concept .composer-actions .input-btn{width:auto;height:42px;box-sizing:border-box;padding:0 16px;border-radius:var(--r-pill);gap:7px;justify-content:center}
.composer-bottom--v3.composer-bottom--concept .input-btn .ib-label{display:inline}
.cinputs-card{background:var(--color-panel);border:1px solid var(--color-line);border-radius:var(--r-lg);padding:14px 16px;width:min(820px,100%);margin:0 auto}
.cinputs-footer{display:flex;justify-content:flex-end;margin-top:10px;padding-top:12px;border-top:1px solid var(--color-line)}
.cinputs-head{display:flex;align-items:center;gap:8px;font-size:var(--fs-strong);font-weight:var(--fw-strong);color:var(--color-text);margin-bottom:8px}
.cinputs-clear{margin-left:auto;padding:7px 13px;font-size:var(--fs-caption);font-weight:var(--fw-caption)}
.cinputs-count{font-size:var(--fs-overline);font-weight:var(--fw-overline);background:var(--color-action);border-radius:var(--r-xs);padding:2px 9px}
.cinputs-row{display:flex;align-items:center;gap:11px;padding:9px 8px;border-radius:var(--r-md);cursor:pointer;transition:background var(--ease)}
.cinputs-row:hover{background:var(--color-subtle)}
.cinputs-row--active{background:var(--color-subtle)}
.cinputs-ic{display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:var(--r-md);flex-shrink:0}
.cinputs-ic--audio{background:var(--color-record-tint)}
.cinputs-ic--note{background:var(--color-action)}
.cinputs-ic--file{background:var(--color-action)}
.cinputs-body{display:flex;flex-direction:column;min-width:0;flex:1}
.cinputs-name{font-size:var(--fs-strong);font-weight:var(--fw-strong);color:var(--color-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cinputs-sub{font-size:var(--fs-overline);font-weight:var(--fw-overline);color:var(--color-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cinputs-chev{color:var(--color-muted);flex-shrink:0}
.composer--docked .rec-actions .btn-outline,.composer--docked .rec-actions .btn-dark{height:42px;box-sizing:border-box;padding-top:0;padding-bottom:0}
.cinputs-close{width:34px;height:34px;margin-left:auto}
.cinputs-empty{font-size:var(--fs-label);font-weight:var(--fw-label);color:var(--color-muted);padding:6px 8px 4px;margin:0}
.cinputs-hint{font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted);margin-right:auto}
.cinputs-footer{align-items:center;gap:12px}
.btn-ghost--dirty{background:var(--yellow,var(--color-warning-strong))}
.btn-ghost--dirty:hover{background:var(--color-warning-strong)}
.dirty-dot{width:8px;height:8px;border-radius:50%;background:var(--color-warning);flex-shrink:0}
.rail-btn{position:relative}
.rail-btn .dirty-dot{position:absolute;top:4px;right:4px;box-shadow:0 0 0 2px var(--color-page)}
.popover-item .dirty-dot{margin-left:auto}

/* --- v3 --- */
.toast{position:fixed;right:24px;top:20px;z-index:80;display:flex;align-items:center;gap:8px;background:var(--color-text);color:var(--color-panel);border-radius:var(--r-pill);padding:11px 20px;font-size:var(--fs-strong);font-weight:var(--fw-strong);box-shadow:var(--shadow-pop);animation:toastDown .28s cubic-bezier(.2,.7,.3,1.1)}
/* v7 */
.version-pill--link{display:inline-flex;align-items:center;gap:4px;border:none;background:var(--color-subtle);border-radius:var(--r-pill);padding:2px 8px;cursor:pointer;color:var(--color-text);font-size:var(--fs-caption);font-weight:var(--fw-caption);transition:background var(--ease)}
.version-pill--link:hover{background:var(--color-line)}
.exp-head{padding:8px 12px 4px;font-size:var(--fs-overline);font-weight:var(--fw-overline);color:var(--color-muted)}
.exp-item--connect{flex-wrap:wrap}
.exp-item--connect .exp-caption{color:var(--color-primary,var(--color-text))}
.change-card-undo{height:34px;padding:0 12px;font-size:var(--fs-label);font-weight:var(--fw-label);box-sizing:border-box;display:inline-flex;align-items:center;gap:6px;margin-left:auto}
.change-card-undo + .change-card-close{margin-left:0}
.section--hidden{display:flex;align-items:center;gap:8px;padding:8px 12px;border:1px dashed var(--color-line);border-radius:var(--r-md);color:var(--color-muted);font-size:var(--fs-caption);font-weight:var(--fw-caption)}
.section-hidden-title{font-weight:var(--fw-strong);color:var(--color-text)}
.section-hidden-note{flex:1}
.link-btn{border:none;background:none;padding:0;color:var(--color-text);font-size:var(--fs-caption);font-weight:var(--fw-strong);text-decoration:underline;cursor:pointer}
.sec-hide-wrap{position:relative;display:inline-flex}
.sec-hide{background:var(--color-subtle)}
.sec-hide:hover{background:var(--color-line)}
.sec-hide-pop{top:calc(100% + 6px);right:0;left:auto;min-width:290px}
.section-head .sec-actions:has(.sec-hide-pop){opacity:1}
.codes-collapsed{display:inline-flex;align-items:center;gap:6px;border:1px dashed var(--color-line);background:none;border-radius:var(--r-pill);padding:5px 12px;font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted);cursor:pointer;margin-top:6px}
.codes-collapsed:hover{background:var(--color-subtle)}
.codes-collapsed--card{width:min(780px,100%);justify-content:flex-start;margin:14px auto 0;border-radius:var(--r-xl);padding:14px 18px}
.codes-card-sub{font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted);margin-bottom:6px}
.code-tag--main{border-color:var(--color-text)}
.code-main{font-size:var(--fs-overline);font-weight:var(--fw-overline);letter-spacing:.02em;background:var(--color-text);color:var(--color-panel);border-radius:var(--r-xs);padding:1px 6px;margin-right:4px}
.code-tag[title]{cursor:pointer}
.visit-reason{font-weight:var(--fw-body);color:var(--color-muted)}
@keyframes toastDown{from{transform:translateY(-56px);opacity:0}to{transform:translateY(0);opacity:1}}
.visit-type-ic{display:flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:var(--r-sm);background:var(--color-subtle);color:var(--color-text);flex-shrink:0}
.visit-item{gap:9px}
.concept-badge{font-size:var(--fs-overline);font-weight:var(--fw-overline);letter-spacing:.02em;background:var(--color-warning-tint);color:var(--color-warning);border-radius:var(--r-xs);padding:2px 8px;flex-shrink:0}
.nested,.popover-item{border-radius:max(var(--r-sm),calc(var(--r-parent) - var(--pad-parent)))}
.onb-card{margin-top:12px;border:1px solid var(--color-line);padding:13px 14px;background:var(--color-panel)}
.onb-head{display:flex;align-items:center;justify-content:space-between;font-size:var(--fs-label);font-weight:var(--fw-label);color:var(--color-text);margin-bottom:8px}
.onb-count{font-size:var(--fs-overline);font-weight:var(--fw-overline);color:var(--color-muted)}
.onb-bar{height:5px;border-radius:var(--r-xs);background:var(--color-subtle);overflow:hidden;margin-bottom:10px}
.onb-bar-fill{height:100%;background:var(--color-accent);border-radius:var(--r-xs)}
.onb-list{list-style:none;display:flex;flex-direction:column;gap:7px}
.onb-list li{display:flex;align-items:center;gap:7px;font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-text)}
.onb-list li.onb-done{color:var(--color-muted);text-decoration:line-through;text-decoration-color:var(--color-line)}
.onb-list li.onb-done svg{color:var(--color-success)}
.composer-bottom--v3{align-items:center;gap:10px;flex-wrap:nowrap}
.bottom-spacer{flex:1}
.addmenu-wrap{position:relative;display:inline-flex}
.popover--up{top:auto;bottom:calc(100% + 8px)}
.composer-bottom--v3 .btn-tint--edit,
.composer-bottom--v3 .copy-btn,
.composer-bottom--v3 .btn-dark,
.composer-bottom--v3 .btn-ghost,
.composer-bottom--v3 .typeselect{height:42px;box-sizing:border-box;display:inline-flex;align-items:center}
.composer-bottom--v3 .btn-tint--edit{padding:0 18px;font-size:var(--fs-strong);font-weight:var(--fw-strong)}
.composer-bottom--v3 .copy-btn{padding:0 18px;font-size:var(--fs-strong);font-weight:var(--fw-strong)}
.composer-bottom--v3 .btn-dark{padding:0 20px}
.btn-tint--edit{display:inline-flex;align-items:center;gap:7px;padding:10px 18px;font-size:var(--fs-strong);font-weight:var(--fw-strong)}
.copy-btn--dark{background:var(--color-text);color:var(--color-panel);border:none}
.copy-btn--dark:hover{background:var(--color-text);filter:brightness(1.12)}
.codes-block{margin-top:10px;display:flex;flex-direction:column;gap:8px}
.codes-suggest,.codes-added{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.codes-label{font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted)}
.code-chip{display:inline-flex;align-items:center;gap:4px;border:1px dashed var(--color-muted);background:transparent;border-radius:var(--r-pill);padding:4px 11px;font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-text);cursor:pointer;transition:background var(--ease)}
.code-chip:hover{background:var(--color-subtle)}
.code-chip strong,.code-tag strong{font-weight:var(--fw-strong)}
.code-tag{display:inline-flex;align-items:center;gap:5px;background:var(--color-action);border-radius:var(--r-pill);padding:4px 6px 4px 11px;font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-text)}
.code-x{display:flex;align-items:center;justify-content:center;width:17px;height:17px;border-radius:50%;border:none;background:var(--color-action-hover);color:var(--color-text);cursor:pointer}
.code-x:hover{background:var(--color-destructive);color:var(--color-panel)}
.report-card--side{padding:16px 26px}
.report-card--side .feedback-card{margin-top:0;background:transparent;border-radius:0;padding:0}
.coding-approve{margin-top:4px;padding:9px 16px;font-size:var(--fs-caption);cursor:pointer}
.coding-approve:disabled{opacity:.45;cursor:default}
.coding-hint{font-size:var(--fs-caption);color:var(--color-muted);margin-top:6px}
.coding-stale{display:flex;flex-direction:column;align-items:flex-start;gap:8px;font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-text);background:var(--color-subtle);border-radius:var(--r-md);padding:10px 12px;margin:4px 0 6px}
.coding-picks--stale{opacity:.5}
.codes-card-title{font-size:var(--fs-strong);font-weight:var(--fw-strong);color:var(--color-text);margin-bottom:4px}
.hist-menu-count{margin-left:auto;font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted)}
.hist-window{background:var(--color-page);width:100vw;height:100vh;height:100dvh;display:flex;overflow:hidden;padding:0 0 0 14px;box-sizing:border-box}
.hist-window .hist-panel{display:flex;width:296px;flex-shrink:0}
.hist-back{display:flex;align-items:center;gap:8px;width:100%;padding:12px 13px;border:none;border-radius:var(--r-pill);background:var(--color-action);color:var(--color-text);font-size:var(--fs-strong);font-weight:var(--fw-strong);cursor:pointer;transition:background var(--ease)}
.hist-back:hover{background:var(--color-action-hover)}
.hist-list{display:flex;flex-direction:column;overflow-y:auto;min-height:0}
.hist-main{flex:1;min-width:0;position:relative;display:flex}
.hist-close{position:absolute;top:18px;right:22px;z-index:2}
.hist-preview{flex:1;min-width:0;overflow-y:auto;padding:22px 30px 110px 26px}
.hist-preview .report-card{margin:0 auto;width:min(860px,100%)}
.hist-dock{position:absolute;left:50%;bottom:20px;transform:translateX(-50%);display:flex;align-items:center;gap:8px;background:var(--color-panel);border-radius:var(--r-pill);box-shadow:var(--shadow-float);padding:8px;white-space:nowrap}
.hist-dock .btn-outline,.hist-dock .btn-dark{height:42px;padding:0 18px;white-space:nowrap;box-sizing:border-box}
.report-chips{display:inline-flex;align-items:center;gap:6px;margin-left:4px}
.meta-chip-count{color:var(--color-muted);margin-left:2px}
.meta-chip-notes{display:inline-flex;align-items:center;gap:3px;margin-left:6px}
@media (max-width: 768px){
  .hist-window{flex-direction:column;padding:0}
  .hist-window .hist-panel{width:auto;margin:0;border-radius:0;border-width:0 0 1px;padding:8px 10px;flex-direction:column;gap:6px}
  .hist-back{padding:9px 12px;font-size:var(--fs-label);font-weight:var(--fw-label);width:auto;align-self:flex-start;padding-right:44px}
  .hist-panel .group-label{display:none}
  .hist-list{flex-direction:row;overflow-x:auto;gap:4px}
  .hist-list .visit-item{width:auto;flex-shrink:0;padding:7px 11px}
  .hist-list .visit-meta{display:none}
  .hist-close{position:fixed;top:8px;right:8px}
  .hist-main{flex-direction:column;min-height:0}
  .hist-dock{left:12px;right:12px;bottom:12px;transform:none;justify-content:flex-end}
  .hist-dock .btn-dark{flex:1;justify-content:center}
  .hist-btn-label{display:none}
  .hist-preview{padding:10px 10px 96px}
}

.dictate-bar{display:flex;align-items:center;gap:10px}
.dictate-field{flex:1;display:flex;align-items:center;gap:9px;border:1.5px solid var(--color-line);border-radius:var(--r-lg);padding:6px 6px 6px 14px;background:var(--color-panel);transition:border-color var(--ease)}
.dictate-field:focus-within{border-color:var(--color-accent)}
.dictate-field--on{border-color:var(--color-live)}
.dictate-field input{flex:1;border:none;outline:none;font-size:var(--fs-strong);font-weight:var(--fw-strong);color:var(--color-text);font-family:inherit;background:transparent;padding:7px 0}
.dictate-field input::placeholder{color:var(--color-muted)}
.gen-progress{margin-top:10px;height:6px;border-radius:var(--r-xs);background:var(--color-subtle);overflow:hidden}
.gen-progress-fill{height:100%;border-radius:var(--r-xs);background:var(--color-accent);transition:width .3s ease}
.btn-outline{display:inline-flex;align-items:center;gap:7px;border:1.5px solid var(--color-muted);background:var(--color-panel);border-radius:var(--r-pill);padding:10px 18px;font-size:var(--fs-strong);font-weight:var(--fw-strong);color:var(--color-text);cursor:pointer;transition:background var(--ease)}
.btn-outline:hover{background:var(--color-subtle)}
.dictate-wave{display:flex;align-items:center;gap:8px;flex-shrink:0}
.dictate-wave .waveform{flex:none;width:74px;height:26px;gap:2px;overflow:hidden}
.dictate-wave .wavebar{width:2.5px;max-height:22px}
.rec-dot{width:9px;height:9px;border-radius:50%;background:var(--color-live);animation:recpulse 1.2s ease-in-out infinite;flex-shrink:0}
.dict-cluster{display:flex;align-items:center;gap:9px;flex-shrink:0;padding-right:4px}
.dict-stop{width:28px;height:28px;border-radius:50%;border:1px solid var(--color-record-hover);background:var(--color-record-tint);color:var(--color-text);display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;transition:filter var(--ease)}
.dict-stop:hover{filter:brightness(1.08)}
.dict-timer{font-size:var(--fs-label);font-weight:var(--fw-label);color:var(--color-live);font-variant-numeric:tabular-nums}
.dict-wave{display:flex;align-items:center;width:52px;overflow:hidden}
.dict-wave .waveform{flex:none;width:52px;height:20px;gap:2px}
.dict-wave .wavebar{width:2.5px;max-height:16px}
.dict-status{display:flex;align-items:center;gap:6px;font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted);white-space:nowrap}
.spin{animation:dictspin 1s linear infinite}
@keyframes dictspin{to{transform:rotate(360deg)}}
.dict-mic{width:32px;height:32px;border-radius:50%;border:none;background:var(--color-record-tint);color:var(--color-text);display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;transition:background var(--ease)}
.dict-mic:hover{background:var(--color-record-tint-hover)}
.dictate-mic2{display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:50%;border:none;background:var(--color-record-tint);color:var(--color-text);cursor:pointer;flex-shrink:0;transition:background var(--ease)}
.dictate-mic2:hover{background:var(--color-record-tint-hover)}
.dictate-mic2--on{background:var(--color-live);color:var(--color-panel);animation:recpulse 1.2s ease-in-out infinite}
.dictate-stop{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--color-record-hover);border-radius:var(--r-pill);padding:8px 15px;font-size:var(--fs-label);font-weight:var(--fw-label);background:var(--color-record-tint);color:var(--color-text);cursor:pointer;flex-shrink:0;transition:filter var(--ease)}
.dictate-stop:hover{filter:brightness(1.08)}
.dictate-stop--idle{background:var(--color-record-tint);color:var(--color-text)}
.dictate-stop--idle:hover{filter:none;background:var(--color-record-tint-hover)}
@keyframes recpulse{0%,100%{opacity:1}50%{opacity:.55}}
.dictate-send{display:flex;align-items:center;justify-content:center;width:42px;height:42px;border-radius:50%;border:none;background:var(--color-text);color:var(--color-panel);cursor:pointer;flex-shrink:0}
.dictate-send:disabled{opacity:.4;cursor:default}
.dictate-manual{border:none;background:none;font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted);cursor:pointer;white-space:nowrap;padding:4px 2px}
.dictate-manual:hover{text-decoration:underline;color:var(--color-text)}

/* --- modal --- */
.modal-backdrop{position:fixed;inset:0;background:var(--color-backdrop);display:flex;align-items:center;justify-content:center;z-index:60;animation:fadeSwap var(--ease) ease}
.modal{background:var(--color-panel);border-radius:var(--r-lg);padding:22px 24px;width:min(480px,calc(100vw - 40px));box-shadow:var(--shadow-pop)}
.modal-title{font-size:var(--fs-heading);font-weight:var(--fw-heading);color:var(--color-text);margin-bottom:8px}
.modal-text{font-size:var(--fs-strong);font-weight:var(--fw-strong);line-height:var(--lh-ui);color:var(--color-text);margin-bottom:18px;word-break:break-word}
.modal-text--muted{color:var(--color-muted);margin:0 0 20px}
.modal-list{margin:0 0 6px;padding-left:22px;font-size:var(--fs-strong);font-weight:var(--fw-strong);line-height:var(--lh-ui);color:var(--color-text)}
.modal-list li{margin-bottom:6px}
.modal-actions{display:flex;justify-content:flex-end;align-items:center;gap:10px}
.modal-actions .btn-outline,.modal-actions .btn-dark,.modal-actions .btn-danger{white-space:nowrap;height:40px;padding-top:0;padding-bottom:0;box-sizing:border-box}
@media (max-width: 768px){.modal-actions{flex-wrap:wrap}}
/* onboarding */
.onb-modal{width:min(560px,calc(100vw - 40px));padding:28px 30px 24px;border-radius:var(--r-xl)}
.onb-kicker{font-size:var(--fs-overline);font-weight:var(--fw-overline);text-transform:uppercase;letter-spacing:.05em;color:var(--color-muted);margin-bottom:8px}
.onb-title{font-size:var(--fs-display);font-weight:var(--fw-display);line-height:var(--lh-display);color:var(--color-text);margin:0 0 12px}
.onb-modal .modal-text{font-size:var(--fs-body);font-weight:var(--fw-body);line-height:var(--lh-body);margin-bottom:18px}
.onb-specs{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:24px}
.help-wrap{position:relative;display:flex}
.help-menu{left:0;min-width:240px}
.select-wrap{position:relative;display:block;margin-bottom:22px}
.select-wrap select{appearance:none;-webkit-appearance:none;padding-right:38px;cursor:pointer}
.select-wrap>svg{position:absolute;right:13px;top:50%;transform:translateY(-50%);pointer-events:none;color:var(--color-muted)}
.onb-link{display:inline-flex;align-items:center;gap:7px;border:none;background:none;padding:0;margin-top:16px;font-size:var(--fs-label);font-weight:var(--fw-label);color:var(--color-text);cursor:pointer;text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--color-line)}
.onb-link:hover{text-decoration-color:var(--color-text)}
.onb-alt{margin:18px 0 0;font-size:var(--fs-label);font-weight:var(--fw-label);line-height:var(--lh-ui);color:var(--color-muted)}
.onb-link--inline{margin:0;vertical-align:baseline}
.onb-links{display:flex;flex-direction:column;gap:2px;margin:-6px 0 20px}
.onb-links .onb-link{margin-top:8px}
.onb-card--collapsed{padding-bottom:12px}
.onb-card .onb-head{width:100%;border:none;background:none;padding:0;cursor:pointer;font:inherit;text-align:left}
.onb-count{display:inline-flex;align-items:center;gap:4px}
.tour{position:fixed;inset:0;z-index:72;pointer-events:none}
.tour > *{pointer-events:auto}
.tour-mask{position:absolute}
.tour-spot{position:absolute;border-radius:var(--r-md);box-shadow:0 0 0 100vmax var(--color-backdrop-strong);pointer-events:auto;cursor:default;transition:left .25s ease,top .25s ease,width .25s ease,height .25s ease}
.tour-spot--open{pointer-events:none}
.tour-script{max-height:38vh;overflow:auto;background:var(--color-page);border-radius:var(--r-md);padding:10px 14px;margin:0 0 14px;font-size:var(--fs-label);font-weight:var(--fw-label);line-height:var(--lh-ui);color:var(--color-text)}
.tour-script p{margin:0 0 8px}
.tour-script p:last-child{margin:0}
.tour-script b{font-weight:var(--fw-strong)}
.tour-tip{position:absolute;width:min(380px,calc(100vw - 24px));background:var(--color-panel);border-radius:var(--r-lg);box-shadow:var(--shadow-pop);padding:16px 18px 14px;animation:fadeSwap .2s ease}
.tour-tip--wide{width:min(560px,calc(100vw - 24px))}
.tour-arrow{position:absolute;width:14px;height:14px;background:var(--color-panel);transform:rotate(45deg)}
.tour-tip--bottom .tour-arrow{top:-7px;margin-left:-7px}
.tour-tip--top .tour-arrow{bottom:-7px;margin-left:-7px}
.tour-tip--right .tour-arrow{left:-7px;margin-top:-7px}
.tour-head{display:flex;align-items:center;gap:10px;margin-bottom:6px}
.tour-title{flex:1;font-family:var(--font-heading);font-size:var(--fs-heading);font-weight:var(--fw-heading);color:var(--color-text)}
.tour-count{font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted)}
.tour-close{width:30px;height:30px}
.tour-text{margin:0 0 14px;font-size:var(--fs-strong);font-weight:var(--fw-strong);line-height:var(--lh-ui);color:var(--color-text)}
.tour-actions{display:flex;align-items:center;gap:8px}
.tour-actions .btn-outline,.tour-actions .btn-dark,.tour-actions .tour-action{padding:8px 16px;font-size:var(--fs-label);font-weight:var(--fw-label)}
.tour-action{display:inline-flex;align-items:center;gap:8px;border-radius:var(--r-pill);cursor:pointer;white-space:nowrap}
.tour-action.input-btn--audio{background:var(--color-record);color:var(--color-on-record);border:none}
.tour-action.input-btn--audio:hover{background:var(--color-record-hover)}
.tour-tip--fit{width:auto;min-width:min(380px,calc(100vw - 24px));max-width:min(460px,calc(100vw - 24px))}
.tour-actions{flex-wrap:nowrap}
.tour-end{padding:8px 10px;margin-left:-10px}
.onb-hide{margin-top:10px;border:none;background:none;padding:0;font:inherit;font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted);cursor:pointer;text-decoration:underline;text-underline-offset:3px;text-decoration-color:var(--color-line)}
.onb-hide:hover{color:var(--color-text)}
.onb-step-btn{display:inline-flex;align-items:center;gap:7px;border:none;background:none;padding:0;font:inherit;color:var(--color-text);cursor:pointer;text-decoration:underline;text-decoration-color:var(--color-line);text-underline-offset:3px}
.onb-step-btn:hover{text-decoration-color:var(--color-text)}
/* napodobená výzva prohlížeče */
.browser-prompt{position:fixed;top:12px;left:110px;z-index:90;width:300px;background:var(--color-panel);border:1px solid var(--color-line);border-radius:var(--r-md);box-shadow:var(--shadow-pop);padding:14px 16px;font-family:var(--font-body);animation:fadeSwap var(--ease) ease}
.browser-prompt-site{font-size:var(--fs-strong);font-weight:var(--fw-strong);color:var(--color-text)}
.browser-prompt-row{display:flex;align-items:center;gap:10px;margin:10px 0 14px;font-size:var(--fs-label);font-weight:var(--fw-label);color:var(--color-text)}
.browser-prompt-actions{display:flex;justify-content:flex-end;gap:8px}
.browser-btn{border:1px solid var(--color-line);background:var(--color-panel);border-radius:var(--r-sm);padding:7px 14px;font:inherit;font-size:var(--fs-label);font-weight:var(--fw-label);color:var(--color-text);cursor:pointer}
.browser-btn--primary{background:#1A73E8;border-color:#1A73E8;color:#fff}
.browser-btn:disabled{opacity:.45;cursor:default}
/* atrapa systémového dialogu Otevřít soubor */
.filepick{width:min(640px,calc(100vw - 32px));background:var(--color-panel);border:1px solid var(--color-line);border-radius:var(--r-md);box-shadow:var(--shadow-pop);font-family:var(--font-body);display:flex;flex-direction:column;overflow:hidden}
.filepick-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;border-bottom:1px solid var(--color-line);background:var(--color-subtle)}
.filepick-title{font-size:var(--fs-strong);font-weight:var(--fw-strong);color:var(--color-text)}
.filepick-path{display:inline-flex;align-items:center;gap:6px;font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted)}
.filepick-cols,.filepick-row{display:grid;grid-template-columns:minmax(0,1fr) 128px 76px 96px;gap:12px;align-items:center;padding:7px 16px;font-size:var(--fs-label);font-weight:var(--fw-label)}
.filepick-cols{color:var(--color-muted);font-size:var(--fs-caption);border-bottom:1px solid var(--color-line)}
.filepick-list{display:flex;flex-direction:column;padding:4px 0;max-height:min(320px,50vh);overflow:auto}
.filepick-row{width:100%;text-align:left;font:inherit;font-size:var(--fs-label);font-weight:var(--fw-label);color:var(--color-text);background:none;border:none;cursor:pointer}
.filepick-row span:not(.filepick-name){color:var(--color-muted);white-space:nowrap}
.filepick-row:hover{background:var(--color-subtle)}
.filepick-row--on,.filepick-row--on:hover{background:var(--color-action)}
.filepick-name{display:inline-flex;align-items:center;gap:8px;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.filepick-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;border-top:1px solid var(--color-line)}
.filepick-filter{font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted)}
@media (max-width: 768px){.filepick-cols span:nth-child(n+3),.filepick-row span:nth-child(n+3){display:none}.filepick-cols,.filepick-row{grid-template-columns:minmax(0,1fr) 112px}}
/* chybový stav: mikrofon zablokován */
.mic-alert{width:min(820px,100%);margin:0 auto 10px;display:flex;align-items:center;gap:12px;background:var(--color-destructive-tint);border-radius:var(--r-lg);padding:12px 12px 12px 16px;color:var(--color-text);font-size:var(--fs-label);font-weight:var(--fw-label);line-height:var(--lh-ui);box-sizing:border-box}
.mic-alert--inline{width:100%;margin:0 0 18px}
.mic-alert-ic{display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:50%;background:var(--color-panel);color:var(--color-destructive);flex-shrink:0}
.mic-alert-txt{flex:1}
.mic-alert-actions{display:flex;align-items:center;gap:6px}
.mic-alert .btn-dark{padding:9px 16px;font-size:var(--fs-label)}
.mic-alert-close{width:36px;height:36px}
.btn-tint{border:none;border-radius:var(--r-pill);background:var(--color-action);color:var(--color-text);padding:11px 20px;font-size:var(--fs-strong);font-weight:var(--fw-strong);cursor:pointer;transition:background var(--ease)}
.btn-tint:hover{background:var(--color-action-hover)}
.btn-danger{display:inline-flex;align-items:center;gap:7px;border:none;border-radius:var(--r-pill);background:var(--color-destructive-tint);color:var(--color-destructive);padding:11px 20px;font-size:var(--fs-strong);font-weight:var(--fw-strong);cursor:pointer;transition:background var(--ease)}
.btn-danger:hover{background:var(--color-destructive-tint-hover)}

/* --- scrollbars --- */
.report-scroll::-webkit-scrollbar,.visitlist::-webkit-scrollbar{width:8px}
.report-scroll::-webkit-scrollbar-thumb,.visitlist::-webkit-scrollbar-thumb{background:var(--color-line);border-radius:var(--r-sm)}

.gen-mobile{display:none}
.mobile-topbar{display:none;align-items:center;justify-content:space-between;padding:12px 16px 6px;color:var(--color-text)}
.topbar-logo{border:none;background:none;padding:0;display:flex;cursor:pointer;color:inherit}
.topbar-actions{display:flex;gap:8px}
.topbar-btn.topbar-btn--new{background:var(--color-action);border-color:transparent}
.topbar-btn.topbar-btn--new:active{background:var(--color-action-hover)}
.topbar-btn{display:flex;align-items:center;gap:7px;border:1px solid var(--color-line);background:var(--color-panel);border-radius:var(--r-pill);padding:8px 14px;font-size:var(--fs-strong);font-weight:var(--fw-strong);color:var(--color-text);cursor:pointer}
.mobile-list{position:fixed;inset:0;z-index:65;background:var(--color-panel);display:flex;flex-direction:column;padding:14px 16px calc(14px + env(safe-area-inset-bottom));animation:fadeSwap .2s ease}
.mobile-list-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px;font-size:var(--fs-title);font-weight:var(--fw-title);color:var(--color-text)}
.mobile-list .search{margin-top:10px}
.mobile-list .visitlist{flex:1;overflow-y:auto;margin-top:12px;padding-bottom:84px}
.mobile-list-fab{position:absolute;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));transform:translateX(-50%);height:48px;padding:0 22px;white-space:nowrap;box-shadow:var(--shadow-float)}

.sheet-backdrop{position:fixed;inset:0;background:var(--color-backdrop);z-index:58;animation:fadeSwap var(--ease) ease}
.sheet{position:fixed;left:0;right:0;bottom:0;z-index:59;background:var(--color-panel);border-radius:var(--r-lg) var(--r-lg) 0 0;padding:10px 14px calc(16px + env(safe-area-inset-bottom));box-shadow:var(--shadow-pop);animation:sheetUp .25s ease;max-height:80vh;overflow-y:auto}
@keyframes sheetUp{from{transform:translateY(40px);opacity:0}to{transform:none;opacity:1}}
.sheet-handle{width:40px;height:4px;border-radius:var(--r-xs);background:var(--color-line);margin:4px auto 12px}
.sheet-title{font-size:var(--fs-body);font-weight:var(--fw-body);color:var(--color-text);margin:0 4px 10px}

.rec-overlay{position:fixed;inset:0;z-index:70;background:var(--color-page);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;padding:24px;animation:fadeSwap .2s ease;overflow-y:auto}
.rec-live{display:flex;align-items:center;gap:8px;font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-live);letter-spacing:.06em;text-transform:uppercase}
.rec-dot{width:10px;height:10px;border-radius:50%;background:var(--color-live);animation:recpulse 1.2s ease-in-out infinite}
@keyframes recpulse{0%,100%{opacity:1}50%{opacity:.35}}
.rec-overlay-timer{font-size:var(--fs-display);font-weight:var(--fw-display);color:var(--color-live);font-variant-numeric:tabular-nums;line-height:1}
.rec-overlay .waveform{width:100%;max-width:320px;flex:none}
.rec-overlay-pills{width:100%;max-width:340px;justify-content:flex-start}
.rec-overlay-adds{display:flex;gap:10px;width:100%;max-width:340px}
.rec-overlay-adds .input-btn{flex:1;justify-content:center}
.rec-overlay .note-editor{width:100%;max-width:340px}
.rec-overlay-actions{display:flex;flex-direction:column;align-items:center;gap:10px;width:100%;max-width:340px;margin-top:4px}
.rec-big{width:100%;justify-content:center;padding:16px;font-size:var(--fs-heading);font-weight:var(--fw-heading)}
@media (prefers-reduced-motion: reduce){.rec-dot{animation:none}.sheet{animation:none}}

@media (max-width: 900px) and (min-width: 769px){
  .listpanel{width:250px}
}
@container composer (max-width: 735px){
  /* composer na mobilu: jeden řádek, 48px cíle, popisky u primárních akcí (menu · šablona · akce) */
  .composer.composer--docked{padding:8px;border-radius:var(--r-pill);margin-top:8px}
  .mrow{display:flex;align-items:center;gap:6px;min-width:0}
  .mrow-spacer{flex:1}
  .mrow-menu{position:relative;display:flex;flex-shrink:0}
  .mrow-btn{width:48px;height:48px;flex-shrink:0;border-radius:50%;border:none;background:var(--color-action);color:var(--color-text);display:flex;align-items:center;justify-content:center;transition:background var(--ease);cursor:pointer}
  .mrow-btn:active{background:var(--color-action-hover)}
  .mrow-btn:disabled{opacity:.5;cursor:default}
  .mrow-btn--dirty{box-shadow:inset 0 0 0 2px var(--color-warning-strong)}
  .mrow-pill{display:inline-flex;align-items:center;gap:7px;height:48px;padding:0 14px;border-radius:var(--r-pill);border:none;font-size:var(--fs-body);font-weight:var(--fw-strong);color:var(--color-text);max-width:48vw;white-space:nowrap;cursor:pointer;flex-shrink:0;transition:background var(--ease)}
  .mrow-pill>span{overflow:hidden;text-overflow:ellipsis}
  .mrow-pill--record{background:var(--color-record);color:var(--color-on-record)}
  .mrow-pill--record:active{background:var(--color-record-hover)}
  .mrow-pill--primary{background:var(--color-accent)}
  .mrow-pill--primary:active{filter:brightness(.95)}
  .mrow-pill--action{background:var(--color-action)}
  .mrow-pill--action:active{background:var(--color-action-hover)}
  .mrow-pill--dark{background:var(--color-text);color:var(--color-panel)}
  .mrow-pill:disabled{opacity:.5;cursor:default}
  .mrow-split{position:relative;display:inline-flex;flex-shrink:0}
  .mrow-pill--push{margin-left:auto}
  .mrow-split-main{border-radius:var(--r-pill) 0 0 var(--r-pill);padding-right:10px;max-width:40vw}
  .mrow-caret{height:48px;width:40px;border:none;border-left:1px solid var(--color-on-inverse-line);border-radius:0 var(--r-pill) var(--r-pill) 0;background:var(--color-text);color:var(--color-panel);display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0}
  .mrow-caret:disabled{opacity:.5;cursor:default}
  .mrow .typeselect-wrap{flex:0 1 auto;min-width:0;display:flex}
  .composer--docked .mrow .typeselect{margin:0;padding:8px 4px 8px 8px;max-width:100%;min-width:0;background:transparent;font-size:var(--fs-body);font-weight:var(--fw-strong)}
  .mrow .typeselect-wrap .tip{min-width:0;flex:0 1 auto}
  .mrow .typeselect{flex:0 1 auto;min-width:0;overflow:hidden}
  .mrow .typeselect .ts-label{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .composer.composer--docked.composer--mode-note,.composer.composer--docked.composer--mode-edit,.composer.composer--docked.composer--mode-manual{border-radius:var(--r-composer);padding:12px}
}
.team-wrap{position:relative}
.listpanel-head{padding-bottom:14px;margin-bottom:14px;border-bottom:1px solid var(--color-line)}
.team-switch{display:flex;align-items:center;gap:10px;width:100%;padding:9px 12px;border:1px solid var(--color-line);border-radius:var(--r-md);background:none;color:var(--color-text);text-align:left;transition:background var(--ease)}
.team-switch:hover{background:var(--color-subtle)}
.team-switch > svg{color:var(--color-muted);flex-shrink:0}
.team-switch-text{display:flex;flex-direction:column;gap:1px;flex:1;min-width:0}
.team-switch-name{font-size:var(--fs-strong);font-weight:var(--fw-strong);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.team-switch-sub{font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted)}
.team-avatar{display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;border-radius:var(--r-sm);background:var(--color-action);color:var(--color-text);font-size:var(--fs-strong);font-weight:var(--fw-strong)}
.team-avatar--me{background:var(--color-subtle)}
.team-wrap .popover{width:100%;min-width:0;max-width:none;max-height:none}
.team-item{gap:10px;border-radius:var(--r-sm)}
.team-item-check{margin-left:auto;flex-shrink:0}
.team-menu-note{padding:6px 13px 4px;font-size:var(--fs-caption);font-weight:var(--fw-caption);line-height:var(--lh-ui);color:var(--color-muted)}
.team-chip{display:inline-flex;align-items:center;gap:6px;margin-top:12px;padding:8px 13px;border:1px solid var(--color-line);border-radius:var(--r-pill);background:none;color:var(--color-text);font-size:var(--fs-strong);font-weight:var(--fw-strong);transition:background var(--ease)}
.team-chip:hover{background:var(--color-subtle)}
.team-wrap--chip{display:inline-block}
.team-wrap--chip .popover{width:auto;min-width:300px}
.visit-author{white-space:nowrap}
@media (max-width: 768px){
  .app{flex-direction:column}
  .rail,.listpanel{display:none}
  .mobile-topbar{display:flex;border-bottom:1px solid var(--color-line);background:var(--color-panel);flex-shrink:0}
  .main{padding:10px 14px 10px;min-height:0}
  .dock{padding:0 14px calc(18px + env(safe-area-inset-bottom))}
  .report-scroll{padding-right:0}
  .visit-header,.report-card,.hist-card,.hist-heading{width:100%}
  .ilist-adds{display:flex;gap:7px;margin-bottom:6px}
  .report-sub{flex-wrap:wrap;row-gap:4px}
  .report-sub>*{white-space:nowrap}
.ilist-adds .input-btn{flex:1;justify-content:center;padding:9px 6px;font-size:var(--fs-caption);font-weight:var(--fw-caption)}
.ilist-regen{margin-top:12px;width:100%;justify-content:center}
.ilist-row{cursor:pointer}
.ilist-del{display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:50%;border:none;background:transparent;color:var(--color-muted);cursor:pointer;flex-shrink:0;transition:background var(--ease),color var(--ease)}
.ilist-del:hover{background:var(--color-destructive-tint);color:var(--color-destructive)}
.typeselect-pencil{width:30px;height:30px;margin-left:2px}
.int-grid{width:min(820px,100%);margin:6px auto 0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-content:start}
.int-card{background:var(--color-panel);border:1px solid var(--color-line);border-radius:var(--r-lg);display:flex;flex-direction:column}
.int-card-top{display:flex;gap:13px;padding:var(--pad-card) var(--pad-card) 14px}
.int-ic{display:flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:var(--r-md);background:var(--color-action);color:var(--color-text);flex-shrink:0}
.int-card-txt{display:flex;flex-direction:column;gap:4px;min-width:0}
.int-name{font-size:var(--fs-heading);font-weight:var(--fw-heading);color:var(--color-text)}
.int-desc{font-size:var(--fs-label);font-weight:var(--fw-label);line-height:var(--lh-ui);color:var(--color-muted)}
.int-card-foot{display:flex;align-items:center;justify-content:space-between;border-top:1px solid var(--color-line);padding:12px var(--pad-card)}
.int-status{display:inline-flex;align-items:center;gap:7px;font-size:var(--fs-label);font-weight:var(--fw-label);color:var(--color-muted)}
.int-dot{width:8px;height:8px;border-radius:50%;background:var(--color-muted)}
.int-status--on{color:var(--color-success)}
.int-status--on .int-dot{background:var(--color-success)}
.int-label{display:flex;align-items:center;gap:8px;font-size:var(--fs-label);font-weight:var(--fw-label);color:var(--color-text);margin-top:4px}
.int-badge{font-size:var(--fs-overline);font-weight:var(--fw-overline);background:var(--color-success-tint);color:var(--color-success);border-radius:var(--r-xs);padding:2px 9px}
.int-input{width:100%;border:1.5px solid var(--color-line);border-radius:var(--r-md);padding:10px 13px;font-size:var(--fs-strong);font-weight:var(--fw-strong);color:var(--color-text);font-family:inherit;outline:none;background:var(--color-panel);transition:border-color var(--ease)}
.int-input:focus,.int-input:focus-within{border-color:var(--color-accent)}
.int-input--row{display:flex;align-items:center;gap:6px;padding:2px 6px 2px 13px}
.int-input--row input{flex:1;border:none;outline:none;font:inherit;color:var(--color-text);padding:8px 0;background:transparent}
.int-eye{display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:var(--r-sm);border:none;background:transparent;color:var(--color-muted);cursor:pointer}
.int-eye:hover{background:var(--color-subtle)}
.int-caption{font-size:var(--fs-caption);font-weight:var(--fw-caption);line-height:var(--lh-ui);color:var(--color-muted)}
.int-caption code{background:var(--color-subtle);border-radius:var(--r-sm);padding:1px 5px;font-size:var(--fs-overline);font-weight:var(--fw-overline)}
.int-info{background:var(--color-action);border-radius:var(--r-md);padding:12px 14px;font-size:var(--fs-label);font-weight:var(--fw-label);line-height:var(--lh-ui);color:var(--color-text)}
.int-steps{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px;font-size:var(--fs-label);font-weight:var(--fw-label);line-height:var(--lh-ui);color:var(--color-text)}
.int-actions{display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-top:6px}
.int-actions .btn-dark{padding:9px 16px;font-size:var(--fs-label);font-weight:var(--fw-label)}
.split-wrap{position:relative;display:inline-flex}
.split-main{border-radius:var(--r-pill) 0 0 var(--r-pill) !important;padding:0 14px 0 20px !important}
.split-caret{border-radius:0 var(--r-pill) var(--r-pill) 0 !important;padding:0 11px !important;border-left:1px solid var(--color-on-inverse-line) !important;margin-left:0}
.popover--export{left:auto;right:0;min-width:280px;max-height:min(70vh,440px)}
.popover--actions{min-width:250px;max-height:none;overflow:visible}
.popover-div{height:1px;background:var(--color-line);margin:6px 8px}
.submenu-wrap{position:relative;display:block}
.submenu-wrap > .popover-item{width:100%}
.popover--flyout{position:absolute;right:calc(100% + 6px);left:auto;top:-7px;min-width:240px}
.popover-item--disabled{opacity:.55;cursor:default;display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:9px 12px;font-size:var(--fs-strong);font-weight:var(--fw-strong);color:var(--color-text)}
.popover-item--disabled .exp-caption{padding-left:24px}
.concept-kebab{position:absolute;top:8px;right:6px;z-index:5}
.exp-item{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.exp-item--disabled{padding:9px 12px;color:var(--color-muted);opacity:.75;font-size:var(--fs-strong);font-weight:var(--fw-strong)}
.exp-caption{flex-basis:100%;font-size:var(--fs-overline);font-weight:var(--fw-overline);color:var(--color-muted);padding-left:26px;margin-top:-4px}
.exp-current{margin-left:auto;display:inline-flex;align-items:center;gap:4px;font-size:var(--fs-overline);font-weight:var(--fw-overline);color:var(--color-muted)}
.typeselect-title{display:inline-flex;align-items:center;gap:9px;border:none;background:none;font:inherit;color:inherit;cursor:pointer;padding:3px 10px 3px 8px;margin-left:-8px;border-radius:var(--r-md);transition:background var(--ease)}
.typeselect-title:hover{background:var(--color-subtle)}
.tst-pencil{color:var(--color-muted);margin-left:1px}
.report-title .typeselect-wrap{display:inline-flex;position:relative}
.cinputs-card{width:100%}
  .visit-h1--editable{cursor:text;border-radius:var(--r-md);margin-left:-8px;padding:0 8px;transition:background var(--ease)}
.visit-h1--editable:hover{background:var(--color-subtle)}
.visit-h1-input{font-size:var(--fs-display);font-weight:var(--fw-display);letter-spacing:-.01em;line-height:var(--lh-display);color:var(--color-text);font-family:inherit;border:none;outline:none;background:var(--color-subtle);border-radius:var(--r-md);margin-left:-8px;padding:0 8px;width:100%;max-width:420px;margin-bottom:3px}
.btn-ghost--danger{color:var(--color-destructive)}
.btn-ghost--danger:hover{background:var(--color-destructive-tint)}
.visit-header h1{font-size:var(--fs-title);font-weight:var(--fw-title)}
  .report-card{padding:16px 16px 12px}
  .hist-card{padding:14px 16px 10px}
  .composer{width:100%;padding:14px 16px 16px}

  .popover-item--dirty{background:var(--color-warning-tint)}
  /* poznámka a jiné vícerádkové režimy: zaoblení karty místo pilulky, textarea na celou šířku */
  .note-editor textarea{resize:none;min-height:96px;padding:12px 14px;font-size:var(--fs-body)}
  .note-editor-actions{gap:8px;margin-top:10px}
  .note-editor-actions .btn-outline,.note-editor-actions .btn-dark{height:48px;box-sizing:border-box;padding:0 18px;display:inline-flex;align-items:center;justify-content:center}
  .note-editor-actions .btn-dark{flex:1}
  /* úprava pokynem: input na celou šířku, Zrušit / Upravit pod ním; karta diktování na dva řádky */
  .prompt-bar{flex-wrap:wrap;gap:8px}
  .prompt-bar .dictate-field{flex-basis:100%;min-height:48px;box-sizing:border-box}
  .prompt-bar .btn-outline,.prompt-bar .btn-dark{height:48px;padding:0 18px;display:inline-flex;align-items:center;justify-content:center}
  .prompt-bar .btn-outline{margin-left:auto}
  .prompt-bar .btn-dark{flex:1}
  .dict-card{flex-wrap:wrap;justify-content:flex-start;gap:8px 12px;padding:12px 56px 12px 16px;border-radius:var(--r-composer)}
  .dict-card-hint{flex-basis:100%}
  /* karta vstupů: hláška nad CTA, CTA přes celou šířku */
  .cinputs-footer{flex-direction:column;align-items:stretch;gap:10px}
  .cinputs-hint{margin-right:0}
  .cinputs-footer .btn-dark{width:100%;justify-content:center;height:48px;box-sizing:border-box}
  .composer--docked .chips-label{display:none}
  .composer-bottom{flex-wrap:nowrap;gap:8px}
  .composer-bottom-right{gap:8px}
  .bottom-col{display:flex;align-items:center}
  .composer--docked .composer-actions{gap:8px}
  .composer--docked .composer-actions .input-btn{flex:none}
  .composer--docked .composer-actions .input-btn--note,
  .composer--docked .composer-actions .input-btn--file{width:44px;height:44px}
  .composer--docked .composer-actions .input-btn--primary{padding:11px 15px;font-size:var(--fs-strong);font-weight:var(--fw-strong)}
  .composer--docked .typeselect{margin-left:0;padding:8px 8px;max-width:34vw}
  .gen-mobile{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;margin-top:10px;padding:14px 18px;border-radius:var(--r-pill);border:none;background:var(--color-text);color:var(--color-panel);font-size:var(--fs-strong);font-weight:var(--fw-strong);box-shadow:var(--shadow-float);cursor:pointer;animation:fadeSwap .2s ease}
  .gen-mobile:disabled{opacity:.5}
  .pills-bar .btn-dark{display:none}

  /* šablony: jeden scrollovací řádek (sheet přes Další) */
  .chips{flex-wrap:nowrap;overflow-x:auto;padding-bottom:4px;scrollbar-width:none}
  .chips::-webkit-scrollbar{display:none}
  .chip{flex-shrink:0;white-space:nowrap}



  /* zpráva jen ke čtení */
  .report-head-actions .btn-ghost--icon{display:none}
  .sel-popup{display:none}

  /* menu a výběry se otevírají jako spodní list; kontextové (lékové alternativy) zůstávají u místa */
  .concept-kebab{z-index:auto}
  .backdrop{background:var(--color-backdrop);z-index:58;animation:fadeSwap var(--ease) ease}
  .popover:not(.drug-pop){position:fixed;left:0;right:0;top:auto;bottom:0;z-index:59;min-width:0;max-width:none;max-height:75vh;border:none;border-radius:var(--r-lg) var(--r-lg) 0 0;padding:10px 14px calc(16px + env(safe-area-inset-bottom));animation:sheetUp .25s ease}
  .popover:not(.drug-pop)::before{content:"";display:block;width:40px;height:4px;border-radius:var(--r-xs);background:var(--color-line);margin:4px auto 12px}
  .popover:not(.drug-pop) .popover-item{padding:13px 12px;font-size:var(--fs-body);font-weight:var(--fw-strong)}

  /* boční panel jako bottom sheet */
  .detail-panel{position:fixed;left:0;right:0;bottom:0;top:auto;width:100%;z-index:50;transform:translateY(105%);transition:transform .32s cubic-bezier(.4,0,.2,1);overflow:visible}
  .detail-panel--open{width:100%;transform:translateY(0)}
  .detail-inner{width:100%;margin:0;border-radius:var(--r-lg) var(--r-lg) 0 0;max-height:75vh;box-shadow:var(--shadow-pop)}
}

/* --- šablony --- */
.tpl-grid{width:min(820px,100%);margin:6px auto 0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-content:start}
.tpl-card{position:relative;text-align:left;font:inherit;background:var(--color-panel);border:1px solid var(--color-line);border-radius:var(--r-lg);transition:border-color var(--ease),box-shadow var(--ease)}
.tpl-card:hover{border-color:var(--color-accent)}
.tpl-card--open{border-color:var(--color-text)}
.tpl-card-open{text-align:left;font:inherit;color:inherit;background:none;border:none;border-radius:inherit;width:100%;display:flex;flex-direction:column;gap:12px;padding:var(--pad-card);cursor:pointer}
.tpl-card--off .tpl-card-open{opacity:.55}
.tpl-card-top{display:flex;gap:13px;padding-right:96px}
.tpl-active{position:absolute;top:var(--pad-card);right:var(--pad-card);display:flex;align-items:center;gap:8px;font-size:var(--fs-label);font-weight:var(--fw-label);color:var(--color-muted)}
.tpl-active .sw:disabled{cursor:not-allowed}
@media (max-width: 768px){.tpl-grid,.int-grid{grid-template-columns:1fr}}
.tpl-badge{display:inline-block;vertical-align:2px;margin-left:4px;font-size:var(--fs-overline);font-weight:var(--fw-overline);background:transparent;border:1px solid var(--color-line);color:var(--color-muted);border-radius:var(--r-xs);padding:2px 9px}
.tpl-secs{display:flex;flex-wrap:wrap;gap:6px}
.tpl-sec{font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted);background:var(--color-subtle);border-radius:var(--r-xs);padding:3px 9px}
.tpl-meta{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;margin:0;font-size:var(--fs-label);font-weight:var(--fw-label);line-height:var(--lh-ui);color:var(--color-text)}
.tpl-meta dt{font-weight:var(--fw-strong);color:var(--color-muted)}
.tpl-meta dd{margin:0}
.tpl-structure{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:8px}
.tpl-structure li{display:flex;flex-direction:column;gap:2px;padding:9px 12px;border-radius:var(--r-md);background:var(--color-subtle)}
.tpl-structure-t{font-size:var(--fs-label);font-weight:var(--fw-label);color:var(--color-text)}
.tpl-structure-b{font-size:var(--fs-caption);font-weight:var(--fw-caption);line-height:var(--lh-ui);color:var(--color-muted)}
.tpl-inputs{display:flex;flex-direction:column;gap:6px}
.tpl-input-row{display:flex;align-items:center;gap:10px;padding:8px 12px;border-radius:var(--r-md);background:var(--color-subtle);font-size:var(--fs-label);font-weight:var(--fw-label);color:var(--color-text)}
.tpl-input-row--off{color:var(--color-muted)}
.tpl-input-name{flex:1}
.tpl-input-primary{display:inline-flex;align-items:center;gap:6px;border:none;background:none;padding:4px 6px;border-radius:var(--r-sm);font-size:var(--fs-caption);font-weight:var(--fw-caption);color:var(--color-muted);cursor:pointer}
.tpl-input-primary--on{color:var(--color-text)}
.tpl-input-primary:disabled{opacity:.4;cursor:default}
.sw{width:36px;height:22px;border-radius:var(--r-pill);border:none;background:var(--color-line);padding:2px;display:flex;align-items:center;cursor:pointer;transition:background var(--ease);flex-shrink:0}
.sw-knob{width:18px;height:18px;border-radius:50%;background:var(--color-panel);transition:transform var(--ease)}
.sw--on{background:var(--color-success)}
.sw--on .sw-knob{transform:translateX(14px)}
.tpl-rules{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:6px}
.tpl-rules li{display:flex;align-items:flex-start;gap:7px;font-size:var(--fs-label);font-weight:var(--fw-label);line-height:var(--lh-ui);color:var(--color-text);background:var(--color-action);border-radius:var(--r-md);padding:8px 12px}
.tpl-rules li svg{flex-shrink:0;margin-top:3px}
.int-actions .btn-outline{padding:7.5px 16px;font-size:var(--fs-label);font-weight:var(--fw-label)}
.int-actions .btn-dark,.int-actions .btn-outline{white-space:nowrap}

/* --- typografie: nadpisy v brandovém písmu --- */
.visit-header h1,.visit-h1-input,.concept-hero h1,.report-title,.hist-toggle,.mobile-list-head,.section-title,.detail-title,.modal-title,.int-name,.sheet-title{font-family:var(--font-heading);letter-spacing:0}
`;
