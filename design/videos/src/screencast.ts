import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "playwright";
import { config } from "./config.ts";

export interface Frame {
  file: string;
  /** ms since the screencast started */
  atMs: number;
}

/**
 * Chrome DevTools screencast: JPEG frames with timestamps. Sharper than Playwright's recordVideo (VP8 ~1 Mbit/s)
 * and needs no extra ffmpeg build. Chrome only sends a frame when the screen changes; each frame is held until
 * the next one, so still moments cost nothing.
 */
export async function startScreencast(page: Page, dir: string) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const frames: Frame[] = [];
  const t0 = Date.now();
  cdp.on("Page.screencastFrame", ({ data, sessionId, metadata }) => {
    cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
    const file = join(dir, `${String(frames.length).padStart(6, "0")}.jpg`);
    writeFileSync(file, Buffer.from(data, "base64"));
    frames.push({ file, atMs: metadata.timestamp ? metadata.timestamp * 1000 - t0 : Date.now() - t0 });
  });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 88, maxWidth: config.output.width * config.capture, maxHeight: config.output.height * config.capture, everyNthFrame: 1 });
  return {
    now: () => Date.now() - t0,
    async stop(): Promise<Frame[]> {
      await cdp.send("Page.stopScreencast").catch(() => {});
      await cdp.detach().catch(() => {});
      return frames;
    },
  };
}
