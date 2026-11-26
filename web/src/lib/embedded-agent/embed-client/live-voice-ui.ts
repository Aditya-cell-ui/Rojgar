/// <reference lib="dom" />
/**
 * Voice mode view for the embed panel (panel.ts): the "Voice mode" button in
 * the composer, and, while voice mode is on, an animated voice view with
 * Mute, Transcript and Exit voice mode in place of the message list. State
 * lives in live-voice.ts; this file only draws it. Plain DOM, no iframe,
 * styled through the same `--chipp-embed-*` variables as the panel.
 */
import { el } from "./dom-utils.ts";
import type { EmbedLiveVoiceController, EmbedLiveVoiceState } from "./live-voice.ts";

const SVG_NS = "http://www.w3.org/2000/svg";

const ICONS: Record<"wave" | "mic" | "mic-off" | "transcript" | "exit", string[]> = {
  wave: ["M4 10v4", "M8 6v12", "M12 3v18", "M16 7v10", "M20 10v4"],
  mic: ["M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3z", "M19 11a7 7 0 0 1-14 0", "M12 18v3"],
  "mic-off": ["M9 9v3a3 3 0 0 0 5.1 2.1", "M15 9.3V6a3 3 0 0 0-5.7-1.3", "M19 11a7 7 0 0 1-11.9 5", "M12 18v3", "M3 3l18 18"],
  transcript: ["M5 6h14", "M5 10h14", "M5 14h9", "M5 18h6"],
  exit: ["M18 6 6 18", "M6 6l12 12"],
};

function icon(name: keyof typeof ICONS): SVGSVGElement {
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
  for (const d of ICONS[name]) {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", d);
    svg.append(path);
  }
  return svg;
}

function controlButton(testId: string, label: string, iconName: keyof typeof ICONS): HTMLButtonElement {
  const button = el("button", "chipp-embed-live__control");
  button.type = "button";
  button.setAttribute("data-testid", testId);
  button.style.display = "inline-flex";
  button.style.alignItems = "center";
  button.style.gap = "0.375rem";
  button.style.padding = "0.5rem 0.875rem";
  button.style.background = "transparent";
  button.style.color = "inherit";
  button.style.font = "inherit";
  button.style.fontSize = "0.875em";
  button.style.border = "1px solid var(--chipp-embed-border-color, var(--border, #e5e7eb))";
  button.style.borderRadius = "999px";
  button.style.cursor = "pointer";
  setButtonContent(button, label, iconName);
  return button;
}

function setButtonContent(button: HTMLButtonElement, label: string, iconName: keyof typeof ICONS): void {
  button.replaceChildren(icon(iconName), el("span", "chipp-embed-live__control-label", [label]));
  button.setAttribute("aria-label", label);
  button.title = label;
}

/** The status line under the orb. Exported for tests. */
export function liveStatusText(state: EmbedLiveVoiceState): string {
  if (state.status === "connecting") return "Connecting...";
  if (state.status === "ending") return "Ending voice mode...";
  if (state.status !== "live") return "";
  if (!state.agentJoined) return "Waiting for the agent to join...";
  if (state.micMuted) return "Your microphone is muted.";
  switch (state.agentState) {
    case "speaking":
      return "Speaking. Talk any time to interrupt.";
    case "thinking":
      return "Thinking...";
    case "initializing":
      return "Getting ready...";
    default:
      return "Listening...";
  }
}

/** The CSS for the orb animation, scoped to the panel by class names. */
const LIVE_STYLE = `
.chipp-embed-live__orb {
  width: 7rem; height: 7rem; border-radius: 999px;
  background: radial-gradient(circle at 35% 30%,
    color-mix(in srgb, var(--chipp-embed-accent-color, #4f46e5) 35%, #ffffff),
    var(--chipp-embed-accent-color, #4f46e5));
  box-shadow: 0 0 0 0 color-mix(in srgb, var(--chipp-embed-accent-color, #4f46e5) 45%, transparent);
  animation: chipp-embed-live-breathe 3.2s ease-in-out infinite;
  transition: transform 0.3s ease;
}
.chipp-embed-live__orb[data-agent-state="speaking"] { animation: chipp-embed-live-speak 0.9s ease-in-out infinite; }
.chipp-embed-live__orb[data-agent-state="thinking"] { animation: chipp-embed-live-think 1.6s linear infinite; }
.chipp-embed-live__orb[data-status="connecting"] { opacity: 0.6; }
.chipp-embed-live__orb[data-muted="true"] { filter: grayscale(0.7); }
@keyframes chipp-embed-live-breathe {
  0%, 100% { transform: scale(0.94); box-shadow: 0 0 0 0 color-mix(in srgb, var(--chipp-embed-accent-color, #4f46e5) 35%, transparent); }
  50% { transform: scale(1); box-shadow: 0 0 0 1.25rem transparent; }
}
@keyframes chipp-embed-live-speak {
  0%, 100% { transform: scale(0.96); }
  30% { transform: scale(1.08); }
  60% { transform: scale(1.0); }
}
@keyframes chipp-embed-live-think {
  0% { transform: scale(0.95) rotate(0deg); }
  50% { transform: scale(1.0) rotate(180deg); }
  100% { transform: scale(0.95) rotate(360deg); }
}
@media (prefers-reduced-motion: reduce) {
  .chipp-embed-live__orb, .chipp-embed-live__orb[data-agent-state] { animation: none; }
}
`;

