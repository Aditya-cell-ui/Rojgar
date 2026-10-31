/**
 * Fail-closed runtime enforcement that no permanent Chipp credential
 * (chipp_sk_ / chipp_at_ / chipp_rt_) ever leaves this package -- neither
 * over the network nor in state handed back to host rendering code.
 *
 * This is defense-in-depth: by construction the transport is only ever
 * given a ScopedEmbedToken, so in the happy path this guard never fires.
 * Its value is turning "we don't put it there" into "we actively refuse to
 * transmit or expose it if it ever shows up" -- e.g. a future wiring bug
 * that accidentally threads a developer key through the same config slot.
 * See CHIPPD-960 contract item C4.
 */
import { PERMANENT_CREDENTIAL_PATTERN } from "./types.ts";

export class PermanentCredentialLeakError extends Error {
  constructor(context: string) {
    super(
      `Refusing to proceed: a value matching a permanent Chipp credential ` +
        `(chipp_sk_/chipp_at_/chipp_rt_) was found in ${context}. The embed ` +
        `client may only ever carry a short-lived scoped session token.`,
    );
    this.name = "PermanentCredentialLeakError";
  }
}

/**
 * Recursively scans `value` (plain objects/arrays/strings, plus Headers
 * instances) and throws PermanentCredentialLeakError the moment any
 * permanent-credential-shaped substring is found. Call this on every
 * outgoing request (headers + body) before dispatch, and on every state
 * snapshot handed back to rendering code.
 */
export function assertNoPermanentCredential(
  value: unknown,
  context: string,
): void {
  const seen = new WeakSet<object>();

  const scan = (v: unknown): string | null => {
    if (v == null) return null;
    if (typeof v === "string") {
      return PERMANENT_CREDENTIAL_PATTERN.test(v) ? v : null;
    }
    if (typeof v !== "object") return null;
    if (seen.has(v as object)) return null;
    seen.add(v as object);

    if (v instanceof Headers) {
      for (const [key, headerValue] of v.entries()) {
        if (
          PERMANENT_CREDENTIAL_PATTERN.test(key) ||
          PERMANENT_CREDENTIAL_PATTERN.test(headerValue)
        ) {
          return headerValue;
        }
      }
      return null;
    }

    if (Array.isArray(v)) {
      for (const item of v) {
        const hit = scan(item);
        if (hit) return hit;
      }
      return null;
    }

    for (const nested of Object.values(v as Record<string, unknown>)) {
      const hit = scan(nested);
      if (hit) return hit;
    }
    return null;
  };

  const hit = scan(value);
  if (hit) throw new PermanentCredentialLeakError(context);
}
