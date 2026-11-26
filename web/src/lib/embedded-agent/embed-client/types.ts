/**
 * Core types for the Chipp embed client.
 *
 * Credential taxonomy (see docs/implementation-plans/chippd-960-native-embedding/design.md
 * and src/mcp/developer/auth/*): `chipp_sk_*` (developer API key, org-wide),
 * `chipp_at_*` (MCP OAuth access token, user-scoped), `chipp_rt_*` (its
 * refresh token). None of these permanent classes may ever reach this
 * package -- it is constructed with, and only ever transmits, an opaque
 * `ScopedEmbedToken` minted server-side and handed to the browser by the
 * HOST APP'S OWN backend (which alone holds the permanent Builder API key).
 */

/** Regex tripwire matching any of the permanent Chipp credential prefixes.
 * Used by token-guard.ts as a fail-closed runtime check -- see there. */
export const PERMANENT_CREDENTIAL_PATTERN = /chipp_(sk|at|rt)_[A-Za-z0-9._-]+/;

/** An opaque, short-lived, scoped session token minted server-side (see
 * consumer-auth.service.ts `serverIdentify`). The embed client treats this
 * as an opaque string -- it never inspects or decodes claims client-side. */
export type ScopedEmbedToken = string;

export interface EmbedTransportConfig {
  /** Base URL of the Chipp API, e.g. "https://build.chipp.ai" or a same-origin
   * relative path when the host app proxies /api/embed itself. */
  baseUrl: string;
  /** The bound application (agent) id this session is scoped to. */
  applicationId: string;
  /** The short-lived scoped token. NEVER a chipp_sk_/chipp_at_/chipp_rt_ value. */
  token: ScopedEmbedToken;
  /**
   * Optional: returns the CURRENT token for each request, so a host can
   * re-mint the session (a fresh token, and a fresh app agent token behind
   * it) without rebuilding the controller. Falls back to `token`.
   */
  getToken?: () => ScopedEmbedToken;
  /** Optional fetch override, e.g. for tests or a host-provided fetch polyfill. */
  fetchImpl?: typeof fetch;
}

export type EmbedMessageRole = "user" | "assistant";

export type EmbedMessageStatus = "pending" | "streaming" | "complete" | "error";

/**
 * One knowledge source an assistant reply cited. The runtime removes the
 * model's `[[id]]` markers from the text and sends the cited sources as
 * one `citations` event instead.
 */
export interface EmbedCitation {
  /** The cited chunk id. */
  id: string;
  /** File name or URL label to show. */
  title: string;
  /** "Document" or "URL". */
  fileType: string;
}

export interface EmbedMessage {
  id: string;
  clientMessageId: string;
  role: EmbedMessageRole;
  text: string;
  status: EmbedMessageStatus;
  createdAt: string;
  error?: string;
  /** Sources the reply cited (live replies only; history has none). */
  citations?: EmbedCitation[];
  /** Files the person attached to this message (names and types only). */
  attachments?: EmbedMessageAttachment[];
}

/** A file shown on a message bubble. Never an id, a path, or a URL. */
export interface EmbedMessageAttachment {
  name: string;
  mimeType: string;
}

/**
 * What the runtime allows for file uploads in this session
 * (`GET /api/v1/embed/capabilities` -> `fileUploads`). The server is the
 * authority; the panel uses this only to offer or hide the attach button and
 * to refuse an obviously wrong file before it uploads.
 */
export interface EmbedFileUploadPolicy {
  enabled: boolean;
  /** Why uploads are off, when they are. */
  reason?: string;
  /** False when the builder turned image upload off. */
  images: boolean;
  maxFileBytes: number;
  maxImageBytes: number;
  maxFilesPerMessage: number;
  /** Value for the file input `accept` attribute. */
  accept: string;
  mimeTypes: string[];
}

export interface EmbedCapabilities {
  fileUploads?: EmbedFileUploadPolicy;
  /** Voice buttons the panel may show. Absent on an older runtime: no voice. */
  voice?: EmbedVoiceFeatures;
}

/** The runtime's answer to one upload. */
export interface EmbedUploadedFile {
  fileId: string;
  fileName: string;
  mimeType: string;
  size: number;
}

/** A file in the composer tray, before it goes out with a message. */
export interface EmbedPendingAttachment {
  /** Client-made id for this tray entry. */
  localId: string;
  fileName: string;
  mimeType: string;
  size: number;
  status: "uploading" | "ready" | "error";
  /** Set once the upload succeeded. */
  fileId?: string;
  /** A short sentence for the person when status is "error". */
  error?: string;
}

export interface EmbedThread {
  id: string;
  title: string | null;
  updatedAt: string;
}

