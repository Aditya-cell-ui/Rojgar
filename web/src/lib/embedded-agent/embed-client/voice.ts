/// <reference lib="dom" />
/**
 * Voice for the embed panel: record from the mic, transcribe, and play
 * replies aloud.
 *
 * The embed runs inside the host app's page, so the microphone permission
 * belongs to the host origin. A denied or missing mic never breaks the chat:
 * the panel shows one short sentence and the person can still type.
 *
 * Browser formats: Chrome, Edge and Firefox record `audio/webm;codecs=opus`.
 * Safari (macOS and iOS) records `audio/mp4` (AAC) and has no webm. We ask
 * MediaRecorder for the first type it supports, in that order, and upload
 * the type the recording really has.
 *
 * Everything that touches the browser is injected (`VoiceEnvironment`) so
 * the logic runs under `deno test` without a DOM.
 */
import type { EmbedChatController } from "./controller.ts";
import { stripEmbedCitationMarkers } from "./markdown.ts";
import type {
  EmbedControllerState,
  EmbedMessage,
  EmbedTransport,
  EmbedVoiceErrorReporter,
  EmbedVoiceFeatures,
  EmbedVoiceTransport,
} from "./types.ts";

/** MediaRecorder types to try, best first. */
export const EMBED_RECORDER_MIME_CANDIDATES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4",
  "audio/ogg;codecs=opus",
  "audio/aac",
] as const;

/** Recordings stop on their own at this length (the server's limit). */
export const EMBED_MAX_RECORDING_MS = 120_000;

/** A recording shorter than this is treated as an accidental tap. */
export const EMBED_MIN_RECORDING_MS = 400;

/**
 * First recorder type the browser supports, or "" to let the browser pick
 * its default (older Safari has no `isTypeSupported`).
 */
export function pickRecorderMimeType(
  isTypeSupported: ((type: string) => boolean) | undefined,
): string {
  if (!isTypeSupported) return "";
  for (const type of EMBED_RECORDER_MIME_CANDIDATES) {
    try {
      if (isTypeSupported(type)) return type;
    } catch {
      // A throwing probe means "no" for that type.
    }
  }
  return "";
}

/**
 * The Content-Type to upload. Prefers the blob's own type (what the browser
 * really recorded), then the type we asked for, then a guess by platform:
 * a recorder with no type info is Safari, which records mp4.
 */
export function resolveUploadMimeType(blobType: string, requested: string): string {
  const real = blobType.trim();
  if (real) return real;
  if (requested) return requested;
  return "audio/mp4";
}

export type MicErrorKind = "denied" | "no-device" | "busy" | "insecure" | "unsupported" | "failed";

/** Maps a getUserMedia / MediaRecorder failure to a kind and a sentence for the person. */
export function describeMicError(err: unknown): { kind: MicErrorKind; message: string } {
  const name = (err as { name?: unknown } | null)?.name;
  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
      return {
        kind: "denied",
        message: "Microphone access is blocked. Allow the microphone for this site to talk, or type instead.",
      };
    case "SecurityError":
      return { kind: "insecure", message: "Voice needs a secure (https) page. You can still type." };
    case "NotFoundError":
    case "DevicesNotFoundError":
    case "OverconstrainedError":
      return { kind: "no-device", message: "No microphone was found. You can still type." };
    case "NotReadableError":
    case "TrackStartError":
      return { kind: "busy", message: "The microphone is in use by another app. Try again in a moment." };
    case "NotSupportedError":
      return { kind: "unsupported", message: "This browser cannot record audio. You can still type." };
    default:
      return { kind: "failed", message: "Could not start the microphone. You can still type." };
  }
}

// ---------------------------------------------------------------------------
// Browser seams
// ---------------------------------------------------------------------------

/** The slice of MediaRecorder this module uses. */
export interface RecorderLike {
  readonly mimeType: string;
  state: string;
  ondataavailable: ((event: { data: Blob }) => void) | null;
  onstop: (() => void) | null;
  onerror: ((event: unknown) => void) | null;
  start(timesliceMs?: number): void;
  stop(): void;
}

