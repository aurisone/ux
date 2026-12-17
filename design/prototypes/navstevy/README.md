# Prototypy sekce Návštěvy (UX/UI koncept)

Klikací jednosouborové React prototypy redesignu sekce Návštěvy. Slouží k testování
s lékaři v rámci iniciativy
[UX/UI koncept pro Auris](https://app.notion.com/p/1c8b730d8be480eeaa2bddc829345386).
Nejsou součástí aplikace, nic z nich se neimportuje do `src/`.

## Verze

Forky jsou záměr. Starší verze se nepřepisují, slouží jako reference a A/B varianty.

| Verze | Stav                | Co testuje                                                                                                                                     |
| ----- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| V1    | reference           | Základ dle brand manuálu, core flow                                                                                                            |
| V2    | reference           | Kompletní zapracování briefu z interního testování (8 účastníků)                                                                               |
| V3    | reference / A-B     | Fork V1: pilulky vstupů na composeru, auto-regenerace po každé změně                                                                            |
| V4    | reference           | Explicitní „Přegenerovat zprávu", split-button export, integrace, kebaby, lékový agent, `[DOPLNIT]`                                            |
| V5    | reference           | Fork V4: editační chat v bočním panelu                                                                                                         |
| V6    | reference / testováno | Fork V4: režim vstupů (karta nad composerem), popelničky, jednotné tinty vstupů, e-mail a tisk ve splitu, editor jako souvislý text, sekce Šablony, design tokeny, Geist |
| V11   | **aktivní / koncept** | Fork V10: kódování podle rozhodnutí ADR-44 (17. 12.): MKN-10 i výkony pro pojišťovnu se navrhnou až po kontrole zprávy, tlačítkem „Zpráva je v pořádku, navrhnout kódy“ v samostatné kartě Kódování pod zprávou; žádné návrhy během psaní zprávy, po úpravě zprávy výzva „Navrhnout znovu“ |
| V10   | **aktivní / koncept** | Fork V9: nový editor zprávy podle dohod s Topáskem (TASK-3520, TASK-3136): celá zpráva je jedno editovatelné pole s bloky, výběr a šipky napříč sekcemi, sekce nejde smazat, režim úprav ve spodní liště (Zrušit / Uložit změny), stavové ikony úprav v hoveru, štítky Dodiktovat / Doplnit a vkládání přes @, kebab sekce na mobilu; sekční feedback jako režim anotací přes celou obrazovku (TASK-3519) místo karty pod sekcí |
| V9    | **aktivní / koncept** | Fork V8: historie verzí ve vlastním okně (TASK-3283): na stránce návštěvy jen aktuální verze, starší verze v okně se seznamem a náhledem, „Kopírovat verzi N“ a „Obnovit jako aktuální“; sekční feedback (připomínka k sekci, nabídka po ruční úpravě) |
| V8    | koncept | Fork V7: týmy a sdílení návštěv v týmu: přepínač prostoru nad „Nová návštěva“ (Moje návštěvy / týmy), návštěva patří tomu, pod kým vznikla, chip „V týmu …“ u konceptu, autor a tým v metadatech, kolegové vidí návštěvy týmu |
| V7    | reference / testováno | Fork V6: zapracování 4 testů (TASK-2473) a připomínek z vývoje: verze jako kotva, skrývání sekcí, zastavení diktátu = provedení, caret provede i zapamatuje, ploché ⋯ menu, kódy jen s integrací, dialog „Nahrávat další návštěvu?", pojmenování z důvodu návštěvy |

Publikované náhledy (privátní odkazy, sdílení přes Share menu):
V1 `A2ZvoxpDxUCmNtnZkYmsyM`, V2 `27zkAmbiStW4i5SZhNdc2Y`, V3 `XZiSetPMdByX4oLkYEQAqA`,
V4 `J4tFfQgav3dft5tX3wbS7Z`, V5 `93z47HfuiE9shUPNJ58RV1`, V6 `Loy5jEKbwyUaa8aLaaZAU1`,
V7 `QHkrhDS5bGZLh8LFLU6F16`, V7 dark `NNDNmGhSyZ85d2dbXUitGL`, V8 `PjwWHxnDNmSHSas9yPZrfZ`,
V9 `3wzHVRxypXKwA8L2uf8gSN`, V9 dark `7AYAybi39vvqNwAq3WbEqs`, V10 `YLi1qDYBeCiVuH7y4SoYF7`, V11 `8Ean1qZnKaLKrJjXhdM336`
(`https://claude.ai/artifact/<id>`).

## Spuštění

Harness používá React, lucide-react, Vite a `@vitejs/plugin-react` z rootu repa, nic dalšího
se neinstaluje.

```sh
pnpm install
pnpm exec vite --config design/prototypes/navstevy/harness/vite.config.mjs
# http://localhost:5199/?v=v11   (v1 … v11, výchozí v11)
```

## Build do jednoho HTML

```sh
node design/prototypes/navstevy/harness/build.mjs v9
# design/prototypes/navstevy/dist/auris-navstevy-v9.html (v8, v7 … stejně)
node design/prototypes/navstevy/harness/build.mjs v7 --theme=dark
# design/prototypes/navstevy/dist/auris-navstevy-v7-dark.html (tmavý režim vynucený)
```

Výstup je samostatný soubor (React, ikony i CSS inline), stejný, jaký je publikovaný jako
artefakt. Složka `dist/` je ignorovaná gitem.

## Jazyk (čeština / angličtina)

Prototyp je napsaný česky; české texty jsou zároveň klíče do slovníku
`versions/auris-navstevy-prototyp-v7.en.js` (`EN`, čeština → angličtina). Každý text v JSX
prochází přes `tx("Český text")`, varianty s hodnotami přes `tx("Kontrola za {0} dní", n)`.
Jazyk se volí v menu účtu („Jazyk“: Čeština / English), ukládá se do `localStorage`
(`auris-lang`) a parametr `?lang=en` ho vynutí. Přepnutí stránku znovu načte (data vznikají při
načtení modulu), rozpracovaný stav prototypu se tedy nezachová. Nový text: v JSX zabalit do `tx()`
a přidat řádek do `EN`; chybějící klíč se zobrazí česky.

## Konvence při úpravách

- Kód, komentáře i UI copy prototypů jsou česky. Jde o designové artefakty, ne o produkční kód.
- Composer má dvě zrcadlové větve (centrovaná a ukotvená). Při úpravě zkontroluj obě.
- Ruční editace zprávy (V6): těla sekcí jsou `contentEditable`, React je během editace
  nepřekresluje (zdroj pravdy je DOM + `draftRef`), chipy a CTA jsou `contentEditable={false}`
  s `data-token` a `serializeBody` je vrací do textu. Verze vzniká až `commitDraft` (klik mimo
  kartu, přepnutí návštěvy nebo sekce, start režimu pokynu); Escape = `discardDraft`.
  Formátování z bubliny je textová transformace (`formatText`): `**tučně**`, `*kurzíva*`, řádky
  s prefixem „• “ / „1. “; `RichBody` je vykreslí, `readBody` je čte zpět z `<strong>`/`<em>`.
- Po každé dávce úprav spusť syntax check: `npx esbuild --loader:.jsx=jsx <soubor> > /dev/null`.
- Mock data (V6, podle skriptu TASK-2478): seed má Kopeckého (Kontrolní vyšetření, 2 verze, NIS) a
  Marešovou (Dispenzarizace); Vondráček a Horáková vznikají v testu (automatické pojmenování z
  `MOCK_PATIENT_NAMES`). Obsah zprávy a přepis jsou podle šablony v `TEMPLATE_CONTENT` a
  `TEMPLATE_TRANSCRIPTS`, MKN návrhy v `TEMPLATE_DG_CODES`. Ambulantní zpráva sedí na ukázkový
  rozhovor `EXAMPLE_CONVERSATION` (stejný jako v onboardingu aplikace), který je i jejím přepisem;
  karta „Zobrazit zdroj“ cituje řádky od `SOURCE_AT[šablona]`. Čistý účet pro onboarding: `?fresh=1`
  v URL nebo menu pod avatarem vlevo dole (Účet s historií / Čistý účet).
- Výchozí účet je čistý (onboarding); účet s historií přes `?seed=1` / `#seed` nebo menu pod avatarem.
- Onboarding (3 kroky v modalu): odbornost jako `<select>` (`.select-wrap`), povolení mikrofonu
  (atrapa dialogu prohlížeče, chyba při zablokování), nabídka průvodce (Teď ne / Ano, pojďme na to).
  Po průvodci modal „Prohlídka je u konce“ s odkazy na ukázku a podporu.
- Průvodce `Tour` je tvarově React Joyride: `tourSteps` = `{ target: [selektory], title, content,
  placement, prepare, ready, timeout, advanceOn, script }`; první viditelný selektor vyhraje, chybějící
  cíl se přeskočí hned (na mobilu seznam a Začínáme), nebo se na něj čeká `timeout` ms, když je
  nastaven `ready` (krok Zpráva čeká na dogenerování). Spotlight přes `box-shadow` na `.tour-spot`,
  bublina `.tour-tip` s šipkou a čítačem n/9, maska ze čtyř obdélníků kolem spotlightu blokuje
  kliknutí a průvodce nezavírá (jen Ukončit a křížek). Průvodce vede uživatele skutečnou první
  návštěvou (9 kroků): nabídka → seznam → lišta → Začněte nahrávat (`advanceOn` Nahrát) →
  Nahrávání běží (`script: true` vloží do široké bubliny ukázkový rozhovor `EXAMPLE_CONVERSATION`,
  stejný jako v onboardingu aplikace, k přečtení nahlas) → Ukončit a vygenerovat (`advanceOn`) →
  Zpráva je hotová → Šablonu a vstupy jde měnit i potom (cíl `.composer-left` v liště, jen Pokračovat)
  → Začínáme. Krok s `advanceOn` nemá tlačítko Pokračovat, dál se jde jen provedením akce (když cíl
  `advanceOn` chybí, třeba na mobilu, Pokračovat zůstane); `next` přejmenuje tlačítko (Hotovo).
  Průvodce leží nad mobilním overlayem nahrávání (z-index 72) a jde spustit znovu z nápovědy v railu
  (`help-menu`). Přeskočený (Teď ne) nebo nedokončený průvodce (`tourPending`) ukáže žlutý puntík
  (`dirty-dot`, color-warning) na ikoně nápovědy i u položky Spustit průvodce znovu; zmizí spuštěním
  průvodce. Předčasné Ukončit volá `onClose()` bez argumentu, takže neotevře závěrečný modal. Závěrečný modal „Prohlídka je u konce“: tři tipy co dál, video Jak začít, osobní
  ukázka a věta s kontaktem na obchodního zástupce a podporu.
- Stav návštěvy (12. 10. 2026): `VisitStatus` v řádku seznamu i v hlavičce pod názvem: Koncept
  (žlutý tint) → K přenosu (subtle, zpráva bez exportu) → poslední export (`visit.exported`,
  zelený tint): NIS pro Medevio a SmartMEDIX, Kopírováno, PDF, E-mail, Vytištěno. Ruční
  archivace neexistuje.
- Vstupy v composeru (12. 10. 2026): pevné pořadí Nahrát · Poznámka · Příloha (`INPUT_KIND_IDS`),
  primární vstup šablony je jediná pilulka s popiskem (`.input-btn--primary`), ostatní kulaté ikony,
  nepodporované zůstávají na místě zašedlé s tooltipem. Pořadí se změnou šablony nemění; na mobilu
  `orderedKinds` dál dává primární do pilulky a zbytek pod +.
- Začínáme: každý nehotový krok je tlačítko (mikrofon → dialog, první zpráva → koncept, NIS → Integrace,
  šablona → Šablony). Hlavička kartu sbalí (zůstane progress a počet), v rozbalené je odkaz Skrýt kartu;
  skrytou kartu vrátí položka „Začínáme (n / 4)“ v nápovědě. Při 4/4 hlavička „Vše nastaveno“.
- Integrace a export jsou jeden stav (`integrations`, sdílený seznam `NIS_TARGETS`): Medevio je
  propojené v obou testovacích účtech, SmartMEDIX ne. Nepropojený NIS je v exportním menu i v ⋯ ›
  Exportovat zašedlý s popiskem „… není propojen“; odpojení v Integracích vrátí vybraný cíl na Kopírovat.
- Příloha otevírá atrapu systémového dialogu Otevřít (`FilePicker`, `MOCK_FOLDER`): složka
  Dokumenty › Pacienti › Vondráčková se sedmi soubory (propouštěcí zpráva nahoře, CRP a EKG jako PDF, JPEG, PNG, MP3, M4A), výběr
  více souborů zaškrtnutím, dvojklik otevře jeden, Otevřít (n) přidá vybrané jako vstupy (audio
  soubor jako nahrávka k přepisu). Na mobilu list Přidat přílohu: Vyfotit dokument přidá foto rovnou,
  Vybrat soubor otevře stejný dialog. Zrušit nebo klik mimo zavře bez přidání.
- Vstupy podle šablony: `INPUT_KINDS` (audio, note, file), šablona má `inputKinds { primary, supported }`
  (výchozí `DEFAULT_INPUTS`, stav `templateInputs` editovatelný v panelu Šablony přepínači + radio
  Primární). Zapnutý přepínač (`.sw--on`) je success zelený (`--color-success`), nikdy navy.
- Aktivace šablon: každá karta v Šablonách má vpravo nahoře přepínač „Aktivní" (stav
  `activeTemplates`, výchozí vše zapnuto). Neaktivní šablona je na kartě ztlumená (`.tpl-card--off`)
  a zmizí z nabídky šablon (`TypeSelect` dostává `types={activeTypes}`, chipy filtrují `recentTypes`);
  poslední aktivní šablonu nejde vypnout (disabled + tooltip). „Použít šablonu" z detailu ji zapne.
  Karta je `div`, otevírá ji vnitřní `button.tpl-card-open`, přepínač stojí mimo něj (žádné vnořené
  interaktivní prvky). Mřížka je pod 768 px jednosloupcová.
  Přepnutí potvrdí toast („Šablona X aktivována“ / „vypnuta, v nabídce u návštěvy se nezobrazí“),
  nález z testu 13. 10. 2026.
