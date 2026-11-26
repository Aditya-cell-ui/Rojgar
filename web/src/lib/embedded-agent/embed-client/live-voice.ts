/// <reference lib="dom" />
/**
 * Voice mode for the embed panel: a live, two-way voice conversation with
 * the agent, in the agent's own selected voice (CHIPPD-4173).
 *
 * This file builds no voice engine. `POST /api/v1/embed/voice/session`
 * (src/api/routes/embed/voice-session.ts) creates a LiveKit room and sends
 * Chipp's voice agent into it with the agent's saved voice (a selected
 * ElevenLabs voice included), knowledge, tools, billing and the chat
 * thread. This controller only joins that room with the LiveKit web client:
 * it publishes the microphone and plays the agent's audio. Barge-in (the
 * person talks over the agent and the agent stops) is the voice agent's own
 * turn detection, so the microphone simply stays on while the agent speaks.
 *
 * Credentials: the browser holds only the scoped embed token (for the
 * session call) and the LiveKit room token the runtime returns. No provider
 * key, and no permanent Chipp credential, ever reaches this file.
 *
 * The thread: the session continues the panel's open thread (or the runtime
 * starts one). The voice agent saves both sides of the conversation on that
 * thread, so when voice mode ends the panel reloads it and the transcript is
 * in the text chat.
 *
 * Everything that touches the browser or LiveKit is injected
 * (`EmbedLiveVoiceEnvironment`) so the logic runs under `deno test`.
 */
import type { EmbedChatController } from "./controller.ts";
import { describeMicError, describeVoiceRequestError } from "./voice.ts";
import type {
  EmbedLiveVoiceSession,
  EmbedLiveVoiceTransport,
  EmbedTransport,
  EmbedVoiceErrorContext,
  EmbedVoiceErrorReporter,
} from "./types.ts";

/**
 * The LiveKit web client the default loader imports, pinned to one exact
 * version (a self-contained ES module, no further imports). A host app that
 * installs `livekit-client` itself passes `loadLiveKit: () => import("livekit-client")`.
 */
export const LIVEKIT_CLIENT_ESM_URL = "https://cdn.jsdelivr.net/npm/livekit-client@2.17.3/dist/livekit-client.esm.mjs";

// ---------------------------------------------------------------------------
// LiveKit seam: the slice of livekit-client this file uses
// ---------------------------------------------------------------------------

export interface LiveKitTrackLike {
  kind: string;
  attach(): HTMLMediaElement;
  detach(): HTMLMediaElement[];
}

export interface LiveKitParticipantLike {
  identity: string;
  attributes?: Record<string, string>;
}

export interface LiveKitTextStreamReaderLike extends AsyncIterable<string> {
  info?: { id?: string; attributes?: Record<string, string> };
}

export interface LiveKitRoomLike {
  on(event: string, handler: (...args: unknown[]) => void): unknown;
  connect(url: string, token: string): Promise<void>;
  disconnect(): Promise<void> | void;
  localParticipant: {
    identity?: string;
    setMicrophoneEnabled(enabled: boolean): Promise<unknown>;
  };
  remoteParticipants: Map<string, LiveKitParticipantLike>;
  registerTextStreamHandler?(
    topic: string,
    handler: (reader: LiveKitTextStreamReaderLike, participant: { identity: string }) => void,
  ): void;
}

export interface LiveKitModuleLike {
  Room: new (options?: Record<string, unknown>) => LiveKitRoomLike;
  RoomEvent: Record<string, string>;
  Track: { Kind: { Audio: string } };
}

/** The LiveKit web client could not be loaded (blocked network, stale cache). */
export class LiveKitLoadError extends Error {
  readonly expected = true;
  constructor(message = "Voice mode could not load. Check your connection and try again, or keep typing.") {
    super(message);
    this.name = "LiveKitLoadError";
  }
}

