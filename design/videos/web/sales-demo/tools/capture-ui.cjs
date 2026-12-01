// Capture the CURRENT app UI at phone width as static DOM snapshots, one set per app language.
// Usage: node tools/capture-ui.cjs [cs en sk]   (AURIS_DEMO_EMAIL / AURIS_DEMO_PASSWORD of an onboarded demo account)
// Writes .cache/ui/app.css (+ fonts) and .cache/ui/<lang>/<state>.html. Each run creates one visit per language on
// the demo account. Run it before every render: the film must show the UI as it is today.
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const OUT = path.join(ROOT, ".cache", "ui");
const BASE = "https://app.auris.one";
const KIT = path.join(ROOT, "..", "..");
const AUDIO = path.join(KIT, "assets", "audio", "konzultace.wav");
const IMAGE = path.join(KIT, "assets", "test_report.jpeg");
const LOCALES = { cs: "cs-CZ", en: "en-US", sk: "sk-SK" };
const REPORT_ONLY = process.argv.includes("--report-only"); // re-capture the newest visit's report only
const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const langs = args.length ? args : Object.keys(LOCALES);

/** Body markup without scripts; the page's own stylesheet is replaced by our local copy. */
const snapshot = (p) =>
  p.evaluate(() => {
    const root = document.body.cloneNode(true);
    root.querySelectorAll("script, noscript, iframe").forEach((e) => e.remove());
    return { html: root.innerHTML, htmlClass: document.documentElement.className, bodyClass: document.body.className, lang: document.documentElement.lang };
  });

async function saveCss(page) {
  const href = await page.evaluate(() => [...document.styleSheets].map((s) => s.href).find(Boolean));
  let css = await (await page.context().request.get(href)).text();
  const fontDir = path.join(OUT, "fonts");
  fs.mkdirSync(fontDir, { recursive: true });
  for (const [, url] of css.matchAll(/url\((\/[^)]+\.(?:woff2?|ttf))\)/g)) {
    const file = path.basename(url);
    if (!fs.existsSync(path.join(fontDir, file))) fs.writeFileSync(path.join(fontDir, file), await (await page.context().request.get(BASE + url)).body());
    css = css.split(url).join(`fonts/${file}`);
  }
  fs.writeFileSync(path.join(OUT, "app.css"), css);
  // Stable names for the film's own text (Bagoss).
  for (const f of fs.readdirSync(fontDir)) {
    const m = f.match(/^(BagossStandard-\w+?)-[\w]+\.ttf$/);
    if (m) fs.copyFileSync(path.join(fontDir, f), path.join(fontDir, `${m[1]}.ttf`));
  }
}

const REPORT_READY = /^(Upravit hlasem|Edit by voice|Upraviť hlasom)$/;
async function saveReport(p, save) {
  await p.locator("button").filter({ hasText: REPORT_READY }).filter({ visible: true }).first().waitFor({ timeout: 300000 });
  await save("report", 2000);
}

(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.DEMO_CHROMIUM || undefined,
    args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${AUDIO}%noloop`],
  });
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined;
  for (const lang of langs) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, proxy, permissions: ["microphone"] });
    const r = await ctx.request.post(`${BASE}/api/auth/sign-in/email`, { data: { email: process.env.AURIS_DEMO_EMAIL, password: process.env.AURIS_DEMO_PASSWORD }, headers: { origin: BASE } });
    if (!r.ok()) throw new Error(`sign-in failed: ${r.status()}`);
    const p = await ctx.newPage();
    await p.goto(BASE + "/", { waitUntil: "load" });
    await p.evaluate((locale) => fetch("/api/trpc/i18n.setLocale?batch=1", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ 0: { json: locale } }) }), LOCALES[lang]);
    const dir = path.join(OUT, lang);
    fs.mkdirSync(dir, { recursive: true });
    const save = async (name, settle = 1200) => {
      await p.waitForTimeout(settle);
      fs.writeFileSync(path.join(dir, `${name}.json`), JSON.stringify(await snapshot(p)));
      await p.screenshot({ path: path.join(dir, `${name}.png`) });
      console.log(`[ui] ${lang} ${name}`);
    };
    if (REPORT_ONLY) {
      await p.goto(BASE + "/", { waitUntil: "load" });
      await p.locator('a[href^="/visits/"]').first().click();
      await p.getByTestId("report-tab").click();
      await saveReport(p, save);
      await ctx.close();
      continue;
    }
    // An empty visit list: the app's own empty state, rendered from an emptied response.
    await p.route("**/api/trpc/**visits.getRecentVisits**", async (route) => {
      const res = await route.fetch();
      const body = await res.json();
      for (const part of body) part.result.data.json = [];
      await route.fulfill({ response: res, json: body });
    });
    await p.goto(BASE + "/", { waitUntil: "load" });
    await p.getByTestId("new-visit").first().waitFor({ timeout: 60000 });
    for (const name of ["Rozumím", "Got it", "Rozumiem"]) await p.getByRole("button", { name }).click({ timeout: 800 }).catch(() => {});
    if (lang === langs[0]) await saveCss(p);
    await save("home-empty");
    await p.unroute("**/api/trpc/**visits.getRecentVisits**");
    await p.getByTestId("new-visit").first().click();
    await p.waitForURL(/\/visits\/\d+/);
    await save("visit-empty", 2000);
    await p.getByTestId("start-recording").first().click();
    await p.getByTestId("stop-recording-top").waitFor({ timeout: 30000 });
    await save("rec", 2500);
    const chooser = p.waitForEvent("filechooser");
    await p.getByTestId("add-attachment").first().click();
    await (await chooser).setFiles(IMAGE);
    await save("rec-photo", 8000);
    await p.getByTestId("add-note-button").first().click();
    await save("rec-photo-noteform");
    await p.locator("textarea").first().fill("TK 110/60");
    await p.getByTestId("inline-textarea-submit").click();
    await save("rec-photo-note");
    // "Stop and generate" opens the report page right away (the film shows it while the report is prepared).
    await p.getByTestId("stop-and-generate").click();
    await p.waitForURL(/\/report\//, { timeout: 60000 });
    await save("report-preparing", 1500);
    await saveReport(p, save);
    await ctx.close();
  }
  await browser.close();
})();