- Nabídka exportu pod caretem končí dvěma zkratkami: „Nastavit formát kopírování“ otevře boční panel
  `CopyFormatPanel` přímo u návštěvy (`copyPanelOpen`, stejná komponenta a stav `copyFormat` jako
  v Integrace › Kopírování do schránky: přepínač formátovaný text + uspořádání nadpisů), „Nastavit
  integrace“ přejde do sekce. ⋯ menu má jen „Nastavit integrace“. Rozhodnuto 14. 10. 2026 po testu
  s Kajzarem.
- CTA pro úpravu pokynem u vygenerované zprávy je „Upravit s AI“ (desktop, mobil i ⋯ menu); ruční
  úprava textu zůstává klikem do zprávy. Změna 14. 10. 2026. `ComposerActions` řadí primární první a nepodporované vypíná s tooltipem
  (`unsupportedHint`), stejně seznam vstupů a nahrávání. Ukázka: Výpis z dokumentace = příloha primární,
  nahrávka nepodporovaná.
- Destruktivní akce má vždy ikonu popelnice a nikdy není jediným nositelem významu barva.
- **Zarovnání:** skupina akcí je zarovnaná vpravo. Nedestruktivní (primární) akce stojí úplně
  vpravo, destruktivní vlevo od ní, sekundární (Zrušit) vlevo od primární. Platí pro modály,
  patičky karet i detail vstupu.