/** Checks the loaded module before anything uses it. */
export function assertLiveKitModule(mod: unknown): LiveKitModuleLike {
  const m = mod as Partial<LiveKitModuleLike> | null | undefined;
  if (!m || typeof m.Room !== "function" || !m.RoomEvent || !m.Track?.Kind?.Audio) {
    throw new LiveKitLoadError();
  }
  return m as LiveKitModuleLike;
}

export async function defaultLoadLiveKit(): Promise<LiveKitModuleLike> {
  let mod: unknown;
  try {
    mod = await import(/* @vite-ignore */ LIVEKIT_CLIENT_ESM_URL);
  } catch {
    throw new LiveKitLoadError();
  }
  return assertLiveKitModule(mod);
}

// ---------------------------------------------------------------------------
// Environment
// ---------------------------------------------------------------------------

/**
 * Reports an unexpected failure loudly when the host gave no reporter: the
 * standard `reportError` (an `error` event on window, which the host app's
 * client error shipper picks up), else an uncaught throw on the next tick.
 */
export function defaultVoiceErrorReporter(error: unknown, context: EmbedVoiceErrorContext): void {
  const err = error instanceof Error ? error : new Error(String(error));
  const tagged = new Error(`[chipp-embed ${context.feature}:${context.stage}${context.code ? `:${context.code}` : ""}] ${err.message}`);
  tagged.stack = err.stack;
  const g = globalThis as { reportError?: (e: unknown) => void };
  if (typeof g.reportError === "function") {
    g.reportError(tagged);
    return;
  }
  setTimeout(() => {
    throw tagged;
  }, 0);
}

export interface EmbedLiveVoiceEnvironment {
  loadLiveKit(): Promise<LiveKitModuleLike>;
  /** Plays a remote audio track; returns a function that stops and removes it. */
  attachRemoteAudio(track: LiveKitTrackLike): () => void;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
  reportError: EmbedVoiceErrorReporter;
}

