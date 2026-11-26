/**
 * Default HTTP/SSE transport for the embed client.
 *
 * Endpoint conventions (owned by the headless embedding runtime, a sibling
 * deliverable of this same ticket -- see design.md "Public contract"):
 *   POST   {baseUrl}/api/v1/embed/threads                    -> create
 *   GET    {baseUrl}/api/v1/embed/threads                    -> list (scoped
 *          server-side to the consumer bound to the token; never a
 *          client-supplied user id)
 *   GET    {baseUrl}/api/v1/embed/threads/:id/messages       -> history
 *   POST   {baseUrl}/api/v1/embed/threads/:id/messages       -> send, SSE
 *          response body (same {type:...} event shape as the existing
 *          consumer chat stream route -- reused, not forked). Body is
 *          `{ text, clientMessageId, hostContext? }` -- `hostContext`
 *          (CHIPPD-961 Scope C) is advisory-only wire data; the server
 *          validates it against the binding's own policy, never the client.
 *   POST   {baseUrl}/api/v1/embed/threads/:id/cancel         -> cancel
 *   POST   {baseUrl}/api/v1/embed/threads/:id/confirmations/:cid
 *          -> the person's answer to a write confirmation card
 *          (`{ approved }`); only the token holder can send it
 *   GET    {baseUrl}/api/v1/embed/capabilities               -> what this
 *          session may do (`{ fileUploads }`)
 *   POST   {baseUrl}/api/v1/embed/threads/:id/files          -> upload one
 *          file (multipart, field `file`); the send body then carries
 *          `files: [{ fileId }]`
 *   GET    {baseUrl}/api/v1/embed/threads/:id/videos/:jobId
 *          -> a generated video's status (EmbedVideoStatus), scoped to
 *          this thread
 *   POST   {baseUrl}/api/v1/embed/voice/session
 *          -> a live voice room (EmbedLiveVoiceSession) for `{ threadId? }`
 *
 * Every request carries ONLY `Authorization: Bearer <ScopedEmbedToken>` --
 * assertNoPermanentCredential() runs on the outgoing headers+body before
 * every dispatch, fail-closed.
 */
import { assertNoPermanentCredential } from "./token-guard.ts";
import { EMBED_API_VERSION } from "./version.ts";
import type {
  EmbedCapabilities,
  EmbedLiveVoiceSession,
  EmbedLiveVoiceSessionRequest,
  EmbedLiveVoiceTransport,
  EmbedUploadedFile,
  EmbedMessage,
  EmbedStreamEvent,
  EmbedThread,
  EmbedTransport,
  EmbedTransportConfig,
  EmbedVideoStatus,
  EmbedVoiceTransport,
  SendMessageOptions,
} from "./types.ts";

/** The token for THIS request (a host may re-mint it between requests). */
function currentToken(config: EmbedTransportConfig): string {
  const token = config.getToken ? config.getToken() : config.token;
  assertNoPermanentCredential(token, "EmbedTransportConfig.getToken()");
  return token;
}

function buildHeaders(
  config: EmbedTransportConfig,
  extra?: Record<string, string>,
): Headers {
  const headers = new Headers({
    "Content-Type": "application/json",
    "Authorization": `Bearer ${currentToken(config)}`,
    "X-Chipp-Embed-Api-Version": EMBED_API_VERSION,
    "X-Chipp-Embed-Application-Id": config.applicationId,
    ...extra,
  });
  assertNoPermanentCredential(headers, "outgoing embed request headers");
  return headers;
}

