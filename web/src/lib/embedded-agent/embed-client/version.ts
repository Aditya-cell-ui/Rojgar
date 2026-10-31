/**
 * Versioning foundations for the embed-client package (CHIPPD-960 AC #4).
 *
 * Two independent axes on purpose:
 *   - EMBED_CLIENT_PACKAGE_VERSION: semver for THIS package's own code
 *     (bump on any behavior/API change to the exported primitives).
 *   - EMBED_API_VERSION: date-versioned wire contract sent as the
 *     `X-Chipp-Embed-Api-Version` header on every request. The server-side
 *     runtime can then reject an incompatible client explicitly (structured
 *     error) instead of misinterpreting a future/past wire shape. Bump this
 *     ONLY when the request/response/event shape itself changes -- not for
 *     every package release.
 *
 * Rationale for splitting the two: the client primitives (composer state,
 * retry logic, panel rendering) will iterate far more often than the wire
 * contract with the runtime, and conflating them would force a runtime
 * version bump for a pure UI tweak.
 */

export const EMBED_CLIENT_PACKAGE_VERSION = "0.4.1";

/**
 * Semver for the SERVER-SIDE client (`server-client.ts`) specifically.
 * Incremented independently of EMBED_CLIENT_PACKAGE_VERSION (which
 * versions the browser-facing primitives) so that Alchemist-project
 * server code can pin to a stable surface without being forced to
 * bump on every browser-panel iteration.
 */
export const EMBED_SERVER_CLIENT_VERSION = "1.0.0";

export const EMBED_API_VERSION = "2026-01" as const;

export type EmbedApiVersion = typeof EMBED_API_VERSION;
