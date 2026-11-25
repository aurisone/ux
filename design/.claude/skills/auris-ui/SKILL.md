---
name: auris-ui
description: >
  Auris One UI design rules, tokens and screen templates (from the Návštěvy prototype V7 and the
  Notion page "Design system: základy z prototypu V6"). Use this skill whenever you create, change
  or review anything a user sees: React components in src/, pages, dialogs, side panels, forms,
  buttons, empty/loading/error states, the prototypes in design/prototypes/, Figma-to-code work,
  or a "does this look right" UI review. Apply it even when the request never mentions design,
  design system, UX or accessibility; a new button or a new modal is enough to need it.
user-invocable: true
---

# Auris UI

Rules that keep every screen of Auris One consistent: which button goes where, which control fits
which choice, where settings live, how states and copy behave. They come from the UX/UI revamp
prototype (V6, extended by V7 after four doctor tests) and are the contract for both the prototypes and the production app.

The skill lives in `design/.claude/skills/` and therefore loads for work under `design/`
(prototypes). After the review with Topásek it moves to the root `.claude/skills/` so it also
governs `src/`.

Sources of truth, in this order:

1. Notion: "Design system: základy z prototypu V6" (tokens, components, principles, templates)
   https://app.notion.com/p/3ecb730d8be48157ae6bc8198a18ef88
2. Prototype V7: `design/prototypes/navstevy/versions/auris-navstevy-prototyp-v7.jsx` (`:root`
   holds the tokens; V6 is the tested reference) and `design/prototypes/navstevy/README.md`
3. Production: `src/components/ui/CUSTOMIZATIONS.md` (shadcn aria-luma, what may be edited)

Read `references/tokens.md` when you touch colors, type or spacing. Read
`references/components.md` when you build or pick a component. "Core principles" is the
tie-breaker when no rule fits.

## How to use it

**Before building**: name the screen template the work belongs to (section "Screen templates").
If none fits, say so and propose one instead of improvising a layout.

**While building**: pick controls from the decision tables below. The tables exist so two people
(or two sessions) land on the same answer.

**Before finishing**: run the checklist at the end on everything you changed and list the
violations you found and fixed. A review request gets the same checklist, with file and line for
each finding and a one-line fix. Report "no findings" explicitly when that is the case.

## Core principles

The rules below are the principles applied to known cases. When no rule covers a case, or two
rules pull apart, decide from these, in this order, and say which one decided.

1. **The doctor is older, busy and between patients.** Design for reduced vision, dexterity and
   patience: big targets, words on every action, one thing at a time. When unsure, take the
   safer and more conventional option; the doctor has no time to learn ours.
2. **The report is the product; everything else gets out of its way.** The screen shows one
   report, one next action, and nothing that competes with reading or dictating. A control earns
   its place by moving the visit forward, not by being available.
3. **Same thing, same look, same word, everywhere.** A template is always icon plus name, a
   state is always a badge, a delete is always Smazat. Consistency is what lets the hand and the
   eye stop reading; a one-off saves minutes today and costs trust forever.
4. **Nothing moves or disappears without the doctor doing it.** Content is edited in place,
   panels dock beside the report, loading keeps the shape of the content, and every change is
   acknowledged within 100 ms and reversible where it can be.
5. **Say what happens, in the doctor's language.** Buttons are verbs, errors say what to do next,
   copy is Czech, formal, short, and never asks the doctor to understand how Auris works inside.
6. **Accessible is the floor, not a feature.** WCAG 2.1 AA contrast and focus, keyboard and
   screen-reader paths, and the e2e a11y suite covering every surface, in both themes.
7. **One source of truth per decision.** Tokens live in CSS, components in `ui/`, rules here.
   Never a second copy, never a hardcoded value, never a rule that only lives in someone's head.

## Rules

Each rule says why. When a rule and a request conflict, raise it in one sentence, name the
principle behind the rule, and follow the user's decision, but never silently drop the rule.

### Actions

1. **One primary action per view.** A screen, panel, card or dialog has at most one filled navy
   button. Two primaries next to each other remove the hierarchy that tells a doctor what to do
   next. Equal choices are both secondary.
2. **Primary is rightmost, secondary to its left.** Action rows align right; in a side panel the
   row sits at the bottom. Cancel/Zrušit stands left of the primary. Readers scan to the end of
   the row for the main action, so keep it there.
