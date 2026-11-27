import type { BrowserContext } from "playwright";
import { config } from "./config.ts";

/**
 * The only app-specific glue. Edit these two functions for your app.
 *
 * signIn: put a session cookie into the browser context WITHOUT recording a login screen. Typical options:
 *   - POST the app's own login form endpoint (shown below),
 *   - call a dev-only "impersonate" route that exists only in the demo-video build,
 *   - or load a saved storageState (Playwright) captured once by hand.
 *
 * reset: return the demo data to the seed before each scene, so every take starts from the same state and scenes
 * are independent (re-record only what changed). Only ever against a LOCAL server: never reset a shared demo.
 */
export async function signIn(ctx: BrowserContext) {
  const email = process.env.AURIS_DEMO_EMAIL;
  const password = process.env.AURIS_DEMO_PASSWORD;
  if (!email || !password) throw new Error("Set AURIS_DEMO_EMAIL and AURIS_DEMO_PASSWORD");
  const res = await ctx.request.post(`${config.baseUrl}/api/auth/sign-in/email`, { data: { email, password }, headers: { origin: config.baseUrl } });
  if (!res.ok()) throw new Error(`Sign-in failed: HTTP ${res.status()}`);
}

export async function reset(ctx: BrowserContext) {
  if (!config.isLocal || process.env.DEMO_RESET === "0") return;
  const res = await ctx.request.post(`${config.baseUrl}/api/demo/reset`).catch(() => null);
  if (res && !res.ok()) throw new Error(`Demo reset failed: HTTP ${res.status()}`);
}
