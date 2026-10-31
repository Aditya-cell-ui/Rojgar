/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
/**
 * Native floating chat widget renderer (CHIPPD-961 Scope B).
 *
 * Built on the EXACT SAME primitives as the inline panel
 * (`EmbedChatController` + `mountChippEmbedPanel`) -- there is no second
 * runtime here, no iframe element anywhere in this module (see the
 * no-iframe regression test in __tests__/widget_test.ts, which statically
 * greps this file, matching the existing convention for panel.ts), and no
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
  width: var(--chipp-embed-widget-panel-width, 380px);
  height: var(--chipp-embed-widget-panel-height, 600px);
  max-height: min(var(--chipp-embed-widget-panel-height, 600px), 80vh);
  margin-bottom: 0.75rem;
  display: flex;
  flex-direction: column;
  overflow: hidden;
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
.chipp-embed-widget__launcher {
  width: var(--chipp-embed-widget-size, 3.5rem);
  height: var(--chipp-embed-widget-size, 3.5rem);
  border-radius: 50%;
  border: none;
  cursor: pointer;
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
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
@media (max-width: 480px) {
  .chipp-embed-widget__panel {
    position: fixed;
    inset: 0;
    width: 100vw;
    height: 100dvh;
    max-height: 100dvh;
    margin: 0;
    border-radius: 0;
    padding-top: env(safe-area-inset-top, 0px);
    padding-bottom: env(safe-area-inset-bottom, 0px);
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
  panelRoot.style.background =
    "var(--chipp-embed-background, var(--background, #ffffff))";
  panelRoot.style.borderRadius =
    "var(--chipp-embed-radius, var(--radius, 0.75rem))";

  const titleEl = el("span", "chipp-embed-widget__title", [panelLabel]);
  titleEl.style.fontWeight = "600";
  titleEl.style.flex = "1";

  const minimizeButton = el("button", "chipp-embed-widget__minimize", [
    "\u2013",
  ]);
  minimizeButton.type = "button";
  minimizeButton.setAttribute("aria-label", "Minimize chat");

  const closeButton = el("button", "chipp-embed-widget__close", ["\u00d7"]);
  closeButton.type = "button";
  closeButton.setAttribute("aria-label", "Close chat");

  const header = el("div", "chipp-embed-widget__header", [
    titleEl,
    minimizeButton,
    closeButton,
  ]);
  header.style.display = "flex";
  header.style.alignItems = "center";
  header.style.gap = "0.5rem";
  header.style.padding = "0.75rem";
  header.style.borderBottom =
    "1px solid var(--chipp-embed-border-color, var(--border, #e5e7eb))";

  const panelBody = el("div", "chipp-embed-widget__panel-body");
  panelBody.style.flex = "1";
  panelBody.style.minHeight = "0";

  panelRoot.append(header, panelBody);

  const badge = el("span", "chipp-embed-widget__badge");
  badge.setAttribute("aria-hidden", "true");
  badge.style.display = "none";
  badge.style.background = "var(--chipp-embed-error-color, #dc2626)";
  badge.style.color = "#ffffff";

  const launcherIcon = el("span", "chipp-embed-widget__launcher-icon", [
    "\uD83D\uDCAC",
  ]);
  launcherIcon.setAttribute("aria-hidden", "true");

  const launcherButton = el("button", "chipp-embed-widget__launcher", [
    launcherIcon,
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

  function render(): void {
    panelRoot.hidden = state === "closed";
    panelRoot.classList.toggle(
      "chipp-embed-widget__panel--minimized",
      state === "minimized",
    );
    launcherButton.setAttribute(
      "aria-expanded",
      state === "closed" ? "false" : "true",
    );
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
      panelRoot.removeEventListener("keydown", handleKeydown);
      unsubscribe();
      panelHandle.destroy();
      container.replaceChildren();
    },
  };
}