/**
 * Streaming wire events. Deliberately mirrors the existing consumer chat
 * SSE contract (src/api/routes/consumer/chat/routes/stream.ts writeSSE
 * payloads: {type:"start"|"text-delta"|"done"|"ping"|"conversation-frozen"})
 * plus a client-only "error" variant -- this is intentional reuse of the
 * shape, NOT a fork of the chat pipeline.
 */
export type EmbedStreamEvent =
  | { type: "start"; messageId: string; threadId: string }
  | { type: "text-delta"; delta: string }
  | { type: "done"; finishReason: string }
  | { type: "ping" }
  /** The sources this reply cited, sent once before "done". */
  | { type: "citations"; citations: EmbedCitation[] }
  | { type: "conversation-frozen"; tagId: string }
  | { type: "error"; message: string; code?: string }
  /**
   * The agent wants to CHANGE data in the host app. Nothing runs until the
   * person presses Confirm (`answerConfirmation`). The agent cannot answer it.
   */
  | {
    type: "tool-confirmation";
    confirmationId: string;
    toolName: string;
    title: string;
    summary: string;
    expiresAt: string;
  }
  | { type: "tool-confirmation-resolved"; confirmationId: string; decision: EmbedConfirmationDecision };

export type EmbedConfirmationDecision = "approved" | "declined" | "expired";

/** A write the person is asked to confirm, as the controller tracks it. */
export interface EmbedConfirmation {
  confirmationId: string;
  threadId: string;
  toolName: string;
  title: string;
  summary: string;
  expiresAt: string;
  status: "pending" | "submitting" | EmbedConfirmationDecision | "error";
}

export interface SendMessageOptions {
  /** Idempotency key. Reused verbatim across a retry() of the SAME logical
   * send so the server-side dedupe window (MESSAGE_DEDUPE_WINDOW_S) can
   * collapse a retried request instead of creating a duplicate turn. */
  clientMessageId: string;
  signal?: AbortSignal;
  /**
   * CHIPPD-961 Scope C: optional host-provided page/record/workspace
   * context for THIS message. Advisory data only -- the wire body is
   * bounded here (primitive values, capped sizes) but the actual trust
   * boundary is server-side (`validateHostContext()` against the active
   * binding's owner-configured `contextPolicy`); the server drops any key
   * this binding hasn't explicitly allow-listed before it ever reaches the
   * agent. See `src/services/embed-host-context.service.ts`.
   */
  hostContext?: Record<string, string | number | boolean>;
  /** Ids of files uploaded into this thread (`uploadFile`) to attach. */
  fileIds?: string[];
}

/**
 * A generated video's status, from
 * GET /api/v1/embed/threads/:id/videos/:jobId. The panel polls it for each
 * `<video-generation jobId="..." />` tag in a reply.
 */
export interface EmbedVideoStatus {
  status: "pending" | "complete" | "failed";
  /** 0 to 100. */
  progress: number;
  /** An https URL, only when `status` is "complete". */
  videoUrl: string | null;
  /** A short reason, only when `status` is "failed". */
  error: string | null;
}

export interface EmbedTransport {
  /** Create a new conversation/thread scoped to the authenticated user
   * bound to this token. */
  createThread(opts?: { signal?: AbortSignal }): Promise<EmbedThread>;
  /** List this user's own threads (server scopes by the token's bound
   * consumer id -- never trusts a client-supplied user id). */
  listThreads(opts?: { signal?: AbortSignal }): Promise<EmbedThread[]>;
  /** Retrieve persisted message history for a thread. */
  getHistory(threadId: string, opts?: { signal?: AbortSignal }): Promise<EmbedMessage[]>;
  /** Send a message and stream the assistant's response. */
  sendMessage(
    threadId: string,
    text: string,
    opts: SendMessageOptions,
  ): AsyncIterable<EmbedStreamEvent>;
  /** Cancel an in-flight generation for a thread. Safe (no-op, never
   * throws) when nothing is in flight. */
  cancel(threadId: string, opts?: { signal?: AbortSignal }): Promise<void>;
  /**
   * The person's answer to a `tool-confirmation` card. Optional so an older
   * custom transport still compiles; without it the controller cannot
   * confirm, and the write expires unanswered (nothing changes).
   */
  answerConfirmation?(
    threadId: string,
    confirmationId: string,
    approved: boolean,
    opts?: { signal?: AbortSignal },
  ): Promise<void>;
  /**
   * What this session may do (file uploads, ...). Optional so an older
   * custom transport still compiles; without it the panel offers no attach
   * button.
   */
  getCapabilities?(opts?: { signal?: AbortSignal }): Promise<EmbedCapabilities>;
  /**
   * Upload one file into a thread. The returned `fileId` goes out with the
   * next message (`SendMessageOptions.fileIds`). Optional, like above.
   */
  uploadFile?(
    threadId: string,
    file: Blob,
    fileName: string,
    opts?: { signal?: AbortSignal },
  ): Promise<EmbedUploadedFile>;
  /**
   * A generated video's status in this thread. Optional so an older custom
   * transport still compiles; without it the panel shows the video as
   * "being generated" text and never a player.
   */
  getVideoStatus?(
    threadId: string,
    jobId: string,
    opts?: { signal?: AbortSignal },
  ): Promise<EmbedVideoStatus>;
}