- Živý záznam (stop tlačítko, timer) používá funkční červenou `#E8503A`, ne destruktivní.

### V7 (22. 10. 2026, po testech Kajzar, Živocký, Honnerová, Danihel)

- Verze je kotva: pilulka „Verze N ⟲ k“ v hlavičce zprávy je tlačítko (`.version-pill--link`, jen
  u nejnovější verze s historií), rozbalí historii dole a odscrolluje na ni (`openHistory`,
  `historyOpen[visit.id]`). 0/4 lékařů historii našlo samo.
- Sekce jde skrýt: hover ikona `EyeOff` (`.sec-hide`) otevře popover „Skrýt v této zprávě“ (stav
  `hiddenSections[visit.id]`) / „Nezobrazovat v šabloně X“ (`templateHidden[visitType]`). Skrytá
  sekce zůstává jako řádek `.section--hidden` s odkazem Zobrazit, do kopie/exportu se nedostane
  (`performExport` filtruje `hiddenTitles`). Ctrl/Cmd+A uvnitř `.report-sections` vybere jen
  obsah zprávy (Živocký, Honnerová).
- Upravit s AI: zastavení diktátu rovnou provede úpravu (`stopDictRec` → `applyInstruction(say)`),
  stop tlačítko je sekundární v record tintu (`.dict-stop`), ne plná červená. Karta změny má
  „Zpět“ (`undoChange` odstraní novou verzi). Preset do šablony se nabídne až při druhém stejném
  pokynu u téže šablony (`ruleSeen`), ne napoprvé (0/4 kartu využilo). Výchozí pokyn skriptu je
  „Zestručni doporučení na jednu větu.“