3. **`Button variant="action"` is for in-context actions on content**: Upravit s AI, Stáhnout,
   Přidat vstup, Kopírovat. Never for navigation or confirmation. It signals "this changes the
   thing you are looking at", not "this moves you elsewhere". The secondary input buttons
   (Poznámka, Příloha), Nová návštěva in the desktop list and the mobile top bar, and the round
   + / ⋯ in the mobile composer are all the same variant. Pick the variant, never paint a plain
   button with the action colour: the variant owns its tint (`--color-action`) in both themes.
   The one exception is the mobile visit list screen: there Nová návštěva is the view's only
   action, so it is the primary, floating at the bottom (48 px pill, label, `shadow-float`),
   where the thumb is and where the top of the list stays free for context (team, search).
4. **Destructive is red tint with a trash icon, never solid red.** Delete, disconnect, discard.
   Destructive sits left of the non-destructive action in the same row (input detail: Smazat ·
   Zrušit · Uložit). In a confirmation dialog the confirmed action is the rightmost one even when
   it is destructive (Zrušit · Smazat), because confirming is what the dialog is for. Irreversible
   actions get a confirmation dialog; reversible ones get a toast with Zpět instead of a dialog.
   Every confirmation dialog is the one `ConfirmDialog` component: title as a question, one
   sentence on what happens, two actions in one row.
5. **`variant="record"` and `record-tint` belong to recording and dictation only** (Nahrát,
   Dodiktovat, section microphone, live state). Doctors learn the coral of those variants means
   "the microphone is involved"; using the colour anywhere else, or any other variant for the
   microphone, breaks that.
6. **Icon-only buttons only for universally known icons**: close, more (⋯), copy, microphone.
   Everything else carries a label. Add `aria-label` to every icon-only button.
7. **Hover-revealed actions are shortcuts, not the only path.** A section's hover microphone has
   the composer's Dodiktovat as its permanent twin. Keyboard and touch users never see hover.
8. **Metadata is plain text, a label is a small rectangle, a pill is something you can click.**
   Time, version, input count: text in muted. Koncept, NIS, K přenosu, Vlastní, Nastaveno,
   section chips in a template card, speaker labels: badges with `--r-xs` (4 px), overline or
   caption type, a tint or a hairline, never a hover, cursor or focus state, never the action
   tint (that is the colour of buttons). The pill radius (`--r-pill`) is reserved for things that
   react to a click: buttons, the version anchor, code chips with their +, the scope chip with its
   ×, inputs. Shape alone then tells a doctor what is clickable, which size and colour could not
   at badge size (the V7 version pill and a section chip were identical). Decided 23. 10. 2026
   with Topásek (TASK-3062); labels everywhere make states invisible, so still use them only for
   states. The one round exception is a count bubble (`draft-badge`), which is a circle, not a
   pill.
    A count that opens something is a button with a verb and the count, with correct Czech
    declension: Zobrazit 1 vstup / 2 vstupy / 5 vstupů, and Skrýt vstupy while open. Never a bare
    "1 vstup" (reads as metadata) or "Zobrazit vstupy (1)" (reads as an unread badge). Same for
    any collapsed list: Zobrazit 3 starší verze.

### Choices and inputs

9. **2–5 mutually exclusive options that should stay visible: radio group or chips** (template
   picker). More than five: a select with search. Hiding a 3-way choice in a select costs a click
   for nothing; showing 12 chips costs the whole row.
10. **On/off with immediate effect: switch. Checkbox only inside a form that is saved with a
    button.** A switch promises that flipping it already did something. A switch that is on is
    always success green (`--color-success`, the same green as the NIS and Připojeno badges),
    never navy: navy is reserved for primary actions and the selected state. Off is `--color-line`,
    the knob stays white in both states.
11. **Segmented toggle only for switching the view of the same data** (přepis / původní). Never
    for settings; settings use switches or selects so they read as persistent.
12. **Text content is edited in place, with nothing moving.** Hover shows the section is
    editable (background only, no layout change), a click puts the caret where the doctor
    clicked, and the text stays the same element it was. Smart tokens (drug chip, Dodiktovat
    CTA) stay clickable inside the text and are deleted as a whole with Backspace, like chips in
    a Google Doc. Edits across several sections form one draft; clicking outside the report,
    switching the visit or the section saves it as one new version, Escape discards it. Structured
    fields are edited in a form in the side panel. Prompt-based editing (AI instructions) is a
    separate mode with its own bar; it never replaces editing in place.
13. **A field has a label above it; the placeholder is an example, not the label.** Help text
    sits below the field, errors below the field in destructive color. Placeholders disappear on
    focus, labels do not.

