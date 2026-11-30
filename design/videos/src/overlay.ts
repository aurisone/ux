/**
 * Browser-side overlay, injected into every document by an init script:
 *   - a visible cursor (follows the real mouse; the Stage moves it on an eased curve) with a press dip + ripple
 *   - one outline box ("ring"), offset 6-10 px OUTSIDE the block, full rounded border, soft glow, never pulsing
 *   - a lower-third title card (full subtle outline, no left-only accent bar)
 *   - a caption bar (max two balanced lines, sentence-synced)
 *   - a curtain for hard cuts
 * It lives in a shadow root on <html>, OUTSIDE <body>: it never touches the app's DOM or CSS, and it stays sharp
 * while Stage.zoom scales <body>. State survives full page loads via sessionStorage; captions carry a timestamp
 * so the newest one wins after a navigation across origins (fixes "stale caption after navigation").
 */
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface OverlayOptions {
  /** Brand colour "r, g, b" (from the app's tokens). */
  brand: string;
  /** Lower-third position: keep it clear of the sidebar footer and the key UI. */
  lt: { left: number; bottom: number; top: number };
  /** Captions and lower-third are drawn later by the compositor (card style). */
  bare?: boolean;
}

export interface OverlayApi {
  caption(text: string, at?: number): void;
  restore(text: string, at: number): void;
  lowerThird(title: string, sub?: string, at?: "bottom" | "top"): void;
  /** "el": one block (offset `pad`, light dim around); "page": the whole content area (no dim). null clears. */
  ring(rect: Rect | null, mode?: "el" | "page", opts?: { pad?: number; radius?: number }): void;
  curtain(on: boolean, ms?: number): void;
  /** Hide everything (stills taken off camera). */
  hidden(on: boolean): void;
  /** Show or hide only the cursor (montage, cross-fades: the cursor must not appear early). */
  cursor(on: boolean): void;
}

declare global {
  interface Window {
    __demo?: OverlayApi;
    __demoCaption?: { text: string; at: number };
  }
}

