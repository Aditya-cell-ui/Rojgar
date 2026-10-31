/// <reference lib="dom" />
/**
 * Safe markdown subset for assistant replies in the native embed panel.
 *
 * Supported: paragraphs, line breaks, headings, bullet and numbered lists,
 * block quotes, fenced code, inline code, bold, italic, links, images, and
 * the `<video-generation jobId="..." />` tag for a generated video.
 *
 * Safety (CWE-79): the renderer builds DOM nodes with `createElement` and
 * text nodes only. It never assigns `innerHTML`, so raw HTML in model output
 * shows as literal text. A link keeps its `href` only for `https:`, `http:`,
 * and `mailto:` URLs; any other link (for example `javascript:` or `data:`)
 * renders as its label text. An image shows only for an https URL on an
 * allowlisted media host (EMBED_MEDIA_HOSTS, where Chipp stores generated
 * media); any other image renders as a link or as its alt text, so a reply
 * cannot load a tracking pixel from an arbitrary host. The video tag is
 * parsed into a `video` block with a strict job id, never passed through as
 * HTML; the panel turns it into a `<video>` element (media.ts). A
 * source-text test in __tests__/markdown_test.ts keeps `innerHTML` out of
 * this file.
 *
 * Two layers, so the parser is unit-tested without a browser:
 *   parseEmbedMarkdown(text) -> blocks (plain data)
 *   renderEmbedMarkdown(blocks, doc) -> DOM nodes
 */

export type EmbedMdInline =
  | { type: "text"; text: string }
  | { type: "code"; text: string }
  | { type: "strong"; children: EmbedMdInline[] }
  | { type: "em"; children: EmbedMdInline[] }
  | { type: "link"; href: string; children: EmbedMdInline[] }
  | { type: "image"; src: string; alt: string }
  | { type: "br" };

export type EmbedMdBlock =
  | { type: "paragraph"; children: EmbedMdInline[] }
  | { type: "heading"; level: number; children: EmbedMdInline[] }
  | { type: "list"; ordered: boolean; start: number; items: EmbedMdInline[][] }
  | { type: "quote"; children: EmbedMdInline[] }
  | { type: "code"; language: string; text: string }
  | { type: "video"; jobId: string }
  | { type: "rule" };

/** Deepest bold/italic/link nesting the parser follows; deeper runs stay text. */
const MAX_INLINE_DEPTH = 4;

const ALLOWED_LINK_PROTOCOLS = new Set(["https:", "http:", "mailto:"]);

/**
 * Returns the href to use for a markdown link, or null when the link must
 * not be clickable. Only absolute https, http, and mailto URLs pass.
 */
export function safeEmbedLinkHref(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (!ALLOWED_LINK_PROTOCOLS.has(url.protocol.toLowerCase())) return null;
  return url.href;
}

/**
 * Hosts an image or video may load from: where Chipp stores generated media
 * (generateImage, editImage, and generateVideo all upload to a public GCS
 * bucket). https only.
 */
export const EMBED_MEDIA_HOSTS: readonly string[] = Object.freeze(["storage.googleapis.com"]);

/**
 * Returns the URL to load as an image or video source, or null when the
 * media must not load: not https, or not on an allowlisted media host.
 */
export function safeEmbedMediaUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  if (!EMBED_MEDIA_HOSTS.includes(url.hostname.toLowerCase())) return null;
  return url.href;
}

/** A video job id (a UUID, as the video service mints it). */
export const EMBED_VIDEO_JOB_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** The tag generateVideo puts in a reply, alone on its line. */
const VIDEO_TAG_LINE_RE = /^\s{0,3}<video-generation\s+jobId="([^"\n]{1,64})"\s*\/?>\s*$/;
/** The same tag anywhere in a line, to move it onto its own line. */
const VIDEO_TAG_ANYWHERE_RE = /[ \t]*<video-generation\s+jobId="[^"\n]{1,64}"\s*\/?>[ \t]*/g;

