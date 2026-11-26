/// <reference lib="dom" />
/// <reference lib="dom.iterable" />
/**
 * Native inline chat panel renderer (CHIPPD-960 AC #4/C9).
 *
 * Renders DIRECTLY into the host app's own DOM via plain
 * `document.createElement` calls -- there is deliberately no iframe element
 * anywhere in this module (see the no-iframe regression test in
 * __tests__/token_safety_test.ts, which statically greps this file).
 * Styling is 100% driven by the `--chipp-embed-*` CSS variables documented
 * in theme.ts, so a host restyles the panel without touching this file.
 *
 * This is intentionally framework-agnostic (works from Svelte, React, or
 * plain JS) and intentionally simple: every state change re-renders the
 * whole panel from the controller's snapshot rather than diffing, which is
 * the right tradeoff for a v1 foundation people will iterate on -- a
 * framework-specific wrapper (e.g. Svelte 5 runes) can layer a finer-grained
 * render on top of the SAME `EmbedChatController` without touching this file.
 */
import type { EmbedChatController } from "./controller.ts";
import type {
  EmbedCitation,
  EmbedConfirmation,
  EmbedControllerState,
  EmbedMessage,
  EmbedMessageAttachment,
  EmbedPendingAttachment,
} from "./types.ts";
import { el } from "./dom-utils.ts";
import {
  type EmbedMdMediaRenderer,
  parseEmbedMarkdown,
  renderEmbedMarkdown,
  stripEmbedCitationMarkers,
} from "./markdown.ts";
import { createEmbedMediaRenderer } from "./media.ts";
import { createEmbedVoiceController } from "./voice.ts";
import { mountEmbedVoiceUi } from "./voice-ui.ts";
import {
  browserLiveVoiceEnvironment,
  createEmbedLiveVoiceController,
  defaultVoiceErrorReporter,
  type LiveKitModuleLike,
} from "./live-voice.ts";
import { mountEmbedLiveVoiceUi } from "./live-voice-ui.ts";
import type { EmbedVoiceErrorReporter } from "./types.ts";

export interface ChippEmbedPanelOptions {
  placeholder?: string;
  /** Called when the panel wants to load history on mount. Defaults to true. */
  autoLoadHistory?: boolean;
  /**
   * Page context for each message (for example `{ diagnosisCodes, page }`).
   * The panel calls it at send time, so it always reads the latest value.
   * The server keeps only the keys the binding allows. Never return a key
   * that carries personal data.
   */
  getHostContext?: () => ChippEmbedHostContextInput | undefined;
  /**
   * Offer the attach button (and paste / drop of files) when the runtime
   * allows uploads for this session. Defaults to true; the button only
   * shows when the runtime says uploads are on.
   */
  enableAttachments?: boolean;
  /**
   * Voice (mic input and read-aloud). On by default, and the buttons show
   * only when the runtime says voice is on for this agent. Pass false
   * to never show them.
   */
  voice?: boolean;
  /**
   * What a finished recording does. false (default): the transcript goes
   * into the message box so the person can edit it. true: it is sent at once.
   */
  voiceAutoSend?: boolean;
  /**
   * Voice mode: a live, two-way voice conversation with the agent in its
   * selected voice. On by default; the button shows only when the runtime
   * says live voice is on for this agent (`capabilities.voice.live`). Pass
   * false to never show it. Off whenever `voice` is false.
   */
  liveVoice?: boolean;
  /**
   * Loads the LiveKit web client for voice mode. Default: a pinned ES module
   * build (`LIVEKIT_CLIENT_ESM_URL`). An app that installs `livekit-client`
   * passes `() => import("livekit-client")`.
   */
  loadLiveKit?: () => Promise<unknown>;
  /**
   * The host app's error reporter (for example `captureException`), called
   * for voice failures that are bugs or outages. Default: the standard
   * `reportError`, which the host's window error handler receives.
   */
  onError?: EmbedVoiceErrorReporter;
}

/** A host context value as the host page has it, before it goes on the wire. */
export type ChippEmbedHostContextValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | ReadonlyArray<string | number | boolean>;
export type ChippEmbedHostContextInput = Record<string, ChippEmbedHostContextValue>;

/** The runtime rejects the whole message when a string value is longer than this. */
const HOST_CONTEXT_MAX_VALUE_LENGTH = 2000;

