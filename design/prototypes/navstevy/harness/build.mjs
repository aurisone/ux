// Bundles one prototype version into a self-contained HTML file (React + icons + CSS inline),
// ready to publish as a Claude artifact or open from disk.
// Usage: node design/prototypes/navstevy/harness/build.mjs v6 [outDir] [--theme=dark]
// --theme=dark builds the same version with the dark theme forced on (auris-navstevy-<v>-dark.html);
// without it the page follows the system preference, with a setting in the account menu.
import { createRequire } from "node:module";
import { basename, dirname, resolve } from "node:path";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const vitePkg = dirname(require.resolve("vite/package.json"));
const esbuild = require(require.resolve("esbuild", { paths: [vitePkg] }));

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const theme = args.find((a) => a.startsWith("--theme="))?.slice("--theme=".length) ?? "light";
const positional = args.filter((a) => !a.startsWith("--"));
const version = positional[0] ?? "v6";
const outDir = resolve(positional[1] ?? resolve(here, "../dist"));
const dark = theme === "dark";
const entry = resolve(here, `../versions/auris-navstevy-prototyp-${version}.jsx`);

const result = await esbuild.build({
  stdin: {
    contents: `import React from "react";
import { createRoot } from "react-dom/client";
import Prototype from ${JSON.stringify(entry)};
createRoot(document.getElementById("root")).render(<Prototype />);`,
    loader: "jsx",
    resolveDir: here,
  },
  bundle: true,
  minify: true,
  format: "iife",
  jsx: "automatic",
  write: false,
  define: { "process.env.NODE_ENV": '"production"' },
});

const js = result.outputFiles[0].text.replaceAll("</script", "<\\/script");
// Inline the brand fonts so the standalone file renders identically everywhere.
const fontsCss = readFileSync(resolve(here, "fonts.css"), "utf8").replace(/url\("\.\/fonts\/([^"]+)"\)/g, (_, file) => {
  const data = readFileSync(resolve(here, "fonts", basename(file))).toString("base64");
  return `url(data:font/woff2;base64,${data})`;
});
const html = `<!doctype html>
<html lang="cs">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Auris Návštěvy ${version.toUpperCase()}${dark ? " dark" : ""}</title>
<style>:root{color-scheme:${dark ? "dark" : "light dark"}}html,body,#root{height:100%;margin:0}body{background:${dark ? "#141B29" : "#FAF7F4"};color:${dark ? "#E7ECF6" : "#394E71"}}${dark ? "" : "@media (prefers-color-scheme: dark){body{background:#141B29;color:#E7ECF6}}"}
${fontsCss}</style>
</head>
<body>
<div id="root"></div>
${dark ? '<script>window.__AURIS_THEME__="dark"</script>' : ""}
<script>${js}</script>
</body>
</html>
`;

mkdirSync(outDir, { recursive: true });
const out = resolve(outDir, `auris-navstevy-${version}${dark ? "-dark" : ""}.html`);
writeFileSync(out, html);
console.log(`${out} (${Math.round(readFileSync(out).length / 1024)} kB)`);
