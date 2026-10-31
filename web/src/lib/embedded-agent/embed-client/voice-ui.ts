/// <reference lib="dom" />
/**
 * Voice buttons for the embed panel (panel.ts): a mic in the composer, a
 * read-aloud toggle next to it, and a play button under each finished reply.
 * State lives in voice.ts; this file only draws it. Plain DOM, no iframe,
 * styled through the same `--chipp-embed-*` variables as the panel.
 */
import type { EmbedChatController } from "./controller.ts";
import type { EmbedMessage } from "./types.ts";
import { el } from "./dom-utils.ts";
import type { EmbedVoiceController, EmbedVoiceState } from "./voice.ts";

const SVG_NS = "http://www.w3.org/2000/svg";

type IconName = "mic" | "stop" | "play" | "speaker" | "speaker-off" | "spinner";

const ICON_PATHS: Record<IconName, string[]> = {
  mic: [
    "M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3z",
    "M19 11a7 7 0 0 1-14 0",
    "M12 18v3",
  ],
  stop: ["M7 7h10v10H7z"],
  play: ["M8 5v14l11-7z"],
  speaker: ["M11 5 6 9H3v6h3l5 4z", "M15.5 8.5a5 5 0 0 1 0 7", "M18.5 5.5a9 9 0 0 1 0 13"],
  "speaker-off": ["M11 5 6 9H3v6h3l5 4z", "M22 9l-6 6", "M16 9l6 6"],
  spinner: ["M12 3a9 9 0 1 0 9 9"],
};

function icon(name: IconName): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", "18");
  svg.setAttribute("height", "18");
  svg.setAttribute("fill", name === "play" || name === "stop" ? "currentColor" : "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "2");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  for (const d of ICON_PATHS[name]) {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", d);
    svg.append(path);
  }
  return svg;
}

function iconButton(className: string, testId: string): HTMLButtonElement {
  const button = el("button", className);
  button.type = "button";
  button.setAttribute("data-testid", testId);
  button.style.display = "inline-flex";
  button.style.alignItems = "center";
  button.style.justifyContent = "center";
  button.style.background = "transparent";
  button.style.color = "inherit";
  button.style.border = "1px solid var(--chipp-embed-border-color, var(--border, #e5e7eb))";
  button.style.borderRadius = "var(--chipp-embed-radius, var(--radius, 0.5rem))";
  button.style.cursor = "pointer";
  return button;
}

/** The label and icon the mic button shows for a recording state. Exported for tests. */
export function micButtonView(state: EmbedVoiceState): { icon: IconName; label: string; busy: boolean } {
  switch (state.recording) {
    case "starting":
      return { icon: "spinner", label: "Starting microphone", busy: true };
    case "recording":
      return { icon: "stop", label: "Stop recording", busy: false };
    case "transcribing":
      return { icon: "spinner", label: "Transcribing", busy: true };
    default:
      return { icon: "mic", label: "Record a voice message", busy: false };
  }
}

/** Whether a reply gets a play button. Exported for tests. */
export function canSpeakMessage(message: EmbedMessage, state: EmbedVoiceState): boolean {
  return !!state.features?.output && message.role === "assistant" && message.status === "complete" &&
    message.text.trim().length > 0;
}

export interface EmbedVoiceUi {
  /** Adds the play button to a rendered assistant bubble. */
  decorateBubble(message: EmbedMessage, bubble: HTMLElement): void;
  /** Redraws the composer controls. Call on every voice or chat state change. */
  render(): void;
  destroy(): void;
}

