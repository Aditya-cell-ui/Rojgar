/**
 * Framework-agnostic composable chat controller -- the "hooks" primitives
 * (message list, composer/send, streaming state, error/retry, thread
 * selection) underlying both the vanilla `mountChippEmbedPanel` renderer and
 * any framework-specific wrapper a host app builds on top (Svelte 5 runes,
 * React, etc.). Deliberately has zero framework dependency so it is usable
 * from any of them, and is fully unit-testable under Deno without a DOM.
 */
import { assertNoPermanentCredential } from "./token-guard.ts";
import { EmbedTransportError } from "./transport.ts";
import type {
  EmbedCitation,
  EmbedConfirmation,
  EmbedControllerState,
  EmbedFileUploadPolicy,
  EmbedMessage,
  EmbedMessageAttachment,
  EmbedPendingAttachment,
  EmbedTransport,
  EmbedVideoStatus,
  EmbedVoiceFeatures,
} from "./types.ts";

export interface EmbedChatController {
  getState(): EmbedControllerState;
  subscribe(listener: (state: EmbedControllerState) => void): () => void;
  loadHistory(): Promise<void>;
  selectThread(threadId: string): Promise<void>;
  /**
   * `hostContext` (CHIPPD-961 Scope C) is optional, additive host-provided
   * page/record/workspace context for THIS message -- advisory data only,
   * validated server-side against the binding's own policy before it can
   * ever influence the agent. Omitting it is identical to the pre-961
   * `sendMessage(text)` call shape.
   */
  sendMessage(
    text: string,
    options?: { hostContext?: Record<string, string | number | boolean> },
  ): Promise<void>;
  /** Retries the most recent failed send using the SAME clientMessageId, so
   * a retry within the server's dedupe window collapses instead of
   * creating a duplicate assistant turn (C7). When the last failure was
   * loadHistory() instead, it loads history again. No-op if nothing
   * failed. */
  retry(): Promise<void>;
  /** Cancels an in-flight generation. No-op (never throws) when nothing is
   * streaming (C7). */
  cancel(): Promise<void>;
  /**
   * The person's Confirm (`true`) or Cancel (`false`) on a write
   * confirmation card. Only a pending card can be answered; an unknown id is
   * a no-op. This is the ONLY way a write the agent proposed ever runs.
   */
  answerConfirmation(confirmationId: string, approved: boolean): Promise<void>;
  /**
   * Asks the runtime what this session may do (file uploads, voice). Never
   * rejects: a failure leaves `fileUploads` and `voice` null, so no attach
   * button and no voice buttons.
   */
  loadCapabilities(): Promise<void>;
  /**
   * Uploads files into the active thread (creating it first when needed)
   * and puts them in the composer tray. The next `sendMessage` carries every
   * file that finished uploading. A file the policy refuses shows in the
   * tray with an error and is never uploaded.
   */
  attachFiles(files: ArrayLike<Blob & { name?: string }>): Promise<void>;
  /** Takes a file out of the tray (it is not sent). */
  removeAttachment(localId: string): void;
  /**
   * A generated video's status in `threadId` (default: the active thread),
   * or null when there is no thread or the transport cannot ask. Rejects on
   * a transport error, so the caller decides whether to retry.
   */
  getVideoStatus(jobId: string, threadId?: string | null): Promise<EmbedVideoStatus | null>;
  /**
   * The transport this controller talks through. Read-only. Lets the panel
   * add features that are not chat turns (voice) on the same
   * scoped session without the host wiring anything new.
   */
  readonly transport?: EmbedTransport;
}

/**
 * The runtime's voice answer, with anything but a literal `true` read as off.
 * Null when the runtime sent no voice block (an older runtime).
 */
export function sanitizeVoiceFeatures(raw: unknown): EmbedVoiceFeatures | null {
  if (!raw || typeof raw !== "object") return null;
  const v = raw as { input?: unknown; output?: unknown; live?: unknown };
  const features: EmbedVoiceFeatures = { input: v.input === true, output: v.output === true };
  // Only a literal true turns voice mode on; absent stays absent (older runtime).
  if (v.live === true) features.live = true;
  return features;
}

const IMAGE_EXTENSIONS = new Set(["png", "jpg", "jpeg", "gif", "webp"]);

function fileExtension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
}