- Export: caret menu má hlavičku „Provede se hned a zůstane jako výchozí“, položky jsou akce bez radia
  (výchozí cíl má vpravo fajfku „výchozí“, `.exp-current`), každá položka export
  provede i zapamatuje. Nepropojený NIS je klikací položka „… není propojen · Připojit“, otevře
  nastavení integrace v bočním panelu přímo u návštěvy (`openNisPanel(id)`, `MedevioPanel` /
  `SmartMedixPanel` jsou společné komponenty se sekcí Integrace); Uložit propojí, nastaví cíl jako
  výchozí a zavře panel (`connectNis`). Do sekce Integrace vede jen „Nastavit integrace“
  (`openIntegrations(id)` → `initialOpen`). ⋯ menu je ploché
  (Kopírovat, NIS cíle, PDF, e-mail, tisk, Nastavit integrace), bez submenu Exportovat.
- Kódy jen s integrací: bez propojeného NIS jsou diagnózy i výkony sbalené do tlačítka
  `.codes-collapsed` „Navrhované diagnózy (n) · bez propojení s ambulantním systémem se nevykážou“
  (Topásek, Danihel: kódy patří do AIS, ne do textu). S integrací je první přidaná diagnóza
  „hlavní“ (`.code-main`, `CodePicker mainable`) a výkony se vykážou k ní.
- Nová návštěva během nahrávání: dialog „Nahrávat další návštěvu?“ s CTA „Nahrávat další návštěvu“
  (`confirmNewVisit`); na pozadí se běžící návštěva ukončí a vygeneruje, nový koncept rovnou
  nahrává (`pendingSwitch`). Sekundární „Zůstat u této návštěvy“.
