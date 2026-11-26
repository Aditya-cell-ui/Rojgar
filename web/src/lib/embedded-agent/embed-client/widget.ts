/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
/**
 * Native floating chat widget renderer (CHIPPD-961 Scope B).
 *
 * Built on the EXACT SAME primitives as the inline panel
 * (`EmbedChatController` + `mountChippEmbedPanel`) -- there is no second
 * runtime here, no iframe element anywhere in this module (never add one,
 * matching the existing convention for panel.ts), and no
 * fork of the message/streaming state machine. A host can mount this next
 * to (or instead of) `mountChippEmbedPanel` against the SAME controller
 * instance -- see surfaces.ts -- and both surfaces stay in sync because
 * they both just read/subscribe to the one controller.
 *
 * This module owns ONLY the floating chrome (launcher, open/close/
 * minimize, unread badge, focus management, live-region announcements,
 * responsive/safe-area layout) and delegates all message rendering to
 * `mountChippEmbedPanel`, mounted once into the floating shell's body.
 */
import type { EmbedChatController } from "./controller.ts";
import { el } from "./dom-utils.ts";
import { mountChippEmbedPanel } from "./panel.ts";
import type { ChippEmbedPanelOptions } from "./panel.ts";
import { createUnreadTracker } from "./unread-tracker.ts";

export type ChippEmbedWidgetPosition = "bottom-right" | "bottom-left";

export type ChippEmbedWidgetState = "closed" | "open" | "minimized";

export interface ChippEmbedWidgetOptions extends ChippEmbedPanelOptions {
  /** Which viewport corner the launcher docks to. Defaults to
   * "bottom-right". */
  position?: ChippEmbedWidgetPosition;
  /** Mount already open instead of closed. Defaults to false. */
  initiallyOpen?: boolean;
  /** Accessible label for the launcher button. Defaults to "Open chat". */
  launcherLabel?: string;
  /** Accessible label for the floating panel's dialog role. Defaults to
   * "Chat". */
  panelLabel?: string;
  /** Called whenever open/closed/minimized state changes. */
  onStateChange?: (state: ChippEmbedWidgetState) => void;
}

export interface ChippEmbedWidgetHandle {
  open(): void;
  close(): void;
  minimize(): void;
  toggle(): void;
  getState(): ChippEmbedWidgetState;
  getUnreadCount(): number;
  destroy(): void;
}

const STYLE_ELEMENT_ID = "chipp-embed-widget-styles";

// Standard focusable-element query, same convention any focus-trap
// implementation uses -- deliberately excludes elements hidden via
// [hidden] or a negative tabindex.
const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "textarea:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

const SVG_NS = "http://www.w3.org/2000/svg";
const CLOSE_ICON_PATH = "M18 6 6 18M6 6l12 12";
const MINIMIZE_ICON_PATH = "M5 12h14";
const CHAT_ICON_PATH =
  "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z";

/** A 24x24 stroke icon built from DOM nodes (no markup strings). */
function icon(pathData: string): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", pathData);
  svg.append(path);
  return svg;
}

/**
 * Injects the widget's positioning/responsive CSS once per document.
 * Idempotent across repeated mounts (checked by element id) so mounting
 * two widgets on one page never duplicates the stylesheet.
 */
