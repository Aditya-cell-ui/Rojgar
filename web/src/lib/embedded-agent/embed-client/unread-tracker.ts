/**
 * Pure, DOM-free unread-message tracker backing the floating widget's
 * unread-state indicator (CHIPPD-961 Scope B). Deliberately has zero DOM
 * dependency -- same rationale as controller.ts/transport.ts -- so it is
 * directly unit-testable under Deno without a browser/jsdom harness (this
 * repo has none; see widget_test.ts).
 */
import type { EmbedMessage } from "./types.ts";

export interface UnreadTracker {
  /** Current unread count. */
  readonly count: number;
  /**
   * Observe the latest message snapshot for the active thread. Only
   * NEWLY-seen, COMPLETE assistant messages increment the count, and only
   * when `surfaceVisible` is false -- a message that streams in while the
   * widget is open (or the inline panel sharing this same controller is
   * the user's current focus) never counts as unread. Each message is
   * counted at most once, keyed by `clientMessageId`, so re-observing the
   * same snapshot (e.g. an unrelated controller state change firing the
   * same messages array again) never double-counts.
   */
  observe(messages: readonly EmbedMessage[], surfaceVisible: boolean): void;
  /**
   * Clears the count back to zero (call when the widget opens). Does NOT
   * forget which messages have already been seen -- a message counted once
   * can never be double-counted after a reset, even if it's still present
   * in the next `observe()` call's snapshot.
   */
  reset(): void;
}

export function createUnreadTracker(): UnreadTracker {
  const seen = new Set<string>();
  let count = 0;
  return {
    get count() {
      return count;
    },
    observe(messages, surfaceVisible) {
      for (const message of messages) {
        if (message.role !== "assistant" || message.status !== "complete") {
          continue;
        }
        if (seen.has(message.clientMessageId)) continue;
        seen.add(message.clientMessageId);
        if (!surfaceVisible) count += 1;
      }
    },
    reset() {
      count = 0;
    },
  };
}