- Pojmenování: `generate` doplní `reason` z `MOCK_REASONS`; jméno pacienta jen když je audio
  vstup ≥ 5 s, jinak je názvem důvod. Seznam i hlavička ukazují „· důvod“ (`.visit-reason`).
- Mikrofon: banner s „Povolit mikrofon“ je na konceptu vidět proaktivně, když je přístup
  zablokovaný (`micDenied && !micGranted && visit.isDraft`), ne až po kliknutí na Nahrát.
  Onboarding krok „Propojit ambulantní systém“ (dřív NIS). Toast vpravo nahoře.
- Štítky jsou hranaté (`--r-xs` 4 px): `.nis-badge`, `.concept-badge`, `.todo-badge`, `.unsaved-badge`, `.tpl-badge`
  (nově obrys místo action tintu), `.tpl-sec`, `.int-badge`, `.src-badge`, `.speaker`, `.code-main`, `.cinputs-count`,
  `.rec-count`. Pilulka (`--r-pill`) zůstává jen klikacím prvkům (tlačítka, `.version-pill--link`, `.code-tag`,
  `.scope-chip`, `.chip`). Rozhodnuto 23. 10. 2026 s Topáskem (TASK-3062), pravidlo 8 ve skillu.
- `AddCard` (`.add-card`): jediná „přidat" karta na konci mřížky (Šablony: Nová šablona, Integrace: Další
  integrace). Celá karta je tlačítko, žádná patička; `.int-grid` i `.tpl-grid` jsou dvousloupcový grid, takže
  karta drží šířku a sloupec ostatních.
- Průvodce: krok s `advanceOn` má v bublině i tlačítko se stejnou akcí (`action: { label, Icon, className }`,
  `.tour-action`), stejný popisek a barva jako prvek v UI (Nahrát v record tintu, Ukončit a vygenerovat
  navy); klik se deleguje na cíl, takže průvodce postoupí stejně jako při kliknutí v liště. V testech
  lékaři u kroku bez tlačítka Pokračovat nevěděli, kam kliknout.
- Tmavý režim (27. 10. 2026): druhá sada hodnot všech tokenů v `:root[data-theme="dark"]`,
  komponenty se nemění. Výchozí podle systému (`prefers-color-scheme`), v menu účtu „Vzhled“ volba
  Podle systému / Světlý / Tmavý (`themePref`, `document.documentElement.dataset.theme`); parametr
  `?theme=dark` nebo build `--theme=dark` (nastaví `window.__AURIS_THEME__`) motiv vynutí. Nové tokeny `--color-on-record` (text na korálové), `--color-backdrop`
  a `--color-on-inverse-line` nahradily natvrdo zapsané rgba překryvy. Tabulka hodnot a kontrastů ve
  skillu `design/.claude/skills/auris-ui/references/tokens.md`.
- `ConfirmDialog`: jediná komponenta pro potvrzovací modály (Zahodit pokyn, Zahodit vstupy, Nahrávat další
  návštěvu?, Smazat návštěvu, Smazat šablonu). Akce v jednom řádku, primární vpravo, sekundární vlevo; na
  mobilu se zalomí. Šířka modálu 480 px, aby se dvě dlouhá CTA vešla vedle sebe.
- Angličtina (12. 11. 2026): celý prototyp přeložen do AJ přes slovník `…-v7.en.js` a `tx()`,
  přepínač jazyka v menu účtu, `?lang=en`. Lékařské zkratky sekcí v AJ: OA → PMH, RA → FH,
  FA → Meds, AA → Allergies, PSA → SH, Závěr → Assessment, Doporučení → Plan, Th.+Dop. → Tx + Plan;
  Subj./Obj. zůstávají. Token `[DOPLNIT]` se nepřekládá (je součástí logiky Dodiktovat/Dopsat),
  v UI se nikdy nezobrazuje. Jména pacientů a lékaře zůstávají česky.
- Neřešeno v prototypu (backlog / otevřené): obnovit starší verzi, blokový editor (Topásek),
  export do SmartMEDIXu do rozepsaného dekurzu, indikátor mikrofonu v composeru.

### V8 (14. 11. 2026, týmy a sdílení návštěv; koncept, netestováno)

- Model: lékař je v jednom nebo více týmech a má vlastní prostor „Moje návštěvy“. Návštěva patří
  tomu, pod kým vznikla (`teamId`, „me“ = jen pro lékaře), kolegové z týmu ji vidí a vidí i autora.
  Mock: Ordinace Vinohrady (3 návštěvy, dvě od kolegů), Poliklinika Budějovická (prázdný tým).