export interface AudioLike {
  src: string;
  onended: (() => void) | null;
  onerror: (() => void) | null;
  play(): Promise<void>;
  pause(): void;
}

export interface VoiceEnvironment {
  /** null when the page has no mediaDevices (http page, old browser). */
  getUserMedia: ((constraints: { audio: boolean }) => Promise<MediaStream>) | null;
  /** null when MediaRecorder is missing. */
  createRecorder: ((stream: MediaStream, mimeType: string) => RecorderLike) | null;
  isTypeSupported?: (type: string) => boolean;
  createAudio(): AudioLike;
  createObjectUrl(blob: Blob): string;
  revokeObjectUrl(url: string): void;
  now(): number;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
  storage?: { getItem(key: string): string | null; setItem(key: string, value: string): void } | null;
}

/** The real browser environment. Every access is guarded, so a missing API just disables that part. */
export function browserVoiceEnvironment(): VoiceEnvironment {
  const g = globalThis as unknown as {
    navigator?: { mediaDevices?: { getUserMedia?: (c: { audio: boolean }) => Promise<MediaStream> } };
    MediaRecorder?: {
      new (stream: MediaStream, options?: { mimeType?: string }): RecorderLike;
      isTypeSupported?: (type: string) => boolean;
    };
    Audio?: new () => AudioLike;
    URL: typeof URL;
    localStorage?: Storage;
  };
  const media = g.navigator?.mediaDevices;
  const Recorder = g.MediaRecorder;
  let storage: VoiceEnvironment["storage"] = null;
  try {
    storage = g.localStorage ?? null;
  } catch {
    storage = null;
  }
  return {
    getUserMedia: media?.getUserMedia ? (c) => media.getUserMedia!.call(media, c) : null,
    createRecorder: Recorder
      ? (stream, mimeType) => new Recorder(stream, mimeType ? { mimeType } : undefined)
      : null,
    isTypeSupported: Recorder?.isTypeSupported ? (t) => Recorder.isTypeSupported!(t) : undefined,
    createAudio: () => (g.Audio ? new g.Audio() : fallbackAudio()),
    createObjectUrl: (blob) => g.URL.createObjectURL(blob),
    revokeObjectUrl: (url) => g.URL.revokeObjectURL(url),
    now: () => Date.now(),
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (h) => clearTimeout(h as number),
    storage,
  };
}

function fallbackAudio(): AudioLike {
  return {
    src: "",
    onended: null,
    onerror: null,
    play: () => Promise.reject(new Error("Audio playback is not available")),
    pause: () => {},
  };
}

// ---------------------------------------------------------------------------
// Voice controller
// ---------------------------------------------------------------------------

export type EmbedVoiceRecordingState = "idle" | "starting" | "recording" | "transcribing";

export interface EmbedVoiceState {
  /**
   * From the chat controller's capability probe (`loadCapabilities`). null
   * until it answers, and when it fails or the runtime is older: no voice.
   */
  features: EmbedVoiceFeatures | null;
  recording: EmbedVoiceRecordingState;
  /** A short sentence for the person, or null. */
  error: string | null;
  micErrorKind: MicErrorKind | null;
  /** clientMessageId of the reply being fetched or played, or null. */
  speakingMessageId: string | null;
  speechLoading: boolean;
  /** Read each new reply aloud when it finishes. Remembered per browser. */
  autoSpeak: boolean;
}

export interface EmbedVoiceController {
  getState(): EmbedVoiceState;
  subscribe(listener: (state: EmbedVoiceState) => void): () => void;
  /** Starts recording. Resolves once the mic is open (or failed). */
  startRecording(): Promise<void>;
  /** Stops and transcribes. Resolves to the transcript, or null on failure / nothing heard. */
  stopRecording(): Promise<string | null>;
  /** Drops the current recording without uploading it. */
  cancelRecording(): void;
  /** Plays this reply, or stops it when it is the one playing. */
  toggleSpeak(message: EmbedMessage): Promise<void>;
  stopSpeaking(): void;
  setAutoSpeak(on: boolean): void;
  clearError(): void;
  destroy(): void;
}

