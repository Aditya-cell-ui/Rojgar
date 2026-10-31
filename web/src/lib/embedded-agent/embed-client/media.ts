/// <reference lib="dom" />
/**
 * Images and generated videos in the native embed panel.
 *
 * markdown.ts parses `![alt](url)` (allowlisted hosts only) and the
 * `<video-generation jobId="..." />` tag that generateVideo puts in a reply.
 * This module builds the elements for them:
 *
 *   - One element per image and per video, kept across re-renders. The panel
 *     re-renders the whole list on every streamed delta; a fresh `<img>` each
 *     time flickers, and a fresh `<video>` stops playback.
 *   - A video starts as a status line ("Generating video... 40%") and polls
 *     the runtime's scoped status route through the controller. When the job
 *     completes, the line becomes a `<video controls>` element, only for an
 *     https URL on an allowlisted media host (safeEmbedMediaUrl). A failed
 *     job, an unknown job (404), or a job still running after
 *     MAX_VIDEO_WAIT_MS ends as a clear sentence, never a broken player.
 *
 * Safety (CWE-79): elements are built with createElement and text nodes
 * only. Nothing here assigns `innerHTML` (source-text test in
 * __tests__/media_test.ts).
 */
import {
  createEmbedImageElement,
  type EmbedMdDocument,
  type EmbedMdMediaRenderer,
  safeEmbedMediaUrl,
} from "./markdown.ts";
import type { EmbedVideoStatus } from "./types.ts";

/** How often a pending video is polled. */
export const VIDEO_POLL_MS = 5_000;
/** How long the panel keeps polling one video before it stops and says so. */
export const MAX_VIDEO_WAIT_MS = 15 * 60_000;
/** Polls that may fail in a row (network) before the panel stops. */
const MAX_POLL_FAILURES = 5;

export interface EmbedMediaRendererOptions {
  /**
   * Asks for a video's status in `scope` (the thread the reply belongs to).
   * Null means "cannot ask right now" (no thread yet); the poll tries again.
   * A rejection with `status: 404` means the job is not in this thread.
   */
  getVideoStatus?: (jobId: string, scope: string | null) => Promise<EmbedVideoStatus | null>;
  /** The current thread, read when a video first renders. */
  scope?: () => string | null;
  doc?: EmbedMdDocument;
  pollMs?: number;
  maxWaitMs?: number;
  /** Timer seams for tests. */
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
  now?: () => number;
}

export interface EmbedMediaRendererHandle extends EmbedMdMediaRenderer {
  /**
   * Call before each full render. An element is handed out once per render;
   * a second use in the same render (the same image twice) gets a copy.
   */
  beginRender(): void;
  /** Stops every poll. */
  destroy(): void;
}

interface VideoEntry {
  node: HTMLElement;
  timer: unknown;
  done: boolean;
}

function isNotFound(err: unknown): boolean {
  return !!err && typeof err === "object" && (err as { status?: unknown }).status === 404;
}