- Přepínač prostoru (`TeamSwitch`) jako hlavička panelu návštěv (karta s iniciálou, název, popisek
  „Tým · 3 lékaři“, ⇅), oddělená hairlinem od bloku „Nová návštěva“ + hledání, aby panel nebyl
  sloupec stejných pilulek. Na mobilu v sheetu se seznamem. Nabídka má sekce Osobní / Týmy, fajfku
  u zvoleného a poznámku, že týmy spravuje administrátor (stejný vzor jako karta týmu v produkci).
  Avatary týmů jsou zatím všechny v action tintu; barva per tým by chtěla brand pastel tokeny. Je to režim: seznam ukazuje jen zvolený prostor, „Nová návštěva“ vzniká v něm. Volba se
  pamatuje (`localStorage`, `auris-team`). Po přepnutí zůstane vybraná návštěva, jen pokud do nového
  prostoru patří; jinak se vybere (nebo založí) koncept v něm. Mobilní seznam zůstane otevřený.
- Chip „V týmu …“ / „Jen pro vás“ (`TeamChip`) pod názvem konceptu: potvrzení, kam se návštěva
  založí, s možností to před nahráváním změnit. Mění i globální prostor, aby koncept nezmizel ze
  seznamu. Composer zůstal beze změny (šablona + vstupy jsou jiná rozhodnutí než vlastnictví).
- Metadata: v seznamu `· MUDr. Nováková` u návštěv kolegů, v hlavičce návštěvy `· Ordinace
  Vinohrady · MUDr. Nováková` (text, ne badge). U vlastních návštěv se autor neuvádí.
- Nabídka týmů (`TeamMenu`) je stejný vzor jako výběr šablony: položka s názvem a popiskem, aktivní
  v action tintu, `menuitemradio`; na mobilu bottom sheet přes stávající pravidlo pro `.popover`.
- Mobil (V7 i V8, 14. 11.): „Nová návštěva“ v celoobrazovkovém seznamu návštěv je plovoucí
  primární tlačítko dole (`.mobile-list-fab`, navy pilulka 48 px, `shadow-float`), stejně jako v
  produkci. Nahoře zůstává jen kontext (ve V8 přepínač týmu) a hledání. Je to jediná akce té
  obrazovky, proto primární; v horní liště hlavní obrazovky zůstává action varianta.
- Neřešeno (otevřené otázky pro produkt): přesun hotové návštěvy do jiného týmu (⋯ menu
  „Přesunout do…“), sdílené šablony a integrace per tým, hledání napříč prostory, správa členů,
  co se stane s rozpracovaným záznamem při přepnutí (prototyp záznam nezastaví, jen přepne seznam).

### V10 (8. 12. 2026, nový editor zprávy; koncept k porovnání s PR 1181, netestováno)

Zapracované dohody ze synců s Topáskem 23. 10., 27. 10. a 2. 11. (TASK-3136, iniciativa Nový editor zprávy).

- **Vizuálně jedno pole (Ondřej 8. 12.):** celá zpráva je jedno pole (`.report-sections--editor`)
  bez rámečku a bez bílého pozadí; při hoveru a během úprav se jen podbarví bíle. Karta zprávy
  při hoveru nemění barvu okraje. Nadpisy sekcí jsou řádky v textu, sekce nemají vlastní
  podbarvení ani velké mezery.
- **Sekční feedback jako režim anotací (TASK-3519, Ondřej 8. 12.):** karta pod sekcí a nabídka po
  ruční úpravě z V9 jsou zrušené. Vstup: chip „Připomínky n“ vedle Vstupů a Historie, akce
  „Připomínka k sekci“ v hoveru i v kebabu. `AnnotationWindow` zabere celou obrazovku jako okno
  historie: zpráva vlevo jen ke čtení, panel připomínek vpravo (na mobilu pod ní). Označení textu
  v jedné sekci ukáže bublinu „Přidat připomínku“; karta má citaci, štítek typu chyby (Formulace /
  Věcná chyba / Závažná chyba / Jiné = cosmetic / factual / critical / other, jako Sections Feedback)
  a popis vlastními slovy. Jde i připomínka k celé sekci a víc připomínek na sekci. Připomínky
  se ukládají k verzi (`version.annotations`: `section`, `start`/`end` v prostém textu sekce,
  `quote`, `category`, `comment`), zvýraznění v textu a karty se navzájem vybírají, jde je upravit
  a smazat.
- **Metadata zprávy:** jen chipy Vstupy, Historie a Připomínky a stav uložení (bez popisu verze).
- **Jeden editor s bloky:** `.report-sections` je jediné `contentEditable` pole (`editorRef`), nadpisy
  sekcí, karty feedbacku, kódy a skryté sekce jsou `contentEditable={false}`. Editovatelná jsou jen
  těla `.section-body[data-sec-idx]`; `syncBodies` po každé změně porovná serializovaná těla s
  výchozím stavem (`baseline`) a změněná pošle do `onDraftInput`. Klik rovnou edituje.
