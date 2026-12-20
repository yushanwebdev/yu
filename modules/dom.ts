// Required by the page template. Optional enhancements use querySelector directly.
export function required<K extends keyof HTMLElementTagNameMap>(
  selector: K,
  root?: ParentNode,
): HTMLElementTagNameMap[K];
export function required<T extends Element = HTMLElement>(selector: string, root?: ParentNode): T;
export function required(selector: string, root: ParentNode = document): Element {
  const element = root.querySelector(selector);
  if (!element) {
    throw new Error(`Missing required element "${selector}" on ${location.pathname}`);
  }
  return element;
}