export function installOverlay(opts: OverlayOptions) {
  if (window.top !== window || window.__demo) return;
  const KEY = "__demo_overlay";
  type Saved = { x?: number; y?: number; caption?: string; captionAt?: number; curtain?: boolean };
  const saved: Saved = (() => {
    try {
      return JSON.parse(sessionStorage.getItem(KEY) ?? "{}") as Saved;
    } catch {
      return {};
    }
  })();
  const save = (patch: Partial<Saved>) => {
    Object.assign(saved, patch);
    try {
      sessionStorage.setItem(KEY, JSON.stringify(saved));
    } catch {}
  };

  const host = document.createElement("demo-overlay");
  const root = host.attachShadow({ mode: "open" });
  // Motion: ease-out on enter, ease-in on exit, 200-400 ms transitions, no looping animation, no springs.
  root.innerHTML = `
    <style>
      :host { all: initial; position: fixed; inset: 0; z-index: 2147483647; pointer-events: none;
              font-family: BagossStandard, Inter, ui-sans-serif, system-ui, sans-serif; --brand: ${opts.brand}; }
      .cursor { position: fixed; left: 0; top: 0; width: 26px; height: 26px; margin: -3px 0 0 -3px; filter: drop-shadow(0 2px 3px rgba(0,0,0,.3)); will-change: transform; }
      .cursor svg { width: 26px; height: 26px; transform-origin: 4px 2px; transition: transform 90ms ease-out; }
      .cursor.press svg { transform: scale(.86); }
      .halo { position: fixed; left: 0; top: 0; width: 40px; height: 40px; margin: -20px 0 0 -20px; border-radius: 50%;
              background: radial-gradient(circle, rgba(var(--brand), .22) 0%, rgba(var(--brand), .08) 55%, rgba(var(--brand), 0) 72%); will-change: transform; }
      .ripple { position: fixed; width: 18px; height: 18px; margin: -9px 0 0 -9px; border-radius: 50%; border: 2px solid rgba(var(--brand), .9);
                animation: rip 450ms cubic-bezier(.22,.8,.3,1) forwards; }
      @keyframes rip { to { transform: scale(3.2); opacity: 0; } }
      .ring { position: fixed; border-radius: 16px; border: 2px solid rgba(var(--brand), .95);
              box-shadow: 0 0 0 4px rgba(var(--brand), .10), 0 0 18px 2px rgba(var(--brand), .30); opacity: 0;
              transition: opacity 160ms ease-in, left 320ms cubic-bezier(.22,.8,.3,1), top 320ms cubic-bezier(.22,.8,.3,1),
                          width 320ms cubic-bezier(.22,.8,.3,1), height 320ms cubic-bezier(.22,.8,.3,1), border-radius 320ms ease; }
      .ring.on { opacity: 1; }
      .ring.el.on { box-shadow: 0 0 0 4px rgba(var(--brand), .10), 0 0 18px 2px rgba(var(--brand), .30), 0 0 0 100vmax rgba(15, 23, 42, .06); }
      .caption { position: fixed; left: 50%; bottom: 40px; transform: translate(-50%, 8px); max-width: 1180px; padding: 13px 26px 14px; border-radius: 16px;
                 background: rgba(57, 78, 113, .94); backdrop-filter: blur(10px); color: #FAF7F4; font-size: 27px; line-height: 1.34; font-weight: 400;
                 text-align: center; text-wrap: balance; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
                 opacity: 0; transition: opacity 240ms ease, transform 240ms ease; }
      .caption.on { opacity: 1; transform: translate(-50%, 0); }
      .lt { position: fixed; left: ${opts.lt.left}px; bottom: ${opts.lt.bottom}px; display: flex; flex-direction: column; gap: 2px; padding: 20px 34px;
            border-radius: 18px; background: #fff; border: 1px solid rgba(var(--brand), .22); box-shadow: 0 14px 34px -16px rgba(15,23,42,.32);
            opacity: 0; transform: translateY(12px); transition: opacity 180ms ease-in, transform 180ms ease-in; }
      .lt.top { bottom: auto; top: ${opts.lt.top}px; transform: translateY(-12px); }
      .lt.on { opacity: 1; transform: none; transition: opacity 260ms ease-out, transform 260ms ease-out; }
      .lt b { font-size: 24px; font-weight: 400; letter-spacing: -.01em; color: #394E71; }
      .lt span { font-size: 16px; font-weight: 300; color: #394E71; }
      .lt span:empty { display: none; }
      .curtain { position: fixed; inset: 0; background: #f6f5f3; opacity: 0; transition: opacity 120ms ease-in; }
      .curtain.on { opacity: 1; }
      ${opts.bare ? ".caption, .lt { display: none !important; }" : ""}
      :host(.nocursor) .cursor, :host(.nocursor) .halo,
      :host(.hidden) .cursor, :host(.hidden) .halo, :host(.hidden) .ring, :host(.hidden) .caption, :host(.hidden) .lt { display: none; }
    </style>
    <div class="ring"></div>
    <div class="lt"><b></b><span></span></div>
    <div class="caption"></div>
    <div class="curtain"></div>
    <div class="halo"></div>
    <div class="cursor"><svg viewBox="0 0 24 24"><path d="M4 2 L4 20 L9 15.5 L12.5 22.5 L15.5 21 L12 14 L19 14 Z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg></div>
  `;
  const $ = (sel: string) => root.querySelector(sel) as HTMLElement;
  const [cursor, halo, ring, caption, lt, curtain] = [".cursor", ".halo", ".ring", ".caption", ".lt", ".curtain"].map($);

  const moveTo = (x: number, y: number) => {
    cursor.style.transform = halo.style.transform = `translate(${x}px, ${y}px)`;
    save({ x, y });
  };
  const setText = (el: HTMLElement, text: string) => {
    el.textContent = text;
    el.classList.toggle("on", !!text);
  };

  let ltTimer: ReturnType<typeof setTimeout> | undefined;
  window.__demo = {
    caption: (text, at = Date.now()) => (setText(caption, text), save({ caption: text, captionAt: at })),
    restore: (text, at) => {
      if (at > (saved.captionAt ?? 0)) (setText(caption, text), save({ caption: text, captionAt: at }));
    },
    lowerThird: (title, sub = "", at = "bottom") => {
      lt.classList.toggle("top", at === "top");
      (lt.querySelector("b") as HTMLElement).textContent = title;
      (lt.querySelector("span") as HTMLElement).textContent = sub;
      lt.classList.add("on");
      clearTimeout(ltTimer);
      ltTimer = setTimeout(() => lt.classList.remove("on"), 2900);
    },
    ring: (rect, mode = "el", o = {}) => {
      if (!rect) return void ring.classList.remove("on");
      ring.classList.toggle("el", mode !== "page");
      const pad = mode === "page" ? 0 : (o.pad ?? 8);
      Object.assign(ring.style, {
        left: `${rect.x - pad}px`,
        top: `${rect.y - pad}px`,
        width: `${rect.width + pad * 2}px`,
        height: `${rect.height + pad * 2}px`,
        // Corner radius = element radius + offset (concentric corners look intentional).
        borderRadius: mode === "page" ? "18px" : `${Math.max(12, (o.radius ?? 8) + pad)}px`,
      });
      ring.classList.add("on");
    },
    curtain: (on, ms = 120) => {
      curtain.style.transitionDuration = `${ms}ms`;
      curtain.classList.toggle("on", on);
      save({ curtain: on });
    },
    hidden: (on) => void host.classList.toggle("hidden", on),
    cursor: (on) => void host.classList.toggle("nocursor", !on),
  };

  addEventListener("mousemove", (e) => moveTo(e.clientX, e.clientY), { capture: true, passive: true });
  addEventListener(
    "mousedown",
    (e) => {
      cursor.classList.add("press");
      const r = document.createElement("div");
      r.className = "ripple";
      r.style.left = `${e.clientX}px`;
      r.style.top = `${e.clientY}px`;
      root.appendChild(r);
      setTimeout(() => r.remove(), 520);
    },
    { capture: true, passive: true },
  );
  addEventListener("mouseup", () => setTimeout(() => cursor.classList.remove("press"), 60), { capture: true, passive: true });
  // An element outline would drift on scroll; clear it (the page outline is fixed and stays).
  addEventListener("scroll", () => ring.classList.contains("el") && ring.classList.remove("on"), { capture: true, passive: true });

  const mount = () => {
    if (document.documentElement && !host.isConnected) document.documentElement.appendChild(host);
  };
  mount();
  const keep = () => {
    mount();
    new MutationObserver(mount).observe(document.documentElement, { childList: true });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", keep, { once: true });
  else keep();

  if (saved.curtain) {
    curtain.style.transition = "none";
    curtain.classList.add("on");
  }
  moveTo(saved.x ?? innerWidth / 2, saved.y ?? innerHeight / 2);
  const pending = window.__demoCaption;
  if (pending && pending.at > (saved.captionAt ?? 0)) save({ caption: pending.text, captionAt: pending.at });
  setText(caption, saved.caption ?? "");
}
