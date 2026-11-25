# Medical Visits Web App - Multiple Versions

A responsive web application for managing medical visits, with multiple versions for testing different features and UI approaches.

## Project Structure

- `index.html` - Homepage with links to different versions
- `v1/` - Basic version with list view, detail view, and add visit functionality
- `v2/` - Version with TBC features

## Version 1 Features

- Responsive design that works on mobile, tablet, and desktop
- List of medical visits with details such as:
  - Visit name (random Czech names)
  - Date and time
  - Duration
  - Number of images
  - Number of notes
- Visits grouped by date with "Today", "Yesterday" or date headings
- Interactive elements including menu button and add button
- Detail view for each visit
- Context menu for visit actions (open, rename, delete)
- Add visit screen with options for recording, photos, and notes

## Getting Started

1. Clone this repository
2. Open `index.html` in your browser
3. Select a version to use

## Development

Each version is contained in its own directory, allowing for independent development and testing of different features and UI approaches.

## Future Enhancements

- Version 2: Add search and filter functionality
- Version 3: Add calendar view for better date visualization 

## Prototypy Návštěvy V1–V8 a skill auris-ui (2026)

Složka `design/` je přenesená z repozitáře `auris-app` (commit `0599c178`, tam revertováno, aby nešla do produkčního repa bez review):

- `design/prototypes/navstevy/` – klikací jednosouborové React prototypy redesignu sekce Návštěvy (V1–V8, `versions/`), build harness do jednoho HTML (`harness/`), README s historií změn a odkazy na publikované artefakty, tooling pro demo video (`demo-video/`).
- `design/.claude/skills/auris-ui/` – skill s pravidly UI, `references/tokens.md` (sémantické barvy, light + dark) a `references/components.md`.

Harness bere React, Vite a esbuild z `node_modules` repozitáře `auris-app`; pro build zkopírujte složku do `auris-app/design/` nebo na ni z `auris-app` ukažte cestou (`node <cesta>/harness/build.mjs v8`). Podrobnosti v `design/prototypes/navstevy/README.md`.