### Layout and navigation

14. **Settings, item detail and context (Odkud se to vzalo) live in the right side panel, never
    in a modal.** The panel is docked: it narrows the main column and keeps it interactive.
    Modals are for confirmations and short one-off forms only. Doctors keep the report in view
    while they look at a source or an input.
15. **Main content is one column, max 780 px.** Cards grid: two columns in 820 px. Wider text
    lines hurt reading of clinical text.
16. **The left rail is the only primary navigation.** Every rail section uses one of the screen
    templates below so moving between sections feels like the same app.
17. **Lists are chronological, newest first, grouped Dnes / Včera / older dates.** Search filters
    the same list; it never opens a new view.

### States and feedback

18. **An empty state names the next step and points at the control that does it.** "Vyberte
    šablonu, zaznamenejte návštěvu…" plus an arrow to the composer, not just "Nic tu není".
19. **Loading longer than a second shows a skeleton in the shape of the content.** Spinners only
    inside a button that was just pressed.
20. **Every action confirms itself within 100 ms**: content changes, a toast appears or the
    button shows its pressed/loading state. Long operations show progress ("Aktualizuji…").
21. **An error says what happened and what to do, and offers the action** (Zkusit znovu,
    Nastavit, Povolit mikrofon). Never a bare "Něco se pokazilo".

### Text and icons

22. **Buttons are verbs in the infinitive**: Založit návštěvu, Upravit šablonu, Smazat. The report's
    edit action is "Upravit s AI" (it opens the prompt bar, not a text editor; plain text is edited
    in place by clicking into it, rule 12). Never a
    noun, never OK/Ano/Ne. A doctor should be able to answer "what happens when I press this".
23. **Sentences end with a period, labels do not.** Formal address (vykání), no exclamation marks.
    Czech UI copy; code, comments and logs in English (repo rule).
24. **One icon set (lucide), 13–20 px, icon color equals the text color next to it.** The template
    icon is part of the template name wherever the name appears.
25. **Geist for all app text, weights 300–500 only.** Larger text gets the thinner weight
    (display Light 300, title Regular 400), smaller text the thicker one (headings, buttons,
    labels and captions Medium 500), so line thickness looks uniform across the layout (brand
    guidelines, p. 17). Never Semibold or Bold: emphasis comes from size, color and spacing.
    Buttons are always the strong class (14 / 500), whatever their size looked like before.
    Geist is the app's extension of the brand manual; Bagoss Standard (`--font-brand`) stays the
    marketing face for the website and print, not for the product UI.
26. **Text and lines on light backgrounds are navy** (or navy-derived tints for muted text and
    hairlines). Beige and white carry the big areas; lavender, yellow and coral are accents, used
    as navy + one accent per element. Low-contrast pairs (coral on beige, lavender on white) are
    for decorative elements or very large text only, never for reading text (brand guidelines,
    p. 14–15).
27. **Shadow means "floats above content", nothing else.** Three elevation levels: level 0 is
    everything in the page flow (cards, lists, the docked side panel, the change and dictation
    cards): white surface plus a hairline, no shadow. Level 1 is a surface that renders over
    content and is usually sticky (composer, prompt bar, mobile generate button): `shadow-float`.
    Level 2 is a temporary layer over everything (popover, menu, formatting bubble, toast,
    dialog, bottom sheet): `shadow-pop`. A flat card on a white surface needs `color-subtle` or
    a hairline or it disappears. The brand's website works the same way.

28. **On mobile, menus and selects open as a bottom sheet, not as an anchored popover.** Template
    select, more (⋯) menus, export targets, the account menu: a sheet from the bottom with a handle,
    dimmed backdrop, full-width rows. An anchored popover is the exception, only for an action tied
    to a spot in the text (drug alternatives, selection bubble). In the prototype this is one CSS
    rule on `.popover` inside the mobile media query.

29. **Mobile controls are 48 px tall and every primary or secondary action carries a label.** Only
    +, ⋯ and × may be icon-only. The composer is one row: template select left, menu button, the
    labelled primary action right. A full-screen list keeps its one action as a floating pill at
    the bottom, not at the top. Older users are the persona; size and words beat compactness.

30. **A template declares which input kinds it supports and which one is primary; the buttons
    never change places.** On desktop the composer always shows Nahrát · Poznámka · Příloha in
    that order; the primary kind is the one labelled pill, the others are round icon buttons.
    The primary is coral (`--color-record`) when it is the recording and full lavender
    (`--color-accent`) otherwise, identical on both devices. On mobile only the primary is
    visible as the labelled pill, the rest sit under +. Unsupported kinds stay in their place,
    disabled with a one-line reason (Šablona X nepodporuje vstup Y), never hidden and never
    reordered, so the hand learns positions once and the doctor learns the rule instead of
    hunting for the button. Changing the template changes colours and labels, not positions.