const AUTO_SPEAK_STORAGE_KEY = "chipp-embed:auto-speak";

function hasVoiceTransport(t: EmbedTransport | undefined): t is EmbedTransport & EmbedVoiceTransport {
  const v = t as Partial<EmbedVoiceTransport> | undefined;
  return !!v && typeof v.transcribeAudio === "function" && typeof v.synthesizeSpeech === "function";
}

function transportStatus(err: unknown): number | null {
  const s = (err as { status?: unknown } | null)?.status;
  return typeof s === "number" ? s : null;
}

/** Turns a voice request failure into a sentence. The server's message wins when it sent one. */
export function describeVoiceRequestError(err: unknown, fallback: string): string {
  const detail = (err as { detail?: unknown } | null)?.detail;
  if (typeof detail === "string" && detail) {
    try {
      const parsed = JSON.parse(detail) as { error?: { message?: unknown } };
      const msg = parsed?.error?.message;
      if (typeof msg === "string" && msg.length > 0 && msg.length < 200) return msg;
    } catch {
      // Not JSON: fall through.
    }
  }
  if (transportStatus(err) === 429) return "Too many voice requests. Please wait a moment.";
  return fallback;
}

/**
 * Voice state for one panel. Returns null when the controller's transport
 * has no voice calls (a custom transport), so the panel renders no buttons.
 */
export interface EmbedVoiceControllerOptions {
  /** Called with each transcript (also when a recording stops at the time limit). */
  onTranscript?: (text: string) => void;
  /**
   * Reports a read-aloud failure that is a bug or an outage (a 5xx). The
   * person always sees a sentence; expected refusals (rate limit, voice off,
   * the agent's voice unavailable) are shown and not reported.
   */
  reportError?: EmbedVoiceErrorReporter;
}