/**
 * Converts host page context into the wire shape the runtime accepts
 * (string, number, or boolean values only). It drops null, undefined,
 * non-finite numbers, and nested objects. It joins a list of primitives
 * with ", ". It cuts long strings so the server never rejects the message.
 * Returns undefined when nothing is left.
 */
export function toWireHostContext(
  input: unknown,
): Record<string, string | number | boolean> | undefined {
  if (!input || typeof input !== "object" || Array.isArray(input)) return undefined;
  const out: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (typeof value === "boolean") {
      out[key] = value;
    } else if (typeof value === "number") {
      if (Number.isFinite(value)) out[key] = value;
    } else if (typeof value === "string") {
      out[key] = value.slice(0, HOST_CONTEXT_MAX_VALUE_LENGTH);
    } else if (Array.isArray(value)) {
      const items = value.filter((v) =>
        typeof v === "string" || typeof v === "boolean" ||
        (typeof v === "number" && Number.isFinite(v))
      );
      if (items.length > 0) {
        out[key] = items.map(String).join(", ").slice(0, HOST_CONTEXT_MAX_VALUE_LENGTH);
      }
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Reads the host context for one send. A throwing getter sends no context. */
export function readHostContext(
  getHostContext: ChippEmbedPanelOptions["getHostContext"],
): Record<string, string | number | boolean> | undefined {
  if (!getHostContext) return undefined;
  try {
    return toWireHostContext(getHostContext());
  } catch {
    return undefined;
  }
}

const CONFIRMATION_STATUS_TEXT: Record<string, string> = {
  submitting: "Sending...",
  approved: "Confirmed.",
  declined: "Cancelled. Nothing was changed.",
  expired: "Not confirmed in time. Nothing was changed.",
  error: "Could not send your answer. Nothing was changed.",
};

/**
 * One write confirmation card. Confirm / Cancel are the only way the write
 * runs; the agent cannot press them. Text is set through text nodes only
 * (the summary comes from tool arguments, so never HTML).
 */
export function renderConfirmationCard(
  card: EmbedConfirmation,
  onAnswer: (approved: boolean) => void,
): HTMLElement {
  const title = el("div", "chipp-embed-panel__confirmation-title", [card.title]);
  title.style.fontWeight = "600";
  const summary = el("div", "chipp-embed-panel__confirmation-summary", [card.summary]);
  summary.style.whiteSpace = "pre-wrap";
  summary.style.margin = "0.25rem 0 0.5rem";
  summary.style.fontSize = "0.875em";

  const box = el("div", "chipp-embed-panel__confirmation", [title, summary]);
  box.setAttribute("data-testid", "chipp-embed-confirmation");
  box.setAttribute("data-confirmation-id", card.confirmationId);
  box.style.border = "1px solid var(--chipp-embed-border-color, var(--border, #e5e7eb))";
  box.style.borderRadius = "var(--chipp-embed-radius, var(--radius, 0.5rem))";
  box.style.padding = "0.75rem";
  box.style.marginBottom = "0.5rem";

  if (card.status === "pending") {
    const confirm = el("button", "chipp-embed-panel__confirmation-confirm", ["Confirm"]);
    confirm.type = "button";
    confirm.setAttribute("data-testid", "chipp-embed-confirmation-confirm");
    confirm.style.background = "var(--chipp-embed-accent-color, var(--primary, #4f46e5))";
    confirm.style.color = "#ffffff";
    confirm.style.border = "none";
    confirm.style.borderRadius = "var(--chipp-embed-radius, var(--radius, 0.5rem))";
    confirm.style.padding = "0.375rem 0.875rem";
    confirm.addEventListener("click", () => onAnswer(true));

    const cancel = el("button", "chipp-embed-panel__confirmation-cancel", ["Cancel"]);
    cancel.type = "button";
    cancel.setAttribute("data-testid", "chipp-embed-confirmation-cancel");
    cancel.style.marginLeft = "0.5rem";
    cancel.style.padding = "0.375rem 0.875rem";
    cancel.addEventListener("click", () => onAnswer(false));

    box.append(el("div", "chipp-embed-panel__confirmation-actions", [confirm, cancel]));
  } else {
    const status = el("div", "chipp-embed-panel__confirmation-status", [
      CONFIRMATION_STATUS_TEXT[card.status] ?? "",
    ]);
    status.setAttribute("data-testid", "chipp-embed-confirmation-status");
    status.style.fontSize = "0.875em";
    box.append(status);
  }
  return box;
}

/** One row of the message list, before it becomes DOM. */
export type ChippEmbedPanelRow =
  | { kind: "message"; message: EmbedMessage }
  | {
    /** An error under the bubble it belongs to. Only the current failure
     * gets a Retry button; an older failed message just says "Not sent." */
    kind: "inline-error";
    clientMessageId: string;
    role: EmbedMessage["role"];
    text: string;
    retryable: boolean;
  }
  | { kind: "confirmation"; card: EmbedConfirmation };

/**
 * The message list as data: each message, the inline error under a failed
 * one, then the confirmation cards of the active thread. Kept DOM-free so
 * it is unit-tested without a browser.
 *
 * A send error shows once, inline under the failed message, never also in
 * the banner. Only the latest failed message is retryable; an older one
 * says "Not sent." without Retry. A history-load failure uses the banner.
 */
export function buildPanelRows(state: EmbedControllerState): {
  rows: ChippEmbedPanelRow[];
  /** The error for the banner above the composer: only an error that does
   * not belong to one message (for example a failed history load). */
  bannerError: string | null;
} {
  const failedId = state.error ? state.failedMessageId ?? null : null;
  const rows: ChippEmbedPanelRow[] = [];
  let inlineShown = false;
  for (const message of state.messages) {
    rows.push({ kind: "message", message });
    if (failedId && message.clientMessageId === failedId) {
      rows.push({
        kind: "inline-error",
        clientMessageId: message.clientMessageId,
        role: message.role,
        text: state.error!,
        retryable: true,
      });
      inlineShown = true;
    } else if (message.status === "error" && message.role === "user") {
      rows.push({
        kind: "inline-error",
        clientMessageId: message.clientMessageId,
        role: message.role,
        text: "Not sent.",
        retryable: false,
      });
    }
  }
  for (const card of state.confirmations) {
    if (card.threadId === state.activeThreadId) {
      rows.push({ kind: "confirmation", card });
    }
  }
  return { rows, bannerError: inlineShown ? null : state.error };
}

function renderInlineError(
  row: Extract<ChippEmbedPanelRow, { kind: "inline-error" }>,
  onRetry: () => void,
): HTMLElement {
  const box = el("div", "chipp-embed-panel__message-error", [row.text]);
  box.setAttribute("data-testid", "chipp-embed-message-error");
  box.setAttribute("role", "alert");
  box.style.color = "var(--chipp-embed-error-color, #dc2626)";
  box.style.fontSize = "0.875em";
  box.style.textAlign = row.role === "user" ? "right" : "left";
  box.style.marginBottom = "0.5rem";
  if (row.retryable) {
    const retry = el("button", "chipp-embed-panel__message-retry", ["Retry"]);
    retry.type = "button";
    retry.setAttribute("data-testid", "chipp-embed-message-retry");
    retry.style.marginLeft = "0.5rem";
    retry.addEventListener("click", onRetry);
    box.append(retry);
  }
  return box;
}

/**
 * The small "Sources" row under an assistant reply. Titles go in as text
 * nodes. The chips are not links: opening a chunk needs a session the
 * embed token does not grant.
 */
function renderCitations(citations: EmbedCitation[]): HTMLElement {
  const row = el("div", "chipp-embed-panel__citations");
  row.setAttribute("data-testid", "chipp-embed-citations");
  row.style.display = "flex";
  row.style.flexWrap = "wrap";
  row.style.gap = "0.25rem";
  row.style.alignItems = "center";
  row.style.fontSize = "0.75em";
  row.style.marginTop = "0.25rem";
  const label = el("span", "chipp-embed-panel__citations-label", ["Sources:"]);
  label.style.opacity = "0.7";
  row.append(label);
  for (const citation of citations) {
    const chip = el("span", "chipp-embed-panel__citation", [citation.title]);
    chip.setAttribute("data-testid", "chipp-embed-citation");
    chip.setAttribute("title", citation.title);
    chip.style.border = "1px solid var(--chipp-embed-border-color, var(--border, #e5e7eb))";
    chip.style.borderRadius = "999px";
    chip.style.padding = "0 0.5rem";
    chip.style.maxWidth = "16rem";
    chip.style.overflow = "hidden";
    chip.style.textOverflow = "ellipsis";
    chip.style.whiteSpace = "nowrap";
    row.append(chip);
  }
  return row;
}

/** "report.pdf (2.1 MB)"-style size for a tray chip. */
export function formatAttachmentSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** The status line of a tray chip, as text. */
export function attachmentStatusText(attachment: EmbedPendingAttachment): string {
  if (attachment.status === "uploading") return "Uploading...";
  if (attachment.status === "error") return attachment.error ?? "Could not upload.";
  return formatAttachmentSize(attachment.size);
}

function chipBase(className: string): HTMLElement {
  const chip = el("span", className);
  chip.style.display = "inline-flex";
  chip.style.alignItems = "center";
  chip.style.gap = "0.25rem";
  chip.style.border = "1px solid var(--chipp-embed-border-color, var(--border, #e5e7eb))";
  chip.style.borderRadius = "var(--chipp-embed-radius, var(--radius, 0.5rem))";
  chip.style.padding = "0.125rem 0.5rem";
  chip.style.fontSize = "0.75em";
  chip.style.maxWidth = "16rem";
  return chip;
}

function chipName(name: string): HTMLElement {
  const label = el("span", "chipp-embed-panel__attachment-name", [name]);
  label.setAttribute("title", name);
  label.style.overflow = "hidden";
  label.style.textOverflow = "ellipsis";
  label.style.whiteSpace = "nowrap";
  return label;
}

/**
 * One file in the composer tray: name, status (size, "Uploading...", or the
 * error), and a remove button. Text nodes only; the name is the person's
 * own file name, never HTML.
 */
export function renderPendingAttachment(
  attachment: EmbedPendingAttachment,
  onRemove: () => void,
): HTMLElement {
  const chip = chipBase("chipp-embed-panel__attachment");
  chip.setAttribute("data-testid", "chipp-embed-attachment");
  chip.setAttribute("data-status", attachment.status);
  const status = el("span", "chipp-embed-panel__attachment-status", [attachmentStatusText(attachment)]);
  status.style.opacity = "0.7";
  if (attachment.status === "error") {
    status.style.color = "var(--chipp-embed-error-color, #dc2626)";
    status.style.opacity = "1";
    status.setAttribute("role", "alert");
  }
  const remove = el("button", "chipp-embed-panel__attachment-remove", ["\u00d7"]);
  remove.type = "button";
  remove.setAttribute("data-testid", "chipp-embed-attachment-remove");
  remove.setAttribute("aria-label", `Remove ${attachment.fileName}`);
  remove.style.border = "none";
  remove.style.background = "transparent";
  remove.style.cursor = "pointer";
  remove.style.color = "inherit";
  remove.addEventListener("click", onRemove);
  chip.append(chipName(attachment.fileName), status, remove);
  return chip;
}

/** The files a sent message carried, under its bubble. Names only. */
function renderMessageAttachments(attachments: EmbedMessageAttachment[]): HTMLElement {
  const row = el("div", "chipp-embed-panel__message-attachments");
  row.setAttribute("data-testid", "chipp-embed-message-attachments");
  row.style.display = "flex";
  row.style.flexWrap = "wrap";
  row.style.gap = "0.25rem";
  row.style.justifyContent = "flex-end";
  row.style.marginTop = "0.25rem";
  row.style.whiteSpace = "normal";
  for (const attachment of attachments) {
    const chip = chipBase("chipp-embed-panel__message-attachment");
    chip.setAttribute("data-testid", "chipp-embed-message-attachment");
    chip.append(chipName(attachment.name));
    row.append(chip);
  }
  return row;
}

const SVG_NS = "http://www.w3.org/2000/svg";

/** A paperclip icon for the attach button (built from DOM nodes, no markup). */
function paperclipIcon(): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "18");
  svg.setAttribute("height", "18");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute(
    "d",
    "M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48",
  );
  svg.append(path);
  return svg;
}