function formatMegabytes(bytes: number): string {
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

/**
 * Checks one file against the runtime's upload policy before it uploads.
 * Returns a short sentence for the person, or null when the file may go.
 * The server checks again; this only saves a pointless upload.
 */
export function checkAttachmentAgainstPolicy(
  file: { name: string; type: string; size: number },
  policy: EmbedFileUploadPolicy | null | undefined,
  filesAlreadyInTray: number,
): string | null {
  if (!policy || !policy.enabled) return "File upload is not available here.";
  if (filesAlreadyInTray >= policy.maxFilesPerMessage) {
    return `You can attach up to ${policy.maxFilesPerMessage} files to one message.`;
  }
  const type = (file.type || "").split(";")[0].trim().toLowerCase();
  const ext = fileExtension(file.name);
  const acceptedExtensions = policy.accept.split(",").map((e) => e.trim().replace(/^\./, "").toLowerCase());
  const typeOk = type !== "" && policy.mimeTypes.includes(type);
  const extOk = ext !== "" && acceptedExtensions.includes(ext);
  if (!typeOk && !extOk) return "This file type is not supported.";
  if (file.size === 0) return "This file is empty.";
  const isImage = type.startsWith("image/") || IMAGE_EXTENSIONS.has(ext);
  const max = isImage ? policy.maxImageBytes : policy.maxFileBytes;
  if (file.size > max) {
    return `${isImage ? "Images" : "Files"} must be ${formatMegabytes(max)} or smaller.`;
  }
  return null;
}

/** Most source chips one reply shows. */
const MAX_CITATIONS = 10;

/**
 * Keeps only well-formed citations from a `citations` event (strings only,
 * bounded length), so a bad event never breaks rendering.
 */
export function sanitizeCitations(raw: unknown): EmbedCitation[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: EmbedCitation[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const { id, title, fileType } = item as Record<string, unknown>;
    if (typeof id !== "string" || typeof title !== "string" || !title.trim()) continue;
    out.push({
      id: id.slice(0, 200),
      title: title.trim().slice(0, 200),
      fileType: typeof fileType === "string" ? fileType.slice(0, 40) : "Document",
    });
    if (out.length >= MAX_CITATIONS) break;
  }
  return out.length > 0 ? out : undefined;
}

/**
 * Turns a failed request into a short sentence for the person in the chat.
 * A browser network or CORS failure is a bare TypeError ("Failed to fetch",
 * "Load failed"), and a transport error carries the raw response body, so
 * neither is shown as is. A stream `error` event already carries a message
 * written for the person, so it passes through.
 */
export function describeEmbedError(err: unknown): string {
  if (err instanceof EmbedTransportError) {
    if (err.status === 401 || err.status === 403) {
      return "Your chat session has expired. Reload the page and try again.";
    }
    if (err.status === 429) {
      return "Too many messages right now. Wait a moment and try again.";
    }
    if (err.status >= 500) {
      return "The assistant could not answer right now. Try again.";
    }
    return `The message could not be sent (error ${err.status}). Try again.`;
  }
  if (err instanceof TypeError) {
    return "Could not reach the assistant. Check your connection and try again.";
  }
  if (err instanceof Error && err.message) return err.message;
  return "Something went wrong. Try again.";
}

/** Files that go out with one send (and again on its retry). */
interface SendFiles {
  fileIds: string[];
  attachments: EmbedMessageAttachment[];
}

/**
 * A failed upload as a short sentence. The runtime's own message (for
 * example the size cap or "turned off") is written for the person, so it
 * passes through; anything else gets a plain fallback.
 */
export function describeUploadError(err: unknown): string {
  if (err instanceof EmbedTransportError) {
    if (err.status === 401) return "Your chat session has expired. Reload the page and try again.";
    if (err.status === 429) return "Too many uploads right now. Wait a moment and try again.";
    try {
      const parsed = JSON.parse(err.detail) as { error?: { message?: unknown } };
      const message = parsed?.error?.message;
      if (typeof message === "string" && message.trim()) return message.trim().slice(0, 200);
    } catch {
      // Not JSON: fall through to the plain sentence.
    }
    return "The file could not be uploaded. Try again.";
  }
  if (err instanceof TypeError) return "Could not reach the assistant. Check your connection and try again.";
  return "The file could not be uploaded. Try again.";
}

function makeId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function createEmbedChatController(
  transport: EmbedTransport,
): EmbedChatController {
  let state: EmbedControllerState = {
    status: "idle",
    threads: [],
    activeThreadId: null,
    messages: [],
    error: null,
    failedMessageId: null,
    isStreaming: false,
    confirmations: [],
    fileUploads: null,
    voice: null,
    pendingAttachments: [],
  };
  const listeners = new Set<(s: EmbedControllerState) => void>();
  let activeAbort: AbortController | null = null;
  let lastFailedSend:
    | {
      text: string;
      clientMessageId: string;
      hostContext?: Record<string, string | number | boolean>;
      files?: SendFiles;
    }
    | null = null;
  /** One in-flight thread create, shared by an upload and a send. */
  let threadCreation: Promise<string> | null = null;
  /** True when the last loadHistory() failed, so retry() reloads it. */
  let lastLoadFailed = false;

  function setState(patch: Partial<EmbedControllerState>): void {
    state = { ...state, ...patch };
    // Defense-in-depth (C4): never hand a snapshot to a listener/renderer
    // that contains anything credential-shaped.
    assertNoPermanentCredential(state, "controller state snapshot");
    for (const listener of listeners) listener(state);
  }

  function upsertMessage(msg: EmbedMessage): void {
    const idx = state.messages.findIndex((m) =>
      m.clientMessageId === msg.clientMessageId
    );
    const messages = idx === -1
      ? [...state.messages, msg]
      : state.messages.map((m, i) => (i === idx ? msg : m));
    setState({ messages });
  }

  function patchConfirmation(
    confirmationId: string,
    patch: Partial<EmbedConfirmation>,
  ): void {
    setState({
      confirmations: state.confirmations.map((c) =>
        c.confirmationId === confirmationId ? { ...c, ...patch } : c
      ),
    });
  }

  function patchAttachment(localId: string, patch: Partial<EmbedPendingAttachment>): void {
    setState({
      pendingAttachments: (state.pendingAttachments ?? []).map((a) =>
        a.localId === localId ? { ...a, ...patch } : a
      ),
    });
  }

  /** The active thread id, creating the thread once when there is none. */
  async function ensureThread(signal?: AbortSignal): Promise<string> {
    if (state.activeThreadId) return state.activeThreadId;
    if (!threadCreation) {
      threadCreation = transport.createThread({ signal }).then((thread) => {
        setState({
          threads: [thread, ...state.threads.filter((t) => t.id !== thread.id)],
          activeThreadId: thread.id,
        });
        return thread.id;
      }).finally(() => {
        threadCreation = null;
      });
    }
    return await threadCreation;
  }

  function removeMessage(clientMessageId: string): void {
    setState({
      messages: state.messages.filter((m) => m.clientMessageId !== clientMessageId),
    });
  }

  async function runSend(
    text: string,
    clientMessageId: string,
    hostContext?: Record<string, string | number | boolean>,
    files?: SendFiles,
  ): Promise<void> {
    // The person's message shows at once, before any request. A failure in
    // ANY step below (thread create, send, stream) then marks this bubble
    // as not sent, so a failed send is never silent.
    upsertMessage({
      id: clientMessageId,
      clientMessageId,
      role: "user",
      text,
      status: "complete",
      createdAt: new Date().toISOString(),
      ...(files ? { attachments: files.attachments } : {}),
    });

    const assistantMessageId = `${clientMessageId}-assistant`;
    let assistantText = "";
    let assistantCitations: EmbedCitation[] | undefined;
    upsertMessage({
      id: assistantMessageId,
      clientMessageId: assistantMessageId,
      role: "assistant",
      text: "",
      status: "pending",
      createdAt: new Date().toISOString(),
    });

    const abort = new AbortController();
    activeAbort = abort;
    lastLoadFailed = false;
    setState({ status: "streaming", isStreaming: true, error: null, failedMessageId: null });

    try {
      const threadId = await ensureThread(abort.signal);

      for await (
        const event of transport.sendMessage(threadId, text, {
          clientMessageId,
          signal: abort.signal,
          hostContext,
          ...(files ? { fileIds: files.fileIds } : {}),
        })
      ) {
        // Note: assistantMessageId intentionally stays the client-synthesized
        // id for the lifetime of THIS send, regardless of the server-assigned
        // `messageId` on the "start" event -- upsertMessage dedupes by
        // clientMessageId, and rebinding it mid-stream would orphan the
        // "pending" bubble already rendered instead of updating it in place.
        // The server-assigned id is only relevant to persisted history,
        // which round-trips through getHistory()/selectThread(), not this
        // in-flight accumulator.
        if (event.type === "text-delta") {
          assistantText += event.delta;
          upsertMessage({
            id: assistantMessageId,
            clientMessageId: assistantMessageId,
            role: "assistant",
            text: assistantText,
            status: "streaming",
            createdAt: new Date().toISOString(),
            citations: assistantCitations,
          });
        } else if (event.type === "citations") {
          assistantCitations = sanitizeCitations(event.citations);
        } else if (event.type === "tool-confirmation") {
          const card: EmbedConfirmation = {
            confirmationId: event.confirmationId,
            threadId,
            toolName: event.toolName,
            title: event.title,
            summary: event.summary,
            expiresAt: event.expiresAt,
            status: "pending",
          };
          setState({
            confirmations: [
              ...state.confirmations.filter((c) => c.confirmationId !== card.confirmationId),
              card,
            ],
          });
        } else if (event.type === "tool-confirmation-resolved") {
          patchConfirmation(event.confirmationId, { status: event.decision });
        } else if (event.type === "error") {
          throw new Error(event.message);
        }
        // "ping" / "conversation-frozen" / "done" carry no local state
        // change beyond loop completion; "done" simply ends the generator.
      }
      upsertMessage({
        id: assistantMessageId,
        clientMessageId: assistantMessageId,
        role: "assistant",
        text: assistantText,
        status: "complete",
        createdAt: new Date().toISOString(),
        citations: assistantCitations,
      });
      lastFailedSend = null;
      setState({ status: "idle", isStreaming: false });
    } catch (err) {
      const isAbort = err instanceof Error && err.name === "AbortError";
      if (isAbort) {
        // cancel() already set status back to idle. Drop an assistant
        // bubble that never got any text, so no "..." is left behind.
        if (!assistantText) removeMessage(assistantMessageId);
        return;
      }
      const message = describeEmbedError(err);
      lastFailedSend = { text, clientMessageId, hostContext, files };
      // The error shows under the last bubble of this exchange: the
      // assistant's partial answer when there is one, else the person's
      // own message (marked as not sent).
      let failedMessageId = clientMessageId;
      if (assistantText) {
        failedMessageId = assistantMessageId;
        upsertMessage({
          id: assistantMessageId,
          clientMessageId: assistantMessageId,
          role: "assistant",
          text: assistantText,
          status: "error",
          createdAt: new Date().toISOString(),
          error: message,
        });
      } else {
        removeMessage(assistantMessageId);
        upsertMessage({
          id: clientMessageId,
          clientMessageId,
          role: "user",
          text,
          status: "error",
          createdAt: new Date().toISOString(),
          error: message,
          ...(files ? { attachments: files.attachments } : {}),
        });
      }
      setState({ status: "error", isStreaming: false, error: message, failedMessageId });
    } finally {
      if (activeAbort === abort) activeAbort = null;
    }
  }

  return {
    transport,

    getState(): EmbedControllerState {
      return state;
    },

    subscribe(listener): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    async loadHistory(): Promise<void> {
      // Never rejects: the panel calls this fire-and-forget on mount, so a
      // failure must land in state (error + Retry), not in an unhandled
      // rejection with the panel stuck on "loading".
      setState({ status: "loading", error: null, failedMessageId: null });
      try {
        const threads = await transport.listThreads();
        setState({ threads, status: "idle" });
        if (threads.length > 0 && !state.activeThreadId) {
          setState({ status: "loading", activeThreadId: threads[0].id });
          const messages = await transport.getHistory(threads[0].id);
          setState({ messages, status: "idle" });
        }
        lastLoadFailed = false;
      } catch (err) {
        lastLoadFailed = true;
        setState({ status: "error", error: describeEmbedError(err), failedMessageId: null });
      }
    },

    async selectThread(threadId: string): Promise<void> {
      // Uploads belong to the thread they went into; a different thread
      // cannot send them, so the tray empties.
      const tray = threadId === state.activeThreadId ? state.pendingAttachments : [];
      setState({ status: "loading", activeThreadId: threadId, pendingAttachments: tray });
      const messages = await transport.getHistory(threadId);
      setState({ messages, status: "idle" });
    },

    // A failed send is never silent: even when the thread create fails (CORS preflight, network),
    // the person's message is added first and marked as failed, with no orphan assistant bubble.
    // A stream error after partial text keeps the partial answer and marks the assistant message.
    // retry() reuses the same clientMessageId and clears the error.
    async sendMessage(
      text: string,
      options?: { hostContext?: Record<string, string | number | boolean> },
    ): Promise<void> {
      // Every file that finished uploading goes out with this message and
      // leaves the tray. A file still uploading stays (the panel disables
      // Send meanwhile); a failed one is dropped.
      const tray = state.pendingAttachments ?? [];
      const ready = tray.filter((a) => a.status === "ready" && a.fileId);
      if (!text.trim() && ready.length === 0) return;
      const files: SendFiles | undefined = ready.length > 0
        ? {
          fileIds: ready.map((a) => a.fileId!),
          attachments: ready.map((a) => ({ name: a.fileName, mimeType: a.mimeType })),
        }
        : undefined;
      if (tray.length > 0) {
        setState({ pendingAttachments: tray.filter((a) => a.status === "uploading") });
      }
      const clientMessageId = makeId();
      lastFailedSend = null;
      await runSend(text, clientMessageId, options?.hostContext, files);
    },

    async retry(): Promise<void> {
      if (lastFailedSend) {
        const { text, clientMessageId, hostContext, files } = lastFailedSend;
        await runSend(text, clientMessageId, hostContext, files);
        return;
      }
      if (lastLoadFailed) {
        await this.loadHistory();
      }
      // Nothing failed: intentional no-op.
    },

    async answerConfirmation(confirmationId: string, approved: boolean): Promise<void> {
      const card = state.confirmations.find((c) => c.confirmationId === confirmationId);
      if (!card || card.status !== "pending") return;
      if (!transport.answerConfirmation) {
        patchConfirmation(confirmationId, { status: "error" });
        return;
      }
      patchConfirmation(confirmationId, { status: "submitting" });
      try {
        await transport.answerConfirmation(card.threadId, confirmationId, approved);
        // The stream's `tool-confirmation-resolved` event is the final word;
        // this is the optimistic state until it arrives.
        const now = state.confirmations.find((c) => c.confirmationId === confirmationId);
        if (now?.status === "submitting") {
          patchConfirmation(confirmationId, { status: approved ? "approved" : "declined" });
        }
      } catch {
        patchConfirmation(confirmationId, { status: "error" });
      }
    },

    async loadCapabilities(): Promise<void> {
      if (!transport.getCapabilities) return;
      try {
        const caps = await transport.getCapabilities();
        setState({
          fileUploads: transport.uploadFile ? caps?.fileUploads ?? null : null,
          voice: sanitizeVoiceFeatures(caps?.voice),
        });
      } catch {
        // No policy, no attach button, no voice. The chat itself still works.
        setState({ fileUploads: null, voice: null });
      }
    },

    /*
     * Upload rules: a refused file (policy, type, size, no capabilities) shows its error in the tray
     * and never uploads or creates a thread. Accepted files share ONE created thread and go up as
     * multipart with no Content-Type set (the browser adds the boundary). At send, error entries are
     * dropped; a files-only message (no text) still sends, and a send with no files has no `files`
     * field. retry() resends the same file ids with the same clientMessageId. Switching thread empties
     * the tray. A failed capabilities load leaves fileUploads null and never throws.
     */
    async attachFiles(files: ArrayLike<Blob & { name?: string }>): Promise<void> {
      const uploads: Promise<void>[] = [];
      for (const file of Array.from(files)) {
        const fileName = file.name || "file";
        const localId = makeId();
        const inTray = (state.pendingAttachments ?? []).filter((a) => a.status !== "error").length;
        const refusal = transport.uploadFile
          ? checkAttachmentAgainstPolicy({ name: fileName, type: file.type, size: file.size }, state.fileUploads, inTray)
          : "File upload is not available here.";
        const entry: EmbedPendingAttachment = {
          localId,
          fileName,
          mimeType: file.type || "application/octet-stream",
          size: file.size,
          status: refusal ? "error" : "uploading",
          ...(refusal ? { error: refusal } : {}),
        };
        setState({ pendingAttachments: [...(state.pendingAttachments ?? []), entry] });
        if (refusal) continue;
        uploads.push((async () => {
          try {
            const threadId = await ensureThread();
            const uploaded = await transport.uploadFile!(threadId, file, fileName);
            patchAttachment(localId, {
              status: "ready",
              fileId: uploaded.fileId,
              mimeType: uploaded.mimeType || entry.mimeType,
            });
          } catch (err) {
            patchAttachment(localId, { status: "error", error: describeUploadError(err) });
          }
        })());
      }
      await Promise.all(uploads);
    },

    removeAttachment(localId: string): void {
      setState({
        pendingAttachments: (state.pendingAttachments ?? []).filter((a) => a.localId !== localId),
      });
    },

    async getVideoStatus(jobId: string, threadId?: string | null): Promise<EmbedVideoStatus | null> {
      const thread = threadId ?? state.activeThreadId;
      if (!thread || !transport.getVideoStatus) return null;
      return await transport.getVideoStatus(thread, jobId);
    },

    async cancel(): Promise<void> {
      if (!state.isStreaming || !activeAbort) {
        // C7: cancelling an already-ended (or never-started) stream is a
        // no-op, never an error.
        return;
      }
      const threadId = state.activeThreadId;
      activeAbort.abort();
      activeAbort = null;
      setState({ status: "idle", isStreaming: false });
      if (threadId) {
        await transport.cancel(threadId).catch(() => {
          // Best-effort server-side cancel; local state is already settled.
        });
      }
    },
  };
}