export function mountEmbedVoiceUi(input: {
  voice: EmbedVoiceController;
  chat: EmbedChatController;
  composer: HTMLElement;
  /** The voice controls go in front of this element (the send button). */
  before: HTMLElement;
  /** Where the status line goes: inserted just above the composer. */
  statusParent: HTMLElement;
}): EmbedVoiceUi {
  const { voice, chat, composer, before, statusParent } = input;

  const micButton = iconButton("chipp-embed-panel__mic", "chipp-embed-voice-mic");
  micButton.style.marginLeft = "0.5rem";
  micButton.style.padding = "0 0.6rem";
  micButton.style.display = "none";
  micButton.addEventListener("click", () => {
    const s = voice.getState();
    if (s.recording === "recording") void voice.stopRecording();
    else if (s.recording === "idle") void voice.startRecording();
  });

  const autoSpeakButton = iconButton("chipp-embed-panel__auto-speak", "chipp-embed-voice-autospeak");
  autoSpeakButton.style.marginLeft = "0.5rem";
  autoSpeakButton.style.padding = "0 0.6rem";
  autoSpeakButton.style.display = "none";
  autoSpeakButton.addEventListener("click", () => {
    voice.setAutoSpeak(!voice.getState().autoSpeak);
  });

  composer.insertBefore(autoSpeakButton, before);
  composer.insertBefore(micButton, autoSpeakButton);

  const status = el("div", "chipp-embed-panel__voice-status");
  status.setAttribute("data-testid", "chipp-embed-voice-status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  status.style.fontSize = "0.8125em";
  status.style.padding = "0.25rem 0.75rem 0";
  status.style.display = "none";
  statusParent.insertBefore(status, composer);

  let lastMic = "";
  let lastSpeaker = "";

  function render(): void {
    const s = voice.getState();
    const chatState = chat.getState();

    const showMic = !!s.features?.input;
    micButton.style.display = showMic ? "inline-flex" : "none";
    if (showMic) {
      const view = micButtonView(s);
      const key = `${view.icon}|${view.label}`;
      if (key !== lastMic) {
        micButton.replaceChildren(icon(view.icon));
        micButton.setAttribute("aria-label", view.label);
        micButton.title = view.label;
        lastMic = key;
      }
      micButton.setAttribute("aria-pressed", s.recording === "recording" ? "true" : "false");
      micButton.disabled = view.busy || (chatState.isStreaming && s.recording === "idle");
      micButton.style.color = s.recording === "recording" ? "var(--chipp-embed-error-color, #dc2626)" : "inherit";
    }

    const showSpeaker = !!s.features?.output;
    autoSpeakButton.style.display = showSpeaker ? "inline-flex" : "none";
    if (showSpeaker) {
      const label = s.autoSpeak ? "Stop reading replies aloud" : "Read replies aloud";
      const key = `${s.autoSpeak}`;
      if (key !== lastSpeaker) {
        autoSpeakButton.replaceChildren(icon(s.autoSpeak ? "speaker" : "speaker-off"));
        autoSpeakButton.setAttribute("aria-label", label);
        autoSpeakButton.title = label;
        lastSpeaker = key;
      }
      autoSpeakButton.setAttribute("aria-pressed", s.autoSpeak ? "true" : "false");
    }

    let text = "";
    let isError = false;
    if (s.error) {
      text = s.error;
      isError = true;
    } else if (s.recording === "recording") {
      text = "Listening... press the mic again to finish.";
    } else if (s.recording === "transcribing") {
      text = "Transcribing...";
    }
    status.textContent = text;
    status.style.display = text ? "block" : "none";
    status.style.color = isError ? "var(--chipp-embed-error-color, #dc2626)" : "inherit";
    status.style.opacity = isError ? "1" : "0.75";
  }

  return {
    decorateBubble(message, bubble) {
      const s = voice.getState();
      if (!canSpeakMessage(message, s)) return;
      const active = s.speakingMessageId === message.clientMessageId;
      const loading = active && s.speechLoading;
      const button = iconButton("chipp-embed-panel__play", "chipp-embed-voice-play");
      button.style.marginTop = "0.25rem";
      button.style.padding = "0.125rem 0.4rem";
      button.style.border = "none";
      button.style.opacity = "0.7";
      const label = loading ? "Loading audio" : active ? "Stop reading" : "Read aloud";
      button.setAttribute("aria-label", label);
      button.title = label;
      button.disabled = loading;
      button.append(icon(loading ? "spinner" : active ? "stop" : "play"));
      button.addEventListener("click", () => {
        void voice.toggleSpeak(message);
      });
      const row = el("div", "chipp-embed-panel__message-actions", [button]);
      bubble.append(row);
    },
    render,
    destroy() {
      micButton.remove();
      autoSpeakButton.remove();
      status.remove();
    },
  };
}
