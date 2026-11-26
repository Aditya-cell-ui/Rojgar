/**
 * Public entry point for @chipp/embed-client. See README.md for the full
 * contract and docs/implementation-plans/chippd-960-native-embedding/design.md
 * for the architecture this is one slice of.
 */
export { EMBED_API_VERSION, EMBED_CLIENT_PACKAGE_VERSION } from "./version.ts";
export type { EmbedApiVersion } from "./version.ts";

export { PERMANENT_CREDENTIAL_PATTERN } from "./types.ts";
export type {
  EmbedCitation,
  EmbedConfirmation,
  EmbedConfirmationDecision,
  EmbedControllerState,
  EmbedControllerStatus,
  EmbedMessage,
  EmbedMessageRole,
  EmbedMessageStatus,
  EmbedStreamEvent,
  EmbedThread,
  EmbedTransport,
  EmbedTransportConfig,
  EmbedVideoStatus,
  EmbedLiveVoiceSession,
  EmbedLiveVoiceSessionRequest,
  EmbedLiveVoiceTransport,
  EmbedVoiceErrorContext,
  EmbedVoiceErrorReporter,
  EmbedVoiceFeatures,
  EmbedVoiceTransport,
  ScopedEmbedToken,
  SendMessageOptions,
} from "./types.ts";

export {
  assertNoPermanentCredential,
  PermanentCredentialLeakError,
} from "./token-guard.ts";

export {
  createHttpEmbedLiveVoiceMethods,
  createHttpEmbedTransport,
  createHttpEmbedVoiceMethods,
  EmbedLiveVoiceResponseError,
  EmbedTransportError,
  isAllowedLiveKitUrl,
  parseLiveVoiceSession,
} from "./transport.ts";

export { createEmbedChatController, describeEmbedError, sanitizeCitations } from "./controller.ts";
export type { EmbedChatController } from "./controller.ts";

// End-user file uploads in the panel.
export { checkAttachmentAgainstPolicy, describeUploadError } from "./controller.ts";
export { attachmentStatusText, formatAttachmentSize, renderPendingAttachment } from "./panel.ts";
export type {
  EmbedCapabilities,
  EmbedFileUploadPolicy,
  EmbedMessageAttachment,
  EmbedPendingAttachment,
  EmbedUploadedFile,
} from "./types.ts";

export { buildPanelRows, mountChippEmbedPanel, renderMessageBubble, toWireHostContext } from "./panel.ts";

export {
  parseEmbedInline,
  parseEmbedMarkdown,
  renderEmbedMarkdown,
  safeEmbedLinkHref,
  safeEmbedMediaUrl,
  EMBED_MEDIA_HOSTS,
  stripEmbedCitationMarkers,
} from "./markdown.ts";
export type { EmbedMdBlock, EmbedMdDocument, EmbedMdInline, EmbedMdMediaRenderer } from "./markdown.ts";
export { createEmbedMediaRenderer, MAX_VIDEO_WAIT_MS, VIDEO_POLL_MS } from "./media.ts";
export type { EmbedMediaRendererHandle, EmbedMediaRendererOptions } from "./media.ts";
export type {
  ChippEmbedHostContextInput,
  ChippEmbedHostContextValue,
  ChippEmbedPanelHandle,
  ChippEmbedPanelOptions,
  ChippEmbedPanelRow,
} from "./panel.ts";

export { mountChippEmbedWidget } from "./widget.ts";
export type {
  ChippEmbedWidgetHandle,
  ChippEmbedWidgetOptions,
  ChippEmbedWidgetPosition,
  ChippEmbedWidgetState,
} from "./widget.ts";

export { mountChippEmbedSurfaces } from "./surfaces.ts";
export type {
  ChippEmbedSurfaceMode,
  ChippEmbedSurfacesDeps,
  ChippEmbedSurfacesHandle,
  ChippEmbedSurfacesOptions,
} from "./surfaces.ts";

export {
  browserVoiceEnvironment,
  createEmbedVoiceController,
  describeMicError,
  EMBED_MAX_RECORDING_MS,
  EMBED_RECORDER_MIME_CANDIDATES,
  pickRecorderMimeType,
  resolveUploadMimeType,
} from "./voice.ts";
export type {
  EmbedVoiceController,
  EmbedVoiceControllerOptions,
  EmbedVoiceState,
  MicErrorKind,
  VoiceEnvironment,
} from "./voice.ts";
export { mountEmbedVoiceUi } from "./voice-ui.ts";
export type { EmbedVoiceUi } from "./voice-ui.ts";

export { createUnreadTracker } from "./unread-tracker.ts";
export type { UnreadTracker } from "./unread-tracker.ts";

export {
  applyChippEmbedThemeOverrides,
  CHIPP_EMBED_THEME_VARS,
  CHIPP_EMBED_WIDGET_THEME_VARS,
} from "./theme.ts";
export type { ChippEmbedThemeVar } from "./theme.ts";

// Voice mode: a live, two-way voice conversation (CHIPPD-4173).
export {
  assertLiveKitModule,
  browserLiveVoiceEnvironment,
  createEmbedLiveVoiceController,
  defaultLoadLiveKit,
  defaultVoiceErrorReporter,
  LIVE_VOICE_HISTORY_RECHECK_MS,
  LIVEKIT_CLIENT_ESM_URL,
  LiveKitLoadError,
  liveVoiceErrorCode,
} from "./live-voice.ts";
export type {
  EmbedLiveAgentState,
  EmbedLiveTranscriptEntry,
  EmbedLiveVoiceController,
  EmbedLiveVoiceControllerOptions,
  EmbedLiveVoiceEnvironment,
  EmbedLiveVoiceErrorCode,
  EmbedLiveVoiceState,
  EmbedLiveVoiceStatus,
  LiveKitModuleLike,
  LiveKitRoomLike,
} from "./live-voice.ts";
export { liveStatusText, mountEmbedLiveVoiceUi } from "./live-voice-ui.ts";
export type { EmbedLiveVoiceUi } from "./live-voice-ui.ts";