function ensureStylesInjected(doc: Document): void {
  if (doc.getElementById(STYLE_ELEMENT_ID)) return;
  const style = doc.createElement("style");
  style.id = STYLE_ELEMENT_ID;
  style.textContent = `
.chipp-embed-widget {
  position: fixed;
  z-index: var(--chipp-embed-widget-z-index, 2147483000);
  bottom: calc(var(--chipp-embed-widget-offset, 1.5rem) + env(safe-area-inset-bottom, 0px));
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  color: var(--chipp-embed-foreground, var(--foreground, #111111));
  font-family: var(--chipp-embed-font-family, inherit);
}
.chipp-embed-widget--bottom-right {
  right: calc(var(--chipp-embed-widget-offset, 1.5rem) + env(safe-area-inset-right, 0px));
  align-items: flex-end;
}
.chipp-embed-widget--bottom-left {
  left: calc(var(--chipp-embed-widget-offset, 1.5rem) + env(safe-area-inset-left, 0px));
  align-items: flex-start;
}
.chipp-embed-widget__panel {
  box-sizing: border-box;
  width: var(--chipp-embed-widget-panel-width, 380px);
  max-width: calc(100vw - 2 * var(--chipp-embed-widget-offset, 1.5rem));
  height: var(--chipp-embed-widget-panel-height, 600px);
  max-height: min(var(--chipp-embed-widget-panel-height, 600px), calc(100dvh - var(--chipp-embed-widget-size, 3.5rem) - 3 * var(--chipp-embed-widget-offset, 1.5rem)));
  margin-bottom: 0.75rem;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--chipp-embed-background, var(--background, #ffffff));
  color: var(--chipp-embed-foreground, var(--foreground, #111111));
  border: 1px solid var(--chipp-embed-border-color, var(--border, #e5e7eb));
  border-radius: var(--chipp-embed-radius, var(--radius, 0.75rem));
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.18);
}
/* "display: flex" above outranks the browser's own [hidden] rule, so a
   closed panel stayed on screen. Restate it. */
.chipp-embed-widget__panel[hidden] {
  display: none;
}
.chipp-embed-widget__panel--minimized .chipp-embed-widget__panel-body {
  display: none;
}
.chipp-embed-widget__header {
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 0.25rem;
  min-height: 3.25rem;
  padding: 0.5rem;
  padding-inline: 1rem 0.5rem;
  border-bottom: 1px solid var(--chipp-embed-border-color, var(--border, #e5e7eb));
  flex-shrink: 0;
}
.chipp-embed-widget__title {
  flex: 1;
  min-width: 0;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* Header actions are real icon buttons: a 2.5rem square with the glyph
   centred, so a host page's reset (padding: 0, a bare UA button) never
   leaves a tiny box flush against the panel edge. */
.chipp-embed-widget__header-button {
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 2.5rem;
  height: 2.5rem;
  margin: 0;
  padding: 0;
  border: none;
  border-radius: var(--chipp-embed-radius, var(--radius, 0.5rem));
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 1.25rem;
  line-height: 1;
  cursor: pointer;
  opacity: 0.75;
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
}
.chipp-embed-widget__header-button:hover,
.chipp-embed-widget__header-button:focus-visible {
  opacity: 1;
  background: color-mix(in srgb, currentColor 10%, transparent);
}
.chipp-embed-widget__header-button svg {
  width: 1.25rem;
  height: 1.25rem;
}
.chipp-embed-widget__panel-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
/* The floating shell already draws the border and the corners, so the
   panel inside it does not draw a second set. */
.chipp-embed-widget__panel-body > .chipp-embed-panel {
  border: none !important;
  border-radius: 0 !important;
  flex: 1;
  min-height: 0;
}
.chipp-embed-widget__panel-body .chipp-embed-panel__messages {
  overscroll-behavior: contain;
}
.chipp-embed-widget__launcher {
  box-sizing: border-box;
  width: var(--chipp-embed-widget-size, 3.5rem);
  height: var(--chipp-embed-widget-size, 3.5rem);
  padding: 0;
  border-radius: 50%;
  border: none;
  cursor: pointer;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 6px 16px rgba(0, 0, 0, 0.2);
  -webkit-tap-highlight-color: transparent;
  touch-action: manipulation;
}
.chipp-embed-widget__launcher-icon {
  display: inline-flex;
  font-size: 1.5rem;
  line-height: 1;
}
.chipp-embed-widget__launcher-icon svg {
  width: 1.5rem;
  height: 1.5rem;
}
/* While the panel is open the launcher turns into its close button. */
.chipp-embed-widget__launcher-icon--close,
.chipp-embed-widget--open .chipp-embed-widget__launcher-icon--open {
  display: none;
}
.chipp-embed-widget--open .chipp-embed-widget__launcher-icon--close {
  display: inline-flex;
}
.chipp-embed-widget__badge {
  position: absolute;
  top: -0.25rem;
  right: -0.25rem;
  min-width: 1.25rem;
  height: 1.25rem;
  border-radius: 9999px;
  font-size: 0.7rem;
  line-height: 1.25rem;
  text-align: center;
  padding: 0 0.25rem;
}
/* Phones (and short landscape screens): the open panel takes the whole
   screen, clear of the notch, the home indicator and the keyboard. The
   launcher hides while it is open, so it never sits over the composer;
   the header's close button closes the chat. --chipp-embed-widget-vv-*
   track window.visualViewport (set by mountChippEmbedWidget), so the
   panel shrinks above the on-screen keyboard instead of under it. */
@media (max-width: 480px), (max-height: 480px) {
  .chipp-embed-widget__panel {
    position: fixed;
    top: var(--chipp-embed-widget-vv-top, 0px);
    left: 0;
    right: 0;
    bottom: auto;
    width: 100%;
    max-width: none;
    height: var(--chipp-embed-widget-vv-height, 100dvh);
    max-height: none;
    margin: 0;
    border: none;
    border-radius: 0;
    box-shadow: none;
    padding-top: env(safe-area-inset-top, 0px);
    padding-bottom: env(safe-area-inset-bottom, 0px);
    padding-left: env(safe-area-inset-left, 0px);
    padding-right: env(safe-area-inset-right, 0px);
  }
  .chipp-embed-widget--keyboard .chipp-embed-widget__panel {
    padding-bottom: 0;
  }
  .chipp-embed-widget--open .chipp-embed-widget__launcher {
    display: none;
  }
}
`;
  doc.head.appendChild(style);
}

