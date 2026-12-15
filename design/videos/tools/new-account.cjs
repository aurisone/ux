// Create and verify a fresh demo account (scene 02 records the first-run dialog, which shows once per account).
// Usage: node tools/new-account.cjs <out.env> [--verify-only]
//   Generates an unguessable @mailinator.com address and a password, signs up on DEMO_BASE_URL, opens the public
//   Mailinator inbox, takes the direct verify link from the raw message (the tracked link's host is blocked in cloud
//   sessions) and opens it. Writes AURIS_DEMO_EMAIL / AURIS_DEMO_PASSWORD to <out.env> (mode 600). Never commit it.
const { chromium } = require("playwright");
const { randomBytes } = require("node:crypto");
const { writeFileSync } = require("node:fs");

const base = process.env.DEMO_BASE_URL || "https://app.auris.one";
const out = process.argv[2];
if (!out) throw new Error("Usage: node tools/new-account.cjs <out.env> [--verify-only]");
// --verify-only: the env file already exists (sign-up done), only confirm the e-mail.
const verifyOnly = process.argv.includes("--verify-only");
const existing = verifyOnly ? Object.fromEntries(require("node:fs").readFileSync(out, "utf8").trim().split("\n").map((l) => l.split("="))) : {};
const email = existing.AURIS_DEMO_EMAIL ?? `auris-video-${randomBytes(6).toString("hex")}@mailinator.com`;
const password = existing.AURIS_DEMO_PASSWORD ?? `${randomBytes(12).toString("base64url")}-9a`;

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.DEMO_CHROMIUM || undefined });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: "cs-CZ" });
  if (!verifyOnly) await signUp(page);
  await verify(page);
  await browser.close();
})();

async function signUp(page) {
  await page.goto(`${base}/sign-up`, { waitUntil: "networkidle", timeout: 60_000 });
  await page.getByLabel("Jméno").fill("MUDr. Demo Aurisová");
  await page.getByLabel("E-mail").fill(email);
  await page.locator("input[type=tel]").click();
  await page.locator("input[type=tel]").pressSequentially("777123456", { delay: 40 });
  await page.locator("input[name=password]").fill(password);
  for (const box of await page.locator("input[type=checkbox]").all()) await box.check({ force: true });
  await page.getByRole("button", { name: "Registrovat se", exact: true }).click();
  await page.getByText("Zkontrolujte svůj e-mail").waitFor({ timeout: 30_000 });
  writeFileSync(out, `AURIS_DEMO_EMAIL=${email}\nAURIS_DEMO_PASSWORD=${password}\n`, { mode: 0o600 });
}

async function verify(page) {
  const inbox = email.split("@")[0];
  const message = page.getByText("Potvrzení vašeho e-mailu").filter({ visible: true }).first();
  for (let i = 0; i < 20; i++) {
    await page.goto(`https://www.mailinator.com/v4/public/inboxes.jsp?to=${inbox}`, { waitUntil: "domcontentloaded" });
    if (await message.waitFor({ timeout: 10_000 }).then(() => true, () => false)) break;
  }
  await message.click();
  await page.waitForTimeout(3000);
  await page.getByText("RAW", { exact: true }).first().click();
  await page.waitForTimeout(2500);
  const raw = (await Promise.all([page, ...page.frames()].map((f) => f.locator("body").innerText().catch(() => ""))))
    .join("\n")
    .replace(/=\r?\n/g, "")
    .replace(/=3D/gi, "=");
  const link = raw.match(/https:\/\/app\.auris\.one\/api\/auth\/verify-email[^\s"'<>]+/)?.[0].replace(/&amp;/g, "&");
  if (!link) throw new Error("Verification link not found in the raw message");
  await page.goto(link, { waitUntil: "load", timeout: 60_000 });
  await page.waitForLoadState("networkidle", { timeout: 5000 }).catch(() => {});
  await page.getByText("Vítejte v Auris One").waitFor({ timeout: 30_000 });
  console.log(`verified ${email} (credentials in ${out})`);
}
