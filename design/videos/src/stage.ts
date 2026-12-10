import type { Locator, Page } from "playwright";
import { config } from "./config.ts";
import { installOverlay, type OverlayOptions, type Rect } from "./overlay.ts";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** Bottom band covered by the caption bar; targets are scrolled clear of it. */
const CAPTION_ZONE_PX = 170;
/** Top bar height of the app (targets above it are scrolled down). Adjust per app. */
const TOP_BAR_PX = 0;
/** A hand stops before it clicks. */
const SETTLE_MS = 120;

const OVERLAY_OPTS: OverlayOptions = {
  brand: config.brandRgb,
  // Top-right (scenes use titleAt "top"): clear of the V6 rail on the left and the composer at the bottom.
  lt: { left: config.viewport.width - 470, bottom: 150, top: 22 },
  bare: config.style === "card",
};

/**
 * Overlay as an init-script string. tsx/esbuild may wrap functions in `__name(...)`, which does not exist in
 * the page, so define a no-op first.
 */
export const overlayScript = `globalThis.__name = globalThis.__name || ((f) => f);\n(${installOverlay.toString()})(${JSON.stringify(OVERLAY_OPTS)});`;

interface Block extends Rect {
  radius: number;
}

/**
 * What a scene can do on screen, paced for a viewer: the cursor glides on a gentle curve, outlines wrap a block
 * (never a bare line of text), and nothing happens faster than a person could follow.
 * Use role/label/text locators (getByRole, getByLabel, getByText), never CSS classes: the UI keeps changing.
 */
export class Stage {
  private cx = config.viewport.width * 0.62;
  private cy = config.viewport.height * 0.45;
  /** Alternates the side the cursor path bows to. */
  private bow = 1;
  private zoomed = false;
  private restoreScroll = 0;
  private captionText = "";
  private captionAt = 0;

  /** Where the viewer's eye goes and when (CSS px, ms on the screencast clock): the compositor zooms there. */
  readonly focus: { ms: number; x: number; y: number; width: number; height: number }[] = [];
  /** Screencast clock, set once recording starts. */
  clock?: () => number;
  /** The film shows the scene only up to here: what follows is a wait the viewer need not watch. */
  endMs?: number;

  endTake() {
    this.endMs = this.clock?.();
  }

  constructor(readonly page: Page) {}

  private mark(r: Rect) {
    if (this.clock) this.focus.push({ ms: this.clock(), x: r.x, y: r.y, width: r.width, height: r.height });
  }

  /** HTTP client sharing the scene's cookies (API calls made off camera). */
  get request() {
    return this.page.context().request;
  }

  url(path: string) {
    return /^https?:/.test(path) ? path : new URL(path, config.baseUrl).toString();
  }

  /** Full navigation. Hands the current caption to the next page so an older stored caption can't win. */
  async goto(path: string) {
    this.zoomed = false;
    if (this.captionAt)
      await this.page.addInitScript(
        (c) => {
          if (window.__demo) window.__demo.restore(c.text, c.at);
          else window.__demoCaption = c;
        },
        { text: this.captionText, at: this.captionAt },
      );
    await this.page.goto(this.url(path), { waitUntil: "load" });
    // Some pages keep a connection open (live updates): wait for network idle only briefly.
    await this.page.waitForLoadState("networkidle", { timeout: 1500 }).catch(() => {});
  }

  /** A hard cut: Chrome keeps the old frame until the new page paints, so no cover is needed. */
  async cut(path: string, settleMs = 350) {
    await this.goto(path);
    await sleep(settleMs);
  }

  async waitForPath(path: string | RegExp) {
    await this.page.waitForURL((u) => (typeof path === "string" ? u.pathname + u.search === path || u.pathname === path : path.test(u.pathname + u.search)));
    await this.page.waitForLoadState("networkidle", { timeout: 1500 }).catch(() => {});
  }