function getFocusable(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR))
    .filter((node) => !node.hasAttribute("hidden") && node.tabIndex !== -1);
}

export function mountChippEmbedWidget(
  container: HTMLElement,
  controller: EmbedChatController,
  options: ChippEmbedWidgetOptions = {},
): ChippEmbedWidgetHandle {
  const doc = container.ownerDocument ?? document;
  ensureStylesInjected(doc);

  const position = options.position ?? "bottom-right";
  const launcherLabel = options.launcherLabel ?? "Open chat";
  const panelLabel = options.panelLabel ?? "Chat";
  const unreadTracker = createUnreadTracker();

  let state: ChippEmbedWidgetState = "closed";
  let lastFocusedBeforeOpen: HTMLElement | null = null;

  const root = el("div", `chipp-embed-widget chipp-embed-widget--${position}`);
  root.setAttribute("data-chipp-embed-widget", "true");

  const liveRegion = el("div", "chipp-embed-widget__live-region");
  liveRegion.setAttribute("role", "status");
  liveRegion.setAttribute("aria-live", "polite");
  // Visually hidden, still readable by assistive tech (standard sr-only
  // pattern -- never `display: none`, which screen readers also skip).
  Object.assign(liveRegion.style, {
    position: "absolute",
    width: "1px",
    height: "1px",
    overflow: "hidden",
    clip: "rect(0 0 0 0)",
    whiteSpace: "nowrap",
  });

  function announce(message: string): void {
    liveRegion.textContent = "";
    // Re-append on the next tick-equivalent so repeated identical
    // announcements still fire a mutation for screen readers.
    liveRegion.textContent = message;
  }

  const panelRoot = el("div", "chipp-embed-widget__panel");
  panelRoot.setAttribute("role", "dialog");
  panelRoot.setAttribute("aria-modal", "true");
  panelRoot.setAttribute("aria-label", panelLabel);
  panelRoot.hidden = true;

  const titleEl = el("span", "chipp-embed-widget__title", [panelLabel]);

  const minimizeButton = el(
    "button",
    "chipp-embed-widget__header-button chipp-embed-widget__minimize",
    [icon(MINIMIZE_ICON_PATH)],
  );
  minimizeButton.type = "button";
  minimizeButton.setAttribute("aria-label", "Minimize chat");
  minimizeButton.setAttribute("title", "Minimize");

  const closeButton = el(
    "button",
    "chipp-embed-widget__header-button chipp-embed-widget__close",
    [icon(CLOSE_ICON_PATH)],
  );
  closeButton.type = "button";
  closeButton.setAttribute("aria-label", "Close chat");
  closeButton.setAttribute("title", "Close");

  const header = el("div", "chipp-embed-widget__header", [
    titleEl,
    minimizeButton,
    closeButton,
  ]);

  const panelBody = el("div", "chipp-embed-widget__panel-body");

  panelRoot.append(header, panelBody);

  const badge = el("span", "chipp-embed-widget__badge");
  badge.setAttribute("aria-hidden", "true");
  badge.style.display = "none";
  badge.style.background = "var(--chipp-embed-error-color, #dc2626)";
  badge.style.color = "#ffffff";

  const launcherOpenIcon = el(
    "span",
    "chipp-embed-widget__launcher-icon chipp-embed-widget__launcher-icon--open",
    [icon(CHAT_ICON_PATH)],
  );
  launcherOpenIcon.setAttribute("aria-hidden", "true");
  const launcherCloseIcon = el(
    "span",
    "chipp-embed-widget__launcher-icon chipp-embed-widget__launcher-icon--close",
    [icon(CLOSE_ICON_PATH)],
  );
  launcherCloseIcon.setAttribute("aria-hidden", "true");

  const launcherButton = el("button", "chipp-embed-widget__launcher", [
    launcherOpenIcon,
    launcherCloseIcon,
    badge,
  ]);
  launcherButton.type = "button";
  launcherButton.setAttribute("aria-haspopup", "dialog");
  launcherButton.setAttribute("aria-expanded", "false");
  launcherButton.setAttribute("aria-label", launcherLabel);
  launcherButton.style.background =
    "var(--chipp-embed-accent-color, var(--primary, #4f46e5))";
  launcherButton.style.color = "#ffffff";

  root.append(panelRoot, launcherButton, liveRegion);
  container.replaceChildren(root);

  // The message-rendering surface itself is the UNCHANGED inline panel
  // renderer -- mounted ONCE, immediately, so it keeps subscribing to the
  // controller (and this widget's unread tracker keeps observing it)
  // regardless of open/closed/minimized visual state.
  const panelHandle = mountChippEmbedPanel(panelBody, controller, options);

  function updateBadge(): void {
    const count = unreadTracker.count;
    if (count > 0) {
      badge.textContent = count > 9 ? "9+" : String(count);
      badge.style.display = "flex";
      launcherButton.setAttribute(
        "aria-label",
        `${launcherLabel}, ${count} unread message${count === 1 ? "" : "s"}`,
      );
    } else {
      badge.style.display = "none";
      launcherButton.setAttribute("aria-label", launcherLabel);
    }
    // Open, the launcher is the panel's close button (desktop only; on a
    // phone it hides behind the full-screen panel).
    if (state === "open") {
      launcherButton.setAttribute("aria-label", "Close chat");
    }
  }

  // Pre-existing conversation history that hydrates on mount is NOT
  // "unread" -- only messages arriving AFTER the initial load should ever
  // light the badge / fire a live-region announcement. The first non-empty
  // snapshot after mount is always either loaded history or the visitor's
  // own first message (a user message, which never counts) -- never a
  // brand-new inbound assistant turn (the agent only replies after the
  // visitor sends), so seeding it as already-seen can never suppress a
  // genuine unread. Without this, a returning visitor with retained history
  // would see a stale badge + hear "N unread messages" on every page load.
  let historyHydrated = false;
  const unsubscribe = controller.subscribe((snapshot) => {
    if (!historyHydrated && snapshot.messages.length > 0) {
      historyHydrated = true;
      unreadTracker.observe(snapshot.messages, true);
      updateBadge();
      return;
    }
    const previousCount = unreadTracker.count;
    unreadTracker.observe(snapshot.messages, state === "open");
    if (unreadTracker.count !== previousCount) {
      updateBadge();
      announce(
        `${unreadTracker.count} unread message${
          unreadTracker.count === 1 ? "" : "s"
        }`,
      );
    }
  });

  function trapFocus(event: KeyboardEvent): void {
    if (state !== "open" || event.key !== "Tab") return;
    const focusable = getFocusable(panelRoot);
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    const active = doc.activeElement as HTMLElement | null;
    if (event.shiftKey) {
      if (active === first || !panelRoot.contains(active)) {
        event.preventDefault();
        last.focus();
      }
    } else {
      if (active === last || !panelRoot.contains(active)) {
        event.preventDefault();
        first.focus();
      }
    }
  }

  function handleKeydown(event: KeyboardEvent): void {
    if (event.key === "Escape" && state === "open") {
      event.preventDefault();
      close();
      return;
    }
    trapFocus(event);
  }

  panelRoot.addEventListener("keydown", handleKeydown);

  // On a phone the open panel fills the screen. iOS keeps the layout
  // viewport full height when the keyboard opens, so a plain 100dvh panel
  // puts the composer under the keyboard. Track the visual viewport and
  // size the panel to it while the chat is open.
  const win = doc.defaultView;
  const viewport = win?.visualViewport ?? null;
  function syncViewport(): void {
    if (!viewport || !win) return;
    root.style.setProperty(
      "--chipp-embed-widget-vv-height",
      `${viewport.height}px`,
    );
    root.style.setProperty(
      "--chipp-embed-widget-vv-top",
      `${viewport.offsetTop}px`,
    );
    // A keyboard (or any bar) taking more than a sixth of the screen.
    root.classList.toggle(
      "chipp-embed-widget--keyboard",
      win.innerHeight - viewport.height > win.innerHeight / 6,
    );
  }
  let trackingViewport = false;
  function trackViewport(on: boolean): void {
    if (!viewport || on === trackingViewport) return;
    trackingViewport = on;
    if (on) {
      viewport.addEventListener("resize", syncViewport);
      viewport.addEventListener("scroll", syncViewport);
      syncViewport();
    } else {
      viewport.removeEventListener("resize", syncViewport);
      viewport.removeEventListener("scroll", syncViewport);
      root.style.removeProperty("--chipp-embed-widget-vv-height");
      root.style.removeProperty("--chipp-embed-widget-vv-top");
      root.classList.remove("chipp-embed-widget--keyboard");
    }
  }

  function render(): void {
    panelRoot.hidden = state === "closed";
    root.classList.toggle("chipp-embed-widget--open", state === "open");
    trackViewport(state === "open");
    panelRoot.classList.toggle(
      "chipp-embed-widget__panel--minimized",
      state === "minimized",
    );
    launcherButton.setAttribute(
      "aria-expanded",
      state === "closed" ? "false" : "true",
    );
    updateBadge();
    options.onStateChange?.(state);
  }

  function open(): void {
    if (state === "open") return;
    lastFocusedBeforeOpen = doc.activeElement as HTMLElement | null;
    state = "open";
    unreadTracker.reset();
    updateBadge();
    render();
    announce("Chat opened");
    const focusable = getFocusable(panelRoot);
    (focusable[0] ?? panelRoot).focus();
  }

  function restoreFocus(): void {
    if (lastFocusedBeforeOpen && doc.contains(lastFocusedBeforeOpen)) {
      lastFocusedBeforeOpen.focus();
    } else {
      launcherButton.focus();
    }
    lastFocusedBeforeOpen = null;
  }

  function close(): void {
    if (state === "closed") return;
    state = "closed";
    render();
    announce("Chat closed");
    restoreFocus();
  }

  function minimize(): void {
    if (state !== "open") return;
    state = "minimized";
    render();
    announce("Chat minimized");
    restoreFocus();
  }

  function toggle(): void {
    if (state === "closed") open();
    else close();
  }

  launcherButton.addEventListener("click", toggle);
  minimizeButton.addEventListener("click", minimize);
  closeButton.addEventListener("click", close);

  render();
  if (options.initiallyOpen) open();

  return {
    open,
    close,
    minimize,
    toggle,
    getState(): ChippEmbedWidgetState {
      return state;
    },
    getUnreadCount(): number {
      return unreadTracker.count;
    },
    destroy(): void {
      trackViewport(false);
      panelRoot.removeEventListener("keydown", handleKeydown);
      unsubscribe();
      panelHandle.destroy();
      container.replaceChildren();
    },
  };
}