export type EmbedControllerStatus = "idle" | "loading" | "streaming" | "error";

export interface EmbedControllerState {
  status: EmbedControllerStatus;
  threads: EmbedThread[];
  activeThreadId: string | null;
  messages: EmbedMessage[];
  /** A short sentence for the person, or null. */
  error: string | null;
  /**
   * The clientMessageId of the bubble the current `error` belongs to (the
   * failed send). The panel shows the error and Retry inline under that
   * bubble. Null when the error is not about one message (for example a
   * failed history load), or when there is no error.
   */
  failedMessageId?: string | null;
  isStreaming: boolean;
  /** Write confirmations shown to the person (newest last). */
  confirmations: EmbedConfirmation[];
  /** Upload policy from the runtime; null or absent means no attach button. */
  fileUploads?: EmbedFileUploadPolicy | null;
  /** Files in the composer tray, waiting for the next send. */
  pendingAttachments?: EmbedPendingAttachment[];
  /** Voice buttons from the runtime; null or absent means no mic and no play. */
  voice?: EmbedVoiceFeatures | null;
}

/**
 * Voice buttons the embed panel may show for this agent, from
 * `GET /api/v1/embed/capabilities` -> `voice`. The server decides (the
 * factory's `capabilities.voice` switch, the agent's own mic toggle, a
 * configured TTS key); the panel only hides or shows buttons.
 */
export interface EmbedVoiceFeatures {
  /** Mic button (speech to text). */
  input: boolean;
  /** Play buttons and the read-aloud toggle. */
  output: boolean;
  /**
   * Voice mode button: a live, two-way voice conversation with the agent
   * (`POST /api/v1/embed/voice/session`). Absent on an older runtime: no
   * voice mode button.
   */
  live?: boolean;
}

/**
 * Body of `POST /api/v1/embed/voice/session`. The runtime reads ONE field:
 * the thread to continue. The app, organization and person come only from
 * the scoped embed token, never from the body.
 */
export interface EmbedLiveVoiceSessionRequest {
  /** Continue this thread by voice. Omit to start a new one. */
  threadId?: string;
}

/**
 * The runtime's answer: a short-lived LiveKit room token for THIS person in
 * THIS room only (it cannot reach the agent's settings, keys or any other
 * room). The provider keys stay on the Chipp side.
 */
export interface EmbedLiveVoiceSession {
  /** LiveKit access token for the room (expires with the session). */
  token: string;
  /** LiveKit server URL (wss://). */
  url: string;
  roomName: string;
  /** The chat thread the voice conversation writes its transcript to. */
  chatSessionId: string;
  /** The runtime ends the call at this length. */
  maxSessionSeconds: number;
  /** Matches this call across the browser, API and voice agent logs. */
  correlationId: string;
}

/**
 * Live voice on the same scoped session. Separate from `EmbedTransport` so a
 * custom transport without it still compiles; the panel then shows no voice
 * mode button.
 */
export interface EmbedLiveVoiceTransport {
  createLiveVoiceSession(
    request: EmbedLiveVoiceSessionRequest,
    opts?: { signal?: AbortSignal },
  ): Promise<EmbedLiveVoiceSession>;
}

/**
 * Voice calls on the same scoped session. Separate from `EmbedTransport` so
 * a custom transport without voice still compiles; the panel shows no voice
 * buttons when these are missing.
 */
export interface EmbedVoiceTransport {
  /** Uploads one recording; returns the transcript. */
  transcribeAudio(
    audio: Blob,
    opts?: { durationMs?: number; signal?: AbortSignal },
  ): Promise<{ text: string }>;
  /** Speech audio (MP3) for text that is part of an assistant reply in `threadId`. */
  synthesizeSpeech(
    threadId: string,
    text: string,
    opts?: { signal?: AbortSignal },
  ): Promise<Blob>;
}

/** Context for an unexpected voice failure handed to the host's error reporter. */
export interface EmbedVoiceErrorContext {
  feature: "live-voice" | "read-aloud";
  stage: string;
  code?: string;
  correlationId?: string;
}

/**
 * The host's error reporter (for example the app's `captureException`).
 * Called only for failures that are bugs or outages, never for expected
 * states such as a denied microphone or a plan without voice.
 */
export type EmbedVoiceErrorReporter = (error: unknown, context: EmbedVoiceErrorContext) => void;