async function requestJson<T>(
  config: EmbedTransportConfig,
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const doFetch = config.fetchImpl ?? fetch;
  if (init.body !== undefined) {
    assertNoPermanentCredential(init.body, "outgoing embed request body");
  }
  const res = await doFetch(`${config.baseUrl}${path}`, {
    ...init,
    headers: buildHeaders(
      config,
      init.headers as Record<string, string> | undefined,
    ),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new EmbedTransportError(res.status, detail || res.statusText);
  }
  return (await res.json()) as T;
}

export class EmbedTransportError extends Error {
  /** Raw response body text (the `detail` field mirrors the shape of
   * `EmbedSessionHttpError.detail` so `normalizeEmbedServerError` in
   * `server-errors.ts` can extract a structured `{error:{code,...}}` body
   * from EITHER error type without branching). */
  constructor(public readonly status: number, public readonly detail: string) {
    super(`Embed transport error (${status}): ${detail}`);
    this.name = "EmbedTransportError";
  }
}

/** Parses a `text/event-stream` response body into structured events,
 * matching the existing consumer chat wire convention: `data: <json>\n\n`
 * frames terminated by a literal `data: [DONE]`. */
async function* parseSse(
  body: ReadableStream<Uint8Array>,
): AsyncIterable<EmbedStreamEvent> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let sepIndex: number;
      while ((sepIndex = buffer.indexOf("\n\n")) !== -1) {
        const frame = buffer.slice(0, sepIndex);
        buffer = buffer.slice(sepIndex + 2);
        const dataLine = frame.split("\n").find((l) => l.startsWith("data:"));
        if (!dataLine) continue;
        const payload = dataLine.slice("data:".length).trim();
        if (payload === "[DONE]") return;
        try {
          yield JSON.parse(payload) as EmbedStreamEvent;
        } catch {
          // Ignore malformed frames (e.g. keepalive noise) rather than
          // aborting the whole stream over one bad frame.
        }
      }
    }
  } finally {
    reader.releaseLock?.();
  }
}

/**
 * Voice calls (see src/api/routes/embed/voice.ts):
 *   POST {baseUrl}/api/v1/embed/voice/transcribe  raw audio body -> { text }
 *   POST {baseUrl}/api/v1/embed/voice/speech      { threadId, text } -> audio/mpeg
 * Same bearer token and headers as every other call. The audio upload sends
 * the recording's own Content-Type (audio/webm, audio/mp4, ...).
 */
export function createHttpEmbedVoiceMethods(config: EmbedTransportConfig): EmbedVoiceTransport {
  const doFetch = (input: string, init: RequestInit) => (config.fetchImpl ?? fetch)(input, init);

  async function failIfNotOk(res: Response): Promise<void> {
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new EmbedTransportError(res.status, detail || res.statusText);
    }
  }

  return {
    async transcribeAudio(
      audio: Blob,
      opts?: { durationMs?: number; signal?: AbortSignal },
    ): Promise<{ text: string }> {
      const duration = opts?.durationMs && Number.isFinite(opts.durationMs)
        ? `?durationMs=${Math.max(1, Math.round(opts.durationMs))}`
        : "";
      const res = await doFetch(`${config.baseUrl}/api/v1/embed/voice/transcribe${duration}`, {
        method: "POST",
        headers: buildHeaders(config, { "Content-Type": audio.type || "audio/webm" }),
        body: audio,
        signal: opts?.signal,
      });
      await failIfNotOk(res);
      const body = await res.json() as { text?: unknown };
      return { text: typeof body.text === "string" ? body.text : "" };
    },

    async synthesizeSpeech(
      threadId: string,
      text: string,
      opts?: { signal?: AbortSignal },
    ): Promise<Blob> {
      const body = JSON.stringify({ threadId, text });
      assertNoPermanentCredential(body, "outgoing embed speech body");
      const res = await doFetch(`${config.baseUrl}/api/v1/embed/voice/speech`, {
        method: "POST",
        headers: buildHeaders(config, { "Accept": "audio/mpeg" }),
        body,
        signal: opts?.signal,
      });
      await failIfNotOk(res);
      return await res.blob();
    },
  };
}

/**
 * Checks the live voice session answer before anything uses it: every field
 * present with the right type, a secure LiveKit URL (wss, or ws only for a
 * loopback dev server), and no permanent Chipp credential anywhere in it.
 * A malformed answer throws `EmbedLiveVoiceResponseError`, never a half
 * session.
 */
