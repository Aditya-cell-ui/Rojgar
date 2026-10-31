/// <reference lib="dom" />
/**
 * Design-token contract for the embed panel (CHIPPD-960 AC #4/C9).
 *
 * The panel is styled ENTIRELY through CSS custom properties, each chained
 * to fall back to a common shadcn/Tailwind-style host token (--primary,
 * --background, --foreground, --muted-foreground, --border, --radius) and
 * finally to a hardcoded default -- so a host app that already defines
 * those tokens (the generated Alchemist design system) gets a matching
 * panel with ZERO configuration, and any host can override every
 * `--chipp-embed-*` variable directly (on the container element or a
 * higher ancestor) without touching this package's source.
 */

export interface ChippEmbedThemeVar {
  /** CSS custom property name, e.g. "--chipp-embed-accent-color". */
  name: string;
  /** The `var(...)` fallback chain baked into the panel's inline styles. */
  cssValue: string;
  description: string;
}

export const CHIPP_EMBED_THEME_VARS: readonly ChippEmbedThemeVar[] = [
  {
    name: "--chipp-embed-accent-color",
    cssValue: "var(--chipp-embed-accent-color, var(--primary, #4f46e5))",
    description: "Send button, streaming indicator, active thread highlight.",
  },
  {
    name: "--chipp-embed-background",
    cssValue: "var(--chipp-embed-background, var(--background, #ffffff))",
    description: "Panel background.",
  },
  {
    name: "--chipp-embed-foreground",
    cssValue: "var(--chipp-embed-foreground, var(--foreground, #111111))",
    description: "Primary text color.",
  },
  {
    name: "--chipp-embed-muted",
    cssValue: "var(--chipp-embed-muted, var(--muted-foreground, #6b7280))",
    description: "Timestamps, placeholder text, secondary labels.",
  },
  {
    name: "--chipp-embed-border-color",
    cssValue: "var(--chipp-embed-border-color, var(--border, #e5e7eb))",
    description: "Composer border, message dividers.",
  },
  {
    name: "--chipp-embed-radius",
    cssValue: "var(--chipp-embed-radius, var(--radius, 0.5rem))",
    description: "Corner radius for the panel, bubbles, and composer.",
  },
  {
    name: "--chipp-embed-error-color",
    cssValue: "var(--chipp-embed-error-color, #dc2626)",
    description: "Error banner + retry affordance.",
  },
  {
    name: "--chipp-embed-font-family",
    cssValue: "var(--chipp-embed-font-family, inherit)",
    description: "Panel font; defaults to inheriting the host page's font.",
  },
] as const;

/**
 * Widget-only design tokens (CHIPPD-961 Scope B) -- additive to
 * `CHIPP_EMBED_THEME_VARS` above, which the floating widget's mounted panel
 * body still uses unchanged (same content styling, whichever surface hosts
 * it). These control the launcher/floating-shell chrome that has no inline
 * panel equivalent to fall back to, so each has a single hardcoded default
 * rather than a host-token fallback chain.
 */
export const CHIPP_EMBED_WIDGET_THEME_VARS: readonly ChippEmbedThemeVar[] = [
  ...CHIPP_EMBED_THEME_VARS,
  {
    name: "--chipp-embed-widget-size",
    cssValue: "var(--chipp-embed-widget-size, 3.5rem)",
    description: "Launcher button diameter.",
  },
  {
    name: "--chipp-embed-widget-offset",
    cssValue: "var(--chipp-embed-widget-offset, 1.5rem)",
    description:
      "Distance from the viewport edge, before the safe-area inset is added.",
  },
  {
    name: "--chipp-embed-widget-z-index",
    cssValue: "var(--chipp-embed-widget-z-index, 2147483000)",
    description: "Stacking order, kept above ordinary host page content.",
  },
  {
    name: "--chipp-embed-widget-panel-width",
    cssValue: "var(--chipp-embed-widget-panel-width, 380px)",
    description: "Floating panel width on desktop/tablet viewports.",
  },
  {
    name: "--chipp-embed-widget-panel-height",
    cssValue: "var(--chipp-embed-widget-panel-height, 600px)",
    description: "Floating panel height on desktop/tablet viewports.",
  },
] as const;

/** Applies explicit overrides for the documented `--chipp-embed-*`
 * variables onto `el` (e.g. the panel's own root container), leaving any
 * variable the caller does not pass to inherit from the host's own
 * cascade / the built-in fallback chain above. */
export function applyChippEmbedThemeOverrides(
  el: HTMLElement,
  overrides: Partial<Record<string, string>>,
): void {
  for (const [name, value] of Object.entries(overrides)) {
    if (value == null) continue;
    el.style.setProperty(name, value);
  }
}