31. **A menu that offers a configurable set ends with a shortcut to its settings**, after a
    divider: the template select ends with Upravit nabídku šablon, the export menu with Nastavit
    formát kopírování and Nastavit integrace. A shortcut to one setting opens that setting in the
    side panel in place (the doctor stays on the visit, saves, closes); a shortcut to a whole
    section (Integrace, Šablony) navigates. Never put the setting itself into the menu as a switch
    or radio, even when it is binary: a menu holds actions, settings live in the panel (decided
    14. 10. 2026 after the Kajzar test, where the doctor looked for the copy format in the export
    menu). Corners nest concentrically: an element in its parent's corners (menu item, the
    Začínáme card in the list panel) gets the parent radius minus the parent padding, floored at
    `--r-sm`, via `--r-parent` / `--pad-parent` on the container and `.nested` on the child
    (see references/tokens.md), never a fixed radius of its own.

32. **Components respond to their own width, not the viewport.** A row of actions that can be
    squeezed by a side panel (the composer, a card footer) uses a container query on its wrapper
    and folds into its compact variant (+ / ⋯ menu, short labels) when its container gets narrow.
    Viewport breakpoints are only for the page layout (rail, list, panel as sheet).
33. **First run is a short modal followed by an optional in-place tour, never a long modal.** The
    modal asks only what the app cannot work without (specialty as a select, microphone permission
    with the browser prompt mocked and the blocked state explained) and then offers the tour. The
    tour is Joyride-shaped: a spotlight on the real control, a tip with a counter, at most 9 steps,
    each step a `{target, title, content, placement}` entry so it ports to React Joyride. A step
    whose target is not mounted is skipped. The tour walks the user through their own first
    visit (record, read the example conversation aloud, end and generate, then the finished
    report) instead of a seeded demo; a step that asks for a click has no Pokračovat button, the
    action itself advances it, and the tip repeats that action as its own button with the same
    label and colour as the control in the UI (Nahrát in the record tint, Ukončit a vygenerovat
    navy), delegating the click to the real control. Doctors in every test hesitated at a tip
    with no button; the duplicate costs nothing and both paths advance the tour. Progress lives in a collapsible Začínáme card
    (progress stays visible when collapsed, the card can be hidden) and the help menu in the rail
    reopens the card and restarts the tour at any time. A tour the user skipped or left early
    leaves a small warning-coloured dot on the help icon and on the restart item until the tour
    is started again; the dot is a nudge, never a modal or a toast.
34. **A collapse chevron points where the content will move, not at the state.** A collapsible
    anchored to the top of its container (a report section, version history) shows ↓ collapsed
    and ↑ expanded. One anchored to the bottom (the Začínáme card above the list footer) shows
    ↑ collapsed and ↓ expanded, because its body grows upward. Reading the chevron as "where
    does the click take the content" is the only rule; "down means closed" is not.
35. **Content never fades out; it scrolls under the floating element.** No mask or gradient at
    the edge of a scroll area, under the docked composer, or at the bottom of a card grid. The
    composer floats with its shadow (rule on elevation) and the report simply continues under it,
    on desktop as on mobile; the scroll area only keeps bottom padding so the last line can be
    scrolled above the dock. A truncated preview is cut by a "Zobrazit celou verzi" button, not by
    a fade.
36. **A section of the report can be hidden, in this report or in the template.** A hover
    EyeOff icon next to the section's microphone opens two choices: hide here (visit state) or
    stop showing in template X (template state). A hidden section stays as a one-line row with
    Zobrazit so nothing silently disappears, and it is left out of copy and export. Doctors
    delete sections they never fill (Subj. in a follow-up); deleting text by hand each time is
    the failure the rule prevents. Ctrl/Cmd+A inside the report selects the report only.
37. **Stopping a dictated instruction performs it.** In Upravit s AI there is no second
    "apply" step after the stop: the stop button is secondary (record tint, outlined, never the
    filled primary) so it does not compete with the main CTA, and the result card offers Zpět.
    A "save as template rule" offer appears only when the same instruction repeats for the same
    template, never on the first edit (0/4 doctors used it on first sight).
