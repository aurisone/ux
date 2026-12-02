// Render the sales demo film for one or more languages.
// Usage: node tools/render.cjs [en cs sk pl hu] [--scale 2 (4K)] [--fps 60] [--from 0 --to 50] [--stills 1.5,12.5,40]
// Needs .cache/ui from tools/capture-ui.cjs (run that first: the film shows today's UI). Output: out/sales-demo-<lang>.mp4
const { chromium } = require("playwright");
const { spawn, execFileSync } = require("node:child_process");
const { makeAudio } = require("./audio.cjs");
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.join(__dirname, "..");
const SERVE = path.join(ROOT, "..", ".."); // design/videos: the film also reads the brand logo from the kit
const OUT = path.join(ROOT, "out");
const argv = process.argv.slice(2);
const opt = (name, def) => (argv.includes(`--${name}`) ? argv[argv.indexOf(`--${name}`) + 1] : def);
const langs = argv.filter((a, i) => !a.startsWith("--") && !argv[i - 1]?.startsWith("--"));
const FPS = Number(opt("fps", 60));
const SCALE = Number(opt("scale", 1)); // 2 = 4K (3840x2160): the page is drawn at twice the pixel density, not upscaled
const SUFFIX = SCALE === 2 ? "-4k" : SCALE !== 1 ? `-${SCALE}x` : "";
const FROM = Number(opt("from", 0));
const STILLS = opt("stills", "");

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".jpeg": "image/jpeg", ".ttf": "font/ttf", ".woff2": "font/woff2" };
const server = http.createServer((req, res) => {
  const file = path.join(SERVE, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!file.startsWith(SERVE) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});

(async () => {
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${server.address().port}/web/sales-demo/src`;
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.DEMO_CHROMIUM || undefined });
  for (const lang of langs.length ? langs : ["en"]) {
    // 1. The discharge report the doctor photographs, in this language.
    const dp = await browser.newPage({ viewport: { width: 1240, height: 1754 }, deviceScaleFactor: SCALE });
    await dp.goto(`${base}/document.html?lang=${lang}`);
    await dp.waitForFunction(() => window.ready);
    await dp.locator("#photo").screenshot({ path: path.join(ROOT, ".cache", `doc-${lang}.png`) });
    await dp.close();

    // 2. The film, frame by frame.
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: SCALE });
    page.on("pageerror", (e) => console.error(`[${lang}] page error:`, e.stack));
    page.on("console", (m) => m.type() === "error" && console.error(`[${lang}] console:`, m.text()));
    await page.goto(`${base}/film.html?lang=${lang}`);
    await page.waitForFunction(() => window.ready, null, { timeout: 120000 });
    const duration = Number(opt("to", await page.evaluate(() => window.DURATION)));
    if (STILLS) {
      for (const t of STILLS.split(",").map(Number)) {
        await page.evaluate((x) => window.render(x), t);
        await page.screenshot({ path: path.join(OUT, `still-${lang}${SUFFIX}-${t}.png`) });
      }
      console.log(`[render] ${lang} stills ${STILLS}`);
      await page.close();
      continue;
    }
    const file = path.join(OUT, FROM > 0 || argv.includes("--to") ? `sales-demo-${lang}${SUFFIX}-${FROM}-${duration}.mp4` : `sales-demo-${lang}${SUFFIX}.mp4`);
    const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p", "-movflags", "+faststart", file], { stdio: ["pipe", "inherit", "inherit"] });
    const n = Math.round((duration - FROM) * FPS);
    const t0 = Date.now();
    for (let i = 0; i < n; i++) {
      await page.evaluate((x) => window.render(x), FROM + i / FPS);
      const jpg = await page.screenshot({ type: "jpeg", quality: 95 });
      if (!ff.stdin.write(jpg)) await new Promise((r) => ff.stdin.once("drain", r));
      if (i % (FPS * 5) === 0) console.log(`[render] ${lang} ${(FROM + i / FPS).toFixed(1)} s (${((Date.now() - t0) / 1000).toFixed(0)} s elapsed)`);
    }
    ff.stdin.end();
    await new Promise((r) => ff.on("close", r));
    if (FROM === 0 && !argv.includes("--to") && !argv.includes("--mute")) {
      // Voice-over and music, then muxed into the film.
      const tx = JSON.parse(fs.readFileSync(path.join(ROOT, "texts", `${lang}.json`), "utf8"));
      const wav = await makeAudio(lang, tx, duration);
      const tmp = file.replace(/\.mp4$/, ".video.mp4");
      fs.renameSync(file, tmp);
      execFileSync("ffmpeg", ["-v", "error", "-y", "-i", tmp, "-i", wav, "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", file]);
      fs.rmSync(tmp);
    }
    console.log(`[render] ${file}`);
    await page.close();
  }
  await browser.close();
  server.close();
})();