export interface EmbedLiveVoiceUi {
  /** True while the voice view replaces the text chat. */
  isActive(): boolean;
  render(): void;
  destroy(): void;
}

export function mountEmbedLiveVoiceUi(input: {
  live: EmbedLiveVoiceController;
  /** The panel's root; the voice view and its styles go inside it. */
  root: HTMLElement;
  composer: HTMLElement;
  /** The voice mode button goes in front of this element (the send button). */
  before: HTMLElement;
  /** Where the voice view goes: in front of this element (the message list). */
  viewBefore: HTMLElement;
}): EmbedLiveVoiceUi {
  const { live, root, composer, before, viewBefore } = input;

  const style = el("style", "chipp-embed-live__style");
  style.textContent = LIVE_STYLE;
  root.prepend(style);

  const startButton = el("button", "chipp-embed-panel__voice-mode");
  startButton.type = "button";
  startButton.setAttribute("data-testid", "chipp-embed-voice-live-start");
  startButton.setAttribute("aria-label", "Start voice mode");
  startButton.title = "Start voice mode";
  startButton.style.display = "none";
  startButton.style.alignItems = "center";
  startButton.style.justifyContent = "center";
  startButton.style.marginLeft = "0.5rem";
  startButton.style.padding = "0 0.6rem";
  startButton.style.background = "transparent";
  startButton.style.color = "inherit";
  startButton.style.border = "1px solid var(--chipp-embed-border-color, var(--border, #e5e7eb))";
  startButton.style.borderRadius = "var(--chipp-embed-radius, var(--radius, 0.5rem))";
  startButton.style.cursor = "pointer";
  startButton.append(icon("wave"));
  startButton.addEventListener("click", () => {
    void live.start();
  });
  composer.insertBefore(startButton, before);

  const error = el("div", "chipp-embed-live__error");
  error.setAttribute("data-testid", "chipp-embed-voice-live-error");
  error.setAttribute("role", "alert");
  error.style.display = "none";
  error.style.fontSize = "0.8125em";
  error.style.padding = "0.25rem 0.75rem 0";
  error.style.color = "var(--chipp-embed-error-color, #dc2626)";
  const errorText = el("span", "chipp-embed-live__error-text");
  const dismiss = el("button", "chipp-embed-live__error-dismiss", ["Dismiss"]);
  dismiss.type = "button";
  dismiss.setAttribute("data-testid", "chipp-embed-voice-live-error-dismiss");
  dismiss.style.marginLeft = "0.5rem";
  dismiss.style.background = "transparent";
  dismiss.style.border = "none";
  dismiss.style.color = "inherit";
  dismiss.style.textDecoration = "underline";
  dismiss.style.cursor = "pointer";
  dismiss.style.font = "inherit";
  dismiss.addEventListener("click", () => live.clearError());
  error.append(errorText, dismiss);
  root.insertBefore(error, composer);

  // The voice view.
  const view = el("div", "chipp-embed-live");
  view.setAttribute("data-testid", "chipp-embed-voice-live-view");
  view.setAttribute("aria-label", "Voice mode");
  view.style.display = "none";
  view.style.flex = "1";
  view.style.flexDirection = "column";
  view.style.alignItems = "center";
  view.style.justifyContent = "center";
  view.style.gap = "1rem";
  view.style.padding = "1.25rem 0.75rem";
  view.style.minHeight = "0";

  const orb = el("div", "chipp-embed-live__orb");
  orb.setAttribute("data-testid", "chipp-embed-voice-live-orb");
  orb.setAttribute("aria-hidden", "true");

  const status = el("div", "chipp-embed-live__status");
  status.setAttribute("data-testid", "chipp-embed-voice-live-status");
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  status.style.fontSize = "0.875em";
  status.style.opacity = "0.8";
  status.style.textAlign = "center";

  const transcriptList = el("div", "chipp-embed-live__transcript");
  transcriptList.setAttribute("data-testid", "chipp-embed-voice-live-transcript-list");
  transcriptList.style.display = "none";
  transcriptList.style.alignSelf = "stretch";
  transcriptList.style.flex = "1";
  transcriptList.style.minHeight = "4rem";
  transcriptList.style.overflowY = "auto";
  transcriptList.style.fontSize = "0.875em";
  transcriptList.style.border = "1px solid var(--chipp-embed-border-color, var(--border, #e5e7eb))";
  transcriptList.style.borderRadius = "var(--chipp-embed-radius, var(--radius, 0.5rem))";
  transcriptList.style.padding = "0.5rem 0.75rem";

  const muteButton = controlButton("chipp-embed-voice-live-mute", "Mute", "mic");
  muteButton.addEventListener("click", () => {
    void live.setMuted(!live.getState().micMuted);
  });
  const transcriptButton = controlButton("chipp-embed-voice-live-transcript", "Transcript", "transcript");
  transcriptButton.addEventListener("click", () => live.toggleTranscript());
  const exitButton = controlButton("chipp-embed-voice-live-exit", "Exit voice mode", "exit");
  exitButton.addEventListener("click", () => {
    void live.stop();
  });

  const controls = el("div", "chipp-embed-live__controls", [muteButton, transcriptButton, exitButton]);
  controls.style.display = "flex";
  controls.style.flexWrap = "wrap";
  controls.style.justifyContent = "center";
  controls.style.gap = "0.5rem";

  view.append(orb, status, transcriptList, controls);
  root.insertBefore(view, viewBefore);

  let lastTranscriptKey = "";
  let lastMuted: boolean | null = null;

  function renderTranscript(state: EmbedLiveVoiceState): void {
    const key = state.transcript.map((e) => `${e.id}:${e.text.length}:${e.final}`).join("|");
    if (key === lastTranscriptKey) return;
    lastTranscriptKey = key;
    if (state.transcript.length === 0) {
      const empty = el("div", "chipp-embed-live__transcript-empty", ["The conversation shows here as you talk."]);
      empty.style.opacity = "0.6";
      transcriptList.replaceChildren(empty);
      return;
    }
    transcriptList.replaceChildren(
      ...state.transcript.map((entry) => {
        const who = el("span", "chipp-embed-live__speaker", [entry.speaker === "user" ? "You: " : "Agent: "]);
        who.style.fontWeight = "600";
        const line = el("div", `chipp-embed-live__line chipp-embed-live__line--${entry.speaker}`, [who, entry.text]);
        line.setAttribute("data-testid", `chipp-embed-voice-live-line-${entry.speaker}`);
        line.style.margin = "0 0 0.375rem";
        line.style.whiteSpace = "pre-wrap";
        line.style.opacity = entry.final ? "1" : "0.75";
        return line;
      }),
    );
    transcriptList.scrollTop = transcriptList.scrollHeight;
  }

  function isActive(): boolean {
    return live.getState().status !== "idle";
  }

  function render(): void {
    const s = live.getState();
    const active = s.status !== "idle";

    startButton.style.display = s.available && !active ? "inline-flex" : "none";

    view.style.display = active ? "flex" : "none";
    if (active) {
      orb.setAttribute("data-status", s.status);
      orb.setAttribute("data-agent-state", s.agentState ?? "listening");
      orb.setAttribute("data-muted", s.micMuted ? "true" : "false");
      status.textContent = liveStatusText(s);
      muteButton.disabled = s.status !== "live";
      if (lastMuted !== s.micMuted) {
        setButtonContent(muteButton, s.micMuted ? "Unmute" : "Mute", s.micMuted ? "mic-off" : "mic");
        lastMuted = s.micMuted;
      }
      muteButton.setAttribute("aria-pressed", s.micMuted ? "true" : "false");
      transcriptButton.setAttribute("aria-pressed", s.showTranscript ? "true" : "false");
      transcriptButton.setAttribute("aria-expanded", s.showTranscript ? "true" : "false");
      transcriptList.style.display = s.showTranscript ? "block" : "none";
      if (s.showTranscript) renderTranscript(s);
    }

    errorText.textContent = s.error ?? "";
    error.style.display = s.error ? "block" : "none";
  }

  return {
    isActive,
    render,
    destroy() {
      startButton.remove();
      error.remove();
      view.remove();
      style.remove();
    },
  };
}
