/**
 * Mount-mode composition helper (CHIPPD-961 Scope B): a host chooses
 * inline panel, floating widget, or BOTH against the exact SAME
 * `EmbedChatController` instance -- these are mounting CHOICES layered
 * over one shared bound-agent + conversation/runtime, never a second
 * implementation. See
 * docs/implementation-plans/chippd-960-native-embedding/design.md,
 * "Slice: floating widget + mount modes".
 *
 * This module is deliberately DOM-free at the composition level -- it only
 * ever calls the injected `mountPanel`/`mountWidget` functions (defaulting
 * to the real `mountChippEmbedPanel`/`mountChippEmbedWidget`), which is
 * what makes the mode-selection logic itself unit-testable under Deno with
 * no DOM/jsdom harness (see __tests__/widget_test.ts).
 */
import type { EmbedChatController } from "./controller.ts";
import { mountChippEmbedPanel } from "./panel.ts";
import type { ChippEmbedPanelHandle, ChippEmbedPanelOptions } from "./panel.ts";
import { mountChippEmbedWidget } from "./widget.ts";
import type {
  ChippEmbedWidgetHandle,
  ChippEmbedWidgetOptions,
} from "./widget.ts";

export type ChippEmbedSurfaceMode = "inline" | "floating" | "both";

export interface ChippEmbedSurfacesOptions {
  mode: ChippEmbedSurfaceMode;
  /** The ONE shared controller both surfaces read/subscribe to. */
  controller: EmbedChatController;
  inline?: { container: HTMLElement; options?: ChippEmbedPanelOptions };
  floating?: { container: HTMLElement; options?: ChippEmbedWidgetOptions };
}

export interface ChippEmbedSurfacesHandle {
  inline: ChippEmbedPanelHandle | null;
  floating: ChippEmbedWidgetHandle | null;
  destroy(): void;
}

/** Injectable for tests only -- production callers should never pass this. */
export interface ChippEmbedSurfacesDeps {
  mountPanel?: typeof mountChippEmbedPanel;
  mountWidget?: typeof mountChippEmbedWidget;
}

export function mountChippEmbedSurfaces(
  opts: ChippEmbedSurfacesOptions,
  deps: ChippEmbedSurfacesDeps = {},
): ChippEmbedSurfacesHandle {
  const mountPanel = deps.mountPanel ?? mountChippEmbedPanel;
  const mountWidget = deps.mountWidget ?? mountChippEmbedWidget;

  const wantsInline = opts.mode === "inline" || opts.mode === "both";
  const wantsFloating = opts.mode === "floating" || opts.mode === "both";

  if (wantsInline && !opts.inline) {
    throw new Error(
      `mountChippEmbedSurfaces: mode "${opts.mode}" requires an "inline" container`,
    );
  }
  if (wantsFloating && !opts.floating) {
    throw new Error(
      `mountChippEmbedSurfaces: mode "${opts.mode}" requires a "floating" container`,
    );
  }

  const inline = wantsInline && opts.inline
    ? mountPanel(opts.inline.container, opts.controller, opts.inline.options)
    : null;
  const floating = wantsFloating && opts.floating
    ? mountWidget(
      opts.floating.container,
      opts.controller,
      opts.floating.options,
    )
    : null;

  return {
    inline,
    floating,
    destroy(): void {
      inline?.destroy();
      floating?.destroy();
    },
  };
}