export function createEmbedVoiceController(
  chat: EmbedChatController,
  options: EmbedVoiceControllerOptions = {},
  env: VoiceEnvironment = browserVoiceEnvironment(),
): EmbedVoiceController | null {
  const transport = chat.transport;
  if (!hasVoiceTransport(transport)) return null;
  const voice = transport;

  let autoSpeak = false;
  try {
    autoSpeak = env.storage?.getItem(AUTO_SPEAK_STORAGE_KEY) === "1";
  } catch {
    autoSpeak = false;
  }

  let state: EmbedVoiceState = {
    features: chat.getState().voice ?? null,
    recording: "idle",
    error: null,
    micErrorKind: null,
    speakingMessageId: null,
    speechLoading: false,
    autoSpeak,
  };
  const listeners = new Set<(s: EmbedVoiceState) => void>();
  function setState(patch: Partial<EmbedVoiceState>): void {
    state = { ...state, ...patch };
    for (const l of listeners) l(state);
  }

  // Recording
  let stream: MediaStream | null = null;
  let recorder: RecorderLike | null = null;
  let chunks: Blob[] = [];
  let requestedType = "";
  let startedAt = 0;
  let maxTimer: unknown = null;
  let stopWaiter: ((blob: Blob | null) => void) | null = null;
  let destroyed = false;

  function releaseStream(): void {
    try {
      stream?.getTracks().forEach((t) => t.stop());
    } catch {
      // Already stopped.
    }
    stream = null;
  }

  function clearMaxTimer(): void {
    if (maxTimer !== null) env.clearTimeout(maxTimer);
    maxTimer = null;
  }

  // Playback
  let audio: AudioLike | null = null;
  let audioUrl: string | null = null;
  let speechAbort: AbortController | null = null;

  function stopPlayback(): void {
    speechAbort?.abort();
    speechAbort = null;
    if (audio) {
      audio.onended = null;
      audio.onerror = null;
      try {
        audio.pause();
      } catch {
        // Nothing to pause.
      }
    }
    if (audioUrl) env.revokeObjectUrl(audioUrl);
    audio = null;
    audioUrl = null;
    if (state.speakingMessageId || state.speechLoading) {
      setState({ speakingMessageId: null, speechLoading: false });
    }
  }

  async function speak(message: EmbedMessage): Promise<void> {
    const threadId = chat.getState().activeThreadId;
    if (!threadId || !state.features?.output || !message.text.trim()) return;
    stopPlayback();
    const abort = new AbortController();
    speechAbort = abort;
    setState({ speakingMessageId: message.clientMessageId, speechLoading: true, error: null });
    try {
      const blob = await voice.synthesizeSpeech(threadId, stripEmbedCitationMarkers(message.text), {
        signal: abort.signal,
      });
      if (abort.signal.aborted || destroyed) return;
      audioUrl = env.createObjectUrl(blob);
      audio = env.createAudio();
      audio.onended = () => stopPlayback();
      audio.onerror = () => {
        stopPlayback();
        setState({ error: "Could not play this reply." });
      };
      audio.src = audioUrl;
      setState({ speechLoading: false });
      await audio.play();
    } catch (err) {
      if (abort.signal.aborted) return;
      stopPlayback();
      const blockedAutoplay = (err as { name?: unknown } | null)?.name === "NotAllowedError";
      const status = transportStatus(err);
      if (!blockedAutoplay && status !== null && status >= 500) {
        options.reportError?.(err, { feature: "read-aloud", stage: "speech", code: `http_${status}` });
      }
      setState({
        error: blockedAutoplay
          ? "Your browser blocked audio. Press play to listen."
          : describeVoiceRequestError(err, "Could not read this reply aloud."),
      });
    }
  }

  // Auto-speak: a reply that goes from streaming/pending to complete. A message that
  // arrives already complete (loaded history) is never spoken. The setting persists
  // in storage. With no voice block from the runtime, features stay null (no voice).
  const lastStatus = new Map<string, EmbedMessage["status"]>();
  function onChatState(s: EmbedControllerState): void {
    const features = s.voice ?? null;
    if (features !== state.features) {
      setState({ features });
      if (!features?.output) stopPlayback();
      if (!features?.input && state.recording !== "idle") api.cancelRecording();
    }
    for (const m of s.messages) {
      if (m.role !== "assistant") continue;
      const before = lastStatus.get(m.clientMessageId);
      lastStatus.set(m.clientMessageId, m.status);
      const justFinished = (before === "streaming" || before === "pending") && m.status === "complete";
      if (justFinished && state.autoSpeak && state.features?.output && m.text.trim()) {
        void speak(m);
      }
    }
  }
  for (const m of chat.getState().messages) lastStatus.set(m.clientMessageId, m.status);
  const unsubscribeChat = chat.subscribe(onChatState);

  async function transcribe(blob: Blob, durationMs: number): Promise<string | null> {
    setState({ recording: "transcribing" });
    try {
      const { text } = await voice.transcribeAudio(blob, { durationMs });
      setState({ recording: "idle" });
      const trimmed = text.trim();
      if (!trimmed) {
        setState({ error: "We did not hear any speech. Please try again." });
        return null;
      }
      options.onTranscript?.(trimmed);
      return trimmed;
    } catch (err) {
      setState({
        recording: "idle",
        error: describeVoiceRequestError(err, "Could not transcribe that. Please try again."),
      });
      return null;
    }
  }

  function finishRecording(): Promise<Blob | null> {
    return new Promise((resolve) => {
      if (!recorder || recorder.state === "inactive") {
        resolve(chunks.length ? new Blob(chunks, { type: resolveUploadMimeType(chunks[0]?.type ?? "", requestedType) }) : null);
        return;
      }
      stopWaiter = resolve;
      try {
        recorder.stop();
      } catch {
        stopWaiter = null;
        resolve(null);
      }
    });
  }

  const api: EmbedVoiceController = {
    getState: () => state,

    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    async startRecording() {
      if (state.recording !== "idle" || !state.features?.input) return;
      stopPlayback();
      if (!env.getUserMedia || !env.createRecorder) {
        const info = describeMicError({ name: "NotSupportedError" });
        setState({ error: info.message, micErrorKind: info.kind });
        return;
      }
      setState({ recording: "starting", error: null, micErrorKind: null });
      try {
        stream = await env.getUserMedia({ audio: true });
      } catch (err) {
        const info = describeMicError(err);
        setState({ recording: "idle", error: info.message, micErrorKind: info.kind });
        return;
      }
      if (destroyed) {
        releaseStream();
        return;
      }
      requestedType = pickRecorderMimeType(env.isTypeSupported);
      chunks = [];
      try {
        recorder = env.createRecorder(stream, requestedType);
      } catch {
        // The requested type was refused: let the browser choose.
        try {
          requestedType = "";
          recorder = env.createRecorder(stream, "");
        } catch (err) {
          releaseStream();
          const info = describeMicError(err);
          setState({ recording: "idle", error: info.message, micErrorKind: info.kind });
          return;
        }
      }
      const rec = recorder;
      rec.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) chunks.push(event.data);
      };
      rec.onerror = () => {
        clearMaxTimer();
        releaseStream();
        recorder = null;
        const waiter = stopWaiter;
        stopWaiter = null;
        waiter?.(null);
        setState({ recording: "idle", error: "Recording stopped unexpectedly. Please try again." });
      };
      rec.onstop = () => {
        clearMaxTimer();
        releaseStream();
        const type = resolveUploadMimeType(rec.mimeType || chunks[0]?.type || "", requestedType);
        const blob = chunks.length ? new Blob(chunks, { type }) : null;
        recorder = null;
        const waiter = stopWaiter;
        stopWaiter = null;
        waiter?.(blob);
      };
      startedAt = env.now();
      // A timeslice makes Safari flush data regularly instead of only at stop.
      rec.start(1000);
      setState({ recording: "recording" });
      maxTimer = env.setTimeout(() => {
        maxTimer = null;
        if (state.recording === "recording") void api.stopRecording();
      }, EMBED_MAX_RECORDING_MS);
    },

    async stopRecording() {
      if (state.recording !== "recording") return null;
      const durationMs = Math.max(0, env.now() - startedAt);
      const blob = await finishRecording();
      if (!blob || blob.size === 0 || durationMs < EMBED_MIN_RECORDING_MS) {
        setState({
          recording: "idle",
          error: durationMs < EMBED_MIN_RECORDING_MS ? "Hold the mic a little longer, then press it again to finish." : null,
        });
        return null;
      }
      return await transcribe(blob, durationMs);
    },

    cancelRecording() {
      clearMaxTimer();
      stopWaiter = null;
      if (recorder) {
        recorder.ondataavailable = null;
        recorder.onstop = null;
        try {
          if (recorder.state !== "inactive") recorder.stop();
        } catch {
          // Already stopped.
        }
      }
      recorder = null;
      chunks = [];
      releaseStream();
      if (state.recording !== "idle") setState({ recording: "idle" });
    },

    async toggleSpeak(message) {
      if (state.speakingMessageId === message.clientMessageId) {
        stopPlayback();
        return;
      }
      await speak(message);
    },

    stopSpeaking() {
      stopPlayback();
    },

    setAutoSpeak(on) {
      try {
        env.storage?.setItem(AUTO_SPEAK_STORAGE_KEY, on ? "1" : "0");
      } catch {
        // Storage blocked: the toggle still works for this page.
      }
      if (!on) stopPlayback();
      setState({ autoSpeak: on });
    },

    clearError() {
      if (state.error) setState({ error: null, micErrorKind: null });
    },

    destroy() {
      destroyed = true;
      unsubscribeChat();
      api.cancelRecording();
      stopPlayback();
      listeners.clear();
    },
  };
  return api;
}