- **Sekce nejde smazat, přidat ani přesunout:** `onEditorKeyDown` zachytí mazání, psaní, Enter, vložení
  i vyjmutí přes víc sekcí (`deleteAcross`): smaže jen text, prázdná sekce dostane prázdný řádek.
  Backspace na začátku sekce a Delete na konci jen přeskočí do sousední sekce, nadpis nesmaže.
  Enter vkládá zalomení řádku (`insertLineBreak`), vložený text je vždy prostý.
- **Navigace:** šipky jdou plynule přes sekce, Alt+↑/↓ skočí na začátek předchozí/další sekce,
  Ctrl/Cmd+A označí celou zprávu napříč sekcemi a nic mimo ni. Escape zahodí neuložené úpravy.
- **Bez toolbaru:** formátování jen v kontextové bublině po označení textu (v jedné sekci), přes víc
  sekcí bublina nabídne jen Zobrazit zdroj.
- **Hover sekce:** zvýraznění celé sekce a akce (připomínka, upravit hlasem, skrýt, kopírovat).
  Na mobilu (≤ 768 px nebo bez hoveru) místo nich kebab `.sec-kebab` s akčním menu.
- **Aplikované úpravy jako stavové ikony v hoveru:** `sectionMarks(history)` z historie verzí pozná
  u každé sekce vygenerování AI a každou další změnu (ručně `UserPen`, hlasem `Mic` s pokynem,
  obnovení `Undo2`). Verze nesou `editKind` (`manual` / `voice` / `restore`) a u hlasu `instruction`.
  Trvalý odznak „AI“ u sekce zmizel.
- **Verze v okně připomínek (Ondřej 8. 12.):** vlevo seznam verzí jako v historii (s počtem
  připomínek), připomínky jdou dávat ke kterékoli verzi (`onSave(versionId, note)`). U sekcí změněných
  oproti předchozí verzi je štítek „upraveno v této verzi“. Rozdíl po slovech (`wordDiff`, přidané
  zeleně, odebrané přeškrtnuté) je v připomínkách i v historii vidět výchozí, chip ho skryje.
  Připomínky jdou přidávat i nad rozdílem (pozice se počítají v textu nové verze, `visibleOffset`),
  u každé úpravy je ikona „Okomentovat úpravu“, která jedním kliknutím založí připomínku s citací
  změny (`change: {removed, added}`). Panel připomínek je stejný detail panel jako v Šablonách a
  Integracích (`detail-panel` / `detail-inner`). Okno připomínek se možná později sloučí s historií.
- **Vzhled zprávy (Ondřej 11. 12., z variant A–E vybrána E):** celá karta zprávy je bílá, pole
  při hoveru ani úpravách nemění pozadí. Najetí na akce sekce (a otevřené menu sekce na mobilu)
  ukáže čáru vlevo od sekce jako u citace.
- **Historie a připomínky v jednom okně (Ondřej 11. 12.):** chip „Historie“ (s počtem připomínek)
  otevře `AnnotationWindow`: verze vlevo, rozdíl oproti předchozí verzi, připomínky k sekci, k označení
  i k úpravě přes štítek „Okomentovat“ (styl jako Dodiktovat), dole Obnovit jako aktuální a Kopírovat
  verzi. Samostatné okno historie a chip Připomínky se už nepoužívají.
- **Text před a za zprávou (Ondřej 11. 12.):** šipka nahoru na prvním řádku první sekce založí blok
  bez nadpisu „Text před zprávou“, šipka dolů na posledním řádku poslední sekce „Text za zprávou“
  (sekce s `free: "pre" | "post"`). Z nich kurzor dál neuteče, prázdný blok se při uložení zahodí.
- **Úpravy hlasem** běží dál v panelu pokynu se štítkem sekce (`dictScope`).
- **Režim úprav ve spodní liště (Ondřej 8. 12., upřesněno 11. 12.):** po kliknutí do zprávy zůstávají v liště běžné akce, přepne se až první úpravou textu
  (`composerMode === "manual"`, stav `manualEdit`): „Upravujete zprávu“, štítek „Neuloženo“, Zrušit
  a Uložit změny. Uloží i kliknutí mimo zprávu (`onEditorBlur` → `onEditorExit`). Zrušit i Esc
  změny opravdu zahodí (`cancelManualEdit`, ref `manualCancelRef` zabrání uložení při blur).
  Nahoře v metadatech zůstal jen zelený štítek „Uloženo“ (`savedInfo`).
- **Tokeny:** místo `[DOPLNIT]` dva štítky Dodiktovat (režim pokynu) a Doplnit (označí štítek, psaní
  ho nahradí). Znak @ otevře nabídku `TOKEN_ITEMS` (Doplnit, Dnešní datum), šipky + Enter vloží.