export function parseLiveVoiceSession(raw: unknown): EmbedLiveVoiceSession {
  const v = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const str = (k: string): string => {
    const value = v[k];
    if (typeof value !== "string" || value.length === 0 || value.length > 4096) {
      throw new EmbedLiveVoiceResponseError(`missing or invalid "${k}"`);
    }
    return value;
  };
  const token = str("token");
  const url = str("url");
  const roomName = str("roomName");
  const chatSessionId = str("chatSessionId");
  const correlationId = typeof v.correlationId === "string" ? v.correlationId : "";
  const maxSessionSeconds = typeof v.maxSessionSeconds === "number" && Number.isFinite(v.maxSessionSeconds) &&
      v.maxSessionSeconds > 0
    ? v.maxSessionSeconds
    : 0;
  if (!maxSessionSeconds) throw new EmbedLiveVoiceResponseError('missing or invalid "maxSessionSeconds"');
  if (!isAllowedLiveKitUrl(url)) throw new EmbedLiveVoiceResponseError('"url" is not a secure LiveKit address');
  const session = { token, url, roomName, chatSessionId, maxSessionSeconds, correlationId };
  assertNoPermanentCredential(session, "live voice session response");
  return session;
}

/** wss://... anywhere; ws:// only for a loopback dev server. */
export function isAllowedLiveKitUrl(url: string): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol === "wss:") return true;
  return parsed.protocol === "ws:" && (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");
}

export class EmbedLiveVoiceResponseError extends Error {
  constructor(detail: string) {
    super(`Invalid live voice session response: ${detail}`);
    this.name = "EmbedLiveVoiceResponseError";
  }
}

/**
 * Live voice (see src/api/routes/embed/voice-session.ts):
 *   POST {baseUrl}/api/v1/embed/voice/session  { threadId? } -> EmbedLiveVoiceSession
 * Same bearer token and headers as every other call. The body carries only
 * the thread id; identity comes from the token.
 */
export function createHttpEmbedLiveVoiceMethods(config: EmbedTransportConfig): EmbedLiveVoiceTransport {
  return {
    async createLiveVoiceSession(
      request: EmbedLiveVoiceSessionRequest,
      opts?: { signal?: AbortSignal },
    ): Promise<EmbedLiveVoiceSession> {
      const body = JSON.stringify(request.threadId ? { threadId: request.threadId } : {});
      const raw = await requestJson<unknown>(config, "/api/v1/embed/voice/session", {
        method: "POST",
        body,
        signal: opts?.signal,
      });
      return parseLiveVoiceSession(raw);
    },
  };
}

