# Tokens

Semantic tokens from prototype V7 (`:root` in `auris-navstevy-prototyp-v7.jsx`) and where they
land in production (`src/index.css`, Tailwind). Introduce no new hex, font size or radius; add a
token here and in Notion instead. Every token has a light and a dark value (`:root[data-theme="dark"]`);
components reference tokens only, so they never know which theme is on.

## Color

| Prototype token | Hex | Production | Use |
| --- | --- | --- | --- |
| `--color-page` | #FAF7F4 | `bg-background` / `brand-beige` | app background |
| `--color-panel` | #FFFFFF | `bg-popover`, `bg-card` | cards, panels, composer, inputs |
| `--color-subtle` | #F2F4FC | `bg-muted` | row hover, previews, editing section, panel blocks |
| `--color-text` | #394E71 | `text-foreground`, `bg-primary`, `brand-navy` | all text and icons, primary button, active state |
| `--color-muted` | #62708C | `text-muted-foreground` | metadata, captions, empty states |
| `--color-line` | #CED3DC (navy 25 %) | `border-border`, `ring-foreground/5` | hairlines |
| `--color-action` / `-hover` | #E6ECFC / #D9E2FA | `brand-lavender-light` (`Button variant="blue"`) | action buttons, chips, active menu item |
| `--color-accent` | #B5C5F4 | `brand-lavender`, `ring` | focus ring, progress, highlight; primary non-recording input button (full lavender, same on desktop and mobile) |
| `--color-record` / `-hover` | #FFBCB0 / #FFAA9B | `brand-coral` / `brand-coral-hover` (`variant="record"`) | Nahrát, section mic |
| `--color-record-tint` / `-hover` | #FFE9E4 / #FFDCD4 | (add `brand-coral-light`) | Dodiktovat, recording surfaces |
| `--color-live` | #E8503A | (add `brand-live`) | running recording, timer, stop |
| `--color-destructive` / `-tint` / `-tint-hover` | #C43D2A / #FBEFEC / #F5D9D3 | `destructive`, `bg-destructive/10`, `/20` | Smazat, Odpojit |
| `--color-success` / `-tint` | #2F6B4A / #EAF4EE | `success` | NIS transferred, connected |
| `--color-warning` / `-tint` / `-strong` | #80600F / #FDF4D8 / #FBE79D | `brand-yellow` (+ add tint) | Koncept, warnings; text 5.3 : 1 on tint, 4.7 on strong |
| `--color-on-record` | #394E71 | (add `brand-coral-foreground`) | text and icons on a coral surface (Nahrát, play, record input button); navy in light, panel navy in dark |
| `--color-backdrop` / `-strong` | rgba(30,42,64,.35) / .45 | (add) | dialog, sheet and tour backdrops |
| `--color-on-inverse-line` / `-hover` | rgba(255,255,255,.28) / .16 | (add) | hairline and hover on an inverse (navy) surface: split caret, formatting bubble, toast |

### Dark theme (27. 10. 2026, brand pastels on navy approved by Ondřej)

Same roles, navy as the surface base, brand pastels only as accents on text and icons, state tints
darkened so the state text keeps ≥ 4.5 : 1. Default follows the system (`prefers-color-scheme`), the
account menu › Vzhled offers Podle systému / Světlý / Tmavý and the choice is stored per user;
`?theme=dark` or the `--theme=dark` build force a theme. Production: `color-scheme: dark` plus the
same Tailwind token names; never a second set of component classes.

| Token | Light | Dark | Contrast light → dark (on its surface) |
| --- | --- | --- | --- |
| `--color-page` | #FAF7F4 | #141B29 | text on page 7.9 → 14.6 |
| `--color-panel` | #FFFFFF | #1C2537 | text on panel 8.4 → 13.0 |
| `--color-subtle` | #F2F4FC | #26314A | |
| `--color-text` | #394E71 | #E7ECF6 | |
| `--color-muted` | #62708C | #A3B0C9 | on panel 5.0 → 7.0 |
| `--color-line` | #CED3DC | #34425C | |
| `--color-action` / `-hover` | #E6ECFC / #D9E2FA | #364B7A / #425A96 | tint vs panel 1.2 → 1.8 (see note) |
| `--color-accent` | #B5C5F4 | #93ACF5 | on panel 1.7 → 6.9 (decorative in light, readable in dark) |
| `--color-record` / `-hover` | #FFBCB0 / #FFAA9B | #F5A896 / #F2957F | `--color-on-record` on it 7.2 → 8.0 |
| `--color-record-tint` / `-hover` | #FFE9E4 / #FFDCD4 | #3B2A2D / #4A3236 | text on tint 7.2 → 11.4 |
| `--color-live` | #E8503A | #FF7A66 | on panel 3.7 → 6.0 |
| `--color-destructive` / `-tint` / `-tint-hover` | #C43D2A / #FBEFEC / #F5D9D3 | #F39A8B / #3C2528 / #4C2E31 | on tint 4.6 → 6.6 |
| `--color-success` / `-tint` | #2F6B4A / #EAF4EE | #8BD3A9 / #1F3A2C | on tint 5.6 → 7.1 |
| `--color-warning` / `-tint` / `-strong` | #80600F / #FDF4D8 / #FBE79D | #EAC65F / #3B3320 / #5C4C20 | on tint 5.3 → 7.6 |
| `--color-on-record` | #394E71 | #1C2537 | |
| `--color-backdrop` / `-strong` | rgba(30,42,64,.35) / .45 | rgba(0,0,0,.55) / .65 | |
| `--color-on-inverse-line` / `-hover` | rgba(255,255,255,.28) / .16 | rgba(20,27,41,.28) / .12 | |
| `--shadow-float` | 0 6px 24px rgba(44,71,103,.10) | 0 6px 24px rgba(0,0,0,.35) | |
| `--shadow-pop` | 0 12px 36px rgba(30,42,64,.20) | 0 12px 36px rgba(0,0,0,.55) | |