/**
 * One message bubble. The person's own text shows as typed. An assistant
 * reply renders as safe markdown (markdown.ts: DOM nodes only, raw HTML
 * shows as text, links allowlisted), with `[[id]]` markers removed and
 * cited sources as chips. Images and generated videos come from `media`
 * (media.ts) when given.
 */
export function renderMessageBubble(message: EmbedMessage, media?: EmbedMdMediaRenderer): HTMLElement {
  const bubble = el(
    "div",
    `chipp-embed-panel__message chipp-embed-panel__message--${message.role}`,
  );
  bubble.setAttribute("data-testid", `chipp-embed-message-${message.role}`);
  bubble.setAttribute("data-status", message.status);
  bubble.style.marginBottom = message.status === "error" ? "0.125rem" : "0.5rem";
  bubble.style.textAlign = message.role === "user" ? "right" : "left";
  bubble.style.opacity = message.status === "error" ? "0.6" : "1";

  if (message.role === "user") {
    bubble.style.whiteSpace = "pre-wrap";
    bubble.append(message.text);
    if (message.attachments && message.attachments.length > 0) {
      bubble.append(renderMessageAttachments(message.attachments));
    }
    return bubble;
  }
  const text = stripEmbedCitationMarkers(message.text);
  if (!text.trim()) {
    bubble.append(message.status === "pending" || message.status === "streaming" ? "..." : "");
  } else {
    bubble.append(...renderEmbedMarkdown(parseEmbedMarkdown(text), document, media));
  }
  if (message.citations && message.citations.length > 0) {
    bubble.append(renderCitations(message.citations));
  }
  return bubble;
}