export function createHttpEmbedTransport(
  config: EmbedTransportConfig,
): EmbedTransport & EmbedVoiceTransport & EmbedLiveVoiceTransport {
  assertNoPermanentCredential(config.token, "EmbedTransportConfig.token");

  return {
    ...createHttpEmbedVoiceMethods(config),
    ...createHttpEmbedLiveVoiceMethods(config),

    async createThread(opts?: { signal?: AbortSignal }): Promise<EmbedThread> {
      return requestJson<EmbedThread>(config, "/api/v1/embed/threads", {
        method: "POST",
        signal: opts?.signal,
      });
    },

    async listThreads(opts?: { signal?: AbortSignal }): Promise<EmbedThread[]> {
      return requestJson<EmbedThread[]>(config, "/api/v1/embed/threads", {
        method: "GET",
        signal: opts?.signal,
      });
    },

    async getHistory(threadId: string, opts?: { signal?: AbortSignal }): Promise<EmbedMessage[]> {
      return requestJson<EmbedMessage[]>(
        config,
        `/api/v1/embed/threads/${encodeURIComponent(threadId)}/messages`,
        { method: "GET", signal: opts?.signal },
      );
    },

    async *sendMessage(
      threadId: string,
      text: string,
      opts: SendMessageOptions,
    ): AsyncIterable<EmbedStreamEvent> {
      const body = JSON.stringify({
        text,
        clientMessageId: opts.clientMessageId,
        // CHIPPD-961 Scope C: forwarded verbatim to the runtime's
        // `hostContext` field only when the caller actually supplied one --
        // omitted entirely otherwise so a request with no host context
        // never adds an extra field the server would have to no-op on.
        ...(opts.hostContext ? { hostContext: opts.hostContext } : {}),
        // Uploaded files for this message: ids only, the runtime re-checks
        // that each one belongs to this thread.
        ...(opts.fileIds && opts.fileIds.length > 0
          ? { files: opts.fileIds.map((fileId) => ({ fileId })) }
          : {}),
      });
      assertNoPermanentCredential(body, "outgoing embed sendMessage body");
      const doFetch = config.fetchImpl ?? fetch;
      const res = await doFetch(
        `${config.baseUrl}/api/v1/embed/threads/${
          encodeURIComponent(threadId)
        }/messages`,
        {
          method: "POST",
          headers: buildHeaders(config, { "Accept": "text/event-stream" }),
          body,
          signal: opts.signal,
        },
      );
      if (!res.ok || !res.body) {
        const detail = await res.text().catch(() => "");
        throw new EmbedTransportError(res.status, detail || res.statusText);
      }
      yield* parseSse(res.body);
    },

    async cancel(threadId: string, opts?: { signal?: AbortSignal }): Promise<void> {
      // Idempotent by design (C7): the server-side cancel endpoint treats a
      // cancel of an already-ended stream as a no-op, and this client never
      // surfaces that as an error to the caller.
      await requestJson<{ ok: boolean }>(
        config,
        `/api/v1/embed/threads/${encodeURIComponent(threadId)}/cancel`,
        { method: "POST", signal: opts?.signal },
      ).catch((err) => {
        if (err instanceof EmbedTransportError && err.status === 404) return;
        throw err;
      });
    },

    async answerConfirmation(
      threadId: string,
      confirmationId: string,
      approved: boolean,
      opts?: { signal?: AbortSignal },
    ): Promise<void> {
      await requestJson<{ ok: boolean }>(
        config,
        `/api/v1/embed/threads/${encodeURIComponent(threadId)}/confirmations/${
          encodeURIComponent(confirmationId)
        }`,
        { method: "POST", body: JSON.stringify({ approved }), signal: opts?.signal },
      );
    },

    async getCapabilities(opts?: { signal?: AbortSignal }): Promise<EmbedCapabilities> {
      return requestJson<EmbedCapabilities>(config, "/api/v1/embed/capabilities", {
        method: "GET",
        signal: opts?.signal,
      });
    },

    async uploadFile(
      threadId: string,
      file: Blob,
      fileName: string,
      opts?: { signal?: AbortSignal },
    ): Promise<EmbedUploadedFile> {
      const form = new FormData();
      form.append("file", file, fileName);
      // Multipart: the browser sets Content-Type with the boundary, so the
      // JSON default from buildHeaders must not be sent.
      const headers = buildHeaders(config);
      headers.delete("Content-Type");
      const doFetch = config.fetchImpl ?? fetch;
      const res = await doFetch(
        `${config.baseUrl}/api/v1/embed/threads/${encodeURIComponent(threadId)}/files`,
        { method: "POST", headers, body: form, signal: opts?.signal },
      );
      if (!res.ok) {
        const detail = await res.text().catch(() => "");
        throw new EmbedTransportError(res.status, detail || res.statusText);
      }
      return (await res.json()) as EmbedUploadedFile;
    },

    async getVideoStatus(
      threadId: string,
      jobId: string,
      opts?: { signal?: AbortSignal },
    ): Promise<EmbedVideoStatus> {
      return await requestJson<EmbedVideoStatus>(
        config,
        `/api/v1/embed/threads/${encodeURIComponent(threadId)}/videos/${encodeURIComponent(jobId)}`,
        { method: "GET", signal: opts?.signal },
      );
    },
  };
}