export function browserLiveVoiceEnvironment(
  overrides: Partial<EmbedLiveVoiceEnvironment> = {},
): EmbedLiveVoiceEnvironment {
  return {
    loadLiveKit: defaultLoadLiveKit,
    attachRemoteAudio(track) {
      const element = track.attach();
      element.style.display = "none";
      element.setAttribute("data-testid", "chipp-embed-voice-live-audio");
      document.body.appendChild(element);
      return () => {
        try {
          track.detach();
        } catch {
          // Already detached.
        }
        element.remove();
      };
    },
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (h) => clearTimeout(h as number),
    reportError: defaultVoiceErrorReporter,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

export type EmbedLiveVoiceStatus = "idle" | "connecting" | "live" | "ending";

/** The voice agent's own state (`lk.agent.state`), for the animation. */
export type EmbedLiveAgentState = "initializing" | "listening" | "thinking" | "speaking";

/** Why voice mode could not start or stopped, for the panel and for tests. */
export type EmbedLiveVoiceErrorCode =
  | "voice_disabled"
  | "voice_not_in_plan"
  | "voice_unavailable"
  | "credits_exhausted"
  | "rate_limited"
  | "thread_not_found"
  | "session_failed"
  | "livekit_load_failed"
  | "connect_failed"
  | "mic_denied"
  | "mic_unavailable"
  | "disconnected";

export interface EmbedLiveTranscriptEntry {
  id: string;
  speaker: "user" | "agent";
  text: string;
  final: boolean;
}

export interface EmbedLiveVoiceState {
  /** The runtime offers voice mode and the transport can start it. */
  available: boolean;
  status: EmbedLiveVoiceStatus;
  agentJoined: boolean;
  agentState: EmbedLiveAgentState | null;
  micMuted: boolean;
  transcript: EmbedLiveTranscriptEntry[];
  showTranscript: boolean;
  /** A short sentence for the person, or null. Text chat keeps working. */
  error: string | null;
  errorCode: EmbedLiveVoiceErrorCode | null;
  /** The thread this voice conversation writes to, once known. */
  chatSessionId: string | null;
}

export interface EmbedLiveVoiceController {
  getState(): EmbedLiveVoiceState;
  subscribe(listener: (state: EmbedLiveVoiceState) => void): () => void;
  /** Enters voice mode. Resolves once it is live, or failed with `error` set. */
  start(): Promise<void>;
  /** Leaves voice mode and reloads the thread so the transcript shows in the text chat. */
  stop(): Promise<void>;
  setMuted(muted: boolean): Promise<void>;
  toggleTranscript(): void;
  clearError(): void;
  destroy(): void;
}

export interface EmbedLiveVoiceControllerOptions {
  /** Called just before voice mode starts (the panel stops read-aloud and the mic recorder). */
  onBeforeStart?: () => void;
}

/** Most transcript lines kept in memory; the thread keeps the whole record. */
const MAX_TRANSCRIPT_ENTRIES = 200;
const MAX_TRANSCRIPT_ENTRY_CHARS = 8000;
/** The agent saves the last turn just after the call ends: look again once. */
export const LIVE_VOICE_HISTORY_RECHECK_MS = 2500;

const KNOWN_SERVER_CODES = new Set<EmbedLiveVoiceErrorCode>([
  "voice_disabled",
  "voice_not_in_plan",
  "voice_unavailable",
  "credits_exhausted",
  "rate_limited",
  "thread_not_found",
  "session_failed",
]);

/** Default sentences when the runtime sent no message of its own. */
const FALLBACK_MESSAGES: Record<EmbedLiveVoiceErrorCode, string> = {
  voice_disabled: "Voice mode is not turned on for this agent. You can keep typing.",
  voice_not_in_plan: "Voice mode is not available on this agent's plan. You can keep typing.",
  voice_unavailable: "Voice mode is not available right now. You can keep typing.",
  credits_exhausted: "Voice mode is unavailable right now. You can keep typing.",
  rate_limited: "Too many voice sessions. Please wait a moment, or keep typing.",
  thread_not_found: "This conversation could not be continued by voice. Start a new one, or keep typing.",
  session_failed: "Could not start voice mode. Please try again, or keep typing.",
  livekit_load_failed: "Voice mode could not load. Check your connection and try again, or keep typing.",
  connect_failed: "Could not connect to voice mode. Please try again, or keep typing.",
  mic_denied: "Microphone access is blocked. Allow the microphone for this site to talk, or keep typing.",
  mic_unavailable: "Could not start the microphone. You can keep typing.",
  disconnected: "Voice mode ended because the connection dropped. You can keep typing.",
};

function hasLiveVoiceTransport(t: EmbedTransport | undefined): t is EmbedTransport & EmbedLiveVoiceTransport {
  return !!t && typeof (t as Partial<EmbedLiveVoiceTransport>).createLiveVoiceSession === "function";
}

/** The runtime's `{ error: { code } }`, or the HTTP status mapped to a code. */
export function liveVoiceErrorCode(err: unknown): EmbedLiveVoiceErrorCode {
  const detail = (err as { detail?: unknown } | null)?.detail;
  if (typeof detail === "string" && detail) {
    try {
      const code = (JSON.parse(detail) as { error?: { code?: unknown } })?.error?.code;
      if (typeof code === "string" && KNOWN_SERVER_CODES.has(code as EmbedLiveVoiceErrorCode)) {
        return code as EmbedLiveVoiceErrorCode;
      }
    } catch {
      // Not JSON.
    }
  }
  const status = (err as { status?: unknown } | null)?.status;
  if (status === 402) return "credits_exhausted";
  if (status === 429) return "rate_limited";
  if (status === 503) return "voice_unavailable";
  if (status === 404) return "thread_not_found";
  return "session_failed";
}

/** Session failures the person or the agent owner causes: shown, not reported as bugs. */
function isExpectedSessionFailure(code: EmbedLiveVoiceErrorCode): boolean {
  return code !== "session_failed";
}

const AGENT_STATES = new Set<EmbedLiveAgentState>(["initializing", "listening", "thinking", "speaking"]);

/**
 * Voice mode state for one panel. Returns null when the transport cannot
 * start a live session (a custom transport), so the panel shows no button.
 */
export function createEmbedLiveVoiceController(
  chat: EmbedChatController,
  options: EmbedLiveVoiceControllerOptions = {},
  env: EmbedLiveVoiceEnvironment = browserLiveVoiceEnvironment(),
): EmbedLiveVoiceController | null {
  const transport = chat.transport;
  if (!hasLiveVoiceTransport(transport)) return null;
  const live = transport;

  let state: EmbedLiveVoiceState = {
    available: chat.getState().voice?.live === true,
    status: "idle",
    agentJoined: false,
    agentState: null,
    micMuted: false,
    transcript: [],
    showTranscript: false,
    error: null,
    errorCode: null,
    chatSessionId: null,
  };
  const listeners = new Set<(s: EmbedLiveVoiceState) => void>();
  function setState(patch: Partial<EmbedLiveVoiceState>): void {
    state = { ...state, ...patch };
    for (const l of listeners) l(state);
  }

  let room: LiveKitRoomLike | null = null;
  const detachers = new Set<() => void>();
  let maxTimer: unknown = null;
  let recheckTimer: unknown = null;
  /** Bumped by every start and stop, so a slow step of an old attempt does nothing. */
  let attempt = 0;
  let destroyed = false;

  const unsubscribeChat = chat.subscribe((s) => {
    const available = s.voice?.live === true;
    if (available !== state.available) setState({ available });
  });

  function fail(code: EmbedLiveVoiceErrorCode, message?: string): void {
    setState({
      status: "idle",
      agentJoined: false,
      agentState: null,
      error: message ?? FALLBACK_MESSAGES[code],
      errorCode: code,
    });
  }

  function teardownRoom(): void {
    if (maxTimer !== null) env.clearTimeout(maxTimer);
    maxTimer = null;
    for (const detach of detachers) detach();
    detachers.clear();
    const r = room;
    room = null;
    if (r) {
      try {
        Promise.resolve(r.disconnect()).catch(() => {
          // Disconnecting a dropped room can reject; the room is gone either way.
        });
      } catch {
        // Already disconnected.
      }
    }
  }

  /** Reloads the voice thread so the saved transcript shows in the text chat. */
  function refreshThread(threadId: string | null): void {
    if (!threadId || destroyed) return;
    const reload = () => {
      chat.selectThread(threadId).catch((err) => {
        env.reportError(err, { feature: "live-voice", stage: "history_reload" });
      });
    };
    reload();
    if (recheckTimer !== null) env.clearTimeout(recheckTimer);
    recheckTimer = env.setTimeout(() => {
      recheckTimer = null;
      if (!destroyed && state.status === "idle" && chat.getState().activeThreadId === threadId) reload();
    }, LIVE_VOICE_HISTORY_RECHECK_MS);
  }

  function upsertTranscript(entry: EmbedLiveTranscriptEntry): void {
    const index = state.transcript.findIndex((e) => e.id === entry.id);
    const text = entry.text.slice(0, MAX_TRANSCRIPT_ENTRY_CHARS);
    const next = index === -1
      ? [...state.transcript, { ...entry, text }].slice(-MAX_TRANSCRIPT_ENTRIES)
      : state.transcript.map((e, i) => (i === index ? { ...entry, text } : e));
    setState({ transcript: next });
  }

  async function readTranscriptStream(
    reader: LiveKitTextStreamReaderLike,
    speaker: "user" | "agent",
    myAttempt: number,
  ): Promise<void> {
    const attrs = reader.info?.attributes ?? {};
    // The agent SDK sends interim then final streams for each user
    // utterance (same segment id); only the final one is a real line.
    if (speaker === "user" && attrs["lk.transcription_final"] !== "true") return;
    const id = attrs["lk.segment_id"] || reader.info?.id || `${speaker}-${state.transcript.length}`;
    let text = "";
    upsertTranscript({ id, speaker, text, final: false });
    try {
      for await (const chunk of reader) {
        if (myAttempt !== attempt) return;
        text += chunk;
        upsertTranscript({ id, speaker, text, final: false });
      }
    } catch {
      // The stream ends early when the room closes; keep what arrived.
    }
    if (myAttempt === attempt) upsertTranscript({ id, speaker, text, final: true });
  }

  function wireRoom(r: LiveKitRoomLike, lk: LiveKitModuleLike, myAttempt: number): void {
    const ev = lk.RoomEvent;
    const isAgent = (p: LiveKitParticipantLike | undefined) =>
      !!p?.identity && p.identity !== r.localParticipant.identity && !p.identity.startsWith("embed-");
    const readAgentState = (p: LiveKitParticipantLike | undefined) => {
      const v = p?.attributes?.["lk.agent.state"];
      return v && AGENT_STATES.has(v as EmbedLiveAgentState) ? v as EmbedLiveAgentState : null;
    };

    r.on(ev.TrackSubscribed, (track) => {
      const t = track as LiveKitTrackLike;
      if (myAttempt !== attempt || t?.kind !== lk.Track.Kind.Audio) return;
      detachers.add(env.attachRemoteAudio(t));
    });
    r.on(ev.ParticipantConnected, (participant) => {
      const p = participant as LiveKitParticipantLike;
      if (myAttempt !== attempt || !isAgent(p)) return;
      setState({ agentJoined: true, agentState: readAgentState(p) ?? state.agentState });
    });
    r.on(ev.ParticipantAttributesChanged, (changed, participant) => {
      const p = participant as LiveKitParticipantLike;
      const c = changed as Record<string, string> | undefined;
      if (myAttempt !== attempt || !isAgent(p) || !c || !("lk.agent.state" in c)) return;
      const v = c["lk.agent.state"];
      setState({ agentState: AGENT_STATES.has(v as EmbedLiveAgentState) ? v as EmbedLiveAgentState : null });
    });
    r.on(ev.ParticipantDisconnected, (participant) => {
      if (myAttempt !== attempt || !isAgent(participant as LiveKitParticipantLike)) return;
      setState({ agentJoined: false, agentState: null });
    });
    r.on(ev.Disconnected, () => {
      if (myAttempt !== attempt || state.status === "ending") return;
      // The runtime ended the call (session length cap, agent left) or the
      // network dropped. Back to text, with the thread reloaded.
      const threadId = state.chatSessionId;
      attempt++;
      teardownRoom();
      fail("disconnected", state.status === "live" ? undefined : FALLBACK_MESSAGES.connect_failed);
      refreshThread(threadId);
    });
    r.registerTextStreamHandler?.("lk.transcription", (reader, participant) => {
      const speaker = participant?.identity === r.localParticipant.identity || participant?.identity?.startsWith("embed-")
        ? "user"
        : "agent";
      void readTranscriptStream(reader, speaker, myAttempt);
    });
  }

  const api: EmbedLiveVoiceController = {
    getState: () => state,

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    async start() {
      if (destroyed || !state.available || state.status === "connecting" || state.status === "live") return;
      options.onBeforeStart?.();
      const myAttempt = ++attempt;
      setState({
        status: "connecting",
        error: null,
        errorCode: null,
        agentJoined: false,
        agentState: null,
        micMuted: false,
        transcript: [],
      });

      // 1. The room, for THIS thread (or a new one), from the runtime.
      const threadId = chat.getState().activeThreadId ?? undefined;
      let s: EmbedLiveVoiceSession;
      try {
        s = await live.createLiveVoiceSession(threadId ? { threadId } : {});
      } catch (err) {
        if (myAttempt !== attempt) return;
        const code = liveVoiceErrorCode(err);
        if (!isExpectedSessionFailure(code)) {
          env.reportError(err, { feature: "live-voice", stage: "session_token", code });
        }
        fail(code, describeVoiceRequestError(err, FALLBACK_MESSAGES[code]));
        return;
      }
      if (myAttempt !== attempt) return;
      setState({ chatSessionId: s.chatSessionId });

      // 2. The LiveKit web client.
      let lk: LiveKitModuleLike;
      try {
        lk = assertLiveKitModule(await env.loadLiveKit());
      } catch (err) {
        if (myAttempt !== attempt) return;
        env.reportError(err, {
          feature: "live-voice",
          stage: "livekit_load",
          code: "livekit_load_failed",
          correlationId: s.correlationId,
        });
        fail("livekit_load_failed");
        return;
      }
      if (myAttempt !== attempt) return;

      // 3. Join the room.
      const r = new lk.Room({ adaptiveStream: true, dynacast: true });
      room = r;
      wireRoom(r, lk, myAttempt);
      try {
        await r.connect(s.url, s.token);
      } catch (err) {
        if (myAttempt !== attempt) return;
        attempt++;
        teardownRoom();
        env.reportError(err, {
          feature: "live-voice",
          stage: "room_connect",
          code: "connect_failed",
          correlationId: s.correlationId,
        });
        fail("connect_failed");
        return;
      }
      if (myAttempt !== attempt) return;

      // A new thread from the runtime becomes the panel's open thread.
      if (chat.getState().activeThreadId !== s.chatSessionId) {
        chat.selectThread(s.chatSessionId).catch((err) => {
          env.reportError(err, { feature: "live-voice", stage: "thread_select", correlationId: s.correlationId });
        });
      }

      // 4. Publish the microphone. A refusal ends voice mode, never the chat.
      try {
        await r.localParticipant.setMicrophoneEnabled(true);
      } catch (err) {
        if (myAttempt !== attempt) return;
        attempt++;
        teardownRoom();
        const info = describeMicError(err);
        if (info.kind === "failed") {
          env.reportError(err, {
            feature: "live-voice",
            stage: "mic_permission",
            code: "mic_unavailable",
            correlationId: s.correlationId,
          });
        }
        fail(info.kind === "denied" ? "mic_denied" : "mic_unavailable", info.kind === "denied" ? undefined : info.message);
        return;
      }
      if (myAttempt !== attempt) return;

      for (const p of r.remoteParticipants.values()) {
        if (p.identity && !p.identity.startsWith("embed-")) {
          const v = p.attributes?.["lk.agent.state"];
          setState({
            agentJoined: true,
            agentState: v && AGENT_STATES.has(v as EmbedLiveAgentState) ? v as EmbedLiveAgentState : null,
          });
          break;
        }
      }
      setState({ status: "live" });
      maxTimer = env.setTimeout(() => {
        maxTimer = null;
        if (myAttempt === attempt && state.status === "live") void api.stop();
      }, s.maxSessionSeconds * 1000);
    },

    async stop() {
      if (state.status === "idle") return;
      attempt++;
      const threadId = state.chatSessionId;
      setState({ status: "ending" });
      teardownRoom();
      setState({ status: "idle", agentJoined: false, agentState: null, micMuted: false });
      refreshThread(threadId);
    },

    async setMuted(muted) {
      if (!room || state.status !== "live") return;
      try {
        await room.localParticipant.setMicrophoneEnabled(!muted);
        setState({ micMuted: muted });
      } catch (err) {
        const info = describeMicError(err);
        setState({ error: info.message });
      }
    },

    toggleTranscript() {
      setState({ showTranscript: !state.showTranscript });
    },

    clearError() {
      if (state.error) setState({ error: null, errorCode: null });
    },

    destroy() {
      destroyed = true;
      attempt++;
      unsubscribeChat();
      teardownRoom();
      if (recheckTimer !== null) env.clearTimeout(recheckTimer);
      recheckTimer = null;
      listeners.clear();
    },
  };
  return api;
}