export function createEmbedMediaRenderer(options: EmbedMediaRendererOptions = {}): EmbedMediaRendererHandle {
  const doc: EmbedMdDocument = options.doc ?? document;
  const pollMs = options.pollMs ?? VIDEO_POLL_MS;
  const maxWaitMs = options.maxWaitMs ?? MAX_VIDEO_WAIT_MS;
  const setTimer = options.setTimer ?? ((fn: () => void, ms: number) => setTimeout(fn, ms));
  const clearTimer = options.clearTimer ?? ((h: unknown) => clearTimeout(h as ReturnType<typeof setTimeout>));
  const now = options.now ?? (() => Date.now());

  const images = new Map<string, HTMLElement>();
  const videos = new Map<string, VideoEntry>();
  const usedThisRender = new Set<HTMLElement>();
  let destroyed = false;

  function claim(node: HTMLElement, copy: () => HTMLElement): HTMLElement {
    if (usedThisRender.has(node)) return copy();
    usedThisRender.add(node);
    return node;
  }

  function setText(node: HTMLElement, text: string): void {
    node.replaceChildren(doc.createTextNode(text));
  }

  function showVideo(entry: VideoEntry, status: EmbedVideoStatus): void {
    const src = status.videoUrl ? safeEmbedMediaUrl(status.videoUrl) : null;
    if (!src) {
      entry.node.setAttribute("data-status", "failed");
      setText(entry.node, "The video is ready, but it cannot be shown here.");
      return;
    }
    const video = doc.createElement("video") as HTMLVideoElement;
    video.setAttribute("src", src);
    video.setAttribute("controls", "");
    video.setAttribute("playsinline", "");
    video.setAttribute("preload", "metadata");
    video.setAttribute("data-testid", "chipp-embed-video-player");
    video.style.display = "block";
    video.style.maxWidth = "100%";
    video.style.borderRadius = "var(--chipp-embed-radius, var(--radius, 0.5rem))";
    entry.node.setAttribute("data-status", "complete");
    entry.node.replaceChildren(video);
  }

  function finish(entry: VideoEntry, status: string, text: string): void {
    entry.done = true;
    entry.node.setAttribute("data-status", status);
    setText(entry.node, text);
  }

  function startPolling(jobId: string, scope: string | null, entry: VideoEntry): void {
    const getStatus = options.getVideoStatus;
    if (!getStatus) return;
    const startedAt = now();
    let failures = 0;

    const tick = async () => {
      entry.timer = undefined;
      if (destroyed || entry.done) return;
      try {
        const status = await getStatus(jobId, scope);
        if (destroyed) return;
        failures = 0;
        if (status?.status === "complete") {
          entry.done = true;
          showVideo(entry, status);
          return;
        }
        if (status?.status === "failed") {
          finish(entry, "failed", status.error ? `The video could not be generated: ${status.error}` : "The video could not be generated.");
          return;
        }
        if (status) {
          const pct = Math.max(0, Math.min(99, Math.round(status.progress)));
          setText(entry.node, pct > 0 ? `Generating video... ${pct}%` : "Generating video...");
        }
      } catch (err) {
        if (destroyed) return;
        if (isNotFound(err)) {
          finish(entry, "failed", "This video is not available.");
          return;
        }
        failures++;
        if (failures >= MAX_POLL_FAILURES) {
          finish(entry, "unknown", "Could not check on the video. Reload the page to try again.");
          return;
        }
      }
      if (now() - startedAt >= maxWaitMs) {
        finish(entry, "unknown", "The video is taking longer than usual. Reload the page later to see it.");
        return;
      }
      entry.timer = setTimer(() => void tick(), pollMs);
    };
    void tick();
  }

  return {
    beginRender(): void {
      usedThisRender.clear();
    },

    image(src: string, alt: string): HTMLElement {
      let node = images.get(src);
      if (!node) {
        node = createEmbedImageElement(doc, src, alt);
        images.set(src, node);
      }
      return claim(node, () => createEmbedImageElement(doc, src, alt));
    },

    video(jobId: string): HTMLElement {
      const scope = options.scope ? options.scope() : null;
      const key = `${scope ?? ""}:${jobId}`;
      let entry = videos.get(key);
      if (!entry) {
        const node = doc.createElement("div");
        node.setAttribute("data-testid", "chipp-embed-video");
        node.setAttribute("data-job-id", jobId);
        node.setAttribute("data-status", "pending");
        node.style.margin = "0 0 0.5em";
        setText(node, "Generating video...");
        entry = { node, timer: undefined, done: false };
        videos.set(key, entry);
        if (options.getVideoStatus) {
          startPolling(jobId, scope, entry);
        } else {
          finish(entry, "unknown", "A video was generated. This chat cannot show it.");
        }
      }
      const current = entry;
      return claim(current.node, () => {
        const copy = doc.createElement("div");
        copy.setAttribute("data-testid", "chipp-embed-video");
        copy.append(doc.createTextNode("(video shown above)"));
        return copy;
      });
    },

    destroy(): void {
      destroyed = true;
      for (const entry of videos.values()) {
        if (entry.timer !== undefined) clearTimer(entry.timer);
        entry.timer = undefined;
      }
    },
  };
}