### V9 (4.–8. 12. 2026, historie verzí ve vlastním okně a sekční feedback; koncept, netestováno)

- Problém z V7/V8 ([TASK-3283](https://app.notion.com/p/41eb730d8be48054a02ce5b1695a214b)): po
  rozbalení „Zobrazit starší verze“ byly všechny verze pod sebou a nebylo jasné, že „Kopírovat“ v
  liště kopíruje jen poslední verzi.
- Na stránce návštěvy je teď vždy jen aktuální verze, takže „Kopírovat“ v liště jednoznačně kopíruje
  ji. U aktuální zprávy se nezobrazuje číslo verze. Akce nad zprávou mají v metadatech pod názvem
  jeden vzor (`meta-chip`) s ikonou, popiskem a počtem: „Vstupy“ (ikona složky jako přepínač v
  produkci) a „Historie“ (hodiny zpět, jen když existuje starší verze). Druhý vstup do historie je
  položka „Historie verzí“ s počtem v menu ⋮ návštěvy. Rozbalovač pod zprávou zmizel.
- Okno historie (`HistoryWindow`) je přes celou obrazovku bez horní lišty. Vlevo panel verzí ve
  stejném stylu jako seznam návštěv (`listpanel`, `visit-item`, `group-label`): nahoře „← Zpět na
  poslední verzi“ (styl tlačítka „Nová návštěva“), pod tím „Historie verzí“ a položky „Verze N ·
  aktuální“ s časem a původem. Vpravo nahoře křížek, uprostřed náhled vybrané verze jen pro čtení
  (max. 860 px), dole plovoucí lišta akcí jako na stránce návštěvy (CTA dáváme dolů): sekundární
  „Obnovit jako aktuální“, primární „Kopírovat verzi N“. Číslo verze v popisku řeší nejasnost, co se
  kopíruje. Výchozí výběr je poslední starší verze.
- Obnovení nic nepřepisuje: vznikne nová verze nahoře (kopie vybrané, původ „Upraveno lékařem“),
  okno se zavře a toast řekne „Verze 1 je znovu aktuální jako verze 3“. Tím je vyřešený i bod
  „obnovit starší verzi“ z backlogu V7.
- Mobil: nahoře „Zpět na poslední verzi“ a křížek, pod tím vodorovný pruh verzí, dole lišta s
  obnovením jako ikonou a „Kopírovat verzi N“ přes zbytek šířky. Escape okno zavře.
- Výchozí motiv je světlý, ne podle systému; systémový a tmavý jdou zvolit v menu účtu,
  `?theme=dark` a build `--theme=dark` dál vynutí tmavý.
- Sekční feedback (8. 12., iniciativa „Historie a sekční feedback – nová vizualizace“): u každé
  sekce aktuální zprávy je v liště akcí (na hover) bublina „Připomínka k sekci“. Otevře pod sekcí
  kartu „Co je v sekci … špatně?“ se štítky Formulace / Věcná chyba / Závažná chyba / Jiné (odpovídají
  kategoriím cosmetic / factual / critical / other v Sections Feedback), nepovinným komentářem s
  upozorněním na údaje pacienta a akcemi Zrušit / Odeslat připomínku (Odeslat až po výběru štítku).
  Po odeslání zůstane u názvu sekce tlumený štítek s kategorií (komentář v tooltipu) a toast.
- Po ruční úpravě sekce se pod ní nabídne řádek „Upravili jste tuto sekci. Co v ní bylo špatně?“ se
  stejnými štítky; klik otevře kartu s předvybranou kategorií, křížek nabídku zavře. Dnes sekční
  feedback vzniká právě u ručních úprav.
- Připomínka patří k verzi zprávy (jako „Report version“ v Sections Feedback), takže je vidět i v
  okně historie u dané verze a nová verze začíná bez štítků.
- Všechny úpravy podle Ondřejovy zpětné vazby 4. a 8. 12. Otevřené: porovnání dvou verzí (rozdíly)
  prototyp neřeší.

## Kam dál

- Testovací skript, mock data a checklist příprav:
  [TASK-2478 Uživatelské testování konceptu s lékaři](https://app.notion.com/p/3b5b730d8be48106ae8bce3970683775).
- Otevřené tikety k V6: lékový agent a kódy v editaci, onboarding
  flow, legislativní ověření MKN kódů (vše v iniciativě výše).

## Onboarding video

Narrated screencast of V6 ("Auris One: první kroky", 3:41) lives in `demo-video/` (scenes as code for the
`product-demo-video` skill; the kit's `scripts/src` is copied in from the skill zip, see `demo-video/README.md`).
First cut 15. 10. 2026 with a placeholder espeak voice; ElevenLabs needs the API host allowed and the key in the
environment.