  async caption(text: string) {
    this.captionText = text;
    this.captionAt = Date.now();
    await this.page.evaluate(({ t, at }) => window.__demo?.caption(t, at), { t: text, at: this.captionAt });
  }

  async lowerThird(title: string, sub = "", at: "bottom" | "top" = "bottom") {
    await this.page.evaluate(([t, s, a]) => window.__demo?.lowerThird(t, s, a), [title, sub, at] as const);
  }

  /** Outline one block, `pad` px outside it (6-10; default 8), or clear with null. */
  async ring(target: Locator | null, opts: { exact?: boolean; pad?: number } = {}) {
    const block = target ? await this.block(target, opts.exact) : null;
    if (block) this.mark(block);
    await this.page.evaluate(({ b, pad }) => window.__demo?.ring(b, "el", b ? { pad, radius: b.radius } : undefined), {
      b: block,
      pad: Math.min(10, Math.max(6, opts.pad ?? 8)),
    });
  }

  /**
   * The block to outline: the element itself if it is a control, row, card or a box of sensible size; otherwise
   * the nearest ancestor that is. An outline must never hug a single sentence.
   */
  private async block(target: Locator, exact = false): Promise<Block> {
    const handle = await target.elementHandle({ timeout: 10_000 });
    if (!handle) throw new Error(`Not found: ${target}`);
    const b = await handle.evaluate(
      (el, { exact, vw, vh }) => {
        const CONTROL = /^(BUTTON|INPUT|SELECT|TEXTAREA|TR|LI|TABLE|IMG|SVG|CANVAS|SECTION|ARTICLE|FIGURE|ASIDE|FORM|FIELDSET)$/;
        const ROLE = /^(button|row|dialog|listitem|combobox|textbox|tab|group|region|list|table|img|checkbox|switch|link)$/;
        const ok = (e: Element) => {
          const r = e.getBoundingClientRect();
          if (getComputedStyle(e).display.startsWith("inline") && !CONTROL.test(e.tagName)) return false;
          if (r.width * r.height > vw * vh * 0.8) return false;
          const isControl = CONTROL.test(e.tagName) || ROLE.test(e.getAttribute("role") ?? "") || e.hasAttribute("data-slot");
          return isControl ? r.width >= 24 && r.height >= 20 : r.width >= 120 && r.height >= 40;
        };
        let e: Element = el;
        if (!exact) {
          let cur: Element | null = el;
          while (cur && cur !== document.body && !ok(cur)) cur = cur.parentElement;
          if (cur && cur !== document.body) e = cur;
        }
        const r = e.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height, radius: parseFloat(getComputedStyle(e).borderTopLeftRadius) || 6 };
      },
      { exact, vw: config.viewport.width, vh: config.viewport.height },
    );
    await handle.dispose();
    return b;
  }

  /**
   * Narration about the WHOLE page: outline the whole content area (right of the sidebar, below the top bar),
   * not one tile. Pass a locator for another container (a side sheet, a phone frame).
   */
  async spotlight(holdMs = 1200, area?: Locator) {
    const { width, height } = config.viewport;
    const box = await (area ?? this.page.locator("main").first()).boundingBox();
    if (!box) throw new Error("spotlight(): content area not visible");
    const top = Math.max(box.y, area ? box.y : TOP_BAR_PX);
    const rect = { x: box.x + 12, y: top + 6, width: Math.min(box.width, width - box.x) - 24, height: Math.min(box.y + box.height, height) - top - 18 };
    await this.page.evaluate((r) => window.__demo?.ring(r, "page"), rect);
    await sleep(holdMs);
  }

  /** Bring a target into view, clear of the caption bar and the top bar. */
  async reveal(target: Locator, what = "element") {
    await target.scrollIntoViewIfNeeded();
    let box = await target.boundingBox();
    if (!box) throw new Error(`${what} not visible: ${target}`);
    if (box.y + box.height > config.viewport.height - CAPTION_ZONE_PX || box.y < TOP_BAR_PX) {
      await target.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "smooth" }));
      await sleep(650);
      box = (await target.boundingBox()) ?? box;
    }
    return box;
  }

  /**
   * Move the cursor along a cubic Bezier bowed 8 % of the distance (alternating sides), easeInOutCubic,
   * 420-720 ms by distance. The REAL mouse follows the path, so hover states fire like they would for a person.
   */
  async glideTo(x: number, y: number) {
    const [x0, y0] = [this.cx, this.cy];
    const [dx, dy] = [x - x0, y - y0];
    const dist = Math.hypot(dx, dy);
    if (dist < 2) return;
    const ms = Math.min(720, Math.max(420, 380 + 0.35 * dist));
    const [nx, ny] = [-dy / dist, dx / dist];
    const off = dist * 0.08 * this.bow;
    this.bow = -this.bow;
    const c1 = { x: x0 + dx * 0.3 + nx * off, y: y0 + dy * 0.3 + ny * off };
    const c2 = { x: x0 + dx * 0.7 + nx * off, y: y0 + dy * 0.7 + ny * off };
    // Steps follow the clock, not a count: on a heavy page (a modal with a blurred backdrop) one mouse move can take
    // a frame or more, and a fixed number of steps then made the cursor crawl for seconds.
    const t0 = Date.now();
    for (let p = 0; p < 1; ) {
      await sleep(16);
      p = Math.min(1, (Date.now() - t0) / ms);
      const t = easeInOutCubic(p);
      const u = 1 - t;
      const px = u * u * u * x0 + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * x;
      const py = u * u * u * y0 + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * y;
      await this.page.mouse.move(px, py);
    }
    [this.cx, this.cy] = [x, y];
  }

  /** Glide to a target and outline its block for `holdMs`. */
  async point(target: Locator, holdMs = 1200, opts: { exact?: boolean; at?: "center" | "left" } = {}) {
    const box = await this.reveal(target, "point()");
    const x = opts.at === "center" ? box.x + box.width / 2 : box.x + Math.min(box.width / 2, 60);
    await Promise.all([this.glideTo(x, box.y + box.height / 2), this.ring(target, { exact: opts.exact })]);
    await sleep(holdMs);
  }

  async hover(target: Locator, holdMs = 600) {
    const box = await this.reveal(target, "hover()");
    this.mark(box);
    await this.glideTo(box.x + box.width / 2, box.y + box.height / 2);
    await sleep(holdMs);
  }

  /** Glide, settle, press (cursor dips, ripple), click. */
  async click(target: Locator, { ring = false }: { ring?: boolean } = {}) {
    const box = await this.reveal(target, "click()");
    this.mark(box);
    if (ring) await this.ring(target, { exact: true });
    await this.glideTo(box.x + box.width / 2, box.y + box.height / 2);
    await sleep(SETTLE_MS + (ring ? 350 : 0));
    await this.ring(null);
    await target.click();
  }

  /** Type like a person: fixed per-key delay, deterministic. */
  async type(target: Locator, text: string, delay = 38) {
    await this.click(target);
    await target.pressSequentially(text, { delay });
  }

  /** Smooth wheel scroll of whatever is under the cursor. */
  async scroll(dy: number, durationMs = 900) {
    const steps = Math.max(6, Math.round(durationMs / 40));
    for (let i = 0; i < steps; i++) {
      await this.page.mouse.wheel(0, dy / steps);
      await sleep(durationMs / steps);
    }
  }

  /**
   * Scroll so the target's top sits `top` px below the viewport top, eased over `ms`. Works inside an inner
   * scroller (Notion, app panes) as well as on the window, unlike wheel scrolling under the cursor.
   */
  async scrollTo(target: Locator, top = 24, ms = 1100) {
    await target.evaluate(
      async (el, { top, ms }) => {
        let sc: Element | null = el.parentElement;
        while (sc && !(sc.scrollHeight > sc.clientHeight && /auto|scroll/.test(getComputedStyle(sc).overflowY))) sc = sc.parentElement;
        const box = sc ?? document.scrollingElement!;
        const from = box.scrollTop;
        const offset = sc ? sc.getBoundingClientRect().top : 0;
        const to = Math.max(0, Math.min(box.scrollHeight - box.clientHeight, from + el.getBoundingClientRect().top - offset - top));
        const t0 = performance.now();
        await new Promise<void>((done) => {
          const step = (now: number) => {
            const t = Math.min(1, (now - t0) / ms);
            box.scrollTop = from + (to - from) * (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
            if (t < 1) requestAnimationFrame(step);
            else done();
          };
          requestAnimationFrame(step);
        });
      },
      { top, ms },
    );
  }

  /**
   * Push in on a target (1.15-1.45x, 700 ms in): <body> scales around the target's centre, clamped so no page
   * edge shows. Overlay stays sharp (it is outside <body>). At most one zoom per beat; never during navigation.
   * A target inside a fixed dialog/sheet: the page behind scrolls to the top first (a body transform re-anchors
   * position: fixed), and back on unzoom.
   */
  async zoom(target: Locator, scale = 1.25) {
    const inFixed = await target.evaluate((el) => {
      for (let e: Element | null = el; e; e = e.parentElement) if (getComputedStyle(e).position === "fixed") return true;
      return false;
    });
    if (inFixed) this.restoreScroll = await this.page.evaluate(() => { const y = scrollY; scrollTo(0, 0); return y; });
    const box = inFixed ? await target.boundingBox() : await this.reveal(target, "zoom()");
    if (!box) throw new Error("zoom(): target not visible");
    await this.ring(null);
    const { width: W, height: H } = config.viewport;
    const [cx, cy] = [box.x + box.width / 2, box.y + box.height / 2];
    // Origin o so the focus centre lands mid-screen: o + s(c - o) = V/2  =>  o = (V/2 - s c) / (1 - s). Clamp to viewport.
    const clamp = (v: number, max: number) => Math.min(max, Math.max(0, v));
    const ox = clamp((W / 2 - scale * cx) / (1 - scale), W);
    const oy = clamp((H / 2 - scale * cy) / (1 - scale), H);
    await this.page.evaluate(
      ({ ox, oy, s }) => {
        const b = document.body;
        b.style.transformOrigin = `${ox + scrollX}px ${oy + scrollY}px`;
        b.style.transition = "transform 700ms cubic-bezier(.65,0,.35,1)";
        b.style.willChange = "transform";
        requestAnimationFrame(() => (b.style.transform = `scale(${s})`));
      },
      { ox, oy, s: scale },
    );
    this.zoomed = true;
    // The cursor follows to where the target now is.
    const [nx, ny] = [ox + scale * (cx - ox), oy + scale * (cy - oy)];
    await Promise.all([sleep(760), this.glideTo(nx + Math.min(box.width * scale * 0.25, 80), ny)]);
  }

  async unzoom() {
    if (!this.zoomed) return;
    await this.ring(null);
    await this.page.evaluate(() => {
      document.body.style.transition = "transform 600ms cubic-bezier(.65,0,.35,1)";
      document.body.style.transform = "";
    });
    await sleep(640);
    await this.page.evaluate((y) => {
      const b = document.body;
      b.style.transition = b.style.transformOrigin = b.style.willChange = "";
      if (y) scrollTo(0, y);
    }, this.restoreScroll);
    this.restoreScroll = 0;
    this.zoomed = false;
  }

  /** Serve a self-made page (chat replay, montage, end card) on the app's own origin, so cookies and passkeys apply. */
  async serve(path: string, html: string) {
    await this.page.route(this.url(path), (route) => route.fulfill({ status: 200, contentType: "text/html; charset=utf-8", body: html }));
  }

  wait(ms: number) {
    return sleep(ms);
  }
}