38. **A split button's menu performs and remembers.** Picking a target in the export caret runs
    that export now and makes it the default; the menu header says so. Its rows are action
    items, never radios: a radio promises "pick a setting, nothing happens yet", which is exactly
    what this menu does not do. The remembered target carries a small trailing marker (check +
    "výchozí") instead. A target that is not
    connected is still a clickable row ("X není propojen · Připojit") that opens that
    integration's settings in the docked side panel while the doctor stays on the visit (rule
    14: one setting opens in place), never a disabled row and never a jump to the Integrace
    section; saving connects it, makes it the default target and closes the panel, so the
    export the doctor came for is one click away. The ⋯ menu lists the same targets flat, no
    submenu.
39. **Codes (diagnoses, procedures) exist only with a connected ambulatory system.** Without an
    integration they collapse into one row that says why ("bez propojení s ambulantním systémem se
    nevykážou"); doctors want codes in the AIS, not in the report text. The first added diagnosis
    is the main one and procedures are reported against it.
40. **Starting a new visit while recording asks about the next visit, not about ending.** The
    dialog is "Nahrávat další návštěvu?" with the primary "Nahrávat další návštěvu"; the running
    visit is ended and generated in the background. The CTA names the doctor's intent (record the
    next patient), never the system's side effect (end and generate).
41. **A version pill is an anchor.** "Verze 3 ⟲ 2" in the report header is a button that opens
    and scrolls to the version history; a bare caption is how history stays undiscovered (0/4 in
    tests). A visit is named by the patient when the recording is long enough to carry a name,
    otherwise by the reason for the visit, and the reason is shown next to the name in the list.
43. **A grid of cards ends with one AddCard, never a bespoke tile.** Wherever a doctor can add
    another item of the kind the grid shows (template, integration, later a member or a device),
    the last cell is the shared `AddCard`: dashed hairline, transparent background, the + in the
    same icon tile as the cards, a noun title naming what gets added (Nová šablona, Další
    integrace) and a one-line purpose; the whole card is the button, no footer and no second
    link. It sits in the same grid as the cards, so it keeps their width and column, and a card
    that needs a different shape (a footer with status, a contact link) is a sign it is not an
    "add" card. Two different tiles for the same job were the first thing that looked off in the
    22. 10. review.
44. **A blocked permission is shown before the doctor needs it.** When the microphone is blocked,
    the Povolit mikrofon banner is on the empty visit from the start, not after the first click on
    Nahrát.

## Decision tables

### Which button

| Role | Prototype class | Production `Button` variant | Use for |
| --- | --- | --- | --- |
| primary | `btn-dark` | `default` | the one main action of the view |
| secondary | `btn-outline` | `outline` | cancel, equal alternatives, "Upravit šablonu" placeholders |
| action (tint) | `act-btn`, `btn-tint` | `blue` | actions on content: Upravit s AI, Stáhnout, Přidat vstup |
| destructive | `act-btn--danger`, `btn-danger` | `destructive` (+ `Trash2` icon) | Smazat, Odpojit, Zahodit koncept |
| record | `input-btn--audio`, `dict-start`, `sec-mic` | `record` | anything that starts the microphone |
| ghost icon | `circle-btn--ghost` | `ghost` + `size="icon-sm"` | close, more, copy |

`secondary` in production is a filled light gray; do not use it for the "secondary" role above,
that role is `outline`. Variants and sizes are as of the React Aria migration (October 2026);
confirm against `src/components/ui/button.tsx` on the branch you are on before citing them.

### Which control for a choice

| Situation | Control |
| --- | --- |
| pick one of 2–5, keep all visible | radio group / chips |
| pick one of many | select with search (Combobox) |
| on/off, applies immediately | switch |
| on/off, saved with the form | checkbox |
| switch view of the same data | segmented toggle (Tabs) |
| pick several of a short list | checkbox group |
| free text, one line | input with label above |
| free text, multi-line | textarea that grows |

### Which surface

| Content | Surface |
| --- | --- |
| detail of a list item, settings group, source of a passage, integration setup | right side panel (docked, non-modal) |
| confirmation of an irreversible action | dialog, two buttons, primary = the action |
| short one-off form (rename, consent person) | dialog |
| formatting or small contextual menu | popover anchored to the trigger |
| transient confirmation | toast, with Zpět when reversible |
| mobile detail | bottom sheet |
| mobile menu or select (template, more, export targets, account) | bottom sheet with handle; anchored popover only for an action tied to a spot in text (drug alternatives) |

## Screen templates

