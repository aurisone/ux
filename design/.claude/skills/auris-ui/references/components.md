# Components

Inventory from prototype V6. "Base" components map to shadcn aria-luma in `src/components/ui/`;
"custom" ones are Auris-specific and live outside `ui/`.

## Base (shadcn aria-luma)

| Component | Prototype | Notes |
| --- | --- | --- |
| Button | `btn-dark`, `btn-outline`, `act-btn`, `btn-danger`, `input-btn--audio`, `circle-btn--ghost` | variants `default`, `outline`, `blue`, `destructive`, `record`, `ghost`; see the button table in SKILL.md |
| Badge / Chip | `concept-badge`, `nis-badge`, `todo-badge`, `tpl-badge`, `tpl-sec`, `chip`, `scope-chip`, `code-tag` | badges are 4 px rectangles (`--r-xs`), never clickable; template picker chips, scope chip (×) and code chips (+) are pills because they react to a click |
| Input, Textarea | `int-input`, `note-edit-area`, `section-edit` | textarea auto-grows; inline editor is a transparent textarea |
| Select | `typeselect`, `typeselect-title` | template select shows icon + name + chevron; description in the option |
| Switch, Checkbox | integrations toggles | switch = immediate effect |
| Tooltip | `tip` | short, no actions inside |
| Popover | `fmt-bubble`, `visit-menu` | formatting bubble on selection, more-menu |
| Dropdown menu | `split-*` | export split button (Kopírovat ▾ PDF, e-mail, tisk) |
| Dialog | `ConfirmDialog` (`modal-backdrop` + `modal`, `role="alertdialog"`) | confirmation only; title as a question, text says what happens, actions in one row: primary right, secondary left (destructive left of the primary); never hand-rolled markup |
| Sheet (mobile) | `detail-panel` on mobile | bottom sheet |
| Toast | `toast` | with Zpět when reversible |
| Progress | `onb-bar` | Začínáme card |
| Collapsible | `hist-*` | version history |
| Tabs | transcript / original | segmented toggle for the same data |
| Skeleton | `SkeletonReport` | shaped like the report, shows the template name |

## Custom (Auris)

| Component | Prototype | What it does |
| --- | --- | --- |
| Composer | `composer`, `composer--docked`, `cinputs-*` | modes: empty, inputs, generating, generated (docked), prompt editing; padding 12, radius 33 |
| InputCard / InputPill | `cinputs-card`, `pill` | recording, note, attachment with trash; pills in the report header |
| ReportCard | `report-card`, `section`, `sec-actions`, `unsaved-badge` | sections with hover actions (mic, copy), contentEditable bodies with atomic tokens (`data-token`), one draft across sections saved on click outside, `[DOPLNIT]` CTA, drug chip with alternatives, codes, rating |
| PromptBar | `prompt-bar`, `scope-chip`, `dict-mic` | AI instruction bar: scope chip, mic, input, Zrušit + Upravit |
| DictationCard | `dict-card` | timer, wave, instruction, stop button right |
| ChangeCard | `change-card` | what changed with del/ins diff, template-rule question, close |
| DetailPanel | `detail-panel`, `detail-inner`, `detail-head`, `detail-actions` | docked right panel; contents: input detail, integration, source, template |
| VersionHistory | `hist-*` | collapsible list of versions, open older version read-only |
| ProvenanceBubble | `provenance-*` | "Zobrazit zdroj" from the formatting bubble |
| TypeSelect | `typeselect-*` | template chooser in the composer and at the report title |
| TemplateCard | `tpl-card`, `tpl-secs` | card with icon, purpose, section chips |
| AddCard | `add-card` | the one "add another" tile: dashed hairline, + in the icon tile, noun title + one-line purpose; last cell of a card grid (Šablony: Nová šablona, Integrace: Další integrace); whole card is the button |
| OnboardingCard | `onb-*` | Začínáme checklist with progress |
| Rail | `rail-*` | 92 px navigation with round active icons |
| RecorderStatusBar, LiveWave | `rec-*`, `wave` | live recording state |
| CodePicker | `codes-*` | suggested MKN / performance codes |

## Building a custom component

- Compose from base components and tokens; no new colors, sizes or radii.
- Put it in `src/components/<name>/` (production) or next to its usage in the prototype.
- Give it the states the rules require: empty, loading, error, disabled.
- Add it to the a11y e2e test if it renders conditionally.
- Record it in Notion ("Design system: základy z prototypu V6", section Komponenty).