export interface ChippEmbedPanelHandle {
  destroy(): void;
}

export function mountChippEmbedPanel(
  container: HTMLElement,
  controller: EmbedChatController,
  options: ChippEmbedPanelOptions = {},
): ChippEmbedPanelHandle {
  const root = el("div", "chipp-embed-panel");
  root.setAttribute("data-chipp-embed-panel", "true");
  root.style.display = "flex";
  root.style.flexDirection = "column";
  root.style.height = "100%";
  root.style.background =
    "var(--chipp-embed-background, var(--background, #ffffff))";
  root.style.color =
    "var(--chipp-embed-foreground, var(--foreground, #111111))";
  root.style.fontFamily = "var(--chipp-embed-font-family, inherit)";
  root.style.border =
    "1px solid var(--chipp-embed-border-color, var(--border, #e5e7eb))";
  root.style.borderRadius = "var(--chipp-embed-radius, var(--radius, 0.5rem))";

  const messageList = el("div", "chipp-embed-panel__messages");
  messageList.style.flex = "1";
  messageList.style.overflowY = "auto";
  messageList.style.padding = "0.75rem";

  const errorBanner = el("div", "chipp-embed-panel__error");
  errorBanner.style.color = "var(--chipp-embed-error-color, #dc2626)";
  errorBanner.style.padding = "0.5rem 0.75rem";
  errorBanner.style.display = "none";

  errorBanner.setAttribute("data-testid", "chipp-embed-error");
  errorBanner.setAttribute("role", "alert");

  const retryButton = el("button", "chipp-embed-panel__retry", ["Retry"]);
  retryButton.type = "button";
  retryButton.setAttribute("data-testid", "chipp-embed-retry");
  retryButton.style.marginLeft = "0.5rem";
  retryButton.addEventListener("click", () => {
    void controller.retry();
  });

  const composerInput = el(
    "textarea",
    "chipp-embed-panel__input",
  ) as HTMLTextAreaElement;
  composerInput.placeholder = options.placeholder ?? "Message...";
  composerInput.rows = 1;
  composerInput.style.flex = "1";
  composerInput.style.border =
    "1px solid var(--chipp-embed-border-color, var(--border, #e5e7eb))";
  composerInput.style.borderRadius =
    "var(--chipp-embed-radius, var(--radius, 0.5rem))";
  composerInput.style.padding = "0.5rem";
  composerInput.style.font = "inherit";
  composerInput.style.color = "inherit";
  composerInput.style.background = "transparent";

  const sendButton = el("button", "chipp-embed-panel__send", ["Send"]);
  sendButton.type = "button";
  sendButton.style.background =
    "var(--chipp-embed-accent-color, var(--primary, #4f46e5))";
  sendButton.style.color = "#ffffff";
  sendButton.style.border = "none";
  sendButton.style.borderRadius =
    "var(--chipp-embed-radius, var(--radius, 0.5rem))";
  sendButton.style.padding = "0.5rem 1rem";
  sendButton.style.marginLeft = "0.5rem";

  const cancelButton = el("button", "chipp-embed-panel__cancel", ["Stop"]);
  cancelButton.type = "button";
  cancelButton.style.display = "none";
  cancelButton.style.marginLeft = "0.5rem";

  // File uploads: a paperclip button opens a hidden file input. Hidden
  // until the runtime says uploads are on for this session.
  const attachmentsEnabled = options.enableAttachments !== false;
  const attachInput = el("input", "chipp-embed-panel__attach-input");
  attachInput.type = "file";
  attachInput.multiple = true;
  attachInput.style.display = "none";
  attachInput.setAttribute("data-testid", "chipp-embed-attach-input");
  attachInput.addEventListener("change", () => {
    const files = attachInput.files;
    if (files && files.length > 0) void controller.attachFiles(Array.from(files));
    attachInput.value = "";
  });

  const attachButton = el("button", "chipp-embed-panel__attach", [paperclipIcon()]);
  attachButton.type = "button";
  attachButton.setAttribute("data-testid", "chipp-embed-attach");
  attachButton.setAttribute("aria-label", "Attach a file");
  attachButton.setAttribute("title", "Attach a file");
  attachButton.style.display = "none";
  attachButton.style.alignItems = "center";
  attachButton.style.justifyContent = "center";
  attachButton.style.background = "transparent";
  attachButton.style.color = "inherit";
  attachButton.style.border = "none";
  attachButton.style.cursor = "pointer";
  attachButton.style.padding = "0 0.5rem 0 0";
  attachButton.addEventListener("click", () => attachInput.click());

  const attachmentTray = el("div", "chipp-embed-panel__attachments");
  attachmentTray.setAttribute("data-testid", "chipp-embed-attachments");
  attachmentTray.style.display = "none";
  attachmentTray.style.flexWrap = "wrap";
  attachmentTray.style.gap = "0.25rem";
  attachmentTray.style.padding = "0.5rem 0.75rem 0";

  function uploadsOn(): boolean {
    return attachmentsEnabled && controller.getState().fileUploads?.enabled === true;
  }

  // Paste or drop files straight into the panel when uploads are on.
  composerInput.addEventListener("paste", (event) => {
    const files = event.clipboardData?.files;
    if (!uploadsOn() || !files || files.length === 0) return;
    event.preventDefault();
    void controller.attachFiles(Array.from(files));
  });
  root.addEventListener("dragover", (event) => {
    if (uploadsOn() && event.dataTransfer?.types.includes("Files")) event.preventDefault();
  });
  root.addEventListener("drop", (event) => {
    const files = event.dataTransfer?.files;
    if (!uploadsOn() || !files || files.length === 0) return;
    event.preventDefault();
    void controller.attachFiles(Array.from(files));
  });

  const composer = el("div", "chipp-embed-panel__composer", [
    attachButton,
    attachInput,
    composerInput,
    sendButton,
    cancelButton,
  ]);
  composer.style.display = "flex";
  composer.style.padding = "0.75rem";
  composer.style.borderTop =
    "1px solid var(--chipp-embed-border-color, var(--border, #e5e7eb))";

  function submit(): void {
    const text = composerInput.value.trim();
    const pending = controller.getState().pendingAttachments ?? [];
    if (pending.some((a) => a.status === "uploading")) return;
    if (!text && !pending.some((a) => a.status === "ready")) return;
    composerInput.value = "";
    const hostContext = readHostContext(options.getHostContext);
    void controller.sendMessage(text, hostContext ? { hostContext } : undefined);
  }

  sendButton.addEventListener("click", submit);
  cancelButton.addEventListener("click", () => {
    void controller.cancel();
  });
  composerInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  });

  root.append(messageList, errorBanner, attachmentTray, composer);
  container.replaceChildren(root);

  // One image / video element each, kept across re-renders; videos poll
  // their status in the thread they were first shown in.
  const media = createEmbedMediaRenderer({
    getVideoStatus: (jobId, threadId) => controller.getVideoStatus(jobId, threadId),
    scope: () => controller.getState().activeThreadId,
  });

  const voice = options.voice === false ? null : createEmbedVoiceController(controller, {
    reportError: options.onError ?? defaultVoiceErrorReporter,
    onTranscript(text) {
      if (options.voiceAutoSend && !controller.getState().isStreaming) {
        const hostContext = readHostContext(options.getHostContext);
        void controller.sendMessage(text, hostContext ? { hostContext } : undefined);
        return;
      }
      const current = composerInput.value.trimEnd();
      composerInput.value = current ? `${current} ${text}` : text;
      composerInput.focus();
    },
  });
  const voiceUi = voice
    ? mountEmbedVoiceUi({ voice, chat: controller, composer, before: sendButton, statusParent: root })
    : null;

  // Voice mode (CHIPPD-4173): the live voice view replaces the message list
  // and composer while it is on; Exit voice mode brings the text chat back.
  const reportError = options.onError ?? defaultVoiceErrorReporter;
  const live = options.voice === false || options.liveVoice === false ? null : createEmbedLiveVoiceController(
    controller,
    {
      onBeforeStart() {
        voice?.stopSpeaking();
        voice?.cancelRecording();
      },
    },
    browserLiveVoiceEnvironment({
      reportError,
      ...(options.loadLiveKit ? { loadLiveKit: async () => (await options.loadLiveKit!()) as LiveKitModuleLike } : {}),
    }),
  );
  const liveUi = live
    ? mountEmbedLiveVoiceUi({ live, root, composer, before: sendButton, viewBefore: messageList })
    : null;

  let lastScrolledState: EmbedControllerState | null = null;
  function render(): void {
    const state = controller.getState();
    media.beginRender();

    const { rows, bannerError } = buildPanelRows(state);
    messageList.replaceChildren(
      ...rows.map((row) => {
        if (row.kind === "confirmation") {
          return renderConfirmationCard(row.card, (approved) => {
            void controller.answerConfirmation(row.card.confirmationId, approved);
          });
        }
        if (row.kind === "inline-error") {
          return renderInlineError(row, () => {
            void controller.retry();
          });
        }
        const bubble = renderMessageBubble(row.message, media);
        voiceUi?.decorateBubble(row.message, bubble);
        return bubble;
      }),
    );
    // Only a chat change scrolls to the newest message; a voice change (play,
    // record) redraws in place so pressing play on an older reply keeps it in view.
    if (state !== lastScrolledState) messageList.scrollTop = messageList.scrollHeight;
    lastScrolledState = state;

    if (bannerError) {
      errorBanner.replaceChildren(
        document.createTextNode(bannerError),
        retryButton,
      );
      errorBanner.style.display = "block";
    } else {
      errorBanner.style.display = "none";
    }

    const pending = state.pendingAttachments ?? [];
    const showAttach = attachmentsEnabled && state.fileUploads?.enabled === true;
    attachButton.style.display = showAttach ? "inline-flex" : "none";
    if (showAttach && state.fileUploads) attachInput.accept = state.fileUploads.accept;
    attachmentTray.replaceChildren(
      ...pending.map((a) =>
        renderPendingAttachment(a, () => {
          controller.removeAttachment(a.localId);
        })
      ),
    );
    attachmentTray.style.display = pending.length > 0 ? "flex" : "none";

    sendButton.disabled = state.isStreaming || pending.some((a) => a.status === "uploading");
    cancelButton.style.display = state.isStreaming ? "inline-block" : "none";
    voiceUi?.render();

    // While voice mode is on, the voice view stands in for the text chat.
    const voiceMode = liveUi?.isActive() ?? false;
    messageList.style.display = voiceMode ? "none" : "block";
    composer.style.display = voiceMode ? "none" : "flex";
    if (voiceMode) {
      errorBanner.style.display = "none";
      attachmentTray.style.display = "none";
    }
    liveUi?.render();
  }

  render();
  const unsubscribe = controller.subscribe(render);
  const unsubscribeVoice = voice?.subscribe(render);
  const unsubscribeLive = live?.subscribe(render);

  if (options.autoLoadHistory !== false) {
    void controller.loadHistory();
  }
  // One probe serves both the attach button and the voice buttons.
  if (attachmentsEnabled || voice || live) {
    void controller.loadCapabilities();
  }

  return {
    destroy(): void {
      unsubscribe();
      media.destroy();
      unsubscribeVoice?.();
      voice?.destroy();
      voiceUi?.destroy();
      unsubscribeLive?.();
      live?.destroy();
      liveUi?.destroy();
      container.replaceChildren();
    },
  };
}