Tinted interactive surfaces (`--color-action`, Nová návštěva, Poznámka, Příloha, active row, active
rail icon) separate from their container by hue in light (lavender on white reads at 1.2 : 1) but hue
alone does not carry on navy, so in dark the tint keeps a lavender lean and ≥ 1.8 : 1 against
`--color-panel`. Icons inside a button inherit its colour; never set a colour on an icon class.

Open: hairline `--color-line` on `--color-panel` in dark (1.5, decorative only, same as light).

## Elevation

| Level | Surfaces | Treatment |
| --- | --- | --- |
| 0 in flow | cards in grids, input cards, visit list, docked side panel, change card, dictation card, blocks inside panels | white or `color-subtle` surface + hairline `color-line`, no shadow |
| 1 floating | composer (resting and docked), prompt bar, mobile generate button | `--shadow-float` 0 6px 24px rgba(44,71,103,.10) |
| 2 overlay | popover, dropdown menu, formatting bubble, toast, dialog, bottom sheet (mobile panel) | `--shadow-pop` 0 12px 36px rgba(30,42,64,.20) |

Active-state rings (`0 0 0 1px navy` on pills) are outlines, not elevation. Production: in-flow
`card.tsx` and panels are `shadow-none` with `ring-1` (CUSTOMIZATIONS.md rule 2); overlays keep
their generated shadow.

## Typography

Font: Geist for all app text (`--font-heading` and `--font-body` both resolve to Geist; keep the
two tokens so headings can diverge later). Bagoss Standard (production `--font-brand`) is the
marketing face and is not used in the product UI. Weights Light 300, Regular 400, Medium 500
only; the brand rule is "thinner for larger text, thicker for smaller text" so line thickness
looks uniform. Never 600 or 700.

| Class | Font | Size / weight / line-height | Use |
| --- | --- | --- | --- |
| display (H1) | Geist | 32 / 300 / 1.12 | visit name, screen title |
| title (H2) | Geist | 20 / 400 | template name in report header, panel title, Historie verzí |
| heading (H3) | Geist | 16 / 500 | report section titles, card titles, dialog titles |
| body | Geist | 14.5 / 400 / 1.6 | report text, notes, descriptions |
| strong | Geist | 14 / 500 / 1.5 | all buttons (primary, outline, action, record), list item names, template chips |
| label | Geist | 13 / 500 / 1.5 | action buttons, field labels, badges |
| caption | Geist | 12 / 500 / 1.5 | metadata, times, help text |
| overline | Geist | 11.5 / 500 / uppercase, tracking .05em | panel kind (VÝCHOZÍ ŠABLONA), list groups (DNES) |

Prototype variables: `--fs-*`, `--fw-*` (one per class), `--lh-display`, `--lh-body`, `--lh-ui`.

## Shape and space

| Token | Value | Use |
| --- | --- | --- |
| `--r-pill` | 999 px | clickable things only: buttons, chips with an action, composer inputs (production `rounded-full` on Button) |
| `--r-xl` | 25 px | report card, side panel, resting composer |
| `--r-lg` | 25 px | grid cards, input cards, change card (brand: app cards radius 25) |
| `--r-md` | 12 px | inner blocks, panel inputs, previews |
| `--r-sm` | 8 px | small elements, inline icons, codes |
| `--r-xs` | 4 px | badges and other non-clickable labels (Koncept, NIS, section chips, speaker), progress bar, kbd |
| `--r-composer` | control-h / 2 + pad-composer = 33 px | docked composer, so its radius matches the inner controls |
| `--r-parent`, `--pad-parent` | set on a container (list panel: xl / 16 px, detail panel: xl / 20 px, popover: lg / 6 px) | inputs for the concentric radius of nested elements |
| `.nested` (and every `.popover-item`) | `max(--r-sm, --r-parent − --pad-parent)` | an element that sits in its parent's corners: Začínáme card = 9 px, menu item = 19 px |

**Concentric radius rule:** a child that touches its parent's rounded corners gets the parent radius
minus the parent padding (floored at `--r-sm`), never a fixed token of its own. Set `--r-parent` and
`--pad-parent` on the container, add `nested` to the child. Children that stay away from the corners
(blocks in the middle of a panel) keep their own token.
| `--control-h` | 42 px | composer controls |
| `--pad-composer` | 12 px | composer inner padding, all sides |
| `--pad-card`, `--pad-panel` | 20 px | cards and side panel |
| `--ease` | 130 ms | background, border and color transitions |

Other dimensions: action button 34–36 px, round icon button 48 px, rail 92 px, list 296 px, main
column max 780 px, side panel 392 px (inner card 376 px), card grid 820 px.
