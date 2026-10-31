/// <reference lib="dom" />
/**
 * Tiny shared DOM construction helper used by the vanilla-DOM renderers
 * (panel.ts, widget.ts). Framework-agnostic and dependency-free, same spirit
 * as the rest of this package -- factored out so panel.ts and widget.ts
 * (CHIPPD-961 Scope B) don't hand-roll the same element-builder twice.
 */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
  children: (Node | string)[] = [],
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  for (const child of children) {
    node.append(
      typeof child === "string" ? document.createTextNode(child) : child,
    );
  }
  return node;
}