**A. Workspace (Návštěvy)**: rail 92 px, list 296 px (search, grouped items, Začínáme card),
main column 780 px (H1 + metadata header, content, docked composer at the bottom), side panel
392 px.

**B. Card overview (Šablony, Integrace, Nastavení)**: rail, H1 with one sentence, two-column card
grid in 820 px (one column under 768 px), card click opens the detail in the side panel with the
action row bottom-right. A card that can be on or off carries an "Aktivní" switch in its top-right
corner, outside the clickable area, so the switch never opens the detail. Šablony: an inactive
template dims, drops out of every template picker (composer, chips, report title, mobile sheet) and
stays on the Šablony page to be switched back on; the last active template cannot be switched off
(disabled switch with a tooltip). Using an inactive template from its detail activates it.
Settings uses this template: group cards (Účet, Ordinace, Nahrávání, Výstupy a export,
Předplatné), the group's form in the panel, primary Uložit bottom-right.

**C. Mobile**: top bar with logo and list button, list as overlay, panel as bottom sheet, composer
as one row with 48 px controls: concept = template select left, + menu, labelled primary input
(Nahrát / Vyfotit / Poznámka per template); report = ⋯ menu (add input, change template), Upravit s AI,
and the same export split button as desktop with short target labels (Kopírovat, Do Medevia,
SmartMEDIX, PDF, E-mailem, Vytisknout). Every menu and select opens as a bottom sheet. The composer row switches to its compact form
by its own width (container query on the dock, under 736 px of content), so it also folds when
the side panel narrows the main column on desktop; the rest of the layout switches at 768 px; the top bar offers Nová návštěva and
the logo opens a concept too; the dock keeps 18 px plus safe-area from the bottom edge. Desktop first; mobile is verified, not designed, until the test with
doctors is done.

## Production notes

- Components come from shadcn style `aria-luma` (react-aria-components). Never hand-edit
  `src/components/ui/`; divergences live in `CUSTOMIZATIONS.md`. Compose custom components
  (DetailPanel, Composer, ReportCard…) outside `ui/`.
- The docked side panel is a standalone react-aria `Dialog` inside an `<aside>`, not a `Sheet`;
  `Sheet` and `Modal` are modal and would hide the report from screen readers.
- Every UI change must keep `e2e_tests/tests/accessibility.spec.ts` green and must drive
  conditionally rendered surfaces (panels, dialogs) into view before the axe scan.
- Tokens: production uses Tailwind tokens in `src/index.css` (`--brand-*`, `--primary`,
  `--destructive`…). `references/tokens.md` maps the prototype tokens onto them and holds the dark
  theme values (proposal). Never hardcode a colour, shadow or overlay rgba in a component: a dark
  theme is a second token set, not a second set of components.
- Copy is Czech first and must stay translatable: in the prototype every user-visible string goes
  through `tx("Český text")` with the English in `versions/auris-navstevy-prototyp-v7.en.js`
  (switch: account menu › Jazyk, or `?lang=en`). Never derive a lookup key, regex or
  string comparison from user-visible copy without routing it through `tx()` too, and never
  concatenate sentence fragments; use a `{0}` placeholder. Section abbreviations in English:
  OA → PMH, RA → FH, FA → Meds, AA → Allergies, PSA → SH, Závěr → Assessment, Doporučení → Plan.

## Checklist (run before finishing, report findings)

- [ ] Exactly one primary per view; primary rightmost; destructive left of it; cancel left of primary
- [ ] Button roles use the right variant; `record` only for the microphone; no solid red; no
      colour, radius or shadow set on a plain element that a variant or component already owns
- [ ] Icon-only buttons are close/more/copy/mic only and have `aria-label`
- [ ] Hover-only actions have a permanent twin
- [ ] Metadata is text, badges (4 px) are states, pills are clickable
- [ ] Choice controls follow the table (radio/chips vs select, switch vs checkbox, toggle only for views)
- [ ] Fields have labels above; placeholders are examples
- [ ] Settings/detail/context in the side panel, modals only for confirmation or short forms
- [ ] Empty, loading and error states exist and name the next step
- [ ] Every action gives feedback; irreversible ones confirm, reversible ones offer Zpět
- [ ] Copy: verbs on buttons, sentences with periods, vykání, Czech UI / English code
- [ ] Geist everywhere, weight by scale (300–500, never 600+), buttons strong; only tokens, no new hex or font size
- [ ] Shadow only on floating (level 1) and overlay (level 2) surfaces; in-flow cards are flat with a hairline
- [ ] a11y suite covers the new surface