/** A complete `[[id]]` chunk-citation marker plus the spaces before it. */
const CITATION_MARKER_RE = /[ \t]*\[\[[^[\]\n]{1,120}\]\]/g;
/** An unfinished marker at the very end of a streaming reply. */
const TRAILING_PARTIAL_MARKER_RE = /[ \t]*\[\[[^[\]\n]{0,120}\]?$/;

/**
 * Removes `[[id]]` chunk-citation markers from reply text. The embed
 * runtime already strips them; this keeps a marker from an older server or
 * a custom transport off the screen too.
 */
export function stripEmbedCitationMarkers(text: string): string {
  if (!text.includes("[[")) return text;
  return text.replace(CITATION_MARKER_RE, "").replace(TRAILING_PARTIAL_MARKER_RE, "");
}

function isWordChar(ch: string | undefined): boolean {
  return ch !== undefined && /[\p{L}\p{N}]/u.test(ch);
}

function isSpace(ch: string | undefined): boolean {
  return ch === undefined || /\s/.test(ch);
}

const ESCAPABLE = new Set("\\`*_{}[]()#+-.!>|~".split(""));
// A link target may hold one level of balanced parentheses, as
// Wikipedia URLs do (`/wiki/Rust_(programming_language)`); deep research
// replies cite those often. The two alternatives start on different
// characters, so the match cannot backtrack badly.
const LINK_RE = /^\[([^[\]\n]{1,500})\]\(((?:[^()\s]|\([^()\s]{0,500}\)){1,2000})\)/;
const IMAGE_RE = /^!\[([^[\]\n]{0,500})\]\(((?:[^()\s]|\([^()\s]{0,500}\)){1,4000})\)/;

/** Parses one run of inline markdown. Unmatched markers stay literal text. */
export function parseEmbedInline(source: string, depth = 0): EmbedMdInline[] {
  const out: EmbedMdInline[] = [];
  let buf = "";
  const flush = () => {
    if (buf) {
      out.push({ type: "text", text: buf });
      buf = "";
    }
  };
  let i = 0;
  while (i < source.length) {
    const ch = source[i];

    if (ch === "\\" && ESCAPABLE.has(source[i + 1] ?? "")) {
      buf += source[i + 1];
      i += 2;
      continue;
    }

    if (ch === "\n") {
      flush();
      out.push({ type: "br" });
      i++;
      continue;
    }

    if (ch === "`") {
      const close = source.indexOf("`", i + 1);
      if (close > i + 1) {
        flush();
        out.push({ type: "code", text: source.slice(i + 1, close) });
        i = close + 1;
        continue;
      }
    }

    if (depth < MAX_INLINE_DEPTH) {
      if ((ch === "*" || ch === "_") && source[i + 1] === ch) {
        const delim = ch + ch;
        const close = source.indexOf(delim, i + 2);
        const inner = close > i + 2 ? source.slice(i + 2, close) : "";
        const boundaryOk = ch === "*" || (!isWordChar(source[i - 1]) && !isWordChar(source[close + 2]));
        if (inner && !isSpace(inner[0]) && !isSpace(inner[inner.length - 1]) && boundaryOk) {
          flush();
          out.push({ type: "strong", children: parseEmbedInline(inner, depth + 1) });
          i = close + 2;
          continue;
        }
      } else if (ch === "*" || ch === "_") {
        const close = source.indexOf(ch, i + 1);
        const inner = close > i + 1 ? source.slice(i + 1, close) : "";
        const boundaryOk = ch === "*" || (!isWordChar(source[i - 1]) && !isWordChar(source[close + 1]));
        if (inner && !isSpace(inner[0]) && !isSpace(inner[inner.length - 1]) && boundaryOk) {
          flush();
          out.push({ type: "em", children: parseEmbedInline(inner, depth + 1) });
          i = close + 1;
          continue;
        }
      }

      if (ch === "!" && source[i + 1] === "[") {
        const match = IMAGE_RE.exec(source.slice(i, i + 4600));
        if (match) {
          flush();
          const alt = match[1].trim();
          const src = safeEmbedMediaUrl(match[2]);
          if (src) {
            out.push({ type: "image", src, alt });
          } else {
            // Not an allowed media host: a plain link (or just the alt text),
            // never an <img> that loads from an arbitrary host.
            const href = safeEmbedLinkHref(match[2]);
            const label: EmbedMdInline[] = [{ type: "text", text: alt || "Image" }];
            if (href) out.push({ type: "link", href, children: label });
            else out.push(...label);
          }
          i += match[0].length;
          continue;
        }
      }

      if (ch === "[") {
        const match = LINK_RE.exec(source.slice(i, i + 2600));
        if (match) {
          flush();
          const href = safeEmbedLinkHref(match[2]);
          const children = parseEmbedInline(match[1], depth + 1);
          if (href) out.push({ type: "link", href, children });
          else out.push(...children);
          i += match[0].length;
          continue;
        }
      }
    }

    buf += ch;
    i++;
  }
  flush();
  return out;
}

const FENCE_OPEN_RE = /^\s{0,3}(`{3,}|~{3,})\s*([\w+#.-]*)\s*$/;
const HEADING_RE = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/;
const RULE_RE = /^\s{0,3}([-*_])(?:\s*\1){2,}\s*$/;
const BULLET_RE = /^\s{0,3}[-*+]\s+(.*)$/;
const ORDERED_RE = /^\s{0,3}(\d{1,9})[.)]\s+(.*)$/;
const QUOTE_RE = /^\s{0,3}>\s?(.*)$/;

/** Parses reply text into blocks. Never throws; unknown syntax is text. */
export function parseEmbedMarkdown(text: string): EmbedMdBlock[] {
  let normalized = text.replace(/\r\n?/g, "\n");
  if (normalized.includes("<video-generation")) {
    normalized = normalized.replace(VIDEO_TAG_ANYWHERE_RE, (tag) => `\n${tag.trim()}\n`);
  }
  const lines = normalized.split("\n");
  const blocks: EmbedMdBlock[] = [];
  // The runtime writes the tag once and the model may echo it: one player per job.
  const seenVideoJobs = new Set<string>();
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i++;
      continue;
    }

    const video = VIDEO_TAG_LINE_RE.exec(line);
    if (video) {
      const jobId = video[1].toLowerCase();
      if (EMBED_VIDEO_JOB_ID_RE.test(jobId) && !seenVideoJobs.has(jobId)) {
        seenVideoJobs.add(jobId);
        blocks.push({ type: "video", jobId });
      }
      i++;
      continue;
    }

    const fence = FENCE_OPEN_RE.exec(line);
    if (fence) {
      const marker = fence[1];
      const body: string[] = [];
      i++;
      // An unclosed fence (a reply still streaming) runs to the end.
      while (i < lines.length && !lines[i].trim().startsWith(marker)) {
        body.push(lines[i]);
        i++;
      }
      i++;
      blocks.push({ type: "code", language: fence[2] ?? "", text: body.join("\n") });
      continue;
    }

    const heading = HEADING_RE.exec(line);
    if (heading) {
      blocks.push({ type: "heading", level: heading[1].length, children: parseEmbedInline(heading[2]) });
      i++;
      continue;
    }

    if (RULE_RE.test(line)) {
      blocks.push({ type: "rule" });
      i++;
      continue;
    }

    const bullet = BULLET_RE.exec(line);
    const ordered = bullet ? null : ORDERED_RE.exec(line);
    if (bullet || ordered) {
      const isOrdered = !!ordered;
      const start = ordered ? Number(ordered[1]) : 1;
      const items: string[] = [];
      while (i < lines.length) {
        const current = lines[i];
        const item = isOrdered ? ORDERED_RE.exec(current) : BULLET_RE.exec(current);
        if (item && !RULE_RE.test(current)) {
          items.push(isOrdered ? item[2] : item[1]);
          i++;
        } else if (current.trim() && /^\s{2,}/.test(current) && items.length > 0) {
          // An indented line continues the item above it.
          items[items.length - 1] += "\n" + current.trim();
          i++;
        } else {
          break;
        }
      }
      blocks.push({
        type: "list",
        ordered: isOrdered,
        start,
        items: items.map((item) => parseEmbedInline(item)),
      });
      continue;
    }

    if (QUOTE_RE.test(line)) {
      const body: string[] = [];
      let quote: RegExpExecArray | null;
      while (i < lines.length && (quote = QUOTE_RE.exec(lines[i]))) {
        body.push(quote[1]);
        i++;
      }
      blocks.push({ type: "quote", children: parseEmbedInline(body.join("\n")) });
      continue;
    }

    const para: string[] = [];
    while (i < lines.length) {
      const current = lines[i];
      if (
        !current.trim() || FENCE_OPEN_RE.test(current) || HEADING_RE.test(current) ||
        RULE_RE.test(current) || BULLET_RE.test(current) || ORDERED_RE.test(current) ||
        QUOTE_RE.test(current) || VIDEO_TAG_LINE_RE.test(current)
      ) {
        break;
      }
      para.push(current.trim());
      i++;
    }
    blocks.push({ type: "paragraph", children: parseEmbedInline(para.join("\n")) });
  }
  return blocks;
}

/** The two DOM factory calls the renderer needs (a fake one in tests). */
export interface EmbedMdDocument {
  createElement(tag: string): HTMLElement;
  createTextNode(text: string): Text;
}

/**
 * Builds the element for an image or a video. The panel passes media.ts's
 * renderer, which keeps one element per image and per video across
 * re-renders (a streaming reply re-renders on every delta, and a playing
 * video must not restart) and polls each video's status. Without one, an
 * image is a plain `<img>` and a video is a line of text.
 */
export interface EmbedMdMediaRenderer {
  image(src: string, alt: string): HTMLElement;
  video(jobId: string): HTMLElement;
}

/** An `<img>` for an already-allowlisted src (see safeEmbedMediaUrl). */
export function createEmbedImageElement(doc: EmbedMdDocument, src: string, alt: string): HTMLElement {
  const img = doc.createElement("img");
  img.setAttribute("src", src);
  img.setAttribute("alt", alt || "Image");
  img.setAttribute("loading", "lazy");
  img.setAttribute("decoding", "async");
  img.setAttribute("referrerpolicy", "no-referrer");
  img.setAttribute("data-testid", "chipp-embed-image");
  img.style.display = "block";
  img.style.maxWidth = "100%";
  img.style.height = "auto";
  img.style.margin = "0.25em 0";
  img.style.borderRadius = "var(--chipp-embed-radius, var(--radius, 0.5rem))";
  return img;
}

function defaultMedia(doc: EmbedMdDocument): EmbedMdMediaRenderer {
  return {
    image: (src, alt) => createEmbedImageElement(doc, src, alt),
    video: () => {
      const p = doc.createElement("p");
      p.setAttribute("data-testid", "chipp-embed-video");
      p.append(doc.createTextNode("A video is being generated."));
      return p;
    },
  };
}

function renderInlines(
  doc: EmbedMdDocument,
  inlines: EmbedMdInline[],
  parent: HTMLElement,
  media: EmbedMdMediaRenderer,
): void {
  for (const inline of inlines) {
    switch (inline.type) {
      case "text":
        parent.append(doc.createTextNode(inline.text));
        break;
      case "br":
        parent.append(doc.createElement("br"));
        break;
      case "code": {
        const code = doc.createElement("code");
        code.append(doc.createTextNode(inline.text));
        code.style.fontFamily = "var(--chipp-embed-code-font-family, ui-monospace, monospace)";
        code.style.fontSize = "0.9em";
        code.style.background = "var(--chipp-embed-code-background, rgba(127, 127, 127, 0.15))";
        code.style.padding = "0 0.25em";
        code.style.borderRadius = "0.25rem";
        parent.append(code);
        break;
      }
      case "strong":
      case "em": {
        const node = doc.createElement(inline.type);
        renderInlines(doc, inline.children, node, media);
        parent.append(node);
        break;
      }
      case "image":
        parent.append(media.image(inline.src, inline.alt));
        break;
      case "link": {
        const a = doc.createElement("a") as HTMLAnchorElement;
        a.setAttribute("href", inline.href);
        a.setAttribute("target", "_blank");
        a.setAttribute("rel", "noopener noreferrer nofollow");
        a.style.color = "var(--chipp-embed-accent-color, var(--primary, #4f46e5))";
        a.style.textDecoration = "underline";
        renderInlines(doc, inline.children, a, media);
        parent.append(a);
        break;
      }
    }
  }
}

function block(doc: EmbedMdDocument, tag: string): HTMLElement {
  const node = doc.createElement(tag);
  node.style.margin = "0 0 0.5em";
  return node;
}

/** Renders parsed blocks as DOM nodes (text nodes only, never HTML strings). */
export function renderEmbedMarkdown(
  blocks: EmbedMdBlock[],
  doc: EmbedMdDocument = document,
  media: EmbedMdMediaRenderer = defaultMedia(doc),
): HTMLElement[] {
  return blocks.map((b) => {
    switch (b.type) {
      case "paragraph": {
        const p = block(doc, "p");
        renderInlines(doc, b.children, p, media);
        return p;
      }
      case "heading": {
        const h = block(doc, "div");
        h.setAttribute("role", "heading");
        h.setAttribute("aria-level", String(b.level));
        h.style.fontWeight = "600";
        h.style.fontSize = b.level <= 2 ? "1.1em" : "1em";
        renderInlines(doc, b.children, h, media);
        return h;
      }
      case "list": {
        const list = block(doc, b.ordered ? "ol" : "ul");
        list.style.paddingLeft = "1.25em";
        if (b.ordered && b.start !== 1) list.setAttribute("start", String(b.start));
        for (const item of b.items) {
          const li = doc.createElement("li");
          renderInlines(doc, item, li, media);
          list.append(li);
        }
        return list;
      }
      case "quote": {
        const q = block(doc, "blockquote");
        q.style.borderLeft = "3px solid var(--chipp-embed-border-color, var(--border, #e5e7eb))";
        q.style.paddingLeft = "0.75em";
        q.style.marginLeft = "0";
        renderInlines(doc, b.children, q, media);
        return q;
      }
      case "code": {
        const pre = block(doc, "pre");
        pre.style.overflowX = "auto";
        pre.style.padding = "0.5em 0.75em";
        pre.style.borderRadius = "var(--chipp-embed-radius, var(--radius, 0.5rem))";
        pre.style.background = "var(--chipp-embed-code-background, rgba(127, 127, 127, 0.15))";
        pre.style.fontFamily = "var(--chipp-embed-code-font-family, ui-monospace, monospace)";
        pre.style.fontSize = "0.875em";
        const code = doc.createElement("code");
        code.append(doc.createTextNode(b.text));
        pre.append(code);
        return pre;
      }
      case "video":
        return media.video(b.jobId);
      case "rule": {
        const hr = doc.createElement("hr");
        hr.style.border = "none";
        hr.style.borderTop = "1px solid var(--chipp-embed-border-color, var(--border, #e5e7eb))";
        hr.style.margin = "0.5em 0";
        return hr;
      }
    }
  });
}
